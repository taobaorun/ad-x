import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { plan, postSlots, inputs, modeOf } from '../skills/shared/renderer/modes.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const example = (theme) => read('skills/ad-x-breakdown/templates/' + theme + '.json');
const native = { skip: process.env.AD_X_BREAKDOWN_RENDER !== '1' };
const post = resolve('skills/ad-x-breakdown/scripts/render.mjs');
const article = resolve('skills/ad-x-article/scripts/render.mjs');
const assets = resolve('skills/shared/assets');
function work(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ad-x visuals '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const run = (cli, dir, spec, out) => {
  writeFileSync(join(dir, 'job.json'), JSON.stringify(spec));
  return execFileSync(process.execPath, [cli, 'job.json', out], {
    cwd: dir,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 60000,
  });
};

test('prompt planning honors independent mode and slots without exposing working notes', () => {
  for (const theme of ['mono', 'paper', 'panorama', 'folio']) {
    const spec = example(theme);
    (spec.steps ?? spec.sheets ?? spec.pages)[0].evidence = 'do-not-share';
    const slots = postSlots(spec);
    assert.deepEqual(plan(spec, slots), []);
    spec.renderMode = 'model';
    spec.evidence = 'do-not-share';
    const jobs = plan(spec, slots);
    assert.equal(jobs.length, theme === 'panorama' ? 1 : slots.length);
    assert.ok(jobs.every((j) => !j.transparent && !j.prompt.includes('do-not-share')));
    const selected = slots[1].key;
    spec.renderMode = 'hybrid';
    spec.visuals = { [selected]: 'illustration.png' };
    const [job] = plan(spec, slots);
    assert.equal(job.key, selected);
    assert.ok(job.transparent);
    assert.equal(job.file, 'illustration.png');
    spec.method = 'ideas';
    assert.deepEqual(plan(spec, slots), [job]);
    assert.throws(() => inputs({ ...spec, renderMode: 'program' }, slots, assets), /Remove visuals/);
    assert.throws(
      () => inputs({ ...spec, visuals: { [selected]: '../escape.png' } }, slots, assets),
      /Unsafe/,
    );
  }
  assert.throws(() => modeOf({ theme: 'mono', renderMode: 'unknown' }), /renderMode/);
});

test('Post hybrid and model preserve ordering, reject missing art and keep previous outputs', native, (t) => {
  const dir = work(t),
    spec = example('mono');
  spec.pages.length = 1;
  spec.renderMode = 'hybrid';
  spec.visuals = { cover: 'portrait.png' };
  cpSync(join(assets, 'folio-reader.png'), join(dir, 'portrait.png'));
  const tasks = JSON.parse(run(post, dir, spec, '--plan'));
  assert.deepEqual(
    tasks.map((j) => j.key),
    ['cover'],
  );
  run(post, dir, spec, 'mixed');
  assert.equal(readFileSync(join(dir, 'mixed/post.txt'), 'utf8'), spec.post);
  spec.renderMode = 'model';
  assert.throws(() => run(post, dir, spec, 'incomplete'), /Missing/);
  assert.ok(!existsSync(join(dir, 'incomplete')));
  spec.visuals = { cover: 'mixed/images/00.png', '01': 'mixed/images/01.png' };
  run(post, dir, spec, 'complete');
  assert.throws(() => run(post, dir, spec, 'complete'), /overwrite/);
  for (const name of ['00.png', '01.png']) {
    const png = readFileSync(join(dir, 'complete/images', name));
    assert.equal(png.readUInt32BE(16), 2160);
    assert.equal(png.readUInt32BE(20), 2700);
  }
});

test('hybrid panorama keeps the full master and joins after changing the second scene', native, async (t) => {
  const dir = work(t),
    spec = example('panorama');
  spec.steps = [spec.steps[0], spec.steps[4], spec.steps[6]];
  spec.renderMode = 'hybrid';
  spec.visuals = { '02': 'drawing.png' };
  cpSync(join(assets, 'ad-scan.png'), join(dir, 'drawing.png'));
  run(post, dir, spec, 'mixed');
  const { bitmap } = await import('../skills/shared/renderer/canvas.mjs');
  const { createRequire } = await import('node:module');
  const { createCanvas } = createRequire(resolve('skills/shared/package.json'))('@napi-rs/canvas');
  const master = await bitmap(join(dir, 'mixed/panorama.png'));
  const canvas = createCanvas(master.width, master.height),
    ctx = canvas.getContext('2d');
  ctx.drawImage(master, 0, 0);
  for (const [x, y] of [
    [1536, 2360],
    [3072, 1152],
  ]) {
    const left = ctx.getImageData(x - 1, 0, 1, 4096).data,
      right = ctx.getImageData(x, 0, 1, 4096).data;
    assert.deepEqual(left, right);
    assert.equal(left[y * 4], 255);
  }
  spec.renderMode = 'model';
  spec.visuals = { panorama: 'mixed/panorama.png' };
  run(post, dir, spec, 'model');
  assert.deepEqual(
    readFileSync(join(dir, 'mixed/images/02.png')),
    readFileSync(join(dir, 'model/images/02.png')),
  );
});

test('Article modes share the same HTML body, copy controls and original local media', native, (t) => {
  const dir = work(t),
    spec = read('skills/ad-x-article/templates/article.json');
  cpSync(join(assets, 'folio-reader.png'), join(dir, 'reader.png'));
  writeFileSync(
    join(dir, 'article.md'),
    '# Title\n\nFirst\n\n![Diagram](figure:save)\n\n## Later\n\n![Screenshot](reader.png)\n\nEnd',
  );
  spec.renderMode = 'hybrid';
  spec.visuals = { cover: 'reader.png' };
  run(article, dir, spec, 'mixed');
  spec.renderMode = 'model';
  delete spec.visuals;
  assert.deepEqual(
    JSON.parse(run(article, dir, spec, '--plan')).map((j) => j.key),
    ['cover', 'save'],
  );
  spec.visuals = { cover: 'mixed/images/00.png', save: 'mixed/images/01.png' };
  run(article, dir, spec, 'model');
  for (const out of ['mixed', 'model']) {
    const html = readFileSync(join(dir, out, 'article.html'), 'utf8');
    assert.ok(html.includes('<article id="story">') && html.includes('data-copy="rich"'));
    assert.equal((html.match(/<figure>/g) ?? []).length, 3);
    assert.deepEqual(readFileSync(join(dir, out, 'images/02.png')), readFileSync(join(dir, 'reader.png')));
  }
  assert.deepEqual(readFileSync(join(dir, 'mixed/body.txt')), readFileSync(join(dir, 'model/body.txt')));
});
