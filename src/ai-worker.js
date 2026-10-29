const path = require('node:path');
const fs = require('node:fs/promises');
const { execFile } = require('node:child_process');

const pythonPath = path.resolve(__dirname, '../tools/ai-runtime/Scripts/python.exe');
const scriptPath = path.resolve(__dirname, '../tools/apisr/run.py');
const anisdScriptPath = path.resolve(__dirname, '../tools/anisd/run.py');
const readiness = new Map();

// Moteurs Python du runtime KGO : meme protocole JSON (--check, --input, --output).
const WORKERS = {
  apisr: { label: 'APISR', script: scriptPath },
  anisd: { label: 'AniSD', script: anisdScriptPath }
};

function normalizeAiModel(value) {
  // Omitted values preserve historical jobs; unknown values must not change quality silently.
  if (value == null || value === '' || value === 'realesrgan') return 'realesrgan';
  if (value === 'apisr' || value === 'anisd') return value;
  throw new Error('Moteur IA inconnu. Choisis Real-ESRGAN, APISR ou AniSD.');
}

function getWorkerStatus(model) {
  const { label, script } = WORKERS[model];
  if (!readiness.has(model)) readiness.set(model, (async () => {
    try {
      await fs.access(pythonPath);
      await fs.access(script);
      return await new Promise(resolve => {
        execFile(pythonPath, ['-B', script, '--check'], { windowsHide: true, timeout: 60000 }, (err, stdout) => {
          if (err) return resolve({ ready: false, error: `${label} indisponible : runtime CUDA ou poids a verifier.` });
          try {
            const info = JSON.parse(stdout.trim().split(/\r?\n/).at(-1));
            resolve({ ready: info.ok === true, gpu: info.gpu });
          } catch { resolve({ ready: false, error: `Reponse ${label} invalide.` }); }
        });
      });
    } catch { return { ready: false, error: `Runtime ${label} non installe.` }; }
  })());
  return readiness.get(model);
}

function getApisrStatus() {
  return getWorkerStatus('apisr');
}

function getAnisdStatus() {
  return getWorkerStatus('anisd');
}

function getWorkerScript(model) {
  return WORKERS[model].script;
}

function progressParser(onProgress, label = 'APISR') {
  let pending = '';
  return chunk => {
    pending += chunk;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop().slice(-10000);
    for (const line of lines) {
      try {
        const event = JSON.parse(line);
        if (event.event === 'build') {
          onProgress({ stage: 'enhance', progress: 5, message: `${label} : preparation du moteur TensorRT (une seule fois)` });
        } else if (event.event === 'progress' && event.total > 0 && event.completed >= 0) {
          const percent = Math.min(100, Math.round(100 * event.completed / event.total));
          onProgress({ stage: 'enhance', progress: Math.min(30, 5 + Math.round(percent * .25)),
            message: `${label} : ${event.completed}/${event.total} images (${percent}%)` });
        }
      } catch { /* diagnostics are not progress events */ }
    }
  };
}

module.exports = {
  pythonPath, scriptPath, anisdScriptPath, normalizeAiModel, getApisrStatus, getAnisdStatus,
  getWorkerScript, progressParser
};
