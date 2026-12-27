# Writing desk

## Before drafting

Decide: **who is reading, what will they understand or do differently, and which piece of evidence earns that conclusion?** If all three are already in the brief, do not ask the user again. Read the final issue before writing its caption. Ignore stale headings from earlier revisions.

For an announcement or quote, do not repeat the news as the whole post. Credit the original when supplied; contribute the part a reader cannot get from the announcement. A link is not proof you inspected its code, comments or media. A quotation must match the source. Keep the attribution with the quote. Use a self-reply for a source link or relevant detail only if requested.

## One tweet, not a table of contents

- Use a short opening that names the subject or the user's precise problem. Make the second line deliver a mechanism, consequence or design decision. Close with the concrete scope if there is a deck. Aim for 2–4 short paragraphs and about 70–125 Chinese characters for a concise companion post, not a platform character guarantee. If no images exist, make the text self-contained and do not promise them.
- When the request is for a technical long post, preserve depth: thesis, architecture, execution path, contention/failure paths, limits, sources. Don't turn one post into a numbered thread without asking. Keep paragraphs short. Preserve identifiers and explain unfamiliar terms on first use.
- Write in specific verbs and ordinary Chinese. Prefer a named component doing a specific thing over slogans like “底层逻辑”, “颠覆”, “重磅”, “保姆级”, “全网最全”. Avoid manufactured suspense, hashtag piles, engagement bait, ritual rhetorical questions and a paragraph explaining your process. First person is for user-confirmed acts, not a simulation or the assistant's own test run.
- Don't copy example facts, signatures or experiences onto a different author. For the owner's existing Tom Wu series retain `TOM WU` unless told otherwise. For a new author use the supplied byline or a neutral series name. Preserve an explicit issue number; do not invent publication history.

## Method-specific editing

### Product

Start with the job, not the feature list. What did another tool already make cheap? Which manual steps remained, how often did the user have to switch context, and why? Keep the old workflow and intervention easy to compare. On a two-column card place them side by side. On a reading sheet or journey carry the same decision through the findings or steps. The takeaway should survive a change of product. Distinguish saving a click from taking over a decision.

For instance, “支持手机通知” is a feature. A sharper explanation distinguishes forwarding a notification from allowing a paired device to answer the still-current approval request, and names when unlocking is required. Use only with an applicable source.

### Self-check

Use a reader-facing question, a mechanism with a boundary and a check the reader can actually perform. Put an observation and an alternative explanation side by side. An exposure count is not a count of unique followers. A source-code default is not evidence of a live rollout; a single post cannot prove a ranking cause. Distinguish a suggested experiment from a platform rule.

### Engineering

Lead with a declarative system title and the architecture, **even when the tests have an entertaining scenario**. If a source test simulates a game, extract the concurrency property; leave the game in the test. Show which objects own state, what triggers each transition and where concurrency stops. Distinguish the data path from the control path in diagrams or explicit text. Show an important negative case rather than only success. For a lock, say what is inside and outside it. For a retry, say what is rolled back and what is not. For a completion callback, distinguish settling, success and acceptance.

The Room reference starts with two flows: independent member inference with serialized reply commits, and dependency-based dispatch with completion callbacks. This is a model of the *depth* to aim for, not a universal architecture. Do not impose a fixed leader, DAG or model loop on another project.

### Ideas

Name the person or concept, state the claim in its context and show why it matters. Separate direct quotation, paraphrase and your own interpretation. Keep an important counterexample or condition in view.

### Evolution

Anchor each state in a dated artifact, release or revision. Identify what changed between states. Separate documented reasons from hypotheses. Time order alone cannot establish a cause. Preserve the timeline even in a comparison table or a single sheet.

### Tutorial

Start with a reproducible goal and prerequisites. For each action describe what to observe and what to try when it fails. End with a check that the reader can perform independently. Keep the sequence even if each image stands alone.

## Evidence and final edit

- Pin a repository and revision once. Keep paths relative to a declared root. For each page, match the headline, diagram, caption, conclusion and numbers with the source and check important callers. Cite the function/lines that implement the claim, not an unrelated passing test. A document, an observation or a labeled design inference can be a source; do not manufacture line numbers for a conceptual guide.
- If reporting a run, record command, revision, scope, result and whether the host or model was mocked. Never add overlapping subsets to the total. Without a run, use a locator only, not PASS. A test cannot establish production latency, general safety, popularity or personal experience.
- Give every page a clear title and recoverable source. For panorama, write a sequence in which each step uses the previous result and prepares the next. Tie the curve’s turn to a change in the work. Treat the curve as illustrative unless backed by explicit plotted data. Native folio sheets follow the reading order in production.md. For diagram cards, include one short premise, a diagram that encodes the relationship, a caption that adds a constraint, two complementary columns and a takeaway. Avoid “见上图”, unexplained pronouns and ten cards repeating the same conclusion. Delete pages that add no new decision or mechanism.
- Read the main post aloud. Check the promised page count, words like “always”, “automatically” and “guaranteed”, scope of defaults, and whether a reader can tell fact from interpretation. Return only the requested deliverables.
