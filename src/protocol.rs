// CH57x-2 packet layout based on ch57x-keyboard-tool 1.8.0, src/keyboard/k8890.rs.
// Copyright 2023 Mikhail Trishchenkov, MIT (see LICENSE-ch57x).
use serde::{Deserialize, Serialize};

pub type Report = [u8; 64];
pub type Layer = [Option<Action>; 9];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", content = "value", rename_all = "lowercase")]
pub enum Action {
    Keys(Vec<[u8; 2]>), // modifier mask, USB HID usage
    Media(u8),
    Mouse(u8),
}

#[derive(Debug, Serialize, Deserialize, PartialEq)]
pub enum Agent {
    Claude,
    Codex,
}

#[derive(Debug, Serialize, Deserialize, PartialEq)]
pub struct Draft {
    pub layers: [Layer; 3],
    // Optional editor labels. Only the HID bindings are sent to the pad.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub agents: Option<[Option<Agent>; 3]>,
    pub layer: u8,
}

impl Draft {
    pub fn validate(&self) -> Result<(), String> {
        if self.layer > 2 {
            return Err("Ungültige Ebene.".into());
        }
        for action in self.layers.iter().flatten().flatten() {
            action.validate()?;
        }
        Ok(())
    }
}

impl Action {
    fn validate(&self) -> Result<(), String> {
        let valid = match self {
            Self::Keys(keys) => {
                (1..=5).contains(&keys.len())
                    && keys.iter().all(|[mods, code]| {
                        *mods <= 15 && matches!(code, 4..=69 | 73..=82 | 100 | 104..=115)
                    })
            }
            Self::Media(code) => matches!(code, 0xb5 | 0xb6 | 0xb7 | 0xcd | 0xe2 | 0xe9 | 0xea),
            Self::Mouse(code) => matches!(code, 1 | 2 | 4 | 8 | 16),
        };
        valid
            .then_some(())
            .ok_or_else(|| "Ungültige Tastenbelegung.".into())
    }
}

fn report(data: &[u8]) -> Report {
    let mut bytes = [0; 64];
    bytes[..data.len()].copy_from_slice(data);
    bytes
}

/// Only encode explicitly selected controls. Positions 7–12 are unused on this model.
pub fn encode(layer: u8, bindings: &Layer) -> Result<Vec<Report>, String> {
    if layer > 2 || bindings.iter().all(Option::is_none) {
        return Err("Keine gültige Auswahl.".into());
    }
    let level = layer + 1;
    let mut out = vec![[0; 64]]; // initialize once, before the first binding
    for (id, binding) in [1, 2, 3, 4, 5, 6, 13, 14, 15].into_iter().zip(bindings) {
        let Some(action) = binding else { continue };
        action.validate()?;
        out.push(report(&[3, 0xfe, level, 1, 1]));
        let kind = level << 4;
        match action {
            Action::Keys(keys) => {
                let count = keys.len() as u8;
                out.push(report(&[3, id, kind | 1, count]));
                for (n, &[mods, code]) in keys.iter().enumerate() {
                    out.push(report(&[3, id, kind | 1, count, n as u8 + 1, mods, code]));
                }
            }
            Action::Media(code) => out.push(report(&[3, id, kind | 2, *code])),
            Action::Mouse(code) => {
                let (buttons, wheel) = match code {
                    8 => (0, 1),
                    16 => (0, 255),
                    _ => (*code, 0),
                };
                out.push(report(&[3, id, kind | 3, buttons, 0, 0, wheel]));
            }
        }
        out.push(report(&[3, 0xaa, 0xaa]));
    }
    Ok(out)
}

/// MINI KEYBOARD TOOL V1 addresses the hardware layer in both A1 and B0.
/// All three local profiles use hardware layer 1. Mode 2 cycles colors, 0 stops it.
pub fn led(on: bool) -> [Report; 4] {
    [
        [0; 64],
        report(&[3, 0xa1, 1]),
        report(&[3, 0xb0, 0x18, if on { 2 } else { 0 }]),
        report(&[3, 0xaa, 0xa1]),
    ]
}

pub fn trigger() -> Action {
    Action::Keys(vec![[5, 110]]) // Ctrl + Option + F19
}

#[cfg(test)]
mod tests {
    use super::*;
    fn empty() -> Layer {
        Default::default()
    }

    #[test]
    fn led_pulses_target_hardware_layer_one() {
        for (on, mode) in [(true, 2), (false, 0)] {
            assert_eq!(
                led(on),
                [
                    [0; 64],
                    report(&[3, 0xa1, 1]),
                    report(&[3, 0xb0, 0x18, mode]),
                    report(&[3, 0xaa, 0xa1]),
                ]
            );
        }
    }

    #[test]
    fn command_c_only_key_one() {
        let mut keys = empty();
        keys[0] = Some(Action::Keys(vec![[8, 6]]));
        assert_eq!(
            encode(0, &keys).unwrap(),
            vec![
                [0; 64],
                report(&[3, 254, 1, 1, 1]),
                report(&[3, 1, 17, 1]),
                report(&[3, 1, 17, 1, 1, 8, 6]),
                report(&[3, 170, 170])
            ]
        );
    }

    #[test]
    fn knob_order_and_layer() {
        let mut keys = empty();
        keys[6] = Some(Action::Media(234));
        keys[7] = Some(Action::Mouse(4));
        keys[8] = Some(Action::Mouse(16));
        let out = encode(2, &keys).unwrap();
        assert_eq!(out.len(), 10);
        assert_eq!(out[1], report(&[3, 254, 3, 1, 1]));
        assert_eq!(out[2], report(&[3, 13, 50, 234]));
        assert_eq!(out[5], report(&[3, 14, 51, 4]));
        assert_eq!(out[8], report(&[3, 15, 51, 0, 0, 0, 255]));
    }

    #[test]
    fn sequence() {
        let mut keys = empty();
        keys[5] = Some(Action::Keys(vec![[8, 4], [8, 6]]));
        let out = encode(1, &keys).unwrap();
        assert_eq!(out[3], report(&[3, 6, 33, 2, 1, 8, 4]));
        assert_eq!(out[4], report(&[3, 6, 33, 2, 2, 8, 6]));
    }

    #[test]
    fn invalid_actions_are_rejected_before_usb() {
        let mut keys = empty();
        assert!(encode(0, &keys).is_err());
        keys[0] = Some(Action::Media(205));
        assert!(encode(3, &keys).is_err());
        for bad in [
            Action::Keys(vec![]),
            Action::Keys(vec![[0, 4]; 6]),
            Action::Keys(vec![[32, 4]]),
            Action::Keys(vec![[8, 0]]),
            Action::Media(99),
            Action::Mouse(7),
        ] {
            keys[8] = Some(bad);
            assert!(encode(1, &keys).is_err());
        }
    }
}
