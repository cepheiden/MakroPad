use crate::i18n::t;
mod audio;
mod i18n;
mod indicator;
mod layers;
mod menu_bar;
use indicator::Indicator;
mod protocol;
mod rgb;
#[cfg(not(feature = "smoke-test"))]
mod screen_lock;
mod usb;
use global_hotkey::{
    GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState,
    hotkey::{Code, HotKey, Modifiers},
};
use layers::{Gesture, Press, Runtime};
use std::time::Instant;

use muda::{Menu, PredefinedMenuItem as Item, Submenu};
use protocol::{Draft, Layer};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{fs, path::PathBuf};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    platform::macos::{ActivationPolicy, EventLoopWindowTargetExtMacOS},
    window::WindowBuilder,
};
use wry::WebViewBuilder;

#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "lowercase")]
enum Request {
    #[cfg(feature = "smoke-test")]
    Passed,
    #[cfg(feature = "smoke-test")]
    Click,
    #[cfg(feature = "smoke-test")]
    Failed {
        message: String,
    },
    #[cfg(feature = "smoke-test")]
    TestMenu,
    #[cfg(feature = "smoke-test")]
    TestClose,
    Language {
        code: String,
    },
    ToggleLock,
    Load,
    Status,
    Knob {
        enabled: bool,
    },
    Preview {
        layer: u8,
    },
    Activate {
        layer: u8,
    },
    Save {
        draft: Box<Draft>,
    },
    Colors {
        op: usb::ColorOp,
        layer: u8,
        colors: usb::Palette,
    },
    Rgb {
        draft: Box<Draft>,
    },
    Apply {
        layer: u8,
        bindings: Box<Layer>,
    },
}

enum Message {
    Request(Result<Request, serde_json::Error>),
    Open,
    Key(HotKeyState, Instant),
    Finished(Result<(), String>),
    AudioError(String),
    Colors(Result<usb::Palette, String>),
}

fn draft_path() -> Result<PathBuf, String> {
    #[cfg(feature = "smoke-test")]
    let home = std::env::temp_dir()
        .join(format!("makropad-test-{}", std::process::id()))
        .into_os_string();
    #[cfg(not(feature = "smoke-test"))]
    let home = std::env::var_os("HOME").ok_or(t("noHome"))?;
    Ok(PathBuf::from(home).join("Library/Application Support/MakroPad/Entwurf.json"))
}

fn load() -> Result<Option<Draft>, String> {
    match fs::read(draft_path()?) {
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(err.to_string()),
        Ok(data) => {
            let draft: Draft = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
            draft.validate()?;
            Ok(Some(draft))
        }
    }
}

fn save(draft: &Draft) -> Result<(), String> {
    draft.validate()?;
    save_json(draft_path()?, draft)
}

fn save_json(path: PathBuf, draft: &impl serde::Serialize) -> Result<(), String> {
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    let data = serde_json::to_vec_pretty(draft).map_err(|e| e.to_string())?;
    fs::create_dir_all(path.parent().unwrap())
        .and_then(|_| fs::write(&tmp, data))
        .and_then(|_| fs::rename(tmp, path))
        .map_err(|e| e.to_string())
}

fn send(view: &wry::WebView, kind: &str, data: Value) {
    if let Err(e) = view.evaluate_script(&format!("receive('{kind}',{data})")) {
        eprintln!("{e}");
    }
}

fn hotkey() -> HotKey {
    HotKey::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::F19)
}

fn register(manager: &GlobalHotKeyManager) -> Result<(), global_hotkey::Error> {
    // Don't take the installed app's shortcut during our isolated WebKit test.
    if cfg!(feature = "smoke-test") {
        return Ok(());
    }
    manager.register(hotkey())
}

fn runtime_status(view: &wry::WebView, rt: &Runtime, registered: bool) {
    send(
        view,
        "runtime",
        json!({"enabled":rt.enabled,"active":rt.active,"registered":registered}),
    );
}

fn activate(
    view: &wry::WebView,
    rt: &mut Runtime,
    lights: &mut Indicator,
    target: Option<u8>,
) -> Result<(), String> {
    let draft = load()?.ok_or(t("assign"))?;
    let n = target.or_else(|| rt.next(&draft)).ok_or(t("another"))?;
    rt.switch(&draft, n)?;
    lights.start(n, Instant::now());
    send(view, "switched", json!(n));
    Ok(())
}

fn app_menu() -> Menu {
    Menu::with_items(&[
        &Submenu::with_items(
            "MakroPad",
            true,
            &[
                &Item::about(Some(t("about")), None),
                &Item::separator(),
                &Item::hide(Some(t("hide"))),
                &Item::quit(Some(t("quit"))),
            ],
        )
        .unwrap(),
        &Submenu::with_items(
            t("window"),
            true,
            &[
                &Item::minimize(Some(t("minimize"))),
                &Item::close_window(Some(t("close"))),
            ],
        )
        .unwrap(),
    ])
    .unwrap()
}

fn main() -> Result<(), String> {
    i18n::select("auto");
    if std::env::args().nth(1).as_deref() == Some("--check") {
        audio::check();
        return usb::check_access();
    }
    if std::env::args().nth(1).as_deref() == Some("--export-rgb") {
        let draft = load()?.ok_or(t("noDraft"))?;
        print!("{}", rgb::header(&draft)?);
        return Ok(());
    }
    let mut rt = Runtime::load()?;
    let mut language = i18n::select(rt.language.as_deref().unwrap_or("auto"));
    let events = EventLoopBuilder::<Message>::with_user_event().build();
    #[cfg(feature = "smoke-test")]
    let size = LogicalSize::new(900., 590.);
    #[cfg(not(feature = "smoke-test"))]
    let size = LogicalSize::new(1000., 640.);
    let window = WindowBuilder::new()
        .with_title("MakroPad")
        .with_inner_size(size)
        .with_min_inner_size(LogicalSize::new(900., 590.))
        .build(&events)
        .map_err(|e| e.to_string())?;
    let mut menu = app_menu();
    menu.init_for_nsapp();
    let html = include_str!("../ui/index.html")
        .replace("/*STYLES*/", include_str!("../ui/app.css"))
        .replace("/*SCRIPT*/", include_str!("../ui/app.js"))
        .replace("/*CATALOG*/", i18n::JSON)
        .replace("/*LOCALE*/", language);
    #[cfg(feature = "smoke-test")]
    let html = html.replace(
        "</body>",
        &format!(
            "<script>{}</script></body>",
            include_str!("../tests/smoke.js")
        ),
    );
    #[cfg(feature = "smoke-test")]
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_secs(15));
        eprintln!("WebKit smoke test timed out");
        std::process::exit(1)
    });
    let ipc = events.create_proxy();
    let completion = events.create_proxy();
    let view = WebViewBuilder::new()
        .with_incognito(true)
        .with_navigation_handler(|url| url == "about:blank")
        .with_ipc_handler(move |req| {
            let _ = ipc.send_event(Message::Request(serde_json::from_str(req.body())));
        })
        .with_html(html)
        .build(&window)
        .map_err(|e| e.to_string())?;
    #[cfg(not(feature = "smoke-test"))]
    screen_lock::start(rt.leds_off_on_lock);
    let menu_bar = menu_bar::MenuBar::new(events.create_proxy(), rt.leds_off_on_lock)?;
    let manager = GlobalHotKeyManager::new().map_err(|e| e.to_string())?;
    let proxy = events.create_proxy();
    GlobalHotKeyEvent::set_event_handler(Some(move |event: GlobalHotKeyEvent| {
        if event.id == hotkey().id() {
            let _ = proxy.send_event(Message::Key(event.state, Instant::now()));
        }
    }));
    let mut registered = rt.enabled && register(&manager).is_ok();
    let mut lights = Indicator::new()?;
    let led_test = std::env::args().nth(1).as_deref() == Some("--led-test");
    if led_test {
        eprintln!("Regler aktiv: {registered}. LED-Test Ebene 3");
        lights.start(2, Instant::now());
    }
    let mut press = Press::default();
    let audio_proxy = events.create_proxy();
    let (mute, presses) = std::sync::mpsc::channel::<()>();
    std::thread::spawn(move || {
        for () in presses {
            if let Err(e) = audio::mute() {
                let _ = audio_proxy.send_event(Message::AudioError(e));
            }
        }
    });
    let mut busy = false;
    let mut writable = false;
    #[cfg(not(feature = "smoke-test"))]
    let mut rgb_pad = false;
    #[cfg(not(feature = "smoke-test"))]
    let mut palette = false;
    #[cfg(feature = "smoke-test")]
    let rgb_pad = false;
    events.run(move |event, target, flow| {
        let _keep_alive = (&window, &menu);
        let mut gesture = None;
        let report_error = |e: String| send(&view, "warning", json!(e));
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                window.set_visible(false);
                target.set_activation_policy_at_runtime(ActivationPolicy::Accessory);
                #[cfg(feature = "smoke-test")]
                {
                    assert!(!window.is_visible());
                    menu_bar.test_click(0);
                }
            }
            Event::Reopen { .. } | Event::UserEvent(Message::Open) => {
                target.set_activation_policy_at_runtime(ActivationPolicy::Regular);
                target.show_application();
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
                #[cfg(feature = "smoke-test")]
                if window.is_visible() {
                    send(&view, "reopened", Value::Null);
                }
            }
            Event::LoopDestroyed => {
                let _ = lights.stop();
                return;
            }
            Event::UserEvent(Message::Key(state, time))
                if registered && rt.enabled && !busy && !rgb_pad =>
            {
                match state {
                    HotKeyState::Pressed => gesture = press.down(time),
                    HotKeyState::Released => gesture = press.up(time),
                }
            }
            Event::UserEvent(Message::AudioError(e)) => report_error(e),
            Event::UserEvent(Message::Colors(result)) => {
                busy = false;
                match result {
                    Ok(colors) => send(&view, "colors", json!({"row":colors})),
                    Err(error) => send(&view, "colors", json!({"error":error})),
                }
            }
            Event::UserEvent(Message::Finished(result)) => {
                busy = false;
                send(&view, "finished", json!(result.err()));
            }
            Event::UserEvent(Message::Request(request)) => match request {
                #[cfg(feature = "smoke-test")]
                Ok(Request::TestClose) => {
                    use tao::platform::macos::WindowExtMacOS;
                    // Tao owns this editor NSWindow on the main thread.
                    let editor = unsafe { &*window.ns_window().cast::<objc2_app_kit::NSWindow>() };
                    editor.performClose(None);
                }
                #[cfg(feature = "smoke-test")]
                Ok(Request::TestMenu) => {
                    assert!(!menu_bar.lock.is_checked());
                    assert!(!Runtime::load().unwrap().leds_off_on_lock);
                    menu_bar.test_click(2);
                }
                Ok(Request::Language { code }) => {
                    let result = if i18n::supported(&code) {
                        let next = Runtime {
                            language: (code != "auto").then_some(code),
                            ..rt.clone()
                        };
                        next.save().map(|()| {
                            rt = next;
                            language = i18n::select(rt.language.as_deref().unwrap_or("auto"));
                            menu_bar.localize();
                            menu = app_menu();
                            menu.init_for_nsapp();
                            #[cfg(feature = "smoke-test")]
                            {
                                assert_eq!(Runtime::load().unwrap().language, rt.language);
                                assert_eq!(menu_bar.lock.text(), t("lock"));
                                assert!(menu_bar.lock.is_checked());
                            }
                        })
                    } else {
                        Err(t("badRequest").to_owned())
                    };
                    send(
                        &view,
                        "language",
                        json!({"code":rt.language, "resolved":language}),
                    );
                    if let Err(error) = result {
                        report_error(format!("{} · {error}", t("saveFail")));
                    }
                }
                Ok(Request::ToggleLock) => {
                    let enabled = !rt.leds_off_on_lock;
                    let result = Runtime {
                        leds_off_on_lock: enabled,
                        ..rt.clone()
                    }
                    .save();
                    if result.is_ok() {
                        rt.leds_off_on_lock = enabled;
                        #[cfg(not(feature = "smoke-test"))]
                        screen_lock::set_enabled(enabled);
                    }
                    menu_bar.lock.set_checked(rt.leds_off_on_lock);
                    send(&view, "lockSetting", json!(rt.leds_off_on_lock));
                    if let Err(error) = result {
                        let _ = completion.send_event(Message::Open);
                        report_error(format!("{} · {error}", t("saveFail")));
                    }
                }
                #[cfg(feature = "smoke-test")]
                Ok(Request::Click) => {
                    for state in [HotKeyState::Pressed, HotKeyState::Released] {
                        let _ = completion.send_event(Message::Key(state, Instant::now()));
                    }
                }
                #[cfg(feature = "smoke-test")]
                Ok(Request::Passed) => {
                    assert!(menu_bar.lock.is_checked());
                    assert!(Runtime::load().unwrap().leds_off_on_lock);
                    let _ = fs::remove_file(draft_path().unwrap());
                    let _ = fs::remove_file(draft_path().unwrap().with_file_name("Regler.json"));
                    println!("WebKit + Rust smoke test passed");
                    std::process::exit(0);
                }
                #[cfg(feature = "smoke-test")]
                Ok(Request::Failed { message }) => {
                    eprintln!("Test failed: {message}");
                    std::process::exit(1);
                }
                Ok(Request::Load) => {
                    send(
                        &view,
                        "language",
                        json!({"code":rt.language, "resolved":language}),
                    );
                    send(&view, "lockSetting", json!(rt.leds_off_on_lock));
                    match load() {
                        Ok(draft) => {
                            writable = true;
                            send(&view, "loaded", json!(draft));
                            runtime_status(&view, &rt, registered);
                        }
                        Err(e) => send(&view, "loadError", json!(e)),
                    }
                }
                Ok(Request::Status) if !busy => {
                    #[cfg(feature = "smoke-test")]
                    send(&view, "status", Value::Null);
                    #[cfg(not(feature = "smoke-test"))]
                    {
                        let status = usb::status();
                        let can_color = status == Ok(usb::Firmware::Palette);
                        let is_rgb = can_color || status == Ok(usb::Firmware::Rgb);
                        if can_color != palette {
                            palette = can_color;
                            send(&view, "palette", json!(palette));
                        }
                        if is_rgb != rgb_pad {
                            rgb_pad = is_rgb;
                            rt.sent = Default::default();
                            press = Press::default();
                            if rgb_pad && registered {
                                let _ = manager.unregister(hotkey());
                                registered = false;
                            } else if !rgb_pad && rt.enabled {
                                registered = register(&manager).is_ok();
                            }
                            send(&view, "rgb", json!(rgb_pad));
                            runtime_status(&view, &rt, registered);
                        }
                        let error = status.err();
                        if error.is_some() {
                            rt.sent = Default::default();
                            press = Press::default();
                        }
                        let status = error.as_deref().map(|message| {
                            if message == t("noPad") {
                                "offline"
                            } else {
                                message
                            }
                        });
                        send(&view, "status", json!(status));
                    }
                }
                Ok(Request::Save { draft }) if writable => {
                    send(&view, "saved", json!(save(&draft).err()))
                }
                Ok(Request::Preview { layer }) if !busy && layer < 3 => {
                    lights.start(layer, Instant::now());
                }
                Ok(Request::Knob { enabled }) if !busy => {
                    let result = (|| -> Result<(), String> {
                        if enabled && !registered {
                            register(&manager).map_err(|e| format!("{} · {e}", t("hotkey")))?;
                            registered = true;
                        }
                        rt.configure(enabled)?;
                        press = Press::default();
                        if enabled {
                            lights.start(rt.active, Instant::now());
                        } else {
                            lights.stop()?;
                        }
                        Ok(())
                    })();
                    if !rt.enabled && registered {
                        if !cfg!(feature = "smoke-test") {
                            let _ = manager.unregister(hotkey());
                        }
                        registered = false;
                    }
                    runtime_status(&view, &rt, registered);
                    send(&view, "configured", json!(result.err()));
                }
                Ok(Request::Activate { layer }) if !busy => {
                    if let Err(e) = activate(&view, &mut rt, &mut lights, Some(layer)) {
                        report_error(e);
                    }
                }
                Ok(Request::Colors { op, layer, colors }) if !busy => {
                    let proxy = completion.clone();
                    busy = true;
                    std::thread::spawn(move || {
                        let result = usb::colors(op, layer, colors);
                        let _ = proxy.send_event(Message::Colors(result));
                    });
                }
                Ok(Request::Rgb { draft })
                    if !busy && (rgb_pad || cfg!(feature = "smoke-test")) =>
                {
                    let proxy = completion.clone();
                    busy = true;
                    std::thread::spawn(move || {
                        let result = rgb::frames(&draft).and_then(|frames| usb::sync_rgb(&frames));
                        let _ = proxy.send_event(Message::Finished(result));
                    });
                }
                Ok(Request::Rgb { .. }) => send(&view, "error", json!(t("noRgb"))),
                Ok(Request::Apply { layer, bindings }) if !busy => {
                    if rt.enabled {
                        if layer != rt.active
                            || bindings[7].is_some()
                            || bindings.iter().flatten().any(|a| a == &protocol::trigger())
                        {
                            send(&view, "finished", json!(t("reserved")));
                            return;
                        }

                        rt.sent = Default::default();
                    }
                    let layer = if rt.enabled { 0 } else { layer };
                    press = Press::default();
                    let proxy = completion.clone();
                    busy = true;
                    std::thread::spawn(move || {
                        let result = protocol::encode(layer, &bindings)
                            .and_then(|packets| usb::write(&packets));
                        let _ = proxy.send_event(Message::Finished(result));
                    });
                }
                Err(e) => send(&view, "error", json!(format!("{} · {e}", t("badRequest")))),
                _ => {}
            },
            _ => {}
        }
        let now = Instant::now();
        if let Some(action) = gesture.or_else(|| press.tick(now)) {
            let result = match action {
                Gesture::Next => activate(&view, &mut rt, &mut lights, None),
                Gesture::Mute if cfg!(feature = "smoke-test") => {
                    send(&view, "muted", Value::Null);
                    Ok(())
                }
                Gesture::Mute => mute.send(()).map_err(|_| t("audioError").into()),
            };
            if let Err(e) = result {
                report_error(e);
            }
        }
        if let Err(e) = lights.tick(Instant::now()) {
            report_error(e);
        }
        if *flow != ControlFlow::Exit {
            *flow = press
                .deadline()
                .into_iter()
                .chain(lights.deadline())
                .min()
                .map_or(ControlFlow::Wait, ControlFlow::WaitUntil);
        }
    });
}
