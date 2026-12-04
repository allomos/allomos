//! Console windows of their own on Windows, for the person to use: the app's terminal agents
//! ([`new_console`]) and the sessions automatic monitoring starts ([`open_powershell_window`]).

use std::path::Path;
use std::process::{Command, Stdio};

/// A program started in a console window of its own, for the person to use (Windows). Its
/// standard input and output are the parent's: right for the app, whose own are not files.
pub fn new_console(program: &str) -> Command {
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

/// Opens a new PowerShell window that runs `script` and stays open (`-NoExit`), with a console of
/// its own for its input and output (Task-A03-fig113). A monitor running in the background has its
/// output in a log file; Rust always hands a child the parent's standard handles, so a window
/// started straight from it ([`new_console`]) wrote into that log and read no keyboard: it stayed
/// blank and closed. Here `cmd /c start` opens the window, which gives the new console its own
/// handles, and `cmd` itself gets none of the monitor's. The script goes through a private file
/// (`script_file`, which the window removes once read), so no quoting reaches `cmd`.
pub fn open_powershell_window(script_file: &Path) -> std::io::Result<()> {
    let line = start_line(&encoded_command(&bootstrap(script_file)));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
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
        let _ = (line, Stdio::null());
        Err(std::io::Error::new(
            std::io::ErrorKind::Unsupported,
            "a PowerShell window opens on Windows only",
        ))
    }
}

/// What the new window runs first: read the script, remove its file, run it in the window's own
/// scope (so its variables and the agent stay there).
pub fn bootstrap(script_file: &Path) -> String {
    let file = crate::terminal::powershell_quote(&script_file.display().to_string());
    format!(
        "$allomosScript = Get-Content -Raw -Encoding UTF8 -LiteralPath {file}; Remove-Item -LiteralPath {file}; Invoke-Expression $allomosScript"
    )
}

/// `cmd`'s arguments: `start` with an empty title, then PowerShell with the encoded bootstrap.
/// Base64 holds no character `cmd` treats specially.
pub fn start_line(encoded: &str) -> String {
    format!("/d /c start \"\" powershell.exe -NoExit -NoLogo -EncodedCommand {encoded}")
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
        let line = start_line(&encoded_command(&boot));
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
}
