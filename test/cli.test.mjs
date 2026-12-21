import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { parse } from '../dist/commands.js';
import { envelope, query, fail } from '../dist/query.js';
import { notices, render } from '../dist/output.js';

const en = (e) => e;
const parseLine = (line) => parse(line.split(' '), en, '1');
const user = { id: '1553503975', screen_name: 'Max', name: 'Max' };
const post = (id, extra = {}) => ({
  type: 'status',
  id,
  author: user,
  text: '你好 🧵',
  created_at: '2026-12-21T00:00:00Z',
  url: `https://x.com/Max/status/${id}`,
  ...extra,
});
const status = {
  code: 200,
  status: post('20'),
  thread: [post('20'), post('21', { text: 'part two' })],
  replies: [post('22', { replying_to: { status: '20' }, text: 'comment by author' })],
};
const page = (results, bottom = null) => ({ code: 200, results, cursor: { top: null, bottom } });
async function run(line, ...responses) {
  const spec = parseLine(line),
    r = envelope(spec.name),
    urls = [];
  let exit = 0,
    raw = '';
  try {
    await query(
      spec,
      r,
      async (url, opts) => {
        urls.push(new URL(url));
        assert.equal(opts.credentials, 'omit');
        assert.equal(opts.redirect, 'manual');
        const data = responses.shift();
        return data instanceof Response ? data : Response.json(data);
      },
      (body) => {
        raw = body;
      },
    );
  } catch (e) {
    exit = fail(r, e, en);
  }
  return { ...r, exit, urls, stdout: spec.format === 'raw' ? raw : render(spec, r, en) };
}
test('human profile separates biography, account background and image links in both locales', async () => {
  const profile = {
    ...user,
    description: 'Hello',
    location: 'Paris',
    website: { url: 'https://example.org/', display_url: 'example.org' },
    joined: 'Mon Feb 12 01:59:02 +0000 2018',
    protected: false,
    verification: { verified: true, type: 'individual' },
    likes: 0,
    avatar_url: 'https://example.org/avatar',
    banner_url: 'https://example.org/banner',
    about_account: { based_in: 'France', username_changes: { count: 0, last_changed_at: null } },
  };
  const line = 'profile Max --about-account';
  const result = await run(line, { code: 200, user: profile });
  assert.equal(result.urls.length, 1);
  assert.match(result.stdout, /Joined: 2018-02-1[12]/);
  assert.match(result.stdout, /Website: https:\/\/example.org\//);
  assert.match(result.stdout, /Verified \(Individual\).*Public/);
  assert.match(result.stdout, /Likes: 0/);
  assert.match(result.stdout, /Avatar: https:\/\/example.org\/avatar/);
  assert.match(result.stdout, /Banner: https:\/\/example.org\/banner/);
  const zh = render(parseLine(line), result, (_, translated) => translated);
  assert.match(zh, /个人认证.*公开/);
  assert.match(zh, /所在地: Paris/);
  assert.match(zh, /账号所在地区: France/);
  assert.match(zh, /用户名修改次数: 0/);
  assert.doesNotMatch(zh, /username_changes|\[object Object\]|null/);
  assert.deepEqual(JSON.parse(render(parseLine(line + ' --json'), result, en)).data.user, profile);
  assert.equal(render(parseLine(line + ' --fields name'), result, en), 'name: Max\n');
});

test('human profile distinguishes missing data from false and zero', async () => {
  const row = { ...user, joined: 'bad date', website: null, followers: 0 };
  const missing = await run('profile Max', { code: 200, user: row });
  assert.match(missing.stdout, /Joined: —/);
  assert.match(missing.stdout, /Followers: 0/);
  assert.doesNotMatch(missing.stdout, /Public|Unverified|undefined|null|Invalid Date|About this account/);
  const locked = { ...row, protected: true, verification: { verified: false } };
  assert.match((await run('profile Max', { code: 200, user: locked })).stdout, /Unverified.*Protected/);
});

// Independent operation/parameter snapshot of supported FxTwitter v2 GET operations.
const contract = {
  post: ['status/20', 'about_account aboutAccount lang captions'],
  thread: ['thread/20', 'about_account aboutAccount lang captions'],
  conversation: ['conversation/20', 'ranking_mode cursor about_account aboutAccount lang captions'],
  reposters: ['status/20/reposts', 'count cursor'],
  profile: ['profile/Max', 'about_account aboutAccount'],
  about: ['profile/Max/about', ''],
  posts: ['profile/Max/statuses', 'count cursor since with_replies groupthreads lang'],
  articles: ['profile/Max/articles', 'count cursor lang'],
  media: ['profile/Max/media', 'count cursor lang'],
  followers: ['profile/Max/followers', 'count cursor'],
  following: ['profile/Max/following', 'count cursor'],
  trends: ['trends', 'type count'],
};
const values = {
  count: '3',
  cursor: 'a+b/=',
  lang: 'zh-cn',
  ranking_mode: 'recency',
  since: '1750000000',
  type: 'trending',
};
for (const [cmd, [path, parameters]] of Object.entries(contract))
  test(`GET ${path}`, () => {
    const base = cmd + (path.includes('Max') ? ' @Max' : path.includes('20') ? ' 20' : '');
    assert.equal(parseLine(base).url.href, 'https://api.fxtwitter.com/2/' + path);
    for (const param of parameters.split(' ').filter(Boolean)) {
      const value = values[param];
      const s = parseLine(base + ' --' + param.replaceAll('_', '-') + (value ? ' ' + value : ''));
      assert.deepEqual(Object.fromEntries(s.url.searchParams), { [param]: value || '1' });
    }
  });
function cli(args, body) {
  // A process-local fetch double exercises the real executable without a configurable API origin.
  const mock = `globalThis.fetch=async()=>{${body === undefined ? 'process.exit(99)' : `return Response.json(${JSON.stringify(body)})`}}`;
  return spawnSync(
    process.execPath,
    ['--import', 'data:text/javascript,' + encodeURIComponent(mock), 'dist/cli.js', ...args.split(' ')],
    { encoding: 'utf8', timeout: 5000 },
  );
}
test('offline bilingual discovery exactly matches the approved surface', () => {
  const all = cli('--help --json');
  assert.equal(all.status, 0);
  const list = JSON.parse(all.stdout).commands;
  assert.deepEqual(
    list.map((c) => c.name).sort(),
    [...Object.keys(contract), 'article', 'assets', 'replies', 'latest'].sort(),
  );
  for (const c of list) {
    assert.ok(c.example);
    assert.equal(JSON.parse(parseLine(c.name + ' --help -j')).commands.length, 1);
  }
  assert.match(cli('thread -h --locale zh').stdout, /帖子串/);
  assert.match(cli('replies --help --locale en').stdout, /comments/);
  assert.equal(cli('unknown --json').status, 2);
});
test('standalone process stdout, stderr, structured errors and exits', () => {
  const ok = cli('post 20 -j', status);
  assert.equal(ok.status, 0);
  assert.equal(ok.stderr, '');
  assert.equal(JSON.parse(ok.stdout).data.status.id, '20');
  const bad = cli('article 20 -j', status);
  assert.equal(bad.status, 3);
  assert.match(bad.stderr, /NO_ARTICLE/);
  assert.equal(JSON.parse(bad.stdout).error.code, 'NO_ARTICLE');
  assert.equal(cli('post 20 --raw', status).stdout, JSON.stringify(status));
  assert.equal(cli('post 20 --json', { code: 429 }).status, 4);
});
test('preserves IDs and rejects bad subjects or incompatible options locally', () => {
  assert.equal(
    parseLine('article https://x.com/Max/article/2134111191274328459?x=1').id,
    '2134111191274328459',
  );
  assert.equal(parseLine('profile https://twitter.com/Max/').id, 'Max');
  assert.equal(parseLine('profile ID:123').id, 'id:123');
  for (const line of [
    'profile 1 2',
    'profile @',
    'post https://x.com/i/article/123',
    'post https://x.com.evil/Max/status/20',
    'post https://foo@x.com/Max/status/20',
    'post 3',
    'posts Max --count 101',
    'posts Max --original --with-replies',
    'posts Max --cursor a --since 12',
    'posts Max --from 2026-02-31',
    'posts Max --last 0h',
    'trends --count 51',
    'trends --json --raw',
    'latest Max --raw --limit 2',
    'post 20 --fields __proto__.x',
    'assets 20 --type text',
    'replies 20 --ranking-mode foo',
  ])
    assert.throws(() => parseLine(line), { exit: 2 }, line);
});
test('same-author comments are replies, not thread entries', async () => {
  const thread = await run('thread 20 --format markdown', status);
  assert.match(thread.stdout, /part two/);
  assert.doesNotMatch(thread.stdout, /comment by author/);
  assert.equal(thread.stdout.match(/你好/g).length, 1);
  const both = await run('conversation 20', status);
  assert.match(both.stdout, /part two/);
  assert.match(both.stdout, /comment by author/);
  const comments = await run(
    'replies 20 --limit 3',
    { ...status, cursor: { bottom: 'another' } },
    { ...status, replies: [post('23')] },
  );
  assert.deepEqual(
    comments.data.items.map((i) => i.id),
    ['22', '23'],
  );
  assert.equal(comments.data.items[0].replying_to.status, '20');
  assert.equal((await run('replies 20', { ...status, replies: null })).exit, 3);
});
test('thread and replies preserve overlapping provider roles and expose a shared post key', async () => {
  const same = post('21', { replying_to: { status: '20' } });
  const thread = await run('thread 20 --json', { ...status, thread: [status.status, same] });
  const response = { ...status, thread: [status.status], replies: [same, post('22')] };
  const replies = await run('replies 20 --json', response);
  const conversation = await run('conversation 20 --json', response);
  assert.equal(thread.meta.postContext.source, 'thread');
  assert.equal(replies.meta.postContext.source, 'conversation.replies');
  assert.equal(conversation.meta.postContext.source, 'conversation');
  assert.equal(thread.data.thread[1].id, replies.data.items[0].id);
  assert.equal(replies.data.items[0].replying_to.status, '20');
  for (const result of [thread, replies, conversation]) {
    const context = JSON.parse(result.stdout).meta.postContext;
    assert.equal(context.focalId, '20');
    assert.equal(context.deduplicateBy, 'id');
    assert.equal(context.mayOverlap, true);
    assert.equal(result.urls.length, 1);
  }
  const overlap = await run('conversation 20', { ...response, thread: [same] });
  assert.deepEqual(overlap.meta.postContext.overlapIds, ['21']);
  assert.equal(overlap.data.replies.length, 2);
  assert.equal(conversation.meta.postContext.overlapIds, undefined);
});

const article = {
  id: '234',
  title: 'Title',
  created_at: '1970-01-01T00:00:00Z',
  content: {
    blocks: [
      { type: 'header-one', text: 'A' },
      { type: 'unordered-list-item', text: 'B' },
      { type: 'atomic', text: ' ', entityRanges: [{ key: 1 }] },
    ],
    entityMap: [{ key: '1', value: { data: { mediaItems: [{ mediaId: '23' }] } } }],
  },
  media_entities: [{ media_id: '23', media_info: { original_img_url: 'https://img.example/a' } }],
};
test('article reads only focal structured body and preserves distinct IDs', async () => {
  const r = await run('article 20 --format markdown', { ...status, status: post('20', { article }) });
  assert.equal(r.urls.length, 1);
  assert.equal(r.data.publication.id, '20');
  assert.equal(r.data.article.id, '234');
  assert.equal(r.data.article.created_at, null);
  assert.match(r.stdout, /## A[^]*- B[^]*img.example/);
  assert.equal(
    (await run('article 20', { ...status, status: post('20', { quote: { article } }) })).error.code,
    'NO_ARTICLE',
  );
  assert.equal(
    (
      await run('article 20', {
        ...status,
        status: post('20', { article: { preview_text: 'not complete' } }),
      })
    ).error.code,
    'ARTICLE_BODY_UNAVAILABLE',
  );
});
test('assets never follow links and filter by type', async () => {
  const data = {
    ...status,
    status: post('20', {
      article,
      text: 'https://example.org/ https://example.org/',
      media: {
        videos: [
          {
            url: 'https://v.test/0',
            formats: [{ url: 'https://v.test/1' }],
            captions: [{ url: 'https://v.test/sub' }],
          },
        ],
      },
    }),
  };
  const r = await run('assets 20', data);
  assert.equal(r.urls.length, 1);
  assert.deepEqual(
    r.data.items.map((x) => x.type),
    ['video', 'video', 'caption', 'link', 'image'],
  );
  const one = await run('assets 20 --type image', data);
  assert.equal(one.data.items.length, 1);
  assert.equal(one.urls[0].search, '');
});
test('date diagnostics locate nested provider fields without invalidating the enclosing post', async () => {
  const r = await run(
    'posts Max --limit 2 --fields id,created_at --json',
    page([post('20')], 'more'),
    page([post('21', { quote: { article } })]),
  );
  assert.equal(r.exit, 0);
  assert.deepEqual(r.meta.warnings, ['INVALID_DATE']);
  assert.deepEqual(JSON.parse(r.stdout).meta.dateIssues, {
    count: 1,
    examples: [{ page: 2, path: 'results[0].quote.article.created_at' }],
  });
  assert.match(notices(r, en), /results\[0\]\.quote\.article\.created_at/);
  assert.equal(r.data.items[1].created_at, '2026-12-21T00:00:00.000Z');
  assert.equal(r.data.items[1].quote.article.created_at, null);
  const many = await run(
    'posts Max',
    page(Array.from({ length: 15 }, (_, i) => post(String(20 + i), { article }))),
  );
  assert.equal(many.meta.dateIssues.count, 15);
  assert.equal(many.meta.dateIssues.examples.length, 8);
});

test('media keeps short manual pages resumable and fills a limit across page boundaries', async () => {
  const a = page([post('20')], 'one');
  const b = page([post('21')], 'two');
  const c = page([post('21'), post('22'), post('23')], 'three');
  const manual = await run('media Max --count 5 --json', a);
  assert.equal(manual.urls.length, 1);
  assert.equal(manual.meta.nextCursor, 'one');
  assert.ok(manual.meta.warnings.includes('MEDIA_SHORT_PAGE'));
  for (const subject of ['Max', 'id:1553503975']) {
    const r = await run(`media ${subject} --limit 4 --count 5 --json`, a, b, c);
    assert.equal(r.exit, 0);
    assert.deepEqual(
      r.data.items.map((x) => x.id),
      ['20', '21', '22', '23'],
    );
    assert.deepEqual(r.meta.mediaPages, [
      { received: 1, returned: 1 },
      { received: 1, returned: 1 },
      { received: 3, returned: 2 },
    ]);
    assert.deepEqual(
      r.urls.map((u) => u.searchParams.get('cursor')),
      [null, 'one', 'two'],
    );
    assert.equal(r.meta.nextCursor, 'three');
    assert.deepEqual(r.meta.warnings, []);
  }
  const cut = await run('media Max --limit 2', a, c);
  assert.deepEqual(cut.meta.mediaPages[1], { received: 3, returned: 1 });
  assert.equal(cut.meta.nextCursor, null);
  assert.deepEqual(cut.meta.warnings, ['PAGE_TRUNCATED']);
  const end = await run('media Max --count 5', page([post('20')]));
  assert.deepEqual(end.meta.warnings, []);
});

test('latest scans the whole sample, matches authors and keeps unknown views null', async () => {
  const r = await run(
    'latest Max',
    page([
      post('21'),
      post('22', { author: user, created_at: '2026-12-22' }),
      post('23', { author: { screen_name: 'Other' } }),
      post('24', { replying_to: { status: '22' } }),
    ]),
  );
  assert.deepEqual(
    r.data.items.map((x) => x.id),
    ['22'],
  );
  assert.equal(r.data.items[0].views, null);
  assert.ok(r.meta.warnings.includes('SAMPLE_ONLY'));
  assert.match(parseLine('latest Max --type article').url.pathname, /articles$/);
});
test('filter, page, deduplicate and never skip a truncated tail', async () => {
  const r = await run(
    'posts Max --original -n 2',
    page([post('20', { quote: {} }), post('21'), post('24', { reposted_by: user })], 'a+b'),
    page([post('21'), post('22'), post('23')], 'more'),
  );
  assert.equal(r.exit, 0);
  assert.deepEqual(
    r.data.items.map((i) => i.id),
    ['21', '22'],
  );
  assert.equal(r.urls[1].searchParams.get('cursor'), 'a+b');
  assert.equal(r.meta.nextCursor, null);
  assert.ok(r.meta.warnings.includes('PAGE_TRUNCATED'));
  const manual = await run('followers Max --count 1', page([user, { ...user, id: '2' }], 'more'));
  assert.equal(manual.meta.returned, 2);
  assert.equal(manual.meta.nextCursor, 'more');
});
test('dates include UTC calendar end day; 204 means no update', async () => {
  const r = await run(
    'posts Max --from 2026-12-21 --to 2026-12-21',
    page([post('20'), post('21', { created_at: '2026-12-22' })]),
  );
  assert.equal(r.meta.returned, 1);
  const none = await run('posts Max --since 2026-12-01', new Response(null, { status: 204 }));
  assert.equal(none.meta.stop, 'no_update');
});
test('repeat cursor and later 429 preserve earlier results and signal partial exit', async () => {
  for (const [tail, code] of [
    [page([], 'x'), 'STALLED'],
    [new Response('rate', { status: 429 }), 'RATE_LIMITED'],
  ]) {
    const r = await run('posts Max --limit 5', page([post('20')], 'x'), tail);
    assert.equal(r.exit, 5);
    assert.equal(r.meta.partial, true);
    assert.equal(r.meta.returned, 1);
    assert.equal(r.error.code, code);
    assert.equal(r.urls.length, 2);
  }
});
test('a handle 404 recovers the requested profile by verified ID, never from timeline context', async () => {
  const lookup = page([post('10', { author: { id: '11', screen_name: 'Other' } }), post('20'), post('21')]);
  const verified = { ...user, about_account: { based_in: 'France' } };
  const r = await run(
    'profile --about-account @mAX --json',
    Response.json({ code: 404, message: 'User not found' }, { status: 404 }),
    lookup,
    { code: 200, user: verified },
  );
  assert.equal(r.exit, 0);
  assert.deepEqual(
    r.urls.map((url) => decodeURIComponent(url.pathname + url.search)),
    [
      '/2/profile/mAX?about_account=1',
      '/2/profile/mAX/statuses?with_replies=1&count=1',
      '/2/profile/id:1553503975?about_account=1',
    ],
  );
  assert.deepEqual(JSON.parse(r.stdout).data, { user: verified });
  assert.equal(r.meta.pages, 1);
  assert.deepEqual(r.meta.warnings, ['HANDLE_RESOLVED']);
});

test('ID recovery preserves the requested timeline, cursor and page accounting', async () => {
  const r = await run(
    'posts Max --lang en --count 1 --limit 2',
    { code: 404 },
    page([post('10')]),
    { code: 200, user },
    page([post('20')], 'next'),
    page([post('21')]),
  );
  assert.equal(r.exit, 0);
  assert.equal(r.meta.pages, 2);
  assert.deepEqual(
    r.data.items.map((row) => row.id),
    ['20', '21'],
  );
  assert.deepEqual(
    r.urls.slice(3).map((u) => decodeURIComponent(u.pathname + u.search)),
    [
      '/2/profile/id:1553503975/statuses?lang=en&count=1',
      '/2/profile/id:1553503975/statuses?lang=en&count=1&cursor=next',
    ],
  );
});

test('no identity is inferred from unrelated, ambiguous, unsafe or renamed accounts', async () => {
  for (const responses of [
    [page([]), page([])],
    [page([post('20', { author: { ...user, screen_name: 'Max2' } })]), { code: 404 }],
    [page([post('20'), post('21', { author: { ...user, id: '12' } })])],
    [page([post('20', { author: { ...user, id: '../bad' } })])],
    [page([post('20')]), { code: 200, user: { ...user, screen_name: 'Renamed' } }],
    [page([post('20')]), { code: 200, user: { ...user, id: '12' } }],
  ]) {
    const r = await run('profile Max', { code: 404 }, ...responses);
    assert.equal(r.exit, 3);
    assert.equal(r.error.code, 'NOT_FOUND');
    assert.equal(r.urls.length, responses.length + 1);
    assert.equal(r.data, null);
    assert.equal(r.meta.pages, 0);
  }
});

test('raw mode, explicit IDs, non-user queries, later pages and rate limits do not trigger lookups', async () => {
  for (const line of ['profile Max --raw', 'profile id:123', 'post 20']) {
    const r = await run(line, { code: 404 });
    assert.equal(r.exit, 3);
    assert.equal(r.urls.length, 1);
    if (line.endsWith('--raw')) assert.equal(r.stdout, '{"code":404}');
  }
  const partial = await run('posts Max --limit 2', page([post('20')], 'next'), { code: 404 });
  assert.equal(partial.exit, 5);
  assert.equal(partial.urls.length, 2);
  for (const responses of [[{ code: 429 }], [{ code: 404 }, { code: 429 }]]) {
    const r = await run('profile Max', ...responses);
    assert.equal(r.error.code, 'RATE_LIMITED');
    assert.equal(r.urls.length, responses.length);
  }
});

test('article hints can recover a missing timeline, but access restrictions stop immediately', async () => {
  const miss = { code: 404 };
  const r = await run('profile Max', miss, miss, page([post('20')]), { code: 200, user });
  assert.equal(r.exit, 0);
  assert.equal(r.urls[2].pathname, '/2/profile/Max/articles');
  assert.equal(r.urls.length, 4);
  const denied = await run('profile Max', miss, { code: 403 });
  assert.equal(denied.error.code, 'RESTRICTED');
  assert.equal(denied.urls.length, 2);
  const unresolved = await run('profile Max', miss, miss, miss);
  assert.equal(unresolved.exit, 3);
  assert.equal(unresolved.urls.length, 3);
  assert.match(unresolved.error.message, /@Max.*id:/);
});

test('provider errors, transient retry and unsafe identifiers', async () => {
  assert.equal(
    (await run('profile Max', new Response('bad', { status: 503 }), { code: 200, user })).exit,
    0,
  );
  assert.equal(
    (await run('profile Max', { code: 200, user: { id: 999999999999999900 } })).error.code,
    'INVALID_RESPONSE',
  );
  assert.equal((await run('profile Max --raw', new Response('<html>error</html>'))).stdout, '');
});
test('field projections, safe CSV, missing values and terminal escapes', async () => {
  const product = page([post('20', { text: '=cmd,"hi"\n', views: 0 })]);
  const csv = await run('posts Max --fields text,views --format csv', product);
  assert.equal(csv.stdout, `"text","views"\r\n"'=cmd,""hi""\n","0"\r\n`);
  const field = await run('posts Max --fields author.screen_name,views,likes -j', product);
  assert.deepEqual(JSON.parse(field.stdout).data.items, [
    { 'author.screen_name': 'Max', views: 0, likes: null },
  ]);
  const plain = await run('posts Max --fields views --format text', product);
  assert.equal(plain.stdout, '0\n');
  assert.ok(!(await run('posts Max', page([post('20', { text: '\x1b[31m' })]))).stdout.includes('\x1b'));
});
