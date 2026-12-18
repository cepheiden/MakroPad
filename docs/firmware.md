# Optional RGB firmware for the CH552G

[Back to the app](../README.md) · [Firmware internals in German](../firmware/README.md) · [Reference board photos](https://github.com/denniswjpg/padkit/blob/cc10519289225cc314206a21d0d89b502a528bf8/docs/flashing.md)

**Flashing erases the factory application.** There is no stock backup here. A mismatch can leave keys, USB or LEDs unusable. If you need a guaranteed route back or cannot verify the wiring, keep the stock firmware. Using the editor or selecting an agent preset does not require a flash.

## 1. Identify the board

The tested board has a CH552G, a footprint marked SW2, six addressable GRB LEDs and a rotary encoder on the right. Verify the chip and wiring against [config.h](../firmware/include/config.h). USB ID `1189:8890` alone is insufficient.

| Function | CH552 pins on the tested board |
| --- | --- |
| Top row, left to right | P1.1, P1.7, P1.6 |
| Bottom row, left to right | P1.5, P1.4, P3.2 |
| Encoder A, B, push | P3.1, P3.0, P3.3 |
| LED data | P3.4 |

## 2. Choose a firmware image

**Option A · Ready-made image.** Download [MakroPad-RGB-1.02-CH552G.zip](https://github.com/cepheiden/MakroPad/releases/download/rgb-v1.02/MakroPad-RGB-1.02-CH552G.zip) and place the ZIP in the project root. With Homebrew available, run the following commands there. Stop on any checksum error.

```sh
brew install libusb
mkdir -p dist/firmware-starter
unzip -n MakroPad-RGB-1.02-CH552G.zip -d dist/firmware-starter
(cd dist/firmware-starter && shasum -a 256 -c SHA256SUMS)
image=dist/firmware-starter/MakroPad-RGB.bin
```

All layers boot with F13–F18 and volume down/up. Check existing system shortcuts before pressing these keys. A click mutes, a double-click changes layers. Firmware compilation is unnecessary with this ZIP. To reproduce it from source use `./firmware/build.sh --public` with SDCC 4.6.0 and Python 3. Proceed to step 3.

**Option B · Build your own startup bindings.**

Build the [Mac app](../README.md#build-and-open) and select a preset for each layer you want. Make a change to save a local draft. Review it carefully. This is the map the device will send after every power cycle. You can build with the pad disconnected.

From the project root, with Python 3 and Homebrew installed, run the following. The firmware was tested with SDCC 4.6.0.

```sh
brew install sdcc libusb
./firmware/build.sh
(cd dist/firmware && shasum -a 256 -c SHA256SUMS)
image=dist/firmware/MakroPad-RGB.bin
```

The build runs host tests and checks the actual image, including descriptors, endpoints and startup bindings. Nothing has been flashed yet. Keep the generated files private if they contain personal shortcuts.

## 3. Prepare the separate USB programmer on macOS

This example uses [PadKit's GPLv3 flasher](https://github.com/denniswjpg/padkit/tree/cc10519289225cc314206a21d0d89b502a528bf8/flasher), pinned to the board reference. The local build omits UART rates missing on macOS and adds a CH552 check before writing. It does not install a system service. Run it from the project root.

```sh
git clone https://github.com/denniswjpg/padkit.git target/isp-source
git -C target/isp-source checkout --detach cc10519289225cc314206a21d0d89b502a528bf8
src=target/isp-source/flasher
sed -e '/{ 460800,/,/{ 2000000,/d' \
    -e 's/read_chip_type(\&dev);/read_chip_type(\&dev); if (strcmp(dev.profile->name, "CH552")) errx(EXIT_FAILURE, "Expected CH552");/' \
    "$src/isp55e0.c" > target/isp-mac.c
grep 'Expected CH552' target/isp-mac.c
cc -O2 -I"$src" -I"$(brew --prefix libusb)/include" target/isp-mac.c \
   -L"$(brew --prefix libusb)/lib" -lusb-1.0 -o target/isp55e0
./target/isp55e0 -h
```

Confirm that the check appeared and the tool printed its help. Disconnect other WCH boards and pads. Quit MakroPad. The flasher selects the first matching bootloader.

## 4. Identify before writing

Unplug the pad before opening it. Compare the PCB with the [reference photos and SW2 instructions](https://github.com/denniswjpg/padkit/blob/cc10519289225cc314206a21d0d89b502a528bf8/docs/flashing.md). On the matching board, bridge only the two SW2 contacts while connecting USB and release after about a second. If the board differs or the contacts are unclear, stop. The bootloader window is short. Have the next command ready first.

```sh
./target/isp55e0
```

Proceed only if the result identifies a CH552 and a supported bootloader. This check can print the chip's serial identifier. Keep that output private. If the normal LEDs light immediately, the board may have skipped the bootloader.

## 5. Flash and verify

Keep the same terminal session and check that `echo "$image"` points to your chosen binary. The **next command erases the old firmware**. Re-enter bootloader mode as above, then run it once. Leave the USB cable connected through verification.

```sh
./target/isp55e0 -f "${image:?Choose the image in step 2 first}"
```

Look for `Firmware is good` before assuming success. If verification fails, stop and check the board, image and connection. After a successful verification, reconnect normally without bridging SW2. Run `dist/MakroPad.app/Contents/MacOS/makropad --check`. The app should report `Palette`. Check the six positions in a safe test window, both rotation directions, double-click switching and a six-second LED preview.

The reference unit was flashed with a local variant of this programmer that also matched the physical USB port. The instructions above use a separate simplified build. Do not have a second bootloader connected.

## 6. Everyday changes

Open **LED-Farben** to save colors. They survive a power cycle. **Alle Profile senden …** updates the keymap in RAM until the next power cycle. Re-send it as needed. Only rebuild and flash again if you want to replace the compiled boot map. The agent presets do not submit text or change permission settings.
