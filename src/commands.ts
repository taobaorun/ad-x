import { parseArgs } from 'node:util';

export type RecordData = Record<string, unknown>;
export const isRecord = (x: unknown): x is RecordData => !!x && typeof x === 'object' && !Array.isArray(x);
export const records = (x: unknown) => (Array.isArray(x) ? (x.filter(isRecord) as RecordData[]) : []);
export const clean = (s: string) =>
  s.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '');
export type Lang = (en: string, zh: string) => string;
export class Failure extends Error {
  constructor(
    readonly code: string,
    readonly exit: number,
    readonly en: string,
    readonly zh: string,
    readonly httpStatus: number | null = null,
    readonly upstreamCode: number | null = null,
  ) {
    super(en);
  }
}
function invalid(detail: string): never {
  throw new Failure(
    'INVALID_INPUT',
    2,
    `Invalid argument: ${detail}. See --help`,
    `参数不正确：${detail}。请查看 --help`,
  );
}

const page = 'count cursor limit';
const post = 'about-account aboutAccount lang captions';
const dates = 'from to last';
const filters = 'original no-reposts';
const timeline = `${page} lang ${dates}`;
type Subject = 'user' | 'post' | 'none';
function command(subject: Subject, path: string, flags: string, en: string, zh: string) {
  const accepted = flags.split(' ').filter(Boolean);
  if (subject === 'user') accepted.push('no-cache');
  return { subject, path, flags: accepted, en, zh };
}
export const commands = {
  post: command('post', 'status/:id', post, 'Read one post', '读取单条帖子'),
  article: command(
    'post',
    'status/:id',
    '',
    'Read the attached article (publication ID)',
    '读取长文正文（使用发布帖 ID）',
  ),
  thread: command('post', 'thread/:id', post, 'Read the ordered thread', '阅读帖子串'),
  conversation: command(
    'post',
    'conversation/:id',
    `${post} ranking-mode cursor`,
    'Show thread and replies',
    '查看帖子串和评论',
  ),
  replies: command(
    'post',
    'conversation/:id',
    `${post} ranking-mode cursor limit`,
    'List conversation comments; deduplicate by post ID when combining with thread',
    '列出会话评论；与帖子串合并时按帖子 ID 去重',
  ),
  reposters: command('post', 'status/:id/reposts', page, 'List reposters', '列出转帖用户'),
  assets: command(
    'post',
    'status/:id',
    'type',
    'Extract media and link URLs',
    '提取图片、视频、字幕和链接地址',
  ),
  profile: command('user', 'profile/:id', 'about-account aboutAccount', 'Show profile', '查看用户资料'),
  about: command('user', 'profile/:id/about', '', 'Show account background', '查看账号背景'),
  latest: command(
    'user',
    'profile/:id/statuses',
    `type count limit with-replies ${filters} ${dates}`,
    'Newest matching publications in the sample',
    '按发布时间查找样本内最新内容',
  ),
  posts: command(
    'user',
    'profile/:id/statuses',
    `${timeline} since with-replies groupthreads ${filters}`,
    'List posts',
    '列出帖子',
  ),
  articles: command(
    'user',
    'profile/:id/articles',
    timeline,
    'List article publications',
    '列出长文发布帖',
  ),
  media: command(
    'user',
    'profile/:id/media',
    timeline,
    'List media posts; use --limit N across pages',
    '列出媒体帖子；用 --limit N 跨页获取',
  ),
  followers: command('user', 'profile/:id/followers', page, 'List followers', '列出粉丝'),
  following: command('user', 'profile/:id/following', page, 'List followed accounts', '列出关注的账号'),
  trends: command('none', 'trends', 'count limit type', 'Show trending topics', '查看热门趋势'),
};
export type Command = keyof typeof commands;
const common = 'help version locale json raw format fields'.split(' ');
const formats = ['human', 'json', 'text', 'markdown', 'csv'];
const types: Partial<Record<Command, string[]>> = {
  trends: ['trending'],
  latest: ['post', 'article', 'media'],
  assets: ['image', 'video', 'link', 'caption'],
};
// A placeholder is empty for switches. The same descriptors drive parsing and offline discovery.
const options: Record<string, [string, string, string]> = {
  help: ['', 'Show help', '查看帮助'],
  version: ['', 'Show version', '查看版本'],
  locale: ['zh|en', 'Interface language', '界面语言'],
  json: ['', 'Structured JSON', '结构化 JSON'],
  raw: ['', 'One unmodified provider response', '上游单页原始响应'],
  format: [formats.join('|'), 'Output format', '输出格式'],
  fields: ['a,b.c', 'Select record fields', '选择记录字段'],
  'no-cache': ['', 'Skip reading and writing local user ID hints', '不读取或写入本地用户 ID 缓存'],
  'about-account': ['', 'Include account details', '包含账号背景'],
  aboutAccount: ['', 'Alias of --about-account', '账号背景兼容参数'],
  lang: ['language', 'Request provider translation', '请求上游翻译，例如 zh-cn'],
  captions: ['', 'Request caption tracks', '请求字幕轨道'],
  count: ['N', 'Page size, 1–100 (trends: 1–50)', '上游页大小 1–100（趋势 1–50）'],
  limit: ['N', 'Maximum output rows', '最多输出条数'],
  cursor: ['token', 'Start at provider cursor', '使用上游分页游标'],
  'ranking-mode': ['likes|recency', 'Reply ranking', '评论排序：热度或时间'],
  'with-replies': ['', 'Include replies', '包含回复'],
  'no-reposts': ['', 'Exclude reposts', '排除转帖'],
  original: ['', 'Exclude replies, reposts and quotes', '排除回复、转帖及引用帖'],
  groupthreads: ['', 'Preserve grouped threads', '按帖子串分组'],
  since: ['unix|date', 'Provider freshness check', '检查是否有更新，不作时间过滤'],
  from: ['ISO', 'Start (inclusive, dates UTC)', '开始时间（含，日期按 UTC）'],
  to: ['ISO', 'End (exclusive, date includes whole UTC day)', '结束时间（不含，日期则含当天 UTC）'],
  last: ['24h|7d', 'Relative time window', '最近 N 小时或 N 天'],
  type: ['type', 'Result type', '内容类型'],
};
const local = new Set([...common, 'limit', 'original', 'no-reposts', 'no-cache', 'from', 'to', 'last']);
const isCommand = (s: string): s is Command => Object.hasOwn(commands, s);
const aliases: Record<string, string> = { help: 'h', version: 'v', json: 'j', limit: 'n' };
export function language(argv: string[]): Lang {
  const i = argv.indexOf('--locale');
  const locale =
    (i >= 0 ? argv[i + 1] : argv.find((x) => x.startsWith('--locale='))?.slice(9)) ||
    process.env.LC_ALL ||
    process.env.LC_MESSAGES ||
    process.env.LANG ||
    Intl.DateTimeFormat().resolvedOptions().locale;
  return (en, zh) => (/^zh\b|^zh_/i.test(locale) ? zh : en);
}
function help(name: Command | undefined, json: boolean, t: Lang) {
  const list = (name ? [name] : (Object.keys(commands) as Command[])).map((key) => {
    const spec = commands[key];
    const argument = spec.subject === 'none' ? '' : spec.subject === 'post' ? ' <post-id|url>' : ' <user>';
    const example =
      `ad-x ${key}` +
      (spec.subject === 'post' ? ' 2134111191274328459' : spec.subject === 'user' ? ' Tom75921632' : '') +
      (spec.flags.includes('limit') ? ' --limit 5' : '');
    const flags = [...spec.flags, ...common].map((flag) => {
      const [value, en, zh] = options[flag];
      return {
        name: flag,
        short: aliases[flag],
        type: ['count', 'limit'].includes(flag) ? 'integer' : value ? 'string' : 'boolean',
        value: flag === 'type' ? types[key]!.join('|') : value,
        description: t(en, zh),
      };
    });
    return {
      name: key,
      description: t(spec.en, spec.zh),
      subject: spec.subject,
      usage: `ad-x ${key}${argument} [options]`,
      example,
      options: flags,
    };
  });
  if (json) return JSON.stringify({ version: 1, commands: list });
  const first = list[0];
  const lines = name
    ? [first.usage, first.description]
    : ['ad-x <command> [options]', '', ...list.map((c) => `  ${c.name.padEnd(16)}${c.description}`)];
  lines.push('', t('Options', '选项'));
  for (const o of first.options)
    if (name || common.includes(o.name))
      lines.push(`  ${o.short ? '-' + o.short + ', ' : '    '}--${o.name} ${o.value}  ${o.description}`);
  lines.push(
    '',
    t('Example', '示例') + ': ' + (name ? first.example : 'ad-x posts Tom75921632 --limit 5'),
    t(
      'User: name, @name, id:digits or profile URL. Use the publication ID, not /i/article/.',
      '用户：用户名、@用户名、id:数字 或主页链接。长文用发布帖 ID，不用 /i/article/。',
    ),
    t(
      'Results may be incomplete. Use ad-x <command> --help for details.',
      '上游数据可能不完整。查看详细参数：ad-x <命令> --help',
    ),
  );
  return lines.join('\n');
}
function subject(input: string, kind: Subject): string {
  if (kind === 'none') return '';
  const user = kind === 'user';
  let value = input;
  if (/^https?:/i.test(input)) {
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      return invalid('URL');
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !/^(www\.)?(x|twitter)\.com$/.test(url.hostname)
    )
      invalid('URL');
    const m = user
      ? /^\/([\w]+)\/?$/.exec(url.pathname)
      : /^\/(?!i\/article\/)[\w]+\/(?:article|status)\/(\d{2,20})\/?$/i.exec(url.pathname);
    if (!m) invalid(user ? 'profile URL' : 'post URL /status/<id>');
    value = m[1];
  }
  if (user && /^id:\d+$/i.test(value)) return value.toLowerCase();
  if (user) value = value.replace(/^@/, '');
  if (!(user ? /^\w+$/ : /^\d{2,20}$/).test(value)) invalid(user ? 'user' : 'post ID');
  return value;
}
function time(s: string, end = false) {
  const m = /^(\d{4}-\d\d-\d\d)(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d))?$/.exec(s);
  if (!m || !Number.isFinite(Date.parse(s)) || new Date(m[1]).toISOString().slice(0, 10) !== m[1])
    invalid('ISO 8601');
  return Date.parse(s) + (end && s.length === 10 ? 86400000 : 0);
}
export interface RequestSpec {
  name: Command;
  id: string;
  url: URL;
  format: string;
  fields: string[];
  flags: Record<string, string | boolean>;
  limit?: number;
  start?: number;
  end?: number;
}
export function parse(argv: string[], t: Lang, version: string): RequestSpec | string {
  const config = Object.fromEntries(
    Object.entries(options).map(([k, [hint]]) => [
      k,
      {
        type: hint ? ('string' as const) : ('boolean' as const),
        ...(aliases[k] ? { short: aliases[k] } : {}),
      },
    ]),
  );
  function args() {
    try {
      return parseArgs({ args: argv, options: config, allowPositionals: true, tokens: true });
    } catch (e) {
      invalid((e as Error).message);
    }
  }
  const { values, positionals, tokens } = args();
  const v = values as Record<string, string | boolean>;
  const [key, input] = positionals;
  const specified = tokens.flatMap((token) => (token.kind === 'option' ? [token.name] : []));
  if (new Set(specified).size !== specified.length) invalid('duplicate option');
  if (key !== undefined && !isCommand(key)) invalid('command');
  const spec = key ? commands[key as Command] : undefined;
  for (const k of specified) {
    if (!common.includes(k) && !spec?.flags.includes(k)) invalid('--' + k);
    if (typeof v[k] === 'string' && !String(v[k]).trim()) invalid('--' + k);
  }
  const exclusive = (...ks: string[]) => {
    if (ks.filter((k) => v[k]).length > 1) invalid(ks.map((k) => '--' + k).join(' / '));
  };
  exclusive('json', 'raw', 'format');
  exclusive('about-account', 'aboutAccount');
  if (v.locale && !['zh', 'en'].includes(String(v.locale))) invalid('--locale');
  const format = v.raw ? 'raw' : v.json ? 'json' : String(v.format || 'human');
  if (!v.raw && !formats.includes(format)) invalid('--format');
  if (v.version) return format === 'json' ? JSON.stringify({ version }) : version;
  if (v.help || !argv.length) return help(key as Command | undefined, format === 'json', t);
  if (!spec || !isCommand(key) || positionals.length !== (spec.subject === 'none' ? 1 : 2))
    invalid('ad-x <command> [subject]');
  const id = subject(input, spec.subject);
  for (const k of ['count', 'limit'])
    if (v[k] && (!/^[1-9]\d*$/.test(String(v[k])) || !Number.isSafeInteger(Number(v[k]))))
      invalid('--' + k);
  if (Number(v.count) > (key === 'trends' ? 50 : 100)) invalid('--count');
  if (v.type && !types[key]?.includes(String(v.type))) invalid('--type');
  if (v.fields && String(v.fields).length > 1024) invalid('--fields');
  if (v['ranking-mode'] && !['likes', 'recency'].includes(String(v['ranking-mode'])))
    invalid('--ranking-mode');
  if (v.lang && !/^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(String(v.lang))) invalid('--lang');
  if (v.original && (v['with-replies'] || v['no-reposts'])) invalid('--original');
  if (v.groupthreads && (v.original || v['no-reposts'] || v.from || v.to || v.last))
    invalid('--groupthreads');
  if (v.since && (v.cursor || v.from || v.to || v.last)) invalid('--since');
  if (v.last && (v.from || v.to)) invalid('--last');
  if (
    v.raw &&
    specified.some((k) => ['fields', 'original', 'no-reposts', 'from', 'to', 'last', 'limit'].includes(k))
  )
    invalid('--raw');
  const fields = v.fields ? String(v.fields).split(',') : [];
  if (
    fields.some(
      (f) =>
        !/^\w+(\.\w+)*$/.test(f) ||
        f.split('.').some((k) => ['__proto__', 'constructor', 'prototype'].includes(k)),
    )
  )
    invalid('--fields');
  let start = v.from ? time(String(v.from)) : undefined;
  let end = v.to ? time(String(v.to), true) : undefined;
  if (v.last) {
    const m = /^([1-9]\d*)([hd])$/.exec(String(v.last));
    if (!m) invalid('--last');
    end = Date.now() + 1;
    start = end - 1 - Number(m[1]) * (m[2] === 'd' ? 86400000 : 3600000);
    if (!Number.isSafeInteger(start) || start < 0) invalid('--last');
  }
  if (start !== undefined && end !== undefined && start >= end) invalid('--from / --to');
  let path = spec.path;
  if (key === 'latest' && v.type && v.type !== 'post') {
    path = path.replace('statuses', v.type === 'article' ? 'articles' : 'media');
    if (v['with-replies']) invalid('--with-replies');
  }
  const url = new URL('https://api.fxtwitter.com/2/' + path.replace(':id', encodeURIComponent(id)));
  for (const k of specified) {
    if (local.has(k) || (k === 'type' && key !== 'trends')) continue;
    let value = v[k] === true ? '1' : String(v[k]);
    if (k === 'since') {
      if (/^\d{4}-\d\d-\d\d$/.test(value)) value = String(time(value) / 1000);
      if (!/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) invalid('--since');
    }
    url.searchParams.set(k.replaceAll('-', '_'), value);
  }
  if (key === 'assets' && (!v.type || v.type === 'caption')) url.searchParams.set('captions', '1');
  return {
    name: key,
    id,
    url,
    format,
    fields,
    flags: v,
    limit: v.limit ? Number(v.limit) : key === 'latest' ? 1 : undefined,
    start,
    end,
  };
}
