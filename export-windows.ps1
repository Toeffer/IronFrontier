# G4: import + Windows export (profile "Windows Desktop") into builds\<run-id>\windows\. Based on the example
# in IRON_FRONTIER_GODOT_TESTS.md; the console EXE path is the lab's portable copy.
param([string]$RunId = (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$godot = (Resolve-Path '.\tools\Godot\Godot_console.exe').Path
$project = (Resolve-Path '.\godot').Path
$out = New-Item -ItemType Directory -Path ".\builds\$RunId\windows"
$exe = Join-Path $out.FullName 'IronFrontierLab.exe'

function Invoke-Godot([string[]]$GodotArgs, [string]$Log) {
    # Start-Process: native stderr must not abort the script under 'Stop', and logs stay UTF-8.
    $p = Start-Process -FilePath $godot -ArgumentList $GodotArgs -NoNewWindow -Wait -PassThru `
        -RedirectStandardOutput "$Log.log" -RedirectStandardError "$Log.err.log"
    return $p.ExitCode
}

& $godot --version
if ($LASTEXITCODE -ne 0) { throw 'Godot startet nicht.' }
if ((Invoke-Godot @('--headless', '--path', "`"$project`"", '--import') "$($out.FullName)\import") -ne 0) { throw 'Import fehlgeschlagen.' }
$code = Invoke-Godot @('--headless', '--path', "`"$project`"", '--export-release', '"Windows Desktop"', "`"$exe`"") "$($out.FullName)\export"
if ($code -ne 0 -or !(Test-Path -LiteralPath $exe -PathType Leaf)) {
    Get-Content "$($out.FullName)\export.log", "$($out.FullName)\export.err.log" | Select-Object -Last 15
    throw 'Windows-Export fehlgeschlagen.'
}
Get-ChildItem -LiteralPath $out.FullName -Exclude *.log | Select-Object Name, Length
"BUILD $($out.FullName)"
