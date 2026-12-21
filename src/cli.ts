#!/usr/bin/env node
import pkg from '../package.json' with { type: 'json' };
import { clean, language, parse, type RequestSpec } from './commands.js';
import { envelope, fail, query } from './query.js';
import { notices, render } from './output.js';
import { invalidResponse } from './http.js';
import { identityCache } from './identity-cache.js';

const argv = process.argv.slice(2);
const t = language(argv);
const result = envelope(argv.find((arg) => !arg.startsWith('-')) ?? '');
let spec: RequestSpec | undefined;
let raw = '';
function runOutput() {
  if (spec?.format === 'raw') return raw;
  if (spec) return render(spec, result, t);
  return argv.some(
    (a, i) =>
      a === '--json' || a === '-j' || a === '--format=json' || (a === '--format' && argv[i + 1] === 'json'),
  )
    ? JSON.stringify(result) + '\n'
    : '';
}
process.stdout.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EPIPE') process.exit(0);
  console.error(t('IO: Cannot write output', 'IO: 无法写入输出'));
  process.exitCode = 1;
});
process.once('SIGINT', () => process.exit(130));
async function main() {
  let output: string;
  try {
    const parsed = parse(argv, t, pkg.version);
    if (typeof parsed === 'string') {
      process.stdout.write(parsed + '\n');
      return;
    }
    spec = parsed;
    result.command = spec.name;
    const cache = spec.format === 'raw' || spec.flags['no-cache'] ? undefined : identityCache;
    await query(
      spec,
      result,
      fetch,
      (body) => {
        if (spec?.format === 'raw') raw = body;
      },
      cache,
    );
  } catch (e) {
    process.exitCode = fail(result, e, t);
  }
  try {
    output = runOutput();
  } catch {
    // Do not try to render the same malformed record twice.
    result.data = null;
    result.meta.pages = 0;
    result.meta.returned = null;
    process.exitCode = fail(result, invalidResponse(), t);
    output = spec?.format === 'json' ? JSON.stringify(result) + '\n' : '';
  }
  if (output) process.stdout.write(output);
  if (spec && spec.format !== 'json' && spec.format !== 'raw') {
    const info = notices(result, t);
    if (info) console.error(info);
  }
  if (result.error) console.error(clean(`${result.error.code}: ${result.error.message}`));
}
await main();
