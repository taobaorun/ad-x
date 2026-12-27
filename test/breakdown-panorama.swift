// Run from the native renderer test. Decode each actual upload, compare it
// to the master, and check that the bright path meets across every seam.
import AppKit

let output = URL(fileURLWithPath: CommandLine.arguments[1])
let levels = CommandLine.arguments.dropFirst(2).map { Double($0)! }
let w = 1536, h = 4096
func image(_ name: String, _ width: Int) -> NSBitmapImageRep {
    let rep = NSBitmapImageRep(data: try! Data(contentsOf: output.appendingPathComponent(name)))!
    precondition(rep.pixelsWide == width && rep.pixelsHigh == h)
    precondition(rep.bitsPerSample == 8 && !rep.isPlanar)
    return rep
}
let master = image("panorama.png", w * (levels.count + 1))
let bytes = master.bitsPerPixel / 8
for i in 0...levels.count {
    autoreleasepool {
        let file = String(format: "images/%02d.png", i + 1)
        let slice = image(file, w)
        precondition(master.bitsPerPixel == slice.bitsPerPixel && master.bitmapFormat == slice.bitmapFormat)
        for y in 0..<h {
            let src = master.bitmapData! + master.bytesPerRow * y + i * w * bytes
            let dst = slice.bitmapData! + slice.bytesPerRow * y
            precondition(memcmp(src, dst, w * bytes) == 0, "wrong crop or order at \(file), row \(y)")
        }
    }
}
for (i, level) in levels.enumerated() {
    let x = (i + 1) * w
    let expected = Int((2360 - 1208 * level).rounded())
    var bright = [Int]()
    for y in 850...2500 {
        let row = master.bitmapData! + master.bytesPerRow * y
        let left = row + (x - 1) * bytes
        let right = row + x * bytes
        precondition(memcmp(left, right, bytes) == 0, "discontinuity at seam \(i + 1), row \(y)")
        if right.pointee > 230 { bright.append(y) }
    }
    precondition((7...9).contains(bright.count) && bright.contains(expected), "missing path at seam \(i + 1)")
    print("seam \(i + 1) at y=\(expected), \(bright.count) bright rows")
}
