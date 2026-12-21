// One unprojected ad-x posts envelope on stdin. No network, files or platform actions.
import { readFileSync } from 'node:fs';

const metric = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);
const validId = (id) => typeof id === 'string' && /^\d+$/.test(id);
const byViews = (a, b) => b - a;
function median(ordered) {
  if (!ordered.length) return null;
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
}

function summarize({ version, command, data, meta, error }, size) {
  if (
    version !== 1 ||
    command !== 'posts' ||
    !Array.isArray(data?.items) ||
    typeof meta?.partial !== 'boolean' ||
    !Array.isArray(meta.warnings) ||
    (error && !meta.partial)
  ) {
    throw new Error('Expected a usable ad-x posts --json result. Check the CLI exit and error first.');
  }
  const excluded = { duplicate: 0, reply: 0, repost: 0, undated: 0 };
  const seen = new Set();
  const posts = [];
  let authorId = null;
  for (const item of data.items) {
    if (item?.reposted_by) {
      excluded.repost++;
      continue;
    }
    if (item?.replying_to) {
      excluded.reply++;
      continue;
    }
    if (
      !validId(item?.id) ||
      !validId(item.author?.id) ||
      typeof item.text !== 'string' ||
      !('reposted_by' in item) ||
      !('replying_to' in item)
    ) {
      throw new Error('Use unprojected, ungrouped posts with IDs and authors.');
    }
    authorId ??= item.author.id;
    if (authorId !== item.author.id) throw new Error('Review one author at a time.');
    if (seen.has(item.id)) {
      excluded.duplicate++;
      continue;
    }
    seen.add(item.id);
    const time = typeof item.created_at === 'string' ? Date.parse(item.created_at) : NaN;
    if (!(time > 0)) {
      excluded.undated++;
      continue;
    }
    posts.push({ time, item, views: metric(item.views) });
  }
  posts.sort((a, b) => b.time - a.time);
  const candidateIds = [];
  const rows = posts.slice(0, size).map(({ item, views }, i) => {
    // Compare only with older observations, never with this post or future hits.
    let baselineViews = null;
    // Equal timestamps at either boundary leave membership in the comparison ambiguous.
    if (
      !meta.partial &&
      !excluded.undated &&
      views !== null &&
      posts.length > i + 30 &&
      posts[i].time !== posts[i + 1].time &&
      posts[i].time !== posts[i - 1]?.time &&
      posts[i + 30].time !== posts[i + 31]?.time
    ) {
      const history = posts.slice(i + 1, i + 31).map((p) => p.views);
      if (!history.includes(null)) baselineViews = median(history.sort(byViews)) || null;
    }
    if (baselineViews !== null && views >= 5 * baselineViews) candidateIds.push(item.id);
    return {
      id: item.id,
      created_at: item.created_at,
      kind: item.quote ? 'quote' : 'original',
      preview: Array.from(item.text).slice(0, 280).join(''),
      views,
      likes: metric(item.likes),
      replies: metric(item.replies),
      reposts: metric(item.reposts),
      quotes: metric(item.quotes),
      bookmarks: metric(item.bookmarks),
      baselineViews,
    };
  });
  const known = rows
    .map((row) => row.views)
    .filter((n) => n !== null)
    .sort(byViews);
  const sum = (values) => values.reduce((total, n) => total + n, 0);
  const total = sum(known);
  return {
    authorId,
    partial: meta.partial,
    errorCode: error?.code ?? null,
    warnings: meta.warnings,
    dateIssues: meta.dateIssues,
    stop: meta.stop,
    hasCursor: !!meta.nextCursor,
    received: data.items.length,
    excluded,
    requested: size,
    reviewed: rows.length,
    knownViews: known.length,
    medianViews: median(known),
    topTenShare: total ? sum(known.slice(0, 10)) / total : null,
    screened: rows.filter((row) => row.baselineViews !== null).length,
    candidateIds,
    rows,
  };
}

try {
  const size = Number(process.argv[2] ?? 30);
  if (!Number.isSafeInteger(size) || size < 1 || process.argv.length > 3) {
    throw new Error('Usage: node review.mjs [positive review size] < posts.json');
  }
  const result = summarize(JSON.parse(readFileSync(0, 'utf8')), size);
  console.log(JSON.stringify(result));
  if (result.partial) process.exitCode = 5;
} catch (err) {
  console.error(err instanceof SyntaxError ? 'Expected one ad-x JSON document on stdin.' : err.message);
  process.exitCode = 2;
}
