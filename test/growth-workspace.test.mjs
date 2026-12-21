import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

function setup(t) {
  const home = realpathSync(mkdtempSync(resolve('.growth-test-')));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const folder = join(home, 'Private notes 中文');
  const state = join(home, '.ad-x-growth');
  const pointer = join(state, 'workspace.json');
  const progress = join(folder, 'progress.md');
  mkdirSync(folder);
  writeFileSync(progress, 'Day 12: private text');
  function run(...args) {
    return spawnSync(process.execPath, [resolve('skills/ad-x-growth/scripts/workspace.mjs'), ...args], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
    });
  }
  return { home, folder, state, pointer, progress, run };
}

test('first launch creates nothing; remembering and forgetting across processes affect only the pointer', (t) => {
  const { folder, state, pointer, progress, run } = setup(t);
  assert.deepEqual(JSON.parse(run('lookup').stdout), { directory: null });
  assert.ok(!existsSync(state));
  assert.equal(run('remember', folder).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(pointer, 'utf8')), { version: 1, directory: folder });
  if (process.platform !== 'win32') assert.equal(statSync(pointer).mode & 0o077, 0);
  assert.deepEqual(JSON.parse(run('lookup').stdout), { directory: folder });
  assert.equal(run('forget').status, 0);
  assert.equal(run('forget').status, 0);
  assert.equal(existsSync(pointer), false);
  assert.equal(readFileSync(progress, 'utf8'), 'Day 12: private text');
});

test('invalid or conflicting choices cannot initialize or overwrite the default workspace', (t) => {
  const { home, folder, state, pointer, run } = setup(t);
  for (const path of ['relative', home, join(home, 'unknown')])
    assert.equal(run('remember', path).status, 2);
  assert.ok(!existsSync(state));
  assert.equal(run('remember', folder).status, 0);
  const other = join(home, 'other');
  mkdirSync(other);
  writeFileSync(join(other, 'progress.md'), 'another account');
  assert.equal(run('remember', other).status, 2);
  assert.deepEqual(JSON.parse(run('lookup').stdout), { directory: folder });
  for (const invalid of [
    '{',
    '{"version":1,"directory":"../untrusted"}',
    '{"version":2,"directory":"/"}',
  ]) {
    writeFileSync(pointer, invalid);
    const result = run('lookup');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.equal(readFileSync(pointer, 'utf8'), invalid);
  }
});

test('checking a moved workspace fails without replacing the pointer or creating records', (t) => {
  const { folder, pointer, progress, run } = setup(t);
  assert.equal(run('remember', folder).status, 0);
  const saved = JSON.parse(run('lookup').stdout);
  assert.deepEqual(JSON.parse(run('check', saved.directory).stdout), { available: true });
  rmSync(progress);
  assert.equal(run('check', saved.directory).status, 2);
  assert.ok(!existsSync(progress));
  rmSync(folder, { recursive: true });
  assert.equal(run('check', saved.directory).status, 2);
  assert.ok(existsSync(pointer));
  assert.ok(!existsSync(folder));
});

test(
  'workspace discovery refuses links to other records or pointer stores',
  { skip: process.platform === 'win32' },
  (t) => {
    const { home, folder, state, pointer, progress, run } = setup(t);
    const alias = join(home, 'alias');
    symlinkSync(folder, alias);
    assert.equal(run('remember', alias).status, 2);
    symlinkSync(folder, state);
    assert.equal(run('remember', folder).status, 2);
    assert.equal(run('lookup').status, 2);
    rmSync(state);
    mkdirSync(state, { mode: 0o700 });
    symlinkSync(progress, pointer);
    assert.equal(run('lookup').status, 2);
    assert.equal(run('forget').status, 2);
    assert.equal(readFileSync(progress, 'utf8'), 'Day 12: private text');
    rmSync(pointer);
    rmSync(progress);
    const unrelated = join(home, 'unrelated.md');
    writeFileSync(unrelated, 'private notes');
    symlinkSync(unrelated, progress);
    assert.equal(run('check', folder).status, 2);
    assert.equal(run('remember', folder).status, 2);
  },
);
