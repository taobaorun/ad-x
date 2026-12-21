import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { client } from '../dist/http.js';
import { envelope, query } from '../dist/query.js';
import { parse } from '../dist/commands.js';

// Exercise real fetch/body reads in isolation; there is no CLI option for alternate origins.
async function local(t, handler) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return new URL(`http://127.0.0.1:${server.address().port}/`);
}
test('HTTP transport rejects redirects, preserves split multibyte text and caps response bytes', async (t) => {
  const url = await local(t, (req, res) => {
    if (req.url === '/redirect') {
      res.writeHead(302, { location: '/' });
      res.end();
      return;
    }
    if (req.url === '/big') {
      res.end(Buffer.alloc(32 * 1024 * 1024 + 1, 32));
      return;
    }
    const bytes = Buffer.from('{"code":200,"text":"你好🧵"}\r\n');
    res.write(bytes.subarray(0, 22));
    setTimeout(() => res.end(bytes.subarray(22)), 10);
  });
  let raw = '';
  const get = client((body) => (raw = body));
  assert.equal((await get(url)).text, '你好🧵');
  assert.ok(raw.endsWith('\r\n'));
  await assert.rejects(get(new URL('/redirect', url)), { code: 'UPSTREAM' });
  await assert.rejects(get(new URL('/big', url)), { code: 'BUDGET' });
});
test(
  'interrupt while awaiting HTTP exits 130 without late stdout',
  { skip: process.platform === 'win32', timeout: 6000 },
  async (t) => {
    let ready;
    const started = new Promise((resolve) => (ready = resolve));
    const url = await local(t, (_req, res) => {
      res.write('{"code":200,');
      ready();
    });
    const init = `const realFetch=globalThis.fetch; globalThis.fetch=(_,opts)=>realFetch('${url}',opts)`;
    const child = spawn(process.execPath, [
      '--import',
      'data:text/javascript,' + encodeURIComponent(init),
      'dist/cli.js',
      'profile',
      'test',
      '--json',
    ]);
    t.after(() => {
      if (child.exitCode === null) child.kill();
    });
    let stdout = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    await once(child, 'spawn');
    // Wait until the request has reached the server, not an arbitrary sleep.
    await started;
    const closed = once(child, 'close');
    child.kill('SIGINT');
    assert.equal((await closed)[0], 130);
    assert.equal(stdout, '');
  },
);
test('validates response families and preserves article listing vs article reading', async () => {
  const user = { id: '22', screen_name: 'Tom' };
  const item = {
    id: '234',
    type: 'status',
    text: 'hello',
    author: user,
    article: { title: 'article A' },
    created_at: '2026-05-04T11:00:00Z',
  };
  for (const [arg, data, key] of [
    ['about Tom', { about_account: { based_in: 'UTC' } }, 'about_account'],
    ['profile Tom', { user }, 'user'],
    ['trends', { trends: [{ name: 'Test' }] }, 'items'],
    ['articles Tom', { results: [item] }, 'items'],
    ['media Tom', { results: [item] }, 'items'],
    ['following Tom', { results: [user] }, 'items'],
    ['reposters 234', { results: [user] }, 'items'],
    ['latest Tom --type article', { results: [item] }, 'items'],
    [
      'posts Tom --groupthreads',
      { results: [{ type: 'thread', conversation_id: '234', statuses: [item], truncated: true }] },
      'items',
    ],
  ]) {
    const spec = parse(arg.split(' '), (e) => e, '1');
    const r = envelope(spec.name);
    await query(spec, r, async () => Response.json({ code: 200, ...data }));
    assert.ok(r.data[key]);
    if (key === 'items') assert.equal(r.meta.returned, 1);
    await assert.rejects(
      query(spec, envelope(spec.name), async () => Response.json({ code: 200, bad: 'shape' })),
      { code: 'INVALID_RESPONSE' },
    );
  }
});
