// Lecture tolérante d'un JSON et mesure des dossiers (conversions, sources).
const fs = require("fs/promises");
const path = require("path");
const { isSafeJobId } = require("./names");

async function readJsonFile(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function getDirectorySize(dirPath) {
  let total = 0;
  let entries = [];
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }

  for (const entry of entries) {
    const entryPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += await getDirectorySize(entryPath);
    } else if (entry.isFile()) {
      try {
        total += (await fs.stat(entryPath)).size;
      } catch {
        // Ignore files that disappear during cleanup.
      }
    }
  }
  return total;
}

async function listDirectoryEntries(root) {
  try {
    return (await fs.readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory() && isSafeJobId(entry.name));
  } catch {
    return [];
  }
}

module.exports = {
  getDirectorySize,
  listDirectoryEntries,
  readJsonFile
};
