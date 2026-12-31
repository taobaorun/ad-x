# Producing an issue

The bundled JSON files are worked Chinese examples, not facts or dates to reuse. `paper.json` is a product teardown; `mono.json` is a source guide. `ribbon.json` shows an illustrated pair of paths and a standard diagram. These three decks share the pages schema. `folio.json` demonstrates two standalone reading sheets. For one continuous horizontal composition, use [panorama](panorama.md) and `templates/panorama.json`. **Use an absolute skill directory** resolved from this file's parent directory, including when invoked via a discovery link.

## Common editorial metadata

Keep `method` and `theme` separate. The method describes the reasoning in the source. The theme, layout and renderMode fields control rendering. Changing themes preserves the method, evidence, attribution and order. A matching template supplies layout only. Replacing `method` alone never rewrites the article. Keep older files without this optional field usable. See [selection](selection.md) for prompts and decision rules.

## Local build

Use the adjacent [shared renderer resources](../../shared/visuals.md). Set `renderMode` and follow the host image generation steps there before rendering a model or hybrid issue. Old JSON defaults to program. Use Node.js 22.15+ with dependencies installed under shared. The previous Swift entry point remains available for existing macOS program renders with shared assets.

```sh
node "$SKILL/scripts/render.mjs" "$WORK/issue.json" "$WORK/v1"
# Optional visual override for a compatible program deck
node "$SKILL/scripts/render.mjs" "$WORK/issue.json" "$WORK/v2" mono
```

Use a fresh version path per run. Keep issue JSON and any custom diagrams together; save a versioned copy when editing approved work. Theme changes may require shorter line breaks or a new paper cover diagram. Preserve claims and sources. Review the body and regenerate model artwork if its visual theme changes. Preview only the requested versions. On a local interactive Mac you can open `open -a Preview "$WORK/v1/preview.jpg"` unless the user wants files only.

## Folio reading sheets

The [visual reference](https://x.com/Humanoholic/status/2136896231503024610) uses a narrow editorial column, monochrome portraits, alternating cool and warm pages, large serif numbers and short highlighted conclusions. Use the bundled layout offline. Keep the actual byline and evidence. Never reuse the reference account’s name as a signature, its text or its portraits.

For a new folio, follow `templates/folio.json`. Set `theme` to `folio`, provide `author`, `series`, `issue` (use `—` if unnumbered), `post`, optional `reply` and 1–10 `sheets`. Each sheet stands alone. No separate cover or index.

- Use two short `title` lines (ideally 2–4 Chinese characters each), a highlighted `hook`, a short `context` line and a `lead` of about 60–80 Chinese characters. Name the subject immediately. Situate the reader before listing findings.
- Optional `tone` is `blue` or `gold`, alternating by default. For `art` use `ad` (default mascot), `reader` (fictional engraved reader, never a named person) or the filename of a local transparent monochrome PNG alongside the JSON. Prefer a left-facing bust or object relevant to the subject. Keep the art with the source. Use supplied or authorized likenesses for actual people.
- `facts` holds three short [label, value] pairs. The optional integer `meter` adds 0–5 filled dots next to the last value. Use a short label such as reading difficulty and a two-character value. Omit the meter when a scale would be arbitrary or imply measured data.
- Prefer six distinct `points` (4–6 supported). Each has a declarative `title`, a `body` explaining one mechanism or limit in roughly 40–55 Chinese characters, and a one-line `mark` giving the implication in the writer’s own words. Put the evidence locator in `source`. Use fewer points when each needs more space. Never pad to six.
- For an existing `pages` deck, append `folio` after the new output directory. Each page keeps its title, diagram, caption, two sections, takeaway and references. The series title replaces the index cover. Set optional page `art` as above. To return to the original theme render the original JSON without the override. Native `sheets` need an editorial conversion to become a diagram deck. Do not mix the two arrays.

## Diagram deck input contract

Create a UTF-8 JSON object. Use the matching template as a **layout example**, not a boilerplate article. Write literal Chinese punctuation. No multiline strings inside labels; use `\n` in `post` or `reply` only.

| Key | Meaning |
|---|---|
| `theme` | `paper`, `mono` or `ribbon`. Aliases like 暖白、朱红、黑白、Alma 风 are translated by the agent, not the script. |
| `author`, `series`, `issue` | Public byline, compact series name and a short issue label as a string. If unnumbered use `—`. |
| `title` | Two short strings. Paper: an ink first line and vermilion second line. Mono: two large lines to the right of AD; use the system or module name. |
| `subtitle`, `scope`, `credit` | Subject/reading promise, narrower focus, and public attribution or pinned revision. Paper places its credit in the individual page sources. Mono also prints the shared credit on the cover. |
| `post`, optional `reply` | Plain copy, no section labels. The issue is a draft, not a publish instruction. |
| `hero` | Optional paper cover diagram. Defaults to the first page diagram. Mono always uses the bundled scanline portrait. |
| `pages` | 1–10 objects in reading order. Usually ten. The cover is automatic. Only paper and mono include an index. |

Per page:

- `toc`: short index phrase. `tag`: paper takeaway label such as 设计启示 / 自查动作, or a mono mechanism label such as COMMIT GATE. `title`: precise standalone heading. `lead`: one short sentence. Target 10 / 14 / 26 Chinese characters for toc / title / lead; shorten to fit.
- `diagram`: choose the actual relationship below. `caption`: one line adding a condition or qualifying what the diagram shows.
- `left` and `right`: arrays of a heading and 1–5 **manually broken** lines each. Target 10–12 Chinese characters per body line, up to 14 if narrow. Don't split identifiers, detach punctuation or shrink text to fit. Balance the columns. `takeaway`: one sentence, ideally around 20 characters.
- `source`: visible locator, e.g. repository-relative path and line, document section, named evidence or clearly labeled interpretation. `test` optional: related test name (mono prints TEST, **not** PASS); absent uses REF + shared credit. No private file paths. For paper include any essential attribution directly in `source`. Preserve full URLs in working notes or a requested source reply, not tiny card text.

## Diagrams

Use a mix of structures that match the content, not arbitrary decoration. The renderer measures text and rejects overlong labels. In box nodes prefix `*` for emphasis. For a tall box separate title and detail with `|`. Shorten labels before reducing the number of facts. Each row below is a complete `diagram` object.

```json
{"kind":"flow","rows":[["入口|事件","*处理|状态更新","输出|结果"]]}
{"kind":"loop","rows":[["准备","启动","*失败"]],"note":"回退后再试"}
{"kind":"lanes","rows":[["路径 A","*提交"],["路径 B","*回调"]]}
{"kind":"branch","hub":"*检查|当前条件","rows":[["符合","写入"],["不符合","退回"]]}
{"kind":"join","hub":"*汇总|共同输出","rows":[["来源 A","结果 A"],["来源 B","结果 B"]]}
{"kind":"hub","hub":"你","rows":[["窗口 A","确认？"],["窗口 B","继续？"],["窗口 C","合并？"],["窗口 D","发布？"]]}
{"kind":"image","png":"diagram-04.png"}
```

- `flow` and `loop`: one row of 2–4 tall boxes. Loop requires a short return `note`. `lanes`: 2–3 rows of 2–4 short boxes each. `branch` and `join`: a tall `hub` and 2–4 plain condition/result pairs; order is significant. `hub`: four title/detail panels around a central 1–2 character label.
- If templates would distort a mechanism, make a custom transparent PNG locally and place it beside the issue. `image` fits it into a 930 × 276 logical area; use at least 1860 × 552 actual pixels, high contrast and no body paragraphs. Avoid paths in the filename. Check contrast when changing palettes.
- `paper`: #FAF6EA, ink #24221D, vermilion #CC3925. `mono`: #0C0C0F, white #F5F5F7, secondary #BABAC4. AD is a transparent scanline conversion of the owner's D-head/A-body sprite, not the Alma avatar. Keep the original sprite untouched; do not recolor the paper guide or turn each diagram into a mascot scene.

## Ribbon layout

Use the Node entry point with the `ribbon` override or start with [the example](../templates/ribbon.json). The illustrated cover joins the two title strings above the subtitle. Keep the title short. The red-ribbon character stands still on the cliff. Each page has a seated figure on the far right of its heading, facing right with both feet visible beyond the ledge. Keep the source and credit in the footer. The local paintings work offline.

All standard diagram kinds work. For a pair of illustrated paths, use `kind: "lanes"` with two rows of three single-line labels. Give `diagram.icons` a matching two-by-three array of names from `chat`, `parallel`, `submit`, `board`, `tree` and `return`. Write one heading and one short sentence each in `left` and `right`. They appear under the first and second rows. Omit `icons` to use the ordinary diagram and full columns. Other themes use the labels and columns directly.

## Check and deliver

Inspect `preview.jpg` plus the cover and densest pages at phone size. Check clipped text, awkward breaks, numbering, color contrast, arrow direction, truthful sources, numbers and promises. A generated archive is not proof of editorial quality. Check `unzip -tq "$WORK/v1/images.zip"`, `unzip -Z1 "$WORK/v1/images.zip"` and `sips -g pixelWidth -g pixelHeight "$WORK/v1/images/"*.png`. Expect 2160 × 2700 from `00.png` for paper, mono and ribbon, or 1080 × 3200 from `01.png` for folio. Panorama uses 1536 × 4096 from `01.png`, in strict left-to-right order. Keep `panorama.png` outside the ZIP. `post.txt`, optional `reply.txt`, `preview.jpg` and editable source stay outside the upload ZIP. Deliver the local paths; never send to X yourself.
