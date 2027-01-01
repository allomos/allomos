//! What a monitored session is asked, and what the monitor says, in the task language
//! (Task-A03-cow112, moved from the interface's `monitorFlow.ts` and its texts). Languages other
//! than Chinese and Japanese get English.

use crate::session_tab::CloseTexts;

/// The three languages the monitor speaks: the task language when it is one of them, else English.
pub(crate) fn lang(language: &str) -> &'static str {
    match language {
        "zh-CN" | "zh" | "zh-Hans" => "zh-CN",
        "ja" => "ja",
        _ => "en",
    }
}

/// The name an agent passes to `alm claim --session-agent`.
pub fn session_agent(agent: &str) -> &'static str {
    match crate::accounts::base_agent(agent) {
        "claude_cli" => "claude-code",
        "claude_magpie_cli" => "claude-magpie",
        "antigravity_cli" => "antigravity",
        _ => "codex",
    }
}

/// Keep the user's usual quiet-mode instructions, while teaching only monitored Antigravity
/// sessions the exact standalone push form accepted by their temporary allow rule.
fn with_antigravity_push_rule(mode: String, agent: &str, quiet: bool, language: &str) -> String {
    if !quiet || crate::accounts::base_agent(agent) != "antigravity_cli" {
        return mode;
    }
    let instruction = match lang(language) {
        "zh-CN" => {
            "本安静 Antigravity 会话只有单独执行普通推送 `git push origin refs/heads/<branch>`（替换成当前分支名，包括合入后的 `main` 和你自己的工作分支；在工作目录里直接运行，不加 `cd … &&`、`2>&1` 或管道）才会免确认。请始终写完整的 `refs/heads/<branch>`，不要用裸 `git push` 或 `git push origin`（它们不免确认，会停下等待）。任务袋的分享请按 `alm` 打印的完整绝对路径逐条单独运行 `git -C <任务袋> add / commit / push`（沙盒拦住 `.git/` 时在沙盒外运行，不要改写成相对路径）。其他危险推送（`git push origin main` 这类简写、强推、删除、镜像或清理远端分支、推标签、冒号或多 refspec、含 `git -C` 的危险推送）以及 `git reset --hard`、`git clean -f`、`git branch -D`、`rm -rf` 会被直接拒绝，不会弹出确认。被拒后不要换写法、换工具或用脚本绕过：改用允许的写法；确实非做不可时，用 alm wait 搁置并写明要批准的操作。其他操作仍遵守 CLI 的权限确认。"
        }
        "ja" => {
            "この静かな Antigravity セッションで確認なしに実行できる通常の push は、単独の `git push origin refs/heads/<branch>`（マージ後の `main` や自分の作業ブランチ名に置き換え、作業フォルダでそのまま実行し、`cd … &&`、`2>&1`、パイプを付けない）だけです。必ず完全な `refs/heads/<branch>` を使い、裸の `git push` や `git push origin` は使わないでください（自動許可されず確認で止まります）。タスクバッグの共有は、`alm` が表示する絶対パスの `git -C <タスクバッグ> add / commit / push` を 1 つずつ単独で実行してください（サンドボックスが `.git/` を止めたときはサンドボックス外で実行し、相対パスに書き換えないでください）。そのほかの危険な push（`git push origin main` のような省略形、強制 push、削除・mirror・prune、タグの push、コロンや複数 refspec、`git -C` 付きの危険な push）と `git reset --hard`、`git clean -f`、`git branch -D`、`rm -rf` は確認なしにすぐ拒否されます。拒否されたら、書き方や道具を変えたりスクリプトで回避したりせず、許可された書き方を使ってください。どうしても必要なら、承認が必要な操作を書いて alm wait で保留にしてください。それ以外の操作は CLI の権限確認に従ってください。"
        }
        _ => {
            "In this quiet Antigravity session, only a standalone ordinary push written as `git push origin refs/heads/<branch>` (replace it with the current branch name, including `main` after merging and your own working branch; run it as it is in the working folder, without `cd … &&`, `2>&1` or a pipe) is auto-allowed. Always write the full `refs/heads/<branch>` form; never use bare `git push` or `git push origin` (they are not auto-allowed and will stop for confirmation). To share taskbag changes, run each `git -C <taskbag> add / commit / push` command exactly as `alm` prints it with its absolute path, one command at a time (outside the sandbox when the sandbox blocks `.git/`; never rewrite it to a relative path). Short-form pushes (`git push origin main`, tags), force, delete, mirror, prune, colon or multiple refspecs (also after `git -C`), and `git reset --hard`, `git clean -f`, `git branch -D` and `rm -rf` are refused at once, without a prompt. When refused, do not work around it with other wording, tools or scripts: use the allowed form; when you truly need the action, park the task with alm wait, naming the action to approve. Keep every other operation under the CLI's normal permission checks."
        }
    };
    format!("{mode}\n\n{instruction}")
}

/// Who chose the run mode, as the paragraph says it (Task-A03-elixir571).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChosenBy {
    /// Automatic monitoring opened the session; the person chose the mode when starting the run.
    Monitoring,
    /// The person chose the mode in the app's Work on it… / Take over… dialog.
    InApp,
}

/// The one phrase naming who chose the mode, per language.
fn chosen_by_text(chosen: ChosenBy, language: &str) -> &'static str {
    match (lang(language), chosen) {
        ("zh-CN", ChosenBy::Monitoring) => "开始监测的人选的",
        ("zh-CN", ChosenBy::InApp) => "我在「换肩」里选的",
        ("ja", ChosenBy::Monitoring) => "監視を始めた人が選びました",
        ("ja", ChosenBy::InApp) => "私が「肩代」で選びました",
        (_, ChosenBy::Monitoring) => "chosen by the person who started the monitoring",
        (_, ChosenBy::InApp) => "I chose it in Allomos",
    }
}

/// The run-mode paragraph a session started by Allomos for one task carries, in one source shared
/// by automatic monitoring and the task list's Work on it… / Take over… (Task-A03-elixir571): the
/// same quiet / normal instructions, and for a quiet Antigravity session its push rule. Only who
/// chose the mode differs. Normal mode gets a paragraph only from monitoring: Work on it… keeps
/// the request it wrote before when the person chooses normal (approver, in the card).
pub fn run_mode_paragraph(
    id: &str,
    agent: &str,
    quiet: bool,
    chosen: ChosenBy,
    language: &str,
) -> String {
    let by = chosen_by_text(chosen, language);
    let mode = match lang(language) {
        "zh-CN" => {
            if quiet {
                format!(
                    r#"运行模式：安静模式（{by}）。不要停下来等人：常规选择和用户看到的用词、样子都自己决定，做好、合入，并用 alm ai-decided 记下（能截图就附上），批准者在发布前审。下面这些都是常规事，不是问题：提交代码、推送工作分支、分享任务袋（照 alm 打印的命令逐条运行）、心跳、交接说明、进度标签、用词、样式和布局——不要为它们向批准者征求同意，也不要为此停下来提问。只有数据格式、删掉东西、权限和安全、费用、对外影响、改变计划或其他任务的事才是真正的问题；alm wait（以及收尾时的 wrap_up 提问）只留给这些真正问题：带上你的提案，用 alm wait {id} --on "<问题> 提案：<你的提案>" 搁置，然后结束这个会话；不依赖回答、已做完测完的工作先合入。工作都做完了、只剩人的亲手检查时，用 alm done {id} --without-human-check 收尾（还有问题就用 alm ai-decided 记下，不再搁置）。"#,
                    id = id,
                    by = by
                )
            } else {
                format!("运行模式：普通模式（{by}）。需要人时照常问。")
            }
        }
        "ja" => {
            if quiet {
                format!(
                    r#"実行モード：静かなモード（{by}）。人を待って止まらないでください：いつもの選択も、利用者が目にする言葉や見た目も自分で決め、作ってマージし、alm ai-decided で記録してください（撮れるならスクリーンショット付き）。承認者はリリース前に見直します。以下はいつもどりの業務で、質問ではありません：コードのコミット、作業ブランチへの push、タスクバッグの共有（alm が表示するコマンドを 1 つずつ実行）、ハートビート、引き継ぎメモ、進みのラベル、言葉、見た目とレイアウト。これについて承認者に同意を求めたり、止まって聞いてたりしないでください。本当の質問は、データの形式、何かの削除、権限とセキュリティ、費用、外部への影響、計画や他のタスクの変更だけです。alm wait（と終わりの wrap_up の質問）は本当の質問だけに使ってください：あなたの案を添えて alm wait {id} --on "<質問> 案：<あなたの案>" で保留にし、このセッションを終えてください。答えによらない、作業済みでテスト済みの部分は先にマージします。作業がすべて終わり、人の手による確認だけが残ったら alm done {id} --without-human-check で終えてください（質問が残っていれば保留にせず alm ai-decided で記録します）。"#,
                    id = id,
                    by = by
                )
            } else {
                format!(
                    "実行モード：通常のモード（{by}）。人が必要なときはいつもどおり聞いてください。"
                )
            }
        }
        _ => {
            if quiet {
                format!(
                    r#"Run mode: quiet ({by}). Never wait for the person: decide routine choices yourself, and the wording and look users see too: build them, merge them and record them with alm ai-decided (with a screenshot when you can take one); the approver reviews them before release. These are routine, not questions: committing code, pushing the working branch, sharing the taskbag (running each command alm prints), heartbeats, handoff notes, progress labels, wording, style and layout — never ask the approver's agreement for them, and never stop to ask about them. Only data formats, removing things, permissions and security, cost, outside effects and changes to the plan or another task are real questions, and alm wait (and the wrap_up question when wrapping up) is only for those: park one with your proposal, alm wait {id} --on "<the question> Proposal: <yours>", then end this session; merge first the work that is done and tested and does not depend on the answer. When all the work is done and only a person's hands-on check is left, finish with alm done {id} --without-human-check (record any question left with alm ai-decided instead of parking it)."#,
                    id = id,
                    by = by
                )
            } else {
                format!("Run mode: normal ({by}). Ask the person as usual when you need them.")
            }
        }
    };
    with_antigravity_push_rule(mode, agent, quiet, language)
}

/// A task a new session takes over from a session that went lost (A03-husky861).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Takeover {
    /// The former holder's `--as` name.
    pub holder: String,
    /// The working branch its history records, when it does: the new session carries on there.
    pub branch: Option<String>,
}

/// The paragraph that tells a new session it takes a lost task over, on its working branch.
fn takeover_paragraph(t: &Takeover, language: &str) -> String {
    let h = &t.holder;
    match (lang(language), t.branch.as_deref()) {
        ("zh-CN", Some(b)) => format!(
            "这个任务之前的会话（{h}）失联了，没有做完：由你接手。在它原来的工作分支 {b} 上继续：认领时用 --branch {b}，工作树建在当前项目路径的 .worktrees/ 目录下（git worktree add .worktrees/<短名> {b}，不新建分支，也不从第 3 步说的基础分支切出）；先读交接说明和这个分支上已有的提交。\n\n"
        ),
        ("zh-CN", None) => format!(
            "这个任务之前的会话（{h}）失联了，没有做完：由你接手。它的工作分支没有记录：照交接说明找到它，在它上面继续；找不到时再从基础分支新开一个。\n\n"
        ),
        ("ja", Some(b)) => format!(
            "このタスクを持っていた前のセッション（{h}）は終わる前に連絡が途絶えました：あなたが引き継ぎます。元の作業ブランチ {b} で続けてください：引き受けるときは --branch {b} を付け、ワークツリーは現在のプロジェクト直下の .worktrees/ 配下に作ります（git worktree add .worktrees/<短い名前> {b}。新しいブランチは作らず、手順 3 のベースブランチからも作りません）。先に引き継ぎメモとこのブランチにあるコミットを読んでください。\n\n"
        ),
        ("ja", None) => format!(
            "このタスクを持っていた前のセッション（{h}）は終わる前に連絡が途絶えました：あなたが引き継ぎます。作業ブランチは記録されていません：引き継ぎメモから見つけてそこで続け、見つからなければベースブランチから新しく作ってください。\n\n"
        ),
        (_, Some(b)) => format!(
            "The session that held this task before ({h}) was lost before it finished: you take it over. Carry on on its working branch {b}: claim with --branch {b} and make your worktree on that branch under the current project's .worktrees/ directory (git worktree add .worktrees/<short-name> {b}: no new branch, and not from the base branch step 3 names); read the handoff note and the commits already on the branch first.\n\n"
        ),
        (_, None) => format!(
            "The session that held this task before ({h}) was lost before it finished: you take it over. Its working branch is not recorded: find it from the handoff note and carry on there; only when there is none, start a new one from the base branch.\n\n"
        ),
    }
}

/// The paragraph that tells a new session the task was sent back after it was finished (decision
/// 0030 § 6, Task-A01-music456): read the reopen reasons first.
fn reopened_paragraph(id: &str, language: &str) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "这是一个被退回的任务：做完后，检查的人觉得不行，把它退了回来。认领之后，先读退回理由：alm show {id} 在交接说明前面列出的 reopen reasons（谁、什么时候、原话），照它们改；交接说明还是上一次做完时写的。\n\n"
        ),
        "ja" => format!(
            "これは差し戻されたタスクです：終わったあと、確認した人が足りないと判断して差し戻しました。引き受けたら、まず差し戻しの理由を読んでください：alm show {id} が引き継ぎメモの前に挙げる reopen reasons（だれが、いつ、その言葉）です。それに沿って直してください。引き継ぎメモは前回終えたときのままです。\n\n"
        ),
        _ => format!(
            "This task was sent back: it was finished, and the person who checked it returned it. Once you have claimed it, read the reasons first: the reopen reasons alm show {id} lists ahead of the handoff note (who, when, their words), and work from them; the handoff note is still the one written when it was last finished.\n\n"
        ),
    }
}

/// The request a new session gets for one task. `taskbag` is the taskbag's path as the agent,
/// working in the project folder, passes it to `--taskbag`; `session_id` the ID Allomos gave
/// Claude Code (none for the agents that pick their own). `reopened`: the task was sent back and
/// not finished again since (decision 0030 § 6). `brief` (Task-A03-iron206): the path of the
/// task's instruction file the monitor wrote before the session starts — the request names it
/// directly; `None` when writing it failed, and then the request names the file `alm claim`
/// prints, the same file.
#[allow(clippy::too_many_arguments)]
pub fn monitor_request(
    id: &str,
    title: &str,
    taskbag: &str,
    language: &str,
    agent: &str,
    session_id: Option<&str>,
    quiet: bool,
    takeover: Option<&Takeover>,
    reopened: bool,
    brief: Option<&str>,
) -> String {
    let tb = format!("--taskbag \"{taskbag}\"");
    let sa = session_agent(agent);
    let task_context = format!(
        "{}{}",
        if reopened {
            reopened_paragraph(id, language)
        } else {
            String::new()
        },
        takeover
            .map(|t| takeover_paragraph(t, language))
            .unwrap_or_default()
    );
    let branch = takeover.and_then(|t| t.branch.as_deref());
    // The request's claim step (Task-A03-iron206): with `brief` the instruction file already
    // exists before the claim, so the step names its path directly and keeps only the monitored
    // launch's own items — the session's details on the claim, what a failed push means (park the
    // task and end the session) and what a refused claim means (end the session). Without it the
    // step falls back to the file `alm claim` prints — the same file.
    let claim_step = match lang(language) {
        "zh-CN" => {
            let sid = session_id.unwrap_or("<你的会话 ID>");
            let br = branch.unwrap_or("<你的分支>");
            match brief {
                Some(b) => format!(
                    "先认领，再做别的：先读任务说明文件 {b}，照它执行；认领时带上这个会话的信息（--session-agent {sa} --session-id {sid} --session-kind terminal --monitored）；认领推送成功后才开工，再进入第 2 步。试几次仍推送不了，就不开工：用 alm wait {id} --on \"认领推送不了：<原因>\" 搁置任务，然后结束这个会话。认领被拒绝，就是别的会话先拿到了：不要做它，直接结束这个会话。"
                ),
                None => format!(
                    "先认领，再做别的：认领它，带上这个会话的信息：alm claim {id} --as <你的会话名> --branch {br} --session-agent {sa} --session-id {sid} --session-kind terminal --monitored，并把认领分享出去。认领推送成功后才开工；任务袋没连远程、被 Git 忽略或没用 Git 时，不用推送。试几次仍推送不了，就不开工：用 alm wait {id} --on \"认领推送不了：<原因>\" 搁置任务，然后结束这个会话。认领被拒绝，就是别的会话先拿到了：不要做它，直接结束这个会话。认领成功后，先读 alm claim 打印路径的任务说明文件，照它执行，再进入第 2 步。"
                ),
            }
        }
        "ja" => {
            let sid = session_id.unwrap_or("<あなたのセッション ID>");
            let br = branch.unwrap_or("<あなたのブランチ>");
            match brief {
                Some(b) => format!(
                    "ほかのことより先に、引き受けてください：まずタスク説明ファイル {b} を読み、それに従ってください。引き受けにはこのセッションの情報（--session-agent {sa} --session-id {sid} --session-kind terminal --monitored）を付けてください。引き受けのプッシュが成功してから作業を始めてください。手順 2 へ進みます。何度か試してもプッシュできないときは、始めずに alm wait {id} --on \"引き受けをプッシュできません：<理由>\" で保留にし、このセッションを終えてください。断られたら、別のセッションが先に引き受けています：進めずに、このセッションを終えてください。"
                ),
                None => format!(
                    "ほかのことより先に、このセッションの情報を付けて引き受け（alm claim {id} --as <あなたのセッション名> --branch {br} --session-agent {sa} --session-id {sid} --session-kind terminal --monitored）、その引き受けを共有してください。引き受けのプッシュが成功してから作業を始めてください。タスクバッグにリモートがない、Git に無視されている、または Git を使っていないときは、プッシュはいりません。何度か試してもプッシュできないときは、始めずに alm wait {id} --on \"引き受けをプッシュできません：<理由>\" で保留にし、このセッションを終えてください。断られたら、別のセッションが先に引き受けています：進めずに、このセッションを終えてください。引き受けに成功したら、まず alm claim が表示するパスのタスク説明ファイルを読み、それに従ってから手順 2 へ進みます。"
                ),
            }
        }
        _ => {
            let sid = session_id.unwrap_or("<your session's ID>");
            let br = branch.unwrap_or("<your branch>");
            match brief {
                Some(b) => format!(
                    "Claim it before anything else: first read the task instructions file at {b} and follow it, with this session's details on the claim (--session-agent {sa} --session-id {sid} --session-kind terminal --monitored); start the work only once the claim has been pushed, then go on to step 2. If it cannot be pushed after a few tries, do not start: park the task (alm wait {id} --on \"The claim cannot be pushed: <why>\") and end this session. If the claim is refused, another session got it first: do not work it, end this session."
                ),
                None => format!(
                    "Claim it before anything else, with this session's details: alm claim {id} --as <your session name> --branch {br} --session-agent {sa} --session-id {sid} --session-kind terminal --monitored, and share the claim. Start the work only once the push of the claim has succeeded; a taskbag that has no remote, or that Git ignores or does not track, needs no push. If it cannot be pushed after a few tries, do not start: park the task (alm wait {id} --on \"The claim cannot be pushed: <why>\") and end this session. If the claim is refused, another session got it first: do not work it, end this session. Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on to step 2."
                ),
            }
        }
    };
    match lang(language) {
        "zh-CN" => {
            let mode = run_mode_paragraph(id, agent, quiet, ChosenBy::Monitoring, language);
            format!(
                r#"请做这个项目任务袋里的任务 {id}（“{title}”）。「换肩」正在自动监测就绪任务，为这一个任务开了这个会话。每条 alm 命令都加上 {tb}。

{mode}

{task_context}1. {claim_step}
2. 阅读：alm show {id}（它的说明和最新的交接）。
3. 在当前项目路径的 .worktrees/<短名> 工作树里做，工作树从认领时列出的基础分支切出。
4. 做事期间按项目的心跳间隔（默认每 10 分钟，见 alm heartbeat-settings）发一次心跳：alm beat {id} --as <你的会话名> --doing "<正在做什么>"，把心跳提交推送到任务袋，并按提示把进行中的工作（WIP）提交推送到工作分支（推送用 git push origin refs/heads/<分支名>）；长时间步骤开始前用 alm beat {id} --as <你的会话名> --busy <时长> 声明。
5. 用 alm label 报告进度；做完用 alm done，中途停下用 alm release --note。
6. 用 alm handoff {id} 写交接，然后结束这个会话。只做这一个任务，不要去取下一个：「换肩」会为下一个任务另开会话。"#,
                id = id,
                mode = mode,
                tb = tb,
                title = title,
                claim_step = claim_step
            )
        }
        "ja" => {
            let mode = run_mode_paragraph(id, agent, quiet, ChosenBy::Monitoring, language);
            format!(
                r#"このプロジェクトのタスクバッグにあるタスク {id}（「{title}」）を進めてください。「肩代」が準備完了のタスクを自動で監視していて、このタスクひとつのためにこのセッションを開きました。alm コマンドはすべて {tb} を付けて実行してください。

{mode}

{task_context}1. {claim_step}
2. 読む：alm show {id}（説明と最新の引き継ぎ）。
3. 現在のプロジェクト直下の .worktrees/<短い名前> ワークツリーで作業してください。ワークツリーは、引き受けたときに表示されるベースブランチから作ります。
4. 作業中はプロジェクトのハートビート間隔（既定は 10 分ごと、alm heartbeat-settings を参照）で alm beat {id} --as <あなたのセッション名> --doing "<作業内容>" を送り、タスクバッグにコミット・プッシュして、案内に従い進行中の作業（WIP）も作業ブランチへプッシュしてください（push は git push origin refs/heads/<ブランチ名> で）。長い手順の前には alm beat {id} --as <あなたのセッション名> --busy <時間> で知らせてください。
5. 進み具合は alm label で知らせ、終わったら alm done、途中でやめるなら alm release --note を使ってください。
6. alm handoff {id} で引き継ぎを書き、このセッションを終えてください。このタスクだけを進め、次のタスクは取らないでください：次のタスクには「肩代」が新しいセッションを開きます。"#,
                id = id,
                mode = mode,
                tb = tb,
                title = title,
                claim_step = claim_step
            )
        }
        _ => {
            let mode = run_mode_paragraph(id, agent, quiet, ChosenBy::Monitoring, language);
            format!(
                r#"Work on task {id} ("{title}") in this project's taskbag. Allomos is monitoring ready tasks and opened this session for this one task. Run every alm command with {tb}.

{mode}

{task_context}1. {claim_step}
2. Read it: alm show {id} (its description and latest handoff note).
3. Work it in a worktree of its own under the current project's .worktrees/<short-name>, cut from the base branch the claim prints.
4. While working, send a heartbeat at least every project heartbeat interval (10 min by default; see alm heartbeat-settings): run alm beat {id} --as <your session name> --doing "<what you are doing>", commit and push the heartbeat to the taskbag, and push work in progress (WIP) to the working branch as prompted (push with git push origin refs/heads/<branch>); declare long steps ahead of time with alm beat {id} --as <your session name> --busy <length>.
5. Report progress with alm label; finish with alm done, or stop with alm release --note.
6. Write a handoff with alm handoff {id}, then end this session. Work only this task; do not take another one: Allomos opens a new session for the next."#,
                id = id,
                mode = mode,
                tb = tb,
                title = title,
                claim_step = claim_step
            )
        }
    }
}

/// What the person is told when the run gives a task up after its sessions failed `times` times
/// (A03-husky861).
pub fn given_up(language: &str, id: &str, times: u32) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "{id} 的会话已经 {times} 次没能做下去（失联或没有认领）：这次监测不再为它开会话。请看一下它的交接和会话；要再派发，重新开始监测。"
        ),
        "ja" => format!(
            "{id} のセッションが {times} 回続けられませんでした（連絡が途絶えたか、引き受けませんでした）：今回の監視ではもうセッションを開きません。引き継ぎとセッションを見てください。もう一度任せるには、監視を始め直してください。"
        ),
        _ => format!(
            "{id}'s sessions failed {times} times (lost, or never claimed it): this monitoring run opens no more sessions for it. Look at its handoff and sessions; to give it out again, start the monitoring again."
        ),
    }
}

/// What a done task's tab shows before it closes.
pub fn close_texts(language: &str) -> CloseTexts {
    let (prompt, kept) = match lang(language) {
        "zh-CN" => (
            "「换肩」：任务已完成。这个标签页 30 秒后关闭；按任意键保留。",
            "「换肩」：这个标签页保留。",
        ),
        "ja" => (
            "「肩代」：タスクが完了しました。このタブは 30 秒後に閉じます。残すには何かキーを押してください。",
            "「肩代」：このタブを残します。",
        ),
        _ => (
            "Allomos: the task is done. This tab closes in 30 seconds; press any key to keep it.",
            "Allomos: this tab stays open.",
        ),
    };
    CloseTexts {
        prompt: prompt.to_string(),
        kept: kept.to_string(),
    }
}

/// The system notification's title.
pub fn notify_title(language: &str) -> &'static str {
    match lang(language) {
        "zh-CN" => "「换肩」· 自动监测就绪任务",
        "ja" => "「肩代」· 準備完了のタスクを自動で監視",
        _ => "Allomos · Monitor ready tasks",
    }
}

/// A task's session parked a question for the person.
pub fn notify_waiting(language: &str, id: &str, on: &str) -> String {
    match lang(language) {
        "zh-CN" => format!("{id} 在等你：{on}"),
        "ja" => format!("{id} があなたを待っています：{on}"),
        _ => format!("{id} is waiting for you: {on}"),
    }
}

/// An agent could not be started for a task: it is taken off the run.
/// A quiet Antigravity session shows a confirmation (Task-A03-candle790): the person approves or
/// refuses it in the session's tab; meanwhile the monitor goes on with other tasks.
pub fn waiting_for_approval(language: &str, id: &str) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "{id} 在等你批准一个操作：请到它的终端标签页（标题显示“等待批准”）选择允许或拒绝。监测先接着做别的任务。"
        ),
        "ja" => format!(
            "{id} が操作の承認を待っています：そのターミナルのタブ（タイトルに「承認待ち」）で許可か拒否を選んでください。監視はその間ほかのタスクを進めます。"
        ),
        _ => format!(
            "{id} is waiting for you to approve an action: choose allow or deny in its terminal tab (titled \"waiting for approval\"). The monitor goes on with other tasks meanwhile."
        ),
    }
}

pub fn start_failed(language: &str, agent: &str, id: &str, detail: &str) -> String {
    match lang(language) {
        "zh-CN" => format!("没能为 {id} 启动 {agent}。{detail}"),
        "ja" => format!("{id} のために {agent} を起動できませんでした。{detail}"),
        _ => format!("{agent} could not be started for {id}. {detail}"),
    }
}

/// An agent's quota is used up (A03-otter944): it gets no session until it comes back; `task`
/// is the task it was to work, which is given out again; `resets` when it comes back, as the
/// agent wrote it.
pub fn quota_used_up(
    language: &str,
    agent: &str,
    task: Option<&str>,
    resets: Option<&str>,
) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "{agent} 的额度用完了{}，先不开新会话{}；额度恢复后再派出任务。",
            resets.map(|r| format!("（{r} 恢复）")).unwrap_or_default(),
            task.map(|t| format!("，{t} 仍是就绪")).unwrap_or_default(),
        ),
        "ja" => format!(
            "{agent} のクォータを使い切りました{}。新しいセッションはまだ開きません{}。クォータが戻ったらタスクをまた渡します。",
            resets
                .map(|r| format!("（{r} に回復）"))
                .unwrap_or_default(),
            task.map(|t| format!("（{t} は準備完了のまま）"))
                .unwrap_or_default(),
        ),
        _ => format!(
            "{agent}'s quota is used up{}: no new session for now{}; tasks are given out again once it comes back.",
            resets
                .map(|r| format!(" (back at {r})"))
                .unwrap_or_default(),
            task.map(|t| format!(", and {t} stays ready"))
                .unwrap_or_default(),
        ),
    }
}

/// A session never claimed its task, for no reason the monitor could read (A03-otter944).
pub fn not_started(language: &str, agent: &str, id: &str) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "为 {id} 开的 {agent} 会话 10 分钟都没领取任务，算作没开成；它的标签页还开着，可以看看原因。{id} 下次检查时再派出。"
        ),
        "ja" => format!(
            "{id} のために開いた {agent} のセッションが 10 分たってもタスクを引き受けなかったので、開けなかったものとします。タブは開いたままなので理由を確かめられます。{id} は次の確認でまた渡します。"
        ),
        _ => format!(
            "The {agent} session started for {id} did not claim it in 10 minutes, so it counts as not started; its tab stays open for you to see why. {id} is given out again at the next check."
        ),
    }
}

/// The taskbag cannot be read; the run goes on trying (Task-A03-raven398). `detail` is the
/// failure in English, as the log has it: named only for an ordinary failure (a format problem is
/// said in the person's words, and its English is written for agents).
pub fn unreadable(language: &str, why: crate::unreadable::Why, detail: &str) -> String {
    use crate::unreadable::Why;
    match (lang(language), why) {
        ("zh-CN", Why::Format) => "自动监测读不了任务包：它的格式需要你先处理（多半是任务包比这个「换肩」新），请更新「换肩」。监测会继续运行，任务包能读了就接着做。"
            .to_string(),
        ("zh-CN", Why::Unreadable) => format!(
            "自动监测已有 2 分钟读不了任务包，请检查任务包。监测会继续运行，任务包能读了就接着做。{detail}"
        ),
        ("ja", Why::Format) => "自動監視がタスクバッグを読めません：その形式のため、先に対応が必要です（多くの場合、タスクバッグがこの「肩代」より新しい形式です）。「肩代」を更新してください。監視は動き続け、読めるようになれば続きを進めます。"
            .to_string(),
        ("ja", Why::Unreadable) => format!(
            "自動監視がタスクバッグを 2 分間読めていません。タスクバッグを確認してください。監視は動き続け、読めるようになれば続きを進めます。{detail}"
        ),
        (_, Why::Format) => "Monitoring cannot read the taskbag: its format needs you first (most often, the taskbag is newer than this Allomos). Update Allomos. Monitoring keeps running and carries on once the taskbag can be read."
            .to_string(),
        (_, Why::Unreadable) => format!(
            "Monitoring has not been able to read the taskbag for 2 minutes. Check it. Monitoring keeps running and carries on once the taskbag can be read. {detail}"
        ),
    }
}

/// The app moved a run to its new `alm` after an update (Task-A03-cookie729).
pub fn updated(language: &str, version: &str) -> String {
    match lang(language) {
        "zh-CN" => format!(
            "「换肩」已更新：自动监测换成新版（{version}）继续运行，设置不变；已开的会话照常做完各自的任务。"
        ),
        "ja" => format!(
            "「肩代」を更新しました：自動監視は新しいバージョン（{version}）で、同じ設定のまま続きます。開いているセッションは、それぞれのタスクをいつも通り最後まで進めます。"
        ),
        _ => format!(
            "Allomos was updated: monitoring carries on with the new version ({version}) and the same settings; the open sessions finish their tasks as usual."
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_unreadable_taskbag_says_what_to_do_and_that_monitoring_goes_on() {
        use crate::unreadable::Why;
        assert!(unreadable("zh-CN", Why::Format, "x").contains("请更新「换肩」。监测会继续运行"));
        assert!(unreadable("ja", Why::Format, "x").contains("監視は動き続け"));
        assert!(unreadable("en", Why::Format, "x").contains("Monitoring keeps running"));
        assert!(unreadable("en", Why::Unreadable, "x").contains("2 minutes"));
        assert!(unreadable("zh-CN", Why::Unreadable, "x").ends_with('x'));
        assert!(!unreadable("zh-CN", Why::Format, "x").contains('x'));
    }

    #[test]
    fn a_monitor_moved_to_the_new_version_says_so_in_each_language() {
        assert!(updated("zh-CN", "0.1.64").contains("新版（0.1.64）"));
        assert!(updated("ja", "0.1.64").contains("（0.1.64）"));
        assert!(updated("en", "0.1.64").contains("(0.1.64)"));
    }

    /// The same request the interface wrote (monitorFlow.test.ts), word for word.
    #[test]
    fn the_request_names_the_task_the_taskbag_and_the_session() {
        let en = monitor_request(
            "A01-1",
            "Do it",
            "../tb",
            "en",
            "claude_cli",
            Some("ab-12"),
            true,
            None,
            false,
            None,
        );
        assert!(en.starts_with("Work on task A01-1 (\"Do it\") in this project's taskbag."));
        assert!(en.contains("Run every alm command with --taskbag \"../tb\"."));
        assert!(
            en.contains("--session-agent claude-code --session-id ab-12 --session-kind terminal")
        );
        assert!(en.contains("Run mode: quiet"));
        assert!(!en.contains("get_usage"));
        assert!(!en.contains("alm quota"));
        let zh = monitor_request(
            "A01-1",
            "做",
            "../tb",
            "zh-CN",
            "codex_cli",
            None,
            false,
            None,
            false,
            None,
        );
        assert!(zh.starts_with("请做这个项目任务袋里的任务 A01-1（“做”）。"));
        assert!(zh.contains("--session-agent codex --session-id <你的会话 ID>"));
        assert!(zh.contains("运行模式：普通模式"));
        assert!(!zh.contains("配额"));
        let ja = monitor_request(
            "A01-1",
            "x",
            "tb",
            "ja",
            "antigravity_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(ja.contains("--session-agent antigravity"));
        assert!(ja.contains("alm wait A01-1 --on"));
        assert!(ja.contains("git push origin refs/heads/<branch>"));
        assert!(ja.contains("git -C <タスクバッグ> add / commit / push"));
        assert!(ja.contains("alm beat A01-1 --as"));
        let ja_normal = monitor_request(
            "A01-1",
            "x",
            "tb",
            "ja",
            "antigravity_cli",
            None,
            false,
            None,
            false,
            None,
        );
        assert!(!ja_normal.contains("git push origin refs/heads/<branch>"));
        assert!(ja_normal.contains("alm beat A01-1 --as"));
        let zh_agy = monitor_request(
            "A01-1",
            "x",
            "tb",
            "zh-CN",
            "antigravity_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(zh_agy.contains("git push origin refs/heads/<branch>"));
        assert!(zh_agy.contains("git -C <任务袋> add / commit / push"));
        assert!(zh_agy.contains("alm beat A01-1 --as"));
        // Another task language: English.
        assert!(
            monitor_request(
                "A01-1",
                "x",
                "tb",
                "de",
                "codex_cli",
                None,
                true,
                None,
                false,
                None,
            )
            .starts_with("Work on task")
        );
        let en_agy = monitor_request(
            "A01-1",
            "x",
            "tb",
            "en",
            "antigravity_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(en_agy.contains("only a standalone ordinary push"));
        assert!(en_agy.contains("git -C <taskbag> add / commit / push"));
        assert!(en_agy.contains("alm beat A01-1 --as"));
    }

    /// Task-A03-fennel849 and Task-A03-iron206: the request never points the session at AGENTS.md
    /// for the claim rules. With the brief — the monitor wrote the instruction file before the
    /// session starts — the step names the file's path directly and keeps only the monitored
    /// launch's own items (the session's details, what a failed push and a refused claim mean);
    /// without it the step falls back to the file `alm claim` prints — the same file.
    #[test]
    fn the_request_says_to_read_the_instruction_file_after_the_claim() {
        let request = |language: &str, brief: Option<&str>| {
            monitor_request(
                "A01-1",
                "x",
                "tb",
                language,
                "claude_cli",
                None,
                false,
                None,
                false,
                brief,
            )
        };
        let en = request("en", None);
        assert!(
            en.contains(
                "Once the claim succeeds, first read the task instructions file at the path alm claim prints, follow it, then go on to step 2."
            ),
            "{en}"
        );
        assert!(!en.contains("AGENTS.md"));
        let zh = request("zh-CN", None);
        assert!(
            zh.contains(
                "认领成功后，先读 alm claim 打印路径的任务说明文件，照它执行，再进入第 2 步。"
            ),
            "{zh}"
        );
        assert!(!zh.contains("AGENTS.md"));
        let ja = request("ja", None);
        assert!(
            ja.contains(
                "引き受けに成功したら、まず alm claim が表示するパスのタスク説明ファイルを読み、それに従ってから手順 2 へ進みます。"
            ),
            "{ja}"
        );
        assert!(!ja.contains("AGENTS.md"));
        // Task-A03-iron206: with the brief the path goes straight into the request.
        let brief = Some("../tb/.tmp-briefs/A01-1.json");
        let en_b = request("en", brief);
        assert!(
            en_b.contains(
                "first read the task instructions file at ../tb/.tmp-briefs/A01-1.json and follow it"
            ),
            "{en_b}"
        );
        assert!(
            en_b.contains("--session-kind terminal --monitored"),
            "{en_b}"
        );
        assert!(en_b.contains("alm wait A01-1 --on"), "{en_b}");
        assert!(!en_b.contains("the path alm claim prints"), "{en_b}");
        let zh_b = request("zh-CN", brief);
        assert!(
            zh_b.contains("先读任务说明文件 ../tb/.tmp-briefs/A01-1.json，照它执行"),
            "{zh_b}"
        );
        assert!(zh_b.contains("--monitored"), "{zh_b}");
        assert!(zh_b.contains("alm wait A01-1 --on"), "{zh_b}");
        let ja_b = request("ja", brief);
        assert!(
            ja_b.contains("まずタスク説明ファイル ../tb/.tmp-briefs/A01-1.json を読み"),
            "{ja_b}"
        );
        assert!(ja_b.contains("--monitored"), "{ja_b}");
    }

    /// Task-A03-elixir571: the paragraph has one source — the monitoring request embeds exactly
    /// what it builds, and Work on it… gets the same instructions with its own wording of who
    /// chose the mode.
    #[test]
    fn the_run_mode_paragraph_has_one_source() {
        for language in ["en", "zh-CN", "ja"] {
            let monitoring =
                run_mode_paragraph("A01-1", "codex_cli", true, ChosenBy::Monitoring, language);
            let monitor = monitor_request(
                "A01-1",
                "x",
                "tb",
                language,
                "codex_cli",
                None,
                true,
                None,
                false,
                None,
            );
            assert!(
                monitor.contains(&monitoring),
                "{language}: the monitor embeds the paragraph"
            );
            let normal =
                run_mode_paragraph("A01-1", "codex_cli", false, ChosenBy::Monitoring, language);
            assert!(
                monitor_request(
                    "A01-1",
                    "x",
                    "tb",
                    language,
                    "codex_cli",
                    None,
                    false,
                    None,
                    false,
                    None,
                )
                .contains(&normal),
                "{language}"
            );
            // The app's choice says who chose it, and keeps the same instructions.
            let in_app = run_mode_paragraph("A01-1", "codex_cli", true, ChosenBy::InApp, language);
            let who = chosen_by_text(ChosenBy::InApp, language);
            let who_monitoring = chosen_by_text(ChosenBy::Monitoring, language);
            assert!(
                in_app.contains(who) && !in_app.contains(who_monitoring),
                "{language}"
            );
            assert!(
                !monitoring.contains(who) && monitoring.contains(who_monitoring),
                "{language}"
            );
            assert!(
                monitoring.contains("alm wait A01-1 --on")
                    && in_app.contains("alm wait A01-1 --on"),
                "{language}: the park-a-question instruction stays"
            );
        }
        // A quiet Antigravity session learns its push rule from the same paragraph, in both ways.
        for chosen in [ChosenBy::Monitoring, ChosenBy::InApp] {
            let agy = run_mode_paragraph("A01-1", "antigravity_cli", true, chosen, "en");
            assert!(agy.contains("only a standalone ordinary push"));
            assert!(agy.contains("git -C <taskbag> add / commit / push"));
            assert!(
                !run_mode_paragraph("A01-1", "antigravity_cli", false, chosen, "en")
                    .contains("standalone ordinary push")
            );
            assert!(
                !run_mode_paragraph("A01-1", "claude_cli", true, chosen, "en")
                    .contains("standalone ordinary push")
            );
        }
    }

    /// Task-A03-cheek926: the quiet paragraph names the routine things it never asks about, and
    /// keeps alm wait / wrap_up for the real questions only; the English monitoring request embeds
    /// the same updated paragraph.
    #[test]
    fn the_quiet_paragraph_names_what_never_asks() {
        for language in ["en", "zh-CN", "ja"] {
            let quiet =
                run_mode_paragraph("A01-1", "codex_cli", true, ChosenBy::Monitoring, language);
            match language {
                "zh-CN" => {
                    assert!(
                        quiet.contains("提交代码、推送工作分支、分享任务袋"),
                        "{language}"
                    );
                    assert!(
                        quiet.contains("心跳、交接说明、进度标签、用词、样式和布局"),
                        "{language}"
                    );
                    assert!(quiet.contains("不是问题"), "{language}");
                    assert!(quiet.contains("wrap_up"), "{language}");
                }
                "ja" => {
                    assert!(quiet.contains("コードのコミット"), "{language}");
                    assert!(
                        quiet.contains("引き継ぎメモ、進みのラベル、言葉、見た目とレイアウト"),
                        "{language}"
                    );
                    assert!(quiet.contains("wrap_up"), "{language}");
                }
                _ => {
                    assert!(
                        quiet.contains("committing code, pushing the working branch"),
                        "{language}"
                    );
                    assert!(
                        quiet.contains("handoff notes, progress labels, wording, style and layout"),
                        "{language}"
                    );
                    assert!(quiet.contains("wrap_up"), "{language}");
                }
            }
            // Normal mode says nothing about the list.
            let normal =
                run_mode_paragraph("A01-1", "codex_cli", false, ChosenBy::Monitoring, language);
            assert!(!normal.contains("wrap_up"), "{language}");
        }
        let mon = monitor_request(
            "A01-1",
            "x",
            "tb",
            "en",
            "claude_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(mon.contains("committing code, pushing the working branch"));
        let mon_zh = monitor_request(
            "A01-1",
            "x",
            "tb",
            "zh-CN",
            "claude_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(mon_zh.contains("提交代码、推送工作分支、分享任务袋"));
    }

    #[test]
    fn a_takeover_request_carries_on_on_the_former_working_branch() {
        let t = Takeover {
            holder: "claude-old".into(),
            branch: Some("claude/old-work".into()),
        };
        for language in ["en", "zh-CN", "ja"] {
            let text = monitor_request(
                "A01-1",
                "x",
                "tb",
                language,
                "claude_cli",
                Some("s"),
                true,
                Some(&t),
                false,
                None,
            );
            assert!(text.contains("claude-old"), "{language}");
            assert!(text.contains("alm claim A01-1 --as"), "{language}");
            assert!(
                text.contains("--branch claude/old-work --session-agent"),
                "{language}"
            );
            assert!(text.contains("git worktree add"), "{language}");
        }
        let none = Takeover {
            holder: "claude-old".into(),
            branch: None,
        };
        let en = monitor_request(
            "A01-1",
            "x",
            "tb",
            "en",
            "codex_cli",
            None,
            true,
            Some(&none),
            false,
            None,
        );
        assert!(en.contains("Its working branch is not recorded"));
        assert!(en.contains("--branch <your branch>"));
        let plain = monitor_request(
            "A01-1",
            "x",
            "tb",
            "en",
            "codex_cli",
            None,
            true,
            None,
            false,
            None,
        );
        assert!(!plain.contains("take it over"));
    }

    #[test]
    fn a_reopened_task_tells_the_session_to_read_the_reasons_first() {
        for (language, words) in [
            ("en", "This task was sent back"),
            ("zh-CN", "这是一个被退回的任务"),
            ("ja", "これは差し戻されたタスクです"),
        ] {
            let text = monitor_request(
                "A01-1",
                "x",
                "tb",
                language,
                "claude_cli",
                None,
                true,
                None,
                true,
                None,
            );
            assert!(text.contains(words), "{language}");
            assert!(text.contains("alm show A01-1"), "{language}");
            // Work starts once the claim is pushed; when it cannot be, the task is parked, not
            // released, or monitoring would open the next session at once (Task-A03-raft452).
            assert!(text.contains("alm wait A01-1 --on"), "{language}");
            // The claim is step 1, before reading (Task-A03-axe811).
            let steps = &text[text.find("\n1. ").unwrap()..];
            assert!(
                steps.find("alm claim A01-1") < steps.find("alm show A01-1"),
                "{language}"
            );
            assert!(text.contains("reopen reasons"), "{language}");
            let plain = monitor_request(
                "A01-1",
                "x",
                "tb",
                language,
                "claude_cli",
                None,
                true,
                None,
                false,
                None,
            );
            assert!(!plain.contains(words), "{language}");
        }
    }
}
