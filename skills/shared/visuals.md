# Image production for Posts and Articles

This folder contains resources and code. It is not a skill. Keep it next to the consuming skill and resolve from the real file path, even under a discovery link. The two entry points own their editorial decisions. HTML, clipboard handling and packaging of approved screenshots remain in ad-x-article.

## Three independent decisions

Choose `method` for reasoning, `theme` for design and `renderMode` for production. Preserve the other two when the user changes one. No image tools for copy, critique, recommendation or outline only. A reference image sets a look, never a claim, signature or permission to publish.

| renderMode | Choose when | Responsibility |
|---|---|---|
| `program` · 程序出图 | Exact technical copy, diagrams, low cost or offline work | Local layout, drawing and existing approved assets. No image-model call. |
| `model` · 模型出图 | The user wants fully illustrated finished pages and creative typography | The host image tool draws the entire finished visual including its text. The builder fits it without cropping or adding type. |
| `hybrid` · 混合出图 | A new illustration is needed with exact labels, diagrams or a continuous line | The host image tool creates the subject. Local code controls copy, layout, diagrams, numbering, lines and slicing. |

If unspecified, prefer program for precise diagrams and hybrid for new artwork with critical text when image generation is available. Pick model for an explicit full-image request. Keep requested choices even if another combination is more common. A previously rendered asset does not need generation again. Tell the reader which mode was used and disclose missing capabilities. Do not silently substitute another mode.

## Build contract

Use Node.js 22.15+ with Zstandard support. Install locked renderer dependencies once in the shared directory (`npm ci --prefix skills/shared` from the checkout). Copy the package files, then install on the destination platform. Never copy node_modules across operating systems. The renderer uses Node Canvas, the Noto Sans SC and Noto Serif SC faces from the OFL-licensed CJK package and fflate. No system Chinese font, browser, Swift, third-party model API or X account is required for local rendering. Article Markdown conversion additionally uses Pandoc.

Use the appropriate skill's `scripts/render.mjs`. For program mode omit `visuals`. For model and hybrid work:

1. Prepare the usual issue or article JSON outside the skill. Set `renderMode`. Use `visuals` to map slot names to local PNG/JPEG paths relative to the input folder. Use `artDirection` with the same keys for optional subject-specific drawing instructions. Do not include private notes, credentials or unapproved materials in prompts.
2. Run `node "$SKILL/scripts/render.mjs" "$WORK/issue.json" --plan` (substitute the article config when needed). This returns a JSON list with keys, recommended destination files, transparency flags and draft prompts. Review prompts for correct public text, intended art and aspect ratios. Remove any extraneous notes. The planner makes no requests and writes no files.
3. For each missing visual, **use the current host's image generation tool** with the reviewed prompt and transparency setting. Use the actual reference asset for a requested mascot or approved identity. Save each result to the planned path, creating its parent folder when needed. Never redraw a supplied screenshot. Inspect each output and correct any invented text, broken arrows, clipping or unapproved identity before packaging. If the tool is missing, deliver the source and prompt list with the missing slots identified. Do not report placeholder art as model output.
4. Run `node "$SKILL/scripts/render.mjs" "$WORK/issue.json" "$WORK/v1"`. Keep the working input and artwork for re-rendering. Inspect the actual output at phone width. Do not include prompt files, model inputs or the master canvas in the upload ZIP.

## Slot names

- Post: `cover` for a paper/mono index and `01`, `02`… for body panels. Native folio and panorama start at 01. A hybrid hero replaces the cover artwork or a folio portrait. On diagram cards it accompanies the heading. On a panorama it replaces the scene while the program draws the continuous route and walker.
- Ribbon (Post and Article) uses a `cover` without an index and a seated character on every generated body image. Program and hybrid use the approved [cover](assets/ribbon-cover.png) and [seated figure](assets/ribbon-seat.png). Hybrid adds a small accent in the open sky or beside the heading. For full model images, supply the corresponding painting as the visual reference and verify that the figure faces right, with both feet beyond the ledge on inner pages.
- Model panorama Post: one key `panorama` for **one complete master** across all steps. The master must have the combined aspect ratio (1536 × panel count to 4096, within 1.5%). Inspect every seam. Multiple isolated images do not establish continuity. If the host cannot produce the master, explain the limit and offer hybrid.
- Article: `cover` for a generated cover and the exact ID from each Markdown `figure:ID` reference. Supplied cover files and ordinary local Markdown images are preserved. A hybrid cover replaces the right illustration. Inline art fits beside the heading, retaining the diagram. Model mode needs one finished image per generated slot. For model panorama Articles check the line positions across finished figures manually. Prefer hybrid when the route must connect exactly.
- With no `visuals` mapping, hybrid requests the first slot and model requests every slot. Default file names are `visuals/<key>.png`. Hybrid accepts a subset of slots. For model mode any unlisted slot still needs its default file. Changing themes in model mode requires fresh matching images. For ToolKit keep Article PNGs and JPEGs under 5 MiB each and the complete HTML under 48 MiB.

For example, add these fields to the Article template and keep its two generated diagrams precise.

```json
{
  "method": "self-check",
  "theme": "paper",
  "renderMode": "hybrid",
  "visuals": {"cover": "visuals/book.png"},
  "artDirection": {"cover": "An open engraved book with loose index slips, black ink and vermilion accents."}
}
```
