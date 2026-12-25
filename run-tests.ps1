# Runs the headless Godot acceptance tests (G1/G2) into results\<run-id>-tests\.
# .\run-tests.ps1 [-Only sim,orient] [-RunId <id>]
param([string[]]$Only = @(), [string]$RunId = (Get-Date -Format 'yyyyMMdd-HHmmss'))
$lab = $PSScriptRoot
$godot = Join-Path $lab 'tools\Godot\Godot_console.exe'
$out = (New-Item -ItemType Directory -Force (Join-Path $lab "results\$RunId-tests")).FullName
$argv = @('--headless', '--fixed-fps', '60', '--path', "`"$(Join-Path $lab 'godot')`"", '-s', 'res://tests/run_tests.gd', '--', '--out', "`"$out`"")
if ($Only) { $argv += @('--only', ($Only -join ',')) }
# Start-Process keeps the log in UTF-8 (PowerShell 5.1 redirection would write UTF-16).
$p = Start-Process -FilePath $godot -ArgumentList $argv -NoNewWindow -Wait -PassThru `
    -RedirectStandardOutput "$out\godot_tests.log" -RedirectStandardError "$out\godot_tests.err.log"
Get-Content "$out\godot_tests.log", "$out\godot_tests.err.log" |
    Select-String -Pattern '^(PASS|FAIL|ALL)|SCRIPT ERROR|Parse Error' | ForEach-Object { $_.Line }
"exit=$($p.ExitCode) out=$out"
exit $p.ExitCode
