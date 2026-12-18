use rusb::{Device, Direction, GlobalContext, TransferType};
#[cfg(not(feature = "smoke-test"))]
use std::time::Duration;

const OUT: u8 = 0x02;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Firmware {
    Stock,
    Rgb,
    Palette,
}

fn identify(version: rusb::Version, size: u16) -> Option<Firmware> {
    match (version, size) {
        (rusb::Version(1, 0, 1), 32) => Some(Firmware::Rgb),
        (rusb::Version(1, 0, 2), 32) => Some(Firmware::Palette),
        (_, 64) => Some(Firmware::Stock),
        _ => None,
    }
}

fn find_pad() -> Result<(Device<GlobalContext>, u8, Firmware), String> {
    let devices = rusb::devices().map_err(|e| format!("USB-Fehler: {e}"))?;
    let mut pads = devices.iter().filter(|d| {
        d.device_descriptor()
            .is_ok_and(|desc| (desc.vendor_id(), desc.product_id()) == (0x1189, 0x8890))
    });
    let device = pads.next().ok_or("Kein Pad verbunden")?;
    if pads.next().is_some() {
        return Err("Bitte nur ein Makro-Pad anschließen.".into());
    }
    let version = device
        .device_descriptor()
        .map_err(|e| e.to_string())?
        .device_version();
    let config = device
        .config_descriptor(0)
        .map_err(|e| format!("USB-Konfiguration: {e}"))?;
    for interface in config.interfaces() {
        for desc in interface.descriptors() {
            if desc.setting_number() == 0
                && (
                    desc.class_code(),
                    desc.sub_class_code(),
                    desc.protocol_code(),
                ) == (3, 0, 0)
                && let Some(ep) = desc.endpoint_descriptors().find(|ep| {
                    ep.address() == OUT
                        && ep.direction() == Direction::Out
                        && ep.transfer_type() == TransferType::Interrupt
                })
                && let Some(fw) = identify(version, ep.max_packet_size())
            {
                return Ok((device, interface.number(), fw));
            }
        }
    }
    Err("Keine passende USB-Schnittstelle für dieses Pad.".into())
}

#[cfg(not(feature = "smoke-test"))]
pub fn status() -> Result<Firmware, String> {
    find_pad().map(|(_, _, fw)| fw)
}

// On macOS hidapi attaches the process-wide IOHIDManager to the first
// caller's CFRunLoop. Keep that thread alive across window and lock events.
// Queue whole transactions so frames and their acknowledgments stay together.
fn usb_job<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    use std::sync::{OnceLock, mpsc};
    type Job = Box<dyn FnOnce() + Send>;
    static QUEUE: OnceLock<mpsc::Sender<Job>> = OnceLock::new();
    let queue = QUEUE.get_or_init(|| {
        let (tx, rx) = mpsc::channel::<Job>();
        std::thread::Builder::new()
            .name("MakroPad USB".into())
            .spawn(move || {
                for task in rx {
                    objc2::rc::autoreleasepool(|_| task());
                }
            })
            .expect("USB-Thread konnte nicht starten");
        tx
    });
    let (tx, rx) = mpsc::sync_channel(1);
    queue
        .send(Box::new(move || {
            let _ = tx.send(job());
        }))
        .map_err(|_| "USB-Thread nicht verfügbar.")?;
    rx.recv().map_err(|_| "USB-Thread beendet.")?
}

// IOHID owns the bidirectional interface on macOS. Match only the
// configuration collection, never the keyboard, mouse or media controls.
fn open_rgb() -> Result<hidapi::HidDevice, String> {
    let api = hidapi::HidApi::new().map_err(|e| e.to_string())?;
    let mut matches = api.device_list().filter(|d| {
        d.vendor_id() == 0x1189
            && d.product_id() == 0x8890
            && d.usage_page() == 0xff60
            && d.usage() == 0x61
            && d.product_string() == Some("MakroPad RGB")
    });
    let config = matches
        .next()
        .ok_or("RGB-Konfigurationsschnittstelle nicht gefunden.")?;
    if matches.next().is_some() {
        return Err("Bitte nur ein RGB-Pad anschließen.".into());
    }
    config
        .open_device(&api)
        .map_err(|e| format!("RGB-Zugriff über HID fehlgeschlagen: {e}"))
}

pub fn check_access() -> Result<(), String> {
    let (device, interface, fw) = find_pad()?;
    println!("1189:8890 · {fw:?} · Interface {interface} · Interrupt OUT 0x02");
    if fw != Firmware::Stock {
        usb_job(|| open_rgb().map(drop))?;
        println!("RGB-HID-Zugriff möglich. Keine Daten gesendet.");
        return Ok(());
    }
    let handle = device.open().map_err(|e| e.to_string())?;
    handle
        .claim_interface(interface)
        .map_err(|e| e.to_string())?;
    handle
        .release_interface(interface)
        .map_err(|e| e.to_string())?;
    println!("USB-Zugriff möglich. Keine Daten gesendet.");
    Ok(())
}

#[cfg(feature = "smoke-test")]
pub fn write(reports: &[crate::protocol::Report]) -> Result<(), String> {
    if reports == crate::protocol::led(true)
        || reports == crate::protocol::led(false)
        || reports
            == crate::protocol::encode(
                0,
                &std::array::from_fn(|i| (i == 7).then(crate::protocol::trigger)),
            )
            .unwrap()
        || (reports.len() > 5 && reports.iter().all(|r| r[1] != 14 && r[2] != 0x21))
    {
        return Ok(());
    }
    if reports.len() == 5 && reports[3][0..7] == [3, 14, 0x21, 1, 1, 8, 29] {
        println!("Mock USB: only knob press, layer 2, German Cmd-Y");
        Ok(())
    } else {
        Err("Unexpected report".into())
    }
}

#[cfg(not(feature = "smoke-test"))]
pub fn write(reports: &[crate::protocol::Report]) -> Result<(), String> {
    let reports = reports.to_vec();
    usb_job(move || transfer_stock(&reports))
}

#[cfg(feature = "smoke-test")]
pub fn sync_rgb(frames: &[[u8; 32]; 12]) -> Result<(), String> {
    assert_eq!(&frames[0][..4], b"MPR1");
    Ok(())
}

#[cfg(not(feature = "smoke-test"))]
pub fn sync_rgb(frames: &[[u8; 32]; 12]) -> Result<(), String> {
    let frames = *frames;
    usb_job(move || send_frames(&frames))
}

#[cfg(not(feature = "smoke-test"))]
fn send_frames(frames: &[[u8; 32]; 12]) -> Result<(), String> {
    if status()? == Firmware::Stock {
        return Err("RGB-Pad nicht verfügbar.".into());
    }
    let device = open_rgb()?;
    // hidapi strips the zero report ID before sending the 32-byte payload.
    let mut report = [0; 33];
    for (i, frame) in frames.iter().enumerate() {
        report[1..].copy_from_slice(frame);
        let sent = device
            .write(&report)
            .map_err(|e| format!("RGB-Paket {} von 12 fehlgeschlagen: {e}", i + 1))?;
        if sent != report.len() {
            return Err("Unvollständige Übertragung. Bitte alle Profile erneut senden.".into());
        }
    }
    Ok(())
}

#[cfg(not(feature = "smoke-test"))]
fn transfer_stock(reports: &[crate::protocol::Report]) -> Result<(), String> {
    let (device, interface, fw) = find_pad()?;
    if fw != Firmware::Stock {
        return Err("Pad wurde gewechselt. Bitte erneut prüfen.".into());
    }
    let handle = device
        .open()
        .map_err(|e| format!("Pad lässt sich nicht öffnen: {e}"))?;
    handle.claim_interface(interface).map_err(|e| format!("USB-Zugriff fehlgeschlagen ({e}). Andere Konfigurationstools schließen und das Pad neu verbinden."))?;
    for (i, packet) in reports.iter().enumerate() {
        let error = match handle.write_interrupt(OUT, packet, Duration::from_millis(750)) {
            Ok(64) => continue,
            Ok(_) => "Unvollständiges Paket".into(),
            Err(e) => e.to_string(),
        };
        return Err(format!(
            "Übertragung bei Paket {} von {} abgebrochen ({error}). Änderungen können teilweise gespeichert sein.",
            i + 1,
            reports.len()
        ));
    }
    Ok(())
}

pub type Palette = [[u8; 3]; 6];

#[derive(serde::Deserialize, Debug, Copy, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
#[repr(u8)]
pub enum ColorOp {
    Read,
    Save,
    Preview,
    End,
}

#[cfg(not(feature = "smoke-test"))]
pub fn colors(op: ColorOp, layer: u8, row: Palette) -> Result<Palette, String> {
    usb_job(move || exchange_colors(op, layer, row))
}

#[cfg(not(feature = "smoke-test"))]
fn exchange_colors(op: ColorOp, layer: u8, row: Palette) -> Result<Palette, String> {
    use std::sync::atomic::{AtomicU32, Ordering};
    static NEXT: AtomicU32 = AtomicU32::new(1);
    if layer > 2 || status()? != Firmware::Palette {
        return Err("Pad mit einstellbaren LEDs nicht gefunden.".into());
    }
    let device = open_rgb()?;
    let mut report = [0u8; 33];
    let frame = &mut report[1..];
    frame[..4].copy_from_slice(b"MPC2");
    frame[4] = op as u8;
    frame[5] = layer;
    frame[6..24].copy_from_slice(row.as_flattened());
    frame[26..30].copy_from_slice(&NEXT.fetch_add(1, Ordering::Relaxed).to_le_bytes());
    frame[31] = frame[..31].iter().fold(0, |x, b| x ^ b);
    if device.write(&report).map_err(|e| e.to_string())? != report.len() {
        return Err("Farbübertragung unvollständig.".into());
    }
    for _ in 0..4 {
        let mut buf = [0u8; 64];
        let count = device
            .read_timeout(&mut buf, 1100)
            .map_err(|e| e.to_string())?;
        if count == 0 {
            break;
        }
        let reply = match count {
            32 => &buf[..32],
            33 if buf[0] == 0 => &buf[1..33],
            _ => continue,
        };
        if reply[..6] != report[1..7]
            || reply[26..31] != report[27..32]
            || reply.iter().fold(0, |x, b| x ^ b) != 0
        {
            continue;
        }
        if reply[25] != 0 || (op == ColorOp::Save && reply[6..24] != *row.as_flattened()) {
            return Err("Das Pad konnte die Farben nicht speichern.".into());
        }
        let mut colors = [[0; 3]; 6];
        colors.as_flattened_mut().copy_from_slice(&reply[6..24]);
        return Ok(colors);
    }
    Err("Keine Bestätigung vom Pad. Bitte erneut verbinden.".into())
}

#[cfg(feature = "smoke-test")]
pub fn colors(op: ColorOp, layer: u8, row: Palette) -> Result<Palette, String> {
    static MOCK: std::sync::Mutex<[Palette; 3]> =
        std::sync::Mutex::new([[[0, 0, 255]; 6], [[255, 0, 0]; 6], [[255; 3]; 6]]);
    let mut m = MOCK.lock().unwrap();
    let dest = m.get_mut(layer as usize).ok_or("Ebene")?;
    if op == ColorOp::Save {
        *dest = row;
    }
    Ok(if op == ColorOp::Preview { row } else { *dest })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn usb_thread_outlives_callers() {
        let caller = || {
            std::thread::spawn(|| usb_job(|| Ok(std::thread::current().id())))
                .join()
                .unwrap()
                .unwrap()
        };
        let first = caller();
        assert_eq!(first, caller());
        assert_ne!(first, std::thread::current().id());
    }

    #[test]
    fn separate_usb_protocols() {
        let v = rusb::Version::from_bcd(0x0101);
        assert_eq!(identify(v, 32), Some(Firmware::Rgb));
        assert_eq!(
            identify(rusb::Version::from_bcd(0x0102), 32),
            Some(Firmware::Palette)
        );
        assert_eq!(
            identify(rusb::Version::from_bcd(0), 64),
            Some(Firmware::Stock)
        );
        assert_eq!(identify(rusb::Version::from_bcd(0x0200), 32), None);
    }
}
