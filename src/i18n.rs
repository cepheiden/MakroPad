use std::{
    collections::HashMap,
    sync::{LazyLock, RwLock},
};

pub const JSON: &str = include_str!("../ui/locales.json");
type Catalog = HashMap<&'static str, HashMap<&'static str, &'static str>>;
static TEXT: LazyLock<Catalog> =
    LazyLock::new(|| serde_json::from_str(JSON).expect("Invalid locale catalog"));
static LANGUAGE: RwLock<&'static str> = RwLock::new("en");

fn match_language(tags: impl IntoIterator<Item = String>) -> &'static str {
    tags.into_iter()
        .find_map(|tag| {
            let code = tag.split(['-', '_']).next()?.to_ascii_lowercase();
            TEXT.get_key_value(code.as_str()).map(|(key, _)| *key)
        })
        .unwrap_or("en")
}

#[cfg(not(feature = "smoke-test"))]
fn system_language() -> &'static str {
    match_language(
        objc2_foundation::NSLocale::preferredLanguages()
            .iter()
            .map(|s| s.to_string()),
    )
}

#[cfg(feature = "smoke-test")]
fn system_language() -> &'static str {
    match_language(["de-DE".to_owned()])
}

pub fn supported(code: &str) -> bool {
    code == "auto" || TEXT.contains_key(code)
}

pub fn select(code: &str) -> &'static str {
    let resolved = TEXT
        .get_key_value(code)
        .map_or_else(system_language, |(key, _)| *key);
    *LANGUAGE.write().unwrap() = resolved;
    resolved
}

pub fn t(key: &str) -> &'static str {
    let code = *LANGUAGE.read().unwrap();
    TEXT[code]
        .get(key)
        .copied()
        .unwrap_or_else(|| TEXT["en"][key])
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn regional_variants_and_fallback() {
        assert_eq!(match_language(["zh-Hans".into(), "pt-BR".into()]), "pt");
        assert_eq!(match_language(["TR_tr".into()]), "tr");
        assert_eq!(match_language(["ja".into()]), "en");
        assert!(!supported("uk"));
    }
    #[test]
    fn all_languages_have_every_message() {
        assert_eq!(TEXT.len(), 7);
        for code in ["de", "en", "es", "fr", "it", "pt", "tr"] {
            let messages = &TEXT[code];
            assert_eq!(messages.len(), TEXT["en"].len());
            for key in TEXT["en"].keys() {
                let value = messages[key];
                assert!(
                    !value.is_empty() && !value.contains(['<', '>', '"']),
                    "{code} {key}"
                );
            }
        }
    }
}
