# Technical Design: ad-x CLI

Design identity: `ad-x-cli/6` · CLI baseline with local identity hints and scoped data quality diagnostics  
Product Contract: in-session ad-x v1.0, option B (atomic data toolkit), R-01–R-10  
Authority: user narrowed R-01 to supported FxTwitter operations without placeholders, approved the `article` projection under R-03/R-04/R-06, and confirmed CLI-only scope, TypeScript preference, Chinese and English terminal support, and English project documentation. The user authorized implementation of the consolidated 16-command scope, including X thread versus reply semantics and the common filters and output options. No speculative command names are reserved.

## Decisions and constraints

There is no existing application, build, or CLI compatibility layer. One strict TypeScript program serves human and machine callers. Its public boundary is the command line, not a library, server, or Skill. Use Node-compatible `util.parseArgs`, URL, fetch and stream APIs; compile to JS for npm (Node 22+) and use Bun's standalone compiler for native downloads. No installed runtime, account, or configuration is required for a standalone download. No autonomous installs, telemetry, publication, or changes to the linked harness. The sole local write is an optional, disposable JSON identity cache; no database or content storage.

Use a static operation table to drive help, input validation and GET construction, with response handling by result family. Do not fetch the spec on startup. Check the table independently against the [FxTwitter API v2.0.0 specification](https://api.fxtwitter.com/2/openapi.json) using an offline test snapshot of operations and parameters. A direct HTTP wrapper cannot enforce output limits or protect callers from inconsistent responses. A generated SDK and a plugin mechanism add no useful capability for these 12 reads.

## Commands and inputs (R-01, R-02, R-09)

`ad-x <command> [subject] [options]`. No arguments prints help. `--version`, `--help` and command help work offline, with examples and availability notes. Never prompt, including on redirected input. Unknown options, unexpected arguments, duplicate scalar values and incompatible flags are usage errors.

Paths are relative to `https://api.fxtwitter.com/2`. Fields below are upstream names. Use kebab-case flags (`--with-replies`, `--ranking-mode`, `--groupthreads`); `--about-account` and `--aboutAccount` select the corresponding equivalent upstream spelling, not both. Presence flags send `1`; omitted parameters stay omitted.

| Command | Path | Query parameters |
|---|---|---|
| post | `/status/{id}` | about_account or aboutAccount, lang, captions |
| reposters | `/status/{id}/reposts` | count, cursor |
| thread | `/thread/{id}` | about_account or aboutAccount, lang, captions |
| conversation | `/conversation/{id}` | ranking_mode, cursor, about_account or aboutAccount, lang, captions |
| profile | `/profile/{handle}` | about_account or aboutAccount |
| about | `/profile/{handle}/about` | — |
| posts | `/profile/{handle}/statuses` | count, cursor, since, with_replies, groupthreads, lang |
| articles | `/profile/{handle}/articles` | count, cursor, lang |
| media | `/profile/{handle}/media` | count, cursor, lang |
| followers | `/profile/{handle}/followers` | count, cursor |
| following | `/profile/{handle}/following` | count, cursor |
| trends | `/trends` | type, count |

The public surface is the 12 commands above plus the four deterministic projections: `article`, `replies`, `assets` and `latest`. Include only implemented commands in the registry, offline contract snapshot, help, examples and any machine-facing descriptions. No placeholders, reserved names, hidden aliases or automatic discovery from the upstream spec. Unknown commands fail locally with exit 2. This restriction does not remove quote counts or quoted posts from supported responses.

- Accept an ASCII alphanumeric/underscore handle optionally prefixed with `@`, case-insensitive `id:<digits>`, or a profile URL. Bare numeric handles are names, not user IDs. Accept post IDs as 2–20 decimal digits, or `/{handle}/status/{id}` and `/{handle}/article/{id}` URLs. Strip query and fragment. Only parse HTTPS x.com and twitter.com links (including www); reject credentials, nonstandard ports, unrelated paths and `/i/article/{id}`. An internal article ID is not a publication ID. A bare number in `post` is always interpreted as a post ID, never resolved heuristically.
- Use the documented enums and ranges: `count` 1–100 (trends 1–50), `ranking_mode` likes/recency, `type` trending. `--since` accepts nonnegative Unix seconds or milliseconds as documented, or a valid YYYY-MM-DD at UTC midnight. It is a provider freshness check, not a local historical cutoff; only send it on the initial request without a cursor. Reject an explicit cursor combined with since.
- `--locale zh|en` overrides system UI language (Chinese locales → zh, otherwise en). `--lang` requests upstream content translation, never UI changes. Machine keys and codes remain English. Help and errors explain recovery in the UI language.

## X objects and deterministic projections (R-01–R-06)

- `post` reads one focal publication. A long post is still a post. `thread` uses the provider's ordered thread, deduplicates by post ID and includes the focal post once for reading. Do not construct a thread from same-author comments. `conversation` keeps focal status, thread and reply results distinct. Preserve parent IDs, quote objects, reply attribution and tombstones; indicate missing content. Markdown thread rendering includes numbered entries and individual permalinks.
- `replies <post>` reads only the conversation's `replies` collection, with its original ranking and parent relationships, without importing entries from `thread`. Membership is not exclusive: the same post may occur in both upstream views. Supports conversation flags, cursor and bounded `--limit` over replies. Never treat a null collection as proof that there are no replies.
- `assets <post> [--type image|video|caption|link]` reads the focal post and its own attached article, not quoted posts. Request caption metadata for all assets or captions. Emit ordered `items` with `type`, HTTP(S) `url` and available metadata, deduplicated by type and URL. Use supplied links, photos, video formats, caption tracks, cover and media entities. Never retrieve asset URLs.
- `latest <user> [--type post|article|media] [--limit N]` reads the corresponding user list (default post). It examines a complete first page and, when necessary, further pages until enough eligible candidates or a safety stop. Filter unrelated context before sorting by valid publication time descending, break ties by descending decimal ID. Exclude undated candidates with a warning. For article, require an attached article. Return a list of up to N (default 1) and `SAMPLE_ONLY`; no cursor or guarantee of global freshness. Reposts retain original publication dates, not inferred repost dates. Do not substitute alternate timelines on failure.
- `posts` and `latest` support `--original` (exclude replies, reposts and quotes, not a claim about intellectual authorship). Reject combinations with `--with-replies` and `--no-reposts`. Only post timelines accept `--with-replies`. No flat filters on grouped threads.
- `posts`, `media`, `articles`, `latest` support `--from` inclusive and `--to` exclusive timestamps with explicit zone; bare dates mean UTC midnight, with an inclusive calendar end date. Alternatively use `--last 24h` or `--last 7d`, relative to one clock reading. Do not combine with `--since`. Scan within the same budgets as limit queries, never rely on chronology for early termination. Warn on unclassifiable dates. A limit or a sample is not full-window coverage.

## Article extraction (R-02, R-03, R-04, R-06)

`ad-x article <post-id|publication-url> [--json | --raw] [--locale zh|en]` reuses the `post` input rules and `/status/{id}` fetch, not a new upstream operation. `articles <user>` lists publications; pass a result's `id`, not `article.id`, to read one. Do not follow quoted posts, links or media URLs. Only extract `status.article` on the focal post.

- Default: show title, publishing account, publication time, source URL and body. Read `content.blocks` in order, preserving paragraphs, headings, lists and quotations. Render atomic blocks inline as media references or labeled placeholders, not blank paragraphs. Never treat post text or `preview_text` as the full article.
- `--json`: use the standard envelope with `command: article` and `data: {publication: {id, url, author, created_at}, article, text}`. Keep the structured article, including content, entity map and media metadata, alongside the readable text projection. Keep publication and article IDs distinct.
- A valid post without an attached article returns `NO_ARTICLE` (exit 3). An article with only a preview or no usable body returns `ARTICLE_BODY_UNAVAILABLE` (exit 3). Malformed body structures return `INVALID_RESPONSE` (exit 4). In `--raw` mode emit the original provider JSON even on extraction failure and retain the exit status. Do not attempt alternate lookups.
- Regression evidence: an anonymous status lookup for `2134111191274328459` returned article `2134108572845838336` with headings, list items, quotes and atomic blocks. Check both identifiers, block ordering, preview-only and quote-only cases in offline tests. Verify there are no extra fetches for article extraction.

## Output and data integrity (R-03, R-04, R-06)

Select one output mode. Default text prints UTF-8, plain labels, source links, authors, local publication times with offsets, content, available metrics and page/partial notices. Show missing values as unavailable, never zero. Keep post introductions separate from attached article titles and ordered text blocks; label previews when full content is absent. Distinguish focal posts, replies, quotes and repost attribution. An empty result gets an explicit message. No progress output or ANSI dependency. Escape untrusted terminal control sequences in text and diagnostics.

`--format human|json|markdown|text|csv` selects output; `--json` is shorthand. `--help --json` is offline command discovery with accepted arguments and option metadata. `--fields a,b.c` selects record-relative own paths (post → status, profile → user, article → article, lists → each item). Return flat dotted keys, missing values as null; preserve the JSON envelope. Markdown and text are readable exports; text with fields uses tab-separated values. CSV uses UTF-8, CRLF, header, quoted cells, stringified nested values and spreadsheet formula protection. Machine exports do not mix in warnings or diagnostics. `--raw` takes the single source response even for projections and rejects local filters, limits, fields and format overrides.

`--json` emits one newline-terminated object on stdout. The following is an illustrative empty page, not a live result:

```json
{"version":1,"command":"posts","data":{"items":[]},"meta":{"pages":1,"returned":0,"stop":"end","nextCursor":null,"partial":false,"warnings":[]},"error":null}
```

- `data` is null on total failure. List commands with `results` expose `items`; trends also uses `items`. Profile and about expose `user` and `about_account` respectively. Post and thread expose `status, thread, author`; conversation adds `replies`. Unavailable focal content is not a successful post. Grouped rows retain their thread boundaries.
- Preserve provider record names. Stable post fields: `id, url, text, author, created_at, views, likes, replies, reposts, quotes, bookmarks, article, replying_to, reposted_by`; user identity: `id, screen_name, name`; article: `id, title, preview_text, content`. IDs are strings; missing optional values are null. Do not round numeric IDs: reject unsafe numeric IDs if exact digits cannot be recovered. Normalize valid publication times to UTC ISO 8601. A zero/invalid article timestamp becomes null with a warning; display the enclosing post time only as publication time. Unknown additive fields may pass through; consumers must ignore them. No claim of global recency or complete history.
- `meta.pages` counts successful pages, `returned` counts list rows (null for non-list commands), `warnings` holds stable English codes. `stop` is `single`, `page`, `limit`, `end`, `no_update`, `budget`, `stalled` or `error`. The last three indicate incomplete work when pages have been obtained. `error` is null or `{code,message,httpStatus,upstreamCode}` with nullable numeric status fields. Only messages are localized. In v1, meaning, types and exits are stable; breaking changes require a major version.
- Additive v1 diagnostics: `thread`, `conversation` and `replies` expose `meta.postContext` with `source` (`thread`, `conversation`, `conversation.replies`), `focalId`, `deduplicateBy: "id"` and `mayOverlap: true`. Preserve both roles of the same post; merge by string ID across calls. Only report `overlapIds` for actual intersections of the two collections in one conversation result. Do not fetch another endpoint to infer overlap.
- For malformed or placeholder `created_at` and `modified_at` values, preserve `INVALID_DATE` and add `meta.dateIssues` with the total occurrence count and at most eight `{page,path}` examples (one-based source page, zero-based provider array indices). These refer to the provider response, not the projected or filtered output. An invalid nested date never replaces its enclosing publication date.
- `media` records `meta.mediaPages` in request order with `received` (provider row count) and `returned` (new retained rows after filtering, deduplication and limit). `MEDIA_SHORT_PAGE` identifies a short manual page with usable continuation, not exhaustion. Preserve subject, filters and cursor semantics across pages. Do not merge separate handle and ID snapshots or infer completeness from profile metrics.
- `--raw` returns the one upstream response body without parsing and re-serializing for output, including JSON error bodies. No envelope, sorting, filters or pagination. No body for 204. Validate status independently; do not print arbitrary HTML or malformed content to the terminal. Network failures have no raw body. Raw and JSON modes are mutually exclusive. Use shell redirection for files.

## Page and filter semantics (R-05, R-06)

`--count` requests a provider page size, not a local ceiling. Without `--limit`, fetch one page and expose `cursor.bottom` as `nextCursor` when a cursor input is supported. `--cursor` starts from that opaque value. Conversation uses manual paging only. Trends has no cursor input even if the provider sends cursor-like metadata.

`--limit N` (positive integer) applies to commands with `results`, trends, replies and latest. Scan sequential pages until N accepted rows, a terminal cursor, or a safety stop. Trends takes at most one response. In each invocation preserve provider order; deduplicate list entities by exact user/post ID, retaining distinct repost attribution and grouped rows. Do not merge unrelated entries with missing identifiers. Count groups as one. Never sort by inferred popularity or treat the first result as necessarily latest.

For normalized flat `posts`, keep matching authors or explicitly attributed reposts by the requested account; compare exact user ID or case-insensitive screen name. Skip unrelated conversation context. Exclude replies unless `--with-replies`; `--no-reposts` excludes identified reposts, not quotes. Inspect `replying_to` and `reposted_by`, not text or engagement counts. Warn on ambiguous attribution; do not invent authors. Grouped mode preserves provider context and cannot combine with the flat-only `--no-reposts`. Reject local `--limit` and `--no-reposts` with `--raw`.

**Never skip the tail of a page.** If the limit cuts a page short, return `stop: limit`, `nextCursor: null`, warning `PAGE_TRUNCATED`. A provider cursor would skip unseen rows. Use manual paging without `--limit` for resumable exports. If the limit lands at a page boundary, the provider cursor is safe to return. Meeting a limit is success, not proof of exhaustion. No persistent cursor cache or synthetic tokens.

A missing terminal continuation on a valid page means `end`; a short page alone does not. In automatic mode, a repeated cursor or two consecutive no-progress pages with continuing cursors means `stalled`. Cap at 20 pages, 60 seconds total and 32 MiB cumulative decoded response bytes per invocation. Retain complete earlier pages only. A safety stop or later error yields partial results with an explicit reason and nonzero exit, even if filters produced zero rows. Return a cursor only at a known safe page boundary. `posts` freshness 204 yields `no_update`, not proof of an empty account.

## Identity hints (R-02, R-07, R-10)

The user approved lightweight local identity caching, not a database. Direct handle and timeline lookups can fail simultaneously while lookup by numeric ID works. Cache only a matching profile's `screen_name`, decimal string `id`, and `verified_at` in a per-user `ad-x/users.json` (version 1, lower-case handle keys). Never cache profiles, posts, metrics, failures, cursors, or raw responses. A successful explicit ID profile can seed the mapping. `--no-cache` on user commands and `--raw` bypass both reads and writes.

Keep direct lookup first. Only on an eligible first-page handle 404, try a fresh cached ID before timeline and article discovery. Require a live ID profile to match both ID and handle, ignoring handle case. Discard stale or mismatched hints; never substitute cached content. Keep the original operation, options, shared budgets, `HANDLE_RESOLVED` warning and immediate stops on restrictions or rate limits. An empty cache cannot help a first-time lookup if all handle sources fail.

Hints expire after 30 days. Prune on writes and retain at most 512 recent entries. Replace the file atomically using a private temporary file in the same directory. Concurrent writers may lose hints but cannot authorize a result. Ignore invalid files and local I/O failures. Deleting the file resets the cache; no migration required. Test across isolated CLI processes with a simulated provider, including stale, corrupt, disabled and unavailable caches.

## Transport, failures and recovery (R-07, R-10)

Never fetch a pasted URL. Encode validated segments and query parameters for the fixed HTTPS origin. Refuse redirects. No login, credentials, cookies, alternate endpoints, shell execution, or local query history. Use sequential GETs spaced at least 100 ms apart per process; shared-IP limits still apply. Abort requests including body reads after 10 seconds within the total deadline. Retry one transient connection failure, timeout or 502/503/504 once per page after bounded backoff; respect Retry-After or stop if it exceeds the remaining budget. Stop immediately on 429 and communicate available retry guidance. Cancel outstanding work and timers on interrupt.

Inspect HTTP status and JSON `code`; an error in either wins, HTTP first. Reject invalid successful shapes. Do not silently substitute a different timeline, identity or provider on errors. A 404 reports a lookup failure, not proof of account deletion. Use `UNAVAILABLE` only when the provider explicitly reports that a supported operation is unavailable; preserve access restrictions and rate limits.

| Exit | Meaning / error codes |
|---|---|
| 0 | Success, valid empty page, no update, help or version |
| 1 | `INTERNAL` or `IO` |
| 2 | `USAGE` or `INVALID_INPUT` |
| 3 | `NOT_FOUND`, `RESTRICTED`, `UNAVAILABLE`, `NO_ARTICLE`, `ARTICLE_BODY_UNAVAILABLE` |
| 4 | `RATE_LIMITED`, `TIMEOUT`, `NETWORK`, `UPSTREAM`, `INVALID_RESPONSE`, `BUDGET` |
| 5 | Partial retrieval; retain the triggering code, including `STALLED` or `BUDGET` |
| 130 | Interrupted by user |

Diagnostics go to stderr, never mixed into data. JSON mode includes structured failure in its single stdout envelope even for usage errors when selected unambiguously. No stack traces or sensitive request details. A closed downstream pipe stops output quietly. Recovery is a new invocation, optionally with a safe cursor; no durable state to repair.

## Distribution and verification (R-01–R-10)

Use the same entry point for npm and standalone builds. Pin the compiler version, disable automatic dotenv and bunfig loading in binaries, prefer baseline x64 targets where available. Target macOS x64/arm64, Windows x64 and Linux glibc x64/arm64; Windows arm64 remains conditional. npm-only distribution costs less download space but requires Node; separate native implementations risk incompatible output. Swapping a binary or reinstalling a prior package rolls back without a data migration.

Engineering evidence: check the 12 included routes and 36 query parameter entries (including aliases) against the snapshot. Assert that the command registry and help expose exactly 16 commands and that unknown names fail locally with exit 2 without network access. Then exercise CLI processes with offline fixtures for over-return, truncated pages, duplicate cursors, mixed authors, grouped threads, missing metrics, distinct article IDs, placeholder dates, 204, 404, 429, later-page failures, malicious URL/control inputs and cancellation. Assert stdout, stderr, exits and locale parity. Use a small anonymous live sample separately from deterministic tests. Smoke-test installed npm and native artifacts, including help and a query on each claimed target. Cross-compilation alone does not prove OS support, signing or trust prompts. The user evaluates representative Chinese and English terminal output before usability acceptance.

No previous CLI to migrate, no external publishing, no Skill design. User review of terminal readability and platform-specific validation remain distinct from implementation.
