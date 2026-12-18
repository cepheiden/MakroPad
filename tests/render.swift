// Render sample profiles in the real WebKit UI. No hardware or user data needed.
import WebKit
import AppKit

func read(_ path: String) throws -> String {
    try String(contentsOfFile: path, encoding: .utf8)
}
let app = NSApplication.shared
let catalog = try read("ui/locales.json")
let lang = CommandLine.arguments.dropFirst().first ?? "de"
guard let locales = try JSONSerialization.jsonObject(with: Data(catalog.utf8)) as? [String:Any],
      locales[lang] != nil else { fatalError("Unknown language") }
let destination = URL(fileURLWithPath: "target/screenshots", isDirectory: true)
    .appendingPathComponent(lang, isDirectory: true)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
let script = try "window.ipc = {postMessage: () => {}};\n" + read("ui/app.js") + """

receive('loaded', null);
receive('runtime', {enabled: false, registered: false, active: 0});
receive('rgb', true);
receive('status', null);
receive('lockSetting', true);
receive('saved', null);
supportsColors = true;
draft.agents = [null, 'Claude', 'Codex'];
draft.layers[1] = presets['Claude Code CLI']();
draft.layers[2] = presets['Codex CLI']();
savedRows[0] = Array(6).fill([166,64,255]);
savedRows[1] = Array(6).fill([255,32,48]);
savedRows[2] = Array(6).fill([0,127,255]);
render();
"""
let html = try read("ui/index.html")
    .replacingOccurrences(of: "/*STYLES*/", with: read("ui/app.css"))
    .replacingOccurrences(of: "/*SCRIPT*/", with: script)
    .replacingOccurrences(of: "/*CATALOG*/", with: catalog)
    .replacingOccurrences(of: "/*LOCALE*/", with: lang)
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1000, height: 640))
class Test: NSObject, WKNavigationDelegate {
    let scenes = [
        ("editor", "render()"),
        ("claude", "draft.layer = 1; choose(4)"),
        ("codex", "draft.layer = 2; choose(4)"),
        ("colors", """
        draft.layer = 0; choose(0);
        colorEditor(0, [[255,32,48],[52,255,96],[0,127,255],[255,218,0],[255,41,179],[0,244,221]]);
        document.activeElement.blur();
        """)
    ]
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        capture(0)
    }
    func capture(_ i: Int) {
        guard i < scenes.count else { exit(0) }
        let (name, action) = scenes[i]
        view.evaluateJavaScript(action) { _, error in
            if let error { print(error); exit(1) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                let cfg = WKSnapshotConfiguration()
                cfg.snapshotWidth = 2000
                view.takeSnapshot(with: cfg) { image, error in
                    guard let image else { print(String(describing: error)); exit(1) }
                    let data = NSBitmapImageRep(data: image.tiffRepresentation!)!
                        .representation(using: .png, properties: [:])!
                    try! data.write(to: destination.appendingPathComponent(name + ".png"))
                    self.capture(i + 1)
                }
            }
        }
    }
}
let test = Test()
view.navigationDelegate = test
view.loadHTMLString(html, baseURL: nil)
DispatchQueue.main.asyncAfter(deadline: .now() + 15) { exit(2) }
app.run()
