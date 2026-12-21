import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const user = {
  id: '962868617804206086',
  screen_name: 'Tom',
  followers: 10,
  description: 'private fixture',
};
const profile = { code: 200, user };
const miss = { code: 404 };
const sample = { code: 200, results: [{ author: user }] };
const idPath = `/2/profile/id:${user.id}`;

function sandbox(t) {
  const home = mkdtempSync(join(process.cwd(), '.cache-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = process.platform === 'darwin' ? join(home, 'Library', 'Caches') : home;
  const file = join(root, 'ad-x', 'users.json');
  function run(args, ...responses) {
    const mock = `const pages=${JSON.stringify(responses)}, urls=[];
      globalThis.fetch=async url=>{
        urls.push(decodeURIComponent(url.pathname+url.search));
        if (!pages.length) process.exit(99);
        return Response.json(pages.shift());
      };
      process.on('exit',()=>console.error(JSON.stringify(urls)))`;
    const result = spawnSync(
      process.execPath,
      [
        '--import',
        'data:text/javascript,' + encodeURIComponent(mock),
        'dist/cli.js',
        ...args.split(' '),
        ...(args.includes('--raw') ? [] : ['--json']),
      ],
      {
        env: { ...process.env, HOME: home, USERPROFILE: home, XDG_CACHE_HOME: home, LOCALAPPDATA: home },
        encoding: 'utf8',
        timeout: 5000,
      },
    );
    assert.ok([0, 3, 4].includes(result.status), result.stderr);
    const urls = JSON.parse(result.stderr.trim().split('\n').at(-1));
    return { ...JSON.parse(result.stdout), urls, exit: result.status };
  }
  return { run, file, read: () => JSON.parse(readFileSync(file, 'utf8')) };
}

test('a verified profile seeds a cross-process hint, not a cached result', (t) => {
  const { run, read } = sandbox(t);
  assert.deepEqual(run(`profile id:${user.id}`, profile).urls, [idPath]);
  const entry = read().users.tom;
  assert.deepEqual(Object.keys(entry).sort(), ['id', 'screen_name', 'verified_at']);
  assert.equal(entry.id, user.id);
  assert.deepEqual(run('profile Tom', profile).urls, ['/2/profile/Tom']);
  const live = { ...user, followers: 42, about_account: { based_in: 'France' } };
  const r = run('profile @TOM --about-account', miss, { code: 200, user: live });
  assert.deepEqual(r.urls, ['/2/profile/TOM?about_account=1', idPath + '?about_account=1']);
  assert.deepEqual(r.data.user, live);
  assert.deepEqual(r.meta.warnings, ['HANDLE_RESOLVED']);
  assert.equal(r.meta.pages, 1);
  const posts = run('posts Tom --count 3', miss, profile, { code: 200, results: [] });
  assert.deepEqual(posts.urls, ['/2/profile/Tom/statuses?count=3', idPath, idPath + '/statuses?count=3']);
});

test('cache bypass is local and leaves existing hints untouched', (t) => {
  const { run, read, file } = sandbox(t);
  assert.equal(run('profile Tom --no-cache', profile).exit, 0);
  assert.equal(run('profile Tom --raw', profile).code, 200);
  assert.equal(existsSync(file), false);
  run('profile Tom', profile);
  const before = read();
  const bypass = run('profile Tom --no-cache', miss, sample, profile);
  assert.equal(bypass.urls[0], '/2/profile/Tom');
  assert.match(bypass.urls[1], /\/Tom\/statuses/);
  assert.deepEqual(run('profile Tom --raw', miss).urls, ['/2/profile/Tom']);
  assert.deepEqual(read(), before);
});

test('reassigned handles require fresh verification and limits stop the lookup', (t) => {
  const { run, read } = sandbox(t);
  run('profile Tom', profile);
  const limited = run('profile Tom', miss, { code: 429 });
  assert.equal(limited.error.code, 'RATE_LIMITED');
  assert.equal(limited.urls.length, 2);
  const replacement = { ...user, id: '33' };
  const changed = run(
    'profile Tom',
    miss,
    { code: 200, user: { ...user, screen_name: 'Other' } },
    { code: 200, results: [{ author: replacement }] },
    { code: 200, user: replacement },
  );
  assert.equal(changed.data.user.id, '33');
  assert.equal(read().users.tom.id, '33');
  const gone = run('profile Tom', miss, miss, miss, miss);
  assert.equal(gone.exit, 3);
  assert.equal(gone.data, null);
  assert.equal(read().users.tom, undefined);
});

test('corrupt, expired and invalid hints do not become request targets', (t) => {
  const { run, file } = sandbox(t);
  mkdirSync(dirname(file), { recursive: true });
  const stale = new Date(Date.now() - 31 * 86400000).toISOString();
  for (const value of [
    'broken',
    { id: user.id, verified_at: stale },
    { id: '../bad', verified_at: new Date().toISOString() },
  ]) {
    const entry = { screen_name: 'Tom', ...value };
    writeFileSync(
      file,
      typeof value === 'string' ? value : JSON.stringify({ version: 1, users: { tom: entry } }),
    );
    const r = run('profile Tom', miss, sample, profile);
    assert.match(r.urls[1], /\/Tom\/statuses/);
    assert.equal(r.exit, 0);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).users.tom.id, user.id);
  }
});

test('writes retain 512 recent mappings and drop expired entries', (t) => {
  const { run, file, read } = sandbox(t);
  mkdirSync(dirname(file), { recursive: true });
  const users = {};
  for (let i = 1; i <= 513; i++) {
    users[`test${i}`] = {
      screen_name: `Test${i}`,
      id: String(i),
      verified_at: new Date(Date.now() - (i === 513 ? 31 * 86400000 : i * 1000)).toISOString(),
    };
  }
  writeFileSync(file, JSON.stringify({ version: 1, users }));
  assert.equal(run('profile Tom', profile).exit, 0);
  const saved = read().users;
  assert.equal(Object.keys(saved).length, 512);
  assert.equal(saved.tom.id, user.id);
  assert.equal(saved.test511.id, '511');
  assert.equal(saved.test512, undefined);
  assert.equal(saved.test513, undefined);
});

test('unavailable cache storage does not affect queries', (t) => {
  const { run, file } = sandbox(t);
  mkdirSync(file, { recursive: true });
  assert.equal(run('profile Tom', miss, sample, profile).exit, 0);
});
