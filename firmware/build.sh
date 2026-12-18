#!/bin/bash
# Offline-only compiler and host tests. No USB operations.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  --public)
    # This build never runs the Mac app or reads a personal draft.
    mkdir -p target/rgb-public dist/firmware-public
    cp firmware/public-profiles.h target/rgb-public/profiles.h
    cd target/rgb-public
    out=../../dist/firmware-public
    ;;
  "")
    cargo build --locked --release
    mkdir -p target/rgb dist/firmware
    target/release/makropad --export-rgb > target/rgb/profiles.h
    cd target/rgb
    out=../../dist/firmware
    ;;
  *) echo "Usage: $0 [--public]" >&2; exit 2 ;;
esac
src=../../firmware
flags=(-mmcs51 --model-small --no-xinit-opt --xram-size 0x300 --xram-loc 0x100 --code-size 0x3800 -I. -I"$src/include" -DFREQ_SYS=16000000)
objects=()
for file in "$src"/main.c "$src"/include/*.c; do
  sdcc -c "${flags[@]}" "$file"
  objects+=("$(basename "$file" .c).rel")
done
sdcc "${objects[@]}" "${flags[@]}" -o MakroPad-RGB.ihx
makebin -p -s 14336 MakroPad-RGB.ihx MakroPad-RGB.bin
grep -E 'Stack starts|EXTERNAL RAM|ROM/EPROM' MakroPad-RGB.mem
cc -std=c11 -Wall -Wextra -Werror -I. "$src"/test.c -o host-test
./host-test
python3 "$src"/verify.py "$@"
cp MakroPad-RGB.bin MakroPad-RGB.ihx "$out/"
cp "$src"/{README.md,ATTRIBUTION.md,LICENSE} "$out/"
cd "$out"
shasum -a 256 MakroPad-RGB.bin MakroPad-RGB.ihx > SHA256SUMS
shasum -a 256 -c SHA256SUMS
