//! What `alm claim` tells the holder: the rules for working a held task (Task-A01-room883). The
//! project's rules travel in the task's instruction file that `alm claim` writes under the
//! taskbag (Task-A03-fennel849); these are what the session holding a task reads when it takes it.
//! `alm guide workflow`, step 2, has the whole of them.

use crate::written_in;

/// The held task, and the project's settings as they apply to it.
#[derive(Debug, Clone, Copy)]
pub struct HeldTask<'a> {
    pub id: &'a str,
    /// Started by Allomos's automatic monitor: only such a session sends heartbeats.
    pub monitored: bool,
    /// The project's setting to push work in progress (`alm heartbeat-settings`).
    pub push_work: bool,
    /// How often a monitored session beats, in plain words (`10 min`).
    pub interval: &'a str,
    /// After how long without a heartbeat its task is lost, in plain words (`30 min`).
    pub lost_after: &'a str,
}

/// The rules `alm claim` prints for `held`, in the task language (`en`, `zh-CN`, `ja`; English
/// otherwise). alm tells; the agent checks.
pub fn held_task_rules(language: &str, held: &HeldTask) -> String {
    let HeldTask {
        id,
        interval,
        lost_after,
        ..
    } = *held;
    let (push, beat);
    match written_in(language) {
        Some("zh-CN") => {
            push = if held.push_work {
                "没做完的也提交并推送到工作分支，提交说明里写 WIP。"
            } else {
                ""
            };
            beat = if held.monitored {
                format!(
                    "- 心跳：这个会话由自动监测启动，至少每 {interval} 运行一次 `alm beat --as <你的会话名> --doing \"<正在做什么>\"`，并马上保存和共享，共享了才算。较长的构建或测试之前先声明：`alm beat {id} --busy <时长>`。超过 {lost_after} 没有心跳也没有忙碌时段，别的会话就可以接手。\n"
                )
            } else {
                String::new()
            };
            format!(
                "持有这个任务期间的规则（这个项目的规则；`alm claim` 写的任务说明文件里也带着它们）：
- 工作副本：只在这个任务自己的工作副本里改（在项目的 `.worktrees/` 下，或项目、工具指定的目录，绝不写死 `.claude/`；`.gitignore` 里要有 `/.worktrees/`），绝不在主检出里改。工作分支叫 `<agent>/…`，例如 `claude/…`、`codex/…`。
- 每次提交代码后：马上推送到 `origin`，不推到别的远程，绝不强推；确认没有漏推的（Git：`git status -sb` 里没有 “ahead”）。提交说明最后一行写明智能体，例如 `Co-Authored-By: Claude …` 或 `Agent: codex/<会话名>`。合并后只删自己的工作副本和本地分支；`origin` 上的分支留着，由批准者删。
- 随时能被接手：只有推送了的才到得了别的电脑。每做完一小步就更新交接：`alm handoff {id}`。{push}
{beat}- 任何 `alm` 命令说这个任务被接手了（`notice [taken_over]`）：马上停下，不再提交或推送，不要认领回来，工作副本保持原样，并告诉用户。
- 完成之前：运行 `alm classify {id}` 看风险规则，合并之前就把风险记下来。然后 `alm done {id}`；只差人亲手检查时，加 `--without-human-check` 和检查步骤，不要让它一直等着。
"
            )
        }
        Some("ja") => {
            push = if held.push_work {
                "途中の作業も、コミットの説明に WIP と書いて作業ブランチへコミットし、プッシュします。"
            } else {
                ""
            };
            beat = if held.monitored {
                format!(
                    "- ハートビート：このセッションは自動監視が始めたものです。少なくとも {interval} ごとに `alm beat --as <あなたのセッション名> --doing \"<今していること>\"` を実行し、すぐに保存して共有します。共有して初めて数えられます。長いビルドやテストの前には知らせます：`alm beat {id} --busy <長さ>`。{lost_after} を超えてハートビートも作業中の知らせもないと、ほかのセッションが引き継げます。\n"
                )
            } else {
                String::new()
            };
            format!(
                "このタスクを持っている間のルール（このプロジェクトのルールです。`alm claim` が書いたタスクの説明ファイルにもあります）：
- 作業コピー：このタスク専用の作業コピーの中だけで変えます（プロジェクトの `.worktrees/` の下、またはプロジェクトやツールが決めた場所。`.claude/` を決め打ちしません。`.gitignore` に `/.worktrees/` を入れておきます）。メインのチェックアウトでは変えません。作業ブランチの名前は `<agent>/…`（例：`claude/…`、`codex/…`）です。
- コードをコミットするたびに：すぐに `origin` へプッシュします。ほかのリモートへはプッシュせず、強制プッシュもしません。プッシュ漏れがないことを確かめます（Git では `git status -sb` に “ahead” が出ない）。コミットの説明の最後の行にエージェントを書きます（例：`Co-Authored-By: Claude …`、`Agent: codex/<セッション名>`）。マージの後に消すのは自分の作業コピーとローカルのブランチだけです。`origin` のブランチは残し、承認者が消します。
- いつでも引き継げるように：別のコンピューターに届くのはプッシュしたものだけです。小さな一歩ごとに引き継ぎメモを更新します：`alm handoff {id}`。{push}
{beat}- `alm` のコマンドが、このタスクは引き継がれたと知らせたら（`notice [taken_over]`）：すぐに止めます。コミットもプッシュもせず、取り戻さず、作業コピーはそのままにして、利用者に伝えます。
- 終える前に：`alm classify {id}` でリスクのルールを読み、マージの前にリスクを記録します。それから `alm done {id}`。人が手で試す確認だけが残ったら、`--without-human-check` と確認の手順を付けて終え、待たせたままにしません。
"
            )
        }
        _ => {
            push = if held.push_work {
                " Commit and push half-finished work to the working branch too, with WIP in the commit message."
            } else {
                ""
            };
            beat = if held.monitored {
                format!(
                    "- Heartbeats: automatic monitoring started this session, so run `alm beat --as <your session name> --doing \"<what you are doing>\"` at least every {interval}, and save and share it at once: it counts only once shared. Before a long build or test run, declare it: `alm beat {id} --busy <length>`. After {lost_after} with no heartbeat and no busy window, another session may take the task over.\n"
                )
            } else {
                String::new()
            };
            format!(
                "Rules while you hold this task (rules of this project; the instruction file `alm claim` writes carries them too):
- Worktree: change files only in this task's own worktree (under the project's `.worktrees/`, or the directory the project or tool uses, never hardcoding `.claude/`; keep `/.worktrees/` in `.gitignore`), never in the main checkout. Name the working branch `<agent>/…`, for example `claude/…` or `codex/…`.
- After every code commit: push it to `origin` at once, never to another remote and never by force, and check that nothing is unpushed (in Git: `git status -sb` shows no \"ahead\"). End the commit message with a line naming the agent, for example `Co-Authored-By: Claude …` or `Agent: codex/<session-name>`. After the merge, remove only your own worktree and the local branch; the branch on `origin` stays, for the approver to delete.
- Ready for a takeover: only what is pushed reaches another computer. After each small step, update the handoff note: `alm handoff {id}`.{push}
{beat}- When any `alm` command says this task was taken over from you (`notice [taken_over]`): stop at once, commit and push nothing more, do not claim it back, leave your worktree as it is, and tell the person.
- Before you finish: run `alm classify {id}` for the risk rules, and record the risk before you merge. Then `alm done {id}`; when only a person's hands-on check is left, finish it with `--without-human-check` and the check steps instead of leaving it waiting.
"
            )
        }
    }
}
