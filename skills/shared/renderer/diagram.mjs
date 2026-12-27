import { bitmap } from './canvas.mjs';
import { localAsset } from './modes.mjs';

// Coordinates are shared by Post cards, full reading sheets and landscape figures.
export async function diagram(p, d, y, root) {
  const { box, line, text, arrow, ink, accent, hot, tile, muted, bg, dark, rule } = p;
  const rows = d?.rows ?? [];
  const check = (ok) => {
    if (!ok) throw Error('Invalid diagram: ' + d?.kind);
  };
  const center = (s, x, y, w, z, opts) => text(s, x, y, w, z, { align: 'center', min: 21, ...opts });
  function node(s, x, cy, w, h) {
    const active = s.startsWith('*');
    const parts = s.replace(/^\*/, '').split('|');
    check(parts.length === 1 || (parts.length === 2 && h >= 100));
    const color = active ? (dark ? bg : accent) : ink;
    box(x, cy - h / 2, w, h, active ? hot : tile, active ? accent : dark ? rule : ink, dark ? 8 : 0);
    center(parts[0], x + w / 2, cy - (parts.length === 2 ? 24 : 0), w - 18, h >= 100 ? 36 : 31, { color });
    if (parts.length === 2)
      center(parts[1], x + w / 2, cy + 25, w - 16, 29, { bold: false, color: active ? color : muted });
  }
  function row(labels, cy, h) {
    check(Array.isArray(labels) && labels.length >= 2 && labels.length <= 4);
    const gap = labels.length === 4 ? 56 : 78,
      w = (914 - (labels.length - 1) * gap) / labels.length;
    labels.forEach((s, i) => {
      const x = 83 + i * (w + gap);
      if (i) arrow(x - gap + 8, cy, x - 9, cy);
      node(s, x, cy, w, h);
    });
  }
  switch (d?.kind) {
    case 'flow':
    case 'loop':
      check(rows.length === 1);
      if (d.kind === 'flow') row(rows[0], y, 136);
      else {
        row(rows[0], y - 41, 114);
        line(887, y + 16, 887, y + 92, muted);
        line(887, y + 92, 193, y + 92, muted);
        arrow(193, y + 92, 193, y + 25, muted);
        box(304, y + 62, 472, 60, bg);
        center(d.note, 540, y + 92, 450, 30, { color: muted });
      }
      break;
    case 'lanes':
      check(rows.length === 2 || rows.length === 3);
      rows.forEach((labels, i) =>
        row(labels, y + ((2 * i + 1 - rows.length) * 135) / rows.length, rows.length === 2 ? 90 : 68),
      );
      break;
    case 'branch':
    case 'join': {
      check(rows.length >= 2 && rows.length <= 4 && rows.every((r) => r.length === 2));
      const join = d.kind === 'join',
        spine = join ? 661 : 419,
        half = (135 * (rows.length - 1)) / rows.length;
      node(d.hub, join ? 724 : 81, y, 275, 137);
      line(spine, y - half, spine, y + half, muted);
      if (join) arrow(spine, y, 713, y, muted);
      else line(357, y, spine, y, muted);
      rows.forEach(([a, b], i) => {
        const cy = y + ((2 * i + 1 - rows.length) * 135) / rows.length,
          x = join ? 79 : 470;
        if (join) line(608, cy, spine, cy, muted);
        else arrow(spine, cy, 458, cy, muted);
        center(a, x + 113, cy, 230, 31, { bold: false });
        arrow(x + 245, cy, x + 290, cy);
        center(b, x + 414, cy, 229, 32, { color: accent });
      });
      break;
    }
    case 'hub':
      check(rows.length === 4 && rows.every((r) => r.length === 2));
      rows.forEach(([a, b], i) => {
        const x = i % 2 ? 690 : 74,
          cy = y + (i < 2 ? -73 : 73);
        box(x, cy - 58, 316, 116, tile, ink);
        line(x, cy - 12, x + 316, cy - 12);
        for (let k = 0; k < 3; k++) box(x + 15 + 15 * k, cy - 40, 9, 9, muted, null, 5);
        text(a, x + 69, cy - 35, 237, 26, { color: muted, min: 20 });
        center(b, x + 158, cy + 22, 292, 32);
        arrow(i % 2 ? 680 : 400, cy, i % 2 ? 620 : 460, y + (i < 2 ? -34 : 34), accent);
      });
      box(463, y - 77, 154, 154, hot, accent, 77);
      center(d.hub, 540, y, 128, 64, { color: dark ? bg : accent });
      break;
    case 'image':
      check(!!root);
      p.picture(await bitmap(localAsset(root, d.png)), 75, y - 138, 930, 276);
      break;
    default:
      throw Error('Unknown diagram kind: ' + d?.kind);
  }
}
