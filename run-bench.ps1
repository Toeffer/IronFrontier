# G5: benchmark runs, Godot export (window 1920x1080) vs Babylon build in Edge (WebGPU or WebGL2).
# Order per run: 1 = Godot→Babylon, 2 = Babylon→Godot, 3 = Godot→Babylon (AB/BA/AB).
# .\run-bench.ps1 -Build builds\<id>\windows [-RunId <id>] [-Scenes S0,S1,S300,S1000] [-Runs 1,2,3] [-Engine webgpu|webgl2] [-Apps godot,babylon]
param(
    [Parameter(Mandatory)][string]$Build,
    [string]$RunId = ('g5-' + (Get-Date -Format 'yyyyMMdd-HHmmss')),
    [string[]]$Scenes = @('S0', 'S1', 'S300', 'S1000'),
    [int[]]$Runs = @(1, 2, 3),
    [string]$Engine = 'webgpu',
    [string[]]$Apps = @('godot', 'babylon')
)
$lab = $PSScriptRoot
$exe = (Resolve-Path (Join-Path $Build 'IronFrontierLab.exe')).Path
$out = (New-Item -ItemType Directory -Force (Join-Path $lab "results\$RunId\bench")).FullName
$mem = Join-Path $out 'process_memory.csv'
if (-not (Test-Path $mem)) { 'app,scene,run,peak_working_set_mb,peak_private_mb' | Set-Content $mem -Encoding utf8 }

# Peak memory of a process tree while it runs (Edge: all processes whose command line mentions the Playwright profile).
function Watch-Peak([scriptblock]$Pids, [System.Diagnostics.Process]$Main) {
    $ws = 0; $pv = 0
    while (-not $Main.HasExited) {
        $ids = & $Pids
        if ($ids) {
            $ps = Get-Process -Id $ids -ErrorAction SilentlyContinue
            $ws = [Math]::Max($ws, ($ps | Measure-Object WorkingSet64 -Sum).Sum)
            $pv = [Math]::Max($pv, ($ps | Measure-Object PrivateMemorySize64 -Sum).Sum)
        }
        Start-Sleep -Seconds 2
    }
    return @([Math]::Round($ws / 1MB), [Math]::Round($pv / 1MB))
}

function Invoke-Godot([string]$Scene, [int]$Run) {
    $argv = @('--resolution', '1920x1080', '--position', '0,0', '--', '--bench', $Scene, '--out', "`"$out`"", '--run', "$Run")
    $p = Start-Process -FilePath $exe -ArgumentList $argv -PassThru `
        -RedirectStandardOutput "$out\${Scene}_godot_$Run.log" -RedirectStandardError "$out\${Scene}_godot_$Run.err.log"
    $null = $p.Handle # keeps ExitCode readable
    $peak = Watch-Peak { $p.Id } $p
    $p.WaitForExit()
    "godot,$Scene,$Run,$($peak[0]),$($peak[1])" | Add-Content $mem -Encoding utf8
    "godot   $Scene run $Run exit=$($p.ExitCode) peakWS=$($peak[0]) MB"
}

function Invoke-Babylon([string]$Scene, [int]$Run) {
    $tag = if ($Engine -eq 'webgpu') { 'babylon' } else { "babylon-$Engine" }
    $p = Start-Process -FilePath 'node' -ArgumentList @('tools/run.mjs', 'bench', $RunId, $Scene, "$Run", $Engine) `
        -WorkingDirectory (Join-Path $lab 'babylon') -PassThru -NoNewWindow `
        -RedirectStandardOutput "$out\${Scene}_${tag}_$Run.log" -RedirectStandardError "$out\${Scene}_${tag}_$Run.err.log"
    $null = $p.Handle
    $edge = { (Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match 'playwright' }).ProcessId }
    $peak = Watch-Peak $edge $p
    $p.WaitForExit()
    "$tag,$Scene,$Run,$($peak[0]),$($peak[1])" | Add-Content $mem -Encoding utf8
    "$tag $Scene run $Run exit=$($p.ExitCode) peakWS=$($peak[0]) MB"
}

foreach ($run in $Runs) {
    $order = if ($run % 2 -eq 1) { @('godot', 'babylon') } else { @('babylon', 'godot') }
    foreach ($scene in $Scenes) {
        foreach ($app in $order) {
            if ($Apps -notcontains $app) { continue }
            if ($app -eq 'godot') { Invoke-Godot $scene $run } else { Invoke-Babylon $scene $run }
            Start-Sleep -Seconds 3 # let the GPU settle between apps
        }
    }
}
"BENCH DONE $out"
