use crate::i18n::t;
use crate::{Message, Request};
use muda::{CheckMenuItem, ContextMenu, Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use objc2::{MainThreadMarker, rc::Retained};
use objc2_app_kit::{NSImage, NSMenu, NSStatusBar, NSStatusItem, NSVariableStatusItemLength};
use objc2_foundation::NSString;
use std::sync::Arc;
use tao::event_loop::EventLoopProxy;

pub struct MenuBar {
    _item: Retained<NSStatusItem>,
    _menu: Menu,
    open: MenuItem,
    quit: PredefinedMenuItem,
    pub lock: CheckMenuItem,
}

impl MenuBar {
    pub fn new(proxy: EventLoopProxy<Message>, enabled: bool) -> Result<Self, String> {
        let mtm = MainThreadMarker::new().ok_or(t("uiError"))?;
        let open = MenuItem::new(t("open"), true, None);
        let lock = CheckMenuItem::new(t("lock"), true, enabled, None);
        let quit = PredefinedMenuItem::quit(Some(t("quit")));
        let menu = Menu::with_items(&[
            &open,
            &PredefinedMenuItem::separator(),
            &lock,
            &PredefinedMenuItem::separator(),
            &quit,
        ])
        .map_err(|e| e.to_string())?;
        let item = NSStatusBar::systemStatusBar().statusItemWithLength(NSVariableStatusItemLength);
        let button = item.button(mtm).ok_or(t("uiError"))?;
        let name = NSString::from_str("MakroPad");
        button.setToolTip(Some(&name));
        if let Some(image) = NSImage::imageWithSystemSymbolName_accessibilityDescription(
            &NSString::from_str("rectangle.grid.3x2.fill"),
            Some(&name),
        ) {
            image.setTemplate(true);
            button.setImage(Some(&image));
        } else {
            button.setTitle(&name);
        }
        // muda owns the NSMenu and its action targets for the lifetime of MenuBar.
        let native = unsafe { &*menu.ns_menu().cast::<NSMenu>() };
        item.setMenu(Some(native));
        let open_id = open.id().clone();
        let lock_id = lock.id().clone();
        MenuEvent::set_event_handler(Some(Arc::new(move |event| {
            let action = if event.id == open_id {
                Message::Open
            } else if event.id == lock_id {
                Message::Request(Ok(Request::ToggleLock))
            } else {
                return;
            };
            let _ = proxy.send_event(action);
        })));
        Ok(Self {
            _item: item,
            _menu: menu,
            open,
            quit,
            lock,
        })
    }

    pub fn localize(&self) {
        self.open.set_text(t("open"));
        self.lock.set_text(t("lock"));
        self.quit.set_text(t("quit"));
    }

    #[cfg(feature = "smoke-test")]
    pub fn test_click(&self, index: isize) {
        let mtm = MainThreadMarker::new().unwrap();
        assert!(self._item.button(mtm).unwrap().image().is_some());
        self._item
            .menu(mtm)
            .unwrap()
            .performActionForItemAtIndex(index);
    }
}
