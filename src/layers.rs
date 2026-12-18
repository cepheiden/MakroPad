use crate::i18n::t;
use crate::{
    protocol::{self, Action, Draft, Layer},
    usb,
};
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};

const DOUBLE_CLICK: Duration = Duration::from_millis(350);
const MAX_CLICK: Duration = Duration::from_millis(800);
const PULSE: Duration = Duration::from_millis(650);
const GAP: Duration = Duration::from_millis(420);

#[derive(Default)]
pub enum Press {
    #[default]
    Idle,
    Down {
        since: Instant,
        second: bool,
    },
    Waiting(Instant),
}

#[derive(Debug, PartialEq)]
pub enum Gesture {
    Next,
    Mute,
}

impl Press {
    pub fn down(&mut self, now: Instant) -> Option<Gesture> {
        if matches!(self, Self::Down { .. }) {
            return None;
        }
        // A late second press starts a new pair even if the timer hasn't fired yet.
        let expired = self.tick(now);
        *self = Self::Down {
            since: now,
            second: matches!(self, Self::Waiting(_)),
        };
        expired
    }
    pub fn deadline(&self) -> Option<Instant> {
        if let Self::Waiting(end) = self {
            Some(*end)
        } else {
            None
        }
    }
    pub fn tick(&mut self, now: Instant) -> Option<Gesture> {
        if self.deadline().is_some_and(|end| now >= end) {
            *self = Self::Idle;
            return Some(Gesture::Mute);
        }
        None
    }
    pub fn up(&mut self, now: Instant) -> Option<Gesture> {
        let Self::Down { since, second } = *self else {
            return None;
        };
        *self = Self::Idle;
        if now.duration_since(since) >= MAX_CLICK {
            return None;
        }
        if second {
            return Some(Gesture::Next);
        }
        *self = Self::Waiting(now + DOUBLE_CLICK);
        None
    }
}

// One shared light sequencer. A newer switch replaces the entire previous schedule.
#[derive(Default)]
pub struct Lights {
    events: std::collections::VecDeque<(Instant, bool)>,
    retries: u8,
}
impl Lights {
    pub fn start(&mut self, layer: u8, now: Instant) {
        self.events.clear();
        self.retries = 0;
        for n in 0..=layer {
            let start = now + (PULSE + GAP) * u32::from(n);
            self.events.push_back((start, true));
            self.events.push_back((start + PULSE, false));
        }
    }
    pub fn deadline(&self) -> Option<Instant> {
        self.events.front().map(|e| e.0)
    }
    fn due(&mut self, now: Instant) -> Option<bool> {
        let mut latest = None;
        while self.deadline().is_some_and(|time| time <= now) {
            latest = self.events.pop_front().map(|e| e.1);
        }
        latest
    }
    pub fn tick(&mut self, now: Instant) -> Result<(), String> {
        let Some(on) = self.due(now) else {
            return Ok(());
        };
        if let Err(error) = usb::write(&protocol::led(on)) {
            if self.events.is_empty() && self.retries < 3 {
                self.retries += 1;
                self.events.push_back((now + Duration::from_secs(1), false));
            }
            return Err(format!("LED · {error}"));
        }
        if std::env::args().nth(1).as_deref() == Some("--led-test") || cfg!(feature = "smoke-test")
        {
            eprintln!("{:?} LED {on}", std::time::SystemTime::now());
        }
        Ok(())
    }
    pub fn stop(&mut self) -> Result<(), String> {
        if self.events.is_empty() {
            return Ok(());
        }
        usb::write(&protocol::led(false))?;
        self.events.clear();
        Ok(())
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Runtime {
    pub enabled: bool,
    pub active: u8,
    #[serde(default = "default_lock_leds")]
    pub leds_off_on_lock: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(skip)]
    pub sent: Layer,
}
// Preserve the behavior of 0.6.2 for existing Regler.json files.
fn default_lock_leds() -> bool {
    true
}

impl Default for Runtime {
    fn default() -> Self {
        Self {
            enabled: false,
            active: 0,
            leds_off_on_lock: default_lock_leds(),
            language: None,
            sent: Default::default(),
        }
    }
}

impl Runtime {
    pub fn load() -> Result<Self, String> {
        let path = crate::draft_path()?.with_file_name("Regler.json");
        match std::fs::read(path) {
            Ok(data) => serde_json::from_slice::<Self>(&data)
                .ok()
                .filter(|s| s.active < 3)
                .ok_or(t("badSettings").into()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e.to_string()),
        }
    }
    pub fn save(&self) -> Result<(), String> {
        let path = crate::draft_path()?.with_file_name("Regler.json");
        crate::save_json(path, self)
    }
    pub fn configure(&mut self, enable: bool) -> Result<(), String> {
        let mut bindings: Layer = Default::default();
        bindings[7] = Some(if enable {
            protocol::trigger()
        } else {
            Action::Media(226)
        });
        usb::write(&protocol::encode(0, &bindings)?)?;
        self.enabled = enable;
        self.sent = Default::default();
        self.save()
    }
    fn changes(&self, draft: &Draft, target: u8) -> Result<Layer, String> {
        draft.validate()?;
        if !self.enabled || target > 2 {
            return Err(t("disabled").into());
        }
        let mut changed = draft.layers[target as usize].clone();
        changed[7] = None; // The knob press must keep sending the global shortcut.
        if changed.iter().all(Option::is_none) {
            return Err(t("empty").into());
        }
        for (next, old) in changed.iter_mut().zip(&self.sent) {
            if next.as_ref() == Some(&protocol::trigger()) {
                return Err(t("reserved").into());
            }
            if next == old {
                *next = None
            }
        }
        Ok(changed)
    }
    pub fn switch(&mut self, draft: &Draft, target: u8) -> Result<(), String> {
        let changes = self.changes(draft, target)?;
        if changes.iter().any(Option::is_some) {
            // This pad has no physical layer selector. All three profiles use bank 1.
            let reports = protocol::encode(0, &changes)?;
            if let Err(e) = usb::write(&reports) {
                self.sent = Default::default();
                return Err(e);
            }
            for (dest, change) in self.sent.iter_mut().zip(changes) {
                if change.is_some() {
                    *dest = change;
                }
            }
        }
        self.active = target;
        self.save()
    }
    pub fn next(&self, draft: &Draft) -> Option<u8> {
        (1..=2).map(|n| (self.active + n) % 3).find(|n| {
            draft.layers[*n as usize]
                .iter()
                .enumerate()
                .any(|(i, a)| i != 7 && a.is_some())
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn lock_leds_default_on_and_can_be_disabled() {
        let mut rt: Runtime = serde_json::from_str(r#"{"enabled":true,"active":2}"#).unwrap();
        assert!(rt.leds_off_on_lock && Runtime::default().leds_off_on_lock);
        rt.leds_off_on_lock = false;
        let saved: Runtime = serde_json::from_slice(&serde_json::to_vec(&rt).unwrap()).unwrap();
        assert!(!saved.leds_off_on_lock);
        assert!(saved.enabled);
        assert_eq!(saved.active, 2);
    }

    #[test]
    fn single_click_mutes_once_after_window() {
        let mut p = Press::default();
        let t = Instant::now();
        let release = t + Duration::from_millis(100);
        assert_eq!(p.down(t), None);
        assert_eq!(p.up(release), None);
        assert_eq!(p.tick(release + Duration::from_millis(349)), None);
        assert_eq!(
            p.tick(release + Duration::from_millis(350)),
            Some(Gesture::Mute)
        );
        assert_eq!(p.tick(release + Duration::from_secs(1)), None);
    }
    #[test]
    fn double_click_cancels_mute_even_when_second_release_is_late() {
        let mut p = Press::default();
        let t = Instant::now();
        let ms = Duration::from_millis;
        assert_eq!(p.down(t), None);
        assert_eq!(p.up(t + ms(90)), None);
        assert_eq!(p.up(t + ms(95)), None);
        assert_eq!(p.down(t + ms(400)), None);
        assert_eq!(p.down(t + ms(415)), None);
        assert_eq!(p.tick(t + ms(480)), None);
        assert_eq!(p.up(t + ms(520)), Some(Gesture::Next));
        assert_eq!(p.tick(t + ms(1000)), None);
    }
    #[test]
    fn hold_is_ignored() {
        let t = Instant::now();
        let mut p = Press::default();
        assert_eq!(p.down(t), None);
        assert_eq!(p.tick(t + MAX_CLICK), None);
        assert_eq!(p.up(t + Duration::from_secs(2)), None);
        assert!(p.deadline().is_none());
    }
    #[test]
    fn slow_clicks_are_independent_when_timer_is_late() {
        let mut p = Press::default();
        let t = Instant::now();
        assert_eq!(p.down(t), None);
        assert_eq!(p.up(t + Duration::from_millis(100)), None);
        assert_eq!(p.down(t + Duration::from_millis(500)), Some(Gesture::Mute));
        assert_eq!(p.up(t + Duration::from_millis(600)), None);
        assert_eq!(p.tick(t + Duration::from_secs(1)), Some(Gesture::Mute));
    }
    #[test]
    fn lights_count_and_timeout() {
        let t = Instant::now();
        for n in 0..3 {
            let mut lights = Lights::default();
            lights.start(n, t);
            for i in 0..=n {
                let start = t + Duration::from_millis(1070 * u64::from(i));
                assert_eq!(lights.deadline(), Some(start));
                assert_eq!(lights.due(start), Some(true));
                assert_eq!(lights.due(start + Duration::from_millis(649)), None);
                assert_eq!(lights.due(start + Duration::from_millis(650)), Some(false));
            }
            assert!(lights.deadline().is_none());
        }
    }
    #[test]
    fn retrigger_restarts_timeout() {
        let t = Instant::now();
        let mut l = Lights::default();
        l.start(2, t);
        assert_eq!(l.due(t), Some(true));
        let restart = t + Duration::from_millis(800);
        l.start(0, restart);
        assert_eq!(l.due(restart), Some(true));
        assert_eq!(l.due(restart + PULSE), Some(false));
        assert!(l.deadline().is_none());
    }
    #[test]
    fn preserve_knob_skip_blank_and_unchanged() {
        let mut draft = Draft {
            agents: None,
            layers: Default::default(),
            layer: 0,
        };
        draft.layers[1][7] = Some(Action::Media(226));
        draft.layers[2][1] = Some(Action::Media(205));
        draft.layers[2][7] = Some(Action::Media(181));
        let mut runtime = Runtime {
            enabled: true,
            ..Default::default()
        };
        assert_eq!(runtime.next(&draft), Some(2));
        let delta = runtime.changes(&draft, 2).unwrap();
        assert_eq!(delta.iter().flatten().count(), 1);
        assert_eq!(delta[7], None);
        assert_eq!(
            protocol::encode(0, &delta).unwrap()[2][..4],
            [3, 2, 18, 205]
        );
        runtime.sent = delta;
        assert!(
            runtime
                .changes(&draft, 2)
                .unwrap()
                .iter()
                .all(Option::is_none)
        );
    }
}
