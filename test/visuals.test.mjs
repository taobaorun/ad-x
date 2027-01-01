import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { plan, articleSlots, postSlots, inputs, modeOf } from '../skills/shared/renderer/modes.mjs';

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
  for (const theme of ['mono', 'paper', 'panorama', 'folio', 'mosen']) {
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

test('mosen uses a quiet cover and outward-facing figure in both formats', () => {
  const deck = example('mosen');
  const article = read('skills/ad-x-article/templates/article.json');
  article.theme = 'mosen';
  const formats = [
    [deck, postSlots(deck)],
    [article, articleSlots(article, ['gap', 'save'])],
  ];
  for (const [spec, slots] of formats) {
    assert.equal(slots[0].key, 'cover');
    const jobs = plan({ ...spec, renderMode: 'model' }, slots);
    assert.match(jobs[0].prompt, /Standing quietly.*facing right/);
    assert.ok(jobs.slice(1).every(job => /Seated facing right.*outer margin/.test(job.prompt)));
    const [art] = plan({ ...spec, renderMode: 'hybrid' }, slots);
    assert.match(art.prompt, /Leave out the character/);
    assert.equal(art.transparent, true);
  }
  assert.doesNotMatch(JSON.stringify(formats[0][1][0].data), /"index"|"hero"/);
  assert.throws(() => postSlots({ ...example('folio'), theme: 'mosen' }), /compatible layout/);
  assert.throws(() => postSlots({ ...example('panorama'), theme: 'mosen' }), /compatible layout/);
});

test('legacy Post drafts produce the same plan as mosen', (t) => {
  const dir = work(t);
  const spec = { ...example('mosen'), renderMode: 'model' };
  assert.equal(run(post, dir, { ...spec, theme: 'ribbon' }, '--plan'), run(post, dir, spec, '--plan'));
});

test('mosen draws illustrated and ordinary pages, preserves the seated pose and validates the icon list', native, async (t) => {
  const dir = work(t);
  const spec = example('mosen');
  run(post, dir, spec, 'deck');
  const { bitmap } = await import('../skills/shared/renderer/canvas.mjs');
  const { createRequire } = await import('node:module');
  const { createCanvas } = createRequire(resolve('skills/shared/package.json'))('@napi-rs/canvas');
  const ctx = createCanvas(1080, 1350).getContext('2d');
  function coverage(x, y, w, h, color) {
    const { data } = ctx.getImageData(x, y, w, h);
    let count = 0;
    for (let k = 0; k < data.length; k += 4)
      if (color(data[k], data[k + 1], data[k + 2])) count++;
    return count / (w * h);
  }
  const ink = r => r < 80;
  const red = (r, g, b) => r > 145 && g < 120 && b < 95;
  for (const [i, key] of ['00', '01', '02'].entries()) {
    const image = await bitmap(join(dir, 'deck/images', key + '.png'));
    assert.deepEqual([image.width, image.height], [2160, 2700]);
    ctx.drawImage(image, 0, 0, 1080, 1350);
    if (!i) {
      assert.ok(coverage(310, 740, 100, 100, ink) > 0.7, 'cover figure');
      assert.ok(coverage(120, 842, 200, 75, red) > 0.15, 'ribbon trailing left');
    } else {
      assert.ok(coverage(936, 51, 60, 60, ink) > 0.8, 'seated figure at upper right');
      assert.ok(coverage(765, 100, 155, 55, red) > 0.3, 'ribbon behind the seated figure');
      assert.ok(coverage(1035, 228, 32, 12, ink) > 0.2, 'outer foot beyond the ledge');
      assert.ok(coverage(1020, 245, 26, 14, ink) > 0.2, 'second foot beyond the ledge');
      assert.equal(coverage(1072, 195, 8, 70, ink), 0, 'feet clear the edge of the canvas');
    }
  }
  spec.pages[0].diagram.icons[0][0] = 'unknown';
  assert.throws(() => run(post, dir, spec, 'invalid'), /Invalid mosen lane/);
  assert.ok(!existsSync(join(dir, 'invalid')));
});
