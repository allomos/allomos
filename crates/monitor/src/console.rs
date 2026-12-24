//! Console windows of their own on Windows, for the person to use: the app's terminal agents
//! ([`new_console`]) and the sessions automatic monitoring starts ([`open_powershell_window`]).

use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

/// Default Windows Terminal window name when no project-specific name is provided.
pub const DEFAULT_WT_WINDOW: &str = "allomos";

/// Windows PowerShell by its full path (Task-A07-yacht040). It sits in a folder of its own, which
/// Windows finds only through `PATH`; on a computer whose `PATH` lost that folder,
/// `powershell.exe` alone is "program not found". When the file is not there, the bare name, so
/// `PATH` still decides.
pub fn powershell() -> PathBuf {
    powershell_in(std::env::var_os("SystemRoot").map(PathBuf::from))
}

fn powershell_in(system_root: Option<PathBuf>) -> PathBuf {
    system_root
        .map(|root| {
            ["System32", "WindowsPowerShell", "v1.0", "powershell.exe"]
                .iter()
                .fold(root, |p, part| p.join(part))
        })
        .filter(|p| p.is_file())
        .unwrap_or_else(|| "powershell.exe".into())
}

/// A program started in a console window of its own, for the person to use (Windows). Its
/// standard input and output are the parent's: right for the app, whose own are not files.
pub fn new_console(program: impl AsRef<OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;
        command.creation_flags(CREATE_NEW_CONSOLE);
    }
    command
}

/// Opens a new PowerShell session that runs `script_file` and stays open (`-NoExit`), with a
/// console of its own for its input and output (Task-A03-fig113, Task-A03-brine316).
///
/// When Windows Terminal (`wt.exe`) is available, opens a new tab in the default named window
/// ([`DEFAULT_WT_WINDOW`]); otherwise falls back to a standalone window via `cmd /c start`.
pub fn open_powershell_window(script_file: &Path) -> std::io::Result<()> {
    open_powershell_window_in(script_file, DEFAULT_WT_WINDOW)
}

/// Like [`open_powershell_window`], targeting a specific named Windows Terminal window when
/// `wt.exe` is available (Task-A03-brine316).
///
/// A monitor running in the background has its output in a log file; Rust always hands a child
/// the parent's standard handles, so a window started straight from it ([`new_console`]) wrote
/// into that log and read no keyboard: it stayed blank and closed. Both `wt.exe` and `cmd /c
/// start` receive `Stdio::null()` and `CREATE_NO_WINDOW`, so neither inherits the monitor's
/// handles nor flashes a console. The script goes through a private file (`script_file`, which
/// the session removes once read), so no quoting reaches `wt` or `cmd`.
pub fn open_powershell_window_in(script_file: &Path, window: &str) -> std::io::Result<()> {
    open_powershell_window_with(script_file, window, find_wt().as_deref())
}

/// Like [`open_powershell_window_in`], also recording the opened PowerShell process's PID and
/// creation time as a [`crate::session_tab::SessionTab`] so Allomos can close only this tab/window
/// once its task is done (Task-A03-book159). Returns `Ok(None)` if the window opened but the shell
/// exited or did not report its PID in time.
pub fn open_powershell_window_tab_in(
    script_file: &Path,
    window: &str,
) -> std::io::Result<Option<crate::session_tab::SessionTab>> {
    open_powershell_window_tab_with(script_file, window, find_wt().as_deref())
}

pub(crate) fn open_powershell_window_tab_with(
    script_file: &Path,
    window: &str,
    wt: Option<&Path>,
) -> std::io::Result<Option<crate::session_tab::SessionTab>> {
    let pid_file = crate::terminal::private_temp_file("allomos-pid", "txt", b"")?;
    let encoded = encoded_command(&bootstrap_with_pid(script_file, &pid_file));
    if let Err(e) = open_powershell_encoded_with(&encoded, window, wt) {
        let _ = std::fs::remove_file(&pid_file);
        return Err(e);
    }
    let pid = wait_for_pid_file(&pid_file, std::time::Duration::from_secs(5));
    let _ = std::fs::remove_file(&pid_file);
    Ok(pid.and_then(|pid| {
        crate::win_console::process_creation_time(pid)
            .map(|ct| crate::session_tab::win_tab(pid, ct))
    }))
}

fn wait_for_pid_file(pid_file: &Path, timeout: std::time::Duration) -> Option<u32> {
    let deadline = std::time::Instant::now() + timeout;
    while std::time::Instant::now() < deadline {
        if let Ok(contents) = std::fs::read_to_string(pid_file) {
            if let Some(pid) = crate::win_console::parse_pid_file(&contents) {
                return Some(pid);
            }
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
    }
    None
}

fn open_powershell_window_with(
    script_file: &Path,
    window: &str,
    wt: Option<&Path>,
) -> std::io::Result<()> {
    let encoded = encoded_command(&bootstrap(script_file));
    open_powershell_encoded_with(&encoded, window, wt)
}

fn open_powershell_encoded_with(
    encoded: &str,
    window: &str,
    wt: Option<&Path>,
) -> std::io::Result<()> {
    let wt_cmd = wt_args(window, encoded);
    let line = start_line(encoded);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        if let Some(wt) = wt {
            let launched = Command::new(wt)
                .creation_flags(CREATE_NO_WINDOW)
                .args(&wt_cmd)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .is_ok_and(|status| status.success());
            if launched {
                return Ok(());
            }
        }
        let status = Command::new("cmd.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .raw_arg(&line)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()?;
        if status.success() {
            Ok(())
        } else {
            Err(std::io::Error::other(format!(
                "cmd start ended with {status}"
            )))
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (wt, wt_cmd, line, Stdio::null());
        Err(std::io::Error::new(
            std::io::ErrorKind::Unsupported,
            "a PowerShell window opens on Windows only",
        ))
    }
}

/// Deterministic, ASCII-safe Windows Terminal window name for a monitored project
/// (`allomos-<slug>-<hash>`). Prefixing with `allomos-` avoids Windows Terminal's reserved
/// window IDs (`0`, `-1`, `new`, `last`), and restricting to `[a-z0-9-]` avoids `wt.exe`
/// argument parsing issues (such as `;` command separators).
pub fn wt_window_name(project: &Path) -> String {
    let raw = project.to_string_lossy();
    let normalized: String = raw
        .chars()
        .map(|c| {
            if c == '\\' {
                '/'
            } else {
                c.to_ascii_lowercase()
            }
        })
        .collect();
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for b in normalized.bytes() {
        hash ^= u64::from(b);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    let slug = raw
        .rsplit(['\\', '/'])
        .find(|part| !part.is_empty())
        .map(sanitize_window_slug)
        .unwrap_or_default();
    if slug.is_empty() {
        format!("allomos-{:08x}", hash as u32)
    } else {
        format!("allomos-{slug}-{:08x}", hash as u32)
    }
}

fn sanitize_window_slug(raw: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for c in raw.chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
        if out.len() >= 24 {
            break;
        }
    }
    out.trim_matches('-').to_string()
}

/// Arguments passed to `wt.exe` to open a new PowerShell tab in named window `window`.
/// Base64 `encoded` holds no characters that `wt.exe` interprets specially (such as `;`).
pub fn wt_args(window: &str, encoded: &str) -> Vec<String> {
    let target = if window.is_empty()
        || !window
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        DEFAULT_WT_WINDOW
    } else {
        window
    };
    vec![
        "-w".to_string(),
        target.to_string(),
        "new-tab".to_string(),
        "--".to_string(),
        powershell().display().to_string(),
        "-NoExit".to_string(),
        "-NoLogo".to_string(),
        "-EncodedCommand".to_string(),
        encoded.to_string(),
    ]
}

/// Searches `PATH` and `%LOCALAPPDATA%\Microsoft\WindowsApps` for `wt.exe`.
pub fn find_wt() -> Option<PathBuf> {
    let mut dirs: Vec<PathBuf> = std::env::var_os("PATH")
        .map(|p| std::env::split_paths(&p).collect())
        .unwrap_or_default();
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        let apps = PathBuf::from(local_app_data)
            .join("Microsoft")
            .join("WindowsApps");
        if !dirs.contains(&apps) {
            dirs.push(apps);
        }
    }
    find_wt_in(&dirs)
}

/// Returns the first `wt.exe` found in `dirs`. Uses `symlink_metadata` as a fallback because
/// Windows Store App Execution Aliases (`IO_REPARSE_TAG_APPEXECLINK`) can report `is_file() ==
/// false` while still being executable files.
pub fn find_wt_in(dirs: &[PathBuf]) -> Option<PathBuf> {
    dirs.iter()
        .map(|d| d.join("wt.exe"))
        .find(|p| p.is_file() || p.symlink_metadata().is_ok_and(|m| !m.is_dir()))
}

/// What the new window runs first: read the script, remove its file, run it in the window's own
/// scope (so its variables and the agent stay there).
pub fn bootstrap(script_file: &Path) -> String {
    let file = crate::terminal::powershell_quote(&script_file.display().to_string());
    format!(
        "$allomosScript = Get-Content -Raw -Encoding UTF8 -LiteralPath {file}; Remove-Item -LiteralPath {file}; Invoke-Expression $allomosScript"
    )
}

/// Like [`bootstrap`], writing PowerShell's `$PID` to `pid_file` first so Allomos can track this
/// specific PowerShell tab/window (Task-A03-book159).
pub fn bootstrap_with_pid(script_file: &Path, pid_file: &Path) -> String {
    let pid = crate::terminal::powershell_quote(&pid_file.display().to_string());
    format!(
        "[IO.File]::WriteAllText({pid}, \"$PID`n\"); {}",
        bootstrap(script_file)
    )
}

/// `cmd`'s arguments: `start` with an empty title, then PowerShell with the encoded bootstrap.
/// Base64 holds no character `cmd` treats specially.
pub fn start_line(encoded: &str) -> String {
    start_line_with(&powershell().display().to_string(), encoded)
}

/// Quoted only when it holds a space, as `start` needs then.
fn start_line_with(powershell: &str, encoded: &str) -> String {
    let program = if powershell.contains(' ') {
        format!("\"{powershell}\"")
    } else {
        powershell.to_string()
    };
    format!("/d /c start \"\" {program} -NoExit -NoLogo -EncodedCommand {encoded}")
}

/// PowerShell's `-EncodedCommand`: the command as UTF-16LE, in Base64.
pub fn encoded_command(command: &str) -> String {
    let bytes: Vec<u8> = command.encode_utf16().flat_map(u16::to_le_bytes).collect();
    base64(&bytes)
}

fn base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, b)| n | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= chunk.len() {
                out.push(TABLE[(n >> (18 - 6 * i)) as usize & 63] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_matches_known_values() {
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"f"), "Zg==");
        assert_eq!(base64(b"fo"), "Zm8=");
        assert_eq!(base64(b"foo"), "Zm9v");
        assert_eq!(base64(b"foobar"), "Zm9vYmFy");
        // PowerShell's own: [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes('dir'))
        assert_eq!(encoded_command("dir"), "ZABpAHIA");
    }

    #[test]
    fn the_monitor_window_gets_a_console_of_its_own_not_the_monitors_handles() {
        let file = Path::new(r"C:\Users\O'Brien & Co\AppData\Local\Temp\allomos-session-1.ps1");
        let boot = bootstrap(file);
        assert_eq!(
            boot,
            "$allomosScript = Get-Content -Raw -Encoding UTF8 -LiteralPath 'C:\\Users\\O''Brien & Co\\AppData\\Local\\Temp\\allomos-session-1.ps1'; Remove-Item -LiteralPath 'C:\\Users\\O''Brien & Co\\AppData\\Local\\Temp\\allomos-session-1.ps1'; Invoke-Expression $allomosScript"
        );
        let pid_file = Path::new(r"C:\Users\O'Brien & Co\AppData\Local\Temp\allomos-pid-1.txt");
        let boot_pid = bootstrap_with_pid(file, pid_file);
        assert!(boot_pid.starts_with(
            "[IO.File]::WriteAllText('C:\\Users\\O''Brien & Co\\AppData\\Local\\Temp\\allomos-pid-1.txt', \"$PID`n\"); "
        ));
        assert!(boot_pid.ends_with(&boot));
        let line = start_line_with("powershell.exe", &encoded_command(&boot));
        // `start` opens the window (a fresh console, not the monitor's log file), PowerShell
        // stays open, and nothing `cmd` would interpret (quotes, &, |, ^, %) reaches it.
        assert!(
            line.starts_with("/d /c start \"\" powershell.exe -NoExit -NoLogo -EncodedCommand ")
        );
        let tail = line.rsplit(' ').next().unwrap();
        assert!(
            tail.bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"+/=".contains(&b))
        );
        assert_eq!(line.matches('"').count(), 2);
    }

    #[test]
    fn powershell_is_named_by_its_full_path_and_by_its_name_only_when_missing() {
        // Task-A07-yacht040.
        let root = std::env::temp_dir().join(format!("allomos-sysroot-{}", std::process::id()));
        assert_eq!(
            powershell_in(Some(root.clone())),
            Path::new("powershell.exe")
        );
        assert_eq!(powershell_in(None), Path::new("powershell.exe"));
        let dir = root.join("System32").join("WindowsPowerShell").join("v1.0");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("powershell.exe"), b"").unwrap();
        assert_eq!(
            powershell_in(Some(root.clone())),
            dir.join("powershell.exe")
        );
        std::fs::remove_dir_all(&root).unwrap();
        // `start` takes a program path with a space only in quotes.
        assert!(
            start_line_with(r"C:\Windows\p.exe", "eA==")
                .contains(r#"start "" C:\Windows\p.exe -NoExit"#)
        );
        assert!(
            start_line_with(r"D:\My Win\p.exe", "eA==")
                .contains(r#"start "" "D:\My Win\p.exe" -NoExit"#)
        );
    }

    #[test]
    fn wt_window_name_is_deterministic_safe_and_distinct_per_project() {
        let a = wt_window_name(Path::new(r"C:\allomos-test\quiz"));
        let a_alt = wt_window_name(Path::new("c:/allomos-test/quiz"));
        assert_eq!(a, a_alt);
        assert!(a.starts_with("allomos-quiz-"));
        assert!(
            a.bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        );

        let same_leaf_1 = wt_window_name(Path::new(r"C:\work\app"));
        let same_leaf_2 = wt_window_name(Path::new(r"D:\other\app"));
        assert_ne!(same_leaf_1, same_leaf_2);

        let messy = wt_window_name(Path::new(r"C:\Users\O'Brien; Co\My Project (1)"));
        assert!(messy.starts_with("allomos-my-project-1-"));
        assert!(!messy.contains(';'));
        assert!(!messy.contains(' '));

        let non_ascii = wt_window_name(Path::new(r"C:\项目\换肩"));
        assert!(non_ascii.starts_with("allomos-"));
        assert!(
            non_ascii
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        );
    }

    #[test]
    fn wt_args_open_named_window_tab_with_encoded_powershell() {
        let file = Path::new(r"C:\Users\O'Brien & Co\AppData\Local\Temp\allomos-session-1.ps1");
        let encoded = encoded_command(&bootstrap(file));
        let window = wt_window_name(Path::new(r"C:\allomos-test\quiz"));
        let args = wt_args(&window, &encoded);
        assert_eq!(
            args,
            vec![
                "-w",
                window.as_str(),
                "new-tab",
                "--",
                powershell().display().to_string().as_str(),
                "-NoExit",
                "-NoLogo",
                "-EncodedCommand",
                encoded.as_str(),
            ]
        );
        assert!(
            args.last()
                .unwrap()
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"+/=".contains(&b))
        );

        // Unsafe or empty window names fall back to the default named window.
        assert_eq!(wt_args("", "ZABpAHIA")[1], DEFAULT_WT_WINDOW);
        assert_eq!(wt_args("bad;name", "ZABpAHIA")[1], DEFAULT_WT_WINDOW);
        assert_eq!(wt_args("has space", "ZABpAHIA")[1], DEFAULT_WT_WINDOW);
    }

    #[test]
    fn find_wt_in_finds_first_file_and_skips_missing_or_directories() {
        let root = std::env::temp_dir().join(format!("allomos-wt-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let dir_empty = root.join("empty");
        let dir_subdir = root.join("subdir");
        let dir_first = root.join("first");
        let dir_second = root.join("second");
        std::fs::create_dir_all(&dir_empty).unwrap();
        std::fs::create_dir_all(dir_subdir.join("wt.exe")).unwrap();
        std::fs::create_dir_all(&dir_first).unwrap();
        std::fs::create_dir_all(&dir_second).unwrap();

        assert_eq!(find_wt_in(&[dir_empty.clone(), dir_subdir.clone()]), None);

        let first_wt = dir_first.join("wt.exe");
        let second_wt = dir_second.join("wt.exe");
        std::fs::write(&first_wt, b"").unwrap();
        std::fs::write(&second_wt, b"").unwrap();

        assert_eq!(
            find_wt_in(&[
                dir_empty.clone(),
                dir_subdir.clone(),
                dir_first.clone(),
                dir_second.clone(),
            ]),
            Some(first_wt)
        );
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    #[cfg(windows)]
    fn find_wt_detects_installed_windows_apps_alias_when_present() {
        if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
            let alias = PathBuf::from(local_app_data)
                .join("Microsoft")
                .join("WindowsApps")
                .join("wt.exe");
            if alias.symlink_metadata().is_ok() {
                let found = find_wt();
                assert!(
                    found.is_some(),
                    "expected find_wt() to detect installed wt.exe alias at {}",
                    alias.display()
                );
            }
        }
    }

    #[test]
    #[cfg(windows)]
    fn open_powershell_window_with_uses_wt_when_available_and_falls_back_when_missing() {
        use std::time::Duration;

        let root = std::env::temp_dir().join(format!("allomos-open-ps-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();

        // 1. When wt succeeds, it receives `-w <window> new-tab -- powershell.exe -NoExit -NoLogo -EncodedCommand <b64>`.
        let args_log = root.join("wt-args.txt");
        let fake_wt = root.join("fake-wt.cmd");
        std::fs::write(
            &fake_wt,
            format!("@echo %* > \"{}\"\r\n", args_log.display()),
        )
        .unwrap();
        let script_wt = root.join("session-wt.ps1");
        std::fs::write(&script_wt, "exit 0\n").unwrap();

        open_powershell_window_with(&script_wt, "allomos-demo-1234abcd", Some(&fake_wt)).unwrap();
        let recorded = std::fs::read_to_string(&args_log).unwrap();
        let expected_encoded = encoded_command(&bootstrap(&script_wt));
        assert!(recorded.contains(
            "-w allomos-demo-1234abcd new-tab -- powershell.exe -NoExit -NoLogo -EncodedCommand"
        ));
        assert!(recorded.contains(&expected_encoded));

        // 2. When wt is missing (None), it falls back to `cmd.exe /d /c start "" powershell.exe ...`,
        //    executes the script, and removes the script file.
        let marker = root.join("fallback-ran.txt");
        let script_fb = root.join("session-fallback.ps1");
        std::fs::write(
            &script_fb,
            format!(
                "Set-Content -LiteralPath '{}' -Value 'ok'\nexit 0\n",
                marker.display()
            ),
        )
        .unwrap();

        open_powershell_window_with(&script_fb, "allomos-demo-1234abcd", None).unwrap();
        let mut ran = false;
        for _ in 0..50 {
            if marker.is_file() && !script_fb.exists() {
                ran = true;
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        assert!(ran, "fallback cmd start did not execute and remove script");
        assert_eq!(std::fs::read_to_string(&marker).unwrap().trim(), "ok");

        // 3. When wt exits non-zero, it also falls back to `cmd.exe /d /c start`.
        let failing_wt = root.join("fail-wt.cmd");
        std::fs::write(&failing_wt, "@exit /b 1\r\n").unwrap();
        let marker2 = root.join("fallback-after-fail.txt");
        let script_fb2 = root.join("session-fallback2.ps1");
        std::fs::write(
            &script_fb2,
            format!(
                "Set-Content -LiteralPath '{}' -Value 'ok2'\nexit 0\n",
                marker2.display()
            ),
        )
        .unwrap();

        open_powershell_window_with(&script_fb2, "allomos-demo-1234abcd", Some(&failing_wt))
            .unwrap();
        let mut ran2 = false;
        for _ in 0..50 {
            if marker2.is_file() && !script_fb2.exists() {
                ran2 = true;
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        assert!(
            ran2,
            "fallback cmd start did not run after wt exited non-zero"
        );
        assert_eq!(std::fs::read_to_string(&marker2).unwrap().trim(), "ok2");

        let _ = std::fs::remove_dir_all(&root);
    }
}
