use allomos_core::{Iteration, Problem};
use allomos_monitor::flow::{FREQUENCIES, Run, Scope};
use allomos_monitor::registry::Request;

use super::{SetArgs, agent_key, agent_word, difficulties_of, sessions_of};

/// The requests `alm monitor set` leaves for `run`, in the order the run takes them (scope, mode,
/// frequency, agents, then each agent's sessions and range), with what each one says; checked
/// like `start` checks its flags. An agent must be one the run offered.
pub(super) fn set_requests(
    args: &SetArgs,
    run: &Run,
    iterations: &[Iteration],
) -> Result<(Vec<Request>, Vec<String>), Problem> {
    let mut out = Vec::new();
    let mut said = Vec::new();
    if let Some(id) = &args.iteration {
        if !iterations.iter().any(|i| &i.id == id) {
            return Err(Problem::UnknownIteration {
                iteration: id.clone(),
            });
        }
        out.push(Request::Scope {
            scope: Scope::Iteration { id: id.clone() },
        });
        said.push(format!("tasks of iteration {id}"));
    } else if args.all_tasks {
        out.push(Request::Scope { scope: Scope::All });
        said.push("every ready task".to_string());
    }
    if let Some(mode) = &args.mode {
        let quiet = match mode.trim() {
            "quiet" => true,
            "normal" => false,
            other => {
                return Err(Problem::BadUsage {
                    detail: format!("--mode {other}: use quiet or normal"),
                });
            }
        };
        out.push(Request::Mode { quiet });
        said.push(format!("{} mode", if quiet { "quiet" } else { "normal" }));
    }
    if let Some(every) = args.every {
        if !FREQUENCIES.contains(&every) {
            return Err(Problem::BadUsage {
                detail: format!(
                    "--every {every}: use one of 1, 5, 10, 30, 60, 90 or 120 (minutes)"
                ),
            });
        }
        out.push(Request::Every { minutes: every });
        said.push(format!("every {every} min"));
    }
    let mut agents = run.agents.clone();
    if !args.agents.is_empty() {
        agents.clear();
        for given in &args.agents {
            let id = agent_key(given)?;
            if !run.offered.contains(&id) {
                return Err(Problem::BadUsage {
                    detail: format!(
                        "--agent {given}: not one of the agents this run can give tasks to ({}); start another monitor for it",
                        run.offered
                            .iter()
                            .map(|a| agent_word(a))
                            .collect::<Vec<_>>()
                            .join(", ")
                    ),
                });
            }
            if !agents.contains(&id) {
                agents.push(id);
            }
        }
        out.push(Request::Agents {
            agents: agents.clone(),
        });
        said.push(format!(
            "agents {}",
            agents
                .iter()
                .map(|a| agent_word(a))
                .collect::<Vec<_>>()
                .join(", ")
        ));
    }
    for (agent, count) in sessions_of(&args.sessions, &agents)? {
        said.push(format!("{} sessions {count}", agent_word(&agent)));
        out.push(Request::Sessions { agent, count });
    }
    for (agent, range) in difficulties_of(&args.difficulty, &agents)? {
        let targets = match agent {
            Some(a) => vec![a],
            None => agents.clone(),
        };
        for a in targets {
            said.push(format!("{} difficulty {range}", agent_word(&a)));
            out.push(Request::Difficulty {
                agent: a,
                range: range.clone(),
            });
        }
    }
    Ok((out, said))
}
