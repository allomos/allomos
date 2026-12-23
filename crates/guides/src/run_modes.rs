//! Localized `alm guide run-modes` text (Task-A03-21).

use crate::written_in;

pub(crate) const RUN_MODES_EN: &str = "# Run modes: quiet or normal

For the agent: before an automatic or loop run begins (a card run, `/loop`, several tasks one
after another), show the person everything below the line, as it is, and ask them to choose
quiet or normal mode. Do not start until they choose. Write the choice in your handoff (in the
task's handoff note: \"Run mode: quiet\" or \"Run mode: normal\", who chose it and when) and
follow it until the run ends.

In a quiet run, never stop to wait for the person. Park a real question with
`alm wait <id> --on \"<the question> Proposal: <what you would do>\"` and go on with the next ready
task. Do not use `alm confirm`: it would wait until it times out. Record every choice you make with
`alm ai-decided <id> \"<what and why>\"`. Merge finished work that does not depend on the answer
first. Details: `alm guide workflow`, step 8.

---

Before this run starts, please choose how I will work: **quiet mode** or **normal mode**.

In both modes, a task whose work is finished and only waits for you to try it by hand ends the
same way: it is marked done, to check, with the steps for checking it
(`--without-human-check`). The modes differ only in what I do when I need you during the run:
stop and ask, or park the question and go on.

## Quiet mode: I go on without you

- **What I do:** I work the tasks one after another and never stop to ask you. I make routine
  choices myself (a name, a file layout, a small detail with an obvious default), and the wording
  and look of what users see too: I build it, merge it and record each choice
  (`alm ai-decided`, with a screenshot when I can take one), so you review it before it is
  released and reopen the task to change it.
- **What I don't do:** I don't decide what is yours to decide first: data formats, removing
  things, permissions and security, anything with a cost or an outside effect, anything that
  changes the plan or another task. Such a question, with my proposal, parks its task as waiting
  (`alm wait`), and I go on with the next ready task without waiting for an answer. Work already
  done and tested that does not depend on the answer is merged first, never held back. A question
  about something cheap to undo that is still unanswered when the run ends is settled by my
  proposal, recorded for your review. Releases still wait for your approval.
- **When you are interrupted:** not at all until the run is over. When Monitor ready tasks parks
  a question or finds no ready task, the Allomos app sends a notification, so you know it is
  stuck without watching it.
- **How long it can run unattended:** until no ready task is left, or until my session's quota or
  context runs out. I keep my handoff up to date, so anyone can pick the work up.

When the run is over:

1. Run `alm human` (or the Needs a human filter in the Allomos app) and work through its three
   groups:
   - **To answer:** answer each parked question, then mark the task ready again
     (`alm ready <id>`), so a later run picks it up.
   - **To review: AI decisions:** read each decision; keep it, or overturn it by changing the
     task; then mark them reviewed (`alm reviewed <id>`, or the Reviewed button in the app).
   - **To check:** follow each task's check steps. When it works, mark it checked
     (`alm checked <id>`, or the Checked button in the app). When it does not, reopen it with
     what is wrong (`alm reopen <id> --note \"<what is wrong>\"`, or the Reopen… button in the
     app): it becomes ready again, with the reason in its history, so a later run picks it up.
2. Read the handoff notes of the tasks the run worked (`alm show <id>`; `alm history <id>` shows
   who handed each off) for anything left running or unfinished.

## Normal mode: I ask as usual

- **What I do:** I work as usual. Routine choices I still make and record myself; whenever I
  need you (a question only you can answer, an approval, an outside effect), I stop and ask. A
  task that only waits for your check by hand does not stop the run: it is marked done, to
  check, as above.
- **What I don't do:** I don't go past a question without your answer.
- **When you are interrupted:** at each such question or approval.
- **How long it can run unattended:** only until the next question: the run pauses there until
  you answer.

Please stay reachable while it runs: it pauses at each question until you answer. When it is
over, check the finished tasks in `alm human` (To check), as described above.
";

const RUN_MODES_JA: &str = "# 実行モード：静かモードか通常モードか

エージェントへ：自動実行やループ実行（カード・ラン、`/loop`、複数のタスクを続けて進めるもの）を
始める前に、下の線より後ろをそのまま相手に見せ、静かモードか通常モードかを選んでもらいます。
選ばれるまで始めません。選ばれたモードはハンドオフに書き（タスクの引き継ぎメモに
「Run mode: quiet」または「Run mode: normal」と、誰がいつ選んだか）、実行が終わるまでそれに従います。

静かモードの実行では、人を待って止まることはしません。本当に聞くべき質問は
`alm wait <id> --on \"<質問> Proposal: <あなたならどうするか>\"` で残し、次の準備完了のタスクへ進みます。
`alm confirm` は使いません：時間切れまで待ち続けます。自分で決めたことは
`alm ai-decided <id> \"<何を、なぜ>\"` で一つずつ記録します。回答によらない、終わった作業は先に
マージします。詳しくは `alm guide workflow` の手順 8。

---

この実行を始める前に、私の進め方を選んでください：**静かモード**か**通常モード**か。

どちらのモードでも、作業が終わり、あなたが手で試す確認だけが残ったタスクは同じように終えます：
確認の手順を付けて、完了・確認待ちにします（`--without-human-check`）。二つのモードの違いは、
実行中にあなたが必要になったとき、止まって聞くか、質問を残して先へ進むかだけです。

## 静かモード：あなたを待たずに進めます

- **すること：** タスクを一つずつ続けて進め、あなたに聞くために止まることはありません。決まりきった
  選択（名前、ファイルの配置、自然な既定がある小さな点）も、利用者が目にする言葉や見た目も私が決め、
  作ってマージし、一つずつ記録します（`alm ai-decided`、撮れるときはスクリーンショット付き）。
  あなたはリリースの前にそれを見直し、変えたければタスクを再開します。
- **しないこと：** あなたが先に決めるべきことは決めません。データの形式、何かを削除すること、権限と
  セキュリティ、費用や外部への影響があること、計画や他のタスクを変えること。そうした質問は私の案を
  添えてそのタスクを待機中にし（`alm wait`）、答えを待たずに次の準備完了のタスクへ進みます。答えに
  よらない、作業済みでテスト済みの部分は先にマージし、止めておきません。元に戻しやすいことについての
  質問が実行の終わりまで答えられなければ、私の案で決め、見直せるよう記録します。リリースは今までどおり
  あなたの承認を待ちます。
- **あなたが呼ばれるとき：** 実行が終わるまで一度もありません。「準備完了のタスクを自動で監視」が質問を
  保留にしたときや、準備完了のタスクが見つからないときは、「肩代」アプリが通知を出すので、見張って
  いなくても止まっていることがわかります。
- **無人で続けられる長さ：** 準備完了のタスクがなくなるまで、またはこのセッションの利用枠や
  コンテキストが尽きるまで。誰でも引き継げるよう、ハンドオフは常に最新にしておきます。

実行が終わったら：

1. `alm human`（または「肩代」アプリの「人の対応が必要」フィルター）を開き、三つのグループを
   順に片付けます。
   - **To answer（回答待ち）：** 待機中の質問に一つずつ答え、そのタスクを準備完了に戻します
     （`alm ready <id>`）。次の実行がそれを拾います。
   - **To review: AI decisions（レビュー待ちの AI の決定）：** 決定を一つずつ読み、そのままにするか、
     タスクを変えて覆します。終わったらレビュー済みにします（`alm reviewed <id>`、またはアプリの
     「レビュー済み」ボタン）。
   - **To check（確認待ち）：** 各タスクの確認手順に従って試します。動けば確認済みにします
     （`alm checked <id>`、またはアプリの「確認済み」ボタン）。動かなければ、何がおかしいかを書いて
     再開します（`alm reopen <id> --note \"<何がおかしいか>\"`、またはアプリの「再開…」ボタン）。タスクは理由を履歴に残して準備完了に戻り、次の実行がそれを拾います。
2. この実行で扱ったタスクの引き継ぎメモ（`alm show <id>`。誰が引き継いだかは `alm history <id>`）を読み、
   動いたままのものや終わっていないものがないか確かめます。

## 通常モード：いつもどおり聞きます

- **すること：** いつもどおり進めます。決まりきった選択は私が決めて記録しますが、あなたが必要な
  とき（あなたにしか答えられない質問、承認、外部への影響）は止まって聞きます。手で試す確認だけを
  待つタスクでは実行は止まりません。上のとおり、完了・確認待ちにします。
- **しないこと：** あなたの答えなしに質問の先へは進みません。
- **あなたが呼ばれるとき：** そうした質問や承認のたびに。
- **無人で続けられる長さ：** 次の質問まで。そこで実行は止まり、あなたの答えを待ちます。

実行中は連絡がつくようにしておいてください。質問のたびに、答えるまで実行は止まります。実行が
終わったら、上で説明したとおり、`alm human`（To check）で終わったタスクを確認してください。
";

const RUN_MODES_ZH_CN: &str = "# 运行模式：安静模式还是普通模式

给智能体：在自动运行或循环运行（卡片连跑、`/loop`、一个接一个地做多个任务）开始之前，把下面
分隔线之后的内容原样给对方看，请对方选择安静模式或普通模式。对方选定之前不要开始。把选择写进
你的交接（在任务的交接备注里写「Run mode: quiet」或「Run mode: normal」，以及谁、何时选的），
并一直照此运行到结束。

安静运行中，绝不停下来等人。真正的问题用 `alm wait <id> --on \"<问题> Proposal: <你会怎么做>\"`
搁置，接着做下一个就绪的任务。不要用 `alm confirm`：它会一直等到超时。你做的每个选择都用
`alm ai-decided <id> \"<决定了什么，为什么>\"` 记下来。不依赖回答、已经做完的工作先合入。详见
`alm guide workflow` 第 8 步。

---

这次运行开始之前，请选择我的工作方式：**安静模式**还是**普通模式**。

两种模式下，工作已做完、只等你亲手检查的任务，都以同一种方式结束：标为已完成、待检查，并附上
检查步骤（`--without-human-check`）。两种模式的区别只在于运行中需要你时，我是停下来问你，还是
把问题搁置、接着往下做。

## 安静模式：我不等你，继续往下做

- **我会做的：** 一个接一个地处理任务，从不停下来问你。常规的选择（名称、文件布局、有明显默认值的
  小细节），以及用户看到的用词和样子，都由我自己决定：做好、合入，并逐条记录（`alm ai-decided`，
  能截图时附上截图）。你在发布之前审阅，要改就重新打开那个任务。
- **我不会做的：** 不替你决定该由你先定的事：数据格式、删掉东西、权限和安全、有费用或对外有影响的事、
  会改变计划或其他任务的事。遇到这类问题，我附上我的提案，把那个任务设为等待中（`alm wait`），
  不等回答，接着做下一个就绪的任务。不依赖这个回答、已经做完测完的工作先合入，不会被挡住。关于容易
  撤销的事的问题，运行结束时还没人回答，就按我的提案办，并记下来供你审阅。发布仍然等你批准。
- **什么时候打扰你：** 运行结束之前一次也不会。「自动监测就绪任务」搁置一个问题、或找不到就绪任务时，
  「换肩」应用会发一个通知，你不用盯着也知道它停住了。
- **能无人值守运行多久：** 直到没有就绪的任务，或者我这个会话的额度或上下文用完为止。我会让交接
  一直保持最新，谁都可以接着做。

运行结束后：

1. 运行 `alm human`（或在「换肩」应用里用「需要人处理」筛选），依次处理三组：
   - **To answer（待回答）：** 逐个回答被搁置的问题，然后把任务重新设为就绪（`alm ready <id>`），
     之后的运行会接着做。
   - **To review: AI decisions（待审阅的 AI 决定）：** 逐条阅读决定；保留它，或修改任务来推翻它；
     然后标为已审阅（`alm reviewed <id>`，或应用里的「已审阅」按钮）。
   - **To check（待检查）：** 按每个任务的检查步骤去试。没问题就标为已检查（`alm checked <id>`，
     或应用里的「已检查」按钮）。有问题就写明哪里不对并重新打开它（`alm reopen <id> --note \"<哪里不对>\"`，
     或应用里的「重新打开…」按钮）：它会重新变为就绪，原因记在历史里，之后的运行会接着做。
2. 阅读这次运行做过的任务的交接备注（`alm show <id>`；谁交接的见 `alm history <id>`），看看有没有仍在运行或没做完的东西。

## 普通模式：照常提问

- **我会做的：** 照常工作。常规的选择仍由我决定并记录；每当需要你（只有你能回答的问题、批准、
  对外有影响的事）时，我会停下来问你。只等你亲手检查的任务不会让运行停下：像上面说的那样，标为
  已完成、待检查。
- **我不会做的：** 没有你的回答，不会越过问题继续做。
- **什么时候打扰你：** 每遇到这样的问题或批准时。
- **能无人值守运行多久：** 只到下一个问题为止：运行会停在那里，直到你回答。

运行期间请保持能联系到你：每遇到一个问题，运行都会停下，直到你回答。运行结束后，像上面说的那样，
在 `alm human`（To check）里检查已完成的任务。
";

/// `alm guide run-modes` in `language` (a task language such as `ja` or `zh-CN`), or `None` when
/// it is not written in that language (the agent then translates the English text faithfully).
/// The person reads it, so it is written in every language of [`RUN_MODES_LANGUAGES`].
pub fn run_modes(language: &str) -> Option<&'static str> {
    match written_in(language)? {
        "ja" => Some(RUN_MODES_JA),
        "zh-CN" => Some(RUN_MODES_ZH_CN),
        _ => Some(RUN_MODES_EN),
    }
}
