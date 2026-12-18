#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --locked --release
app=dist/MakroPad.app
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" target/MakroPad.iconset
if [[ ! -f target/MakroPad.icns || packaging/Icon.swift -nt target/MakroPad.icns ]]; then
    swift packaging/Icon.swift target/MakroPad.iconset
    iconutil -c icns target/MakroPad.iconset -o target/MakroPad.icns
fi
cp target/MakroPad.icns LICENSE LICENSE-ch57x "$app/Contents/Resources/"
cp packaging/Info.plist "$app/Contents/"
cp target/release/makropad "$app/Contents/MacOS/"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "$app"
