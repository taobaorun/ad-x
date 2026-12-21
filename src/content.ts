import { Failure, isRecord, records, type RecordData } from './commands.js';
import { invalidResponse } from './http.js';

function publicUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || /[\s\x00-\x1f]/.test(url)) return false;
  try {
    const u = new URL(url);
    return !u.username && !u.password;
  } catch {
    return false;
  }
}
function articleMedia(article: RecordData) {
  const media = records(article.media_entities);
  if (isRecord(article.cover_media)) media.unshift(article.cover_media);
  return media.flatMap((item) => {
    const m = item.media_info;
    return isRecord(m) && publicUrl(m.original_img_url)
      ? [
          {
            id: item.media_id,
            url: m.original_img_url,
            width: m.original_img_width,
            height: m.original_img_height,
          },
        ]
      : [];
  });
}
function entities(content: RecordData) {
  const map = new Map<string, RecordData>();
  if (isRecord(content.entityMap)) {
    for (const [k, v] of Object.entries(content.entityMap)) if (isRecord(v)) map.set(k, v);
  } else
    for (const entry of records(content.entityMap))
      if (isRecord(entry.value)) map.set(String(entry.key), entry.value);
  return map;
}
export function articleText(article: RecordData, markdown = false) {
  const content = article.content;
  if (content != null && !isRecord(content)) throw invalidResponse();
  if (isRecord(content) && content.blocks != null && !Array.isArray(content.blocks))
    throw invalidResponse();
  if (!isRecord(content) || !Array.isArray(content.blocks) || !content.blocks.length)
    throw new Failure(
      'ARTICLE_BODY_UNAVAILABLE',
      3,
      'Article body unavailable; the preview is not the full article.',
      '缺少长文正文，不能将摘要当作全文。',
    );
  const map = entities(content);
  const media = articleMedia(article);
  let ordinal = 0;
  const blocks: string[] = [];
  for (const block of content.blocks) {
    if (!isRecord(block) || typeof block.text !== 'string') throw invalidResponse();
    if (block.type !== 'ordered-list-item') ordinal = 0;
    const text = block.text;
    switch (block.type) {
      case 'header-one':
      case 'header-two':
      case 'header-three': {
        const level = ['header-one', 'header-two', 'header-three'].indexOf(block.type) + 2;
        blocks.push((markdown ? '#'.repeat(level) + ' ' : '') + text);
        break;
      }
      case 'ordered-list-item':
        blocks.push(`${++ordinal}. ${text}`);
        break;
      case 'unordered-list-item':
        blocks.push('- ' + text);
        break;
      case 'blockquote':
        blocks.push('> ' + text);
        break;
      case 'atomic': {
        const parts = records(block.entityRanges).flatMap((r) => {
          const data = map.get(String(r.key))?.data;
          if (!isRecord(data)) return [];
          const refs = records(data.mediaItems)
            .map((m) => media.find((asset) => asset.id === m.mediaId)?.url)
            .filter(publicUrl);
          return [
            ...refs.map((url) => (markdown ? `![media](<${url}>)` : `[media] ${url}`)),
            typeof data.caption === 'string' ? data.caption : '',
          ].filter(Boolean);
        });
        blocks.push(parts.join('\n') || '[media]');
        break;
      }
      default:
        blocks.push(text);
    }
  }
  if (!blocks.some((line) => line.trim()))
    throw new Failure('ARTICLE_BODY_UNAVAILABLE', 3, 'No article content.', '没有可用正文。');
  return blocks.join('\n\n');
}
export function extractArticle(post: RecordData) {
  const { id, url, author, created_at, article } = post;
  if (!isRecord(article))
    throw new Failure(
      'NO_ARTICLE',
      3,
      'This post has no attached article. Use post instead.',
      '此帖没有直接关联的长文，请使用 post。',
    );
  return { publication: { id, url, author, created_at }, article, text: articleText(article) };
}

export function assets(post: RecordData, kind?: string | boolean) {
  const items: RecordData[] = [];
  const seen = new Set<string>();
  function add(type: string, url: unknown, meta: RecordData = {}) {
    if ((kind && kind !== type) || !publicUrl(url) || seen.has(type + url)) return;
    seen.add(type + url);
    items.push({ ...meta, type, url });
  }
  const media = isRecord(post.media) ? post.media : {};
  for (const photo of records(media.photos)) add('image', photo.url, photo);
  const videos = records(media.videos);
  if (isRecord(media.external)) videos.push(media.external);
  for (const video of videos) {
    const { formats, captions, ...metadata } = video;
    add('video', video.url, metadata);
    for (const v of records(formats)) add('video', v.url, v);
    for (const c of records(captions)) add('caption', c.url, c);
  }
  function links(text: unknown) {
    if (typeof text === 'string')
      for (const hit of text.matchAll(/https?:\/\/[^\s<>"\u3000-\u303f]+/gi))
        add('link', hit[0].replace(/[.,;!，）]+$/, ''));
  }
  if (isRecord(post.raw_text))
    for (const f of records(post.raw_text.facets))
      if (f.type === 'url') add('link', f.expanded_url ?? f.replacement ?? f.url);
  links(post.text);
  if (isRecord(post.article)) {
    for (const image of articleMedia(post.article)) add('image', image.url, image);
    const content = post.article.content;
    if (isRecord(content)) {
      for (const b of records(content.blocks)) links(b.text);
      for (const e of entities(content).values()) if (isRecord(e.data)) add('link', e.data.url);
    }
  }
  return items;
}
