import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const targets = ['darwin-arm64', 'darwin-x64', 'linux-x64', 'linux-arm64', 'windows-x64'];
const host = `${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`;
const chosen = process.argv[2] ?? host;
if (chosen !== 'all' && !targets.includes(chosen)) throw new Error(`Choose: ${targets.join(', ')}, all`);
const version = execFileSync('bun', ['--version'], { encoding: 'utf8' }).trim();
if (version !== '1.3.11') throw new Error(`Expected Bun 1.3.11, found ${version}`);
mkdirSync('bin', { recursive: true });
for (const target of chosen === 'all' ? targets : [chosen]) {
  const suffix = target.startsWith('windows') ? '.exe' : '';
  const baseline = target.endsWith('x64') && target !== 'darwin-x64' ? '-baseline' : '';
  execFileSync(
    'bun',
    [
      'build',
      'src/cli.ts',
      '--compile',
      '--no-compile-autoload-bunfig',
      '--no-compile-autoload-dotenv',
      `--target=bun-${target}${baseline}`,
      `--outfile=bin/ad-x-${target}${suffix}`,
    ],
    { stdio: 'inherit' },
  );
}
