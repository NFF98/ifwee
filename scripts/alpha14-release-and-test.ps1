[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$reportRepo='NFF98/ifwee-test-reports'
$source='cde624ac701040e75fb59372a3c466fb821294e4'
$started=[DateTime]::UtcNow
$repo=Split-Path $PSScriptRoot -Parent
Push-Location $repo
try {
    $visibility=gh repo view $reportRepo --json visibility --jq .visibility
    if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository unavailable; no diagnostic data uploaded.'}
    $receipt=Invoke-RestMethod -Uri ('https://nff98.github.io/ifwee-alpha-preview/deployment.json?check='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 15
    if($receipt.source -ne $source){
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\alpha14-realtime-hotfix.ps1"
        if($LASTEXITCODE -ne 0){throw 'Hotfix deployment not verified; no tests started.'}
    }elseif($receipt.version -ne 'alpha-1.4' -or $receipt.project -ne 'qrvevcevnadlbytapakx' -or $receipt.formalAcceptance -ne $false){throw 'Unexpected live receipt.'}
    # Full staged product acceptance begins with the real two-account gate and
    # automatically stops if the gate fails. No extra gate-only rerun.
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\alpha14-personal-acceptance.ps1" -NoOpen
    $testExit=$LASTEXITCODE
    $root=Join-Path $repo 'test-results\alpha14-live-runs'
    $file=Get-ChildItem $root -Recurse -File -Filter 'bundle.json'|Where-Object {$_.LastWriteTimeUtc -ge $started}|Sort-Object LastWriteTimeUtc -Descending|Select-Object -First 1
    if(!$file){throw 'No new acceptance bundle created. Inspect console startup error.'}
    $r=Get-Content $file.FullName -Raw -Encoding UTF8|ConvertFrom-Json
    if($r.source -ne $source){throw 'Unexpected source in report; not uploaded.'}
    $summary=[ordered]@{
        source=$r.source;runId=$r.runId;stopReason=$r.stopReason;formalAcceptance=$false;exitCode=$testExit
        phases=@($r.phases|ForEach-Object{
            [ordered]@{name=$_.name;status=$_.status;exitCode=$_.exitCode;counts=$_.report.counts;gate=$_.report.gate
              nonPass=@($_.report.rows|Where-Object {$_.status -eq 'FAIL' -or $_.status -eq 'BLOCKED'}|ForEach-Object{
                @{id=$_.id;status=$_.status;actual=([string]$_.actual).Substring(0,[Math]::Min(300,([string]$_.actual).Length))}
              })
            }
        })
    }
    $reportPath=Join-Path $file.DirectoryName 'private-issue-summary.json'
    $summary.phases=@($summary.phases|ForEach-Object{$_})
    $json=$summary|ConvertTo-Json -Depth 20 -Compress
    if($json.Length -gt 55000){
        foreach($phase in $summary.phases){$phase.nonPass=@($phase.nonPass|Select-Object -First 5)}
        $json=$summary|ConvertTo-Json -Depth 20 -Compress
    }
    [IO.File]::WriteAllText($reportPath,$json,(New-Object Text.UTF8Encoding($false)))
    gh issue comment 1 --repo $reportRepo --body-file $reportPath
    if($LASTEXITCODE -ne 0){throw 'Private report upload failed. Report remains on disk.'}
    if($r.phases.Count -gt 0 -and $r.phases[0].report.gate.status -ne 'PASS'){
        $phaseFolder=Join-Path $root ($r.runId+'-original-100-plus-5')
        if(Test-Path $phaseFolder){
            $trace=Get-ChildItem $phaseFolder -Recurse -File -Filter 'sanitized-trace.json'|Sort-Object LastWriteTimeUtc -Descending|Select-Object -First 1
            if($trace -and $trace.Length -lt 60000){
                gh issue comment 1 --repo $reportRepo --body-file $trace.FullName
                if($LASTEXITCODE -ne 0){throw 'Private gate trace upload failed.'}
            }
        }
    }
    Write-Host 'Private report uploaded: https://github.com/NFF98/ifwee-test-reports/issues/1'
    exit $testExit
}finally{Pop-Location}
