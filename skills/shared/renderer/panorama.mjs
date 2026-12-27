import { surface } from './canvas.mjs';

const tau = Math.PI * 2;
function level(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - 0.06) / 0.88));
  return a + ((b - a) * t ** 3) / (t ** 3 + (1 - t) ** 3);
}
function path(c, points, color = '#fff', width = 1.5, glow = 0) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = '#fff';
  c.shadowBlur = glow;
  c.beginPath();
  points.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.restore();
}
const sample = (n, fn) => Array.from({ length: n + 1 }, (_, k) => fn(k / n));
function person(c, x, y, pose, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const run = pose === 'run',
    stand = pose === 'stand';
  const lean = stand ? 0 : run ? 11 : 5;
  c.fillStyle = 'white';
  c.beginPath();
  c.arc(lean, -72, 6, 0, tau);
  c.fill();
  path(
    c,
    [
      [lean, -60],
      [0, -39],
    ],
    '#fff',
    14,
  );
  for (const sign of [-1, 1]) {
    const step = stand ? 5 : 18;
    const foot = run && sign < 0 ? [-33, -22] : [sign * step, -3];
    path(c, [[sign * 3, -39], [sign * (run ? 15 : step * 0.55), -22], foot], '#fff', 6);
    path(
      c,
      [
        [lean + sign * 5, -59],
        [lean + sign * 12, -48],
        [lean + sign * (stand ? 12 : 22), run ? -56 : -37],
      ],
      '#fff',
      5,
    );
  }
  c.restore();
}

// Interpolate with a flat tangent and constant height across each cut.
export function route(p, levels, top, w, h, steps) {
  const { c } = p,
    points = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const y = (t) => top + h * (1 - level(levels[i], levels[i + 1], t));
    points.push(...sample(384, (t) => [(i + t) * w, y(t)]));
    const step = steps?.[i];
    const x = step?.walkerX ?? (levels[i] !== levels[i + 1] ? 690 : step?.scene === 'fountain' ? 384 : 176);
    if (!Number.isFinite(x) || x < 54 || x > 714 || Math.abs(y((x + 16) / 768) - y((x - 16) / 768)) > 6)
      throw Error('Place walkerX on a flat part of the route');
    const pose = step?.pose ?? 'stand';
    if (!['walk', 'run', 'stand'].includes(pose)) throw Error('Unknown pose');
    person(c, (i + x / 768) * w, y(x / 768), pose, h < 100 ? 0.43 : 1);
  }
  path(c, points, '#fff', h < 100 ? 2.4 : 4, 16);
}
function branches(c, roots) {
  let seed = 352;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function grow(x, y, angle, length, width, depth) {
    const u = x + length * Math.sin(angle),
      v = y - length * Math.cos(angle);
    const dx = (random() - 0.5) * length * 0.17;
    path(
      c,
      [
        [x, y],
        [(x + u) / 2 + dx, (y + v) / 2],
        [u, v],
      ],
      width > 2 ? 'white' : '#ffffffa0',
      width,
      width > 4 ? 11 : 0,
    );
    if (depth > 0)
      for (const sign of [-1, 1])
        grow(
          u,
          v,
          0.78 * angle + sign * (0.22 + random() * 0.46),
          length * (0.64 + random() * 0.09),
          Math.max(0.68, width * 0.69),
          depth - 1,
        );
  }
  c.save();
  c.translate(384, roots ? 576 : 1180);
  if (roots) {
    c.scale(0.9, -1);
    for (let k = -2; k <= 2; k++) grow(0, 0, k * 0.54, k ? 134 : 178, 9, 8);
    path(
      c,
      [
        [-28, 56],
        [0, 31],
        [29, 52],
        [0, 31],
        [0, 0],
      ],
      '#fff',
      5,
    );
  } else {
    grow(0, 0, 0, 204, 14, 9);
    for (const k of [-1, 1]) grow(0, -188, k * 0.91, 103, 9, 8);
  }
  c.restore();
}
function scene(p, kind, a, b) {
  const { c } = p;
  if (
    (['tree', 'peak', 'fountain', 'bridge'].includes(kind) && (a || b)) ||
    (['disc', 'roots'].includes(kind) && (a !== 1 || b !== 1))
  )
    throw Error('Incompatible scene level: ' + kind);
  if (['tree', 'roots'].includes(kind)) return branches(c, kind === 'roots');
  const ink = '#ffffff54';
  switch (kind) {
    case 'bridge':
      for (let k = 0; k < 24; k++)
        path(
          c,
          [
            [60 + 4 * k, 486 + 26 * k],
            [720 - 19 * k, 1180],
          ],
          '#ffffffcc',
          1.3,
        );
      path(
        c,
        [
          [60, 486],
          [166, 1180],
        ],
        'white',
        5,
        12,
      );
      break;
    case 'peak':
      for (let j = 0; j < 40; j++)
        path(
          c,
          sample(250, (t) => {
            const spike =
              (535 * Math.exp(-j * 0.07)) / (1 + ((t - 0.58 + 0.0019 * j) / (0.034 + j * 0.002)) ** 2);
            const wave = 16 * Math.sin(t * 25 + j * 0.07) + 9 * Math.cos(t * 83 - j * 0.17);
            return [20 + t * 728, 1180 - Math.min(1, t * 6, (1 - t) * 6) * (173 - j * 3.5 + spike + wave)];
          }),
          j ? ink : 'white',
          1.2,
        );
      break;
    case 'fountain':
      for (let k = 0; k < 134; k++) {
        const angle = k * 2.399963,
          x = 384 + 322 * Math.cos(angle),
          y = 1176 + 52 * Math.sin(angle);
        const up = 385 + 92 * Math.sin(angle * 3);
        c.beginPath();
        c.moveTo(384, 1083);
        c.bezierCurveTo(384 + 52 * Math.sin(angle), up, x + 46 * Math.cos(angle), up, x, y);
        c.quadraticCurveTo(x, 1236, 384, 1180);
        c.strokeStyle = '#ffffff35';
        c.lineWidth = 1.35;
        c.stroke();
      }
      break;
    case 'disc':
      for (let k = 0; k < 42; k++)
        path(
          c,
          sample(580, (t) => {
            const angle = t * tau,
              r = 290 - k * 6.6 + (k % 4 ? 0 : Math.sin(angle * 89) * 2);
            return [384 + r * Math.cos(angle), 866 + r * Math.sin(angle)];
          }),
          k ? ink : 'white',
          k ? 1 : 3,
          k ? 0 : 12,
        );
      break;
    case 'vortex':
    case 'ribbon':
      for (let j = 0; j < 68; j++)
        path(
          c,
          sample(175, (t) => {
            if (kind === 'ribbon') {
              const y = 1180 - 604 * level(a, b, t);
              const wave = Math.sin(7 * t + j * 0.12) * Math.sin(Math.PI * t) ** 2;
              return [t * 768, y + wave * (wave > 0 ? 1250 - y : y - 435) * 0.8];
            }
            const mid = 1180 - 302 * (a + b);
            const angle = j * 2.399963,
              r =
                Math.min(172, (1250 - mid) / 2, (mid - 448) / 2) *
                (0.24 + 0.75 * Math.sin(angle * 1.37) ** 2);
            const phi = angle + t * (9 + 6 * Math.cos(angle * 11));
            return [
              384 + r * (Math.cos(angle) - (1 - t) * Math.cos(phi)),
              mid + r * (Math.sin(angle) - (1 - t) * Math.sin(phi)),
            ];
          }),
          ink,
          1,
        );
      break;
    default:
      throw Error('Unknown panorama scene: ' + kind);
  }
}
export function strip(s, slots, art) {
  const p = surface('panorama', 768 * slots.length, 2048, 2);
  const { c, text, line, box, paragraph, muted, ink } = p;
  const english = s.language === 'en',
    levels = [0];
  for (const [i, { data: d, key }] of slots.entries()) {
    const a = levels.at(-1),
      b = d.to ?? a;
    if (!Number.isFinite(b) || b < 0 || b > 1) throw Error('Expected to in 0…1');
    levels.push(b);
    c.save();
    c.translate(i * 768, 0);
    text(
      english
        ? 'Step ' + (i + 1) + ' of ' + slots.length
        : '第 ' + (i + 1) + ' 步  /  共 ' + slots.length + ' 步',
      56,
      72,
      240,
      28,
      { color: muted },
    );
    text(s.series, 712, 72, 416, 28, { align: 'right', bold: false, color: muted });
    if (d.title.length !== 2 || d.points.length !== 3)
      throw Error('Expected two title lines and three points');
    d.title.forEach((v, j) => text(v, 51, 165 + 97 * j, 665, 88, { min: 52 }));
    paragraph(d.lead, 56, 321, 656, 105, 35, 29, 'Sans', muted);
    c.save();
    c.beginPath();
    c.rect(8, 438, 752, 819);
    c.clip();
    if (art.has(key)) p.picture(art.get(key), 38, 455, 692, 746);
    else scene(p, d.scene, a, b);
    c.restore();
    text(english ? 'How to do it' : '具体做法', 56, 1304, 648, 24, { color: muted, bold: false });
    d.points.forEach(([title, body], j) => {
      const y = 1365 + j * 152;
      box(56, y - 19, 38, 38, '#000', '#777', 20);
      text(String(j + 1), 75, y, 32, 23, { align: 'center' });
      text(title, 116, y, 596, 35, { min: 28 });
      paragraph(body, 116, y + 28, 596, 90, 30, 27, 'Sans', muted);
    });
    line(56, 1831, 712, 1831);
    box(57, 1866, 37, 37, '#000', ink, 6);
    text(d.source ?? (english ? 'Start today' : '现在就做'), 116, 1878, 596, 23, { color: muted, min: 18 });
    text(d.action, 116, 1923, 596, 34, { min: 26 });
    text(s.author, 56, 1987, 258, 25, { color: muted, min: 18 });
    const next = s.steps[i + 1];
    const label = next
      ? (english ? 'Next · ' : '下一步 · ') + (next.short ?? next.title.join(english ? ' ' : '')) + ' →'
      : english
        ? 'End of series'
        : '全篇完';
    text(label, 712, 1987, 394, 25, { align: 'right', bold: false, color: muted, min: 18 });
    c.restore();
  }
  route(p, levels, 576, 768, 604, s.steps);
  return p.canvas;
}
