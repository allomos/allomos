//! The panel's × on a lost row reaches the running loop and stays gone in the run's record;
//! no agent is launched in this check (A03-chess597).
use super::*;
use crate::flow::{LostSession, Scope};
use std::fs;

fn lost(id: &str, found: i64) -> LostSession {
    LostSession {
        agent: "claude_cli".into(),
        id: id.into(),
        holder: "claude-old".into(),
        at: found - 60_000,
        found,
        quota: false,
        resets: None,
    }
}

#[test]
fn dismiss_lost_request_removes_one_record_from_the_run_and_persists_it() {
    let dir = std::env::temp_dir().join(format!("allomos-dismiss-{}", new_session_id()));
    fs::create_dir_all(&dir).unwrap();
    let root = allomos_store::init(&dir.join("project"), "test", "Synthetic").unwrap();
    let registry_dir = dir.join("monitors");
    fs::create_dir_all(&registry_dir).unwrap();
    let mut run = Run::start(Scope::All, vec![], vec![], true, 30, now_ms());
    run.lost = vec![lost("A01-7", 100), lost("A01-8", 200)];
    let options = Options {
        taskbag: root,
        language: "en".into(),
        run,
        alm: None,
        updated_from: None,
    };
    let d = registry_dir.clone();
    let handle = std::thread::spawn(move || super::run(&d, "first", options).unwrap());
    let until = |condition: &dyn Fn() -> bool| {
        let start = Instant::now();
        while !condition() {
            assert!(
                start.elapsed() < Duration::from_secs(15),
                "monitor did not settle"
            );
            std::thread::sleep(Duration::from_millis(30));
        }
    };
    until(&|| registry::read_resume(&registry_dir, "first").is_some());
    let request: Request =
        serde_json::from_str(r#"{"action":"dismiss_lost","id":"A01-7","found":100}"#).unwrap();
    registry::ask(&registry_dir, "first", &request).unwrap();
    until(&|| {
        registry::read_resume(&registry_dir, "first")
            .is_some_and(|r| r.run.lost.iter().all(|l| l.id != "A01-7"))
    });
    let record = registry::read_resume(&registry_dir, "first").unwrap();
    // Only that one record went; the other notice, and everything else, stays.
    assert_eq!(
        record
            .run
            .lost
            .iter()
            .map(|l| (l.id.as_str(), l.found))
            .collect::<Vec<_>>(),
        [("A01-8", 200)]
    );
    // Read as a fresh process would after a restart: the dismissed row does not come back, and a
    // later `found` of the same task is a new record that shows.
    let back: Record = serde_json::from_str(&serde_json::to_string(&record).unwrap()).unwrap();
    assert!(back.run.lost.iter().all(|l| l.id != "A01-7"));
    assert!(!record.run.stopping);
    assert!(!handle.is_finished());
    registry::ask(&registry_dir, "first", &Request::StopNow).unwrap();
    until(&|| handle.is_finished());
    handle.join().unwrap();
    fs::remove_dir_all(dir).unwrap();
}
