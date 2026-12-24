; Installer hooks for Windows (Task-A07-06).
;
; Uninstalling removes everything Allomos added (Task-A07-07), from Settings > Apps or by running
; the same setup.exe again and choosing "Uninstall Allomos" (Tauri's installer offers it when this
; version is installed; an older or newer one is uninstalled before installing). Tauri's own
; uninstaller (installer.nsi) removes: the app (allomos-desktop.exe), alm.exe (an external binary), the
; uninstaller and the app folder; the Start menu and desktop shortcuts; the entry in Settings >
; Apps; and, only when the person ticks "Delete the application data" (unticked by default, so a
; reinstall remembers recent folders), %APPDATA%\io.allomos (settings, quota reports) and
; %LOCALAPPDATA%\io.allomos (the WebView2 cache). The hook below removes the PATH entry this
; installer added. Project folders and taskbags are never touched. The installer puts alm.exe beside the app; these
; hooks add the app's folder to the person's own PATH, so `alm` works in every new terminal,
; and take it off again on uninstall. No administrator rights are needed.
;
; PATH is changed by PowerShell on the raw registry value (variables such as %USERPROFILE% kept
; as written): NSIS strings stop at 1024 characters, which would cut a long PATH short. Only the
; app's own entry is added or removed; the rest of PATH is left exactly as it was. The folder is
; passed in an environment variable, so a quote in it cannot break the command. `$$` is NSIS's
; way of writing PowerShell's `$`. PowerShell is named by its full path, so it runs on a computer
; whose PATH lost its folder too (Task-A07-yacht040).

; Runs PowerShell `SCRIPT` with $$d (the app's folder), $$k (the person's Environment key),
; $$p (their raw PATH) and $$parts (its entries) set, then announces the change.
!macro ALLOMOS_PATH SCRIPT
  System::Call 'kernel32::SetEnvironmentVariable(t "ALLOMOS_DIR", t "$INSTDIR")'
  nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$d = $$env:ALLOMOS_DIR.TrimEnd('\'); $$k = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment'); $$p = [string]$$k.GetValue('Path', '', 'DoNotExpandEnvironmentNames'); $$parts = @($$p -split ';'); ${SCRIPT}; $$k.Close()"`
  Pop $0
  ; Tell running programs (Explorer, so new terminals) that the environment changed.
  SendMessage 0xFFFF 0x001A 0 "STR:Environment" /TIMEOUT=5000
!macroend

; Add the folder at the end, unless it is already there.
!macro NSIS_HOOK_POSTINSTALL
  !insertmacro ALLOMOS_PATH "if (-not ($$parts | Where-Object { $$_.TrimEnd('\') -eq $$d })) { $$new = if ($$p -eq '') { $$d } elseif ($$p.EndsWith(';')) { $$p + $$d } else { $$p + ';' + $$d }; $$k.SetValue('Path', $$new, 'ExpandString') }"
!macroend

; Remove only the folder's own entry.
!macro NSIS_HOOK_POSTUNINSTALL
  !insertmacro ALLOMOS_PATH "$$keep = @($$parts | Where-Object { $$_.TrimEnd('\') -ne $$d }); if ($$keep.Count -ne $$parts.Count) { $$k.SetValue('Path', ($$keep -join ';'), 'ExpandString') }"
!macroend
