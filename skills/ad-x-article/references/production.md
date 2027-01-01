# Article production

Use the complete [example configuration](../templates/article.json) and [manuscript](../templates/article.md) for layout guidance. Write a new pair in a separate working directory. Keep them together with their local input images. A template's author, facts, method or diagram count never determines the new article.

## Build

The builder uses Node.js 22.15+ and Pandoc with GFM support. Install the adjacent shared renderer's locked dependencies for cross-platform drawing and ZIP output. Read [image production](../../shared/visuals.md) for `renderMode`, `visuals` and `--plan`. A local-media manuscript also works on Unix with system zip alone for archiving. An older config without renderMode can use the original macOS Swift renderer if present. Keep the standalone HTML template and its ToolKit-compatible DOM independent from visual production. If a dependency is missing, deliver the editable files and state what has not run.

```sh
# SKILL points to the actual ad-x-article folder. WORK holds the new input.
node "$SKILL/scripts/render.mjs" "$WORK/article.json" "$WORK/v1"
# Optional theme-only preview. Use a fresh output directory.
node "$SKILL/scripts/render.mjs" "$WORK/article.json" "$WORK/v2" mono
```

## Source contract

- JSON: `author` and `series` are short public labels. Use a neutral series label if the byline is unknown. `markdown` defaults to `article.md`. `post` is optional share copy. `method` is independent editorial metadata. `theme` uses the Post names paper (default), mono, folio, panorama or mosen. The `mosen` theme always uses the shared Node renderer, including when an older input omits `renderMode`. The optional command-line theme affects generated visuals only.
- Markdown starts with one plain `# Title` on its own line. Use `##` and `###`, paragraphs, bold, emphasis, strikethrough, HTTP(S) links, bullet and ordered lists. Quotes and code can be previewed but may need manual cleanup in X. Put each image alone between blank lines. Keep tables, executable content and raw HTML out. Unsupported blocks fail rather than silently disappearing.
- For local media use a supplied `cover` with `file` and `alt`. A generated cover has `title` (two short lines), `subtitle`, `alt`, and optionally three brief `labels` for the paper diagram. Omit the cover for text-only work. Cover 00 is separate from the title and body. The wide layout is 2160 × 864 for covers and 2160 × 1140 for generated figures. These are design choices.
- A screenshot uses `![meaningful description](images/example.png)`. Use only approved local PNG or JPEG inputs within the manuscript folder. Remote media, SVG, parent paths and external symlinks are rejected. Check all images for private material before use. Original file bytes are embedded, including any metadata.
- For generated illustrations write `![description](figure:handoff)`. Define `figures.handoff` with a short `title`, one-line `caption` and a `diagram` using the shared diagram grammar (flow, loop, lanes, branch, join, hub). To reuse a Post diagram, copy its data into this field and write a concise article caption. No screen captures of tall cards. Panorama carries a single rising path across the generated illustrations, in their occurrence order. Supplied screenshots stay intact.
- Never use untrusted paths as a build command. Read and review approved Markdown and the referenced local files first. Generated HTML embeds all images and scripts. No local server, CDN or X login is needed to read it.

## Output and copy checks

Keep the input Markdown, configuration and local originals for future revisions. Deliver `article.html`, the portable `article.md` with relative image references, `body.txt`, optional `post.txt`, `images/`, `images.zip` and `alt.txt` when images exist. The ZIP contains only cover and body media, numbered in order. Run `unzip -tq` and `unzip -Z1` on it.

- 复制标题 and 复制配文 copy separate plain text. 复制本段 copies the text group beside it, which ends at the next figure or major heading.
- 复制正文 copies rich text and a plain text fallback. 复制图文 writes **one** clipboard item with rich HTML containing all inline images in their original positions and a text fallback. It excludes cover, title, article metadata, navigation, controls, file names and share text. It does not create separate attachments.
- Inspect the pasted result. A receiving editor may discard data URLs or formatting. 复制图片 copies a single PNG, 复制描述 copies alt text and 保存原图 downloads original bytes. Use these for a missing image or the standalone cover. If clipboard access is blocked, select text manually or use the exported files. Never claim the editor imported media based only on a clipboard write.

## When X keeps the text but drops images

For an existing draft, select 只补图片. It copies the first inline image as a standalone PNG. Use the excerpt to locate its preceding text in X. Paste and check the image, then select 复制下一项. The dropdown jumps to any position. 复制当前项 retries that selection. The counter indicates clipboard progress only. If X still rejects a single image, use 保存原图 and the editor's media picker.

For a new draft, 从头分步复制 alternates merged runs of rich text with individual image files. The first item is copied immediately. Paste each once, verifying its placement before continuing. The cover, title, alt descriptions and share text stay separate. These workflows need no extension and do not interact with X.

### Optional Chrome paste helper (experimental)

Only if the user wants a single-paste attempt, offer the bundled `paste-helper/` folder. The user loads the unpacked folder in Chrome's extensions page, opens an empty X article, copies 复制图文 from the report, clicks the extension icon on the X article tab, then pastes into the empty body within 90 seconds. The confirmation describes that X may upload media and save the draft. Keep the editor focused. Do not run this on an existing draft.

The extension uses a one-time paste listener on the clicked X article page. It hands off separate rich text and File paste events in order. It cannot force X to accept synthetic events, confirm server uploads or supply alt text to X. A modal, an editor change or a rejected item can interrupt it. Inspect the last visible item and resume with the report's step picker. Never retry the full sequence on a partial draft. No account API, clipboard polling, background host access or publish action. Do not claim real X compatibility based on local simulations.
