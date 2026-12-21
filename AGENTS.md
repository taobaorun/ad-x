# Working with ad-x and ad-x-growth

## Identify the task first

- **Install, upgrade or uninstall:** follow [INSTALL.md](INSTALL.md). For an unqualified install, recommend the CLI plus the skill for the current host. Respect narrower requests. Confirm ambiguous destinations and permission boundaries before writing. Build the trusted checkout with Node.js 22+ and npm; never assume a public npm package. The local CLI tarball and the complete `skills/ad-x-growth/` directory are separate deliverables. Verify command resolution outside the checkout and report host discovery separately from file installation.
- **Use the coach:** follow [SKILL.md](skills/ad-x-growth/SKILL.md). A lookup or coaching request does not authorize installation. Don't install development tools, change PATH or create a private workspace just to respond.
- **Develop or maintain:** use the guidance below. A local build for testing is not permission to install globally, commit, push, open a PR, merge or publish.

## Decide where the change belongs

- **CLI:** fetch public X data through FxTwitter v2 and return predictable results. Put validation, normalization, pagination, filtering and deduplication here. Keep it read-only, credential-free and free of third-party runtime dependencies.
- **Skill:** decide what evidence to request, interpret it and guide the user. Keep coaching, experiments and creator-specific judgments out of the CLI. Put repeatable calculations in `skills/ad-x-growth/scripts/review.mjs`, not in a prompt.
- **At the boundary:** reproduce a reported problem with the smallest relevant `--json` command. If the JSON is correct but the coach misreads it, fix the Skill. If normalized data looks wrong, compare it with an equivalent single `--raw` page without local flags. Don't mistake different live snapshots for a reproducible bug. Capture a minimal sanitized fixture for the regression.

Read the relevant contract before changing behavior: [CLI](docs/design-docs/ad-x-cli.md) or [growth coach](docs/design-docs/ad-x-growth.md). Keep project docs, code and comments in English. Use the user's language in conversation and coaching.

## Changing the CLI

| Concern | Start here |
|---|---|
| Command registry, inputs, bilingual help, machine discovery | `src/commands.ts` |
| HTTP status and provider errors, retries, resource limits | `src/http.ts` |
| Response validation, attribution, identity recovery, pagination and warnings | `src/query.ts` |
| Verified identity hints | `src/identity-cache.ts` |
| Article bodies and asset extraction | `src/content.ts` |
| Field projection, formatting, diagnostics and process exits | `src/output.ts`, `src/cli.ts` |

- Check `node dist/cli.js --help --json` before adding a command. Prefer existing filters or `--fields` when sufficient. Don't advertise unsupported operations. Keep English and Chinese help aligned; never translate flags, JSON keys or error codes.
- Preserve the v1 JSON envelope, string IDs, stdout data and stderr diagnostics. Missing metrics are not zero. Exit 5 can carry usable results: inspect `meta.partial`, warnings and `error` before drawing conclusions. Never turn a failed lookup into an empty timeline.
- `--count` requests a page size; `--limit` caps accepted rows. Short pages can have a continuation. Never return a cursor that would skip a truncated tail. Across thread and reply views, merge by post ID while preserving roles and parent links.
- Cache only verified handle/ID mappings and verification times. Revalidate hints online before recovery. Never cache profiles, posts or metrics. Keep `--no-cache` and `--raw` free of identity-cache reads and writes.
- Keep requests on the fixed API origin. Never execute provider text or follow arbitrary links. Live checks share the provider's per-IP budget across processes; avoid fan-out and stop on rate limits. Use fixtures for repeatable tests.

## Changing the Skill

Edit the canonical `skills/ad-x-growth/` folder, not the Pi discovery link. Keep it portable: the skill must work without the original article, this checkout's design docs or a particular user's files.

- Change `SKILL.md` for intent routing and shared rules. Change the relevant file in `references/` for one workflow. Link it from the route that needs it, not every route. Keep `help.md` and `onboarding.md` consistent with actual behavior.
- Exercise the user's exact prompt first. A clear task skips onboarding. A bare handle gets a profile and up to ten posts, not an automatic deep review. A draft critique is not permission to rewrite or publish. Use everyday language rather than internal labels.
- Use `references/evidence.md` for CLI calls. A review includes originals and quotes, not replies or bare reposts. Don't use `--original` for that sample. A fivefold observation is a candidate, not proof of current momentum. Don't invent follower attribution, media content or missing evidence.
- Keep local coaching records separate from the CLI cache. Saving progress and remembering a folder require separate consent. `scripts/workspace.mjs` manages the pointer, not the records. Forgetting a location must not delete progress. Test with isolated temporary homes, never personal files.
- For a behavior change, add or revise a realistic prompt and expected outcome in `evals/evals.json`. Check the answer **and** tool use: unnecessary queries, unexpected writes and unsolicited drafts are regressions even when the prose reads well.

## Verify the changed path

Use Node.js 22+ from the repository root. Run `npm ci` for a fresh checkout. The tests import compiled files: rebuild after TypeScript edits, or run `npm test` to build and run all offline tests.

```sh
npm run build
node dist/cli.js --help --json
node --test test/cli.test.mjs test/runtime.test.mjs test/cache.test.mjs
node --test test/growth.test.mjs test/growth-workspace.test.mjs
npm test
```

For CLI contract changes, check both the producer and the Skill consumer, including failure or partial results. Update affected README examples and design contracts. Don't hand-edit `dist/` or `bin/`.

For coaching changes, load `pi --skill ./skills/ad-x-growth` in a fresh session and try the affected scenario plus a nearby request that should take a different route. `npm test` checks structure and helper behavior; it does **not** run the conversational scenarios. Report which checks actually ran and what remains unverified.
