use crate::i18n::t;
// A non-activating AppKit panel works even when the editor window is hidden.
// Its timeout is independent of the much shorter USB pulse sequence.
use crate::layers::Lights;
use objc2::{MainThreadOnly, rc::Retained};
use objc2_app_kit::{
    NSBackingStoreType, NSColor, NSFont, NSPanel, NSPopUpMenuWindowLevel, NSScreen, NSTextField,
    NSView, NSWindowCollectionBehavior, NSWindowStyleMask,
};
use objc2_foundation::{MainThreadMarker, NSPoint, NSRect, NSSize, NSString};
use objc2_quartz_core::CALayer;
use std::time::{Duration, Instant};

const WIDTH: f64 = 185.;
const HEIGHT: f64 = 62.;
const DISPLAY_TIME: Duration = Duration::from_secs(10);
const COLORS: [[u8; 3]; 3] = [[5, 119, 84], [31, 93, 196], [117, 59, 181]];

pub struct Indicator {
    panel: Retained<NSPanel>,
    background: Retained<CALayer>,
    title: Retained<NSTextField>,
    bars: Vec<Retained<CALayer>>,
    hide_at: Option<Instant>,
    lights: Lights,
}

fn rect(x: f64, y: f64, w: f64, h: f64) -> NSRect {
    NSRect::new(NSPoint::new(x, y), NSSize::new(w, h))
}

impl Indicator {
    pub fn new() -> Result<Self, String> {
        let mtm = MainThreadMarker::new().ok_or(t("uiError"))?;
        let frame = rect(0., 0., WIDTH, HEIGHT);
        let panel = NSPanel::initWithContentRect_styleMask_backing_defer(
            NSPanel::alloc(mtm),
            frame,
            NSWindowStyleMask::NonactivatingPanel,
            NSBackingStoreType::Buffered,
            false,
        );
        // Keep ownership in the Retained handle even when AppKit closes the panel.
        unsafe {
            panel.setReleasedWhenClosed(false);
        }
        panel.setHidesOnDeactivate(false);
        panel.setOpaque(false);
        panel.setBackgroundColor(Some(&NSColor::clearColor()));
        panel.setHasShadow(true);
        panel.setLevel(NSPopUpMenuWindowLevel);
        panel.setIgnoresMouseEvents(true);
        panel.setCollectionBehavior(
            NSWindowCollectionBehavior::CanJoinAllSpaces
                | NSWindowCollectionBehavior::FullScreenAuxiliary
                | NSWindowCollectionBehavior::IgnoresCycle,
        );
        let root = NSView::initWithFrame(NSView::alloc(mtm), frame);
        panel.setContentView(Some(&root));
        root.setWantsLayer(true);
        let background = root.layer().ok_or(t("uiError"))?;
        background.setCornerRadius(17.);
        let mut bars = Vec::new();
        for n in 0..3 {
            let bar =
                NSView::initWithFrame(NSView::alloc(mtm), rect(18., 39. - n as f64 * 11., 26., 6.));
            root.addSubview(&bar);
            bar.setWantsLayer(true);
            let line = bar.layer().ok_or(t("uiError"))?;
            line.setCornerRadius(3.);
            line.setBackgroundColor(Some(&NSColor::whiteColor().CGColor()));
            bars.push(line);
        }
        let label = |text: &str, y: f64, size: f64| {
            let field = NSTextField::labelWithString(&NSString::from_str(text), mtm);
            field.setFrame(rect(56., y, 104., size + 6.));
            field.setTextColor(Some(&NSColor::whiteColor()));
            field.setFont(Some(&NSFont::boldSystemFontOfSize(size)));
            root.addSubview(&field);
            field
        };
        label("MakroPad", 33., 12.);
        let title = label(t("layer"), 8., 20.);
        Ok(Self {
            panel,
            background,
            title,
            bars,
            hide_at: None,
            lights: Lights::default(),
        })
    }
    pub fn start(&mut self, layer: u8, now: Instant) {
        let Some(rgb) = COLORS.get(layer as usize) else {
            return;
        };
        let [r, g, b] = rgb.map(|c| f64::from(c) / 255.);
        let color = NSColor::colorWithSRGBRed_green_blue_alpha(r, g, b, 1.);
        self.background.setBackgroundColor(Some(&color.CGColor()));
        self.title.setStringValue(&NSString::from_str(&format!(
            "{} {}",
            t("layer"),
            layer + 1
        )));
        for (i, bar) in self.bars.iter().enumerate() {
            bar.setOpacity(if i <= layer as usize { 1. } else { 0.32 });
        }
        if let Some(screen) = NSScreen::mainScreen(self.panel.mtm()) {
            let bounds = screen.visibleFrame();
            self.panel.setFrameOrigin(NSPoint::new(
                bounds.origin.x + (bounds.size.width - WIDTH) / 2.,
                bounds.origin.y + 44.,
            ));
        }
        self.panel.orderFrontRegardless();
        self.hide_at = Some(now + DISPLAY_TIME);
        self.lights.start(layer, now);
        #[cfg(feature = "smoke-test")]
        {
            assert!(
                self.panel.isVisible()
                    && self.panel.ignoresMouseEvents()
                    && !self.panel.isKeyWindow()
            );
            assert_eq!(
                self.title.stringValue().to_string(),
                format!("{} {}", t("layer"), layer + 1)
            );
        }
    }
    pub fn deadline(&self) -> Option<Instant> {
        self.hide_at.into_iter().chain(self.lights.deadline()).min()
    }
    pub fn tick(&mut self, now: Instant) -> Result<(), String> {
        if self.hide_at.is_some_and(|t| now >= t) {
            self.panel.orderOut(None);
            self.hide_at = None;
            if std::env::args().nth(1).as_deref() == Some("--led-test") {
                eprintln!(
                    "{:?} Anzeige sichtbar: {}",
                    std::time::SystemTime::now(),
                    self.panel.isVisible()
                );
            }
        }
        self.lights.tick(now)
    }
    pub fn stop(&mut self) -> Result<(), String> {
        self.panel.orderOut(None);
        self.hide_at = None;
        self.lights.stop()
    }
}
