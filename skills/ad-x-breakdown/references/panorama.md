# Panorama · one path across ordered steps

The [visual reference](https://x.com/HussainIbarra/status/2136976604660179446) spans seven adjacent images. The glowing path runs low across four scenes, rises in the fifth and stays high through the last two. A small figure follows it. Use the supplied subject and byline. The reference supplies a visual structure only. No account lookup or live fetch is needed.

## Plan the strip before writing pages

Start with the reader’s situation, identify the action that changes it, then show what becomes possible. Make each heading a distinct step. A tree can show options, a peak an anomaly, a bridge a dependency, a vortex a change, rings a record and roots a lasting practice. Choose scenes for their meaning. A rise shows narrative progress and makes no numerical claim. Never attribute measured growth, a guarantee or a personal achievement to decorative artwork.

The renderer draws one black canvas with a single luminous path, scenes and figures, then slices it into equal panels. Preserve the left-to-right array order. No separate cover, embedded margins between images, or extra recap after the ending. A change to any step requires regenerating the entire strip, including its neighbours’ navigation.

## Input

Use [the seven-step example](../templates/panorama.json). Keep `theme` set to `panorama`, with `series`, `author`, `issue` (use `—` if unnumbered), `post`, optional `reply`, optional `language` (`zh` by default, `en` for English chrome) and 2–10 ordered `steps`. For an older deck, adapt its approved content into steps while preserving attribution, sources and order. The renderer cannot infer this sequence from `pages` or `sheets`. If a theme-only request would require cutting or rewriting approved material, ask before changing it.

Each step needs the following fields.

- `title` has two manually broken lines of about 4–7 Chinese characters each. `lead` gives the reason for this step in up to two lines. Optional `short` supplies a shorter navigation label for the preceding page.
- `points` contains exactly three [heading, body] pairs. Aim for 8–14 Chinese characters per heading and up to 36 per body. Each should explain a different action or decision.
- `action` is one concrete task next to the checkbox. Optional `source` replaces the small prompt above that task with a public locator. Keep detailed evidence in the working notes. The example is editorial advice.
- `scene` selects one illustration. The path starts at 0. A step begins where the previous one ended. Omit `to` to stay at that level, or set it to a number from 0 (low) to 1 (high) to move smoothly within the panel. The renderer always brings the path level before the seam.
- Optional `pose` is `stand`, `walk` or `run`. The figure’s feet follow the curve. Optional `walkerX` moves it along the panel in logical units (54–714 of 768). Place it on a flat part, clear of the artwork.

| Scene | Required path |
|---|---|
| `tree`, `peak`, `fountain`, `bridge` | Flat at 0 |
| `vortex`, `ribbon` | Any pair of levels, including a rise or descent |
| `disc`, `roots` | Flat at 1 |

For three panels try `tree`, then `vortex` with `"to": 1`, then `roots`. Use the regular render command in [production](production.md) without a theme override.

## Delivery

Review `preview.jpg` as a gapless single row and inspect `panorama.png` at the joins. The full master is 1536 × step count pixels wide and 4096 pixels high. Check the path, figure, step numbers, next titles and final ending. Deliver the master, editable source and separate ZIP containing only `01.png` through the last panel. Upload in ascending order. A platform may crop, space or rearrange its feed preview.
