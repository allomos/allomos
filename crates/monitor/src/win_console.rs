//! Windows console inspection and control for monitored PowerShell sessions (Task-A03-book159).
//!
//! Each monitored PowerShell window or Windows Terminal tab is identified by its `powershell.exe`
//! process ID and Win32 `FILETIME` creation time (so a reused PID is never touched). All console
//! I/O runs from the detached `alm monitor close-tab` process via `AttachConsole(pid)` and
//! immediately detaches via `FreeConsole()`, so Allomos never holds a closing console open and
//! never interferes with other tabs in the same Windows Terminal window.

/// A single console key event to inject via `WriteConsoleInputW` (or inspect in cross-platform
/// tests). Matches Win32 `KEY_EVENT_RECORD` fields.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct KeyPress {
    pub key_down: bool,
    pub virtual_key_code: u16,
    pub virtual_scan_code: u16,
    pub unicode_char: u16,
    pub control_key_state: u32,
}

const VK_RETURN: u16 = 0x0D;
const VK_ESCAPE: u16 = 0x1B;
const VK_SPACE: u16 = 0x20;
const VK_OEM_2: u16 = 0xBF; // '/' on US keyboard
const SHIFT_PRESSED: u32 = 0x0010;

/// Maps a UTF-16 code unit to `(virtual_key_code, virtual_scan_code, control_key_state)` for
/// `WriteConsoleInputW`. TUI agents (Claude Code, Codex, Antigravity) and PSReadLine inspect both
/// `UnicodeChar` and `wVirtualKeyCode` (especially `VK_RETURN`).
pub fn key_info_for_u16(ch: u16) -> (u16, u16, u32) {
    match ch {
        0x0D => (VK_RETURN, 0x1C, 0),
        0x1B => (VK_ESCAPE, 0x01, 0),
        0x20 => (VK_SPACE, 0x39, 0),
        0x2F => (VK_OEM_2, 0x35, 0),           // '/'
        0x30..=0x39 => (ch, 0, 0),             // '0'..='9'
        0x41..=0x5A => (ch, 0, SHIFT_PRESSED), // 'A'..='Z'
        0x61..=0x7A => (ch - 32, 0, 0),        // 'a'..='z' -> 'A'..='Z'
        _ => (0, 0, 0),
    }
}

/// Builds down+up [`KeyPress`] records for every UTF-16 code unit in `text` (without Return).
pub fn key_presses_for_text(text: &str) -> Vec<KeyPress> {
    let mut out = Vec::with_capacity(text.len() * 2);
    for ch in text.encode_utf16() {
        let (vk, scan, ctrl) = key_info_for_u16(ch);
        out.push(KeyPress {
            key_down: true,
            virtual_key_code: vk,
            virtual_scan_code: scan,
            unicode_char: ch,
            control_key_state: ctrl,
        });
        out.push(KeyPress {
            key_down: false,
            virtual_key_code: vk,
            virtual_scan_code: scan,
            unicode_char: ch,
            control_key_state: ctrl,
        });
    }
    out
}

/// Builds down+up [`KeyPress`] records for Return (`\r`, `VK_RETURN`).
pub fn key_presses_for_return() -> [KeyPress; 2] {
    [
        KeyPress {
            key_down: true,
            virtual_key_code: VK_RETURN,
            virtual_scan_code: 0x1C,
            unicode_char: b'\r' as u16,
            control_key_state: 0,
        },
        KeyPress {
            key_down: false,
            virtual_key_code: VK_RETURN,
            virtual_scan_code: 0x1C,
            unicode_char: b'\r' as u16,
            control_key_state: 0,
        },
    ]
}

/// Builds down+up [`KeyPress`] records for Escape (`VK_ESCAPE`), used to clear any stray partial
/// text on the PowerShell prompt before typing `exit`.
pub fn key_presses_for_escape() -> [KeyPress; 2] {
    [
        KeyPress {
            key_down: true,
            virtual_key_code: VK_ESCAPE,
            virtual_scan_code: 0x01,
            unicode_char: 0x1B,
            control_key_state: 0,
        },
        KeyPress {
            key_down: false,
            virtual_key_code: VK_ESCAPE,
            virtual_scan_code: 0x01,
            unicode_char: 0x1B,
            control_key_state: 0,
        },
    ]
}

/// Deterministic FNV-1a 64-bit fingerprint of a console's cursor position, viewport bounds and
/// visible UTF-16 characters. Used to detect both ongoing agent output (busy vs idle) and user
/// keystrokes echoed/acted upon in that specific console tab.
pub fn fingerprint_screen(
    cursor_x: i16,
    cursor_y: i16,
    window_top: i16,
    window_bottom: i16,
    rows: &[Vec<u16>],
) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    let mut mix = |bytes: &[u8]| {
        for &b in bytes {
            hash ^= u64::from(b);
            hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
        }
    };
    mix(&cursor_x.to_le_bytes());
    mix(&cursor_y.to_le_bytes());
    mix(&window_top.to_le_bytes());
    mix(&window_bottom.to_le_bytes());
    for row in rows {
        mix(&(row.len() as u32).to_le_bytes());
        for &ch in row {
            mix(&ch.to_le_bytes());
        }
    }
    hash
}

/// Parses a PID file written by the PowerShell bootstrap (`"$PID\n"`). Requires a trailing newline
/// so a half-written file is never misread.
pub fn parse_pid_file(contents: &str) -> Option<u32> {
    if !contents.contains('\n') {
        return None;
    }
    contents.trim().parse::<u32>().ok().filter(|&p| p > 0)
}

#[cfg(windows)]
mod imp {
    use super::*;
    use std::ffi::c_void;
    use std::time::{Duration, Instant};

    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;
    const PROCESS_TERMINATE: u32 = 0x0001;
    const STILL_ACTIVE: u32 = 259;
    const GENERIC_READ: u32 = 0x8000_0000;
    const GENERIC_WRITE: u32 = 0x4000_0000;
    const FILE_SHARE_READ: u32 = 0x0000_0001;
    const FILE_SHARE_WRITE: u32 = 0x0000_0002;
    const OPEN_EXISTING: u32 = 3;
    const ENABLE_VIRTUAL_TERMINAL_PROCESSING: u32 = 0x0004;
    const KEY_EVENT: u16 = 0x0001;
    const INVALID_HANDLE_VALUE: *mut c_void = -1isize as *mut c_void;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct FileTime {
        low: u32,
        high: u32,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct Coord {
        x: i16,
        y: i16,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct SmallRect {
        left: i16,
        top: i16,
        right: i16,
        bottom: i16,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct ConsoleScreenBufferInfo {
        size: Coord,
        cursor_position: Coord,
        attributes: u16,
        window: SmallRect,
        maximum_window_size: Coord,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct KeyEventRecord {
        key_down: i32,
        repeat_count: u16,
        virtual_key_code: u16,
        virtual_scan_code: u16,
        unicode_char: u16,
        control_key_state: u32,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct InputRecord {
        event_type: u16,
        _pad: u16,
        key_event: KeyEventRecord,
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
        fn CloseHandle(handle: *mut c_void) -> i32;
        fn GetExitCodeProcess(handle: *mut c_void, exit_code: *mut u32) -> i32;
        fn GetProcessTimes(
            handle: *mut c_void,
            creation: *mut FileTime,
            exit: *mut FileTime,
            kernel: *mut FileTime,
            user: *mut FileTime,
        ) -> i32;
        fn TerminateProcess(handle: *mut c_void, exit_code: u32) -> i32;
        fn AttachConsole(pid: u32) -> i32;
        fn FreeConsole() -> i32;
        fn GetConsoleProcessList(list: *mut u32, count: u32) -> u32;
        fn CreateFileW(
            name: *const u16,
            access: u32,
            share: u32,
            security: *const c_void,
            creation: u32,
            flags: u32,
            template: *mut c_void,
        ) -> *mut c_void;
        fn GetConsoleScreenBufferInfo(
            console_output: *mut c_void,
            info: *mut ConsoleScreenBufferInfo,
        ) -> i32;
        fn ReadConsoleOutputCharacterW(
            console_output: *mut c_void,
            chars: *mut u16,
            length: u32,
            read_coord: Coord,
            chars_read: *mut u32,
        ) -> i32;
        fn GetConsoleMode(handle: *mut c_void, mode: *mut u32) -> i32;
        fn SetConsoleMode(handle: *mut c_void, mode: u32) -> i32;
        fn WriteConsoleW(
            console_output: *mut c_void,
            buffer: *const u16,
            chars_to_write: u32,
            chars_written: *mut u32,
            reserved: *const c_void,
        ) -> i32;
        fn PeekConsoleInputW(
            console_input: *mut c_void,
            buffer: *mut InputRecord,
            length: u32,
            events_read: *mut u32,
        ) -> i32;
        fn WriteConsoleInputW(
            console_input: *mut c_void,
            buffer: *const InputRecord,
            length: u32,
            events_written: *mut u32,
        ) -> i32;
    }

    struct OwnedHandle(*mut c_void);

    impl OwnedHandle {
        fn new(raw: *mut c_void) -> Option<Self> {
            if raw.is_null() || raw == INVALID_HANDLE_VALUE {
                None
            } else {
                Some(Self(raw))
            }
        }
    }

    impl Drop for OwnedHandle {
        fn drop(&mut self) {
            // SAFETY: `self.0` is a valid non-null Win32 handle owned by this guard.
            unsafe {
                CloseHandle(self.0);
            }
        }
    }

    fn open_console_device(name: &str) -> Option<OwnedHandle> {
        let wide: Vec<u16> = name.encode_utf16().chain(Some(0)).collect();
        // SAFETY: `wide` is NUL-terminated; all pointer args are valid or null.
        let handle = unsafe {
            CreateFileW(
                wide.as_ptr(),
                GENERIC_READ | GENERIC_WRITE,
                FILE_SHARE_READ | FILE_SHARE_WRITE,
                std::ptr::null(),
                OPEN_EXISTING,
                0,
                std::ptr::null_mut(),
            )
        };
        OwnedHandle::new(handle)
    }

    /// Returns the Win32 FILETIME creation time of `pid` if it is currently running (`STILL_ACTIVE`).
    pub fn process_creation_time(pid: u32) -> Option<u64> {
        // SAFETY: Win32 `OpenProcess` with read-only query rights.
        let handle =
            OwnedHandle::new(unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) })?;
        let mut exit_code: u32 = 0;
        // SAFETY: `handle.0` is a valid process handle, `exit_code` is writable.
        if unsafe { GetExitCodeProcess(handle.0, &mut exit_code) } == 0 || exit_code != STILL_ACTIVE
        {
            return None;
        }
        let (mut creation, mut exit, mut kernel, mut user) = (
            FileTime::default(),
            FileTime::default(),
            FileTime::default(),
            FileTime::default(),
        );
        // SAFETY: `handle.0` is a valid process handle and all 4 FILETIME pointers are writable.
        if unsafe { GetProcessTimes(handle.0, &mut creation, &mut exit, &mut kernel, &mut user) }
            == 0
        {
            return None;
        }
        let ct = (u64::from(creation.high) << 32) | u64::from(creation.low);
        (ct > 0).then_some(ct)
    }

    pub fn is_same_process_alive(pid: u32, expected_creation_time: u64) -> bool {
        process_creation_time(pid) == Some(expected_creation_time)
    }

    struct ConsoleAttachment;

    impl ConsoleAttachment {
        fn attach(pid: u32, expected_creation_time: u64) -> Option<Self> {
            if !is_same_process_alive(pid, expected_creation_time) {
                return None;
            }
            // SAFETY: Detached `alm monitor close-tab` owns no console; freeing any inherited
            // console first ensures `AttachConsole(pid)` succeeds cleanly.
            unsafe {
                FreeConsole();
                if AttachConsole(pid) == 0 {
                    return None;
                }
            }
            Some(Self)
        }

        fn has_other_processes(&self, shell_pid: u32) -> Option<bool> {
            let mut buf = vec![0u32; 64];
            let count = loop {
                // SAFETY: `buf` has capacity `buf.len()` u32 elements.
                let n = unsafe { GetConsoleProcessList(buf.as_mut_ptr(), buf.len() as u32) };
                if n == 0 {
                    return None;
                }
                if (n as usize) <= buf.len() {
                    break n as usize;
                }
                buf.resize(n as usize, 0);
            };
            let pids = &buf[..count];
            if !pids.contains(&shell_pid) {
                return None;
            }
            let me = std::process::id();
            Some(pids.iter().any(|&p| p != shell_pid && p != me))
        }

        fn screen_fingerprint(&self) -> Option<u64> {
            let out = open_console_device("CONOUT$")?;
            let mut info = ConsoleScreenBufferInfo::default();
            // SAFETY: `out.0` is a valid console output handle; `info` is writable.
            if unsafe { GetConsoleScreenBufferInfo(out.0, &mut info) } == 0 {
                return None;
            }
            let width = i32::from(info.window.right) - i32::from(info.window.left) + 1;
            let height = i32::from(info.window.bottom) - i32::from(info.window.top) + 1;
            if width <= 0 || height <= 0 {
                return Some(fingerprint_screen(
                    info.cursor_position.x,
                    info.cursor_position.y,
                    info.window.top,
                    info.window.bottom,
                    &[],
                ));
            }
            let width = (width as usize).min(512);
            let height = (height as usize).min(200);
            let mut rows = Vec::with_capacity(height);
            for offset in 0..height {
                let y = info.window.top.saturating_add(offset as i16);
                let mut row = vec![0u16; width];
                let mut read: u32 = 0;
                // SAFETY: `row` holds `width` u16 elements and `read` is writable.
                let ok = unsafe {
                    ReadConsoleOutputCharacterW(
                        out.0,
                        row.as_mut_ptr(),
                        width as u32,
                        Coord {
                            x: info.window.left,
                            y,
                        },
                        &mut read,
                    )
                };
                if ok == 0 {
                    return None;
                }
                row.truncate(read as usize);
                rows.push(row);
            }
            Some(fingerprint_screen(
                info.cursor_position.x,
                info.cursor_position.y,
                info.window.top,
                info.window.bottom,
                &rows,
            ))
        }

        fn has_pending_key_event(&self) -> bool {
            let Some(input) = open_console_device("CONIN$") else {
                return false;
            };
            let mut records = [InputRecord::default(); 32];
            let mut read: u32 = 0;
            // SAFETY: `records` holds 32 InputRecords and `read` is writable.
            let ok = unsafe {
                PeekConsoleInputW(
                    input.0,
                    records.as_mut_ptr(),
                    records.len() as u32,
                    &mut read,
                )
            };
            if ok == 0 {
                return false;
            }
            records[..(read as usize).min(records.len())]
                .iter()
                .any(|r| r.event_type == KEY_EVENT && r.key_event.key_down != 0)
        }

        fn write_banner(&self, text: &str) -> bool {
            let Some(out) = open_console_device("CONOUT$") else {
                return false;
            };
            let mut prev_mode: u32 = 0;
            // SAFETY: `out.0` is a valid console output handle.
            let has_mode = unsafe { GetConsoleMode(out.0, &mut prev_mode) } != 0;
            let changed_mode = has_mode && (prev_mode & ENABLE_VIRTUAL_TERMINAL_PROCESSING) == 0;
            if changed_mode {
                // SAFETY: Enabling VT processing for reverse-video ANSI banner.
                unsafe {
                    SetConsoleMode(out.0, prev_mode | ENABLE_VIRTUAL_TERMINAL_PROCESSING);
                }
            }
            let wide: Vec<u16> = text.encode_utf16().collect();
            let mut written: u32 = 0;
            // SAFETY: `wide` is a valid UTF-16 buffer of length `wide.len()`.
            let ok = unsafe {
                WriteConsoleW(
                    out.0,
                    wide.as_ptr(),
                    wide.len() as u32,
                    &mut written,
                    std::ptr::null(),
                )
            } != 0;
            if changed_mode {
                // SAFETY: Restore previous console output mode.
                unsafe {
                    SetConsoleMode(out.0, prev_mode);
                }
            }
            ok && written > 0
        }

        fn write_keys(&self, keys: &[KeyPress]) -> bool {
            if keys.is_empty() {
                return true;
            }
            let Some(input) = open_console_device("CONIN$") else {
                return false;
            };
            let records: Vec<InputRecord> = keys
                .iter()
                .map(|k| InputRecord {
                    event_type: KEY_EVENT,
                    _pad: 0,
                    key_event: KeyEventRecord {
                        key_down: i32::from(k.key_down),
                        repeat_count: 1,
                        virtual_key_code: k.virtual_key_code,
                        virtual_scan_code: k.virtual_scan_code,
                        unicode_char: k.unicode_char,
                        control_key_state: k.control_key_state,
                    },
                })
                .collect();
            let mut written: u32 = 0;
            // SAFETY: `records` has `records.len()` elements; `written` is writable.
            let ok = unsafe {
                WriteConsoleInputW(
                    input.0,
                    records.as_ptr(),
                    records.len() as u32,
                    &mut written,
                )
            } != 0;
            ok && written > 0
        }
    }

    impl Drop for ConsoleAttachment {
        fn drop(&mut self) {
            // SAFETY: Detaches from the target console so we never keep a closing tab alive.
            unsafe {
                FreeConsole();
            }
        }
    }

    pub fn tab_busy(pid: u32, creation_time: u64) -> Option<bool> {
        let attached = ConsoleAttachment::attach(pid, creation_time)?;
        attached.has_other_processes(pid)
    }

    pub fn screen_fingerprint(pid: u32, creation_time: u64) -> Option<u64> {
        let attached = ConsoleAttachment::attach(pid, creation_time)?;
        attached.screen_fingerprint()
    }

    pub fn poll_input_activity(
        pid: u32,
        creation_time: u64,
        last_screen: Option<u64>,
    ) -> (bool, Option<u64>) {
        let Some(attached) = ConsoleAttachment::attach(pid, creation_time) else {
            return (false, last_screen);
        };
        let key_queued = attached.has_pending_key_event();
        let fp = attached.screen_fingerprint();
        let screen_changed = fp.is_some() && last_screen.is_some() && fp != last_screen;
        (key_queued || screen_changed, fp.or(last_screen))
    }

    pub fn write_banner_and_snapshot(
        pid: u32,
        creation_time: u64,
        text: &str,
    ) -> Option<Option<u64>> {
        let attached = ConsoleAttachment::attach(pid, creation_time)?;
        if !attached.write_banner(text) {
            return None;
        }
        Some(attached.screen_fingerprint())
    }

    pub fn send_text(pid: u32, creation_time: u64, text: &str) -> bool {
        let Some(attached) = ConsoleAttachment::attach(pid, creation_time) else {
            return false;
        };
        attached.write_keys(&key_presses_for_text(text))
    }

    pub fn send_return(pid: u32, creation_time: u64) -> bool {
        let Some(attached) = ConsoleAttachment::attach(pid, creation_time) else {
            return false;
        };
        attached.write_keys(&key_presses_for_return())
    }

    /// Gracefully exits the PowerShell process (`Escape` + `exit` + `Return`), detaches from its
    /// console, and waits for it to exit so its Windows Terminal tab or standalone window closes.
    /// If PowerShell is still idle and alive after the wait, terminates only that verified shell
    /// process with exit code 0 (closing its tab cleanly without touching other tabs).
    pub fn close_shell(pid: u32, creation_time: u64) -> crate::session_tab::Outcome {
        if !is_same_process_alive(pid, creation_time) {
            return crate::session_tab::Outcome::Closed;
        }
        {
            let Some(attached) = ConsoleAttachment::attach(pid, creation_time) else {
                return if is_same_process_alive(pid, creation_time) {
                    crate::session_tab::Outcome::NotFound
                } else {
                    crate::session_tab::Outcome::Closed
                };
            };
            let mut keys = Vec::new();
            keys.extend_from_slice(&key_presses_for_escape());
            keys.extend(key_presses_for_text("exit"));
            keys.extend_from_slice(&key_presses_for_return());
            let _ = attached.write_keys(&keys);
            // `attached` drops here and calls `FreeConsole()` before we wait for exit.
        }
        let deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < deadline {
            if !is_same_process_alive(pid, creation_time) {
                return crate::session_tab::Outcome::Closed;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        // Only terminate as a last resort if it is still the exact same PowerShell process and no
        // agent is running in it.
        if tab_busy(pid, creation_time) != Some(false) {
            return crate::session_tab::Outcome::StillRunning;
        }
        if terminate_same_process(pid, creation_time) {
            let wait_end = Instant::now() + Duration::from_secs(2);
            while Instant::now() < wait_end {
                if !is_same_process_alive(pid, creation_time) {
                    return crate::session_tab::Outcome::Closed;
                }
                std::thread::sleep(Duration::from_millis(50));
            }
        }
        if is_same_process_alive(pid, creation_time) {
            crate::session_tab::Outcome::StillRunning
        } else {
            crate::session_tab::Outcome::Closed
        }
    }

    fn terminate_same_process(pid: u32, expected_creation_time: u64) -> bool {
        // SAFETY: Open with both query and terminate rights so we re-verify creation time on the
        // exact handle before terminating.
        let Some(handle) = OwnedHandle::new(unsafe {
            OpenProcess(
                PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE,
                0,
                pid,
            )
        }) else {
            return false;
        };
        let (mut creation, mut exit, mut kernel, mut user) = (
            FileTime::default(),
            FileTime::default(),
            FileTime::default(),
            FileTime::default(),
        );
        // SAFETY: Valid handle and writable FILETIME structs.
        if unsafe { GetProcessTimes(handle.0, &mut creation, &mut exit, &mut kernel, &mut user) }
            == 0
        {
            return false;
        }
        let ct = (u64::from(creation.high) << 32) | u64::from(creation.low);
        if ct != expected_creation_time {
            return false;
        }
        // SAFETY: Verified exact PowerShell process opened by Allomos; exit code 0 lets Windows
        // Terminal close the tab cleanly under its default `closeOnExit: "automatic"`.
        unsafe { TerminateProcess(handle.0, 0) != 0 }
    }
}

#[cfg(windows)]
pub use imp::{
    close_shell, is_same_process_alive, poll_input_activity, process_creation_time,
    screen_fingerprint, send_return, send_text, tab_busy, write_banner_and_snapshot,
};

#[cfg(not(windows))]
pub fn process_creation_time(_pid: u32) -> Option<u64> {
    None
}

#[cfg(not(windows))]
pub fn is_same_process_alive(_pid: u32, _expected_creation_time: u64) -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn key_presses_encode_exit_and_return_separately() {
        let keys = key_presses_for_text("/exit");
        assert_eq!(keys.len(), 10);
        // '/' down & up
        assert!(keys[0].key_down);
        assert_eq!(keys[0].virtual_key_code, VK_OEM_2);
        assert_eq!(keys[0].unicode_char, b'/' as u16);
        assert!(!keys[1].key_down);
        // 'e' down & up
        assert!(keys[2].key_down);
        assert_eq!(keys[2].virtual_key_code, b'E' as u16);
        assert_eq!(keys[2].unicode_char, b'e' as u16);
        assert_eq!(keys[2].control_key_state, 0);

        let ret = key_presses_for_return();
        assert_eq!(ret.len(), 2);
        assert!(ret[0].key_down);
        assert_eq!(ret[0].virtual_key_code, VK_RETURN);
        assert_eq!(ret[0].unicode_char, b'\r' as u16);
        assert!(!ret[1].key_down);
    }

    #[test]
    fn screen_fingerprint_changes_on_cursor_or_text_change() {
        let row_a: Vec<u16> = "PS C:\\> ".encode_utf16().collect();
        let row_b: Vec<u16> = "PS C:\\> a".encode_utf16().collect();
        let fp1 = fingerprint_screen(8, 0, 0, 24, std::slice::from_ref(&row_a));
        let fp2 = fingerprint_screen(8, 0, 0, 24, std::slice::from_ref(&row_a));
        let fp_cursor = fingerprint_screen(9, 0, 0, 24, std::slice::from_ref(&row_a));
        let fp_text = fingerprint_screen(8, 0, 0, 24, &[row_b]);
        assert_eq!(fp1, fp2);
        assert_ne!(fp1, fp_cursor);
        assert_ne!(fp1, fp_text);
    }

    #[test]
    fn parse_pid_file_requires_complete_line_and_positive_pid() {
        assert_eq!(parse_pid_file(""), None);
        assert_eq!(parse_pid_file("12345"), None);
        assert_eq!(parse_pid_file("0\n"), None);
        assert_eq!(parse_pid_file("abc\n"), None);
        assert_eq!(parse_pid_file("12345\n"), Some(12345));
        assert_eq!(parse_pid_file("12345\r\n"), Some(12345));
    }
}
