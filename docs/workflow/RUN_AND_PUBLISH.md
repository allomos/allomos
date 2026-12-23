# Running, installing, building and publishing

A **contract**, split from [CODING_RULES.md](./CODING_RULES.md) (task `A00-hobby357`): read the section you need when you do that step. The rules for every code change stay in CODING_RULES.md.

## Published lists

**The list of supported agents, models and reasoning efforts** (task `A03-coral174`): its source is `data/agent-models.json` (format `version` 1: each agent's `id`, `name`, `models` as `value`/`label`, `efforts`; format `version` 2, added by `A03-pony586`: a model may add its own `efforts`, because some agents offer different levels per model — an empty list means the model takes no reasoning effort at all, and a model that names none uses its agent's, so in a version 2 source only the agents that differ need per-model lists. Claude models are family aliases such as `opus`, Codex models carry their version and are changed here when Codex moves on; set `updated` to the day you change it). The app reads both formats; an older app reads only version 1 and falls back to its saved copy when the online list says otherwise, so publish a format change together with a release. After changing it, run `node scripts/publish-agent-models.mjs`: it checks the source (format, no duplicates, at least one of each), writes `site/agents/models.json`, changes nothing when nothing changed, and prints the next steps. That file goes online at `https://www.allomos.com/agents/models.json` only when it reaches `main`, which publishes `site/`: each such push is a deployment and needs the approver's approval.

**The prompt library** (task `A03-donkey561`; renamed from "AI skills" in `A03-cape056`, the data format unchanged): its source is `data/skills.json` (format `version` 1: `updated`, and `skills[]` of `id`, plus `title`, `summary` and `prompt`, each a map of `en`, `zh-CN` and `ja` to text). The publisher checks that shape and keeps any field it does not know. The app reads version 1 only and falls back to its saved copy when the online list has another version, so publish a format change together with a release. After changing it, run `node scripts/publish-skills.mjs`: it writes `site/prompts/index.json`, served at `https://www.allomos.com/prompts/index.json` only when it reaches `main`. That push publishes `site/` and needs the approver's approval.

## Installing `alm`

- **macOS bundle and `/usr/local/bin/alm`:** the app bundles `Allomos.app/Contents/MacOS/alm` (`tauri.macos.conf.json`), and `/usr/local/bin/alm` points to the latest install. `apps/desktop/pkg/postinstall` (tested by `apps/desktop/pkg/test-postinstall.sh`) always links `/Applications/Allomos.app/Contents/MacOS/alm`, and `build-mac-pkg.sh` refuses a relocatable package or non-`/Applications` target. Keep no earlier `alm` ahead of `/usr/local/bin/alm` on `PATH`.
- **Dev and app-launched agents:** `scripts/install-dev-alm.sh` installs `crates/cli` to `~/.cargo/bin` and points `/usr/local/bin/alm` there. Terminals or links opened by the app prepend the app's own `alm` folder to `PATH` (or pass its full path; under `tauri dev`, build `cargo build -p allomos-cli` first).
- **Windows installer and uninstall:** `alm.exe` is installed beside the app and its folder is added to user `PATH`. Uninstalling removes the app folder, `PATH` entry, shortcuts and Settings entry (`windows/hooks.nsh`), touching `%APPDATA%\io.allomos` / `%LOCALAPPDATA%\io.allomos` only when **Delete the application data** is checked, and never touching project folders or taskbags.

## Running the app

```bash
npm --prefix apps/web install
npm --prefix apps/desktop install
npm --prefix apps/desktop run dev
```

`npm --prefix apps/desktop run dev` starts the interface and the desktop window together and reloads on changes. On a Mac it first builds this checkout's `alm` (`target/debug/alm`) and points `/usr/local/bin/alm` at it, so Terminal's `alm` matches the app being run; the latest run wins, in the main checkout or a worktree, and the Mac password is asked only when the link changes (`apps/desktop/scripts/dev.sh`, task `A07-19`). `npm --prefix apps/desktop run tauri dev` starts the app without touching the link. To open a folder directly, pass it at start-up: `ALLOMOS_OPEN=/path/to/folder npm --prefix apps/desktop run dev`, or `open Allomos.app --args /path/to/folder` for a built app. The folder is the first argument that is not an option; macOS options such as `-AppleLanguages '(ja)'` may come first. A given path that is not a folder is reported in the window instead of reopening the last folder (task `A01-04`).

While a taskbag is open, the window checks about once a second whether its files changed (a fingerprint of names, sizes and change times, `taskbag_stamp`) and reloads when they did, so changes made with `alm` show without reopening the folder. Polling was chosen over a folder watcher because it needs no new package or thread, and inside the desktop app it is a cheap local call. **Companions are different:** over the network, the desktop app pushes a change notice to them; they never ask on a timer (owner, 2026-10-06).

To build a local, unsigned app: `npm --prefix apps/desktop run tauri build -- --debug --bundles app`. The result is `target/debug/bundle/macos/Allomos.app`. Run it through `npm run` as shown, the same way GitHub's release build does: `npm run` starts Tauri inside `apps/desktop`, whereas `npx --prefix apps/desktop tauri …` starts it in the repository's root, where Tauri can pick the user guide's `docs/guide/package.json` and fail looking for `docs/web/package.json` (seen 2026-10-13).

## Building for Windows

**Releases are built by GitHub** (task `A07-11`, 2026-10-13): pushing a version tag such as `v0.2.0` runs `.github/workflows/release.yml`, which builds the macOS (Apple Silicon) `.dmg` and `.pkg` (made from the built app by `apps/desktop/scripts/build-mac-pkg.sh`, which also works on this Mac), the Windows installer and `alm` for both on GitHub's computers and attaches them, unsigned, to that version's release. The tag must match `version` in `tauri.conf.json` and `Cargo.toml`, or the run stops. GitHub charges no build time since the repository became public; it was private when task `A07-02` chose to build on the Mac (owner, 2026-10-11). To publish a release with its notes and install it here, the approver writes `alm guide github release` in the conversation; the agent follows that guide, which reads this project's release facts from the taskbag's `project-notes.md` (`## Releases`) (task `A03-planet530`).

The Mac script below stays as a backup (owner, 2026-10-13). The Mac can only *build* the Windows version, not run it: nothing is tested on Windows this way.

```bash
bash apps/desktop/scripts/build-windows.sh
```

It leaves `Allomos_<version>_x64-setup.exe` (the unsigned installer; it needs no administrator rights, and it installs `alm` too) and `alm.exe` in `target/windows/`. The installer's Windows-only settings are in `apps/desktop/src-tauri/tauri.windows.conf.json` and `windows/hooks.nsh`; the script copies `alm.exe` to `apps/desktop/src-tauri/binaries/` first, which a Windows `cargo` check of the app also needs. Windows warns that the publisher is unknown until builds are signed at v1.0. The first build downloads Microsoft's Windows SDK libraries into a local cache and takes a few minutes.

One-time tools (the script names any that are missing):

```bash
brew install rustup makensis llvm
/opt/homebrew/opt/rustup/bin/rustup toolchain install 1.85.1 --profile minimal -c rustfmt,clippy -t x86_64-pc-windows-msvc
/opt/homebrew/opt/rustup/bin/cargo +1.85.1 install cargo-xwin --version 0.19.2 --locked
```

Homebrew's `rustup` is keg-only: it does not replace Homebrew's `rust`, and only the script puts it on PATH. `cargo-xwin` 0.19.2 is the last release that works with Rust 1.85. The script sets `LC_ALL=en_US.UTF-8` because `makensis` 3.13 crashes (`std::bad_alloc`) when no locale is set, as in agent shells.
