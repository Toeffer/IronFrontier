# G4: copy an exported build to a separate folder, run it twice (operate + save, then load + continue) with the
# editor closed, and record any network connection the process opens. Results in results\<run-id>\g4\.
# Without admin rights the network cannot be switched off; instead the process is watched for connections.
param([Parameter(Mandatory)][string]$Build, [string]$RunId = (Get-Date -Format 'yyyyMMdd-HHmmss'))
$lab = $PSScriptRoot
$copy = Join-Path $env:LOCALAPPDATA 'Temp\IronFrontierLab-offline'
$out = (New-Item -ItemType Directory -Force (Join-Path $lab "results\$RunId\g4")).FullName
if (Get-Process -Name Godot, Godot_console -ErrorAction SilentlyContinue) { throw 'Editor/Godot laeuft noch: bitte schliessen.' }
Remove-Item -Recurse -Force $copy -ErrorAction SilentlyContinue
New-Item -ItemType Directory $copy | Out-Null
Copy-Item (Join-Path $Build 'IronFrontierLab.exe'), (Join-Path $Build 'IronFrontierLab.pck') $copy
$summary = @()
foreach ($step in 'save', 'load') {
    $p = Start-Process -FilePath "$copy\IronFrontierLab.exe" -ArgumentList @('--resolution', '1280x720', '--', '--g4', $step, '--out', "`"$out`"") `
        -WorkingDirectory $copy -PassThru -RedirectStandardOutput "$out\$step.log" -RedirectStandardError "$out\$step.err.log"
    $null = $p.Handle # keeps the exit code available after the process ends
    $conns = @()
    while (-not $p.HasExited) {
        $conns += Get-NetTCPConnection -OwningProcess $p.Id -ErrorAction SilentlyContinue | Where-Object { $_.RemoteAddress -notin '0.0.0.0', '::', '127.0.0.1', '::1' } |
            ForEach-Object { "$($_.RemoteAddress):$($_.RemotePort)" }
        Start-Sleep -Milliseconds 200
    }
    $udp = (Get-NetUDPEndpoint -OwningProcess $p.Id -ErrorAction SilentlyContinue | Measure-Object).Count
    $summary += [pscustomobject]@{ step = $step; exit = $p.ExitCode; remote_tcp = (($conns | Sort-Object -Unique) -join ','); udp_endpoints_at_end = $udp }
}
$summary | ConvertTo-Json | Set-Content -Encoding utf8 "$out\g4_offline_summary.json"
$summary | Format-Table -AutoSize | Out-String
Get-Content "$out\g4_save.json", "$out\g4_load.json" -ErrorAction SilentlyContinue | Select-String '"ok"|same_as_saved|continues|user_dir|adapter|driver' | ForEach-Object { $_.Line.Trim() }
"copy=$copy out=$out"
