//! Find the AI agents on this computer and ask them to add Allomos's instructions to a
//! project (task A03-03). Allomos opens each agent with the request typed in for the person to
//! send, or, for a terminal agent on macOS, given to it at once (Task-A03-marina834); the
//! picker says which before the person chooses.

use std::path::{Path, PathBuf};

use allomos_core::Problem;
use allomos_monitor::session_tab::SessionTab;
use serde::Serialize;

// Starting terminal agents moved to the monitor crate, shared with `alm monitor` (Task-A03-cow112).
use allomos_monitor::flow::Choice;
use allomos_monitor::terminal::{
    REQUEST_ARG, ask_failed, find_magpie_claude, find_tool, home, name, open_terminal,
    powershell_script, session_command_with_quiet, tool_dirs, workspace_dirs,
};
pub use allomos_monitor::terminal::{
    applescript_string, command, new_console, powershell, powershell_quote, shell_quote,
};

/// One agent the person can ask.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Agent {
    /// `claude_cli`, `claude_app`, `claude_magpie_cli`, `claude_magpie_app`, `codex_cli`,
    /// `codex_app` or `antigravity_cli` (Google Antigravity's `agy`, Task-A03-queen969).
    pub id: String,
    /// What was found: the command's path, or the app's name.
    pub found: String,
    /// How it will be asked: `link` (the request arrives typed in), `sent` (a terminal opens in
    /// the project folder and the agent is given the request at once: the terminal agents on
    /// macOS, Task-A03-marina834) or `paste` (a terminal opens with the request on the clipboard,
    /// or Magpie Claude desktop app opens while the picker shows the manual copy box).
    pub how: String,
}

/// Read an app bundle's `Info.plist` as JSON via `plutil`.
fn app_plist(app: &Path) -> Option<serde_json::Value> {
    let out = command("/usr/bin/plutil")
        .args(["-convert", "json", "-o", "-"])
        .arg(app.join("Contents/Info.plist"))
        .output()
        .ok()?;
    serde_json::from_slice::<serde_json::Value>(&out.stdout).ok()
}

/// The URL schemes an app bundle says it opens (from its `Info.plist`, read with `plutil`).
fn app_schemes(app: &Path) -> Vec<String> {
    let Some(info) = app_plist(app) else {
        return Vec::new();
    };
    info["CFBundleURLTypes"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|t| {
            t["CFBundleURLSchemes"]
                .as_array()
                .cloned()
                .unwrap_or_default()
        })
        .filter_map(|s| s.as_str().map(str::to_lowercase))
        .collect()
}

const MAGPIE_CLAUDE_APP_NAME: &str = "Claude Magpie.app";
const MAGPIE_CLAUDE_BUNDLE_ID: &str = "ai.usemagpie.claude-desktop";

/// Find `Claude Magpie.app` in `dirs`, verifying its `CFBundleIdentifier`.
fn find_magpie_app_in(dirs: &[PathBuf]) -> Option<PathBuf> {
    dirs.iter()
        .map(|d| d.join(MAGPIE_CLAUDE_APP_NAME))
        .find(|app| {
            app_plist(app)
                .and_then(|info| info["CFBundleIdentifier"].as_str().map(str::to_string))
                .as_deref()
                == Some(MAGPIE_CLAUDE_BUNDLE_ID)
        })
}

fn find_magpie_app(home: &Path) -> Option<PathBuf> {
    if !cfg!(target_os = "macos") {
        return None;
    }
    let dirs = [home.join("Applications"), PathBuf::from("/Applications")];
    find_magpie_app_in(&dirs)
}

/// The Magpie Claude desktop app on this computer; `None` when there is none, or not on macOS.
pub(crate) fn magpie_app() -> Option<PathBuf> {
    find_magpie_app(&home())
}

/// Apps known to open each agent's links, checked first: reading every app's `Info.plist` takes
/// about two seconds on a full Applications folder.
const KNOWN_APPS: &[(&str, &[&str])] = &[
    ("claude", &["Claude.app"]),
    ("claude-cli", &["Claude Code URL Handler.app"]),
    ("codex", &["Codex.app", "ChatGPT.app"]),
];

/// The first app in `dirs` that opens `scheme://` links: a known app first, else any app.
fn find_app(scheme: &str, dirs: &[PathBuf]) -> Option<PathBuf> {
    let known = KNOWN_APPS
        .iter()
        .filter(|(s, _)| *s == scheme)
        .flat_map(|(_, names)| names.iter())
        .flat_map(|name| dirs.iter().map(move |d| d.join(name)))
        .find(|app| app_schemes(app).iter().any(|s| s == scheme));
    known.or_else(|| scan_apps(scheme, dirs))
}

fn scan_apps(scheme: &str, dirs: &[PathBuf]) -> Option<PathBuf> {
    dirs.iter()
        .filter_map(|d| std::fs::read_dir(d).ok())
        .flatten()
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "app"))
        .find(|app| app_schemes(app).iter().any(|s| s == scheme))
}

fn app_name(app: &Path) -> String {
    app.file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default()
}

/// The app Windows opens `scheme://` links with, as the person would name it (`Claude`), read
/// from the registry with `reg` (which looks at the person's own and the computer's settings).
fn registered_app(scheme: &str) -> Option<String> {
    let out = command("reg")
        .args([
            "query",
            &format!(r"HKCR\{scheme}\shell\open\command"),
            "/ve",
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let value = reg_default_value(&String::from_utf8_lossy(&out.stdout))?;
    let name = program_name(&value)?;
    let mut chars = name.chars();
    let first = chars.next()?;
    Some(first.to_uppercase().chain(chars).collect())
}

/// The default value in `reg query … /ve` output: the text after its type on the value's line.
/// The value's own name (`(Default)`) is translated on some systems, so the type is looked for.
fn reg_default_value(output: &str) -> Option<String> {
    output.lines().find_map(|line| {
        ["REG_EXPAND_SZ", "REG_SZ"].iter().find_map(|kind| {
            let (_, rest) = line.split_once(&format!("    {kind}    "))?;
            let rest = rest.trim();
            (!rest.is_empty()).then(|| rest.to_string())
        })
    })
}

/// The program's file name without `.exe` in a Windows command line such as
/// `"C:\Program Files\Claude\claude.exe" --open-url "%1"`.
fn program_name(command_line: &str) -> Option<String> {
    let program = match command_line.strip_prefix('"') {
        Some(rest) => rest.split('"').next()?,
        None => {
            let lower = command_line.to_lowercase();
            match lower.find(".exe") {
                Some(i) => &command_line[..i + 4],
                None => command_line.split_whitespace().next()?,
            }
        }
    };
    let file = program.rsplit(['\\', '/']).next()?;
    let stem = file
        .strip_suffix(".exe")
        .or_else(|| file.strip_suffix(".EXE"))
        .unwrap_or(file);
    (!stem.is_empty()).then(|| stem.to_string())
}

/// The app that opens `scheme://` links, by name: on macOS from the Applications folders, on
/// Windows from the system's association (Store / MSIX apps too, Task-A03-market139), else the
/// registry's command line.
fn link_app(scheme: &str, home: &Path) -> Option<String> {
    if cfg!(windows) {
        crate::link_handler::protocol_app_name(scheme).or_else(|| registered_app(scheme))
    } else {
        let apps = [PathBuf::from("/Applications"), home.join("Applications")];
        find_app(scheme, &apps).map(|app| app_name(&app))
    }
}

/// The agents found on this computer (macOS and Windows).
pub fn find_agents() -> Vec<Agent> {
    if !cfg!(any(target_os = "macos", windows)) {
        return Vec::new();
    }
    let home = home();
    let tools = tool_dirs(&home);
    let mut agents = Vec::new();
    let macos = cfg!(target_os = "macos");
    if let Some(claude) = find_tool("claude", &tools) {
        let how = terminal_how("claude_cli", macos, link_app("claude-cli", &home).is_some());
        agents.push(Agent {
            id: "claude_cli".into(),
            found: claude.display().to_string(),
            how: how.into(),
        });
    }
    if let Some(app) = link_app("claude", &home) {
        agents.push(Agent {
            id: "claude_app".into(),
            found: app,
            how: "link".into(),
        });
    }
    if let Some(magpie) = find_magpie_claude(&tools) {
        agents.push(Agent {
            id: "claude_magpie_cli".into(),
            found: magpie.display().to_string(),
            how: terminal_how("claude_magpie_cli", macos, false).into(),
        });
    }
    if let Some(app) = find_magpie_app(&home) {
        agents.push(Agent {
            id: "claude_magpie_app".into(),
            found: app_name(&app),
            how: "paste".into(),
        });
    }
    if let Some(codex) = find_tool("codex", &tools) {
        agents.push(Agent {
            id: "codex_cli".into(),
            found: codex.display().to_string(),
            how: terminal_how("codex_cli", macos, false).into(),
        });
    }
    if let Some(app) = link_app("codex", &home) {
        agents.push(Agent {
            id: "codex_app".into(),
            found: app,
            how: "link".into(),
        });
    }
    // Google Antigravity's command-line agent (Task-A03-queen969): its installer puts `agy` in
    // `~/.local/bin`. The Antigravity app and editor plug-ins are not offered (approver,
    // 2026-11-07).
    if let Some(agy) = find_tool("agy", &tools) {
        agents.push(Agent {
            id: "antigravity_cli".into(),
            found: agy.display().to_string(),
            how: terminal_how("antigravity_cli", macos, false).into(),
        });
    }
    agents
}

/// How a terminal agent is asked when the person opens it (Task-A03-marina834, Task-A03-fair193).
/// On macOS a short line starts the shared start script (never the `claude-cli://` link, whose
/// Base64 command line Terminal typed and cut off at 1024 bytes). Claude Code, Codex and
/// Antigravity are then `paste`, as on Windows: they start without the request, which waits on the
/// clipboard for the person; Magpie Claude is still `sent` it at once. On Windows, as before:
/// Claude Code by its link when one is registered, Antigravity's `agy` is sent it on its command
/// line (approver, 2026-11-09), the others paste. Automatic monitoring is not asked through here.
fn terminal_how(id: &str, macos: bool, claude_link: bool) -> &'static str {
    match (macos, id) {
        (true, "claude_magpie_cli") => "sent",
        (true, _) => "paste",
        (false, "claude_cli") if claude_link => "link",
        (false, "antigravity_cli") => "sent",
        _ => "paste",
    }
}

/// Percent-encode a link's query value (everything but unreserved characters).
pub fn encode(text: &str) -> String {
    let mut out = String::new();
    for b in text.bytes() {
        if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

/// The link that opens `agent` in `project` with `request` typed in, if it has one.
pub fn link(agent: &str, project: &Path, request: &str) -> Option<String> {
    let folder = encode(&project.display().to_string());
    let q = encode(request);
    match agent {
        "claude_cli" => Some(format!("claude-cli://open?cwd={folder}&q={q}")),
        "claude_app" => Some(format!("claude://code/new?folder={folder}&q={q}")),
        "codex_app" => Some(format!("codex://threads/new?path={folder}&prompt={q}")),
        _ => None,
    }
}

/// A line added to the request when several agents are asked at once, so they do not write twice.
pub fn shared_note(agents: &[String], language: &str) -> Option<String> {
    if agents.len() < 2 {
        return None;
    }
    let names: Vec<&str> = agents.iter().map(|a| name(a)).collect();
    Some(match language {
        "zh-CN" => format!(
            "注意：{} 同时收到了这个请求。请先阅读 AGENTS.md 和 CLAUDE.md；\
如果其中已经有 Allomos 的说明，只需检查，不要做其他改动。",
            names.join("和")
        ),
        "ja" => format!(
            "注意：{} にも同時に同じ依頼をしています。まず AGENTS.md と CLAUDE.md を読み、\
Allomos の説明がすでにあれば確認だけにして、ほかは変えないでください。",
            names.join("と")
        ),
        _ => format!(
            "Note: {} were asked to do this at the same time. Read AGENTS.md and CLAUDE.md first; \
if Allomos's instructions are already there, only check them and change nothing else.",
            names.join(" and ")
        ),
    })
}

/// For an agent opened through a link, which starts outside any window the app controls: the
/// line that names the app's own `alm` by its full path, only when the person's shell would find
/// a different one (task A03-16; the owner's wording, 2026-10-14). `None` with no `alm` beside
/// the app.
fn own_alm_line(own: Option<&Path>, shell: Option<&Path>) -> Option<String> {
    let own = own?;
    (shell != Some(own)).then(|| {
        format!(
            "In this task, run `alm` as `{}`, every time, never as plain `alm`.",
            own.display()
        )
    })
}

/// `request` with [`own_alm_line`] first, when there is one.
fn with_own_alm(request: &str, own: Option<&Path>, shell: Option<&Path>) -> String {
    match own_alm_line(own, shell) {
        Some(line) => format!("{line}\n\n{request}"),
        None => request.to_string(),
    }
}

/// The request as an agent opened through a link gets it: with [`own_alm_line`] first when the
/// person's shell would find another `alm`. The **Manual** choice (Task-A05-06) shows the same
/// text, since the AI it is pasted into also starts outside any window the app controls.
pub fn link_request(request: &str, own: Option<&Path>) -> String {
    match own {
        Some(own) => with_own_alm(
            request,
            Some(own),
            crate::alm_command::shell_alm().as_deref(),
        ),
        None => request.to_string(),
    }
}

/// Put `text` on the clipboard (the **Copy** button of the Manual choice, Task-A05-06) and check
/// it landed (Task-A03-layer160): the person must either find exactly that text on the clipboard
/// when they paste, or see a message here — never a silent no-op.
pub fn copy_text(text: &str) -> Result<(), Problem> {
    copy_to_clipboard(text).map_err(|e| Problem::ClipboardFailed {
        detail: e.to_string(),
    })?;
    clipboard_holds(text).map_err(|e| Problem::ClipboardFailed {
        detail: e.to_string(),
    })
}

/// Open one agent in `project` with `request`: through its link, or in a new terminal window that
/// is given the request at once (macOS, Task-A03-marina834) or has it on the clipboard (Windows,
/// and on macOS too but for Magpie Claude, Task-A03-fair193). Either way the agent is pointed at the app's own `alm`
/// (Task-A03-16). Antigravity in a terminal also adds the taskbag at `taskbag` and its other
/// project folders to its workspace (Task-A03-latch882).
pub fn ask(agent: &Agent, project: &Path, taskbag: &Path, request: &str) -> Result<(), Problem> {
    ask_with_terminal(agent, project, taskbag, request, false, false).map(drop)
}

/// Open the agent and return the macOS tab when Terminal starts it directly. For a task's
/// Claude Code launch, use Terminal itself so the notice can bring that exact tab forward.
/// `quiet` (Task-A03-elixir571): the launched terminal agent gets the same permission parameters
/// as a quiet monitored session, from the monitor's own builders — never a second set here.
pub fn ask_with_terminal(
    agent: &Agent,
    project: &Path,
    taskbag: &Path,
    request: &str,
    track_claude: bool,
    quiet: bool,
) -> Result<Option<SessionTab>, Problem> {
    let id = agent.id.as_str();
    if !cfg!(any(target_os = "macos", windows)) {
        return Err(ask_failed(id, "not available on this system yet"));
    }
    let own_alm = crate::alm_command::own();
    let macos = cfg!(target_os = "macos");
    let track_claude = track_claude && macos && matches!(id, "claude_cli" | "claude_magpie_cli");
    if id == "claude_magpie_app" {
        let app = find_magpie_app(&home())
            .ok_or_else(|| ask_failed(id, "Claude Magpie.app was not found"))?;
        return open_app(&app).map(|()| None).map_err(|e| ask_failed(id, e));
    }
    if agent.how == "link" && !(macos && is_terminal_agent(id)) {
        let request = link_request(request, own_alm.as_deref());
        if let Some(url) = link(id, project, &request) {
            return open_link(&url)
                .map(|()| None)
                .map_err(|e| ask_failed(id, e));
        }
    }
    let alm_dir = own_alm.as_deref().and_then(Path::parent);
    if !is_terminal_agent(id) {
        return Err(ask_failed(id, "no way to open it"));
    }
    if macos {
        // Every terminal agent: the request goes into a private file, the window types only a
        // short line, and the shared start script reads, checks and removes it and starts the
        // agent with it, as the monitor does (Task-A03-marina834). Codex gets the monitor's
        // command for the chosen mode: its `workspace-write` sandbox with the taskbag and its
        // project folders writable, and in quiet mode its no-approval policy (Task-A03-elixir571);
        // Antigravity adds them to its workspace (Task-A03-latch882) and in quiet mode its
        // session-only `--settings`; Claude Code allows alm/tests, adds only permanently trusted
        // folders, and keeps auto mode if already default (Task-A03-emu042, Task-A03-lava982),
        // or starts in `auto` without `--add-dir` in quiet mode, like the monitor.
        let program = session_program(id, taskbag, project, quiet)
            .ok_or_else(|| ask_failed(id, "no way to open it"))?;
        if terminal_how(id, true, false) == "paste" {
            // Claude Code, Codex, Antigravity (Task-A03-fair193): started without the request;
            // the request goes on the clipboard, read back, for the person to paste and send.
            copy_text(request)?;
            let tab = open_terminal(id, project, "", without_request(&program), alm_dir, true)?;
            return Ok(tab.filter(|_| track_claude));
        }
        let tab = open_terminal(id, project, request, &program, alm_dir, true)?;
        return Ok(tab.filter(|_| track_claude));
    }
    // Windows, as before: PowerShell, with the request on the clipboard to paste. A Codex session
    // gets the taskbag's folders only in quiet mode, like the monitor's quiet Windows session.
    let dirs = if id == "codex_cli" && !quiet {
        Vec::new()
    } else {
        workspace_dirs(taskbag, project)
    };
    copy_to_clipboard(request).map_err(|e| ask_failed(id, e))?;
    let script = powershell_script(
        id,
        project,
        &agent.found,
        alm_dir,
        &dirs,
        quiet,
        Some(taskbag),
    );
    new_console(powershell())
        .args(["-NoExit", "-NoLogo", "-Command", &script])
        .spawn()
        .map(|_| None)
        .map_err(|e| ask_failed(id, e))
}

/// Claude Code, Magpie Claude, Codex and Antigravity in a terminal.
fn is_terminal_agent(id: &str) -> bool {
    matches!(
        id,
        "claude_cli" | "claude_magpie_cli" | "codex_cli" | "antigravity_cli"
    )
}

/// `program` without the start script's request argument (and Claude Code's `--` or `agy`'s `-i`
/// before it), so the agent starts with nothing to do (Task-A03-fair193).
fn without_request(program: &str) -> &str {
    let rest = program
        .strip_suffix(REQUEST_ARG)
        .unwrap_or(program)
        .trim_end();
    let rest = rest.strip_suffix(" --").unwrap_or(rest);
    rest.strip_suffix(" -i").unwrap_or(rest).trim_end()
}

/// The macOS command line an app-launched terminal agent gets: the monitor's own builder with the
/// same folders and taskbag (as its runner passes them), so quiet and normal permissions have one
/// source (Task-A03-elixir571). `taskbag` matters only to a quiet Antigravity session's rules.
fn session_program(id: &str, taskbag: &Path, project: &Path, quiet: bool) -> Option<String> {
    session_command_with_quiet(
        id,
        None,
        quiet,
        &workspace_dirs(taskbag, project),
        Some(taskbag),
        &Choice::default(),
        None,
        None,
    )
}

/// Open an app bundle on macOS (`open -a <app>`).
fn open_app(app: &Path) -> Result<(), String> {
    let status = command("open")
        .arg("-a")
        .arg(app)
        .status()
        .map_err(|e| e.to_string())?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| "the app did not open".to_string())
}

/// Open `url` with the app the system has for its scheme.
pub(crate) fn open_link(url: &str) -> Result<(), String> {
    if cfg!(windows) {
        // Windows' own handler for links; it reports no useful exit status, so starting it counts.
        return command("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
            .map(drop)
            .map_err(|e| e.to_string());
    }
    let status = command("open")
        .arg(url)
        .status()
        .map_err(|e| e.to_string())?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| "the link did not open".to_string())
}
/// `text` as Windows' `clip` reads Unicode: UTF-16 with a byte-order mark. Without the mark it
/// reads the console's code page, which turns Chinese and Japanese into question marks.
/// macOS writes the pasteboard itself since Task-A03-layer160, so this is Windows' alone (and
/// kept for the test).
#[cfg(any(not(target_os = "macos"), test))]
fn utf16_with_bom(text: &str) -> Vec<u8> {
    let mut bytes = vec![0xFF, 0xFE];
    bytes.extend(text.encode_utf16().flat_map(u16::to_le_bytes));
    bytes
}

/// Put `text` on the clipboard. macOS writes the general pasteboard itself (Task-A03-layer160):
/// starting `pbcopy` and hoping could only report that the child was started, never whether the
/// text got through, which is how a **Copy** that copies nothing stayed silent. Elsewhere the
/// command's own exit status is checked now, as it never was.
fn copy_to_clipboard(text: &str) -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        pasteboard_write(text)
    }
    #[cfg(not(target_os = "macos"))]
    {
        use std::io::Write;
        let (program, bytes) = if cfg!(windows) {
            ("clip.exe", utf16_with_bom(text))
        } else {
            ("/usr/bin/pbcopy", text.as_bytes().to_vec())
        };
        let mut child = command(program)
            .stdin(std::process::Stdio::piped())
            .spawn()?;
        child.stdin.take().expect("piped stdin").write_all(&bytes)?;
        let status = child.wait()?;
        if status.success() {
            Ok(())
        } else {
            Err(std::io::Error::other(format!(
                "{program} exited with {status}"
            )))
        }
    }
}

/// Whether the clipboard really holds `text` now (Task-A03-layer160). Only macOS can be asked
/// here without starting another command; elsewhere the copy command's exit status above is all
/// there is, and it was checked.
fn clipboard_holds(text: &str) -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        pasteboard_check(text)
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = text;
        Ok(())
    }
}

/// macOS (Task-A03-layer160): write the general pasteboard directly, which answers whether it
/// took the text.
#[cfg(target_os = "macos")]
fn pasteboard_write(text: &str) -> std::io::Result<()> {
    use objc2::rc::autoreleasepool;
    use objc2_app_kit::{NSPasteboard, NSPasteboardType, NSPasteboardTypeString};
    use objc2_foundation::NSString;

    autoreleasepool(|_| {
        let board = NSPasteboard::generalPasteboard();
        let value = NSString::from_str(text);
        board.clearContents();
        // SAFETY: reading AppKit's own pasteboard-type constant; no thread rule applies to it.
        let kind: &NSPasteboardType = unsafe { NSPasteboardTypeString };
        if board.setString_forType(&value, kind) {
            Ok(())
        } else {
            Err(std::io::Error::other("the pasteboard refused the text"))
        }
    })
}

/// macOS (Task-A03-layer160): read the pasteboard back and compare, so a **Copy** that did not
/// land says so instead of waiting to be found out at paste time.
#[cfg(target_os = "macos")]
fn pasteboard_check(text: &str) -> std::io::Result<()> {
    use objc2::rc::autoreleasepool;
    use objc2_app_kit::{NSPasteboard, NSPasteboardType};

    autoreleasepool(|_| {
        let board = NSPasteboard::generalPasteboard();
        // SAFETY: reading AppKit's own pasteboard-type constant; no thread rule applies to it.
        let kind: &NSPasteboardType = unsafe { objc2_app_kit::NSPasteboardTypeString };
        match board.stringForType(kind) {
            Some(held) if held.to_string() == text => Ok(()),
            Some(_) => Err(std::io::Error::other(
                "the clipboard holds something else now",
            )),
            None => Err(std::io::Error::other("the clipboard holds no text")),
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use allomos_monitor::terminal::session_command;

    #[test]
    fn links_carry_the_folder_and_request_encoded() {
        let p = Path::new("/Users/a b/proj");
        assert_eq!(encode("a b/ü&"), "a%20b%2F%C3%BC%26");
        assert_eq!(
            link("claude_cli", p, "Hi & bye").unwrap(),
            "claude-cli://open?cwd=%2FUsers%2Fa%20b%2Fproj&q=Hi%20%26%20bye"
        );
        assert_eq!(
            link("claude_app", p, "x").unwrap(),
            "claude://code/new?folder=%2FUsers%2Fa%20b%2Fproj&q=x"
        );
        assert_eq!(
            link("codex_app", p, "x").unwrap(),
            "codex://threads/new?path=%2FUsers%2Fa%20b%2Fproj&prompt=x"
        );
        assert_eq!(link("codex_cli", p, "x"), None);
    }

    /// Task-A03-fair193: opened by the person on macOS, Claude Code, Codex and Antigravity are
    /// `paste` (even with Claude Code's `claude-cli://` link registered), Magpie Claude is still
    /// `sent`; Windows is as before, Antigravity's `agy` being sent its request there.
    #[test]
    fn manual_terminal_agents_paste_on_macos_and_windows_is_unchanged() {
        for id in ["claude_cli", "codex_cli", "antigravity_cli"] {
            assert_eq!(terminal_how(id, true, true), "paste");
            assert_eq!(terminal_how(id, true, false), "paste");
        }
        assert_eq!(terminal_how("claude_magpie_cli", true, false), "sent");
        assert_eq!(terminal_how("claude_cli", false, true), "link");
        assert_eq!(terminal_how("claude_cli", false, false), "paste");
        assert_eq!(terminal_how("claude_magpie_cli", false, true), "paste");
        assert_eq!(terminal_how("codex_cli", false, true), "paste");
        assert_eq!(terminal_how("antigravity_cli", false, false), "sent");
        assert!(is_terminal_agent("claude_cli") && !is_terminal_agent("claude_app"));
        assert!(is_terminal_agent("claude_magpie_cli") && !is_terminal_agent("claude_magpie_app"));
    }

    /// Task-A03-fair193: a manual Claude Code, Codex or Antigravity on macOS starts from the same
    /// short start line with no request: its command loses the request argument (and the `--` or
    /// `-i` before it) and nothing else; the monitor's command still carries the request.
    #[test]
    fn manual_terminal_agents_on_macos_start_without_the_request() {
        let taskbag = Path::new("/p/.allomos/taskbag");
        let project = Path::new("/p");
        for (id, start) in [
            ("claude_cli", "claude "),
            ("codex_cli", "codex "),
            ("antigravity_cli", "agy "),
        ] {
            for quiet in [false, true] {
                let monitor = session_program(id, taskbag, project, quiet).unwrap();
                assert!(monitor.ends_with(REQUEST_ARG), "{monitor}");
                let manual = without_request(&monitor);
                assert!(!manual.contains("allomos_request"), "{manual}");
                assert!(manual.starts_with(start), "{manual}");
                assert!(
                    !manual.ends_with("--") && !manual.ends_with(" -i"),
                    "{manual}"
                );
                let kept = monitor.strip_suffix(REQUEST_ARG).unwrap().trim_end();
                assert!(
                    kept.starts_with(manual),
                    "only the tail goes: {kept} / {manual}"
                );
                assert!(kept.len() - manual.len() <= 3, "{kept} / {manual}");
            }
        }
    }

    /// Task-A03-marina834, A03-lava982: the app's terminal commands are the monitor's normal-mode
    /// commands (no `claude-cli://`, request from the start script). Codex and Antigravity keep
    /// their `--add-dir` flags; Claude Code separates desktop/normal opens from quiet monitoring.
    #[test]
    fn the_apps_terminal_commands_are_the_monitors() {
        use allomos_monitor::flow::Choice;
        use allomos_monitor::permissions::{CLAUDE_ALLOWED_TOOLS, ClaudeDefaultMode, ClaudeEnv};
        use allomos_monitor::terminal::session_command_with_quiet;

        let dirs = [PathBuf::from("/w/tb/.allomos/taskbag")];
        let claude = session_command("claude_cli", None, &dirs).unwrap();
        assert!(claude.starts_with(&format!("claude --allowedTools '{CLAUDE_ALLOWED_TOOLS}' ")));
        assert!(!claude.contains("claude-cli://"));
        assert!(!claude.contains("--add-dir '/w/tb/.allomos/taskbag'"));
        assert!(claude.ends_with(" \"$allomos_request\""));

        // Explicit env: desktop/normal open vs quiet monitoring for Claude Code.
        let trusted_other = ClaudeEnv {
            default_mode: ClaudeDefaultMode::Other,
            state_json: Some(
                r#"{"projects":{"/w/tb/.allomos/taskbag":{"hasTrustDialogAccepted":true}}}"#.into(),
            ),
        };
        let desktop_other = session_command_with_quiet(
            "claude_cli",
            None,
            false,
            &dirs,
            None,
            &Choice::default(),
            None,
            Some(&trusted_other),
        )
        .unwrap();
        assert_eq!(
            desktop_other,
            format!(
                "claude --allowedTools '{CLAUDE_ALLOWED_TOOLS}' --add-dir '/w/tb/.allomos/taskbag' --permission-mode acceptEdits \"$allomos_request\""
            )
        );
        let desktop_auto = session_command_with_quiet(
            "claude_cli",
            None,
            false,
            &dirs,
            None,
            &Choice::default(),
            None,
            Some(&ClaudeEnv {
                default_mode: ClaudeDefaultMode::Auto,
                state_json: None,
            }),
        )
        .unwrap();
        assert_eq!(
            desktop_auto,
            format!("claude --allowedTools '{CLAUDE_ALLOWED_TOOLS}' -- \"$allomos_request\"")
        );
        let monitor_quiet = session_command_with_quiet(
            "claude_cli",
            Some("sess-1"),
            true,
            &dirs,
            None,
            &Choice::default(),
            None,
            Some(&trusted_other),
        )
        .unwrap();
        assert_eq!(
            monitor_quiet,
            format!(
                "claude --session-id 'sess-1' --allowedTools '{CLAUDE_ALLOWED_TOOLS}' --permission-mode auto \"$allomos_request\""
            )
        );

        assert_eq!(
            session_command("codex_cli", None, &dirs).unwrap(),
            "codex --sandbox workspace-write --add-dir '/w/tb/.allomos/taskbag' \"$allomos_request\""
        );
        assert_eq!(
            session_command("antigravity_cli", None, &dirs).unwrap(),
            "agy --add-dir '/w/tb/.allomos/taskbag' -i \"$allomos_request\""
        );
    }

    /// Task-A03-elixir571: the command `ask_with_terminal` starts a terminal agent with (its
    /// `session_program`) is the monitor's own command for the same mode: quiet carries the
    /// no-approval policy / session-only `--settings`, normal keeps the existing behavior.
    #[test]
    fn a_quiet_app_launch_carries_the_monitors_quiet_parameters() {
        let taskbag = Path::new("/tmp/allomos-a03-elixir571/.allomos/taskbag");
        let project = Path::new("/tmp/allomos-a03-elixir571");
        for id in ["codex_cli", "antigravity_cli"] {
            let quiet = session_program(id, taskbag, project, true).unwrap();
            let normal = session_program(id, taskbag, project, false).unwrap();
            match id {
                "codex_cli" => {
                    assert!(quiet.contains("--ask-for-approval never"), "{quiet}");
                    assert!(quiet.contains("--config sandbox_workspace_write.network_access=true"));
                    assert!(normal.contains("codex --sandbox workspace-write"));
                }
                _ => assert!(quiet.contains("--settings '"), "{quiet}"),
            }
            assert!(
                !normal.contains("--ask-for-approval") && !normal.contains("--settings"),
                "{normal}"
            );
        }
        // Claude Code quiet: `--permission-mode auto` unless the person already bypasses
        // (permissions.rs reads this computer); it never adds a folder in quiet mode.
        let quiet = session_program("claude_cli", taskbag, project, true).unwrap();
        assert!(!quiet.contains("--add-dir"), "{quiet}");
        assert!(
            quiet.contains("--permission-mode auto") || quiet.contains(" -- "),
            "{quiet}"
        );
    }

    #[test]
    fn several_agents_are_told_about_each_other() {
        assert_eq!(shared_note(&["claude_cli".into()], "en"), None);
        let both = ["claude_cli".to_string(), "codex_app".to_string()];
        let note = shared_note(&both, "en").unwrap();
        assert!(note.contains("Claude Code (terminal) and Codex (app)"));
        assert!(shared_note(&both, "ja").unwrap().starts_with("注意："));
        assert!(
            shared_note(&both, "zh-CN")
                .unwrap()
                .contains("同时收到了这个请求")
        );
    }

    #[test]
    fn tools_that_do_not_run_are_not_offered() {
        let dir = std::env::temp_dir().join(format!("allomos-agents-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        // A file named like the tool that is not a working program.
        std::fs::write(dir.join("codex"), "not a program").unwrap();
        assert_eq!(find_tool("codex", std::slice::from_ref(&dir)), None);
        assert_eq!(find_app("codex", std::slice::from_ref(&dir)), None);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn link_requests_name_the_apps_alm_only_when_the_shell_finds_another() {
        let ours = Path::new("/w/tree/target/debug/alm");
        let installed = Path::new("/Applications/Allomos.app/Contents/MacOS/alm");
        assert_eq!(
            with_own_alm("Do it.", Some(ours), Some(installed)),
            "In this task, run `alm` as `/w/tree/target/debug/alm`, every time, never as plain `alm`.\n\nDo it."
        );
        // The shell finds no `alm` at all: named too.
        assert!(with_own_alm("Do it.", Some(ours), None).starts_with("In this task"));
        // The same one: nothing added.
        assert_eq!(with_own_alm("Do it.", Some(ours), Some(ours)), "Do it.");
        // No `alm` beside the app: nothing added.
        assert_eq!(with_own_alm("Do it.", None, Some(installed)), "Do it.");
    }

    #[test]
    fn link_registrations_name_their_app() {
        let out = "\r\nHKEY_CLASSES_ROOT\\claude\\shell\\open\\command\r\n    (Default)    REG_SZ    \"C:\\Users\\王\\AppData\\Local\\AnthropicClaude\\claude.exe\" --protocol-launcher \"%1\"\r\n\r\n";
        let value = reg_default_value(out).unwrap();
        assert!(value.starts_with("\"C:\\Users\\"));
        assert_eq!(program_name(&value).as_deref(), Some("claude"));
        // A translated value name and an unquoted path with spaces.
        let out =
            "    (默认)    REG_EXPAND_SZ    %LOCALAPPDATA%\\Programs\\Codex App\\Codex.exe %1\r\n";
        let value = reg_default_value(out).unwrap();
        assert_eq!(program_name(&value).as_deref(), Some("Codex"));
        assert_eq!(reg_default_value("ERROR: not found"), None);
        assert_eq!(reg_default_value("    (Default)    REG_SZ    \r\n"), None);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn find_magpie_app_checks_bundle_identifier() {
        let dir = std::env::temp_dir().join(format!("allomos-magpie-app-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let app = dir.join(MAGPIE_CLAUDE_APP_NAME);
        let plist = app.join("Contents/Info.plist");
        std::fs::create_dir_all(plist.parent().unwrap()).unwrap();
        std::fs::write(
            &plist,
            r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.example.other</string></dict></plist>"#,
        )
        .unwrap();
        assert_eq!(find_magpie_app_in(std::slice::from_ref(&dir)), None);

        std::fs::write(
            &plist,
            r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>ai.usemagpie.claude-desktop</string></dict></plist>"#,
        )
        .unwrap();
        assert_eq!(
            find_magpie_app_in(std::slice::from_ref(&dir)),
            Some(app.clone())
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn windows_clipboard_text_is_utf16_with_a_mark() {
        assert_eq!(utf16_with_bom("a中"), [0xFF, 0xFE, b'a', 0, 0x2D, 0x4E]);
    }

    /// Task-A03-layer160: **Copy** of the Manual choice reports the truth about the clipboard, so
    /// the dialog can show "Copied" only when the request is really there, and a message when not.
    /// It takes the real clipboard for one test's moment, as no test of the app may touch the
    /// person's files; a machine with no pasteboard (a headless CI) passes it along, like every
    /// GUI check here.
    #[cfg(target_os = "macos")]
    #[test]
    fn copy_text_reports_the_text_it_put_on_the_clipboard() {
        let probe = format!("allomos-copy-check-{}", std::process::id());
        copy_text(&probe).expect("copy_text reports success");
        clipboard_holds(&probe).expect("the clipboard holds what Copy put there");
        copy_text("allomos-copy-check-other").expect("copy_text reports success");
        assert!(
            clipboard_holds(&probe).is_err(),
            "the check must not pass for text the clipboard no longer holds"
        );
    }
}

#[cfg(test)]
mod probe {
    #[test]
    #[ignore = "looks at this computer; run by hand"]
    fn print_found_agents() {
        let start = std::time::Instant::now();
        let found = super::find_agents();
        println!("find_agents took {} ms", start.elapsed().as_millis());
        for a in found {
            println!("{a:?}");
        }
    }
}
