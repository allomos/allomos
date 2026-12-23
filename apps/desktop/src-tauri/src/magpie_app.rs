//! Open a session in the Magpie Claude desktop app, starting the app first when it is not running
//! (Task-A03-owl401; macOS only).
//!
//! `Claude Magpie.app` is a small launcher around its own copy of Claude
//! (`Contents/Helpers/Claude.app`). The copy opens `claude://` links, but has the same bundle ID as
//! the plain Claude app, and macOS gives such links to the plain one. So:
//!
//! - the link always names the copy by its path;
//! - the copy is never started directly: only the launcher gives it Magpie's own folders. Naming
//!   it in `open -a` while it is not running would start it as a plain Claude, so the link is sent
//!   only once the copy is seen running.

use std::path::{Path, PathBuf};
use std::time::Duration;

use allomos_core::Problem;

use crate::agents::command;

/// How long to wait for the app to start, and how often to look.
const START_LIMIT: Duration = Duration::from_secs(30);
const LOOK_EVERY: Duration = Duration::from_millis(250);

/// The Magpie app's own copy of Claude, inside `app` (`Claude Magpie.app`).
fn claude_copy(app: &Path) -> PathBuf {
    app.join("Contents/Helpers/Claude.app")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum State {
    NotRunning,
    Starting,
    /// It has finished launching, so it takes links: one sent at this very moment, before its window
    /// showed anything, opened the session (tried by hand, 2026-12-23).
    Ready,
}

/// Open `url` in the Magpie app at `app`, starting it first when needed. Waits until it is ready;
/// call it off the main thread.
pub fn open(app: &Path, url: &str) -> Result<(), Problem> {
    // One at a time: a second click while the app starts waits for it instead of starting it again.
    static OPENING: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _one = OPENING.lock().unwrap_or_else(|e| e.into_inner());
    let copy = claude_copy(app);
    open_with(
        || state(&copy),
        || run_open(&[app.as_os_str()]),
        || run_open(&["-a".as_ref(), copy.as_os_str(), url.as_ref()]),
        std::thread::sleep,
    )
}

fn open_with(
    mut state: impl FnMut() -> State,
    launch: impl FnOnce() -> Result<(), Problem>,
    send: impl FnOnce() -> Result<(), Problem>,
    mut sleep: impl FnMut(Duration),
) -> Result<(), Problem> {
    let mut now = state();
    if now == State::NotRunning {
        launch()?;
    }
    let mut waited = Duration::ZERO;
    while now != State::Ready {
        if waited >= START_LIMIT {
            return Err(Problem::MagpieNotStarted {
                seconds: START_LIMIT.as_secs().to_string(),
            });
        }
        sleep(LOOK_EVERY);
        waited += LOOK_EVERY;
        now = state();
    }
    send()
}

fn run_open(args: &[&std::ffi::OsStr]) -> Result<(), Problem> {
    let failed = |detail: String| Problem::SessionOpenFailed { detail };
    let status = command("/usr/bin/open")
        .args(args)
        .status()
        .map_err(|e| failed(e.to_string()))?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| failed("Claude Magpie.app did not open".into()))
}

/// Whether the copy of Claude at `copy` runs as Magpie's, as macOS reports it.
#[cfg(target_os = "macos")]
fn state(copy: &Path) -> State {
    use objc2::rc::autoreleasepool;
    use objc2_app_kit::NSRunningApplication;
    use objc2_foundation::NSString;

    let copy = copy.canonicalize().unwrap_or_else(|_| copy.to_path_buf());
    autoreleasepool(|_| {
        let id = NSString::from_str("com.anthropic.claudefordesktop");
        for app in NSRunningApplication::runningApplicationsWithBundleIdentifier(&id) {
            let path = app
                .bundleURL()
                .and_then(|u| u.path())
                .map(|p| PathBuf::from(p.to_string()));
            let Some(path) = path else { continue };
            if path.canonicalize().unwrap_or(path) != copy
                || !has_own_folder(&command_line(app.processIdentifier()))
            {
                continue;
            }
            return if app.isFinishedLaunching() {
                State::Ready
            } else {
                State::Starting
            };
        }
        State::NotRunning
    })
}

#[cfg(not(target_os = "macos"))]
fn state(_copy: &Path) -> State {
    State::NotRunning
}

#[cfg(target_os = "macos")]
fn command_line(pid: i32) -> String {
    command("/bin/ps")
        .args(["-ww", "-o", "command=", "-p", &pid.to_string()])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
        .unwrap_or_default()
}

/// The launcher starts the copy with a data folder of its own; started any other way, the copy is
/// just another plain Claude and does not hold Magpie's sessions.
#[cfg(any(target_os = "macos", test))]
fn has_own_folder(command_line: &str) -> bool {
    command_line.contains(" --user-data-dir=")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::{Cell, RefCell};

    /// Runs `open_with` over what the system reports at each look (the last one repeats); gives
    /// the result and what was done, in order.
    fn run(states: &[State]) -> (Result<(), Problem>, Vec<&'static str>) {
        let done = RefCell::new(Vec::new());
        let look = Cell::new(0);
        let result = open_with(
            || {
                let i = look.replace(look.get() + 1);
                states[i.min(states.len() - 1)]
            },
            || {
                done.borrow_mut().push("launch");
                Ok(())
            },
            || {
                done.borrow_mut().push("send");
                Ok(())
            },
            |_| {},
        );
        (result, done.into_inner())
    }

    #[test]
    fn a_running_app_gets_the_link_at_once() {
        assert_eq!(run(&[State::Ready]), (Ok(()), vec!["send"]));
    }

    #[test]
    fn an_app_that_is_not_running_is_started_first_and_gets_the_link_once_ready() {
        use State::*;
        assert_eq!(
            run(&[NotRunning, NotRunning, Starting, Starting, Ready]),
            (Ok(()), vec!["launch", "send"])
        );
        // Already starting (the person just opened it): not started a second time.
        assert_eq!(run(&[Starting, Ready]), (Ok(()), vec!["send"]));
    }

    #[test]
    fn an_app_that_never_gets_ready_is_reported_and_gets_no_link() {
        let late = Err(Problem::MagpieNotStarted {
            seconds: "30".into(),
        });
        assert_eq!(run(&[State::NotRunning]), (late.clone(), vec!["launch"]));
        assert_eq!(
            run(&[State::NotRunning, State::Starting]),
            (late, vec!["launch"])
        );
    }

    #[test]
    fn a_failed_start_sends_no_link() {
        let failed = Problem::SessionOpenFailed { detail: "x".into() };
        let result = open_with(
            || State::NotRunning,
            || Err(failed.clone()),
            || panic!("the link was sent"),
            |_| {},
        );
        assert_eq!(result, Err(failed.clone()));
    }

    #[test]
    fn only_a_copy_started_by_the_launcher_counts() {
        let copy = "/A/Claude Magpie.app/Contents/Helpers/Claude.app/Contents/MacOS/Claude";
        assert!(has_own_folder(&format!("{copy} --user-data-dir=/x y")));
        assert!(!has_own_folder(copy));
        assert!(!has_own_folder(""));
    }

    /// By hand, on a Mac with the Magpie app (it comes to the front):
    /// `ALLOMOS_MAGPIE_SESSION=local_… cargo test -p allomos-desktop open_by_hand -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn open_by_hand() {
        let id = std::env::var("ALLOMOS_MAGPIE_SESSION").unwrap();
        let app = crate::agents::magpie_app().expect("Claude Magpie.app");
        println!("before: {:?}", state(&claude_copy(&app)));
        let start = std::time::Instant::now();
        let result = open(&app, &crate::sessions::claude_link(&id));
        println!("{result:?} after {:?}", start.elapsed());
        result.unwrap();
    }
}
