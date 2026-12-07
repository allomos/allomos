# Allomos automatic heartbeat, version 1. Written by the Allomos app (Task-A03-shirt483); remove it
# in the app's settings (Heartbeat), which also takes its entry out of settings.local.json.
#
# Claude Code runs it after each step (PostToolUse). It does nothing unless this session holds a
# task: it finds the holder by the session's ID, runs `alm beat` (which writes nothing for a
# manual task, or while the last beat is under half the interval old), and saves and shares only
# the files that beat wrote. It works in the background and never stops the agent.
param(
    [Parameter(Position = 0)]
    [string]$Taskbag,
    [switch]$Worker,
    [string]$SessionId
)

$ErrorActionPreference = 'SilentlyContinue'

try {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [Console]::InputEncoding = $utf8
    [Console]::OutputEncoding = $utf8
} catch {}

function Quote-WinArg([string]$Value) {
    $escaped = $Value -replace '(\\*)"', '$1$1\"'
    $escaped = $escaped -replace '(\\+)$', '$1$1'
    return '"' + $escaped + '"'
}

if (-not $Worker) {
    try {
        if ([string]::IsNullOrWhiteSpace($Taskbag)) { exit 0 }
        if (-not (Test-Path -LiteralPath $Taskbag -PathType Container)) { exit 0 }
        if (-not (Get-Command alm -ErrorAction SilentlyContinue)) { exit 0 }

        $sid = ''
        if ([Console]::IsInputRedirected) {
            $raw = [Console]::In.ReadToEnd()
            if (-not [string]::IsNullOrWhiteSpace($raw)) {
                $payload = $raw | ConvertFrom-Json
                if ($null -ne $payload -and $payload.PSObject.Properties['session_id'] -and $payload.session_id) {
                    $sid = [string]$payload.session_id
                }
            }
        }
        if ([string]::IsNullOrWhiteSpace($sid)) {
            $sid = [string]$env:CLAUDE_CODE_SESSION_ID
        }
        if ([string]::IsNullOrWhiteSpace($sid) -and [string]::IsNullOrWhiteSpace($env:ALLOMOS_HOLDER)) {
            exit 0
        }

        $psExe = Join-Path $PSHOME 'powershell.exe'
        if (-not (Test-Path -LiteralPath $psExe -PathType Leaf)) {
            $psExe = 'powershell.exe'
        }

        $parts = @(
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy', 'Bypass',
            '-File', (Quote-WinArg $PSCommandPath),
            (Quote-WinArg $Taskbag),
            '-Worker'
        )
        if (-not [string]::IsNullOrWhiteSpace($sid)) {
            $parts += @('-SessionId', (Quote-WinArg $sid))
        }
        Start-Process -FilePath $psExe -ArgumentList ($parts -join ' ') -WindowStyle Hidden | Out-Null
    } catch {}
    exit 0
}

try {
    if ([string]::IsNullOrWhiteSpace($Taskbag)) { exit 0 }
    if (-not (Test-Path -LiteralPath $Taskbag -PathType Container)) { exit 0 }
    if (-not (Get-Command alm -ErrorAction SilentlyContinue)) { exit 0 }

    $holder = [string]$env:ALLOMOS_HOLDER
    if ([string]::IsNullOrWhiteSpace($holder)) {
        $sid = $SessionId
        if ([string]::IsNullOrWhiteSpace($sid)) {
            $sid = [string]$env:CLAUDE_CODE_SESSION_ID
        }
        if ([string]::IsNullOrWhiteSpace($sid)) { exit 0 }

        $listRaw = (& alm list --taskbag $Taskbag --state in_progress --json 2>$null) -join "`n"
        if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($listRaw)) { exit 0 }
        $listObj = $listRaw | ConvertFrom-Json
        if ($null -ne $listObj -and $listObj.PSObject.Properties['areas'] -and $null -ne $listObj.areas) {
            foreach ($area in @($listObj.areas)) {
                if ($null -eq $area -or -not $area.PSObject.Properties['tasks'] -or $null -eq $area.tasks) {
                    continue
                }
                foreach ($task in @($area.tasks)) {
                    if (
                        $null -ne $task -and
                        $task.PSObject.Properties['session'] -and $null -ne $task.session -and
                        $task.session.PSObject.Properties['id'] -and [string]$task.session.id -eq $sid -and
                        $task.PSObject.Properties['holder'] -and -not [string]::IsNullOrWhiteSpace([string]$task.holder)
                    ) {
                        $holder = [string]$task.holder
                        break
                    }
                }
                if (-not [string]::IsNullOrWhiteSpace($holder)) { break }
            }
        }
    }

    if ([string]::IsNullOrWhiteSpace($holder)) { exit 0 }

    $beatRaw = (& alm beat --taskbag $Taskbag --as $holder --json 2>$null) -join "`n"
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($beatRaw)) { exit 0 }
    $beatObj = $beatRaw | ConvertFrom-Json
    $files = @()
    if ($null -ne $beatObj -and $beatObj.PSObject.Properties['changed_files'] -and $null -ne $beatObj.changed_files) {
        foreach ($f in @($beatObj.changed_files)) {
            if (-not [string]::IsNullOrWhiteSpace([string]$f)) {
                $files += [string]$f
            }
        }
    }
    if ($files.Count -eq 0) { exit 0 }

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { exit 0 }
    $dir = (Resolve-Path -LiteralPath $Taskbag).ProviderPath
    if ([string]::IsNullOrWhiteSpace($dir)) { exit 0 }

    & git -C $dir add -- @files *> $null
    if ($LASTEXITCODE -ne 0) { exit 0 }
    & git -C $dir commit -q -m 'alm: beat' -m "Agent: $holder (automatic heartbeat)" -- @files *> $null
    if ($LASTEXITCODE -ne 0) { exit 0 }
    & git -C $dir push -q origin *> $null
    if ($LASTEXITCODE -ne 0) {
        & git -C $dir pull -q --rebase --autostash *> $null
        if ($LASTEXITCODE -eq 0) {
            & git -C $dir push -q origin *> $null
        }
    }
} catch {}

exit 0
