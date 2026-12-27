import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipImages } from './archive.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { bitmap, surface } from './canvas.mjs';
import { article, card, cover, sheet } from './layouts.mjs';
import { strip } from './panorama.mjs';
import { inputs, num, postSlots, modeOf } from './modes.mjs';

async function images(spec, slots, root) {
  const map = new Map();
  for (const [key, path] of inputs(spec, slots, root)) map.set(key, await bitmap(path));
  return map;
}
// Preserve all text and art in supplied final images. No cropping or overlays.
function finished(img, slot, theme) {
  const { width, height } = slot;
  if (width > height !== img.width > img.height && img.width !== img.height)
    throw Error('Wrong orientation for ' + slot.key);
  const p = surface(theme === 'folio' ? 'blue' : theme, width, height);
  p.picture(img, 0, 0, width, height);
  return p.canvas;
}
export async function drawArticle(spec, slots, root, out) {
  const art = await images(spec, slots, root);
  const total = slots.filter((s) => s.key !== 'cover').length;
  mkdirSync(out);
  let index = 0;
  for (const slot of slots) {
    const i = slot.key === 'cover' ? 0 : ++index;
    const canvas =
      modeOf(spec) === 'model'
        ? finished(art.get(slot.key), slot, spec.theme)
        : await article(spec, slot, i, total, art.get(slot.key));
    const bytes = canvas.toBuffer('image/png');
    writeFileSync(join(out, num(i) + '.png'), bytes);
  }
}
export async function drawPost(spec, root, out) {
  const slots = postSlots(spec),
    art = await images(spec, slots, root);
  const model = modeOf(spec) === 'model',
    pan = spec.theme === 'panorama';
  const { width, height } = slots[0];
  const cols = pan ? slots.length : Math.min(4, slots.length);
  const w = pan ? 384 : 432,
    h = Math.round((w * height) / width),
    gap = pan ? 0 : 8;
  const preview = createCanvas(cols * (w + gap), Math.ceil(slots.length / cols) * (h + gap));
  const ctx = preview.getContext('2d');
  ctx.fillStyle = '#424246';
  ctx.fillRect(0, 0, preview.width, preview.height);
  let master;
  if (pan) {
    if (model) {
      const source = art.get('panorama'),
        ratio = (width * slots.length) / height;
      if (Math.abs(source.width / source.height / ratio - 1) > 0.015)
        throw Error('Model panorama needs a single master matching the combined aspect ratio');
      master = createCanvas(width * slots.length, height);
      master.getContext('2d').drawImage(source, 0, 0, master.width, height);
    } else master = strip(spec, slots, art);
    writeFileSync(join(out, 'panorama.png'), master.toBuffer('image/png'));
  }
  const dir = join(out, 'images');
  mkdirSync(dir);
  const files = [];
  for (const [i, slot] of slots.entries()) {
    const { key, data } = slot;
    const image = art.get(key);
    let canvas;
    if (pan) {
      canvas = createCanvas(width, height);
      canvas.getContext('2d').drawImage(master, i * width, 0, width, height, 0, 0, width, height);
    } else if (model) canvas = finished(image, slot, spec.theme);
    else if (key === 'cover') canvas = await cover(spec, image, root);
    else if (spec.theme === 'folio') canvas = await sheet(spec, data, Number(key), image, root);
    else canvas = await card(spec, data, Number(key), image, root);
    ctx.drawImage(canvas, (i % cols) * (w + gap) + gap / 2, Math.floor(i / cols) * (h + gap) + gap / 2, w, h);
    const name = (key === 'cover' ? '00' : key) + '.png',
      bytes = canvas.toBuffer('image/png');
    files.push([name, bytes]);
    writeFileSync(join(dir, name), bytes);
  }
  writeFileSync(join(out, 'preview.jpg'), preview.toBuffer('image/jpeg', 93));
  writeFileSync(join(out, 'images.zip'), zipImages(files));
  writeFileSync(join(out, 'post.txt'), spec.post);
  if (spec.reply?.trim()) writeFileSync(join(out, 'reply.txt'), spec.reply);
  return files.length;
}
