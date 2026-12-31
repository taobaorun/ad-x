// A prompt plan is data for the host's image tool. Rendering never contacts a model.
import { existsSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

export const num = (n) => String(n).padStart(2, '0');
const themes = {
  paper: 'Warm ivory paper, ink-black Song-style serif titles, vermilion focus and fine rules.',
  mono: 'Near-black graphite, high-contrast silver lettering, subtle code texture. Use the supplied AD asset only.',
  folio: 'Cool blue or warm gold page, engraved portrait, large serif numbers and yellow marker strokes.',
  panorama:
    'Pure black, luminous white line art, a small walker and one continuous route through the sequence.',
  ribbon: 'Warm xuan paper, black Chinese ink, Song serif headings, misty mountains and a vermilion silk ribbon.',
};
export function modeOf(spec) {
  const mode = spec.renderMode ?? 'program';
  if (!['program', 'model', 'hybrid'].includes(mode))
    throw Error('Expected renderMode program, model or hybrid');
  if (!Object.hasOwn(themes, spec.theme)) throw Error('Unknown theme');
  return mode;
}
function relativeName(name) {
  if (
    typeof name !== 'string' ||
    !name ||
    isAbsolute(name) ||
    /[\\:\0]/.test(name) ||
    name.split('/').includes('..')
  )
    throw Error('Unsafe local path');
  return name;
}
export function localAsset(root, name) {
  const path = realpathSync(resolve(root, relativeName(name)));
  const rel = relative(root, path);
  if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep))
    throw Error('File outside the input folder');
  return path;
}
export function postSlots(spec) {
  const { theme, steps, pages, sheets } = spec;
  const rows = steps ?? sheets ?? pages;
  if (
    !Array.isArray(rows) ||
    [steps, sheets, pages].filter((a) => a != null).length !== 1 ||
    rows.length < (theme === 'panorama' ? 2 : 1) ||
    rows.length > 10 ||
    (theme === 'panorama') !== !!steps ||
    (sheets && theme !== 'folio')
  )
    throw Error('Expected one compatible layout: pages, sheets or 2–10 ordered panorama steps');
  if (!spec.post?.trim()) throw Error('Missing post');
  const [width, height] =
    theme === 'panorama' ? [1536, 4096] : theme === 'folio' ? [1080, 3200] : [2160, 2700];
  const slots = rows.map((data, i) => ({ key: num(i + 1), data, width, height }));
  if (['paper', 'mono', 'ribbon'].includes(theme)) {
    const { title, subtitle, scope, hero, credit } = spec;
    slots.unshift({
      key: 'cover',
      width,
      height,
      data: theme === 'ribbon'
        ? { title, subtitle, issue: spec.issue }
        : { title, subtitle, scope, hero, credit, index: pages.map((p) => p.toc) },
    });
  }
  return slots;
}
export function articleSlots(spec, keys) {
  const slots =
    spec.cover && !spec.cover.file ? [{ key: 'cover', width: 2160, height: 864, data: spec.cover }] : [];
  for (const key of keys) {
    const data = spec.figures[key];
    if (key === 'cover' || !/^[a-zA-Z0-9_-]+$/.test(key)) throw Error('Invalid figure key: ' + key);
    slots.push({ key, width: 2160, height: 1140, data });
  }
  return slots;
}
export function plan(spec, slots) {
  const mode = modeOf(spec);
  if (mode === 'program') {
    if (Object.keys(spec.visuals ?? {}).length) throw Error('Remove visuals or select hybrid/model');
    return [];
  }
  const visuals = spec.visuals ?? {};
  if (!visuals || typeof visuals !== 'object' || Array.isArray(visuals))
    throw Error('Expected visuals object');
  if (mode === 'model' && spec.steps) {
    slots = [{ key: 'panorama', width: 1536 * slots.length, height: 4096, data: { steps: spec.steps } }];
  }
  for (const k of Object.keys(visuals))
    if (!slots.some((s) => s.key === k)) throw Error('Unexpected visual: ' + k);
  if (mode === 'hybrid')
    slots = Object.keys(visuals).length
      ? slots.filter((s) => Object.hasOwn(visuals, s.key))
      : slots.slice(0, 1);
  if (!slots.length) throw Error('This mode needs at least one illustration slot');
  return slots.map(({ key, width, height, data }) => {
    const full = mode === 'model';
    // Do not forward private evidence notes, filenames or unrelated fields.
    const visible = [
      'title',
      'lead',
      'caption',
      'diagram',
      'left',
      'right',
      'takeaway',
      'tag',
      'source',
      'test',
      'subtitle',
      'scope',
      'hero',
      'credit',
      'index',
      'labels',
      'hook',
      'context',
      'facts',
      'meter',
      'points',
      'action',
      'steps',
      'to',
      'scene',
      'tone',
      'short',
      'pose',
    ];
    if (spec.theme === 'ribbon') visible.push('issue', 'icons');
    function publicFields(obj) {
      if (Array.isArray(obj)) return obj.map(publicFields);
      if (obj === null || typeof obj !== 'object') return obj;
      return Object.fromEntries(
        Object.keys(obj)
          .filter((k) => visible.includes(k) || ['kind', 'hub', 'rows', 'note', 'body', 'mark'].includes(k))
          .map((k) => [k, publicFields(obj[k])]),
      );
    }
    const subject = full
      ? publicFields(data)
      : { title: data.title, idea: data.caption ?? data.lead ?? data.subtitle, scene: data.scene };
    const layout =
      key === 'panorama' && spec.steps
        ? 'One shared master canvas. Use ' +
          data.steps.length +
          ' equal-width panels in order. Connect one continuous light path. No gutters. Keep all type away from seams.'
        : '';
    const prompt = [
      themes[spec.theme],
      spec.theme === 'ribbon' && (!full
        ? 'A small complementary ink object. Leave out the character and landscape, which are already supplied by the layout.'
        : 'One brushstroke stick figure, a round ink head, one small white eye on the right and a red neck ribbon trailing left. ' +
          (key === 'cover'
            ? 'Standing quietly on a cliff facing right, watching a paper plane fly toward the red sun. No running, jumping or index.'
            : 'Seated facing right on the far right end of the top rule, legs dangling beyond the ledge into the outer margin, feet completely visible.')),
      full
        ? 'Deliver a complete image with typeset copy at aspect ratio ' +
          width +
          ':' +
          height +
          '. Preserve the supplied visible wording, attribution, facts and directions exactly. Never print JSON keys or layout metadata.'
        : 'Create a single isolated subject as a transparent PNG. No words, digits, arrows, frames, title, diagram or connecting route. The renderer adds them.',
      layout,
      spec.artDirection?.[key],
      JSON.stringify({ author: full ? spec.author : undefined, series: spec.series, subject }),
    ]
      .filter(Boolean)
      .join('\n');
    const file = relativeName(visuals[key] ?? 'visuals/' + key + '.png');
    if (!/\.(png|jpe?g)$/i.test(file)) throw Error('Use a PNG or JPEG for ' + key);
    return { key, file, transparent: !full, prompt };
  });
}
export function inputs(spec, slots, root) {
  const assets = new Map();
  for (const { key, file } of plan(spec, slots)) {
    if (!spec.visuals?.[key] && !existsSync(resolve(root, file)))
      throw Error('Missing ' + file + '. Run --plan and supply the approved model output.');
    assets.set(key, localAsset(root, file));
  }
  return assets;
}
