# MakroPad for macOS

[Deutsche Anleitung](README.de.md) · [RGB firmware guide](docs/firmware.md) · [Claude Code layout](docs/images/claude.png) · [Codex layout](docs/images/codex.png)

A Rust menu bar app for a USB macropad with six keys and a rotary encoder. Pick a key, record a shortcut or build a sequence of up to five shortcuts. I use the knob to switch between three layers, with a different LED color for each layer.

![The MakroPad editor showing a six-key layout, three layers, a rotary encoder and a screen-lock switch](docs/images/editor.png)

**Language** · Use the globe at the top right to choose English, Deutsch, Español, Français, Italiano, Português or Türkçe. By default MakroPad uses the first supported language in your macOS preferences and falls back to English. Your selection is saved on this Mac and also updates the menu bar. Switching languages preserves your keymap, undo history and colors. Physical key labels still use German QWERTZ. Screenshots use the actual WebKit interface with sample data. The app works locally and sends USB HID reports. It does not need an AI account, an API key or a background service.

## Check your board first

Tested on **one CH552G board** with two rows of three keys, the knob on the right and USB ID `1189:8890`. Clones share that ID and can use different wiring. Record the current bindings before writing. The app cannot read back the original keymap.

| Feature | Supported stock firmware | MakroPad RGB 1.02 |
| --- | --- | --- |
| Key mapping | Select individual positions to overwrite | Send all three profiles to RAM |
| Double-click the knob | Optional Mac-side switching while the app runs | Switches layers on the pad |
| Lighting | Fixed effects and pulses | Six independent colors per layer |
| Lock the Mac | No automatic dimming | Optional lights off while the app runs |
| After unplugging | Device retains written bindings | Saved colors persist. Boot bindings come from the firmware build. |

Start with the app alone. **Flashing is optional and erases the original firmware.** There is no factory image in this repository. Read the [hardware and flashing guide](docs/firmware.md) before considering it.

For a **verified matching board only**, the [RGB 1.02 starter firmware](https://github.com/cepheiden/MakroPad/releases/tag/rgb-v1.02) is ready to flash. Its three layers start with F13–F18 and volume down/up. You can try other bindings from the app without reflashing. See the [installation steps and pin map](docs/firmware.md).

## Build and open

The Mac app is distributed as source. Use a Mac with Xcode Command Line Tools and [Rust](https://www.rust-lang.org/tools/install) installed. Tested on Apple silicon with Rust 1.94. The build signs the app locally. There is no Apple-notarized download.

```sh
git clone https://github.com/cepheiden/MakroPad.git
cd MakroPad
./build-app.sh
open dist/MakroPad.app
```

You can move the app to your Applications folder. To check the connected device without writing to it, run `dist/MakroPad.app/Contents/MacOS/makropad --check` before moving it.

1. Connect **one** pad. Pick a layer, then open **Presets**. Selecting a preset replaces that layer in the local draft. The undo arrow restores the previous draft.
2. Select a key or a turn direction. Use **Record shortcut** to record a shortcut. On stock firmware choose **Send to pad …**, check the selected positions and confirm. Start with one harmless shortcut.
3. On RGB firmware review all three layers before **Send all profiles …**. Blank positions on layer 2 inherit layer 1. Blank positions on layers 1 and 3 send nothing. A single knob click mutes. Double-click within 350 ms to cycle through the layers.
4. Close the window to leave the app in the menu bar. Click the six-square icon to reopen it. Quit with ⌘Q. After a restart, open the app again for Mac-side features.

## Coding agent presets

Choose **Claude Code CLI** or **Codex CLI** under **Presets**. These are keyboard shortcuts for a focused interactive terminal. They do not launch the CLI or submit prompts. Check terminal focus before using them. Custom bindings, terminal settings and open dialogs can change their effects.

| Key | Claude Code CLI | Codex CLI |
| --- | --- | --- |
| 1 · top left | Ctrl R · search history | Ctrl R · search history |
| 2 | Ctrl O · transcript | Ctrl T · transcript |
| 3 | Ctrl G · external editor | Ctrl G · external editor |
| 4 · bottom left | Ctrl V · attach clipboard image | Ctrl V · attach clipboard image |
| 5 | Ctrl T · task list | Ctrl O · copy last response |
| 6 | Esc · interrupt or dismiss | Esc · interrupt or dismiss |
| Turn left / right | ↑ / ↓ | ↑ / ↓ |

The rotary keys navigate history, multiline text or menus depending on focus. See [Anthropic's interactive mode guide](https://code.claude.com/docs/en/interactive-mode) and [OpenAI's Codex CLI 0.178.0 keymap](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/tui/src/keymap.rs).

![Codex CLI preset in the editor with Ctrl O selected](docs/images/codex.png)

## Per-key RGB and screen lock

On RGB 1.02 choose **LED colors**, select one key or **All 6 keys** and pick a color. **Preview** previews for six seconds. **Save to pad** saves the six colors for that layer. Black turns a key off.

**Turn off LEDs on lock** is enabled by default. Change it in the window or the menu bar. The app refreshes a temporary black preview every two seconds while locked and ends it on unlock. Switching layers while locked can briefly show the new color. This never saves black over your palette.

![Per-key RGB editor with six sample colors](docs/images/colors.png)

## Development

```sh
cargo test --release --locked
cargo clippy --release --all-targets --locked -- -D warnings
cargo run --release --features smoke-test --locked
swift tests/render.swift en
```

The smoke test uses a temporary draft and mock USB writes. Screenshots land in `target/screenshots/en/`. Replace `en` with `de`, `es`, `fr`, `it`, `pt` or `tr` to capture a different language. Normal preferences live in `~/Library/Application Support/MakroPad/`. Keep your local files, generated profiles and compiled firmware private if they contain personal shortcuts.

## Credits and licenses

- Mac app and UI — [MIT](LICENSE). The stock protocol follows [ch57x-keyboard-tool](https://docs.rs/crate/ch57x-keyboard-tool/1.8.0/source/src/keyboard/k8890.rs) by Mikhail Trishchenkov, [MIT notice](LICENSE-ch57x).
- Firmware — [CC BY-SA 3.0](firmware/LICENSE), adapted from [PadKit](https://github.com/denniswjpg/padkit) and Stefan Wagner's CH552 stack. See [attribution and changes](firmware/ATTRIBUTION.md).
