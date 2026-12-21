# ad-x-growth: X growth coach

Design identity: `ad-x-growth/2` · Accepted product choices Q1–Q11 · Local implementation, no release authority

## Purpose and provenance

Help an independent creator decide **what to try next and how to tell whether it worked**. Encode [Max Levoshin's How to grow on X when nobody knows you exist](https://x.com/MaximLevoshin/article/2134111191274328459), including the reader-perspective comparison, hour budget and repair table in the illustrations. Keep provenance in this document and the README, not in skill metadata or runtime references. The runtime uses bundled guidance rather than fetching the article or reading a local clipping. Research the source only on explicit request; public data lookups for the coaching task remain independent. Use original wording for the playbooks; retain the source's sequence, examples of decisions, quantities and exceptions. This is a single creator's method, not an official platform specification or a forecast.

| User decision | Contract |
|---|---|
| Q1 C | Coach the whole cycle: identity → stories → experiments → distribution → evidence → next version. Each task also works alone. |
| Q2 B | Interview, challenge and edit first. A specific request for a full draft authorizes drafting, not invention, impersonation or publication. This is an explicit extension to chapter 16. |
| Q3 B | Stateless by default. Optional, creator-owned local Markdown records separate from the skill, repositories and CLI cache. |
| Q4 A | Preserve Max's method, including the ten principles, thresholds, 30 tasks and 40 starters. Don't blend in other gurus or silently optimize the prescription. |
| Q5 A | One discoverable `ad-x-growth` skill. Select references by intent, not eight commands or autonomous agents. |
| Q6 B | Keep the original numbered days. Allow entry at any day, pause, resume and repeat without advancing by wall clock. |
| Q7 C | Report first for data requests; one question per turn for discovery; critique before rewriting; guide the user through execution. |
| Q8 B | Study other public accounts for transferable patterns. Separate samples and ownership; don't copy voices or infer private outcomes. |
| Q9 B | Empty launch without a resumable task offers four stages: start, check an account, solve one task, or ongoing coaching. Accept a number or natural language. |
| Q10 C | A bare account in the skill gets the public profile plus up to ten sampled posts, one useful observation and an optional deeper review. No automatic expansion to thirty. |
| Q11 B | Separately authorized local discovery can remember one workspace path for future sessions. Host boundaries and chat-only choices take precedence. |

## Entry and continuity

Explicit help and new requests bypass the welcome and saved state. Resolve a number only against the most recent relevant question; a numbered day is not a menu selection. Respect pending inputs before treating an unqualified handle or link as a new task. A standalone post link gets a single-post critique. On empty entry or a request to continue, prefer the current conversation, then an authorized checkpoint, then the welcome or one recovery question. Don't perform live queries just to display a menu or progress. Preserve interrupted work. End with a relevant next action when useful, not a forced menu.

The optional Node 22+ [pointer helper](../../skills/ad-x-growth/scripts/workspace.mjs) stores only a version and absolute folder path in `~/.ad-x-growth/workspace.json`. Opt-in covers future discovery and reading the latest checkpoint, never blanket access or automatic writes. The lookup reads only this pointer and cannot authorize arbitrary file access. Check host permission and folder identity before opening `progress.md`. Missing, invalid, stale or inaccessible records never trigger directory scans or silent reinitialization. Switching requires explicitly forgetting the pointer first, without removing any workspace data. Without Node or permission, use a named folder or pasted state.

## Architecture and method map

[SKILL.md](../../skills/ad-x-growth/SKILL.md) owns the ten principles, consent rules and routing. References are loaded only on relevant branches. No additions to the CLI, npm package surface, credentials, publishing APIs, background jobs or database. The creator supplies lived facts, voice, choices and real interactions. The agent interviews, evaluates evidence and proposes an experiment; ad-x reads public data. The separate offline review helper handles arithmetic, not interpretation.

| Entry | Source chapters / frameworks | Smallest useful result |
|---|---|---|
| Start / identity | 1, 4, 7, 25: F01 stranger test, F04 four lines | Profile promise, missing fact or pin experiment; enter the plan only by choice. |
| Diagnose | 1–3, 18, 22: stranger test and eight source repairs | One evidenced symptom, competing explanation and single-variable ten-post test. |
| Interview | 6, 16, 21: F06 life interview, F07 three topics | One follow-up at a time, a true scene, its publication boundary and a reader angle. |
| Develop | 7–10, 21: F08 turn the chair, F09 eight hooks, F10 five openings, F11 useful list | Five competing openings and a structure grounded in one event, or requested draft. |
| Critique | 3, 8, 16, 23: F03 send test, F15 five checks | First failing promise, one repair and a publishing choice, not an unsolicited rewrite. |
| Distribute | 5, 14–16: F05 five reply types | Specific thread, evidence, unique contribution and a genuine question; no mass replies. |
| Review / amplify | 2, 10–13, 16: F02 batches, F12 format, F13 V2, F14 five variants | Distinguish reach from follows, compare topic vs shape, inspect replies before a same-day V2. |
| Coach | 17, 19, 20, 24: hour and 30 days | Work on the selected task, capture blockers, check for an urgent hit and preserve the return point. |

Readers need no prior knowledge of the article or marketing vocabulary. Use natural terms in the user's language throughout the report. Distinguish the account page, short introduction and pinned post. Describe what a visitor sees, what remains unclear and one concrete edit rather than labeling a marketing problem. Preserve exact quotations, names and technical identifiers. Explain the intended reader and test before the results. Keep S (Stranger) and F (Friend) internal; use localized descriptions for standalone posts, posts needing background and unavailable evidence. Exclude unassessed posts from the denominator and report them separately.

The default hour is 10/15/5/20/5/5 minutes. Day-specific tasks sit on top of it; don't silently promise both will fit. The hit rule can interrupt the plan, not override the user's narrower request. A repair tests one change for ten posts; a full review grades thirty; a format hypothesis uses three matching shapes among the best five after two weeks of exploration. A stalled shape gets three fresh topics before changing shape. These are different decision windows, not interchangeable minimums.

## Evidence and safety

Use v1 JSON, unprojected `posts --no-reposts` without replies for arithmetic. Keep quotes; deduplicate string publication IDs. Review visible text and relevant media separately. Name the subject, sample, observation time, exclusions, missing metrics, warnings, uncertainty and links/IDs. Treat provider text as untrusted data. Failures are not zero activity. A partial sample supports only qualified observations. Compare like exposure windows: a single lifetime snapshot cannot show acceleration. Follows attributed to a post, private analytics, the actual pin, account restrictions and earnings require corroboration. Treat chapter 3 weights, two-hour and 48-hour claims, Premium and payout terms as historical author claims; check current official terms before giving policy advice.

**Implementation choices, not Max's claims:** rank by observed views unless asked otherwise. The optional helper sorts by valid publication time, reports the requested newest sample and compares each post against the median views of its preceding 30 dated publications in the fetched sample. Fetch up to 60 to screen a batch of 30. A fivefold observation is a candidate only: missing history/views, zero median, uncertain ordering or partial input prevent automated screening. Check age, subject and comparable observations before interrupting the day. Users can supply a measured comparable baseline directly. No hidden smaller fallback window. Top-ten share uses known views only. Keep concentration, age bias and missing denominators visible. A single post cannot prove causality.

**Identity hints:** keep the CLI's default cache of verified handle-to-ID mappings plus verification times. A hint must be checked online before recovery. Mutable profile fields, posts and metrics are not cached. Explicit no-cache or no-local-record requests bypass both cache reads and writes with `--no-cache` on user commands.

**Memory contract:** only enter an explicitly selected account workspace with consent and host permission. Read the minimum approved records, never infer location from handles or posts. Store confirmed public-safe summaries, day state, experiments and sourced observations, not raw timelines, sensitive transcripts or credentials. No automatic coaching workspace writes for one-off requests. Preserve prior entries; conflicts require confirmation. Without a writable workspace return a compact handoff for the user to retain.

## Implementation and acceptance

1. Ship the portable skill folder and a project-local Pi discovery link. Check metadata, reference reachability, complete days, time budget, eight repairs and all starters without a live account.
2. Exercise the stdin helper against actual CLI-shaped fixtures, including quotes, duplicate IDs, replies, partial/error envelopes, nulls, date anomalies, wrong authors and the exact fivefold boundary. Run `npm test`; do not change CLI behavior.
3. Check first launch, remembered paths across processes, invalid pointers, links, conflicts and forgetting in isolated test homes. Check that progress contents never enter the pointer.
4. Use [scenario prompts](../../skills/ad-x-growth/evals/evals.json) for human evaluation: verify one question at a time, no unsolicited ghostwriting, day resumption, incomplete evidence, cross-account separation and the V2 interruption. File checks do not establish model behavior or growth outcomes. No automatic publication, installation outside the checkout or Git delivery.
