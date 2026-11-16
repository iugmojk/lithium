// Réception d'un envoi multipart/form-data en flux : le fichier va directement
// sur le disque au lieu d'être gardé en mémoire (un envoi de 750 MiB coûtait
// jusqu'à 1,5 Go de mémoire). Les champs texte restent en mémoire, bornés.
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const CRLF = Buffer.from("\r\n");
const HEADER_END = Buffer.from("\r\n\r\n");
const MAX_HEADER_BYTES = 16 * 1024;
const MAX_FIELD_BYTES = 256 * 1024;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parseContentDisposition(headerValue) {
  const result = {};
  for (const segment of String(headerValue || "").split(";")) {
    const [rawKey, ...rawValue] = segment.trim().split("=");
    if (!rawKey || rawValue.length === 0) continue;
    result[rawKey.toLowerCase()] = rawValue
      .join("=")
      .replace(/^"|"$/g, "")
      .replace(/\\"/g, "\"");
  }
  return result;
}

function parsePartHeaders(text) {
  const headers = {};
  for (const line of text.split("\r\n")) {
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    headers[line.slice(0, separator).toLowerCase()] = line.slice(separator + 1).trim();
  }
  return headers;
}

function getBoundary(contentType) {
  const match = String(contentType || "").match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  return match ? (match[1] || match[2]).trim() : null;
}

// Lit tout l'envoi. Le premier fichier est écrit dans tempDir sous un nom
// temporaire ; les fichiers suivants sont ignorés. Rend { fields, file }, où
// file vaut { filename, contentType, path, size } ou null. Au-delà de maxBytes,
// la suite est lue sans être gardée (le navigateur reçoit bien le 413) puis une
// erreur 413 est levée ; le fichier partiel est alors supprimé.
async function receiveMultipart(req, { tempDir, maxBytes }) {
  const boundary = getBoundary(req.headers["content-type"]);
  if (!boundary) throw httpError(400, "Requete invalide.");
  // Le flux est lu comme s'il commençait par CRLF : chaque délimiteur, le
  // premier compris, s'écrit alors « CRLF--boundary ».
  const delimiter = Buffer.from(`\r\n--${boundary}`);

  const fields = {};
  let file = null;
  let handle = null;
  let total = 0;
  let tooLarge = false;
  let state = "preamble";
  let part = null;
  let buffer = Buffer.from(CRLF);
  let finished = false;

  async function writeFileData(data) {
    if (!data.length || !part) return;
    if (part.kind === "file") {
      await handle.write(data);
      file.size += data.length;
    } else if (part.kind === "field") {
      part.size += data.length;
      if (part.size > MAX_FIELD_BYTES) throw httpError(413, "Champ de formulaire trop long.");
      part.chunks.push(data);
    }
  }

  async function closePart() {
    if (!part) return;
    if (part.kind === "file") {
      await handle.close();
      handle = null;
    } else if (part.kind === "field") {
      fields[part.name] = Buffer.concat(part.chunks).toString("utf8");
    }
    part = null;
  }

  async function openPart(headers) {
    const disposition = parseContentDisposition(headers["content-disposition"]);
    if (!disposition.name) {
      part = { kind: "skip" };
    } else if (disposition.filename !== undefined) {
      // Champ fichier laissé vide (filename="") : ignoré, comme un second fichier.
      if (file || disposition.filename === "") {
        part = { kind: "skip" };
        return;
      }
      await fs.mkdir(tempDir, { recursive: true });
      file = {
        filename: disposition.filename,
        contentType: headers["content-type"],
        path: path.join(tempDir, `upload.${crypto.randomUUID()}.part`),
        size: 0
      };
      handle = await fs.open(file.path, "w");
      part = { kind: "file" };
    } else {
      part = { kind: "field", name: disposition.name, chunks: [], size: 0 };
    }
  }

  // Avance tant que le tampon contient de quoi décider ; garde le reste.
  async function consume() {
    while (!finished) {
      if (state === "preamble" || state === "body") {
        const index = buffer.indexOf(delimiter);
        if (index === -1) {
          // Les derniers octets peuvent être le début d'un délimiteur.
          const keep = Math.min(buffer.length, delimiter.length - 1);
          if (state === "body") await writeFileData(buffer.subarray(0, buffer.length - keep));
          buffer = buffer.subarray(buffer.length - keep);
          return;
        }
        if (state === "body") {
          await writeFileData(buffer.subarray(0, index));
          await closePart();
        }
        buffer = buffer.subarray(index + delimiter.length);
        state = "after-delimiter";
      } else if (state === "after-delimiter") {
        if (buffer.length < 2) return;
        if (buffer[0] === 45 && buffer[1] === 45) {
          finished = true;
          return;
        }
        // Espaces de bourrage tolérés avant le CRLF.
        const lineEnd = buffer.indexOf(CRLF);
        if (lineEnd === -1) {
          if (buffer.length > 256) throw httpError(400, "Requete invalide.");
          return;
        }
        buffer = buffer.subarray(lineEnd + 2);
        state = "headers";
      } else if (state === "headers") {
        const index = buffer.indexOf(HEADER_END);
        if (index === -1) {
          if (buffer.length > MAX_HEADER_BYTES) throw httpError(400, "En-tetes de formulaire trop longs.");
          return;
        }
        await openPart(parsePartHeaders(buffer.subarray(0, index).toString("utf8")));
        buffer = buffer.subarray(index + HEADER_END.length);
        state = "body";
      }
    }
  }

  // Une erreur en cours d'envoi (champ trop long, disque plein) n'interrompt pas
  // la lecture : la suite est lue sans être gardée, pour que le client reçoive
  // la réponse d'erreur au lieu d'une connexion coupée.
  let failure = null;
  try {
    for await (const chunk of req) {
      if (failure || tooLarge || finished) continue;
      total += chunk.length;
      if (total > maxBytes) {
        tooLarge = true;
        continue;
      }
      buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
      try {
        await consume();
      } catch (error) {
        failure = error;
        buffer = Buffer.alloc(0);
      }
    }
    if (failure) throw failure;
    if (tooLarge) {
      throw httpError(413, `Fichier trop lourd : ${Math.round(maxBytes / 1024 / 1024)} MiB au plus par envoi.`);
    }
    if (!finished) throw httpError(400, "Envoi incomplet.");
    return { fields, file };
  } catch (error) {
    await handle?.close().catch(() => {});
    if (file) await fs.rm(file.path, { force: true }).catch(() => {});
    throw error;
  }
}

module.exports = {
  getBoundary,
  parseContentDisposition,
  receiveMultipart
};
