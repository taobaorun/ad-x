import { surface, asset, bitmap } from './canvas.mjs';
import { num, localAsset } from './modes.mjs';
import { diagram } from './diagram.mjs';
import { route } from './panorama.mjs';
import { ribbonCover, ribbonHeading, ribbonLanes, ribbonFooter } from './ribbon.mjs';

function heading(p, s, y, art) {
  p.text(s.author + '   /   ' + s.series, 60, y, 685, 29);
  p.text(art, 1020, y, 246, 26, { align: 'right', color: p.accent });
  p.line(60, y + 45, 1020, y + 45);
}

export async function cover(s, art, root) {
  const p = surface(s.theme, 1080, 1350, 2);
  if (s.theme === 'ribbon') return ribbonCover(p, s, s, art);
  const { text, line, accent, ink, dark, face, muted } = p;
  heading(p, s, 58, 'VOL. ' + s.issue);
  const split = dark || art;
  if (split) {
    p.picture(art || (await asset('ad-scan')), 38, 140, 444, 527);
    s.title.forEach((title, i) =>
      text(title, 515, 291 + i * 114, 505, 98, { min: 36, family: face, color: i ? accent : ink }),
    );
    text(s.scope, 516, 540, 504, 33, { min: 22, color: muted, bold: false });
  } else {
    s.title.forEach((title, i) =>
      text(title, 540, 183 + i * 101, 960, 88, { family: face, align: 'center', color: i ? accent : ink }),
    );
    await diagram(p, s.hero ?? s.pages[0].diagram, 505, root);
  }
  line(60, 676, 1020, 676, ink);
  text(s.subtitle, 60, 730, 960, 48, { family: face });
  const half = Math.ceil(s.pages.length / 2),
    dy = 420 / half;
  s.pages.forEach((page, i) => {
    const x = i < half ? 61 : 558,
      y = 785 + dy * ((i % half) + 0.5);
    text(num(i + 1), x, y, 61, 39, { color: accent, family: face });
    text(page.toc, x + 74, y, 380, 36, { family: face });
    line(x, y + Math.min(dy / 2, 42), x + 456, y + Math.min(dy / 2, 42));
  });
  text(split ? s.credit : s.scope, 540, 1278, 950, 28, {
    align: 'center',
    bold: false,
    color: muted,
    min: 19,
  });
  return p.canvas;
}

export async function card(s, d, i, art, root) {
  const p = surface(s.theme, 1080, 1350, 2);
  const { text, line, ink, accent, muted, face, dark } = p;
  const ribbon = s.theme === 'ribbon';
  if (ribbon) {
    await ribbonHeading(p, d.title, i, art);
    text(d.lead, 60, 302, 960, 54, { family: face, min: 22 });
  } else {
    heading(p, s, 56, num(i) + ' / ' + num(s.pages.length));
    if (art) p.picture(art, 824, 109, 192, 188);
    const w = art ? 600 : 796;
    text(num(i), 56, 198, 143, 110, { family: face, color: accent });
    text(d.title, 220, 164, w, 63, { family: face, min: 34 });
    p.paragraph(d.lead, 221, 221, w, 77, 31, 23, 'Sans', muted);
  }
  if (ribbon && d.diagram?.icons) await ribbonLanes(p, d);
  else await cardBody(p, d, root, ribbon);
  line(58, 1060, 1022, 1060, ink);
  text(d.tag, 540, 1104, 959, 26, { align: 'center', color: accent });
  text(d.takeaway, 540, 1170, 962, 46, { family: face, align: 'center', min: 31 });
  if (ribbon) {
    await ribbonFooter(p, s, d, i);
    return p.canvas;
  }
  line(60, 1232, 1020, 1232);
  text(d.source, 540, dark ? 1266 : 1280, 956, 24, { align: 'center', color: muted, bold: false, min: 18 });
  if (dark)
    text(d.test ? 'TEST  ' + d.test : s.credit, 540, 1311, 954, 23, {
      align: 'center',
      color: muted,
      min: 18,
    });
  return p.canvas;
}

async function cardBody(p, d, root, ribbon) {
  const { text, line, ink, accent, muted, face } = p;
  await diagram(p, d.diagram, ribbon ? 491 : 462, root);
  text(d.caption, 540, ribbon ? 656 : 646, 960, 28, { align: 'center', bold: false, color: muted, min: 22 });
  line(58, 692, 1022, 692, ink);
  line(539, 719, 539, 1025);
  for (const [col, parts] of [d.left, d.right].entries()) {
    if (!Array.isArray(parts) || parts.length < 2 || parts.length > 6)
      throw Error('Expected heading and 1–5 lines');
    const x = col ? 570 : 58;
    text(parts[0], x, 747, 450, 39, { family: face, color: col ? accent : ink });
    parts.slice(1).forEach((v, j) => text(v, x, 813 + j * 48, 452, 34, { min: 28, bold: false }));
  }
}

export async function sheet(s, d, i, art, root) {
  const tone = d.tone ?? (i % 2 ? 'blue' : 'gold');
  if (!['blue', 'gold'].includes(tone)) throw Error('Expected blue or gold');
  const p = surface(tone, 1080, 3200);
  const { text, line, muted, accent, paragraph, box, ink, tile } = p;
  const serif = { family: 'Serif' },
    mark = { ...serif, mark: true };
  const custom = d.art && !['ad', 'reader'].includes(d.art);
  const portrait =
    art ??
    (custom
      ? await bitmap(localAsset(root, d.art))
      : await asset(d.art === 'reader' ? 'folio-reader' : 'ad-scan'));
  p.picture(portrait, 540, 28, 540, 646);
  text(s.author, 59, 65, 458, 50, serif);
  text(s.series, 60, 138, 456, 35, serif);
  text(
    num(i) +
      '/' +
      num(s.sheets?.length ?? s.pages.length) +
      (s.issue === '—' ? '' : '    ·    VOL. ' + s.issue),
    63,
    196,
    445,
    34,
    mark,
  );
  const native = !!s.sheets;
  const titles = native ? d.title : s.title;
  if (titles.length !== 2) throw Error('Expected two title lines');
  titles.forEach((title, j) => text(title, 53, 317 + 121 * j, 477, 112, { ...serif, min: 35 }));
  text(native ? d.hook : d.tag, 64, 552, 449, 40, mark);
  text(native ? d.context : d.toc, 62, 631, 452, 34, serif);
  if (!native) {
    text(d.title, 60, 786, 959, 71, serif);
    paragraph(d.lead, 61, 861, 957, 161, 46, 33, 'Serif');
    await diagram(p, d.diagram, 1220, root);
    paragraph(d.caption, 61, 1417, 958, 170, 40, 31, 'Serif');
    [d.left, d.right].forEach((col, j) => {
      const y = 1640 + j * 550;
      if (col.length < 2 || col.length > 6) throw Error('Invalid column');
      line(60, y - 32, 1020, y - 32);
      text(String(j + 1), 60, y + 55, 98, 116, { ...serif, color: accent });
      text(col[0], 184, y + 55, 822, 53, mark);
      col.slice(1).forEach((v, k) => text(v, 184, y + 151 + 68 * k, 826, 47, { ...serif, bold: false }));
    });
    text(d.takeaway, 65, 2780, 944, 50, mark);
    [s.credit, d.source, d.test ? 'TEST  ' + d.test : null]
      .filter(Boolean)
      .forEach((v, j) => text(v, 60, 2945 + 68 * j, 963, 30, { min: 19, color: muted, bold: false }));
  } else {
    paragraph(d.lead, 62, 722, 960, 237, 44, 37, 'Serif');
    if (d.facts.length !== 3 || d.points.length < 4 || d.points.length > 6)
      throw Error('Expected three facts and 4–6 points');
    box(28, 985, 1024, 185, tile, null, 43);
    d.facts.forEach(([a, b], j) => {
      const x = 73 + 339 * j;
      if (j) line(x - 44, 1016, x - 44, 1136, accent);
      text(a, x, 1035, 266, 33, serif);
      if (j === 2 && d.meter != null) {
        if (!Number.isInteger(d.meter) || d.meter < 0 || d.meter > 5) throw Error('Invalid meter');
        text(b, x, 1107, 106, 32, serif);
        for (let k = 0; k < 5; k++) box(x + 116 + k * 31, 1096, 23, 23, k < d.meter ? ink : tile, ink, 12);
      } else text(b, x, 1106, 262, 40, mark);
    });
    const h = 1860 / d.points.length;
    d.points.forEach((point, j) => {
      const y = 1208 + j * h;
      if (j) line(62, y - 12, 1018, y - 12);
      text(String(j + 1), 61, y + 63, 104, 121, { ...serif, color: accent });
      text(point.title, 181, y + 39, 835, 53, { ...serif, min: 37 });
      paragraph(point.body, 184, y + 84, 830, h - 160, 39, 34, 'Serif');
      text(point.mark, 187, y + h - 55, 820, 39, { ...mark, min: 30 });
    });
    text(d.source, 64, 3132, 952, 29, { color: muted, min: 21 });
  }
  return p.canvas;
}

export async function article(s, slot, index, total, art) {
  const cover = slot.key === 'cover',
    d = slot.data;
  const folio = s.theme === 'folio',
    strip = s.theme === 'panorama';
  const p = surface(
    folio ? (index === 0 || index % 2 ? 'blue' : 'gold') : s.theme,
    1080,
    cover ? 432 : 570,
    2,
  );
  const { c, ink, dark, accent, face, line, text, box, picture } = p;
  const ribbon = s.theme === 'ribbon';
  if (cover) {
    if (ribbon) return ribbonCover(p, s, d, art, true);
    if (!Array.isArray(d.title) || d.title.length !== 2) throw Error('Expected two cover title lines');
    heading(p, s, 44, s.series === s.author ? 'ARTICLE' : 'X ARTICLE');
    const split = art || dark || folio || d.labels;
    d.title.forEach((v, j) =>
      text(v, 56, 158 + j * 94, split ? 595 : 955, 79, {
        family: face,
        color: j && !folio ? accent : ink,
        min: 35,
      }),
    );
    if (art) picture(art, 680, 96, 340, 229);
    else if (strip) {
      c.save();
      c.translate(665, 108);
      c.scale(0.33, 0.33);
      route(p, [0, 1], 0, 1080, 604);
      c.restore();
    } else if (dark || folio) picture(await asset(dark ? 'ad-scan' : 'folio-reader'), 668, 94, 350, 235);
    else if (d.labels) {
      if (d.labels.length !== 3) throw Error('Expected three cover labels');
      line(690, 145, 690, 277, ink);
      line(653, 211, 690, 211, ink);
      d.labels.forEach((v, j) => {
        const y = 145 + j * 66;
        p.arrow(690, y, 753, y);
        box(767, y - 26, 239, 52, j === 1 ? p.hot : p.tile, j === 1 ? accent : ink);
        text(v.replace(/^\*/, ''), 886, y, 212, 30, { align: 'center', color: j === 1 ? accent : ink });
      });
    }
    line(60, 330, 1020, 330);
    text(d.subtitle, 65, 376, 947, 34, { family: face, mark: folio });
  } else {
    if (ribbon) await ribbonHeading(p, d.title, index, art, true);
    else {
      text(num(index), 57, 66, 111, 52, { color: accent, family: face });
      text(d.title, 164, 66, art ? 698 : 852, 49, { family: face, min: 31 });
      if (art) picture(art, 871, 5, 150, 111);
      line(60, 121, 1020, 121);
    }
    await diagram(p, d.diagram, strip ? 273 : ribbon ? 312 : 294);
    if (strip) {
      c.save();
      c.translate(0, 437);
      route(p, [(index - 1) / total, index / total], 0, 1080, 45);
      c.restore();
    } else line(60, 467, 1020, 467);
    text(d.caption, folio ? 65 : 540, 519, 944, 32, {
      align: folio ? 'left' : 'center',
      mark: folio,
      family: face,
    });
  }
  return p.canvas;
}
