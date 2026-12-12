const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const encoder = require('../src/encoder');

const bundledFfmpeg = path.resolve(__dirname, '../tools/ffmpeg/ffmpeg.exe');
const bundledFfprobe = path.resolve(__dirname, '../tools/ffmpeg/ffprobe.exe');
const hasBundledFfmpeg = fsSync.existsSync(bundledFfmpeg) && fsSync.existsSync(bundledFfprobe);

test('output format defaults to GIF unless Luma MP4 is explicitly requested', () => {
  assert.equal(encoder.normalizeOutputFormat('luma-mp4'), 'luma-mp4');
  assert.equal(encoder.normalizeOutputFormat('mp4'), 'gif');
  assert.equal(encoder.normalizeOutputFormat(undefined), 'gif');
});

test('Luma MP4 never duplicates frames above the source and caps at the Kraken worker 60 FPS', () => {
  assert.equal(encoder.getLumaMp4Fps({ maxFps: 60 }, 30), 30);
  assert.equal(encoder.getLumaMp4Fps({ maxFps: 60 }, 120), 60);
  assert.equal(encoder.getLumaMp4Fps({ maxFps: 50 }, 60), 50);
  assert.equal(encoder.getLumaMp4Fps({}, null), 60);
  assert.equal(encoder.getLumaMp4Fps({ maxFps: 60 }, 29.97), 29.97);
});

test('Luma MP4 arguments encode high-quality H.264 with optional AAC without a size target', () => {
  const args = encoder.buildLumaMp4Args({
    inputArgs: ['-ss', '2'],
    inputPath: 'in.mp4',
    videoFilter: 'fps=60,scale=640:640',
    outputPath: 'out.mp4'
  });
  const after = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(after('-c:v'), 'libx264');
  assert.equal(after('-crf'), '12');
  assert.equal(after('-pix_fmt'), 'yuv420p');
  assert.equal(after('-vf'), 'fps=60,scale=640:640');
  assert.equal(after('-c:a'), 'aac');
  assert.ok(args.includes('0:a:0?'));
  assert.ok(args.indexOf('-ss') < args.indexOf('-i'));
  assert.equal(args.at(-1), 'out.mp4');
});

test('Luma MP4 maps audio from the original trimmed source after frame-only processing', () => {
  const args = encoder.buildLumaMp4Args({
    inputPath: 'frames.mkv',
    audioInput: { args: ['-ss', '2', '-t', '4'], path: 'source.mp4' },
    videoFilter: 'fps=60,scale=640:640',
    outputPath: 'out.mp4'
  });
  assert.deepEqual(args.slice(args.indexOf('frames.mkv') + 1, args.indexOf('-map')),
    ['-ss', '2', '-t', '4', '-i', 'source.mp4']);
  assert.ok(args.includes('1:a:0?'));
});

test('Luma MP4 recovery drops changed frames only on the input supplying audio', () => {
  const options = {
    inputPath: 'frames.mkv',
    videoFilter: 'fps=60,scale=640:640',
    outputPath: 'out.mp4',
    dropChangedAudio: true
  };
  const sharedInput = encoder.buildLumaMp4Args(options);
  assert.deepEqual(sharedInput.slice(sharedInput.indexOf('-i') - 2, sharedInput.indexOf('-i') + 2),
    ['-drop_changed:a:0', '1', '-i', 'frames.mkv']);

  const separateInput = encoder.buildLumaMp4Args({
    ...options,
    audioInput: { args: ['-ss', '2'], path: 'source.mp4' }
  });
  assert.deepEqual(separateInput.slice(separateInput.indexOf('-i'), separateInput.indexOf('-map')),
    ['-i', 'frames.mkv', '-ss', '2', '-drop_changed:a:0', '1', '-i', 'source.mp4']);
});

test('Luma MP4 output names state FPS and AI enhancement', () => {
  assert.equal(
    encoder.buildLumaMp4OutputName('C:/x/clip.mp4', { outputBaseName: 'qual.zz' }, { fps: 60, enhancement: 'anime-ai', aiModel: 'realesrgan' }),
    'qual.zz-luma-60fps-ia-anime-h264.mp4'
  );
  assert.equal(
    encoder.buildLumaMp4OutputName('C:/x/clip.mp4', {}, { fps: 29.97, enhancement: 'off' }),
    'clip-luma-30fps-h264.mp4'
  );
});

test('Luma MP4 encodes a real 640x640 H.264 clip at exact source timing', { skip: !hasBundledFfmpeg }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-luma-mp4-'));
  try {
    const input = path.join(dir, 'source.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=1', '-c:v', 'libx264', input], { windowsHide: true });
    const events = [];

    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'luma-mp4',
      maxFps: 60,
      enhancement: 'off',
      outputBaseName: 'sample',
      onProgress: (event) => events.push(event)
    });

    assert.equal(result.format, 'mp4');
    assert.equal(result.outputName, 'sample-luma-30fps-h264.mp4');
    assert.equal(result.selected.engine, 'x264');
    const probe = JSON.parse(execFileSync(bundledFfprobe, ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=codec_name,width,height,pix_fmt,avg_frame_rate,nb_read_frames', '-of', 'json', result.outputPath], { windowsHide: true }));
    const stream = probe.streams[0];
    assert.deepEqual(
      [stream.codec_name, stream.width, stream.height, stream.pix_fmt, stream.avg_frame_rate, stream.nb_read_frames],
      ['h264', 640, 640, 'yuv420p', '30/1', '30']
    );
    assert.equal(events.at(-1).stage, 'complete');
    assert.ok(!(await fs.readdir(path.join(dir, 'output'))).some((name) => name.endsWith('.gif')));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Luma MP4 accepts clips longer than two minutes', { skip: !hasBundledFfmpeg }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-luma-long-'));
  try {
    const input = path.join(dir, 'long.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=size=64x64:rate=1:duration=125', '-c:v', 'libx264', input], { windowsHide: true });

    const result = await encoder.optimizeGif(input, dir, { outputFormat: 'luma-mp4', enhancement: 'off' });

    assert.equal(result.format, 'mp4');
    const duration = Number(execFileSync(bundledFfprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', result.outputPath], { windowsHide: true, encoding: 'utf8' }));
    assert.ok(Math.abs(duration - 125) < 1, String(duration));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
