# Install ad-x with a coding agent

Use this guide when the user asks to install, upgrade or remove ad-x. A request to analyze a post is **not** an installation request. No X credentials, paid key, Bun, Python or globally installed TypeScript are needed for the source build.

## 1. Choose the scope and check the environment

| Request | Install | Verify |
|---|---|---|
| Full (recommended for “install ad-x”) | CLI and `ad-x-growth` in the current host | Both components and their integration |
| CLI only | Local npm tarball built from source | Installed command outside the checkout |
| Skill only | Entire `skills/ad-x-growth/` directory | Host discovery and offline help; check for an existing CLI before promising live lookups |

- Identify the current host and intended scope (current user or a specific project). If ambiguous, ask which one. State the destinations before writing. Respect sandbox permissions. Don't install into every detected host, edit shell startup files, use `sudo`, install runtimes or replace unrelated files without separate approval.
- Check for an existing `ad-x` with `command -v ad-x` on Unix or `Get-Command ad-x -All` in PowerShell. Check the host's skill list and destination, including symlinks. Reuse a trusted working installation when it meets the request. If there's a conflict, show the paths and ask before replacing anything. A copy discoverable only inside this checkout is not a user-wide install.
- Check `node --version` (22 or newer) and `npm --version` for the CLI build. Skill-only interviews, planning and draft critique need neither; optional review and workspace helpers need Node 22+. Check `git --version` only if cloning. If a requirement is missing, explain what's needed and offer the available subset instead of silently changing scope.

## 2. Get a trusted copy

Use the requested revision of [taobaorun/ad-x](https://github.com/taobaorun/ad-x). Reuse a trusted clean checkout, or clone into a **new** directory under an approved location. A trusted source archive is also fine. Do not reset an existing worktree. Record `git rev-parse HEAD` when available.

```sh
git clone https://github.com/taobaorun/ad-x.git ad-x-source
cd ad-x-source
```

Run the following setup steps from the source root. Check `package.json`, `package-lock.json`, build scripts and the skill before running code. Use a fresh checkout for a clean build: `npm ci` replaces `node_modules` and old `dist/` files could enter a package. Stop at any failed command. **Skill only:** skip to step 4.

## 3. Build and install the CLI

```sh
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm run build
node dist/cli.js --version
node dist/cli.js --help --json
npm prefix -g
```

The build compiles TypeScript into `dist/`. The two CLI checks are offline. For checkout-only development, stop here and use `node dist/cli.js` from the source root. For installation, use the npm prefix if it is user-writable and intended for this user. Otherwise choose a user-owned prefix (examples below). Check for conflicts in that prefix too. `-g` here installs only under the selected prefix.

Pack **after** the explicit build. `--ignore-scripts` skips the duplicate `prepack` build. Use the filename printed by this run, not a hard-coded version, an old tarball or the registry name. Don't use `npx ad-x` to fetch an unknown package.

**macOS / Linux (POSIX shell):**

```sh
prefix="$(npm prefix -g)"  # or: prefix="$HOME/.local"
archive="$(npm pack --ignore-scripts --silent)" &&
  test -f "./$archive" &&
  npm install -g --prefix "$prefix" --ignore-scripts --no-audit --no-fund "./$archive"
"$prefix/bin/ad-x" --version
```

**Windows (PowerShell):**

```powershell
$prefix = npm.cmd prefix -g  # or: $prefix = Join-Path $env:LOCALAPPDATA 'ad-x-cli'
$archive = npm.cmd pack --ignore-scripts --silent
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath ".\$archive" -PathType Leaf)) { throw 'Pack failed' }
npm.cmd install -g --prefix "$prefix" --ignore-scripts --no-audit --no-fund ".\$archive"
if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
& (Join-Path $prefix 'ad-x.cmd') --version
```

If the agent cannot find the command, check its own `PATH`, not just your terminal. For the current shell only, use `export PATH="$prefix/bin:$PATH"` on Unix or `$env:Path = "$prefix;$env:Path"` on Windows. Use `npm.cmd` and `ad-x.cmd` if PowerShell restricts script shims. Never disable execution policy. A temporary PATH change does not fix a parent application. Tell the user the exact bin directory to add and restart the host if needed. **CLI only:** skip step 4.

## 4. Install the skill for one host

The npm tarball does **not** contain the skill. Copy the whole `skills/ad-x-growth/` directory, not just `SKILL.md` or the checkout's `.pi/skills/ad-x-growth` link. Select one destination below. Project paths are relative to the **consumer project**, not the staging checkout. Respect host-specific directory overrides.

| Host | User destination | Project destination | Check in the host (not the shell) |
|---|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/ad-x-growth` | `.claude/skills/ad-x-growth` | `/ad-x-growth help` |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/ad-x-growth` | `.agents/skills/ad-x-growth` | Find it in `/skills`, then ask `$ad-x-growth help` |
| [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) | `~/.pi/agent/skills/ad-x-growth` | `.pi/skills/ad-x-growth` | `/reload`, then `/skill:ad-x-growth help` |

Pi may already discover `.agents/skills/`; avoid duplicate copies. In the ad-x checkout, Pi can use the existing link or `pi --skill ./skills/ad-x-growth` if symlinks are unavailable. For other hosts, confirm their documented directory and invocation, or ask the user. Never guess based only on installed executables.

Example for a **new Pi user install**; substitute the chosen destination. Check the parent is trusted. If the destination exists, including a broken link, stop and use the upgrade procedure instead.

```sh
dest="$HOME/.pi/agent/skills/ad-x-growth"
mkdir -p "$(dirname "$dest")" && mkdir "$dest" && cp -R skills/ad-x-growth/. "$dest/"
```

```powershell
$dest = Join-Path $HOME '.pi\agent\skills\ad-x-growth'
New-Item -ItemType Directory -Path $dest -ErrorAction Stop | Out-Null
Copy-Item -Path 'skills\ad-x-growth\*' -Destination $dest -Recurse -ErrorAction Stop
```

## 5. Verify what the user can actually run

1. **CLI:** from outside the source tree, in the agent's environment, check the resolved path again. Run `ad-x --version` and `ad-x --help --json`. Match the version to the selected `package.json`; parse stdout as JSON and check `version: 1` and `commands` containing `profile`, `posts` and `replies`. A working `node dist/cli.js` alone does not prove installation.
2. **Skill:** compare the installed tree with the source, including `references/`, `scripts/`, `templates/` and `evals/`. Start a fresh session in the intended scope, check discovery and try the host's help prompt above. Help should show examples without querying X or opening personal records. If you cannot inspect the running host, report “files installed; host discovery pending” and give the exact reload/test step.
3. **Full install:** verify both the CLI and the installed helper work in the same environment. This offline fixture uses no personal data. Use the same single-line command in a POSIX shell or PowerShell with `$dest` set. Expect exit 0, `reviewed: 0` and no candidates.

```sh
echo '{"version":1,"command":"posts","data":{"items":[]},"meta":{"partial":false,"warnings":[]},"error":null}' | node "$dest/scripts/review.mjs" 30
```

A live check is optional: only for a requested public lookup, use `ad-x profile HANDLE --no-cache --json` with the chosen handle. A provider error or rate limit is different from a broken local installation; report it separately. Do not create coaching records as a test.

Report the revision, installed components, paths, checks actually run, outstanding PATH or reload steps and **one host-specific first prompt**. Do not claim success for skipped components.

## Upgrade, roll back or remove

- **Upgrade:** record the old prefix, host destination and revision. Preserve the previous trusted tarball or source and any customized skill files. Build in a fresh checkout. Install the new local tarball into the same prefix, even if the version string hasn't changed. For an approved skill replacement, move the old folder outside all discovery roots first, then copy the new folder; don't overlay stale files. Repeat step 5. On failure restore the prior tarball and skill from the backup.
- **Uninstall:** confirm scope and ownership first. For the npm install, use `npm uninstall -g --prefix "$prefix" ad-x` with the **recorded** prefix. Remove only the confirmed installed skill folder or its link, never a link target or a shared parent. Reload the host and check command resolution and skill discovery again. A checkout-only build has no global npm package to remove.
- Keep the user's identity hints, `~/.ad-x-growth/workspace.json` and personal coaching records intact unless separately asked to remove them. Do not remove an existing checkout or user-edited PATH settings as a side effect.
