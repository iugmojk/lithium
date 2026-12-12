// Contrôles statiques de l'interface : sans navigateur, ils attrapent un
// identifiant renommé dans index.html mais toujours cherché par le front
// (modules ES de public/app/), ou un import qui ne mène nulle part.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const appDir = path.join(publicDir, 'app');
const html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const modules = fs.readdirSync(appDir)
  .filter((name) => name.endsWith('.js'))
  .sort()
  .map((name) => ({ name: `app/${name}`, file: path.join(appDir, name), text: fs.readFileSync(path.join(appDir, name), 'utf8') }));
// Tout le front découpé, lu comme un seul texte pour les recherches globales.
const app = modules.map((module) => module.text).join('\n');
const htmlIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));

test('le front est chargé comme module ES depuis public/app/main.js', () => {
  assert.ok(modules.length > 1);
  assert.match(html, /<script type="module" src="\/app\/main\.js"><\/script>/);
  assert.ok(modules.some((module) => module.name === 'app/main.js'));
  assert.ok(!fs.existsSync(path.join(publicDir, 'app.js')), 'public/app.js ne doit plus exister à côté des modules');
});

test('chaque import relatif mène à un fichier existant qui exporte les noms importés', () => {
  const exportsOf = (text) => {
    const names = new Set();
    for (const match of text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(match[1]);
    for (const match of text.matchAll(/^export\s*\{([^}]*)\}/gm)) {
      for (const part of match[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/).pop();
        if (name) names.add(name);
      }
    }
    return names;
  };
  let count = 0;
  for (const module of modules) {
    for (const match of module.text.matchAll(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";/gm)) {
      const source = match[2];
      assert.match(source, /^\.\.?\//, `${module.name} : import non relatif ${source}`);
      const target = path.resolve(path.dirname(module.file), source);
      assert.ok(fs.existsSync(target), `${module.name} : ${source} introuvable`);
      const exported = exportsOf(fs.readFileSync(target, 'utf8'));
      for (const part of match[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0];
        if (!name) continue;
        assert.ok(exported.has(name), `${module.name} : ${name} n'est pas exporté par ${source}`);
        count += 1;
      }
    }
    // Aucune autre forme d'import (par défaut, espace de noms, dynamique) à vérifier.
    assert.doesNotMatch(module.text.replace(/^import\s*\{[^}]*\}\s*from\s*"[^"]+";/gm, ''), /^\s*import[\s*({]/m, module.name);
  }
  assert.ok(count > 100);
});

test('chaque élément cherché par le front existe dans index.html', () => {
  const wanted = new Set([
    ...[...app.matchAll(/querySelector\("#([A-Za-z0-9_-]+)"\)/g)].map((match) => match[1]),
    ...[...app.matchAll(/getElementById\("([A-Za-z0-9_-]+)"\)/g)].map((match) => match[1])
  ]);
  assert.ok(wanted.size > 100);
  // Éléments créés par le front lui-même : absents du HTML d'origine.
  const createdAtRuntime = [...app.matchAll(/\.id = "([A-Za-z0-9_-]+)"/g)].map((match) => match[1]);
  const missing = [...wanted].filter((id) => !htmlIds.has(id) && !createdAtRuntime.includes(id));
  assert.deepEqual(missing, []);
});

test('aucun identifiant en double dans index.html', () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(all.length, htmlIds.size, all.filter((id, index) => all.indexOf(id) !== index).join(', '));
});

test('les suppressions passent par la boîte de confirmation de KGO', () => {
  assert.doesNotMatch(app, /window\.confirm\("/);
  for (const id of ['confirmDialog', 'confirmDialogMessage', 'confirmDialogOk', 'confirmDialogCancel']) {
    assert.ok(htmlIds.has(id), id);
  }
});

test('les aperçus ne partent jamais à plein volume', () => {
  assert.match(app, /const DEFAULT_PREVIEW_VOLUME = 0\.25;/);
  assert.doesNotMatch(app, /volume: Number\.isFinite\(volume\) \? clampNumber\(volume, 0, 1\) : 1/);
});

test('icônes : uniquement Tabler, chaque classe a son SVG, aucun caractère en guise d\'icône', () => {
  const css = fs.readFileSync(path.join(publicDir, 'styles.css'), 'utf8');
  const compare = fs.readFileSync(path.join(publicDir, 'compare.js'), 'utf8');
  for (const match of css.matchAll(/url\("icons\/([^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.join(publicDir, 'icons', match[1])), match[1]);
    assert.match(match[1], /^tabler\//);
  }
  assert.ok(fs.existsSync(path.join(publicDir, 'icons', 'tabler', 'LICENSE')));
  const used = new Set([...`${app}\n${compare}\n${html}`.matchAll(/icon-([a-z-]+)/g)].map((match) => match[1]));
  for (const name of used) assert.match(css, new RegExp(`\.icon-${name} \{`), `classe icon-${name} sans SVG`);
  // Glyphes autrefois utilisés comme icônes : lecture, pause, ↻, ✎, ↑, ↓, ‹, ›, ×, haut-parleurs.
  const glyphs = /textContent = "[▶❚↻✎↑↓‹›×+−]+"|el\("button", "[a-z-]+", "×"\)|\uD83D\uDD0[7A]|content: "[▶＋+−]/;
  for (const [name, text] of [...modules.map((module) => [module.name, module.text]), ['compare.js', compare], ['styles.css', css]]) {
    assert.doesNotMatch(text, glyphs, name);
  }
});

test('le sélecteur d\'aperçu affiche Source et Résultat', () => {
  assert.match(html, /data-preview-mode="source"[^>]*>Source<\/button>/);
  assert.match(html, /data-preview-mode="gif"[^>]*>Résultat<\/button>/);
});
