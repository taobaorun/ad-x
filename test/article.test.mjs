import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const root = resolve('skills/ad-x-article');
const script = join(root, 'scripts/render.mjs');
const read = file => readFileSync(file, 'utf8');
const themes = ['paper', 'mono', 'folio', 'panorama', 'mosen'];
const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;
const hasZip = spawnSync('zip', ['-v']).status === 0;
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'article test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function run(args, cwd) {
  return execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 125000 });
}

test('article routes have local examples and share the Post palette and drawing code', () => {
  const scenarios = JSON.parse(read(join(root, 'evals/evals.json')));
  assert.equal(scenarios.skill_name, 'ad-x-article');
  for (const scenario of scenarios.evals) {
    assert.ok(scenario.prompt && scenario.expected_output);
    for (const file of scenario.files) assert.ok(existsSync(join(root, file)));
  }
  for (const name of ['SKILL.md','references/production.md','references/writing.md']) {
    for (const [,link] of read(join(root, name)).replace(/`[^`]*`/g, '').matchAll(/\]\(([^)]+)\)/g)) {
      if (!link.startsWith('https:')) assert.ok(existsSync(resolve(root, name, '..', link)), link);
    }
  }
  assert.ok(!existsSync(join(root, 'scripts/render.swift')));
  for (const theme of themes) {
    for (const i of ['00','01']) assert.ok(existsSync(join(root, '../shared/assets/gallery/article', theme + '-' + i + '.jpg')));
  }
});

test('HTML is self-contained, preserves the original bytes and separates cover, title, share text and copy controls', {
  skip: !hasPandoc || !hasZip,
}, t => {
  const cwd = workspace(t);
  const png = resolve('skills/shared/assets/ad-scan.png');
  const jpg = join(root, '../shared/assets/gallery/article/paper-01.jpg');
  cpSync(png, join(cwd, '图.png'));
  cpSync(jpg, join(cwd, 'photo.jpg'));
  const spec = { author: 'BYLINE', series: 'SERIES', cover: { file:'图.png', alt:'COVER' }, post: '<script>evil()</script>' };
  const md = '# TITLE\n\nA **first** paragraph.\n\n![first image](photo.jpg)\n\n## Next\n\n1. One\n2. Two\n\n![second image](图.png)\n\n### Final\n\n[Link](https://example.com) and *more*.\n';
  writeFileSync(join(cwd, 'article.md'), md);
  writeFileSync(join(cwd, 'article.json'), JSON.stringify(spec));
  run(['article.json','new'], cwd);
  const out = join(cwd,'new');
  const html = read(join(out,'article.html'));
  const story = html.split('<article id="story">')[1].split('</article>')[0];
  assert.doesNotMatch(story, /BYLINE|COVER|TITLE|evil\(\)/);
  assert.equal((story.match(/<img /g) ?? []).length, 2);
  assert.ok(story.indexOf('first image') < story.indexOf('<h2>Next') && story.indexOf('second image') > story.indexOf('<ol>'));
  assert.match(story, /<strong>first<\/strong>/);
  assert.match(story, /<em>more<\/em>/);
  assert.match(story, /<a href="https:\/\/example.com\/"/);
  assert.doesNotMatch(html, /<script>evil|<img[^>]+src="(?!data:image\/)|@@[A-Z]+@@/);
  assert.match(html, /data-copy="rich"/);
  assert.match(html, /id="imagesOnly">只补图片/);
  assert.match(html, /id="inOrder">从头分步复制/);
  assert.equal((html.match(/<button data-image>/g) ?? []).length, 3);
  assert.deepEqual(readFileSync(join(out,'images/01.jpg')), readFileSync(jpg));
  assert.deepEqual(readFileSync(join(out,'images/02.png')), readFileSync(png));
  assert.equal(read(join(cwd,'article.md')), md);
  assert.doesNotMatch(read(join(out,'body.txt')), /TITLE|COVER|first image|photo.jpg|evil/);
  assert.match(read(join(out,'article.md')), /images\/01.jpg/);
  assert.equal(execFileSync('unzip',['-Z1',join(out,'images.zip')],{encoding:'utf8'}).trim(), '00.png\n01.jpg\n02.png');
  assert.throws(() => run(['article.json','new'], cwd), /Refusing to overwrite/);
});

test('text-only articles need no native renderer, cover, image ZIP or share post', { skip: !hasPandoc }, t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'article.md'), '# Title\n\n**Only body**');
  writeFileSync(join(cwd, 'article.json'), JSON.stringify({author:'A',series:'B'}));
  run(['article.json','out'], cwd);
  assert.deepEqual(readdirSync(join(cwd,'out')).sort(), ['article.html','article.md','body.txt']);
  const html = read(join(cwd,'out/article.html'));
  assert.match(html, /<button hidden data-copy="rich"/);
  assert.doesNotMatch(html, /<figure>/);
  assert.match(html, /<button hidden class="primary" id="imagesOnly"/);
  assert.match(html, /<div id="directions" hidden/);
});

test('invalid manuscripts and unsafe links or media leave no partial report', { skip: !hasPandoc }, t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'article.json'), JSON.stringify({author:'A',series:'B'}));
  symlinkSync(join(root,'../shared/assets/gallery/article/paper-00.jpg'),join(cwd,'external.jpg'));
  for (const [text, pattern] of [
    ['![x](../x.png)', /Unsafe local path/],
    ['![x](external.jpg)', /outside the article/],
    ['![x](https:\/\/example.com\/x.png)', /Unsafe local path/],
    ['![x](figure:unknown)', /Missing figure/],
    ['[link](javascript:alert)', /public HTTP/],
    ['# Second title', /one title/],
  ]) {
    writeFileSync(join(cwd,'article.md'), '# Title\n\nText\n\n' + text);
    const result = spawnSync(process.execPath,[script,'article.json','out'],{cwd,encoding:'utf8'});
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, pattern);
    assert.ok(!existsSync(join(cwd,'out')));
    assert.ok(!readdirSync(cwd).some(n => n.startsWith('.ad-x-')));
  }
});

test('one article renders all shared themes without changing the manuscript', {
  skip: process.env.AD_X_BREAKDOWN_RENDER !== '1' || !hasPandoc,
}, t => {
  const cwd = workspace(t);
  const covers = new Set();
  for (const theme of themes) {
    run([join(root,'templates/article.json'), theme, theme], cwd);
    const out = join(cwd,theme);
    assert.equal(read(join(out,'body.txt')), read(join(cwd,'paper/body.txt')));
    assert.ok(read(join(out,'article.html')).includes('data-theme="' + theme + '"'));
    const files = readdirSync(join(out,'images')).sort();
    assert.deepEqual(files,['00.png','01.png','02.png']);
    for (const name of files) {
      const bytes = readFileSync(join(out,'images',name));
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)], [2160, name==='00.png' ? 864 : 1140]);
      if (name==='00.png') covers.add(bytes.toString('base64'));
    }
  }
  assert.equal(covers.size, themes.length);
  run([join(root,'templates/article.json'), 'legacy', 'ribbon'], cwd);
  assert.ok(read(join(cwd,'legacy/article.html')).includes('data-theme="mosen"'));
  assert.deepEqual(readFileSync(join(cwd,'legacy/images/00.png')), readFileSync(join(cwd,'mosen/images/00.png')));
});

test('X paste batches join adjacent text, keep every image and locate the preceding text', () => {
  const src = read(join(root,'scripts/report.html'));
  const batches = runInNewContext('(' + src.slice(src.indexOf('function batches('), src.indexOf('const queue =')) + ')');
  const a = {innerText:'Introduction'}, b = {innerText:'Next  paragraph'}, c = {innerText:'Conclusion'};
  const img = {tagName:'IMG', alt:'one'}, img2 = {tagName:'IMG', alt:'two'};
  const parts = batches([a,b,img,img2,c]);
  assert.equal(parts.length,4);
  assert.deepEqual(Array.from(parts[0].text),[a,b]);
  assert.equal(parts[1].image,img);
  assert.equal(parts[1].before,'Next paragraph');
  assert.equal(parts[2].image,img2);
  assert.equal(parts[2].number,2);
  assert.equal(parts[2].before,'');
  assert.equal(parts[3].text[0],c);
  assert.equal(batches([img,c])[0].before,'');
  assert.equal(batches([a,b,c]).length,1);
});

test('optional paste helper has no persistent site grants or clipboard read permission', () => {
  const manifest = JSON.parse(read(join(root,'paste-helper/manifest.json')));
  assert.deepEqual(manifest.permissions, ['activeTab','scripting']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  for (const file of [manifest.background.service_worker,'paste.js']) {
    execFileSync(process.execPath,['--check',join(root,'paste-helper',file)]);
  }
});
