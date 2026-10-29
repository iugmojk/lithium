const test = require('node:test');
const assert = require('node:assert/strict');
const ytdlp = require('../src/ytdlp');

const NOW = new Date('2026-10-29T12:00:00Z');

// Faux yt-dlp : rien ne part sur le réseau, chaque appel est noté.
function fakeYtdlp({ versions, update }) {
  const calls = [];
  const run = async (_executable, args) => {
    calls.push(args.join(' '));
    if (args[0] === '--version') return { stdout: `${versions.shift()}\n`, stderr: '' };
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (update instanceof Error) throw update;
    return { stdout: update, stderr: '' };
  };
  return { run, calls };
}

test('the yt-dlp version gives its date and age, nightly builds included', () => {
  assert.deepEqual(ytdlp.parseYtdlpVersion('2026.08.30.232658', NOW),
    { version: '2026.08.30.232658', date: '2026-08-30', ageDays: 60, stale: true });
  assert.equal(ytdlp.parseYtdlpVersion('2026.10.20', NOW).stale, false);
  assert.equal(ytdlp.parseYtdlpVersion('yt-dlp: command not found', NOW), null);
  assert.match(ytdlp.staleHint({ stale: true, ageDays: 60 }), /60 jours.*Configuration moteur/);
  assert.equal(ytdlp.staleHint({ stale: false, ageDays: 3 }), '');
  assert.equal(ytdlp.staleHint(null), '');
});

test('the output of yt-dlp -U is read from its text, not only its exit code', () => {
  assert.deepEqual(ytdlp.interpretUpdateOutput('Updating to nightly@2026.10.28\nUpdated yt-dlp to nightly@2026.10.28.010101', false),
    { ok: true, status: 'updated' });
  assert.deepEqual(ytdlp.interpretUpdateOutput('yt-dlp is up to date (nightly@2026.10.28.010101)', true),
    { ok: true, status: 'current' });
  assert.match(ytdlp.interpretUpdateOutput('ERROR: You installed yt-dlp with pip or using the wheel from PyPi; Use that to update', false).error, /pip install -U/);
  assert.match(ytdlp.interpretUpdateOutput('ERROR: Unable to write to C:\\Program Files\\yt-dlp.exe; Try running as administrator', false).error, /dossier a toi/);
  assert.match(ytdlp.interpretUpdateOutput('ERROR: Unable to obtain version info (<urlopen error>)', false).error, /GitHub est injoignable/);
  assert.equal(ytdlp.interpretUpdateOutput('something odd', false).ok, false);
});

test('an update reports both versions and runs once for simultaneous clicks', async () => {
  const fake = fakeYtdlp({
    versions: ['2026.08.30.232658', '2026.10.28.010101'],
    update: 'Updated yt-dlp to nightly@2026.10.28.010101 from yt-dlp/yt-dlp-nightly-builds'
  });
  const [first, second] = await Promise.all([
    ytdlp.updateYtdlp('yt-dlp.exe', fake.run),
    ytdlp.updateYtdlp('yt-dlp.exe', fake.run)
  ]);
  assert.equal(first, second);
  assert.equal(first.status, 'updated');
  assert.equal(first.before.version, '2026.08.30.232658');
  assert.equal(first.after.version, '2026.10.28.010101');
  assert.deepEqual(fake.calls, ['--version', '-U', '--version']);
});

test('a refused update keeps the reason given by yt-dlp', async () => {
  const refusal = Object.assign(new Error('yt-dlp.exe exited with code 1'), {
    stdout: '', stderr: 'ERROR: You installed yt-dlp with pip or using the wheel from PyPi; Use that to update'
  });
  const fake = fakeYtdlp({ versions: ['2026.08.30'], update: refusal });
  const result = await ytdlp.updateYtdlp('yt-dlp.exe', fake.run);
  assert.equal(result.ok, false);
  assert.match(result.error, /pip install -U yt-dlp/);
  assert.equal(result.before.version, '2026.08.30');
});
