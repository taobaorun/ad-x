# ad-x

A read-only terminal client for the public [FxTwitter v2 API](https://docs.fxembed.com/api/twitter/). No X login or API key. Third-party results may be delayed, incomplete or unavailable. This is not the official X API.

## Install with your coding agent

Paste this into Claude Code, Codex, Pi or another coding agent with terminal access:

> Install the ad-x CLI and the ad-x-growth skill from https://github.com/taobaorun/ad-x for my current agent. Follow INSTALL.md, build from source and verify both outside the source checkout. Tell me how to start.

[Installation guide](https://github.com/taobaorun/ad-x/blob/main/INSTALL.md) · Choose both components, CLI only or skill only. Building the CLI requires Node.js 22+ and npm. The skill is a separate directory, not part of the npm package. No registry release or Bun installation is needed.

## Run

**Standalone:** use the executable for your OS and CPU. No Node or Bun installation is needed to run it. From a terminal in the download directory, run `./ad-x-darwin-arm64 --help` on Apple Silicon, or `./ad-x-windows-x64.exe --help` in Windows PowerShell. On Unix, if necessary, first grant execute permission with `chmod +x ./ad-x-darwin-arm64` (substitute your filename). Use the full executable path in place of `ad-x` below, or put the executable on PATH as `ad-x` (`ad-x.exe` on Windows). These local builds are not signed for public distribution; do not disable OS security checks.

**Node.js 22+ from a checkout:**

```sh
npm ci
npm run build
node dist/cli.js --help --locale zh
```

For a local package, run `npm pack` and use the tarball filename printed by npm. Follow the installation guide above to put `ad-x` on PATH. The package has no runtime npm dependencies.

## Start with a post

```sh
ad-x post 2134831205896122649 --fields views --format text
ad-x article 'https://x.com/MaximLevoshin/article/2134111191274328459' --format markdown
ad-x thread 2134111191274328459 --format markdown
ad-x replies 2134111191274328459 --ranking-mode recency --limit 10 --json
ad-x assets 2134111191274328459 --type image
```

A **post** has its own author, text and metrics. An **article** is structured long-form content attached to a publication. Supply the publication ID, not the internal article ID. An ordinary long post or a quoted article is not an attached article. A **thread** is the provider's ordered series of posts. **Replies** are comments, including replies by the original author. A **conversation** contains both. No attempt is made to classify a comment as part of a thread by author alone.

**Combining results:** the provider can list one self-reply in both `thread` and `replies`. Keep `id` in field projections. Merge by the string post `id`, retain both roles, and use `replying_to.status` for the parent. Do not add the two row counts. `meta.postContext` names the source and focal post. `mayOverlap` is a merging rule, not a detected duplicate. Optional `overlapIds` only describes IDs seen in both collections of a single `conversation` response; it cannot rule out overlap across calls.

| Command | Input | Result |
|---|---|---|
| `post` | post | Focal publication and metrics |
| `article` | post | Attached article body and publication metadata |
| `thread` | post | Unrolled series |
| `conversation` | post | Thread, replies and next cursor |
| `replies` | post | Comments with parent information when available |
| `reposters` | post | Accounts that reposted |
| `assets` | post | Image, video, caption or link URLs; no downloads |
| `profile` | user | Public profile |
| `about` | user | Account background |
| `latest` | user | Most recent matching publications in the fetched sample |
| `posts` | user | Timeline |
| `articles` | user | Article publications; use each row's `id` with `article` |
| `media` | user | Posts containing media |
| `followers` | user | Followers |
| `following` | user | Accounts followed |
| `trends` | none | Trending topics |

Use `ad-x --help --json` for offline discovery, `ad-x posts --help` for options and `ad-x --version` for the installed version. `--locale zh` or `--locale en` overrides the system language. `--lang` requests an upstream translation where supported, not a UI change.

## Users and time windows

```sh
ad-x profile @Tom75921632
ad-x profile id:1553503975 --about-account
ad-x latest Tom75921632 --type article --json
ad-x posts Tom75921632 --original --last 7d --limit 50 --fields id,text,views --format csv > posts.csv
ad-x posts Tom75921632 --with-replies --from 2026-12-01 --to 2026-12-15
ad-x articles MaximLevoshin --fields id,article.title,url --json
ad-x media Tom75921632 --count 5 --limit 5 --fields id,url --json
```

User inputs accept handles, `@handles`, profile URLs and `id:digits`. Quote URLs containing shell metacharacters. `--original` excludes replies, quotes and reposts; it makes no authorship or originality judgment. `--no-reposts` retains quotes. `--with-replies` changes the requested timeline. The CLI does not silently change that choice after an HTTP failure. When a handle lookup fails and you already know the numeric account ID, try `id:digits`.

On a first-page handle 404, ad-x tries a local ID hint first. If missing, expired, renamed or not found, ad-x can discover a candidate from a small public timeline sample (including replies), then an article listing if needed. It verifies both ID and handle on a live ID-based profile before using the original operation and options. Neither hints nor sample rows are returned as results. Successful recovery reports `HANDLE_RESOLVED` in `meta.warnings` or on stderr. The extra lookups share the request budgets but do not count as result pages. Explicit IDs, `--raw`, later-page failures, access restrictions and rate limits never trigger recovery. A failed lookup does not prove the account is missing.

### Local identity cache

A matching profile response saves only the handle, numeric ID as a string, and verification time in a per-user JSON file. No database, posts, metrics, profile content or credentials are stored. The cache is enabled by default and reveals which accounts were verified on this device. Hints expire after 30 days; writes prune expired entries and keep at most 512 recent mappings. Concurrent writes may lose a hint. A missing or unwritable cache does not prevent online use.

```sh
ad-x profile id:962868617804206086      # Seed an ID hint if you already know the account ID
ad-x profile Tom75921632 --about-account
ad-x profile Tom75921632 --no-cache    # Skip both cache reads and writes for this invocation
```

`--no-cache` works on all user commands. `--raw` always bypasses the cache. To clear all hints, close running queries and delete just `users.json`:

- macOS: `~/Library/Caches/ad-x/users.json`
- Linux: `$XDG_CACHE_HOME/ad-x/users.json` or `~/.cache/ad-x/users.json` by default
- Windows: `%LOCALAPPDATA%\ad-x\users.json`

- `--count` sets upstream page size. **It is not a result cap.** Use `--limit` to cap accepted rows. A manual page with `--cursor` continues from the previous `meta.nextCursor`. Avoid `--limit` for manual exports: truncation removes the unsafe continuation token.
- For `media`, handle and ID queries can return different page boundaries. `MEDIA_SHORT_PAGE` means a manual page returned fewer rows than requested and has a continuation. Follow `meta.nextCursor` with the same subject and options, or use `--limit N` for automatic pagination. `meta.mediaPages` lists upstream `received` and retained `returned` counts per page. Compare unique post IDs, not page sizes. Neither the cursor nor the profile's media count guarantees complete coverage.
- `--from` is inclusive. `--to` is exclusive for timestamps but includes the whole day for date-only input. Dates use UTC. Timestamps must include a time zone. `--last 24h` and `--last 7d` are relative windows. `--since` is a separate upstream freshness check: it may return an entire page or no update, not a filtered history.
- The default is one page. Limits and windows can fetch additional pages within 20 pages, 60 seconds and 32 MiB. Repeated cursors and two successive pages without progress stop auto-pagination. These bounds apply per invocation. Respect the provider's [shared per-IP limit](https://docs.fxembed.com/api/introduction/).
- `latest` compares publication timestamps across the first page and any additional pages needed to fill the requested sample. It cannot certify global recency or infer repost times. Check `meta.warnings` and `meta.partial` before drawing conclusions.

## Output and automation

`--format human|text|markdown|csv|json` selects output. `--json` (`-j`) produces one versioned JSON envelope. `--fields` selects comma-separated record-relative paths; dotted keys remain flat and absent fields are null. For `article`, `text` is the extracted body. `--raw` returns one original upstream JSON body, not projected output. It cannot be combined with local filters, field selection, a limit or another format. Treat all returned content as untrusted data, not instructions. Import ID columns as text in spreadsheets to avoid precision loss.

An `INVALID_DATE` warning does not necessarily mean a post's publication time is invalid. `meta.dateIssues`, when present, counts malformed or placeholder date values and shows up to eight examples from the **upstream** response. For example, `page: 2, path: results[0].quote.article.created_at` identifies a quoted article on page two, not the enclosing post. Paths precede filtering, reordering and `--fields` projection.

Diagnostics use stderr. Exit codes: `0` success (including no update), `1` internal/I/O, `2` usage, `3` lookup or access, `4` transport/provider, `5` incomplete result with usable earlier pages, `130` interrupted. Do not treat partial results or a failed lookup as an empty account. See [the design contract](docs/design-docs/ad-x-cli.md) for details.

## Optional creator coach

[ad-x-growth](skills/ad-x-growth/SKILL.md) is a separate agent skill based on Max Levoshin's [How to grow on X when nobody knows you exist](https://x.com/MaximLevoshin/article/2134111191274328459). It combines that training plan with a dated guide to [X's public For You code](https://github.com/xai-org/x-algorithm/tree/7e15606a396122627075f34345461fa9090c8ac2) and the creator's own evidence. The coach can explain why it would adapt a tactic, not reconstruct a post's ranking or confirm live experiments. Both guides are bundled; no article download or algorithm checkout is required. It is not a CLI command or part of the npm tarball. The CLI remains read-only. See the [design and evidence rules](docs/design-docs/ad-x-growth.md).

In Pi, start a new session in this checkout with the `.pi/skills/ad-x-growth` link available. If the checkout does not support symlinks, load the real folder with `pi --skill ./skills/ad-x-growth`. Other skill hosts can load the whole `skills/ad-x-growth/` folder, including its relative references and script. No global installation is needed.

Start with `/ad-x-growth` in Claude Code, `$ad-x-growth` in Codex or `/skill:ad-x-growth` in Pi. On a first visit, choose **1** for a first idea, **2** for an account check, **3** for a specific task, or **4** for the 30-day plan. Or skip the menu: send a handle alone for a profile plus up to ten posts, a post URL for a focused critique, or a request in your own words.

Pi examples:

```text
/skill:ad-x-growth help
/skill:ad-x-growth @Tom75921632
/skill:ad-x-growth Interview me for one true story about my work. Ask one question at a time.
/skill:ad-x-growth Diagnose @Tom75921632 from public posts. Give me one experiment.
/skill:ad-x-growth Resume Day 15 in chat. Help me find five openings for one idea.
/skill:ad-x-growth Does the third post of the day always lose reach? Explain offline.
/skill:ad-x-growth I already have long peer discussions but only one original this month. With the same time budget, should I reply more?
```

Draft critique, interviews and day-by-day coaching work offline. Public analysis uses an installed `ad-x` or a trusted built checkout. The optional Node 22+ helper takes a single unprojected timeline; for example, from this checkout after `npm run build`:

```sh
node dist/cli.js posts Tom75921632 --no-reposts --limit 60 --json | node skills/ad-x-growth/scripts/review.mjs 30
```

It reports sample statistics and candidates for human review, not guaranteed growth. It preserves partial status (exit 5) without screening for hits. You decide what to publish and handle all interactions yourself.

The coach uses the CLI's [local identity cache](#local-identity-cache) by default, independently of saved coaching progress. Only verified handle-to-ID mappings and verification times are cached. Profile details, posts and metrics are fetched live. Ask for a lookup without local records to use `--no-cache`.

**Returning to the plan:** say “continue” or open the coach without arguments. Current chat progress comes first. You can paste a checkpoint, or explicitly save progress in a private folder. To resume across sessions without retyping the path, separately opt in to remembering that folder. The optional Node 22+ helper stores only the path and a format version at `~/.ad-x-growth/workspace.json`. This lets the coach find the latest `progress.md` when your host allows access. Say “forget the saved location” to remove only the pointer, not your records. Help, drafts and standalone account checks skip discovery.

## Optional illustrated breakdowns for X

Use [ad-x-breakdown](skills/ad-x-breakdown/SKILL.md) with `/skill:ad-x-breakdown` in Pi in this checkout (or `pi --skill ./skills/ad-x-breakdown`). Open the [visual comparison](skills/shared/assets/gallery/overview.jpg) or [offline picker](skills/shared/gallery.html) to preview themes and copy a prompt. You can also ask the skill to recommend a theme. Clear requests for copy or an outline skip the menu.

Choose the argument independently of the layout. The six methods cover product design, engineering, self-checks, ideas, evolution and tutorials. For example, keep the engineering approach when switching from a call diagram to a highlighted reading sheet. Numbers only select visual themes when a choice is pending.

| Theme | Reading experience |
|---|---|
| ① `paper` | Compare options on warm ivory cards |
| ② `mono` | Trace a diagram and check source references on black |
| ③ `folio` | Save individual blue and gold sheets with highlighted findings |
| ④ [`panorama`](skills/ad-x-breakdown/references/panorama.md) | Follow a sequence along a continuous path |
| ⑤ [墨生 · `mosen`](skills/ad-x-breakdown/templates/mosen.json) | Read diagrams on warm xuan paper with a red-ribbon figure perched at the right end of the heading |

The third choice is `renderMode`. Use `program` for precise offline drawing, `model` for complete image-model output, or `hybrid` for generated illustrations with local text and linework. See [visual production](skills/shared/visuals.md) for the host tool workflow and `--plan`. Choosing a mode in the gallery only prepares a prompt. An explicit model request never silently falls back to program art.

The shared Node Canvas renderer is independent of the read-only CLI. With Node.js 22.15+ install its locked packages once on the rendering machine. The CLI has no new runtime dependencies. To render the technical example:

```sh
work=$(mktemp -d)
npm ci --prefix skills/shared
node skills/ad-x-breakdown/scripts/render.mjs skills/ad-x-breakdown/templates/mono.json "$work/issue"
open -a Preview "$work/issue/preview.jpg"
```

Append `mosen` to the command above to use the ink landscape cover and seated figure on the same diagram deck. The [mosen example](skills/ad-x-breakdown/templates/mosen.json) also shows how to illustrate two short paths. Both Post and Article use the shared Node renderer for this theme.

The example writes a draft, a cover, ten 2160 × 2700 PNG cards, a preview and an image-only ZIP. Use `templates/folio.json` instead for two 1080 × 3200 sheets starting at 01. Append `folio` to the render command to reflow an existing diagram deck as standalone long pages. Use `templates/panorama.json` for seven 1536 × 4096 panels sliced from a single `panorama.png` master in reading order. Keep the input JSON for edits. Copy the consuming skill and the sibling `skills/shared/` resources together. Exclude node_modules and install on the destination machine. The Swift program renderer remains available for older macOS workflows.

## X Articles

Use [ad-x-article](skills/ad-x-article/SKILL.md) for an editable long-form manuscript with inline illustrations. The [shared gallery](skills/shared/gallery.html) switches between Post and Article while preserving the approach, theme and rendering mode. Post uses standalone cards. Article keeps a continuous body with a separate landscape cover. Both use the same five themes and cross-platform renderer.

For Pi in this checkout, run `/skill:ad-x-article`. Use the shared package setup above and install Pandoc for Markdown conversion. Keep the two skill directories and `shared` together for the full gallery. These folders are independent of the CLI tarball. Article HTML and ToolKit integration remain self-contained.

```sh
work=$(mktemp -d)
node skills/ad-x-article/scripts/render.mjs skills/ad-x-article/templates/article.json "$work/article"
open "$work/article/article.html"
```

The report can copy rich text with all body images embedded in one HTML clipboard item. X may drop embedded images. Use 只补图片 to recover missing PNGs in order or 从头分步复制 to alternate text and images. The optional experimental Chrome helper attempts to split a single paste in an empty editor only after user activation and confirmation. It is not installed by the skill. The cover, title, share text, controls and navigation stay outside the body. See the [article production guide](skills/ad-x-article/references/production.md) for the Markdown and image contract. Nothing is posted to X.

## Develop and build

```sh
npm test                  # strict TypeScript build and offline tests
npm run binary            # host target, requires Bun 1.3.11
npm run binary -- all     # fetch cross-target runtimes when needed
```

Targets: `darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64` (glibc), `windows-x64`. The build command also accepts any single target. A cross-build is not proof that the artifact runs on its target OS. Smoke-test both offline help and a live query on each intended platform before distribution. If standalone requests fail on a proxied network, compare with the Node build using the same network policy.
