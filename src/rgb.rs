// Wire format shared with firmware/core.h. Slots 0–5, CCW, CW per profile.
// This module encodes configuration only. It doesn't speak ISP.
use crate::protocol::{Action, Draft};
use std::fmt::Write;

pub type Profiles = [[u8; 11]; 24];

pub fn profiles(draft: &Draft) -> Result<Profiles, String> {
    draft.validate()?;
    let mut result = [[0; 11]; 24];
    for (layer, slots) in draft.layers.iter().enumerate() {
        for (i, slot) in [0, 1, 2, 3, 4, 5, 6, 8].into_iter().enumerate() {
            let row = &mut result[layer * 8 + i];
            // Only the red bank inherits empty positions from blue.
            let action = slots[slot].as_ref().or_else(|| {
                if layer == 1 {
                    draft.layers[0][slot].as_ref()
                } else {
                    None
                }
            });
            match action {
                None => (),
                Some(Action::Keys(keys)) => {
                    row[0] = keys.len() as u8;
                    for (dst, key) in row[1..].chunks_exact_mut(2).zip(keys) {
                        dst.copy_from_slice(key);
                    }
                }
                Some(Action::Media(value)) => row[..2].copy_from_slice(&[0x80, *value]),
                Some(Action::Mouse(value)) => row[..2].copy_from_slice(&[0x81, *value]),
            }
        }
    }
    Ok(result)
}

pub fn header(draft: &Draft) -> Result<String, String> {
    let mut out = String::from("static const __code uint8_t defaults[24][11] = {\n");
    for row in profiles(draft)? {
        writeln!(out, "    {{{}}},", row.map(|n| n.to_string()).join(",")).unwrap();
    }
    out.push_str("};\n");
    Ok(out)
}

pub fn frames(draft: &Draft) -> Result<[[u8; 32]; 12], String> {
    let map = profiles(draft)?;
    Ok(std::array::from_fn(|i| {
        let mut frame = [0; 32];
        frame[..4].copy_from_slice(b"MPR1");
        frame[4] = i as u8;
        frame[5..16].copy_from_slice(&map[i * 2]);
        frame[16..27].copy_from_slice(&map[i * 2 + 1]);
        frame[31] = frame[..31].iter().fold(0, |x, b| x ^ b);
        frame
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wire_layout_and_red_inheritance() {
        let mut draft = Draft {
            agents: None,
            layers: Default::default(),
            layer: 2,
        };
        draft.layers[0][0] = Some(Action::Keys(vec![[8, 6]; 5]));
        draft.layers[0][7] = Some(Action::Media(226));
        draft.layers[0][8] = Some(Action::Media(233));
        draft.layers[1][8] = Some(Action::Mouse(16));
        let p = profiles(&draft).unwrap();
        assert_eq!(p[0], [5, 8, 6, 8, 6, 8, 6, 8, 6, 8, 6]);
        assert_eq!(p[8], p[0]);
        assert_eq!(p[16], [0; 11]);
        assert_eq!(p[7][..2], [128, 233]);
        assert_eq!(p[15][..2], [129, 16]);
        for (i, f) in frames(&draft).unwrap().iter().enumerate() {
            assert_eq!(&f[..4], b"MPR1");
            assert_eq!(f[4], i as u8);
            assert_eq!(f.iter().fold(0, |x, b| x ^ b), 0);
            assert_eq!(f[5..16], p[2 * i]);
            assert_eq!(f[16..27], p[2 * i + 1]);
        }
    }
}
