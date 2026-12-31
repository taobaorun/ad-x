import { readFileSync } from 'node:fs';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { CJK_FONT_ASSET_URLS } from '@betteroffice/fonts-cjk';
import { zstdDecompressSync } from 'node:zlib';

for (const face of ['Sans', 'Serif']) {
  const font = CJK_FONT_ASSET_URLS['Noto' + face + 'SC-Regular.otf.zst']();
  if (!GlobalFonts.register(zstdDecompressSync(readFileSync(font)), 'Guide' + face))
    throw Error('Cannot load ' + face);
}
export const palettes = {
  paper: ['#faf6ea', '#24221d', '#cc3925', '#615a4f', '#b7ac9c', '#fffdf8', '#fce7d9'],
  mono: ['#0c0c0f', '#f5f5f7', '#f5f5f7', '#babac4', '#57575f', '#202025', '#f5f5f7'],
  ribbon: ['#fde8d3', '#191410', '#b21d0f', '#59483b', '#bba18b', '#fff4e4', '#ffe0cb'],
  blue: ['#e5f4ff', '#10182d', '#426998', '#364f6e', '#a5c6df', '#cce5f8', '#ffeb78'],
  gold: ['#fff4cc', '#10182d', '#987322', '#604d2e', '#e1c880', '#ffe895', '#ffdf46'],
  panorama: ['#000', '#fff', '#fff', '#bdbdbd', '#525252', '#161616', '#fff'],
};
export async function bitmap(path) {
  const data = readFileSync(path);
  // loadImage also accepts URLs and SVG. Only decode local PNG/JPEG bytes here.
  if (
    data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' &&
    data.subarray(0, 3).toString('hex') !== 'ffd8ff'
  )
    throw Error('Expected PNG or JPEG artwork');
  return loadImage(data);
}
export const asset = (name) => bitmap(new URL('../assets/' + name + '.png', import.meta.url));
export function surface(theme, w, h, scale = 1) {
  const canvas = createCanvas(w * scale, h * scale),
    c = canvas.getContext('2d');
  c.scale(scale, scale);
  const [bg, ink, accent, muted, rule, tile, hot] = palettes[theme];
  const dark = theme === 'mono' || theme === 'panorama';
  const face = dark ? 'Sans' : 'Serif';
  const font = (size, bold, family) => {
    c.font = (bold ? '700 ' : '400 ') + size + 'px Guide' + family;
  };
  function box(x, y, width, height, fill, edge, r = 0) {
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 2;
      c.stroke();
    }
  }
  function line(x, y, u, v, color = rule, weight = 2) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }
  function arrow(x, y, u, v, color = ink) {
    line(x, y, u, v, color, 3);
    const a = Math.atan2(v - y, u - x);
    for (const delta of [-0.53, 0.53])
      line(u, v, u - 14 * Math.cos(a + delta), v - 14 * Math.sin(a + delta), color, 3);
  }
  function text(
    s,
    x,
    y,
    width,
    size,
    { color = ink, align = 'left', family = 'Sans', bold = true, min = 24, mark = false } = {},
  ) {
    if (typeof s !== 'string' || !s.trim() || /[\r\n]/.test(s)) throw Error('Invalid label: ' + s);
    let z = size;
    for (;;) {
      font(z, bold, family);
      if (c.measureText(s).width <= width) break;
      if (--z < Math.min(min, size)) throw Error('Shorten label: ' + s);
    }
    const measure = c.measureText(s);
    if (mark) box(x - 6, y - z * 0.55, measure.width + 12, z * 1.12, hot, null, 6);
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    c.fillStyle = color;
    c.fillText(s, x, y + (measure.actualBoundingBoxAscent - measure.actualBoundingBoxDescent) / 2);
  }
  function paragraph(s, x, top, width, height, size, min = 26, family = 'Sans', color = ink) {
    if (typeof s !== 'string' || !s.trim() || /[\r\n]/.test(s)) throw Error('Expected a paragraph');
    const words = s.match(/[A-Za-z0-9_./-]+|./gu);
    for (let z = size; z >= min; z--) {
      font(z, false, family);
      const lines = [];
      let row = '';
      for (const token of words) {
        if (row && c.measureText(row + token).width > width) {
          let carry = '';
          if (/^[，。！？：；、”」）,.!?]/u.test(token) || /[“「（]$/u.test(row)) {
            carry = Array.from(row).at(-1);
            row = row.slice(0, -carry.length);
          }
          lines.push(row.trim());
          row = carry;
        }
        row += token;
      }
      lines.push(row.trim());
      if (lines.length * z * 1.32 > height || lines.some((l) => !l || c.measureText(l).width > width))
        continue;
      lines.forEach((l, i) =>
        text(l, x, top + z * (0.62 + i * 1.32), width, z, { family, bold: false, color, min: z }),
      );
      return;
    }
    throw Error('Shorten paragraph: ' + s);
  }
  function picture(img, x, y, width, height) {
    const k = Math.min(width / img.width, height / img.height);
    c.drawImage(
      img,
      x + (width - img.width * k) / 2,
      y + (height - img.height * k) / 2,
      img.width * k,
      img.height * k,
    );
  }
  box(0, 0, w, h, bg);
  return {
    canvas,
    c,
    ink,
    bg,
    accent,
    rule,
    muted,
    hot,
    tile,
    dark,
    face,
    text,
    paragraph,
    box,
    line,
    arrow,
    picture,
  };
}
