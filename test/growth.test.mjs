import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parse } from '../dist/commands.js';
import { envelope, query } from '../dist/query.js';
import { render } from '../dist/output.js';

const root = resolve('skills/ad-x-growth');
const read = (file) => readFileSync(resolve(root, file), 'utf8');

test('growth is one self-contained skill with a complete plan and working relative links', () => {
  assert.match(read('SKILL.md'), /^---\nname: ad-x-growth\ndescription: .+\n---/);
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    for (const [, link] of read(file).matchAll(/\]\((?!https:)([^)]+)\)/g)) {
      const path = resolve(dirname(file), link);
      assert.ok(path.startsWith(root) && existsSync(path), link);
      if (path.endsWith('.md')) visit(path);
    }
  }
  visit(resolve(root, 'SKILL.md'));
  for (const dir of ['references', 'templates']) {
    for (const name of readdirSync(resolve(root, dir)))
      assert.ok(visited.has(resolve(root, dir, name)), name);
  }
  for (const [name, count] of [
    ['days', 30],
    ['starters', 40],
    ['interview', 10],
  ]) {
    const numbers = [...read(`references/${name}.md`).matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
    assert.deepEqual(
      numbers,
      Array.from({ length: count }, (_, i) => i + 1),
    );
  }
  assert.deepEqual(
    [...read('references/daily.md').matchAll(/^\| (\d+) /gm)].map((m) => +m[1]),
    [10, 15, 5, 20, 5, 5],
  );
  assert.equal(read('references/diagnosis.md').match(/^\| /gm).length - 1, 8);
});

const post = (index, views = 100) => ({
  type: 'status',
  id: `21345764299290380${String(index).padStart(2, '0')}`,
  text: `Scene ${index}`,
  author: { id: '101', screen_name: 'Max' },
  created_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
  views,
  replying_to: null,
  reposted_by: null,
});
const prior = () => Array.from({ length: 30 }, (_, i) => post(i));
const input = (items) => ({ ...envelope('posts'), data: { items } });
function review(data, exit = 0, size = 30) {
  const p = spawnSync(process.execPath, [resolve(root, 'scripts/review.mjs'), String(size)], {
    input: JSON.stringify(data),
    encoding: 'utf8',
  });
  assert.equal(p.status, exit, p.stderr);
  if (exit === 2) {
    assert.equal(p.stdout, '');
    return;
  }
  return JSON.parse(p.stdout);
}

test('rendered ad-x posts retain quotes and string IDs, screen only against older rows', async () => {
  const en = (s) => s;
  const spec = parse(['posts', 'Max', '--no-reposts', '--no-cache', '--limit', '60', '--json'], en, '1');
  const rows = prior();
  rows[1].views = 50000;
  const hit = { ...post(30, 500), quote: { id: '8', article: { created_at: '1970-01-01' } } };
  const r = envelope('posts');
  await query(spec, r, async () => Response.json({ code: 200, results: [...rows, hit, post(31, 499)] }));
  const out = review(JSON.parse(render(spec, r, en)), 0, 2);
  assert.deepEqual(out.candidateIds, [hit.id]);
  assert.deepEqual(
    out.rows.map((x) => x.id),
    [post(31).id, hit.id],
  );
  assert.equal(out.rows[1].kind, 'quote');
  assert.equal(out.rows[1].baselineViews, 100);
  assert.equal(out.medianViews, 499.5);
  assert.ok(out.warnings.includes('INVALID_DATE'));
  assert.equal(out.dateIssues.examples[0].path, 'results[30].quote.article.created_at');
});

test('review excludes duplicates, replies, reposts and undated records; unknown views are not zero', () => {
  const stats = review(
    input([
      post(1, 0),
      post(2, null),
      post(1),
      { ...post(3), replying_to: {} },
      { ...post(4), reposted_by: {} },
      { ...post(5), created_at: null },
      post(6, 8),
    ]),
  );
  assert.deepEqual(stats.excluded, { duplicate: 1, reply: 1, repost: 1, undated: 1 });
  assert.equal(stats.rows.length, 3);
  assert.equal(stats.knownViews, 2);
  assert.equal(stats.medianViews, 4);
  assert.equal(stats.rows[0].likes, null);
  assert.equal(review(input([])).medianViews, null);
  assert.equal(review(input([post(1, 0)])).topTenShare, null);
  assert.equal(review(input(prior())).topTenShare, 1 / 3);
});

test('insufficient, partial, undated, zero or missing history never promotes a hit', () => {
  const hit = post(30, 9000);
  for (const history of [
    prior().slice(1),
    prior().map((x) => ({ ...x, views: 0 })),
    [post(0, null), ...prior().slice(1)],
    [...prior(), { ...post(31), created_at: null }],
    [...prior(), { ...post(31), created_at: hit.created_at }],
    [...prior(), { ...post(31), created_at: post(0).created_at }],
  ]) {
    const out = review(input([...history, hit]));
    assert.equal(out.rows[0].baselineViews, null);
    assert.deepEqual(out.candidateIds, []);
  }
  const data = input([...prior(), hit]);
  data.meta.partial = true;
  data.error = { code: 'RATE_LIMITED' };
  const out = review(data, 5);
  assert.equal(out.partial, true);
  assert.equal(out.errorCode, 'RATE_LIMITED');
  assert.deepEqual(out.candidateIds, []);
});

test('review rejects failed, projected, mixed-author and wrong-command inputs', () => {
  for (const data of [
    envelope('posts'),
    { ...input([]), error: { code: 'UPSTREAM' } },
    input([{ id: '4', views: 5 }]),
    input([post(1), { ...post(2), author: { id: '102' } }]),
    { ...input([]), command: 'replies' },
  ])
    review(data, 2);
});
