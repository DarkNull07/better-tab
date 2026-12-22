// The package itself: the manifest is valid, every file it (and the pages) point to exists,
// every script parses, and every import points at a real file.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);

test('manifest: MV3, a proper version, and every file it names exists', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  const files = [
    ...Object.values(manifest.icons || {}),
    ...Object.values(manifest.action?.default_icon || {}),
    manifest.chrome_url_overrides?.newtab,
    manifest.background?.service_worker,
    ...(manifest.content_scripts || []).flatMap((c) => [...(c.js || []), ...(c.css || [])]),
  ].filter(Boolean);
  for (const f of files) assert.ok(exists(f), `manifest names ${f}, which is missing`);
});

test('pages: every script and stylesheet they load exists', () => {
  for (const html of fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'))) {
    const src = fs.readFileSync(path.join(ROOT, html), 'utf8');
    for (const [, ref] of src.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"#?]+)"/g)) {
      if (/^(https?:|data:|chrome:)/.test(ref)) continue;
      assert.ok(exists(ref), `${html} loads ${ref}, which is missing`);
    }
  }
});

test('scripts: every file parses', () => {
  for (const f of jsFiles) {
    const r = spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});

test('scripts: every import points at a file that exists and exports that name', () => {
  const exportsOf = new Map();
  const names = (f) => {
    if (!exportsOf.has(f)) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const set = new Set();
      for (const [, n] of s.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)/gm)) set.add(n);
      for (const [, list] of s.matchAll(/^export\s*\{([^}]+)\}/gm)) for (const part of list.split(',')) set.add(part.trim().split(/\s+as\s+/).pop());
      exportsOf.set(f, set);
    }
    return exportsOf.get(f);
  };
  for (const f of jsFiles) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const [, what, from] of s.matchAll(/^import\s+([^'"]*?)\s*from\s+['"](\.[^'"]+)['"]/gm)) {
      const target = path.posix.join(path.posix.dirname(f), from);
      assert.ok(exists(target), `${f} imports ${from}, which is missing`);
      const m = what.match(/\{([^}]*)\}/);
      if (!m) continue;
      for (const part of m[1].split(',').map((x) => x.trim()).filter(Boolean)) {
        const name = part.split(/\s+as\s+/)[0];
        assert.ok(names(target).has(name), `${f} imports { ${name} } from ${from}, which doesn't export it`);
      }
    }
  }
});
