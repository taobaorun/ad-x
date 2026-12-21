// Local opt-in discovery only. Never read, edit or remove a creator's records.
import { lstatSync, mkdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';

const store = join(homedir(), '.ad-x-growth');
const pointer = join(store, 'workspace.json');
const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const validPath = (path) =>
  typeof path === 'string' && isAbsolute(path) && resolve(path) === path && !/[\x00-\x1f]/.test(path);
const privateEntry = (entry) =>
  process.platform === 'win32' || (entry.uid === process.getuid() && (entry.mode & 0o077) === 0);

function run(action, ...args) {
  const needsTarget = action === 'remember' || action === 'check';
  if ((!needsTarget && action !== 'lookup' && action !== 'forget') || args.length !== Number(needsTarget)) {
    throw new Error('Use lookup, check <folder>, remember <folder>, or forget.');
  }
  const dir = stat(store);
  if (dir && (!dir.isDirectory() || !privateEntry(dir))) throw new Error('Unsafe pointer directory.');
  const file = dir && stat(pointer);
  if (file && (!file.isFile() || file.nlink !== 1 || !privateEntry(file)))
    throw new Error('Unsafe pointer file.');

  if (action === 'forget') {
    if (file) unlinkSync(pointer);
    return { forgotten: Boolean(file) };
  }
  if (action === 'lookup') {
    if (!file) return { directory: null };
    // Do not probe a stored target before the host has checked access to it.
    if (file.size > 16384) throw new Error('Invalid pointer.');
    const saved = JSON.parse(readFileSync(pointer, 'utf8'));
    if (saved?.version !== 1 || !validPath(saved.directory)) throw new Error('Invalid pointer.');
    return { directory: saved.directory };
  }

  if (action === 'remember' && file)
    throw new Error('A location is already saved. Confirm forgetting it before switching.');
  const [directory] = args;
  if (!validPath(directory) || !stat(directory)?.isDirectory() || realpathSync(directory) !== directory) {
    throw new Error('Expected an existing absolute workspace path without links.');
  }
  const checkpoint = stat(join(directory, 'progress.md'));
  if (!checkpoint?.isFile() || checkpoint.nlink !== 1) throw new Error('Expected a regular progress.md.');
  if (action === 'check') return { available: true };
  const payload = JSON.stringify({ version: 1, directory });
  if (Buffer.byteLength(payload) > 16384) throw new Error('Workspace path too long.');
  if (!dir) mkdirSync(store, { mode: 0o700 });
  writeFileSync(pointer, payload, { flag: 'wx', mode: 0o600 });
  return { remembered: true };
}

try {
  console.log(JSON.stringify(run(...process.argv.slice(2))));
} catch (error) {
  // Filesystem and parser messages can contain private paths or file contents.
  console.error(
    error.code || error instanceof SyntaxError ? 'Workspace pointer unavailable.' : error.message,
  );
  process.exitCode = 2;
}
