[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$source='1bd8ff2b01b0315c1c25c96d6644d210f1ff7ce7'
$reportRepo='NFF98/ifwee-test-reports'
$ids=@('TC013','TC016','TC017','TC019','TC020','TC023','TC039','TC060','TC065','TC067','TC070','TC078','TC080','TC087','TC089','TC093','TC099','TC100')
$grep='(?:'+($ids -join '|')+')\b'
$repo=Split-Path $PSScriptRoot -Parent
$runId='a14-targeted-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID
$awake=$false
Push-Location $repo
try {
    $visibility=gh repo view $reportRepo --json visibility --jq .visibility
    if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository unavailable.'}
    $env:IFWEE_ALPHA13_LIVE='1'
    $env:IFWEE_RELEASE_VERSION='alpha-1.4'
    $env:IFWEE_ALPHA13_RELEASE_SHA=$source
    $env:IFWEE_ALPHA12_RUN_ID=$runId
    $env:DEBUG='';$env:PWDEBUG='';$env:PLAYWRIGHT_HTML_OPEN='never'
    Remove-Item Env:IFWEE_ALPHA13_LOCAL,Env:IFWEE_ALPHA13_CONTROL,Env:IFWEE_TEST_ADMIN_KEY,Env:IFWEE_FULL_PRODUCT,Env:IFWEE_FULL_TIER,Env:IFWEE_FULL_TRIALS,Env:IFWEE_FULL_CAPACITY_ONLY,Env:IFWEE_ALPHA14_MODULES_ONLY -ErrorAction SilentlyContinue
    $file=Join-Path $env:LOCALAPPDATA 'IFWEE\Alpha13-full-product-private\accounts.env'
    if(!(Test-Path -LiteralPath $file)){throw 'Existing private QA pool unavailable.'}
    $env:IFWEE_ALPHA13_ACCOUNTS_FILE=$file
    if(!(Test-Path 'node_modules/@playwright/test/cli.js')){throw 'Existing Playwright missing; no installation performed.'}
    $check="import {loadAccounts} from './tests/alpha12-live/accounts.ts'; const x=loadAccounts(); if(!x.rotated||x.accounts.length<33||x.accounts.some(a=>!/^ifwee-qa-[^@]+@example\.com$/i.test(a.email)))throw Error('Existing isolated QA pool required'); console.log('Existing isolated QA pool verified');"
    & node --no-warnings --experimental-strip-types --input-type=module -e $check
    if($LASTEXITCODE -ne 0){throw 'Existing QA pool verification failed.'}
    if(!$env:PLAYWRIGHT_BROWSERS_PATH){
        $chromium=& node -p "require('@playwright/test').chromium.executablePath()"
        $cache=Join-Path $env:TEMP 'ifwee-alpha12-browsers'
        if(!(Test-Path $chromium) -and (Test-Path $cache)){$env:PLAYWRIGHT_BROWSERS_PATH=$cache}
    }
    if(-not ('IFWEE.TestWake14' -as [type])){
        Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
namespace IFWEE { public static class TestWake14 { [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags); } }
'@
    }
    $awake=([IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483649) -ne 0)
    if(!$awake){Write-Warning 'Sleep inhibition unavailable; keep PC awake.'}
    # The fixed manifest and exact deployed source must match before any live case.
    & node scripts/alpha12-acceptance-preflight.mjs
    if($LASTEXITCODE -ne 0){throw 'New Runtime hotfix is not deployed or receipt is mismatched; no test started.'}
    $cli='node_modules/@playwright/test/cli.js'
    $inventoryFile=Join-Path $env:TEMP ('ifwee-target-inventory-'+[Guid]::NewGuid().ToString('N')+'.json')
    $env:IFWEE_TARGET_INVENTORY_FILE=$inventoryFile
    try{
        & node $cli test --config=playwright.alpha13-live.config.ts --project=alpha12-acceptance --grep $grep --list --reporter=./tests/alpha12-live/targeted-inventory-reporter.ts
        if($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $inventoryFile)){throw 'Structured targeted enumeration failed.'}
        $inventory=Get-Content -LiteralPath $inventoryFile -Raw -Encoding UTF8|ConvertFrom-Json
        $actualIds=@($inventory.ids)
        Write-Host ("Inventory: "+($actualIds -join ',')+"; dependency gate count: "+$inventory.gateCount)
        if($actualIds.Count -ne $ids.Count -or @(Compare-Object ($ids|Sort-Object) ($actualIds|Sort-Object)).Count -ne 0){throw 'Targeted case inventory mismatch; see printed IDs.'}
        if($inventory.gateCount -ne 1 -or $inventory.total -ne ($ids.Count+1)){throw 'Real two-account dependency gate or total inventory mismatch.'}
    }finally{
        Remove-Item Env:IFWEE_TARGET_INVENTORY_FILE -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $inventoryFile -ErrorAction SilentlyContinue
    }
    # Same original assertions, timeouts and gate; only select affected cases.
    & node $cli test --config=playwright.alpha13-live.config.ts --project=alpha12-acceptance --grep $grep
    $testExit=$LASTEXITCODE
    $root=Join-Path $repo (Join-Path 'test-results/alpha14-live-runs' $runId)
    $path=Join-Path $root 'alpha13-result/results.json'
    if(!(Test-Path -LiteralPath $path)){throw 'No targeted acceptance report generated.'}
    $r=Get-Content -LiteralPath $path -Raw -Encoding UTF8|ConvertFrom-Json
    if($r.source -ne $source -or $r.version -ne 'alpha-1.4' -or $r.selected -ne $ids.Count){throw 'Targeted report source or selected inventory mismatch.'}
    $rows=@($r.rows|Where-Object {$_.id -in $ids}|ForEach-Object{
        $actual=[string]$_.actual
        [ordered]@{id=$_.id;status=$_.status;actual=$actual.Substring(0,[Math]::Min(1200,$actual.Length));durationMs=$_.durationMs}
    })
    $summary=[ordered]@{kind='targeted-runtime-regression';source=$source;runId=$runId;formalAcceptance=$false;selected=$ids.Count;exitCode=$testExit;gate=$r.gate.status;deploymentError=$r.deploymentError;rows=$rows}
    $summaryFile=Join-Path $root 'private-targeted-summary.json'
    [IO.File]::WriteAllText($summaryFile,($summary|ConvertTo-Json -Depth 15 -Compress),(New-Object Text.UTF8Encoding($false)))
    gh issue comment 1 --repo $reportRepo --body-file $summaryFile
    if($LASTEXITCODE -ne 0){throw 'Private report upload failed; report remains on disk.'}
    Write-Host "Private targeted report uploaded. Formal acceptance remains false. $root"
    exit $testExit
} finally {
    if($awake){[void][IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483648)}
    Remove-Item Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_RELEASE_VERSION,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_ALPHA12_RUN_ID -ErrorAction SilentlyContinue
    Pop-Location
}
