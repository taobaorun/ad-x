import { asset } from './canvas.mjs';
import { num } from './modes.mjs';

const serif = { family: 'Serif' };
const centered = { ...serif, align: 'center' };

// Repeat a blank piece of sky. The same paper sits behind the type and the ink.
async function paper(p, height) {
  const painting = await asset('ribbon-cover');
  const { c } = p;
  for (let y = 0; y < height; y += 270) {
    for (let x = 0; x < 1080; x += 360) {
      c.save();
      c.globalAlpha = 0.56;
      c.translate(x + 180, y + 135);
      c.scale(x % 720 ? -1 : 1, y % 540 ? -1 : 1);
      c.drawImage(painting, 106, 4, 244, 183, -180, -135, 360, 270);
      c.restore();
    }
  }
  return painting;
}

export async function ribbonCover(p, s, d, art, wide = false) {
  if (!Array.isArray(d.title) || d.title.length !== 2 || d.title.some(t => typeof t !== 'string' || !t.trim()))
    throw Error('Expected two cover title lines');
  const { c, text, picture } = p;
  const scene = await paper(p, wide ? 432 : 420);
  if (wide) {
    // Preserve the full cliff, figure and plane within a landscape Article crop.
    c.drawImage(scene, 588, 0, 492, 432);
    const fog = c.createLinearGradient(588, 0, 718, 0);
    fog.addColorStop(0, p.bg);
    fog.addColorStop(1, p.bg + '00');
    c.fillStyle = fog;
    c.fillRect(587, 0, 132, 432);
    text(s.author + '   /   ' + s.series, 48, 53, 512, 25, serif);
    d.title.forEach((v, j) => text(v, 45, 157 + j * 87, 519, 73, { ...serif, min: 32 }));
    text(d.subtitle, 48, 365, 514, 30, { ...serif, min: 21 });
    if (art) picture(art, 605, 49, 112, 93);
  } else {
    c.drawImage(scene, 0, 402, 1080, 948);
    text(s.author, 74, 51, 720, 32, serif);
    text('VOL. ' + s.issue, 1006, 51, 210, 32, { ...serif, align: 'right' });
    const [first, second] = d.title;
    const gap = /[a-z0-9]$/i.test(first) && /^[a-z0-9]/i.test(second) ? ' ' : '';
    text(first + gap + second, 540, 177, 952, 151, { ...centered, min: 36 });
    text(d.subtitle, 540, 333, 948, 83, { ...centered, min: 34 });
    if (art) picture(art, 531, 746, 207, 187);
  }
  return p.canvas;
}

export async function ribbonHeading(p, title, i, art, wide = false) {
  const { c, text, line, ink, accent } = p;
  await paper(p, wide ? 570 : 1350);
  const seat = await asset('ribbon-seat');
  // The ridge crosses the 349 × 274 painting at y=196. End the rule at its left edge.
  const k = wide ? 0.62 : 1.04;
  const x = 1080 - seat.width * k;
  const y = wide ? 1 : -5;
  const baseline = y + 196 * k;
  const center = wide ? 65 : 115;
  const start = wide ? 155 : 222;
  const reserve = art ? 110 : 0;
  line(53, baseline, x + 1, baseline, ink, wide ? 2 : 3);
  c.drawImage(seat, x, y, seat.width * k, seat.height * k);
  text(num(i), 55, center, start - 80, wide ? 60 : 132, { ...serif, color: accent });
  text(title, start, center, x - start - reserve - 22, wide ? 50 : 78, { ...serif, min: 24 });
  if (art) p.picture(art, x - reserve, center - reserve / 2, reserve - 12, reserve);
}

export async function ribbonFooter(p, s, d, i) {
  const { text, c, muted } = p;
  c.save();
  c.globalAlpha = 0.54;
  c.drawImage(await asset('ribbon-hills'), 0, 1216, 1080, 134);
  c.restore();
  text(s.credit, 55, 1241, 818, 22, { color: muted, bold: false, min: 16 });
  text(d.source, 55, 1277, 818, 23, { bold: false, min: 17 });
  if (d.test) text('TEST  ' + d.test, 55, 1312, 818, 21, { bold: false, min: 16 });
  text(num(i) + ' / ' + num(s.pages.length), 1023, 1294, 147, 34, { ...serif, align: 'right' });
}

// Optional illustrations on two short parallel paths. Never infer icons from the subject.
export async function ribbonLanes(p, d) {
  const { rows, icons, kind } = d.diagram;
  const notes = [d.left, d.right];
  if (kind !== 'lanes' || !Array.isArray(rows) || rows.length !== 2 ||
      !Array.isArray(icons) || icons.length !== 2 ||
      ![...rows, ...icons].every(row => Array.isArray(row) && row.length === 3) ||
      !notes.every(row => Array.isArray(row) && row.length === 2))
    throw Error('Illustrated lanes need two rows of three labels and icons, and two short notes');
  const atlas = await asset('ribbon-icons');
  const names = ['chat', 'parallel', 'submit', 'board', 'tree', 'return'];
  const { text, c, arrow, accent, ink } = p;
  rows.forEach((row, j) => {
    const y = 445 + j * 305;
    row.forEach((label, k) => {
      const icon = names.indexOf(icons[j][k]);
      if (icon < 0 || typeof label !== 'string' || label.includes('|')) throw Error('Invalid ribbon lane');
      const x = 204 + k * 336;
      c.drawImage(atlas, (icon % 3) * 156, Math.floor(icon / 3) * 128, 156, 128, x - 89, y - 73, 178, 146);
      if (k > 0) arrow(x - 211, y, x - 125, y);
      text(label.replace(/^\*/, ''), x, y + 101, 296, 35, { ...centered, color: label.startsWith('*') ? accent : ink });
    });
    text(notes[j].join('　'), 64, y + 176, 953, 36, { ...serif, bold: false, min: 26 });
    if (!j) p.line(61, y + 228, 1019, y + 228);
  });
  text(d.caption, 540, 1010, 964, 29, { ...centered, color: p.muted, bold: false });
}
