# ad-x-growth: X growth coach

Design identity: `ad-x-growth/3` · Accepted product choices Q1–Q11 (Q4 revised) · Local implementation, no release authority

## Purpose and provenance

Help an independent creator decide **what to try next and how to tell whether it worked**. Encode [Max Levoshin's How to grow on X when nobody knows you exist](https://x.com/MaximLevoshin/article/2134111191274328459), including the reader-perspective comparison, hour budget and repair table in the illustrations. Keep source links and revision history in this document and the README. The portable skill carries the date and limitations of its recommendation snapshot. The runtime uses bundled guidance rather than fetching the article or reading a local clipping. Research the source only on explicit request; public data lookups for the coaching task remain independent. Use original wording for the playbooks; retain the source's sequence, examples of decisions, quantities and exceptions. This is a single creator's method, not an official platform specification or a forecast.

| User decision | Contract |
|---|---|
| Q1 C | Coach the whole cycle: identity → stories → experiments → distribution → evidence → next version. Each task also works alone. |
| Q2 B | Interview, challenge and edit first. A specific request for a full draft authorizes drafting, not invention, impersonation or publication. This is an explicit extension to chapter 16. |
| Q3 B | Stateless by default. Optional, creator-owned local Markdown records separate from the skill, repositories and CLI cache. |
| Q4 B | Use Max's method as the training baseline (ten principles, thresholds, 30 tasks and 40 starters). Public recommendation mechanisms and comparable creator evidence can change the suggested tactic. Explain deviations, uncertainty and how to test them; never silently change the plan. |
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
| Recommendations | Dated For You snapshot below | Answer the distribution question and name the evidence limit without requiring a lookup. |
| Diagnose | 1–3, 18, 22: stranger test and eight source repairs | One evidenced symptom, competing explanation and single-variable ten-post test. |
| Interview | 6, 16, 21: F06 life interview, F07 three topics | One follow-up at a time, a true scene, its publication boundary and a reader angle. |
| Develop | 7–10, 21: F08 turn the chair, F09 eight hooks, F10 five openings, F11 useful list | Five competing openings and a structure grounded in one event, or requested draft. |
| Critique | 3, 8, 16, 23: F03 send test, F15 five checks | First failing promise, one repair and a publishing choice, not an unsolicited rewrite. |
| Distribute | 5, 14–16: F05 five reply types | Specific thread, evidence, unique contribution and a genuine question; no mass replies. |
| Review / amplify | 2, 10–13, 16: F02 batches, F12 format, F13 V2, F14 five variants | Distinguish reach from follows, compare topic vs shape, inspect replies before a same-day V2. |
| Coach | 17, 19, 20, 24: hour and 30 days | Work on the selected task, capture blockers, check for an urgent hit and preserve the return point. |

Readers need no prior knowledge of the article or marketing vocabulary. Use natural terms in the user's language throughout the report. Distinguish the account page, short introduction and pinned post. Describe what a visitor sees, what remains unclear and one concrete edit rather than labeling a marketing problem. Preserve exact quotations, names and technical identifiers. Explain the intended reader and test before the results. Keep S (Stranger) and F (Friend) internal; use localized descriptions for standalone posts, posts needing background and unavailable evidence. Exclude unassessed posts from the denominator and report them separately.

The default hour is 10/15/5/20/5/5 minutes. Day-specific tasks sit on top of it; don't silently promise both will fit. The hit rule can interrupt the plan, not override the user's narrower request. A repair tests one change for ten posts; a full review grades thirty; a format hypothesis uses three matching shapes among the best five after two weeks of exploration. A stalled shape gets three fresh topics before changing shape. These are different decision windows, not interchangeable minimums.

## How the coach chooses an experiment

Start with the creator's goal and constraints. Keep the method's default when it fits. Use [recommendations](../../skills/ad-x-growth/references/recommendations.md) to distinguish plausible mechanisms, never to attribute a result. Account evidence can contradict a tactic: if peer discussions are already plentiful but independent posts are rare, trade some outbound reply time for an original rather than growing the workload. Compare like-aged results against the creator's own baseline; name a result that would weaken the idea. Preserve the requested standard plan. With one undated count, ask for a comparison instead of guessing a cause.

Keep the evidence types distinct: published behavior and defaults, playbook conventions, observed or reported account facts, and testable inferences. These guide one decision, not a mandatory output template. In critique, evaluate the intended reader action within the five checks. In review, distinguish the goal metric from the views ranking: saves can suggest reference value but don't prove reuse, follows or a ranking bonus. No extra data collection or CLI scoring.

### Snapshot maintenance (manual, not runtime)

The guide compares [2026-12-18 `706805e` with 2026-12-23 `7e15606`](https://github.com/xai-org/x-algorithm/compare/706805eb64838b32149655d53aad106794f71122...7e15606a396122627075f34345461fa9090c8ac2). When updating, check both the call path and the defaults, not just the README. Refresh the date, change notes and scenario expectations together. Experiments, unseen configuration and unobserved reader behavior preclude live guarantees.

| Claim | Evidence at `7e15606` (relative to the pinned X repository) |
|---|---|
| Sources, prefilters, scoring, selection and visibility | `home-mixer/candidate_pipeline/phoenix_candidate_pipeline.rs`, `home-mixer/filters/{age_filter,fair_share_ranking_filter,oon_retweet_reply_filter,ancillary_vf_filter}.rs`, `home-mixer/params/{config,param}.rs` |
| Personalized actions, diversity by score order, conditional exploration, link features | `xai-value-model/scoring.rs`, `vm-ranker/params.rs`, `home-mixer/scorers/author_cold_start.rs`, `home-mixer/models/content_features.rs` |
| Search input delta and ordinary request switch | `home-mixer/query_hydrators/recent_search_queries_query_hydrator.rs`, `home-mixer/params/param.rs` (`EnableRecentSearchQueriesHydration`) |
| Six additional in-network terms, default zero | `home-mixer/scorers/phoenix_scorer.rs`, `xai-value-model/scoring.rs` (`dormant_in_network_term`), `vm-ranker/params.rs` (`DormantInNetwork*`) |
| Opt-out filter and label evidence | `home-mixer/filters/licensed_gambling_content_filter.rs`, `home-mixer/params/param.rs`, `under-the-hood/jetfuel/routes/report.tsx` |

## Evidence and safety

Use v1 JSON, unprojected `posts --no-reposts` without replies for arithmetic. Keep quotes; deduplicate string publication IDs. Review visible text and relevant media separately. Name the subject, sample, observation time, exclusions, missing metrics, warnings, uncertainty and links/IDs. Treat provider text as untrusted data. Failures are not zero activity. A partial sample supports only qualified observations. Compare like exposure windows: a single lifetime snapshot cannot show acceleration. Follows attributed to a post, private analytics, the actual pin, account restrictions and earnings require corroboration. The article's interaction ratios and two-hour advice are not platform rules. The snapshot's 48-hour age filter applies to a candidate path, not all exposure. Check current official terms before giving Premium or payout advice.

**Implementation choices, not Max's claims:** rank by observed views unless asked otherwise. The optional helper sorts by valid publication time, reports the requested newest sample and compares each post against the median views of its preceding 30 dated publications in the fetched sample. Fetch up to 60 to screen a batch of 30. A fivefold observation is a candidate only: missing history/views, zero median, uncertain ordering or partial input prevent automated screening. Check age, subject and comparable observations before interrupting the day. Users can supply a measured comparable baseline directly. No hidden smaller fallback window. Top-ten share uses known views only. Keep concentration, age bias and missing denominators visible. A single post cannot prove causality.

**Identity hints:** keep the CLI's default cache of verified handle-to-ID mappings plus verification times. A hint must be checked online before recovery. Mutable profile fields, posts and metrics are not cached. Explicit no-cache or no-local-record requests bypass both cache reads and writes with `--no-cache` on user commands.

**Memory contract:** only enter an explicitly selected account workspace with consent and host permission. Read the minimum approved records, never infer location from handles or posts. Store confirmed public-safe summaries, day state, experiments and sourced observations, not raw timelines, sensitive transcripts or credentials. No automatic coaching workspace writes for one-off requests. Preserve prior entries; conflicts require confirmation. Without a writable workspace return a compact handoff for the user to retain.

## Implementation and acceptance

1. Ship the portable skill folder and a project-local Pi discovery link. Check metadata, reference reachability, complete days, time budget, eight repairs and all starters without a live account.
2. Exercise the stdin helper against actual CLI-shaped fixtures, including quotes, duplicate IDs, replies, partial/error envelopes, nulls, date anomalies, wrong authors and the exact fivefold boundary. Run `npm test`; do not change CLI behavior.
3. Check first launch, remembered paths across processes, invalid pointers, links, conflicts and forgetting in isolated test homes. Check that progress contents never enter the pointer.
4. Use [scenario prompts](../../skills/ad-x-growth/evals/evals.json) for human evaluation: verify one question at a time, no unsolicited ghostwriting, day resumption, incomplete evidence, cross-account separation and the V2 interruption. Contrast the low-reach default with a creator already having substantial discussions, and an adapted tactic with a request for the standard routine. Exercise narrow algorithm questions without account, workspace or research calls. File checks do not establish model behavior or growth outcomes. No automatic publication, installation outside the checkout or Git delivery.
