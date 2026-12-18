// The CH552's preview overrides only the LEDs. Refresh it before its six-second
// timeout and explicitly release it on unlock. Never write to DataFlash here.
use crate::usb::{self, ColorOp};
use core_foundation::{
    base::{CFType, TCFType},
    boolean::CFBoolean,
    dictionary::{CFDictionary, CFDictionaryRef},
    string::{CFString, CFStringRef},
};
use core_foundation_sys::notification_center::*;
use objc2::rc::autoreleasepool;
use objc2_foundation::{NSActivityOptions, NSProcessInfo, NSString};
use std::{
    ffi::c_void,
    sync::{
        OnceLock,
        atomic::{AtomicBool, Ordering},
        mpsc::{self, RecvTimeoutError, Sender},
    },
    time::Duration,
};

const REFRESH: Duration = Duration::from_secs(2);
static EVENTS: OnceLock<Sender<bool>> = OnceLock::new();
static ENABLED: AtomicBool = AtomicBool::new(false);
static LOCK: bool = true;
static UNLOCK: bool = false;

#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    fn CGSessionCopyCurrentDictionary() -> CFDictionaryRef;
}

// The flag is normally absent when unlocked. The distributed notifications
// cover subsequent transitions even when the editor window is hidden.
fn session_locked() -> bool {
    let raw = unsafe { CGSessionCopyCurrentDictionary() };
    if raw.is_null() {
        return false;
    }
    // The Copy function returns an owned CF dictionary of CF objects.
    let session: CFDictionary<CFString, CFType> =
        unsafe { CFDictionary::wrap_under_create_rule(raw) };
    session
        .find(CFString::new("CGSSessionScreenIsLocked"))
        .and_then(|v| v.downcast::<CFBoolean>())
        .is_some_and(bool::from)
}

extern "C" fn notify(
    _: CFNotificationCenterRef,
    observer: *mut c_void,
    _: CFStringRef,
    _: *const c_void,
    _: CFDictionaryRef,
) {
    if let Some(tx) = EVENTS.get() {
        let locked = observer.cast_const() == std::ptr::from_ref(&LOCK).cast();
        let _ = tx.send(locked && ENABLED.load(Ordering::Relaxed));
    }
}

// Both the distributed notification callback and preference changes run on
// the main thread. The worker receives only the desired LED override state.
pub fn set_enabled(enabled: bool) {
    ENABLED.store(enabled, Ordering::Relaxed);
    if let Some(tx) = EVENTS.get() {
        let _ = tx.send(enabled && session_locked());
    }
}

pub fn start(enabled: bool) {
    let (tx, rx) = mpsc::channel();
    if EVENTS.set(tx).is_err() {
        return;
    }
    // Register once on the native run loop. Both observer identities and the
    // callback channel live for the lifetime of the app.
    for (name, tag) in [
        ("com.apple.screenIsLocked", &LOCK),
        ("com.apple.screenIsUnlocked", &UNLOCK),
    ] {
        let name = CFString::new(name);
        unsafe {
            CFNotificationCenterAddObserver(
                CFNotificationCenterGetDistributedCenter(),
                std::ptr::from_ref(tag).cast(),
                notify,
                name.as_concrete_TypeRef(),
                std::ptr::null(),
                CFNotificationSuspensionBehaviorDeliverImmediately,
            );
        }
    }
    set_enabled(enabled);
    std::thread::spawn(move || {
        while let Ok(locked) = rx.recv() {
            if locked {
                autoreleasepool(|_| hold_dark(&rx, REFRESH, apply));
            }
        }
    });
}

fn hold_dark(
    rx: &mpsc::Receiver<bool>,
    refresh: Duration,
    mut command: impl FnMut(bool) -> Result<(), String>,
) {
    let info = NSProcessInfo::processInfo();
    let mut activity = None;
    loop {
        // Retry on disconnect, USB suspend or a transient error. The OS may
        // still put the Mac to sleep, which also suspends the pad's LEDs.
        let ok = autoreleasepool(|_| command(true)).is_ok();
        if ok && activity.is_none() {
            activity = Some(info.beginActivityWithOptions_reason(
                NSActivityOptions::UserInitiatedAllowingIdleSystemSleep,
                &NSString::from_str("MakroPad bei gesperrtem Mac dunkel halten"),
            ));
        }
        match rx.recv_timeout(refresh) {
            Ok(true) | Err(RecvTimeoutError::Timeout) => (),
            Ok(false) | Err(RecvTimeoutError::Disconnected) => break,
        }
    }
    if let Some(token) = activity {
        let _ = command(false);
        // The matching begin call above returned this token.
        unsafe { info.endActivity(&token) };
    }
}

fn apply(locked: bool) -> Result<(), String> {
    let op = if locked {
        ColorOp::Preview
    } else {
        ColorOp::End
    };
    usb::colors(op, 0, [[0; 3]; 6]).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn retries_then_restores_on_unlock() {
        let (tx, rx) = mpsc::channel();
        let mut calls = Vec::new();
        autoreleasepool(|_| {
            hold_dark(&rx, Duration::from_millis(1), |off| {
                calls.push(off);
                match calls.len() {
                    1 => return Err("offline".to_owned()),
                    2 => tx.send(true).unwrap(),
                    3 => tx.send(false).unwrap(),
                    _ => (),
                }
                Ok(())
            })
        });
        assert_eq!(calls, [true, true, true, false]);
    }

    #[test]
    #[ignore = "requires a connected RGB pad, temporarily turns its lights off"]
    fn hardware_preview() {
        let before: Vec<_> = (0..3)
            .map(|i| {
                std::thread::spawn(move || usb::colors(ColorOp::Read, i, [[0; 3]; 6]))
                    .join()
                    .unwrap()
                    .unwrap()
            })
            .collect();
        let (tx, rx) = mpsc::channel();
        let mut calls = Vec::new();
        autoreleasepool(|_| {
            hold_dark(&rx, REFRESH, |off| {
                apply(off).unwrap();
                println!("Off: {off}");
                calls.push(off);
                if calls.len() == 5 {
                    tx.send(false).unwrap();
                }
                Ok(())
            })
        });
        assert_eq!(calls, [true, true, true, true, true, false]);
        for (i, palette) in before.iter().enumerate() {
            assert_eq!(
                usb::colors(ColorOp::Read, i as u8, [[0; 3]; 6]).unwrap(),
                *palette
            );
        }
    }
}
