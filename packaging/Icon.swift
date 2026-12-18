import AppKit

let dir = URL(fileURLWithPath: CommandLine.arguments[1])
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let n = size * scale
        let image = NSImage(size: NSSize(width: n, height: n))
        image.lockFocus()
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.scaleBy(x: CGFloat(n)/1024, y: CGFloat(n)/1024)
        func tile(_ x: Int,_ y: Int,_ s: Int,_ r: Int,_ top: String,_ bottom: String) {
            func color(_ hex: String) -> NSColor {
                let rgb = UInt32(hex,radix: 16)!
                return NSColor(srgbRed: CGFloat(rgb >> 16)/255, green: CGFloat((rgb >> 8) & 255)/255, blue: CGFloat(rgb & 255)/255, alpha: 1)
            }
            let path = NSBezierPath(roundedRect: NSRect(x:x,y:y,width:s,height:s), xRadius:CGFloat(r), yRadius:CGFloat(r))
            ctx.saveGState()
            ctx.setShadow(offset: CGSize(width:0,height:-12),blur:20,color:NSColor(white:0,alpha:0.3).cgColor)
            color(bottom).setFill()
            path.fill()
            ctx.restoreGState()
            NSGradient(starting:color(bottom),ending:color(top))!.draw(in:path,angle:90)
        }
        tile(100,100,824,188,"2A514C","112C2D")
        for (x,y) in [(243,240),(243,540),(543,240)] {
            tile(x,y,238,54,"FFFFFF","ABBEBB")
            tile(x,y+15,238,54,"FFFFFF","E2EFEC")
        }
        tile(543,540,238,119,"57F0B6","1B936D")
        tile(543,555,238,119,"ACFFDC","61D4AC")
        image.unlockFocus()
        let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
        let name = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
        try rep.representation(using: .png, properties: [:])!.write(to:dir.appendingPathComponent(name))
    }
}
