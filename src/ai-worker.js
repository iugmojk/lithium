const path = require('node:path');
const fs = require('node:fs/promises');
const { execFile } = require('node:child_process');

const pythonPath = path.resolve(__dirname, '../tools/ai-runtime/Scripts/python.exe');
const scriptPath = path.resolve(__dirname, '../tools/apisr/run.py');
let readiness;

function normalizeAiModel(value) {
  // Omitted values preserve historical jobs; unknown values must not change quality silently.
  if (value == null || value === '' || value === 'realesrgan') return 'realesrgan';
  if (value === 'apisr') return value;
  throw new Error('Moteur IA inconnu. Choisis Real-ESRGAN ou APISR.');
}

function getApisrStatus() {
  if (!readiness) readiness = (async () => {
    try {
      await fs.access(pythonPath);
      await fs.access(scriptPath);
      return await new Promise(resolve => {
        execFile(pythonPath, ['-B', scriptPath, '--check'], { windowsHide: true, timeout: 60000 }, (err, stdout) => {
          if (err) return resolve({ ready: false, error: 'APISR indisponible : runtime CUDA ou poids a verifier.' });
          try {
            const info = JSON.parse(stdout.trim().split(/\r?\n/).at(-1));
            resolve({ ready: info.ok === true, gpu: info.gpu });
          } catch { resolve({ ready: false, error: 'Reponse APISR invalide.' }); }
        });
      });
    } catch { return { ready: false, error: 'Runtime APISR non installe.' }; }
  })();
  return readiness;
}

function progressParser(onProgress) {
  let pending = '';
  return chunk => {
    pending += chunk;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop().slice(-10000);
    for (const line of lines) {
      try {
        const event = JSON.parse(line);
        if (event.event === 'progress' && event.total > 0 && event.completed >= 0) {
          const percent = Math.min(100, Math.round(100 * event.completed / event.total));
          onProgress({ stage: 'enhance', progress: Math.min(30, 5 + Math.round(percent * .25)),
            message: `APISR : ${event.completed}/${event.total} images (${percent}%)` });
        }
      } catch { /* diagnostics are not progress events */ }
    }
  };
}

module.exports = { pythonPath, scriptPath, normalizeAiModel, getApisrStatus, progressParser };
