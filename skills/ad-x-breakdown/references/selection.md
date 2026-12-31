# Helping a reader choose

Default to a short reply, about 4–6 lines plus the image. Answer the choice directly. Skip process explanations, extended pros and cons, and a second summary unless requested. Show the [comparison](../../shared/assets/gallery/overview.jpg) inline where supported and link the [offline picker](../../shared/gallery.html) with paths resolved from this skill. In a text-only host give the five numbered choices and both local paths. Use absolute paths in the host’s link syntax with no padding inside the link destination. There is no need to launch a browser, generate new samples, install anything, inspect a repository or look up an account for a menu. The picker produces a prompt the user can paste. It does not send anything or save preferences.

The same menu serves Posts and Articles. For an Article link `gallery.html?format=article` relative to the adjacent shared directory and show its horizontal previews in place of the Post overview. Article mode keeps one continuous manuscript and adapts each theme to a wide cover and inline illustrations. Changing the format preserves both choices.

The third choice is image production. Provide the gallery’s three-way comparison for “怎么出图”. Changing the method, theme or format preserves a selected render mode. Changing render mode preserves the method, theme and format. See [image production](../../shared/visuals.md) for automatic choices, resource needs and execution. A menu is never permission to generate.

## Decide what to ask

- **Browse** (有哪些主题 / 看看样图 / 怎么选). Present the gallery with one line per choice about reading it. Explain that any approach can use any theme. For a bare invocation also ask for the subject or source. For a method-only question explain the approaches, skip the theme menu.
- **Advice** (哪种更合适 / 先推荐). Give a specific approach, one visual recommendation, its reason and the comparison. Stop before writing or rendering. If the subject is underspecified, offer one likely angle as a suggestion and ask about the reader's goal. Do not treat the suggestion as approval.
- **An open brief** (帮我拆解一下 Claude Code 的架构). When the user is choosing a direction and has not requested a concrete deliverable, recommend one pairing and show the other numbered themes once. Invite a number or “按推荐来”. If the requested output is clear, follow it immediately. Never gate a clear draft, outline or render on a menu.
- **Execution** (做成图解 / 直接出图 / 你决定). Preserve explicit choices. Resolve only the missing decisions and proceed. For an inferred theme give a one-sentence reason outside the public copy. Asking for automatic selection never overrides an explicit choice on the other axis.
- **Follow-up**. In a pending selection only, accept 1–5, ①–⑤, names, or “按推荐来”. Retain the subject, source, method, output scope and prior constraints. “只换成③” changes presentation only. “改讲演进，仍用②” changes the argument while retaining theme ②. Treat “三张” and “第 3 页” as counts and page references. If the subject is missing, ask for it once. If there is no pending menu, a bare digit alone is ambiguous.

## Recommend by reading experience

First infer the argument from the reader's question. Then decide how evidence will be read. These are recommendations, never restrictions on combinations.

| Choice | Deciding signal | What the reader sees |
|---|---|---|
| ① 暖白手册 · paper | Compare before and after, options, tradeoffs or a compact self-check | A central diagram and two columns with a clear takeaway |
| ② 黑白扫描线 · mono | Trace a diagram with dense identifiers, precise references or test names | High-contrast diagrams, source labels and the AD mascot |
| ③ 荧光笔长页 · folio | Skim several independent ideas about one subject, or save one sheet per subject | Portrait or object, three quick facts, numbered notes and highlighted conclusions |
| ④ 连幅长卷 · panorama | Follow a series left to right, with meaningful handoffs or a visual turning point | Ordered panels sharing a single path, with next-step navigation |
| ⑤ 水墨红绫 · ribbon | Read an illustrated explanation at a quieter pace, or use the red-ribbon figure from 《逃出算法》 | A still figure watches a paper plane on the cover and sits facing outward on the right edge of each heading |

If several signals fit, prefer the user's required viewing format first. A timeline can be a single reference sheet. A list of seven items does not imply a continuous story. Black alone does not imply a panorama. With no visual clues prefer ① for a simple comparison or general explainer and ② for dense code tracing. Explain the deciding evidence, without assigning every product or engineering topic a fixed theme.

For a supplied picture inspect its structure, typography, artwork and joins. Name the closest supported theme and any material difference. A style reference supplies no subject facts or byline. Respect an explicit theme over a reference. For approved work, preserve its theme unless asked to switch it. Check the format-specific input contracts before promising a conversion. When a layout cannot hold approved content, ask about the particular conflict instead of editing it away.

## Example

For a system architecture with multiple calls and source locators, a natural reply in Chinese is:

> 建议从「架构与源码」切入，沿一次请求看各模块怎么交接。图里要对照函数名和源码位置，推荐 **② 黑白扫描线**。
>
> ① 暖白手册 · 左右对照　② 黑白扫描线 · 追踪调用
> ③ 荧光笔长页 · 分点查阅　④ 连幅长卷 · 连续翻看
> ⑤ 水墨红绫 · 静静读图
>
> 回复编号，或说「按推荐来」。换主题会保留架构视角。

When the same user instead wants each subsystem on its own highlighted reference sheet, retain that architecture approach and recommend ③. For a product teardown that follows one task across connected scenes, retain the product approach and recommend ④.
