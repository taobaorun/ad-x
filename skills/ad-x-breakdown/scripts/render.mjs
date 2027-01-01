import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { modeOf, postSlots, plan } from '../../shared/renderer/modes.mjs';

try {
  const [input, output, theme, ...rest] = process.argv.slice(2);
  if (!input || !output || rest.length) throw Error('node render.mjs ISSUE.json NEW_DIR|--plan [theme]');
  const spec = JSON.parse(readFileSync(input, 'utf8'));
  if (theme) spec.theme = theme;
  if (spec.theme === 'ribbon') spec.theme = 'mosen';
  const mode = modeOf(spec);
  if (output === '--plan') console.log(JSON.stringify(plan(spec, postSlots(spec)), null, 2));
  else {
    const dest = resolve(output);
    if (existsSync(dest)) throw Error('Refusing to overwrite ' + dest);
    const { drawPost } = await import('../../shared/renderer/render.mjs');
    mkdirSync(dirname(dest), { recursive: true });
    const temp = mkdtempSync(join(dirname(dest), '.ad-x-post-'));
    try {
      const count = await drawPost(spec, dirname(realpathSync(input)), temp);
      renameSync(temp, dest);
      console.log(spec.theme + ' · ' + mode + ' · ' + count + ' images · ' + dest);
    } finally {
      rmSync(temp, { force: true, recursive: true });
    }
  }
} catch (e) {
  console.error(
    e.code === 'ERR_MODULE_NOT_FOUND'
      ? 'Run npm ci --prefix skills/shared for local drawing dependencies. ' + e.message
      : e.message,
  );
  process.exitCode = 1;
}
