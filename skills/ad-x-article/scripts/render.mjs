// Render local Markdown. No external resources are loaded, including by the HTML.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const num = (i) => String(i).padStart(2, '0');
function requireText(s, label) {
  if (typeof s !== 'string' || !s.trim()) throw new Error('Expected ' + label);
  return s;
}
function convert(input, from, to) {
  return execFileSync('pandoc', ['--from=' + from, '--to=' + to, '--wrap=none'], {
    input,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

// Render only semantic elements. No Markdown-provided HTML, style, attributes or scripts.
function inline(nodes, plain = false) {
  return nodes
    .map(({ t, c }) => {
      const tag = { Strong: 'strong', Emph: 'em', Strikeout: 's' }[t];
      if (tag) return plain ? inline(c, true) : '<' + tag + '>' + inline(c) + '</' + tag + '>';
      switch (t) {
        case 'Str':
          return plain ? c : esc(c);
        case 'Space':
        case 'SoftBreak':
          return ' ';
        case 'LineBreak':
          return plain ? '\n' : '<br>';
        case 'Code':
          return plain ? c[1] : '<code>' + esc(c[1]) + '</code>';
        case 'Link': {
          const url = new URL(c[2][0]);
          if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
            throw new Error('Expected a public HTTP(S) link');
          return plain ? inline(c[1], true) : '<a href="' + esc(url.href) + '">' + inline(c[1]) + '</a>';
        }
        case 'Image':
          throw new Error('Place each image on its own line, separated by blank lines');
        default:
          throw new Error('Unsupported Markdown span: ' + t);
      }
    })
    .join('');
}
function block({ t, c }) {
  switch (t) {
    case 'Header':
      if (![2, 3].includes(c[0])) throw new Error('Use one title, then ## or ### headings');
      return '<h' + c[0] + '>' + inline(c[2]) + '</h' + c[0] + '>';
    case 'Para':
      return '<p>' + inline(c) + '</p>';
    case 'Plain':
      return inline(c);
    case 'BlockQuote':
      return '<blockquote>' + c.map(block).join('') + '</blockquote>';
    case 'CodeBlock':
      return '<pre><code>' + esc(c[1]) + '</code></pre>';
    case 'BulletList':
    case 'OrderedList': {
      const ordered = t === 'OrderedList',
        tag = ordered ? 'ol' : 'ul';
      const start = ordered && c[0][0] !== 1 ? ' start="' + Number(c[0][0]) + '"' : '';
      return (
        '<' +
        tag +
        start +
        '>' +
        (ordered ? c[1] : c).map((item) => '<li>' + item.map(block).join('') + '</li>').join('') +
        '</' +
        tag +
        '>'
      );
    }
    default:
      throw new Error('Unsupported Markdown block: ' + t + '. Use paragraphs, lists or an illustration.');
  }
}

async function build(input, dest, themeOverride) {
  const root = dirname(realpathSync(input));
  const spec = JSON.parse(readFileSync(input, 'utf8'));
  const requested = themeOverride ?? spec.theme ?? 'paper';
  const theme = requested === 'ribbon' ? 'mosen' : requested;
  if (!['paper', 'mono', 'folio', 'panorama', 'mosen'].includes(theme)) throw new Error('Unknown theme');
  spec.theme = theme;
  const planning = dest === '--plan';
  const mode = spec.renderMode ?? 'program';
  if (!['program', 'model', 'hybrid'].includes(mode)) throw new Error('Unknown renderMode');
  if (mode === 'program' && Object.keys(spec.visuals ?? {}).length)
    throw new Error('Set renderMode to hybrid or model for generated visuals');
  if (!planning && existsSync(dest))
    throw new Error('Use a fresh output folder. Refusing to overwrite ' + dest);
  const local = (name) => {
    requireText(name, 'a local path');
    if (name.startsWith('/') || /[\\:\0]/.test(name) || name.split('/').includes('..'))
      throw new Error('Unsafe local path');
    const file = realpathSync(resolve(root, name));
    if (!file.startsWith(root + sep)) throw new Error('File outside the article folder');
    return file;
  };
  const markdown = readFileSync(local(spec.markdown ?? 'article.md'), 'utf8');
  const doc = JSON.parse(convert(markdown, 'gfm-smart-raw_html', 'json'));
  const first = doc.blocks[0];
  if (first?.t !== 'Header' || first.c[0] !== 1) throw new Error('Start with # Article title');
  const title = requireText(inline(first.c[2], true), 'an article title');
  const author = requireText(spec.author, 'author or series byline');
  const series = requireText(spec.series, 'series name');
  const post = spec.post == null ? '' : requireText(spec.post, 'share text');
  const cover = spec.cover;
  const art = { figures: [] };
  const keys = [];
  const media = [];
  const pieces = [];
  const toc = [];
  const body = [];
  let pending = [];
  function flush() {
    if (!pending.length) return;
    const id = 'part-' + pieces.length;
    pieces.push(
      '<section><button class="part" data-copy="' +
        id +
        '">复制本段</button><div class="piece" id="' +
        id +
        '">' +
        pending.join('\n') +
        '</div></section>',
    );
    pending = [];
  }
  function image(i, alt, file, drawing) {
    requireText(alt, 'alt text for image ' + i);
    const name = num(i) + (file && /\.jpe?g$/i.test(file) ? '.jpg' : '.png');
    const item = { name, file, drawing, alt, i };
    media.push(item);
    return item;
  }
  if (cover) {
    if (cover.file == null) art.cover = cover;
    else requireText(cover.file, 'cover file');
    image(0, cover.alt, cover.file, '00.png');
  }
  let n = 0;
  for (const b of doc.blocks.slice(1)) {
    if (b.t === 'Para' && b.c.length === 1 && b.c[0].t === 'Image') {
      flush();
      const [, alt, target] = b.c[0].c;
      const path = target[0];
      let file, drawing;
      if (path.startsWith('figure:')) {
        const key = path.slice(7);
        if (!Object.hasOwn(spec.figures ?? {}, key)) throw new Error('Missing figure: ' + key);
        const figure = spec.figures[key];
        if (mode !== 'model' && (!figure?.diagram || figure.diagram.kind === 'image'))
          throw new Error('Use a diagram or embed an image directly in Markdown');
        keys.push(key);
        art.figures.push(figure);
        drawing = num(art.figures.length) + '.png';
      } else {
        file = requireText(decodeURIComponent(path), 'a local image');
      }
      const item = image(++n, inline(alt, true), file, drawing);
      pieces.push(item);
      target[0] = 'images/' + item.name;
    } else {
      if (b.t === 'Header' && b.c[0] === 2) {
        flush();
        toc.push({ id: 'part-' + pieces.length, title: inline(b.c[2], true) });
      }
      pending.push(block(b));
      body.push(b);
    }
  }
  flush();
  if (!body.some((b) => b.t === 'Para' || b.t.endsWith('List'))) throw new Error('Missing article body');
  if (n > 99) throw new Error('Use up to 99 inline images per build');
  // Local, supplied media stay untouched. Only render figure: slots used by
  // the manuscript and preserve their order, including repeated references.
  const legacy =
    !spec.renderMode &&
    theme !== 'mosen' &&
    process.platform === 'darwin' &&
    existsSync(resolve(here, '../../ad-x-breakdown/scripts/render.swift'));
  let slots;
  if (planning || mode !== 'program' || (!legacy && (art.cover || keys.length))) {
    const { articleSlots, plan } = await import('../../shared/renderer/modes.mjs');
    slots = articleSlots(spec, keys);
    if (planning) {
      console.log(
        JSON.stringify(plan(spec, Array.from(new Map(slots.map((s) => [s.key, s])).values())), null, 2),
      );
      return;
    }
    if (mode !== 'program' && !slots.length) throw new Error('No generated illustration slots');
  }
  mkdirSync(dirname(dest), { recursive: true });
  const build = mkdtempSync(join(dirname(dest), '.ad-x-article-'));
  try {
    const write = (name, data) => writeFileSync(join(build, name), data);
    const artDir = join(build, '.drawings');
    if (slots?.length) {
      const { drawArticle } = await import('../../shared/renderer/render.mjs');
      await drawArticle(spec, slots, root, artDir);
    } else if (art.cover || art.figures.length) {
      const renderer = resolve(here, '../../ad-x-breakdown/scripts/render.swift');
      if (!existsSync(renderer))
        throw new Error('Place ad-x-breakdown beside ad-x-article for generated illustrations');
      const job = { theme, author, series, issue: spec.issue ?? '—', post, artwork: art };
      write('.art.json', JSON.stringify(job));
      execFileSync('swift', [renderer, join(build, '.art.json'), artDir], { timeout: 120000 });
      rmSync(join(build, '.art.json'));
    }
    const dir = join(build, 'images');
    if (media.length) mkdirSync(dir);
    for (const item of media) {
      const bytes = readFileSync(item.file ? local(item.file) : join(artDir, item.drawing));
      const png = item.name.endsWith('.png');
      if (bytes.length > 5 * 1024 * 1024) {
        console.error('ToolKit requires an image up to 5 MiB. Review ' + item.name + ' before import.');
      }
      if (
        png ? bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' : bytes.readUInt16BE(0) !== 0xffd8
      )
        throw new Error('Expected a matching PNG/JPEG: ' + item.name);
      write('images/' + item.name, bytes);
      const src = 'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + bytes.toString('base64');
      item.html =
        '<figure><img tabindex="0" alt="' +
        esc(item.alt) +
        '" src="' +
        src +
        '"><figcaption><span>' +
        (item.i ? '插图 ' + num(item.i) : '封面 · 单独上传') +
        '</span><button data-image>复制图片</button><button data-alt>复制描述</button><a href="#" download="' +
        item.name +
        '">保存原图</a></figcaption></figure>';
    }
    rmSync(artDir, { recursive: true, force: true });
    if (media.length) {
      const files = media.map((m) => m.name);
      if (existsSync(resolve(here, '../../shared/node_modules/fflate')) || process.platform === 'win32') {
        const { zipImages } = await import('../../shared/renderer/archive.mjs');
        write('images.zip', zipImages(files.map((name) => [name, readFileSync(join(dir, name))])));
      } else {
        execFileSync('zip', ['-q', '-0', '../images.zip', ...files], { cwd: dir });
      }
      write('alt.txt', media.map((m) => m.name + '\n' + m.alt).join('\n\n') + '\n');
    }
    const nav = toc.map((t) => '<a href="#' + t.id + '">' + esc(t.title) + '</a>').join('');
    const vars = {
      THEME: theme,
      TITLE: esc(title),
      AUTHOR: esc(author),
      SERIES: esc(series),
      COVER: cover ? media[0].html : '',
      BODY: pieces.map((p) => (typeof p === 'string' ? p : p.html)).join('\n'),
      COUNT: n,
      NAV: nav,
      POST: esc(post),
      HIDEPOST: post ? '' : 'hidden',
      HIDENAV: toc.length ? '' : 'hidden',
      HIDEIMAGES: n ? '' : 'hidden',
    };
    const html = readFileSync(join(here, 'report.html'), 'utf8').replace(/@@([A-Z]+)@@/g, (_, key) => {
      if (!Object.hasOwn(vars, key)) throw new Error('Unknown placeholder ' + key);
      return vars[key];
    });
    if (Buffer.byteLength(html) > 48 * 1024 * 1024)
      console.error('HTML exceeds the ToolKit 48 MiB input limit.');
    write('article.html', html);
    write('article.md', convert(JSON.stringify(doc), 'json', 'gfm-smart') + '\n');
    write('body.txt', convert(JSON.stringify({ ...doc, blocks: body }), 'json', 'plain') + '\n');
    if (post) write('post.txt', post + '\n');
    renameSync(build, dest);
    console.log(theme + ' · ' + n + ' inline images · ' + join(dest, 'article.html'));
  } finally {
    rmSync(build, { recursive: true, force: true });
  }
}
try {
  const [input, output, theme, ...extra] = process.argv.slice(2);
  if (!input || !output || extra.length)
    throw new Error('node render.mjs ARTICLE.json NEW_OUTPUT_DIR [theme]');
  await build(resolve(input), output === '--plan' ? output : resolve(output), theme);
} catch (error) {
  console.error(
    error.code === 'ERR_MODULE_NOT_FOUND'
      ? 'Install the shared resources with npm ci --prefix skills/shared. ' + error.message
      : error.message,
  );
  process.exitCode = 1;
}
