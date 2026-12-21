import { commands, Failure, isRecord, type RecordData, type RequestSpec, type Lang } from './commands.js';
import { client, invalidResponse, budget } from './http.js';
import type { identityCache } from './identity-cache.js';
import { assets, extractArticle } from './content.js';

interface PostContext {
  source: 'thread' | 'conversation' | 'conversation.replies';
  focalId: string;
  deduplicateBy: 'id';
  mayOverlap: true;
  overlapIds?: string[];
}

export function envelope(command: string) {
  return {
    version: 1,
    command,
    data: null as RecordData | null,
    meta: {
      pages: 0,
      returned: null as number | null,
      stop: 'single',
      nextCursor: null as string | null,
      partial: false,
      warnings: [] as string[],
      postContext: undefined as PostContext | undefined,
      dateIssues: undefined as { count: number; examples: { page: number; path: string }[] } | undefined,
      mediaPages: undefined as { received: number; returned: number }[] | undefined,
    },
    error: null as null | {
      code: string;
      message: string;
      httpStatus: number | null;
      upstreamCode: number | null;
    },
  };
}
export type Result = ReturnType<typeof envelope>;
export function fail(result: Result, e: unknown, t: Lang) {
  const err = e instanceof Failure ? e : new Failure('INTERNAL', 1, 'Unexpected error.', '内部错误。');
  result.error = {
    code: err.code,
    message: t(err.en, err.zh),
    httpStatus: err.httpStatus,
    upstreamCode: err.upstreamCode,
  };
  result.meta.stop = err.code === 'STALLED' ? 'stalled' : err.code === 'BUDGET' ? 'budget' : 'error';
  result.meta.partial = result.meta.pages > 0;
  return result.meta.partial ? 5 : err.exit;
}
function warn(result: Result, code: string) {
  if (!result.meta.warnings.includes(code)) result.meta.warnings.push(code);
}
function invalidDate(result: Result, path: string) {
  warn(result, 'INVALID_DATE');
  const issues = (result.meta.dateIssues ??= { count: 0, examples: [] });
  issues.count++;
  if (issues.examples.length < 8) issues.examples.push({ page: result.meta.pages + 1, path });
}
function normalize(value: unknown, result: Result, depth = 0, path = ''): void {
  if (depth > 60) throw invalidResponse();
  if (Array.isArray(value)) {
    for (const [index, child] of value.entries()) normalize(child, result, depth + 1, `${path}[${index}]`);
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'number' && (/(^|_)id$/.test(key) || key === 'status')) {
      if (!Number.isSafeInteger(item)) throw invalidResponse();
      value[key] = String(item);
    } else if (key === 'created_at' || key === 'modified_at') {
      const ms = typeof item === 'string' ? Date.parse(item) : NaN;
      if (item != null && !(ms > 0)) invalidDate(result, path ? `${path}.${key}` : key);
      value[key] = ms > 0 ? new Date(ms).toISOString() : null;
    } else if (item && typeof item === 'object') {
      // Only expose bounded field names in diagnostics, never arbitrary provider text.
      const field = /^\w{1,64}$/.test(key) ? key : '?';
      normalize(item, result, depth + 1, path ? `${path}.${field}` : field);
    }
  }
  if (value.type === 'status' || ('author' in value && 'text' in value)) {
    if (
      !value.created_at &&
      typeof value.created_timestamp === 'number' &&
      value.created_timestamp > 0 &&
      value.created_timestamp < 8640000000000
    )
      value.created_at = new Date(value.created_timestamp * 1000).toISOString();
    for (const key of [
      'url',
      'created_at',
      'likes',
      'reposts',
      'quotes',
      'replies',
      'views',
      'bookmarks',
      'article',
      'replying_to',
      'reposted_by',
    ])
      value[key] ??= null;
  }
}
function array(value: unknown): RecordData[] {
  if (!Array.isArray(value) || !value.every(isRecord)) throw invalidResponse();
  return value;
}
function focal(data: RecordData, id: string) {
  const item = data.status;
  if (item === null || (isRecord(item) && item.type === 'tombstone'))
    throw new Failure('UNAVAILABLE', 3, 'Post unavailable.', '帖子不可用。');
  if (!isRecord(item) || item.id !== id || typeof item.text !== 'string') throw invalidResponse();
  return item;
}
function threadRows(value: unknown, status: RecordData) {
  const rows = value == null ? [] : array(value);
  if (
    rows.some(
      (row) => row.type !== 'tombstone' && (typeof row.id !== 'string' || typeof row.text !== 'string'),
    )
  )
    throw invalidResponse();
  if (!rows.some((row) => row.id === status.id)) rows.unshift(status);
  const seen = new Set<unknown>();
  return rows.filter((row) => {
    if (!row.id) return true;
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}
function single(spec: RequestSpec, data: RecordData, r: Result): RecordData {
  if (spec.name === 'profile') {
    if (!isRecord(data.user) || typeof data.user.id !== 'string') throw invalidResponse();
    return { user: data.user };
  }
  if (spec.name === 'about') {
    if (!isRecord(data.about_account)) throw invalidResponse();
    return { about_account: data.about_account };
  }
  const status = focal(data, spec.id);
  if (spec.name === 'article') return extractArticle(status);
  if (spec.name === 'assets') return { items: assets(status, spec.flags.type) };
  const thread =
    spec.name === 'post'
      ? data.thread == null
        ? []
        : array(data.thread)
      : threadRows(data.thread, status);
  const output: RecordData = { status, thread, author: data.author ?? status.author ?? null };
  if (spec.name === 'conversation') {
    const replies = data.replies === null ? null : array(data.replies);
    output.replies = replies;
    if (!replies) warn(r, 'REPLIES_UNAVAILABLE');
    else if (r.meta.postContext) {
      const replyIds = new Set(replies.map((row) => row.id));
      const shared = thread
        .map((row) => row.id)
        .filter((id): id is string => typeof id === 'string' && replyIds.has(id));
      if (shared.length) r.meta.postContext.overlapIds = shared;
    }
  }
  if ((spec.name !== 'post' && data.thread == null) || thread.some((x) => x.type === 'tombstone'))
    warn(r, 'MISSING_CONTENT');
  return output;
}
function matches(actor: unknown, id: string) {
  if (!isRecord(actor)) return false;
  return id.startsWith('id:')
    ? actor.id === id.slice(3)
    : typeof actor.screen_name === 'string' && actor.screen_name.toLowerCase() === id.toLowerCase();
}
// Cached IDs and timelines are hints only. Require the same live verification for both.
async function resolveHandle(
  s: RequestSpec,
  get: ReturnType<typeof client>,
  original: Failure,
  cache?: typeof identityCache,
) {
  async function verify(id: string) {
    const subject = `id:${id}`;
    const profileUrl = new URL(`/2/profile/${encodeURIComponent(subject)}`, s.url);
    if (s.name === 'profile') profileUrl.search = s.url.search;
    const profile = await get(profileUrl);
    if (profile && isRecord(profile.user) && profile.user.id === id && matches(profile.user, s.id))
      return { subject, profile };
  }
  const cached = cache?.lookup(s.id);
  if (cached) {
    try {
      const verified = await verify(cached);
      if (verified) return verified;
    } catch (e) {
      if (!(e instanceof Failure) || e.code !== 'NOT_FOUND') throw e;
    }
    cache?.forget(s.id, cached);
  }
  const miss = new Failure(
    'NOT_FOUND',
    3,
    `Could not verify @${s.id}. Try id:<numeric user ID> or retry later.`,
    `暂时无法确认 @${s.id} 的身份。请使用 id:数字用户ID 查询，或稍后重试。`,
    original.httpStatus,
    original.upstreamCode,
  );
  let id: string | undefined;
  for (const source of ['statuses?with_replies=1&count=1', 'articles?count=1']) {
    const lookup = new URL(`/2/profile/${s.id}/${source}`, s.url);
    if (lookup.href === s.url.href) continue;
    let sample;
    try {
      sample = await get(lookup);
    } catch (e) {
      if (e instanceof Failure && e.code === 'NOT_FOUND') continue;
      throw e;
    }
    if (!sample) throw invalidResponse();
    for (const row of array(sample.results)) {
      for (const actor of [row.author, row.reposted_by]) {
        if (!isRecord(actor) || !matches(actor, s.id)) continue;
        if (typeof actor.id !== 'string' || !/^[1-9]\d{0,19}$/.test(actor.id)) throw miss;
        if (id && actor.id !== id) throw miss;
        id = actor.id;
      }
    }
    if (id) break;
  }
  if (!id || id === cached) throw miss;
  const verified = await verify(id);
  if (!verified) throw miss;
  return verified;
}
function accept(item: RecordData, s: RequestSpec, r: Result): boolean {
  if (item.type === 'tombstone') {
    warn(r, 'MISSING_CONTENT');
    return s.name === 'replies';
  }
  if (s.name === 'trends' && typeof item.name !== 'string') throw invalidResponse();
  if (['followers', 'following', 'reposters', 'replies'].includes(s.name) && typeof item.id !== 'string')
    throw invalidResponse();
  if (item.type === 'thread' && s.flags.groupthreads) {
    array(item.statuses);
    if (item.truncated) warn(r, 'MISSING_CONTENT');
    return true;
  }
  if (['posts', 'latest', 'media', 'articles'].includes(s.name)) {
    if (typeof item.id !== 'string' || typeof item.text !== 'string') throw invalidResponse();
    const actor = item.reposted_by ?? item.author;
    if (!matches(actor, s.id)) {
      if (!isRecord(actor) || !actor.id || !actor.screen_name) {
        warn(r, 'UNKNOWN_AUTHOR');
      } else warn(r, 'CONTEXT_SKIPPED');
      return false;
    }
    if (item.replying_to && !s.flags['with-replies'] && (s.name === 'posts' || s.name === 'latest'))
      return false;
    if (item.reposted_by && (s.flags['no-reposts'] || s.flags.original)) return false;
    if (item.quote && s.flags.original) return false;
    if ((s.name === 'articles' || s.flags.type === 'article') && !item.article) return false;
    if (s.start !== undefined || s.end !== undefined || s.name === 'latest') {
      const date = Date.parse(String(item.created_at));
      if (!Number.isFinite(date)) {
        warn(r, 'INVALID_DATE');
        return false;
      }
      if (date < (s.start ?? -Infinity) || date >= (s.end ?? Infinity)) return false;
    }
  }
  return true;
}
function newest(a: RecordData, b: RecordData) {
  const byTime = Date.parse(String(b.created_at)) - Date.parse(String(a.created_at));
  const x = String(a.id),
    y = String(b.id);
  return byTime || y.length - x.length || y.localeCompare(x);
}
function cursor(data: RecordData) {
  if (data.cursor == null) return null;
  if (!isRecord(data.cursor)) throw invalidResponse();
  const token = data.cursor.bottom;
  if (token != null && typeof token !== 'string') throw invalidResponse();
  return token || null;
}
export async function query(
  s: RequestSpec,
  r: Result,
  request = fetch,
  onRaw: (body: string) => void = () => {},
  cache?: typeof identityCache,
) {
  const meta = r.meta;
  const fetchPage = client(onRaw, request);
  let remaining = 20;
  const get = (target: URL) => {
    if (remaining-- <= 0) throw budget();
    return fetchPage(target);
  };
  const url = new URL(s.url);
  const cursors = new Set<string>(url.searchParams.getAll('cursor'));
  const items: RecordData[] = [];
  const seen = new Set<string>();
  const latest = s.name === 'latest';
  const auto =
    s.format !== 'raw' && (s.limit !== undefined || s.start !== undefined || s.end !== undefined);
  const limit = s.format === 'raw' ? Infinity : (s.limit ?? Infinity);
  let empty = 0;
  if (s.name === 'thread' || s.name === 'conversation' || s.name === 'replies') {
    meta.postContext = {
      source: s.name === 'replies' ? 'conversation.replies' : s.name,
      focalId: s.id,
      deduplicateBy: 'id',
      mayOverlap: true,
    };
  }
  if (latest) warn(r, 'SAMPLE_ONLY');
  for (;;) {
    let page: RecordData | null;
    try {
      page = await get(url);
    } catch (e) {
      if (
        !(e instanceof Failure) ||
        e.code !== 'NOT_FOUND' ||
        meta.pages > 0 ||
        s.format === 'raw' ||
        commands[s.name].subject !== 'user' ||
        s.id.startsWith('id:')
      )
        throw e;
      const { subject, profile } = await resolveHandle(s, get, e, cache);
      if (s.name !== 'profile') cache?.remember(profile.user);
      // Keep the verified ID and original query options across all subsequent pages.
      s = { ...s, id: subject };
      url.pathname = '/2/' + commands[s.name].path.replace(':id', encodeURIComponent(subject));
      page = s.name === 'profile' ? profile : await get(url);
      warn(r, 'HANDLE_RESOLVED');
    }
    if (page === null) {
      if (s.name !== 'posts' || !url.searchParams.has('since')) throw invalidResponse();
      r.data = { items };
      meta.returned = 0;
      meta.stop = 'no_update';
      break;
    }
    normalize(page, r);
    if (['profile', 'about', 'conversation', 'post', 'thread', 'article', 'assets'].includes(s.name)) {
      const data = single(s, page, r);
      if (s.name === 'profile' && matches(data.user, s.id)) cache?.remember(data.user);
      if (s.name === 'conversation') meta.nextCursor = cursor(page);
      if (Array.isArray(data.items)) meta.returned = data.items.length;
      r.data = data;
      meta.pages = 1;
      break;
    }
    if (s.name === 'replies') {
      focal(page, s.id);
      if (page.replies === null)
        throw new Failure('UNAVAILABLE', 3, 'Replies unavailable.', '评论暂不可用。');
    }
    const rows = array(
      s.name === 'replies' ? page.replies : s.name === 'trends' ? page.trends : page.results,
    );
    const token = s.name === 'trends' ? null : cursor(page);
    const accepted = rows.filter((item) => accept(item, s, r));
    const before = items.length;
    for (const row of accepted) {
      const id = row.id ?? row.conversation_id;
      if (id) {
        const key = JSON.stringify([row.type, id, isRecord(row.reposted_by) ? row.reposted_by.id : null]);
        if (seen.has(key)) continue;
        seen.add(key);
      }
      items.push(row);
    }
    meta.pages++;
    if (latest) items.sort(newest);
    const truncated = items.length > limit;
    if (truncated) {
      items.length = limit;
      if (!latest && s.name !== 'trends') warn(r, 'PAGE_TRUNCATED');
    }
    if (s.name === 'media') {
      (meta.mediaPages ??= []).push({ received: rows.length, returned: items.length - before });
    }
    r.data = { items };
    meta.returned = items.length;
    meta.nextCursor = latest || truncated ? null : token;
    if (token && cursors.has(token)) {
      meta.nextCursor = null;
      if (auto && items.length < limit)
        throw new Failure('STALLED', 4, 'Repeated cursor.', '上游游标重复。');
      warn(r, 'REPEATED_CURSOR');
    }
    if (items.length >= limit) {
      meta.stop = 'limit';
      break;
    }
    if (!token) {
      meta.stop = 'end';
      break;
    }
    if (!auto) {
      if (s.name === 'media' && meta.nextCursor && rows.length < Number(s.flags.count ?? 1))
        warn(r, 'MEDIA_SHORT_PAGE');
      meta.stop = 'page';
      break;
    }
    empty = items.length === before ? empty + 1 : 0;
    if (empty >= 2)
      throw new Failure('STALLED', 4, 'No new matching rows in two pages.', '连续两页无新增匹配记录。');
    cursors.add(token);
    url.searchParams.delete('since');
    url.searchParams.set('cursor', token);
  }
}
