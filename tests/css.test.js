const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const css = fs.readFileSync(path.join(publicDir, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Lit les règles de premier niveau (et celles des @media, avec leur contexte).
function parseRules(text) {
  const rules = [];
  let i = 0;
  function block(context) {
    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i])) i += 1;
      if (i >= text.length || text[i] === '}') return;
      let j = i;
      while (text[j] !== '{' && text[j] !== ';') j += 1;
      const head = text.slice(i, j).trim();
      if (text[j] === ';') { i = j + 1; continue; }
      if (head.startsWith('@media') || head.startsWith('@supports')) {
        i = j + 1;
        block(`${context}${head}|`);
        i += 1;
        continue;
      }
      let k = j + 1;
      let depth = 1;
      while (depth) {
        if (text[k] === '{') depth += 1;
        else if (text[k] === '}') depth -= 1;
        k += 1;
      }
      rules.push({ context, head, body: text.slice(j + 1, k - 1) });
      i = k;
    }
  }
  block('');
  return rules;
}

function declarations(body) {
  const list = [];
  for (const part of body.split(';')) {
    const match = part.match(/^\s*(--[\w-]+)\s*:/);
    if (match) list.push(match[1]);
  }
  return list;
}

const rules = parseRules(css);
const rootRule = (selector) => rules.find((rule) => !rule.context && rule.head === selector);

const themes = ['dark'];
for (const rule of rules) {
  const match = !rule.context && rule.head.match(/^:root\[data-theme="([\w-]+)"\]$/);
  if (match && !themes.includes(match[1])) themes.push(match[1]);
}

// Variables effectives d'un thème : :root, puis les surcharges du thème.
function themeVariables(theme) {
  const names = new Set(declarations(rootRule(':root').body));
  const own = rootRule(`:root[data-theme="${theme}"]`);
  if (own) declarations(own.body).forEach((name) => names.add(name));
  return names;
}

// Variables posées ailleurs que sur le thème : règles locales ou setProperty côté JS.
function localVariables() {
  const names = new Set();
  for (const rule of rules) {
    if (!rule.context && /^:root(\[data-theme="[\w-]+"\])?$/.test(rule.head)) continue;
    declarations(rule.body).forEach((name) => names.add(name));
  }
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) {
        const source = fs.readFileSync(full, 'utf8');
        for (const match of source.matchAll(/setProperty\(\s*["'`](--[\w-]+)["'`]/g)) names.add(match[1]);
      }
    }
  };
  walk(publicDir);
  return names;
}

// Variables utilisées sans valeur de repli : var(--nom) sans virgule.
function requiredVariables() {
  const names = new Set();
  for (const match of css.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
    if (match[2] === ')') names.add(match[1]);
  }
  return names;
}

test('styles.css declares the seven expected themes', () => {
  assert.deepEqual(
    [...themes].sort(),
    ['anime', 'anime-oled', 'cyber', 'dark', 'ember', 'kraken', 'manga']
  );
});

test('every theme defines all the variables the stylesheet uses', () => {
  const local = localVariables();
  const required = [...requiredVariables()];
  assert.ok(required.length > 10, 'the stylesheet should use theme variables');
  for (const theme of themes) {
    const defined = themeVariables(theme);
    const missing = required.filter((name) => !defined.has(name) && !local.has(name));
    assert.deepEqual(missing, [], `theme ${theme} lacks: ${missing.join(', ')}`);
  }
});

test('every theme overrides the same palette as the others', () => {
  // Chaque thème autre que dark redéfinit toute la palette : pas de couleur héritée par oubli.
  const palette = [...declarations(rootRule(':root').body)].filter((name) => name !== '--preview-progress');
  for (const theme of themes.filter((name) => name !== 'dark')) {
    const own = new Set(declarations(rootRule(`:root[data-theme="${theme}"]`).body));
    const missing = palette.filter((name) => !own.has(name));
    assert.deepEqual(missing, [], `theme ${theme} inherits from :root: ${missing.join(', ')}`);
  }
});

test('no variable is used without a definition', () => {
  const local = localVariables();
  const defined = themeVariables('dark');
  const undefinedNames = [...requiredVariables()].filter((name) => !defined.has(name) && !local.has(name));
  assert.deepEqual(undefinedNames, []);
});
