#!/bin/bash
# Allomos automatic heartbeat, version 1. Written by the Allomos app (Task-A03-drama327); remove it
# in the app's settings (Heartbeat), which also takes its entry out of settings.local.json.
#
# Claude Code runs it after each step (PostToolUse). It does nothing unless this session holds a
# task: it finds the holder by the session's ID, runs `alm beat` (which writes nothing for a
# manual task, or while the last beat is under half the interval old), and saves and shares only
# the files that beat wrote. It works in the background and never stops the agent.
taskbag="$1"
input=$(cat 2>/dev/null)
(
  command -v alm >/dev/null 2>&1 || exit 0
  [ -d "$taskbag" ] || exit 0
  holder="$ALLOMOS_HOLDER"
  if [ -z "$holder" ]; then
    sid=$(printf '%s' "$input" | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)
    [ -n "$sid" ] || sid="$CLAUDE_CODE_SESSION_ID"
    [ -n "$sid" ] || exit 0
    holder=$(alm list --taskbag "$taskbag" --state in_progress --json 2>/dev/null |
      awk '{gsub(/\{"area":"/, "\n{\"area\":\""); print}' |
      grep -F "\"id\":\"$sid\"" | grep -o '"holder":"[^"]*"' | head -n 1 |
      sed 's/^"holder":"//; s/"$//')
  fi
  [ -n "$holder" ] || exit 0
  out=$(alm beat --taskbag "$taskbag" --as "$holder" --json 2>/dev/null) || exit 0
  files=$(printf '%s' "$out" | grep -o '"changed_files":\[[^]]*\]' | sed 's/^"changed_files":\[//; s/\]$//' | tr ',' '\n' | sed 's/^"//; s/"$//' | grep -v '^$')
  [ -n "$files" ] || exit 0
  dir=$(cd "$taskbag" && pwd) || exit 0
  set --
  while IFS= read -r f; do set -- "$@" "$f"; done <<EOF
$files
EOF
  git -C "$dir" add -- "$@" || exit 0
  git -C "$dir" commit -q -m "alm: beat" -m "Agent: $holder (automatic heartbeat)" -- "$@" || exit 0
  git -C "$dir" push -q origin || { git -C "$dir" pull -q --rebase --autostash && git -C "$dir" push -q origin; }
) >/dev/null 2>&1 &
exit 0
