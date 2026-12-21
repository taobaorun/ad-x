import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isRecord } from './commands.js';

type Entry = { id: string; screen_name: string; verified_at: string };
const ttl = 30 * 86400000;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[1-9]\d{0,19}$/.test(id);
const validName = (name: unknown): name is string => typeof name === 'string' && /^\w{1,64}$/.test(name);

function location() {
  let root: string;
  if (process.platform === 'darwin') root = join(homedir(), 'Library', 'Caches');
  else if (process.platform === 'win32')
    root = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
  else root = process.env.XDG_CACHE_HOME || join(homedir(), '.cache');
  if (!isAbsolute(root)) throw new Error('Missing absolute cache root');
  return join(root, 'ad-x', 'users.json');
}

function load(file: string) {
  const users = new Map<string, Entry>();
  const dir = lstatSync(dirname(file), { throwIfNoEntry: false });
  if (!dir) return users;
  if (!dir.isDirectory()) throw new Error('Invalid cache directory');
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return users;
  if (!stat.isFile() || stat.size > 128 * 1024) throw new Error('Invalid cache file');
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    if (e instanceof SyntaxError) return users;
    throw e;
  }
  if (!isRecord(data) || data.version !== 1 || !isRecord(data.users)) return users;
  const now = Date.now();
  for (const [key, entry] of Object.entries(data.users)) {
    if (!isRecord(entry)) continue;
    const { id, screen_name, verified_at } = entry;
    if (!validId(id) || !validName(screen_name) || key !== screen_name.toLowerCase()) continue;
    if (typeof verified_at !== 'string' || verified_at.length !== 24) continue;
    const age = now - Date.parse(verified_at);
    if (age >= 0 && age < ttl) users.set(key, { id, screen_name, verified_at });
  }
  return users;
}

// The file is disposable. A concurrent writer may replace a hint, never a live result.
function update(change: (users: Map<string, Entry>) => void) {
  try {
    const file = location();
    const users = load(file);
    change(users);
    const recent = [...users].sort((a, b) => Date.parse(b[1].verified_at) - Date.parse(a[1].verified_at));
    const body = JSON.stringify({ version: 1, users: Object.fromEntries(recent.slice(0, 512)) });
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${randomUUID()}.tmp`;
    try {
      writeFileSync(tmp, body, { flag: 'wx', mode: 0o600 });
      renameSync(tmp, file);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') unlinkSync(tmp);
    }
  } catch {
    // A missing or read-only cache must not affect the CLI result.
  }
}

export const identityCache = {
  lookup(handle: string) {
    try {
      return load(location()).get(handle.toLowerCase())?.id;
    } catch {
      return undefined;
    }
  },
  remember(profile: unknown) {
    if (!isRecord(profile)) return;
    const { id, screen_name } = profile;
    if (!validId(id) || !validName(screen_name)) return;
    update((users) => {
      for (const [key, entry] of users) if (entry.id === id) users.delete(key);
      users.set(screen_name.toLowerCase(), { id, screen_name, verified_at: new Date().toISOString() });
    });
  },
  forget(handle: string, id: string) {
    const key = handle.toLowerCase();
    update((users) => {
      if (users.get(key)?.id === id) users.delete(key);
    });
  },
};
