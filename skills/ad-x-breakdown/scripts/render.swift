// Run with: swift render.swift ISSUE.json NEW_OUTPUT_DIR [paper|mono|folio|panorama]
// AppKit, Foundation and the system zip executable; no network or package imports.
import AppKit

struct Diagram: Decodable {
    let kind: String
    var rows: [[String]] = []
    var hub: String?
    var note: String?
    var png: String?
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        kind = try c.decode(String.self, forKey: .kind)
        rows = try c.decodeIfPresent([[String]].self, forKey: .rows) ?? []
        hub = try c.decodeIfPresent(String.self, forKey: .hub)
        note = try c.decodeIfPresent(String.self, forKey: .note)
        png = try c.decodeIfPresent(String.self, forKey: .png)
    }
    enum Keys: CodingKey { case kind, rows, hub, note, png }
}
struct Page: Decodable {
    let toc, tag, title, lead, caption, takeaway, source: String
    let art: String?
    let diagram: Diagram
    let left, right: [String]
    let test: String?
}
struct Sheet: Decodable {
    struct Point: Decodable { let title, body, mark: String }
    let tone, art: String?
    let title: [String]
    let hook, context, lead, source: String
    let facts: [[String]]
    let meter: Int?
    let points: [Point]
}
struct Step: Decodable {
    let scene, lead, action: String
    let title: [String]
    let points: [[String]]
    let to, walkerX: Double?
    let pose, source, short: String?
}
struct Issue: Decodable {
    let renderMode: String?
    let artwork: ArticleArtwork?
    let steps: [Step]?
    let language: String?
    let theme, author, series, issue, post: String
    let reply: String?
    let sheets: [Sheet]?
    // Reject mixed layouts instead of silently dropping part of an issue.
    let pages: [Page]?
}
struct Deck: Decodable {
    let subtitle, scope, credit: String
    let title: [String]
    let hero: Diagram?
}
let fm = FileManager.default
let args = CommandLine.arguments
var context = "input"
func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("\(context): \(message)\n".utf8))
    exit(1)
}
guard (3...4).contains(args.count) else { fail("swift render.swift ISSUE.json NEW_OUTPUT_DIR [paper|mono|folio|panorama]") }
let input = URL(fileURLWithPath: args[1]).standardizedFileURL
let out = URL(fileURLWithPath: args[2]).standardizedFileURL
let assets = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
    .deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("shared/assets")
let issue: Issue
let deck: Deck?
do {
    let data = try Data(contentsOf: input)
    issue = try JSONDecoder().decode(Issue.self, from: data)
    deck = issue.pages == nil ? nil : try JSONDecoder().decode(Deck.self, from: data)
} catch { fail("\(error)") }
guard issue.renderMode == nil || issue.renderMode == "program" else {
    fail("Use node render.mjs for model and hybrid modes")
}
let theme = args.count == 4 ? args[3] : issue.theme
let dark = theme == "mono" || (issue.artwork != nil && theme == "panorama")
let folio = theme == "folio"
let panorama = theme == "panorama"
let panelWidth = 768
let height = panorama ? 2048 : (folio ? 3200 : 1350)
let pages = issue.pages ?? []
let count = issue.artwork?.figures.count ?? issue.steps?.count ?? issue.sheets?.count ?? pages.count
func nonempty(_ s: String) -> Bool { !s.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
guard ["paper", "mono", "folio", "panorama"].contains(theme)
else { fail("expected a paper, mono, folio or panorama theme") }
if let artwork = issue.artwork {
    guard issue.pages == nil, issue.sheets == nil, issue.steps == nil,
          (artwork.cover != nil || count > 0), count <= 99 else { fail("invalid article artwork") }
} else if !(1...10).contains(count) || !nonempty(issue.post) {
    fail("expected 1–10 pages and a post")
} else if panorama || issue.steps != nil {
    guard ["zh", "en"].contains(issue.language ?? "zh") else { fail("panorama language must be zh or en") }
    guard panorama, issue.steps != nil, issue.pages == nil, issue.sheets == nil, count >= 2
    else { fail("panorama requires 2–10 ordered steps without pages or sheets") }
} else if issue.sheets != nil {
    guard folio && issue.pages == nil else { fail("sheets require folio and cannot be mixed with pages") }
} else if deck?.title.count != 2 { fail("expected two title lines") }
guard !fm.fileExists(atPath: out.path) else {
    fail("use a new output directory; refusing to overwrite \(out.path)")
}
let ad = NSImage(contentsOf: assets.appendingPathComponent("ad-scan.png"))
if dark && ad == nil { fail("missing assets/ad-scan.png") }
let bg = dark ? 0x0c0c0f : 0xfaf6ea
let ink = dark ? 0xf5f5f7 : (folio ? 0x10182d : 0x24221d)
let accent = dark || folio ? ink : 0xcc3925
let muted = dark ? 0xbabac4 : 0x615a4f
let rule = dark ? 0x57575f : 0xb7ac9c
let panel = dark ? 0x151519 : bg
let tile = dark ? 0x202025 : 0xfffdf8
let hot = dark ? ink : (folio ? 0xffe771 : 0xfce7d9)
let bold = "PingFangSC-Semibold"
let regular = "PingFangSC-Regular"
let display = dark ? bold : "STSongti-SC-Black"
let number = dark ? "HelveticaNeue-Bold" : "Baskerville-Bold"
let mono = NSFont(name: "JetBrainsMono-Regular", size: 24) == nil ? "Menlo" : "JetBrainsMono-Regular"
func color(_ v: Int) -> NSColor {
    NSColor(
        srgbRed: CGFloat(v >> 16) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255,
        alpha: 1)
}
func bounds(_ x: Int, _ y: Int, _ w: Int, _ h: Int) -> NSRect {
    NSRect(x: x, y: height - y - h, width: w, height: h)
}
func box(_ x: Int, _ y: Int, _ w: Int, _ h: Int, _ c: Int, _ edge: Int? = nil) {
    let r: CGFloat = dark && edge != nil ? 8 : 0
    let p = NSBezierPath(roundedRect: bounds(x, y, w, h), xRadius: r, yRadius: r)
    color(c).setFill()
    p.fill()
    if let border = edge {
        color(border).setStroke()
        p.lineWidth = 2
        p.stroke()
    }
}
func line(_ x: Int, _ y: Int, _ u: Int, _ v: Int, _ c: Int = rule, _ weight: CGFloat = 2) {
    let p = NSBezierPath()
    p.move(to: NSPoint(x: x, y: height - y))
    p.line(to: NSPoint(x: u, y: height - v))
    color(c).setStroke()
    p.lineWidth = weight
    p.stroke()
}
func arrow(_ x: Int, _ y: Int, _ u: Int, _ v: Int, _ c: Int = ink) {
    line(x, y, u, v, c, 2.6)
    let a = atan2(Double(v - y), Double(u - x))
    for d in [-0.55, 0.55] { line(u, v, u - Int(15 * cos(a + d)), v - Int(15 * sin(a + d)), c, 2.6) }
}
func text(
    _ s: String, _ x: Int, _ y: Int, _ w: Int, _ size: Int, _ face: String = bold, _ c: Int = ink,
    _ align: Int = 0, _ minimum: Int = 26
) {
    guard nonempty(s), s.rangeOfCharacter(from: .newlines) == nil else { fail("empty or multiline label: \(s)") }
    for z in stride(from: size, through: min(minimum, size), by: -1) {
        let font =
            NSFont(name: face, size: CGFloat(z))
            ?? NSFont.systemFont(ofSize: CGFloat(z), weight: face == regular ? .regular : .bold)
        let a = NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: color(c)])
        if a.size().width > CGFloat(w) { continue }
        a.draw(
            at: NSPoint(
                x: CGFloat(x) - a.size().width * CGFloat(align) / 2, y: CGFloat(height - y) - a.size().height / 2))
        return
    }
    fail("shorten this label (max width \(w)): \(s)")
}
func center(
    _ s: String, _ x: Int, _ y: Int, _ w: Int, _ z: Int = 34, _ f: String = bold, _ c: Int = ink, _ min: Int = 26
) { text(s, x, y, w, z, f, c, 1, min) }
func end(_ s: String, _ x: Int, _ y: Int, _ w: Int, _ z: Int = 26, _ f: String = mono, _ c: Int = muted) {
    text(s, x, y, w, z, f, c, 2, 21)
}
func num(_ n: Int) -> String { String(format: "%02d", n) }
func texture(_ x: Int, _ top: Int, _ w: Int, _ h: Int) {
    let labels = pages.flatMap { [$0.tag, $0.source] }
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(rect: bounds(x, top, w, h)).addClip()
    for j in 0..<(h / 13 + 1) {
        let s = labels[(j * 7 + 1) % labels.count] + "    " + labels[j % labels.count]
        let a = NSAttributedString(
            string: s,
            attributes: [
                .font: NSFont(name: mono, size: 10)!, .foregroundColor: color(j % 5 == 0 ? 0x28282c : 0x1e1e23),
            ])
        a.draw(at: NSPoint(x: x - 20 - (j % 6) * 17, y: height - top - 13 * j))
    }
    NSGraphicsContext.restoreGraphicsState()
}
// Diagram coordinates are shared by all palettes. A leading '*' selects the focus node.
func node(_ label: String, _ x: Int, _ y: Int, _ w: Int, _ h: Int) {
    let active = label.hasPrefix("*")
    let lines = String(label.dropFirst(active ? 1 : 0)).components(separatedBy: "|")
    guard lines.count == 1 || (lines.count == 2 && h >= 100) else {
        fail("a second node line needs a tall node: \(label)")
    }
    box(x, y - h / 2, w, h, active ? hot : tile, active ? accent : (dark ? rule : ink))
    let c = active ? (dark ? bg : accent) : ink
    center(lines[0], x + w / 2, y - (lines.count == 2 ? 24 : 0), w - 18, h >= 100 ? 37 : 32, bold, c)
    if lines.count == 2 { center(lines[1], x + w / 2, y + 26, w - 16, 29, regular, active ? c : muted, 24) }
}
func pathRow(_ labels: [String], _ y: Int, _ h: Int) {
    guard (2...4).contains(labels.count) else { fail("expected 2–4 nodes in row") }
    let gap = labels.count == 4 ? 56 : 78
    let w = (914 - (labels.count - 1) * gap) / labels.count
    for (i, s) in labels.enumerated() {
        let x = 83 + i * (w + gap)
        if i > 0 { arrow(x - gap + 9, y, x - 10, y) }
        node(s, x, y, w, h)
    }
}
func diagram(_ d: Diagram, _ cy: Int) {
    let rows = d.rows
    if !folio { box(55, cy - 150, 970, 300, panel) }
    if dark {
        for x in [55, 1025] {
            for y in [cy - 150, cy + 150] {
                line(x, y, x + (x == 55 ? 19 : -19), y)
                line(x, y, x, y + (y < cy ? 19 : -19))
            }
        }
    }
    switch d.kind {
    case "flow", "loop":
        guard rows.count == 1 else { fail("flow/loop needs one row") }
        if d.kind == "flow" {
            pathRow(rows[0], cy, 136)
        } else {
            pathRow(rows[0], cy - 41, 115)
            line(887, cy + 18, 887, cy + 95, muted)
            line(887, cy + 95, 193, cy + 95, muted)
            arrow(193, cy + 95, 193, cy + 26, muted)
            box(312, cy + 64, 456, 60, panel)
            center(d.note ?? "", 540, cy + 94, 450, 30, regular, muted)
        }
    case "lanes":
        guard (2...3).contains(rows.count) else { fail("lanes needs 2–3 rows") }
        for (i, row) in rows.enumerated() {
            pathRow(row, cy + (2 * i + 1 - rows.count) * 135 / rows.count, rows.count == 2 ? 91 : 68)
        }
    case "branch", "join":
        let join = d.kind == "join"
        let spine = join ? 661 : 419
        guard (2...4).contains(rows.count), rows.allSatisfy({ $0.count == 2 }) else {
            fail("branch/join needs 2–4 pairs")
        }
        node(d.hub ?? "", join ? 724 : 81, cy, 275, 137)
        let half = 135 * (rows.count - 1) / rows.count
        line(spine, cy - half, spine, cy + half, muted)
        if join { arrow(spine, cy, 713, cy) } else { line(357, cy, spine, cy, muted) }
        for (i, row) in rows.enumerated() {
            let y = cy + (2 * i + 1 - rows.count) * 135 / rows.count
            let x = join ? 79 : 470
            if join { line(608, y, spine, y, muted) } else { arrow(spine, y, 458, y, muted) }
            center(row[0], x + 113, y, 231, 31, regular)
            arrow(x + 245, y, x + 290, y)
            center(row[1], x + 414, y, 229, 32, bold, accent)
        }
    case "hub":
        guard rows.count == 4, rows.allSatisfy({ $0.count == 2 }) else {
            fail("hub needs four title/detail pairs")
        }
        for (i, row) in rows.enumerated() {
            let x = i % 2 == 0 ? 74 : 690
            let y = cy + (i < 2 ? -73 : 73)
            box(x, y - 58, 316, 116, tile, ink)
            line(x, y - 12, x + 316, y - 12)
            for j in 0...2 {
                let p = NSBezierPath(ovalIn: bounds(x + 16 + j * 15, y - 40, 9, 9))
                color(muted).setFill()
                p.fill()
            }
            text(row[0], x + 69, y - 35, 237, 27, bold, muted, 0, 23)
            center(row[1], x + 158, y + 22, 292, 33)
            arrow(i % 2 == 0 ? 400 : 680, y, i % 2 == 0 ? 460 : 620, cy + (i < 2 ? -34 : 34), accent)
        }
        let p = NSBezierPath(ovalIn: bounds(463, cy - 77, 154, 154))
        color(hot).setFill()
        p.fill()
        color(accent).setStroke()
        p.lineWidth = 2.5
        p.stroke()
        center(d.hub ?? "", 540, cy, 128, 66, display, dark ? bg : accent)
    case "image":
        guard let file = d.png, file.hasSuffix(".png"), !file.contains("/"),
            let im = NSImage(contentsOf: input.deletingLastPathComponent().appendingPathComponent(file))
        else { fail("expected a local diagram PNG next to the input") }
        let k = min(930 / im.size.width, 276 / im.size.height)
        let w = Int(k * im.size.width)
        let h = Int(k * im.size.height)
        im.draw(in: bounds(540 - w / 2, cy - h / 2, w, h))
    default: fail("unknown diagram kind: \(d.kind)")
    }
}
func cover(_ deck: Deck) {
    let n = (count + 1) / 2
    if dark {
        text(issue.author, 57, 59, 442, 35, number)
        end("FIELD GUIDE  /  VOL. " + issue.issue, 1022, 59, 500)
        line(57, 104, 1023, 104)
        texture(0, 116, 533, 635)
        ad?.draw(in: bounds(32, 115, 490, 735))
        NSGradient(starting: color(bg).withAlphaComponent(0), ending: color(bg))?.draw(
            in: bounds(0, 605, 534, 150), angle: 270)
        box(0, 755, 540, 108, bg)
        text(deck.title[0], 550, 257, 475, 125, number, ink, 0, 48)
        text(deck.title[1], 550, 393, 475, 116, number, ink, 0, 40)
        line(553, 486, 1020, 486)
        text(deck.subtitle, 552, 562, 469, 57, bold, ink, 0, 27)
        text(deck.scope, 553, 642, 467, 39, regular, muted, 0, 25)
        line(57, 755, 1023, 755)
        text(issue.series, 57, 819, 700, 46, bold)
        end("INDEX  /  " + num(count), 1020, 820, 260)
    } else {
        text(issue.author + "   /   " + issue.series, 61, 59, 611, 30, bold)
        end("FIELD GUIDE  /  " + issue.issue, 1018, 59, 343, 28, mono, accent)
        line(61, 103, 1019, 103, ink, 2.6)
        for i in 0...1 { center(deck.title[i], 540, 182 + 101 * i, 965, 87, display, i == 0 ? ink : accent, 51) }
        diagram(deck.hero ?? pages[0].diagram, 503)
        line(62, 676, 1018, 676, ink, 2.7)
        text(deck.subtitle, 62, 732, 955, 48, display, ink, 0, 34)
    }
    for (j, p) in pages.enumerated() {
        let x = 62 + j / n * 498
        let stride = (dark ? 380 : 418) / n
        let y = (dark ? 874 : 793) + stride * (j % n) + stride / 2
        text(num(j + 1), x, y, 65, dark ? 34 : 40, dark ? mono : number, dark ? muted : accent)
        text(p.toc, x + 74, y, 381, 36, display, ink, 0, 29)
        line(x, y + min(42, stride / 2), x + 453, y + min(42, stride / 2), rule, 1)
    }
    if dark {
        text(deck.credit, 58, 1294, 949, 25, mono, muted, 0, 21)
    } else {
        center(deck.scope, 540, 1276, 935, 31, bold, muted)
    }
}
func page(_ p: Page, _ index: Int, _ deck: Deck) {
    if dark {
        ad?.draw(
            in: bounds(53, 14, 85, 85), from: NSRect(x: 248, y: 884, width: 648, height: 648),
            operation: .sourceOver, fraction: 1)
        text(issue.author + "  /  " + issue.series, 151, 56, 636, 32, bold)
        end("VOL. " + issue.issue, 1023, 56, 212)
        texture(685, 107, 395, 192)
        line(56, 102, 1023, 102)
        text(p.tag, 57, 147, 746, 26, mono, muted)
        text(p.title, 55, 211, 801, 65, display, ink, 0, 45)
        end(num(index), 1024, 184, 158, 118, number, ink)
        text(p.lead, 57, 280, 966, 33, regular, muted, 0, 28)
    } else {
        text(issue.author + "   /   " + issue.series, 61, 59, 737, 30, bold)
        end(num(index) + "   /   " + num(count), 1018, 59, 233, 30, mono, accent)
        line(61, 103, 1018, 103, ink, 2.6)
        text(num(index), 58, 194, 150, 116, number, accent)
        text(p.title, 226, 175, 789, 67, display, ink, 0, 46)
        text(p.lead, 227, 257, 789, 31, regular, muted, 0, 24)
    }
    diagram(p.diagram, 461)
    center(p.caption, 540, 648, 963, 28, regular, muted, 24)
    let divider = dark ? rule : ink
    line(56, 689, 1024, 689, divider, 2)
    line(539, 720, 539, 1026, rule, 1.5)
    for (col, parts) in [p.left, p.right].enumerated() {
        guard (2...6).contains(parts.count) else { fail("column needs one heading and 1–5 lines") }
        let x = col == 0 ? 57 : 570
        text(parts[0], x, 744, 450, 40, display, col == 1 ? accent : ink, 0, 33)
        let lines = parts.dropFirst()
        let size =
            (31...35).last { z in
                let body = NSFont(name: regular, size: CGFloat(z)) ?? NSFont.systemFont(ofSize: CGFloat(z))
                return lines.allSatisfy { ($0 as NSString).size(withAttributes: [.font: body]).width <= 452 }
            } ?? 31
        for (j, s) in lines.enumerated() { text(s, x, 809 + j * 49, 452, size, regular, ink, 0, 31) }
    }
    line(56, 1060, 1024, 1060, divider)
    if dark {
        text(p.takeaway, 55, 1128, 966, 47, bold, ink, 0, 36)
        box(55, 1198, 970, 115, panel)
        for (i, row) in [("SRC", p.source), (p.test == nil ? "REF" : "TEST", p.test ?? deck.credit)].enumerated()
        {
            text(row.0, 78, 1231 + i * 49, 85, 24, mono, muted)
            text(row.1, 173, 1231 + i * 49, 830, 24, row.1.count > 68 ? regular : mono, ink, 0, 20)
        }
    } else {
        center(p.tag, 540, 1104, 936, 27, bold, accent)
        center(p.takeaway, 540, 1173, 963, 49, display, ink, 36)
        line(61, 1240, 1018, 1240, rule, 1)
        center(p.source, 540, 1280, 952, 24, regular, muted, 20)
    }
}
// Folio coordinates follow a 1080 × 3200 printed column. Measure the actual
// type before drawing marker strokes, including fallback glyphs for Chinese.
let navy = 0x10182d
let serif = "STSongti-SC-Bold"
let bodyFace = "STSongti-SC-Regular"
func typeRun(_ value: String, _ size: Int, _ face: String, _ foreground: Int = navy) -> NSAttributedString {
    guard nonempty(value), value.rangeOfCharacter(from: .newlines) == nil else { fail("invalid label: \(value)") }
    let font = NSFont(name: face, size: CGFloat(size)) ?? NSFont.systemFont(ofSize: CGFloat(size))
    return NSAttributedString(string: value, attributes: [.font: font, .foregroundColor: color(foreground)])
}
func mark(_ s: String, _ x: Int, _ y: Int, _ width: Int, _ size: Int, _ minimum: Int) {
    for z in stride(from: size, through: minimum, by: -1) {
        let a = typeRun(s, z, serif)
        if a.size().width > CGFloat(width) { continue }
        let w = Int(ceil(a.size().width))
        for j in 0...1 {
            let r = bounds(x - 9 + 3 * j, y - z / 2 - 3 + j * 3, w + 15, z + 9 - j * 6)
            color(0xffdf2a).withAlphaComponent(0.47).setFill()
            NSBezierPath(roundedRect: r, xRadius: 9, yRadius: 8).fill()
        }
        a.draw(at: NSPoint(x: CGFloat(x), y: CGFloat(height - y) - a.size().height / 2))
        return
    }
    fail("shorten highlight: \(s)")
}
// Let AppKit break paragraphs at natural word boundaries. Never truncate.
func paragraph(_ value: String, _ x: Int, _ y: Int, _ w: Int, _ h: Int, _ size: Int, _ minimum: Int,
               _ face: String = bodyFace, _ foreground: Int = navy) {
    let options: NSString.DrawingOptions = [.usesLineFragmentOrigin, .usesFontLeading]
    for z in stride(from: size, through: minimum, by: -1) {
        let a = typeRun(value, z, face, foreground)
        let rect = a.boundingRect(with: NSSize(width: w, height: 10000), options: options)
        if rect.height.rounded(.up) > CGFloat(h) || rect.width > CGFloat(w) { continue }
        a.draw(with: bounds(x, y, w, h), options: options)
        return
    }
    fail("shorten paragraph: \(value)")
}
struct Paper {
    let base, wash, digit: Int
    init(_ tone: String?, _ i: Int) {
        switch tone ?? (i % 2 == 1 ? "blue" : "gold") {
        case "blue": (base, wash, digit) = (0xe5f4ff, 0xcce5f8, 0x426998)
        case "gold": (base, wash, digit) = (0xfff4cc, 0xffe895, 0x987322)
        default: fail("expected blue or gold")
        }
    }
}
func masthead(_ paper: Paper, _ i: Int, _ art: String?, _ title: [String], _ hook: String, _ context: String) {
    guard title.count == 2 else { fail("expected two title lines") }
    NSGradient(starting: color(paper.base), ending: color(paper.wash))?.draw(in: bounds(0, 0, 1080, height), angle: 82)
    let file = art ?? "ad"
    let url: URL
    if file == "ad" {
        url = assets.appendingPathComponent("ad-scan.png")
    } else if file == "reader" {
        url = assets.appendingPathComponent("folio-reader.png")
    } else {
        guard file.hasSuffix(".png"), !file.contains("/") else { fail("expected a local portrait PNG filename") }
        url = input.deletingLastPathComponent().appendingPathComponent(file)
    }
    guard let picture = NSImage(contentsOf: url), picture.size.width > 0, picture.size.height > 0
    else { fail("missing or invalid portrait: \(file)") }
    // Frame the mascot as a bust. Keep user-supplied illustrations intact.
    var crop = NSRect(origin: .zero, size: picture.size)
    if file == "ad" {
        crop.size.height *= 0.62
        crop.origin.y = picture.size.height - crop.height
    }
    let scale = min((file == "ad" ? 525 : 560) / crop.width, 670 / crop.height)
    let w = Int(crop.width * scale), h = Int(crop.height * scale)
    let frame = bounds(1080 - w, 690 - h, w, h)
    picture.draw(in: frame, from: crop, operation: .multiply, fraction: 0.96)
    if file != "ad" {
        NSGradient(starting: color(paper.wash), ending: color(paper.wash).withAlphaComponent(0))?.draw(
            in: bounds(1080 - w, 0, min(140, w), 690), angle: 0)
    }
    text(issue.author, 60, 62, 450, 53, number, navy, 0, 32)
    text(issue.series, 60, 134, 466, 36, serif, navy, 0, 26)
    mark(num(i) + "/" + num(count), 63, 193, 140, 35, 30)
    if issue.issue != "—" { text("VOL. " + issue.issue, 213, 193, 293, 31, "Baskerville-Italic", navy) }
    for j in 0...1 {
        text(title[j], 55, 311 + 123 * j, 471, 116, display, navy, 0, 36)
    }
    mark(hook, 64, 550, 451, 41, 25)
    text(context, 61, 630, 456, 35, serif, navy, 0, 23)
}
func stripe(_ facts: [[String]], _ meter: Int?, _ paper: Paper) {
    guard facts.count == 3, facts.allSatisfy({ $0.count == 2 }),
          meter.map({ (0...5).contains($0) }) ?? true else { fail("expected three fact pairs and optional 0–5 meter") }
    color(paper.wash).setFill()
    NSBezierPath(roundedRect: bounds(28, 985, 1024, 185), xRadius: 46, yRadius: 46).fill()
    for (j, fact) in facts.enumerated() {
        let x = 73 + j * 339
        if j > 0 { line(x - 44, 1018, x - 44, 1137, paper.digit, 1.6) }
        text(fact[0], x, 1035, 266, 33, serif, navy)
        if j == 2, let meter {
            text(fact[1], x, 1107, 106, 32, display, navy)
            color(navy).set()
            for k in 0..<5 {
                let dot = NSBezierPath(ovalIn: bounds(x + 116 + k * 31, 1096, 23, 23))
                dot.lineWidth = 2
                if k < meter { dot.fill() } else { dot.stroke() }
            }
        } else {
            mark(fact[1], x, 1106, 262, 40, 24)
        }
    }
}
func sheet(_ s: Sheet, _ i: Int) {
    guard (4...6).contains(s.points.count) else { fail("expected 4–6 distinct points") }
    let paper = Paper(s.tone, i)
    masthead(paper, i, s.art, s.title, s.hook, s.context)
    paragraph(s.lead, 62, 722, 960, 237, 44, 37)
    stripe(s.facts, s.meter, paper)
    let step = 1860 / s.points.count
    let bodySize = 39 + (6 - s.points.count) * 3
    for (j, point) in s.points.enumerated() {
        let top = 1208 + j * step
        if j > 0 { line(64, top - 12, 1016, top - 12, paper.wash, 3) }
        text(String(j + 1), 60, top + 66, 100, 125, number, paper.digit)
        text(point.title, 181, top + 40, 840, 54, display, navy, 0, 40)
        paragraph(point.body, 184, top + 85, 830, step - 163, bodySize, 34)
        mark(point.mark, 187, top + step - 55, 820, 39, 32)
    }
    text(s.source, 65, 3130, 952, 29, regular, paper.digit, 0, 22)
}
// A palette-only request on a diagram deck keeps the existing diagram,
// columns and sources. Never invent extra claims to fill six numbered rows.
func longCard(_ p: Page, _ i: Int, _ deck: Deck) {
    let paper = Paper(nil, i)
    masthead(paper, i, p.art, deck.title, p.tag, p.toc)
    text(p.title, 56, 797, 971, 71, display, navy, 0, 44)
    paragraph(p.lead, 62, 870, 958, 158, 48, 35)
    diagram(p.diagram, 1230)
    paragraph(p.caption, 64, 1420, 951, 187, 40, 32)
    for (j, column) in [p.left, p.right].enumerated() {
        guard (2...6).contains(column.count) else { fail("column needs one heading and 1–5 lines") }
        let top = 1640 + j * 550
        line(61, top - 30, 1019, top - 30, paper.digit, 1)
        text(String(j + 1), 57, top + 57, 99, 123, number, paper.digit)
        mark(column[0], 186, top + 53, 821, 53, 36)
        for (k, s) in column.dropFirst().enumerated() {
            text(s, 184, top + 158 + k * 68, 832, 48, bodyFace, navy, 0, 33)
        }
    }
    mark(p.takeaway, 66, 2790, 948, 51, 34)
    for (j, value) in [deck.credit, p.source, p.test.map { "TEST  " + $0 }].compactMap({ $0 }).enumerated() {
        text(value, 62, 2950 + 68 * j, 955, 30, regular, navy, 0, 20)
    }
}
// Panorama uses a single top-down drawing space. The same path positions
// the walkers and joins the illustrations before any pages are sliced.
struct Journey {
  let cg: CGContext
  let stops: [Double]
  let width = panelWidth
  init(_ cg: CGContext, levels: [Double]) {
    self.cg = cg
    stops = levels.map { 1180 - 604 * $0 }
  }
  init(_ cg: CGContext, _ steps: [Step]) {
    var levels = [0.0]
    for step in steps {
      let level = step.to ?? levels.last!
      guard (0...1).contains(level) else { fail("step.to must be in 0...1") }
      levels.append(level)
    }
    self.init(cg, levels: levels)
  }
  func ground(_ i: Int, _ x: Double) -> Double {
    let t = max(0, min(1, (x - 48) / 672))
    let a = pow(t, 3.0), b = pow(1 - t, 3.0)
    return stops[i] + (stops[i + 1] - stops[i]) * a / (a + b)
  }
  func stroke(_ path: CGPath, _ weight: Double, _ opacity: Double, glow: Bool = false) {
    cg.setLineCap(.round)
    cg.setLineJoin(.round)
    func pass(_ width: Double, _ alpha: Double) {
      cg.setStrokeColor(gray: 1, alpha: alpha)
      cg.setLineWidth(width)
      cg.addPath(path)
      cg.strokePath()
    }
    if glow {
      let spread = min(2.2, weight * 0.6)
      for n in (1...12).reversed() {
        pass(weight + Double(n) * spread, opacity * 0.067 * exp(-Double(n) * 0.24))
      }
    }
    pass(weight, opacity)
  }
  func poly(_ points: [CGPoint], _ weight: Double, _ opacity: Double, glow: Bool = false) {
    let path = CGMutablePath()
    path.addLines(between: points)
    stroke(path, weight, opacity, glow: glow)
  }
  func dot(_ x: Double, _ y: Double, _ radius: Double, _ alpha: Double = 1) {
    cg.setFillColor(gray: 1, alpha: alpha)
    cg.fillEllipse(in: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2))
  }
  func walker(_ x: Double, _ y: Double, _ pose: String) {
    cg.saveGState()
    cg.translateBy(x: x, y: y)
    defer { cg.restoreGState() }
    let run = pose == "run", stand = pose == "stand"
    guard stand || run || pose == "walk" else { fail("expected stand, walk or run") }
    let lean = stand ? 0.0 : (run ? 11.0 : 4.0)
    let hip = run ? -33.0 : -39.0
    func limb(_ a: Double, _ b: Double, _ c: Double, _ d: Double, _ e: Double, _ f: Double, _ w: Double) {
      poly([CGPoint(x: a, y: b), CGPoint(x: c, y: d)], w, 1)
      poly([CGPoint(x: c, y: d), CGPoint(x: e, y: f)], w * 0.76, 1)
    }
    dot(lean + (stand ? 0 : 2), hip - 36, 6.7)
    limb(lean, hip - 30, lean, hip - 24, 0, hip, 9)
    poly([CGPoint(x: lean, y: hip - 22), CGPoint(x: 0, y: hip - 4)], 15, 1)
    if stand {
      for s in [-1.0, 1] {
        limb(s * 4, hip, s * 5, -20, s * 6, -3, 8)
        limb(s * 6, -62, s * 11, -51, s * 12, -36, 5)
        poly([CGPoint(x: s * 6, y: -3), CGPoint(x: s * 9, y: -2)], 4, 1)
      }
    } else if run {
      limb(0, hip, 22, -28, 12, -3, 8.5)
      limb(0, hip, -13, -15, -36, -25, 8.5)
      limb(lean, hip - 20, 21, -42, 32, -54, 6)
      limb(lean, hip - 20, -6, -52, -16, -39, 6)
      poly([CGPoint(x: 12, y: -3), CGPoint(x: 19, y: -2)], 4, 1)
    } else {
      limb(0, hip, 10, -22, 16, -3, 8)
      limb(0, hip, -6, -18, -19, -4, 8)
      limb(lean, -60, -6, -49, -10, -36, 5)
      limb(lean, -60, 12, -47, 22, -40, 5)
      poly([CGPoint(x: 16, y: -3), CGPoint(x: 22, y: -2)], 4, 1)
    }
  }
  // Deterministic fork angles make successive renders stable.
  func tree(_ roots: Bool) {
    cg.saveGState()
    defer { cg.restoreGState() }
    cg.translateBy(x: 384, y: roots ? 576 : 1180)
    cg.scaleBy(x: roots ? 0.88 : 0.97, y: roots ? 1 : -1)
    var seed: UInt64 = roots ? 971 : 187
    func random() -> Double {
      seed = seed &* 6364136223846793005 &+ 1
      return Double(seed >> 40) / 16777216
    }
    func branch(_ x: Double, _ y: Double, _ angle: Double, _ length: Double, _ size: Double, _ depth: Int) {
      let xx = x + length * sin(angle)
      let yy = y + length * cos(angle)
      let bend = length * (random() - 0.5) * 0.32
      let path = CGMutablePath()
      path.move(to: CGPoint(x: x, y: y))
      path.addCurve(
        to: CGPoint(x: xx, y: yy),
        control1: CGPoint(x: x + bend, y: y + length * 0.38),
        control2: CGPoint(x: xx - bend, y: yy - length * 0.34))
      stroke(path, size, min(0.96, 0.39 + size * 0.15), glow: size > 2)
      if depth == 0 {
        dot(xx, yy, 0.6 + random(), 0.65)
        return
      }
      for sign in [-1.0, 1.0] {
        var direction = angle * 0.84 + sign * (0.14 + 0.55 * random())
        if abs(xx) > 265 { direction -= xx / 520 }
        if roots { direction = max(-1.29, min(1.29, direction)) }
        branch(xx, yy, direction, length * (0.61 + 0.18 * random()), max(0.65, size * 0.66), depth - 1)
      }
    }
    if roots {
      for j in -2...2 { branch(0, 0, Double(j) * 0.54, j == 0 ? 181 : 125, 11, 9) }
      poly([.zero, CGPoint(x: 0, y: -44)], 3, 1, glow: true)
      for s in [-1.0, 1] {
        for k in 0...16 {
          let p = CGMutablePath()
          p.move(to: CGPoint(x: 0, y: -32))
          p.addQuadCurve(to: CGPoint(x: s * 38, y: -65), control: CGPoint(x: s * Double(k) * 2, y: Double(k) - 63))
          stroke(p, 1.2, 0.45)
        }
      }
    } else {
      for j in -16...16 {
        let t = Double(j)
        let p = CGMutablePath()
        p.move(to: CGPoint(x: t * 15, y: 0))
        p.addCurve(
          to: CGPoint(x: t * 0.66, y: 246), control1: CGPoint(x: t * 0.6, y: 3), control2: CGPoint(x: t * 0.8, y: 12))
        stroke(p, 1.9, 0.77, glow: true)
      }
      branch(0, 233, 0.01, 129, 18, 9)
      for s in [-1.0, 1] { branch(0, 198, s * 1.02, 141, 12, 8) }
    }
  }
  func peak() {
    for j in 0...38 {
      let t = Double(j) / 38
      var points = [CGPoint]()
      for k in 0...240 {
        let x = 12 + Double(k) * 3.1
        let noise = sin(x * 0.045 + t * 4) + sin(x * 0.104 - t * 15) * 0.5 + cos(x * 0.17 + t * 6) * 0.25
        let v = (x - 460 + t * 62) / (24 + 62 * t)
        let spike = 542 * exp(-t * 2.8) / (1 + v * v)
        let falloff = min(1, min(x - 12, 756 - x) / 116)
        let blend = falloff * falloff * (3 - 2 * falloff)
        let y = 1180 - (168 - 141 * t + spike + 15 * noise) * blend
        points.append(CGPoint(x: x, y: y))
      }
      poly(points, 1.2, j == 0 ? 0.98 : 0.34, glow: j == 0)
    }
  }
  func fountain() {
    for j in 0..<122 {
      let a = Double(j) * 2.399963
      let x = 384 + cos(a) * 332
      let h = 756 + 94 * sin(3 * a) + 18 * cos(a * 13)
      let p = CGMutablePath()
      p.move(to: CGPoint(x: 384, y: 1081))
      p.addCurve(
        to: CGPoint(x: x, y: 1179 + sin(a) * 57),
        control1: CGPoint(x: 384 + 44 * sin(a), y: 1140 - h), control2: CGPoint(x: x + 64 * cos(a), y: 1140 - h))
      p.addQuadCurve(to: CGPoint(x: 384, y: 1180), control: CGPoint(x: x, y: 1243))
      stroke(p, 1.15, 0.19)
    }
    dot(384, 1081, 4)
  }
  func bridge() {
    for j in 0...25 {
      let t = Double(j) / 25
      let anchor = CGPoint(x: 68 + 102 * t, y: 490 + 686 * t)
      poly([anchor, CGPoint(x: 738 - 453 * t, y: 1180)], 1.6, 0.73)
      poly([anchor, CGPoint(x: 14 + 126 * t, y: 1180)], 1.2, 0.37)
    }
    poly([CGPoint(x: 68, y: 490), CGPoint(x: 170, y: 1180)], 5, 1, glow: true)
  }
  func vortex(_ i: Int) {
    let mid = ground(i, 384)
    let scale = min(1, min(mid - 448, 1250 - mid) / 348)
    for j in 0..<77 {
      let a = Double(j) * 2.399963
      let r = scale * (32 + 139 * pow(sin(a * 1.37), 2))
      var points = [CGPoint]()
      for k in 0...170 {
        let t = Double(k) / 170
        let rad = r * (1 - t)
        let angle = a + t * (9 + 6 * cos(a * 11))
        points.append(CGPoint(x: 384 + r * cos(a) - rad * cos(angle), y: mid + r * sin(a) - rad * sin(angle)))
      }
      poly(points, 1.15, 0.29)
    }
    dot(384, mid, 6)
  }
  func record() {
    for j in 0...43 {
      let radius = 292 - Double(j) * 6.2
      var points = [CGPoint]()
      for k in 0...720 {
        let a = Double(k) * Double.pi / 360
        let v = sin(24 * a) + sin(a * 91 + Double(j) * 0.6) * 0.65 + cos(a * 174) * 0.2
        let r = radius + (j % 6 == 2 ? v * 3.5 : 0)
        points.append(CGPoint(x: 384 + r * cos(a), y: 868 + r * sin(a)))
      }
      poly(points, j == 0 ? 3.4 : 1.2, j == 0 ? 1 : (j % 6 == 2 ? 0.5 : 0.15), glow: j == 0)
    }
    dot(384, 868, 7)
  }
  func scene(_ step: Step, _ i: Int) {
    let low = stops[i] == 1180 && stops[i + 1] == 1180
    let high = stops[i] == 576 && stops[i + 1] == 576
    switch step.scene {
    case "tree" where low: tree(false)
    case "peak" where low: peak()
    case "fountain" where low: fountain()
    case "bridge" where low: bridge()
    case "vortex": vortex(i)
    case "disc" where high: record()
    case "roots" where high: tree(true)
    case "ribbon":
      for j in 1...48 {
        let phase = Double(j) * 0.13
        var points = [CGPoint]()
        for k in 0...192 {
          let x = Double(k) * 4
          let wave = sin(x / 95 + phase) * pow(sin(x * .pi / 768), 2)
          let y = ground(i, x)
          let span = (wave > 0 ? 1250 - y : y - 448) * (0.67 + 0.21 * sin(phase * 3))
          points.append(CGPoint(x: x, y: y + wave * span))
        }
        poly(points, 1.3, 0.29)
      }
    default: fail("unknown scene or incompatible level: \(step.scene)")
    }
  }
  func draw(_ steps: [Step]) {
    cg.saveGState()
    defer { cg.restoreGState() }
    cg.translateBy(x: 0, y: CGFloat(height))
    cg.scaleBy(x: 1, y: -1)
    let route = CGMutablePath()
    route.move(to: CGPoint(x: 28, y: stops[0]))
    for (i, step) in steps.enumerated() {
      context = "step " + num(i + 1)
      let start = i * width
      cg.saveGState()
      cg.translateBy(x: CGFloat(start), y: 0)
      cg.clip(to: CGRect(x: 8, y: 438, width: 752, height: 825))
      scene(step, i)
      cg.restoreGState()
      if stops[i] == stops[i + 1] {
        route.addLine(to: CGPoint(x: Double(start + width - 32), y: stops[i]))
        continue
      }
      for x in stride(from: 48, through: width - 48, by: 2) {
        route.addLine(to: CGPoint(x: Double(start + x), y: ground(i, Double(x))))
      }
    }
    stroke(route, 4, 1, glow: true)
    for (i, step) in steps.enumerated() {
      context = "step " + num(i + 1)
      let changing = stops[i] != stops[i + 1]
      let x = step.walkerX ?? (changing ? 696 : (["tree", "peak", "roots"].contains(step.scene) ? 160 : 384))
      guard (54...714).contains(x) else { fail("walkerX must be in 54...714") }
      guard abs(ground(i, x - 16) - ground(i, x + 16)) < 6 else { fail("move walkerX to a flatter part of the path") }
      walker(Double(i * width) + x, ground(i, x), step.pose ?? "stand")
    }
  }
}

func stepCopy(_ step: Step, _ i: Int, _ steps: [Step]) {
  context = "step " + num(i + 1)
  guard step.title.count == 2, step.points.count == 3, step.points.allSatisfy({ $0.count == 2 }) else {
    fail("expected two title lines and three heading/body pairs")
  }
  let white = 0xffffff, silver = 0xbdbdbd, gray = 0x9f9f9f
  let english = issue.language == "en"
  let label = english ? "Step \(i+1) of \(count)" : "第 \(i+1) 步  /  共 \(count) 步"
  text(label, 56, 72, 244, 28, regular, silver)
  end(issue.series, 712, 72, 410, 28, regular, silver)
  for j in 0...1 { text(step.title[j], 50, 164 + j * 96, 668, 91, bold, white, 0, 62) }
  paragraph(step.lead, 56, 321, 656, 105, 35, 35, regular, silver)
  text(english ? "How to do it" : "具体做法", 56, 1304, 644, 24, regular, gray)
  for (j, pair) in step.points.enumerated() {
    let y = 1365 + j * 152
    color(0x777777).setStroke()
    let circle = NSBezierPath(ovalIn: bounds(56, y - 19, 38, 38))
    circle.lineWidth = 1.6
    circle.stroke()
    center(String(j + 1), 75, y, 31, 23, regular, white)
    text(pair[0], 116, y, 596, 35, bold, white, 0, 30)
    paragraph(pair[1], 116, y + 28, 596, 90, 30, 30, regular, silver)
  }
  line(56, 1831, 712, 1831, 0x424242, 1.5)
  color(silver).setStroke()
  let tick = NSBezierPath(roundedRect: bounds(57, 1866, 37, 37), xRadius: 6, yRadius: 6)
  tick.lineWidth = 2.5
  tick.stroke()
  text(step.source ?? (english ? "Start today" : "现在就做"), 116, 1876, 596, 23, regular, silver, 0, 20)
  text(step.action, 116, 1924, 596, 34, bold, white, 0, 27)
  text(issue.author, 56, 1987, 258, 25, regular, gray, 0, 21)
  let next =
    i + 1 < count
    ? (english ? "Next · " : "下一步 · ")
      + (steps[i + 1].short ?? steps[i + 1].title.joined(separator: english ? " " : "")) + " →"
    : (english ? "End of series" : "全篇完")
  end(next, 712, 1987, 393, 25, regular, gray)
}
func wideCanvas(_ steps: [Step]) -> NSBitmapImageRep {
  raster(panelWidth * steps.count, height, 2) {
    box(0, 0, panelWidth * steps.count, height, 0)
    let cg = NSGraphicsContext.current!.cgContext
    Journey(cg, steps).draw(steps)
    for (i, step) in steps.enumerated() {
      cg.saveGState()
      cg.translateBy(x: CGFloat(panelWidth * i), y: 0)
      stepCopy(step, i, steps)
      cg.restoreGState()
    }
  }
}

// Use an explicit raster scale even on a headless or non-Retina Mac.
func raster(_ w: Int, _ h: Int, _ scale: Int = 1, draw: () -> Void) -> NSBitmapImageRep {
  let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: w * scale, pixelsHigh: h * scale, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  let graphics = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = graphics
  graphics.cgContext.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
  graphics.imageInterpolation = .high
  draw()
  graphics.flushGraphics()
  NSGraphicsContext.restoreGraphicsState()
  return rep
}
// Articles use the same palette, typography, diagram grammar and path geometry
// as posts. Their illustrations are redrawn on landscape canvases.
struct ArticleArtwork: Decodable {
    struct Cover: Decodable {
        let title: [String]
        let subtitle: String
        let labels: [String]?
    }
    struct Figure: Decodable {
        let title, caption: String
        let diagram: Diagram
    }
    let cover: Cover?
    let figures: [Figure]
}
func articleCover(_ cover: ArticleArtwork.Cover) {
    guard cover.title.count == 2 else { fail("expected two cover title lines") }
    let paper = Paper(nil, 1)
    box(0, 0, 1080, 432, folio ? paper.base : bg)
    text(issue.author, 60, 50, 446, 27, bold, ink)
    end(issue.series, 1020, 50, 465, 26, regular, accent)
    line(60, 88, 1020, 88, rule, 1.5)
    let width = cover.labels == nil && !dark && !folio ? 950 : 592
    for j in 0...1 {
        text(cover.title[j], 56, 157 + j * 96, width, 81, display, j == 0 ? ink : accent, 0, 37)
    }
    if panorama {
        let cg = NSGraphicsContext.current!.cgContext
        let frames = ["tree", "vortex", "roots"].map { name in
            Step(scene: name, lead: "", action: "", title: [], points: [], to: name == "vortex" ? 1 : nil,
                 walkerX: nil, pose: nil, source: nil, short: nil)
        }
        cg.saveGState()
        cg.translateBy(x: 652, y: CGFloat(height - 78))
        cg.scaleBy(x: 0.16, y: 0.16)
        cg.translateBy(x: 0, y: -CGFloat(height))
        Journey(cg, frames).draw(frames)
        cg.restoreGState()
    } else if dark || folio {
        let portrait = folio ? NSImage(contentsOf: assets.appendingPathComponent("folio-reader.png")) : ad
        guard let portrait else { fail("missing cover portrait") }
        let crop = NSRect(x: 0, y: portrait.size.height * 0.31, width: portrait.size.width, height: portrait.size.height * 0.69)
        let w = Int(crop.width / crop.height * 229)
        portrait.draw(in: bounds(845-w/2, 99, w, 229), from: crop, operation: folio ? .multiply : .sourceOver, fraction: 1)
    } else if let labels = cover.labels {
        guard labels.count == 3 else { fail("expected three short cover labels") }
        line(688, 145, 688, 277, muted)
        line(645, 211, 688, 211, muted)
        for (j, label) in labels.enumerated() {
            let y = 145 + j * 66
            arrow(688, y, 753, y, muted)
            node(label, 767, y, 239, 52)
        }
    }
    line(60, 329, 1020, 329, rule, 1.5)
    if folio { mark(cover.subtitle, 66, 375, 942, 35, 25) }
    else { text(cover.subtitle, 61, 375, 960, 34, regular, ink) }
}

func articleFigure(_ f: ArticleArtwork.Figure, _ i: Int) {
    let paper = Paper(nil, i)
    box(0, 0, 1080, 570, folio ? paper.base : bg)
    text(num(i), 59, 67, 88, 52, number, folio ? paper.digit : accent)
    text(f.title, 155, 67, 862, 50, display, ink, 0, 34)
    line(60, 121, 1020, 121, rule, 2)
    diagram(f.diagram, panorama ? 280 : 296)
    if panorama {
        // Carry the progress line through the article illustrations in reading order.
        let cg = NSGraphicsContext.current!.cgContext
        let route = Journey(cg, levels: (0...count).map { Double($0) / Double(count) })
        // Map every segment into the same 36-point band.
        let points = (0...192).map { j -> CGPoint in
            let x = Double(j * 4)
            return CGPoint(x: x * 1080 / 768, y: Double(height - 477) + 36 * (1180 - route.ground(i-1,x)) / 604)
        }
        route.poly(points, 2.5, 1, glow: true)
        let position = points[148]
        cg.saveGState()
        cg.translateBy(x: position.x, y: position.y)
        cg.scaleBy(x: 0.44, y: -0.44)
        route.walker(0, 0, i == count ? "stand" : "walk")
        cg.restoreGState()
    } else { line(60, 468, 1020, 468, rule, 1.5) }
    if folio { mark(f.caption, 66, 518, 940, 33, 24) }
    else { center(f.caption, 540, 520, 952, 32, regular, ink, 24) }
}
func renderArticle(_ art: ArticleArtwork) throws {
    var images: [(String, Data)] = []
    for i in 0...art.figures.count {
        if i == 0 && art.cover == nil { continue }
        context = "article artwork " + num(i)
        let h = i == 0 ? 432 : 570
        let rep = raster(1080, h, 2) {
            NSGraphicsContext.current!.cgContext.translateBy(x: 0, y: CGFloat(h - height))
            if i == 0 { articleCover(art.cover!) } else { articleFigure(art.figures[i-1], i) }
        }
        guard let png = rep.representation(using: .png, properties: [:]) else { fail("PNG encoding failed") }
        images.append((num(i) + ".png", png))
    }
    try fm.createDirectory(at: out, withIntermediateDirectories: true)
    for (name, png) in images { try png.write(to: out.appendingPathComponent(name)) }
}

func render() throws {
  if let art = issue.artwork { return try renderArticle(art) }
  // Validate the entire layout before touching the output directory.
  let canvas = issue.steps.map(wideCanvas)
  let master = canvas?.cgImage
  let indices = (folio || panorama ? 1 : 0)...count
  let files = indices.map { num($0) + ".png" }
  let pngs: [Data] = indices.map { i in
    context = "page " + num(i)
    return autoreleasepool {
      if panorama {
        let region = CGRect(x: (i - 1) * panelWidth * 2, y: 0, width: panelWidth * 2, height: height * 2)
        guard let slice = master?.cropping(to: region),
          let png = NSBitmapImageRep(cgImage: slice).representation(using: .png, properties: [:])
        else { fail("panorama slice failed") }
        return png
      }
      let rep = raster(1080, height, folio ? 1 : 2) {
        if let sheets = issue.sheets {
          sheet(sheets[i - 1], i)
        } else if let deck {
          if folio {
            longCard(pages[i - 1], i, deck)
          } else {
            box(0, 0, 1080, height, bg)
            if i == 0 { cover(deck) } else { page(pages[i - 1], i, deck) }
          }
        }
      }
      guard let png = rep.representation(using: .png, properties: [:]) else { fail("PNG encoding failed") }
      return png
    }
  }
  context = "export"
  let parent = out.deletingLastPathComponent()
  try fm.createDirectory(at: parent, withIntermediateDirectories: true)
  let build = parent.appendingPathComponent(".ad-x-" + UUID().uuidString)
  let images = build.appendingPathComponent("images")
  try fm.createDirectory(at: images, withIntermediateDirectories: true)
  defer { try? fm.removeItem(at: build) }
  for i in files.indices { try pngs[i].write(to: images.appendingPathComponent(files[i])) }
  let preview: NSBitmapImageRep
  if let canvas, let master {
    guard let png = canvas.representation(using: .png, properties: [:]) else { fail("master PNG encoding failed") }
    try png.write(to: build.appendingPathComponent("panorama.png"))
    preview = raster(384 * count, 1024) {
      NSGraphicsContext.current!.cgContext.draw(master, in: CGRect(x: 0, y: 0, width: 384 * count, height: 1024))
    }
  } else {
    let columns = min(4, files.count)
    let rows = (files.count + columns - 1) / columns
    let stride = height * 2 / 5 + 8
    preview = raster(columns * 440, rows * stride) {
      color(0x444447).setFill()
      NSBezierPath(rect: NSRect(x: 0, y: 0, width: columns * 440, height: rows * stride)).fill()
      for (i, f) in files.enumerated() {
        autoreleasepool {
          NSImage(contentsOf: images.appendingPathComponent(f))?.draw(
            in: NSRect(
              x: i % columns * 440 + 4, y: (rows - 1 - i / columns) * stride + 4, width: 432, height: stride - 8))
        }
      }
    }
  }
  try preview.representation(using: .jpeg, properties: [.compressionFactor: 0.94])!.write(
    to: build.appendingPathComponent("preview.jpg"))
  try issue.post.write(to: build.appendingPathComponent("post.txt"), atomically: true, encoding: .utf8)
  if let reply = issue.reply, nonempty(reply) {
    try reply.write(to: build.appendingPathComponent("reply.txt"), atomically: true, encoding: .utf8)
  }
  let zip = Process()
  zip.currentDirectoryURL = images
  zip.executableURL = URL(fileURLWithPath: "/usr/bin/zip")
  zip.arguments = ["-q", "-0", "../images.zip"] + files
  try zip.run()
  zip.waitUntilExit()
  guard zip.terminationStatus == 0 else { throw CocoaError(.fileWriteUnknown) }
  try fm.moveItem(at: build, to: out)
  print(
    "\(theme): \(files.count) × \(panorama ? "1536×4096" : (folio ? "1080×3200" : "2160×2700")) PNG | \(out.path)")
}
do { try render() } catch { fail("\(error)") }