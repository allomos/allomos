//! Which app Windows opens a link scheme (`claude:`, `codex:`) with, by the name the person
//! knows it by (Task-A03-market139). Windows itself is asked, as when it opens the link: a Store
//! (MSIX) app registers its schemes through its package, under an `AppX…` ProgId, and leaves no
//! `HKCR\<scheme>\shell\open\command` behind, which is all the older lookup read.

/// The app's name as Windows shows it (`Claude`), from the system's association for the
/// `scheme:` protocol; `None` when nothing opens it, or off Windows.
pub fn protocol_app_name(scheme: &str) -> Option<String> {
    friendly_name(&query(scheme)?)
}

/// A name Windows gave back, tidied: trimmed, `.exe` dropped when it fell back to the program's
/// file name, and nothing for the placeholders it gives a scheme no app opens.
fn friendly_name(raw: &str) -> Option<String> {
    let name = raw.trim().trim_end_matches('\0').trim();
    let name = name
        .strip_suffix(".exe")
        .or_else(|| name.strip_suffix(".EXE"))
        .unwrap_or(name);
    let unknown = ["", "OpenWith", "Windows Shell Experience Host"];
    (!unknown.iter().any(|u| name.eq_ignore_ascii_case(u))).then(|| name.to_string())
}

#[cfg(windows)]
fn query(scheme: &str) -> Option<String> {
    // shlwapi's AssocQueryStringW, the call Explorer uses to name the app behind a protocol.
    #[link(name = "shlwapi")]
    unsafe extern "system" {
        fn AssocQueryStringW(
            flags: u32,
            what: i32,
            assoc: *const u16,
            extra: *const u16,
            out: *mut u16,
            out_len: *mut u32,
        ) -> i32;
    }
    const ASSOCF_INIT_IGNOREUNKNOWN: u32 = 0x0000_0400;
    const ASSOCF_IS_PROTOCOL: u32 = 0x0000_1000;
    const ASSOCSTR_FRIENDLYAPPNAME: i32 = 4;

    let assoc: Vec<u16> = scheme.encode_utf16().chain(Some(0)).collect();
    let mut out = vec![0u16; 1024];
    let mut len = out.len() as u32;
    // SAFETY: `assoc` ends in a nul, `out` holds `len` characters, and both outlive the call.
    let result = unsafe {
        AssocQueryStringW(
            ASSOCF_INIT_IGNOREUNKNOWN | ASSOCF_IS_PROTOCOL,
            ASSOCSTR_FRIENDLYAPPNAME,
            assoc.as_ptr(),
            std::ptr::null(),
            out.as_mut_ptr(),
            &mut len,
        )
    };
    if result != 0 {
        return None;
    }
    let end = out.iter().position(|&c| c == 0).unwrap_or(out.len());
    Some(String::from_utf16_lossy(&out[..end]))
}

#[cfg(not(windows))]
fn query(_scheme: &str) -> Option<String> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_windows_gives_are_tidied() {
        // A Store (MSIX) app: its package's display name.
        assert_eq!(friendly_name("Claude").as_deref(), Some("Claude"));
        // A classic install whose program has no description: its file name.
        assert_eq!(friendly_name("codex.exe\0").as_deref(), Some("codex"));
        // Nothing opens the scheme.
        assert_eq!(friendly_name(""), None);
        assert_eq!(friendly_name("OpenWith"), None);
    }

    #[cfg(windows)]
    #[test]
    fn an_unknown_scheme_has_no_app() {
        assert_eq!(protocol_app_name("allomos-no-such-scheme-1b2c"), None);
    }
}
