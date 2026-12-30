import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

function jsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...jsFiles(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

const modules = jsFiles(path.join(root, 'js'));

test('structure: every local ES module import resolves to a file', () => {
  for (const file of modules) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(file), match[1]);
      assert.ok(fs.existsSync(target), `${path.relative(root, file)} imports missing ${match[1]}`);
    }
  }
});

test('structure: service worker precache lists every module and existing asset', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const block = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
  assert.ok(block, 'APP_SHELL array not found');
  const entries = [...block[1].matchAll(/'(\.\/[^']*)'/g)].map((m) => m[1]);

  for (const entry of entries) {
    if (entry === './') continue;
    const filePath = entry.split('?')[0];
    assert.ok(fs.existsSync(path.join(root, filePath)), `APP_SHELL entry missing on disk: ${entry}`);
  }

  const expectedModules = modules
    .map((file) => `./${path.relative(root, file).split(path.sep).join('/')}`)
    .sort();
  const precachedModules = entries.filter((entry) => entry.startsWith('./js/')).sort();
  assert.deepEqual(precachedModules, expectedModules);
});
