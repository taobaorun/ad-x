import { clean, isRecord, records, type RecordData, type RequestSpec, type Lang } from './commands.js';
import { articleText } from './content.js';
import type { Result } from './query.js';

function project(row: RecordData, fields: string[]) {
  return Object.fromEntries(
    fields.map((field) => {
      let value: unknown = row;
      for (const key of field.split('.'))
        value = isRecord(value) && Object.hasOwn(value, key) ? value[key] : null;
      return [field, value ?? null];
    }),
  );
}
function cell(value: unknown) {
  return value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function csv(rows: RecordData[], fields: string[]) {
  const keys = fields.length ? fields : [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const quote = (v: unknown) => {
    let str = cell(v);
    if (typeof v === 'string' && /^(?:[\t\r\n]|\s*[=@+\-])/.test(str)) str = "'" + str;
    return '"' + str.replaceAll('"', '""') + '"';
  };
  return keys.length
    ? [keys.map(quote).join(','), ...rows.map((row) => keys.map((k) => quote(row[k])).join(','))].join(
        '\r\n',
      ) + '\r\n'
    : '';
}
const labels: Record<string, [string, string]> = {
  views: ['Views', '浏览'],
  likes: ['Likes', '点赞'],
  replies: ['Replies', '评论'],
  reposts: ['Reposts', '转帖'],
  quotes: ['Quotes', '引用'],
  bookmarks: ['Bookmarks', '收藏'],
  followers: ['Followers', '粉丝'],
  following: ['Following', '关注'],
  statuses: ['Posts', '帖子'],
  media_count: ['Media', '媒体'],
};
function author(value: unknown) {
  if (!isRecord(value)) return '—';
  return (
    [value.name, value.screen_name ? '@' + value.screen_name : ''].filter(Boolean).join(' ') ||
    String(value.id ?? '—')
  );
}
function localTime(value: unknown) {
  if (typeof value !== 'string') return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const offset = -date.getTimezoneOffset();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = new Date(date.getTime() + offset * 60000).toISOString().slice(0, 19).replace('T', ' ');
  return `${stamp} ${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}
function pairs(row: RecordData) {
  return Object.entries(row)
    .map(([key, v]) => `${key}: ${cell(v) || '—'}`)
    .join('\n');
}
function metrics(row: RecordData, t: Lang, keys: string) {
  return keys
    .split(' ')
    .map((k) => `${t(...labels[k])}: ${row[k] ?? '—'}`)
    .join('  ');
}
function profile(row: RecordData, t: Lang) {
  const v = isRecord(row.verification) ? row.verification : {};
  let badge = '—';
  if (v.verified === false) badge = t('Unverified', '未认证');
  if (v.verified === true) {
    badge = t('Verified', '已认证');
    if (v.type === 'individual') badge = t('Verified (Individual)', '个人认证');
    if (v.type === 'organization') badge = t('Verified (Organization)', '组织认证');
    if (v.type === 'government') badge = t('Verified (Government)', '政府认证');
  }
  let visibility = '—';
  if (row.protected === true) visibility = t('Protected', '受保护');
  if (row.protected === false) visibility = t('Public', '公开');
  const website = isRecord(row.website) ? row.website.url || row.website.display_url : row.website;
  const lines = [
    author(row),
    `ID: ${row.id}  ·  ${badge}  ·  ${t('Post visibility', '帖子可见性')}: ${visibility}`,
    ...(row.description ? [row.description] : []),
    '',
    `${t('Location', '所在地')}: ${row.location || '—'}`,
    `${t('Website', '个人网站')}: ${website || '—'}`,
    `${t('Joined', '注册时间')}: ${localTime(row.joined)}`,
    metrics(row, t, 'following followers statuses media_count likes'),
  ];
  const about = row.about_account;
  if (isRecord(about)) {
    const changes = isRecord(about.username_changes) ? about.username_changes : {};
    lines.push(
      '',
      t('About this account', '账号背景'),
      `${t('Account based in', '账号所在地区')}: ${about.based_in || '—'}`,
      `${t('Source', '账号来源')}: ${about.source || '—'}`,
      `${t('Username changes', '用户名修改次数')}: ${changes.count ?? '—'}`,
    );
    if (changes.last_changed_at)
      lines.push(`${t('Last changed', '最近修改时间')}: ${localTime(changes.last_changed_at)}`);
    for (const [label, flag] of [
      [t('Location accurate', '所在地准确'), about.location_accurate],
      [t('Creation country accurate', '注册国家信息准确'), about.created_country_accurate],
    ]) {
      if (typeof flag === 'boolean') lines.push(`${label}: ${flag ? t('Yes', '是') : t('No', '否')}`);
    }
  }
  lines.push('', `${t('Profile', '主页')}: ${row.url || '—'}`);
  if (row.avatar_url) lines.push(`${t('Avatar', '头像')}: ${row.avatar_url}`);
  if (row.banner_url) lines.push(`${t('Banner', '背景图')}: ${row.banner_url}`);
  return lines.join('\n');
}
function describe(row: RecordData, t: Lang, md: boolean): string {
  if (row.type === 'tombstone') return t('[Post unavailable]', '[帖子不可用]');
  if (row.type === 'thread')
    return records(row.statuses)
      .map((x) => describe(x, t, md))
      .join('\n\n');
  if (row.author || row.type === 'status') {
    const lines = [`${author(row.author)} · ${localTime(row.created_at)}`];
    if (row.reposted_by) lines.push(t('Reposted by ', '转帖者：') + author(row.reposted_by));
    if (isRecord(row.replying_to))
      lines.push(
        t('Replying to ', '回复：') + String(row.replying_to.url ?? row.replying_to.status ?? '—'),
      );
    lines.push(String(row.text ?? ''));
    if (isRecord(row.article))
      lines.push(
        String(row.article.title ?? ''),
        row.article.preview_text ? t('Preview: ', '摘要：') + String(row.article.preview_text) : '',
      );
    if (isRecord(row.quote))
      lines.push('> ' + author(row.quote.author) + ': ' + String(row.quote.text ?? row.quote.url ?? '—'));
    if (isRecord(row.translation)) lines.push(String(row.translation.text ?? ''));
    if (isRecord(row.media))
      for (const m of [...records(row.media.photos), ...records(row.media.videos)]) {
        if (m.url) lines.push(String(m.url));
        for (const c of records(m.captions)) lines.push(`${c.label ?? c.language}: ${c.url}`);
      }
    if (isRecord(row.author) && isRecord(row.author.about_account))
      lines.push(pairs(row.author.about_account));
    lines.push(metrics(row, t, 'views likes replies reposts quotes bookmarks'), String(row.url ?? ''));
    return lines.filter(Boolean).join('\n');
  }
  if (row.screen_name)
    return [
      author(row),
      `ID: ${row.id}`,
      row.description,
      metrics(row, t, 'followers following statuses media_count'),
      row.url,
      isRecord(row.about_account) ? pairs(row.about_account) : '',
    ]
      .filter(Boolean)
      .join('\n');
  if (row.type && row.url) return `${row.type}  ${row.url}`;
  if (row.name && 'rank' in row) return [row.rank, row.name, row.context].filter(Boolean).join('  ');
  return pairs(row);
}
const warnings: Record<string, [string, string]> = {
  HANDLE_RESOLVED: [
    'Handle lookup failed. Used the verified account ID instead.',
    '用户名查询未命中，已通过核对后的用户 ID 获取结果。',
  ],
  SAMPLE_ONLY: ['Newest in the retrieved sample only.', '仅代表已获取样本中发布时间最新的内容。'],
  PAGE_TRUNCATED: [
    'Page cut at limit. Omit --limit for manual pagination.',
    '当前页被截断，手动翻页请去掉 --limit。',
  ],
  INVALID_DATE: ['Missing or invalid date.', '时间缺失或无效。'],
  MEDIA_SHORT_PAGE: [
    'Short media page with a continuation. Use --limit N to collect up to N posts across pages.',
    '本页媒体帖子较少，但还有翻页游标。可用 --limit N 跨页获取最多 N 条。',
  ],
  UNKNOWN_AUTHOR: ['Skipped rows without clear attribution.', '跳过了作者不明的记录。'],
  CONTEXT_SKIPPED: ['Excluded unrelated timeline context.', '已排除其他账号的上下文记录。'],
  REPEATED_CURSOR: ['Repeated cursor.', '游标重复。'],
  MISSING_CONTENT: ['Some content is unavailable.', '部分内容不可用。'],
  REPLIES_UNAVAILABLE: ['Comments unavailable.', '评论暂不可用。'],
};
export function notices(result: Result, t: Lang) {
  const m = result.meta;
  const messages = m.warnings.map((k) => {
    if (k === 'INVALID_DATE' && m.dateIssues?.examples.length) {
      const { count, examples } = m.dateIssues;
      const { page, path } = examples[0];
      return t(
        `Invalid source dates: ${count}. First occurrence: page ${page}, ${path}.`,
        `上游有 ${count} 个无效时间字段，首处位于第 ${page} 页 ${path}。`,
      );
    }
    return warnings[k] ? t(...warnings[k]) : k;
  });
  if (m.partial) messages.unshift(t('Incomplete results', '仅获得部分结果'));
  if (m.nextCursor) messages.push(t('Next page: ', '下一页：') + '--cursor ' + m.nextCursor);
  return clean(messages.join('\n'));
}
export function render(spec: RequestSpec, r: Result, t: Lang) {
  const { format, fields, name } = spec;
  const data = r.data;
  if (!data) return format === 'json' ? JSON.stringify(r) + '\n' : '';
  const many = Array.isArray(data.items);
  const primary =
    data.status ??
    data.user ??
    data.about_account ??
    (isRecord(data.article)
      ? { ...data.article, text: data.text, publication: data.publication }
      : undefined);
  const rows = many ? records(data.items) : [isRecord(primary) ? primary : data];
  const selected = fields.length ? rows.map((x) => project(x, fields)) : rows;
  if (format === 'json') {
    const projection = many ? { items: selected } : selected[0];
    return JSON.stringify(fields.length ? { ...r, data: projection } : r) + '\n';
  }
  if (format === 'csv') return csv(!fields.length && !many ? [data] : selected, fields);
  const md = format === 'markdown';
  let text: string;
  if (fields.length) {
    text = selected
      .map((x) =>
        format === 'text' ? fields.map((f) => cell(x[f]).replace(/[\r\n\t]/g, ' ')).join('\t') : pairs(x),
      )
      .join(format === 'text' ? '\n' : '\n\n');
  } else if (name === 'profile' && format === 'human' && isRecord(data.user)) {
    text = profile(data.user, t);
  } else if (name === 'article' && isRecord(data.article) && isRecord(data.publication)) {
    const a = data.article,
      p = data.publication;
    text = [
      (md ? '# ' : '') + String(a.title ?? ''),
      author(p.author) + ' · ' + localTime(p.created_at),
      p.url,
      md ? articleText(a, true) : data.text,
    ].join('\n\n');
  } else if ((name === 'thread' || name === 'conversation') && isRecord(data.status)) {
    const thread = records(data.thread);
    text = thread
      .map((row, i) => `${md ? '## ' : ''}${i + 1}/${thread.length}\n${describe(row, t, md)}`)
      .join('\n\n');
    if (name === 'conversation') {
      text +=
        '\n\n' +
        (md ? '## ' : '') +
        t('Replies', '评论') +
        '\n' +
        (data.replies === null
          ? '—'
          : records(data.replies)
              .map((row) => describe(row, t, md))
              .join('\n\n') || t('No replies', '暂无评论'));
    }
  } else text = rows.map((row) => describe(row, t, md)).join('\n\n');
  if (!rows.length && format === 'human')
    text =
      r.meta.stop === 'no_update'
        ? t('No updates', '暂无更新')
        : t('No matching results', '没有匹配的结果');
  return text ? clean(text) + '\n' : '';
}
