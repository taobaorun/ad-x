import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, sep } from 'node:path';

const root = resolve('skills/ad-x-breakdown');
const shared = resolve('skills/shared');
const read = name => readFileSync(resolve(root, name), 'utf8');
const example = theme => JSON.parse(read(`templates/${theme}.json`));
const decks = ['paper', 'mono'];

test('ad-x-breakdown is portable and includes worked issues and editorial scenarios', () => {
  const skill = read('SKILL.md');
  assert.match(skill, /^---\nname: ad-x-breakdown\ndescription: .+Not for general tweet writing.+\n/);
  for (const [, link] of skill.matchAll(/\]\(([^)]+)\)/g)) {
    const target = resolve(root, link);
    assert.ok((target.startsWith(root + sep) || target.startsWith(shared + sep)) && existsSync(target), link);
  }
  const scenarios = JSON.parse(read('evals/evals.json'));
  assert.equal(scenarios.skill_name, 'ad-x-breakdown');
  for (const scenario of scenarios.evals) {
    assert.ok(scenario.prompt && scenario.expected_output);
    for (const file of scenario.files) assert.ok(existsSync(resolve(root, file)));
  }
  for (const theme of decks) {
    const issue = example(theme);
    assert.equal(issue.theme, theme);
    assert.ok(issue.post.trim());
    assert.equal(issue.pages.length, 10);
    assert.equal(new Set(issue.pages.map(p => p.toc)).size, 10);
    for (const page of issue.pages) {
      assert.ok(page.source && page.diagram.kind && page.takeaway);
      for (const column of [page.left, page.right]) assert.ok(column.length >= 2 && column.length <= 6);
    }
    assert.doesNotMatch(JSON.stringify(issue), /\/Users\/|\/tmp\//);
  }
  assert.doesNotMatch(JSON.stringify(example('mono')), /报数|接龙/);
});

test('the offline picker ships all theme previews separately from the editorial methods', () => {
  const picker = read('../shared/gallery.html');
  const methods = ['product', 'engineering', 'self-check', 'ideas', 'evolution', 'tutorial'];
  const themes = [...decks, 'folio', 'panorama', 'mosen'];
  assert.match(picker, /id:'mosen', name:'墨生'/);
  const options = id => [...picker.split('<select id="' + id + '"')[1].split('</select>')[0]
    .matchAll(/<option value="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(options('method'), methods);
  assert.deepEqual(options('reading'), themes);
  assert.deepEqual(options('renderMode'), ['program', 'model', 'hybrid']);
  assert.doesNotMatch(picker, /https?:|fetch\(|localStorage/);
  for (const name of ['overview', ...themes, 'mode-program', 'mode-model', 'mode-hybrid', 'paper-card', 'mono-card', 'mosen-card']) {
    const jpg = readFileSync(resolve(shared, 'assets/gallery', name + '.jpg'));
    assert.equal(jpg.readUInt16BE(0), 0xffd8, name);
    assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9, name);
  }
  for (const name of themes) {
    const issue = example(name);
    assert.ok(methods.includes(issue.method));
    assert.equal(issue.theme, name);
  }
});

test('folio example has standalone sheets, art and sourced readings in both tones', () => {
  const issue = example('folio');
  assert.equal(issue.theme, 'folio');
  assert.equal(issue.pages, undefined);
  assert.ok(issue.post && issue.sheets.length <= 10);
  assert.deepEqual(issue.sheets.map(sheet => sheet.tone), ['blue', 'gold']);
  for (const sheet of issue.sheets) {
    const file = sheet.art === 'ad' ? 'ad-scan' : `folio-${sheet.art}`;
    assert.ok(existsSync(resolve(shared, 'assets', file + '.png')));
    assert.equal(sheet.title.length, 2);
    assert.ok(sheet.lead && sheet.hook && sheet.source);
    assert.deepEqual(sheet.facts.map(pair => pair.length), [2, 2, 2]);
    assert.equal(new Set(sheet.points.map(p => p.title)).size, 6);
    for (const point of sheet.points) assert.ok(point.body && point.mark);
  }
});

test('panorama example is an ordered progression with one shared turning point', () => {
  const issue = example('panorama');
  assert.equal(issue.theme, 'panorama');
  assert.equal(issue.steps.length, 7);
  assert.equal(issue.steps[4].to, 1);
  assert.equal(issue.steps.filter(step => step.to !== undefined).length, 1);
  assert.equal(new Set(issue.steps.map(step => step.scene)).size, 7);
  for (const step of issue.steps) {
    assert.equal(step.title.length, 2);
    assert.ok(step.lead && step.action);
    assert.deepEqual(step.points.map(pair => pair.length), [2, 2, 2]);
  }
});

// Opt in to the native smoke test; the CLI suite must not require Xcode.
test('standalone Swift renderer: legacy themes, switching, image-only ZIP and safe errors', {
  skip: process.platform !== 'darwin' || process.env.AD_X_BREAKDOWN_RENDER !== '1',
}, t => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'ad-x-breakdown-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const skill = resolve(cwd, 'copied skill');
  cpSync(root, skill, { recursive: true });
  cpSync(resolve(shared, 'assets'), resolve(cwd, 'shared/assets'), {recursive: true});
  const cli = resolve(cwd, 'render');
  execFileSync('swiftc', [resolve(skill, 'scripts/render.swift'), '-o', cli], { cwd });
  for (const track of [...decks, 'folio']) {
    const json = resolve(skill, `templates/${track}.json`);
    const issue = example(track);
    for (const theme of track === 'folio' ? ['folio'] : [...decks, 'folio']) {
      const tall = theme === 'folio';
      const count = (issue.sheets ?? issue.pages).length + (tall ? 0 : 1);
      const names = Array.from({ length: count }, (_, i) => `${String(i + Number(tall)).padStart(2, '0')}.png`);
      const out = resolve(cwd, `${track}-${theme}`);
      const args = [json, out, ...(theme === track ? [] : [theme])];
      execFileSync(cli, args, { cwd });
      assert.equal(readFileSync(resolve(out, 'post.txt'), 'utf8'), example(track).post);
      assert.ok(existsSync(resolve(out, 'preview.jpg')));
      const archive = resolve(out, 'images.zip');
      execFileSync('unzip', ['-tq', archive], { cwd });
      const entries = execFileSync('unzip', ['-Z1', archive], { cwd, encoding: 'utf8' });
      assert.deepEqual(entries.trim().split('\n'), names);
      for (const name of names) {
        const png = readFileSync(resolve(out, 'images', name));
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], tall ? [1080, 3200] : [2160, 2700]);
      }
      const again = spawnSync(cli, args, { cwd, encoding: 'utf8' });
      assert.notEqual(again.status, 0);
      assert.match(again.stderr, /refusing to overwrite/);
    }
  }
  function checkSequence(input, name, levels) {
    const out = resolve(cwd, name);
    execFileSync(cli, [input, out], { cwd });
    const entries = Array.from({ length: levels.length + 1 }, (_, i) => String(i + 1).padStart(2, '0') + '.png');
    const zip = resolve(out, 'images.zip');
    execFileSync('unzip', ['-tq', zip], { cwd });
    assert.deepEqual(execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n'), entries);
    assert.deepEqual(readdirSync(resolve(out, 'images')).sort(), entries);
    assert.ok(existsSync(resolve(out, 'preview.jpg')));
    assert.equal(readFileSync(resolve(out, 'post.txt'), 'utf8'), JSON.parse(readFileSync(input)).post);
    execFileSync('swift', [resolve('test/breakdown-panorama.swift'), out, ...levels.map(String)], { cwd });
  }
  checkSequence(resolve(skill, 'templates/panorama.json'), 'journey', [0, 0, 0, 0, 1, 1]);
  const sequence = example('panorama');
  sequence.steps = sequence.steps.slice(0, 3);
  sequence.steps[0].scene = 'ribbon';
  sequence.steps[0].to = 0.5;
  sequence.steps[1].scene = 'vortex';
  sequence.steps[1].to = 1;
  sequence.steps[2].scene = 'roots';
  const sequenceInput = resolve(cwd, 'three.json');
  writeFileSync(sequenceInput, JSON.stringify(sequence));
  checkSequence(sequenceInput, 'three', [0.5, 1]);
  for (const [steps, error] of [
    [sequence.steps.slice(0, 1), /ordered steps/],
    [[{ ...sequence.steps[0], to: 2 }, sequence.steps[1]], /step.to/],
    [[sequence.steps[0], { ...sequence.steps[1], scene: 'tree' }], /incompatible level/],
  ]) {
    writeFileSync(sequenceInput, JSON.stringify({ ...sequence, steps }));
    const bad = spawnSync(cli, [sequenceInput, 'bad-strip'], { cwd, encoding: 'utf8' });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, error);
    assert.ok(!existsSync(resolve(cwd, 'bad-strip')));
  }
  const local = example('folio');
  local.sheets = [local.sheets[0]];
  const sheet = local.sheets[0];
  sheet.art = 'portrait.png';
  cpSync(resolve(shared, 'assets/folio-reader.png'), resolve(cwd, sheet.art));
  const input = resolve(cwd, 'custom.json');
  const save = () => writeFileSync(input, JSON.stringify(local));
  save();
  execFileSync(cli, [input, 'custom'], { cwd });
  assert.deepEqual(readdirSync(resolve(cwd, 'custom/images')), ['01.png']);
  // A visual-only render neither requires a method nor uses it to change layout.
  for (const method of ['engineering', undefined]) {
    local.method = method;
    save();
    const out = method ?? 'legacy';
    execFileSync(cli, [input, out], { cwd });
    assert.deepEqual(readFileSync(resolve(cwd, out, 'images/01.png')),
      readFileSync(resolve(cwd, 'custom/images/01.png')));
  }
  for (const [patch, expected] of [
    [{ art: '../portrait.png' }, /local portrait/],
    [{ meter: 6 }, /meter/],
    [{ points: [] }, /distinct points/],
    [{ lead: 'x '.repeat(700) }, /shorten paragraph/],
    [{ tone: 'green' }, /blue or gold/],
  ]) {
    const before = { ...sheet };
    Object.assign(sheet, patch);
    save();
    const result = spawnSync(cli, [input, 'bad-sheet'], { cwd, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, expected);
    assert.ok(!existsSync(resolve(cwd, 'bad-sheet')));
    Object.assign(sheet, before);
  }
  delete sheet.meter;
  sheet.points.length = 4;
  save();
  execFileSync(cli, [input, 'short'], { cwd });
  const wrong = spawnSync(cli, [input, 'wrong', 'mono'], { cwd, encoding: 'utf8' });
  assert.notEqual(wrong.status, 0);
  assert.match(wrong.stderr, /sheets require folio/);
  assert.ok(!existsSync(resolve(cwd, 'wrong')));
  const invalid = example('mono');
  invalid.pages[0].title = 'too long '.repeat(40);
  writeFileSync(resolve(cwd, 'invalid.json'), JSON.stringify(invalid));
  const failure = spawnSync(cli, ['invalid.json', 'incomplete'], { cwd, encoding: 'utf8' });
  assert.notEqual(failure.status, 0);
  assert.match(failure.stderr, /page 01: shorten/);
  assert.ok(!existsSync(resolve(cwd, 'incomplete')));
  assert.ok(!readdirSync(cwd).some(file => file.startsWith('.ad-x-')));
});
