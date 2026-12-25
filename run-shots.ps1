# G3: renders the five comparison shots with Godot (window 1920x1080) into results\<run-id>\shots\.
# .\run-shots.ps1 [-RunId <id>] [-Shots 01_miner_mittag,...]
param([string]$RunId = (Get-Date -Format 'yyyyMMdd-HHmmss'), [string[]]$Shots = @())
$lab = $PSScriptRoot
$godot = Join-Path $lab 'tools\Godot\Godot_console.exe'
$out = (New-Item -ItemType Directory -Force (Join-Path $lab "results\$RunId\shots")).FullName
if (-not $Shots) { $Shots = (Get-Content (Join-Path $lab 'shared\world\world.json') -Raw | ConvertFrom-Json).cameras.PSObject.Properties.Name }
foreach ($s in $Shots) {
    $argv = @('--path', "`"$(Join-Path $lab 'godot')`"", '--resolution', '1920x1080', '--', '--shot', $s, '--out', "`"$out`"")
    $p = Start-Process -FilePath $godot -ArgumentList $argv -NoNewWindow -Wait -PassThru `
        -RedirectStandardOutput "$out\$s.godot.log" -RedirectStandardError "$out\$s.godot.err.log"
    (Get-Content "$out\$s.godot.log" | Select-String '^SHOT' | ForEach-Object { $_.Line }) + " exit=$($p.ExitCode)"
}
