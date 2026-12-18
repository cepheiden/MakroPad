// Use CoreAudio directly so short presses require no keyboard monitoring or automation access.
use std::ffi::c_void;

#[repr(C)]
struct Address {
    selector: u32,
    scope: u32,
    element: u32,
}
#[link(name = "CoreAudio", kind = "framework")]
unsafe extern "C" {
    fn AudioObjectGetPropertyData(
        id: u32,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
        result: *mut c_void,
    ) -> i32;
    fn AudioObjectSetPropertyData(
        id: u32,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: u32,
        value: *const u32,
    ) -> i32;
}

fn read(id: u32, property: &Address) -> Result<u32, String> {
    let mut result = 0u32;
    let mut size = 4;
    // Both queried properties have a single UInt32 value and no qualifier.
    let status = unsafe {
        AudioObjectGetPropertyData(
            id,
            property,
            0,
            std::ptr::null(),
            &mut size,
            std::ptr::from_mut(&mut result).cast(),
        )
    };
    if status == 0 && size == 4 {
        Ok(result)
    } else {
        Err("Der Audioausgang unterstützt keine Stummschaltung.".into())
    }
}
fn output_device() -> Result<u32, String> {
    read(
        1,
        &Address {
            selector: u32::from_be_bytes(*b"dOut"),
            scope: u32::from_be_bytes(*b"glob"),
            element: 0,
        },
    )
}
fn native_mute(output: u32) -> Result<(), String> {
    let prop = Address {
        selector: u32::from_be_bytes(*b"mute"),
        scope: u32::from_be_bytes(*b"outp"),
        element: 0,
    };
    let value = u32::from(read(output, &prop)? == 0);
    // The local UInt32 remains alive for this synchronous CoreAudio call.
    if unsafe { AudioObjectSetPropertyData(output, &prop, 0, std::ptr::null(), 4, &value) } == 0 {
        Ok(())
    } else {
        Err("Stummschaltung am aktuellen Audioausgang fehlgeschlagen.".into())
    }
}

use core_foundation::{
    base::TCFType,
    string::{CFString, CFStringRef},
};
use std::{process::Command, sync::Mutex};

fn name(id: u32) -> Result<String, String> {
    let prop = Address {
        selector: u32::from_be_bytes(*b"lnam"),
        scope: u32::from_be_bytes(*b"glob"),
        element: 0,
    };
    let mut name: CFStringRef = std::ptr::null();
    let mut size = std::mem::size_of::<CFStringRef>() as u32;
    // CoreAudio returns an owned CFString for kAudioObjectPropertyName.
    let status = unsafe {
        AudioObjectGetPropertyData(
            id,
            &prop,
            0,
            std::ptr::null(),
            &mut size,
            std::ptr::from_mut(&mut name).cast(),
        )
    };
    if status != 0 || name.is_null() {
        return Err("Audioausgang unbekannt.".into());
    }
    let name = unsafe { CFString::wrap_under_create_rule(name) }.to_string();
    if name.trim().is_empty() {
        return Err("Audioausgang ohne Namen.".into());
    }
    Ok(name)
}

fn better_display(display: &str, operation: &str, parameter: &str) -> Result<String, String> {
    let error = "BetterDisplay kann die Lautstärke dieses Ausgangs nicht steuern.";
    let result = Command::new("/Applications/BetterDisplay.app/Contents/MacOS/BetterDisplay")
        .args([operation, &format!("-name={display}"), parameter])
        .output()
        .map_err(|_| error)?;
    if !result.status.success() {
        return Err(error.into());
    }
    Ok(String::from_utf8_lossy(&result.stdout).trim().to_owned())
}
fn monitor_level(display: &str) -> Result<f32, String> {
    better_display(display, "get", "-volume")?
        .parse::<f32>()
        .ok()
        .filter(|v| (0.0..=1.0).contains(v))
        .ok_or("Ungültige Monitorlautstärke.".into())
}
pub fn check() {
    if let Ok(output) = output_device()
        && let Ok(display) = name(output)
    {
        println!("Audio: {display}");
        if read(
            output,
            &Address {
                selector: u32::from_be_bytes(*b"mute"),
                scope: u32::from_be_bytes(*b"outp"),
                element: 0,
            },
        )
        .is_err()
        {
            println!("BetterDisplay-Lautstärke: {:?}", monitor_level(&display));
        }
    }
}

pub fn mute() -> Result<(), String> {
    let output = output_device()?;
    if native_mute(output).is_ok() {
        return Ok(());
    }
    let display = name(output)?;
    if better_display(&display, "get", "-mute").is_ok() {
        return better_display(&display, "toggle", "-mute").map(|_| ());
    }
    // Some DisplayPort monitors expose only volume. Restore only our own saved level.
    static PREVIOUS: Mutex<Option<(String, f32)>> = Mutex::new(None);
    let mut previous = PREVIOUS.lock().map_err(|_| "Audiofehler")?;
    let level = monitor_level(&display)?;
    if level > 0.0 {
        better_display(&display, "set", "-volume=0")?;
        *previous = Some((display, level));
    } else if let Some((id, v)) = previous.as_ref()
        && id == &display
    {
        better_display(&display, "set", &format!("-volume={v}"))?;
        *previous = None;
    } else {
        return Err("Lautstärke ist bereits null. Drehe den Regler nach rechts.".into());
    }
    Ok(())
}
