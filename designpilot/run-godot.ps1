param(
    [string]$GodotExe = (Join-Path $PSScriptRoot '..\tools\Godot\Godot.exe'),
    [string]$Dir = '.'
)
$ErrorActionPreference = 'Stop'
$pilot = $PSScriptRoot
$project = Join-Path $pilot 'godot'
$outDir = Join-Path $pilot (Join-Path $Dir 'out')
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$exe = (Resolve-Path -LiteralPath $GodotExe).Path
$log = Join-Path $outDir 'godot-run.log'
$errLog = Join-Path $outDir 'godot-run.err.log'
$engineLog = Join-Path $outDir 'godot-engine.log'
$arguments = @('--path', $project)

$arguments += @('--rendering-method', 'forward_plus', '--disable-vsync', '--log-file', $engineLog, '--', "--dir=$Dir")
$process = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $pilot `
    -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError $errLog
$null = $process.Handle
$process.WaitForExit()
$logText = if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log -Raw } else { '' }
$errText = if (Test-Path -LiteralPath $errLog) { Get-Content -LiteralPath $errLog -Raw } else { '' }
$engineText = if (Test-Path -LiteralPath $engineLog) { Get-Content -LiteralPath $engineLog -Raw } else { '' }
$errorLines = @($logText, $errText, $engineText) -join "`n" -split "`r?`n" | Where-Object {
    $_ -match '^\s*(SCRIPT ERROR:|ERROR:)'
}
if ($process.ExitCode -ne 0 -or $errorLines.Count -gt 0) {
    throw "Godot viewer failed (exit code $($process.ExitCode), runtime errors detected). See $log and $errLog"
}
Write-Output "Godot design pilot finished. Results: $outDir"
