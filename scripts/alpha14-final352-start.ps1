# Codex is used only for release preparation/deployment. No AI during tests.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$repoRoot=Split-Path $PSScriptRoot -Parent
$privateRepo='NFF98/ifwee-test-reports'
$run=Join-Path $repoRoot ('test-results/final352-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID)
[void](New-Item -ItemType Directory -Force -Path $run)
$receiptPath=Join-Path $repoRoot 'final352-release-only-receipt.json'
$pointer=Join-Path $run 'bundle-path.txt'
$source='-'
$bundle='-'
$blocker='Release not verified'
$privateOK=$false
$testExit=1
Push-Location $repoRoot
try {
    $visibility=& gh repo view $privateRepo --json visibility --jq .visibility
    if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository not verified.'}
    $privateOK=$true
    foreach($file in @('scripts/alpha14-personal-acceptance.ps1','scripts/alpha14-final352-start.ps1')){
        $tokens=$null; $errors=$null
        [void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $repoRoot $file),[ref]$tokens,[ref]$errors)
        if($errors.Count -gt 0){throw ('PowerShell syntax check failed: '+$file)}
    }
    foreach($file in @('node_modules/@playwright/test/cli.js','docs/ssot/ALPHA14_FINAL352_RELEASE_ONLY.md')){
        if(!(Test-Path -LiteralPath $file)){throw ('Required existing file missing: '+$file)}
    }
    foreach($cmd in @('node','python','codex','gh')){
        if(!(Get-Command $cmd -ErrorAction SilentlyContinue)){throw ('Required existing command missing: '+$cmd)}
    }
    $qa=Join-Path $env:LOCALAPPDATA 'IFWEE/Alpha13-full-product-private/accounts.env'
    if(!(Test-Path -LiteralPath $qa)){throw 'Existing private QA pool missing.'}
    & node --check scripts/alpha14-personal-run.mjs
    if($LASTEXITCODE -ne 0){throw 'Playwright runner syntax check failed.'}
    & node --check scripts/alpha14-final352-summary.mjs
    if($LASTEXITCODE -ne 0){throw 'Report summary syntax check failed.'}
    if(Test-Path -LiteralPath $receiptPath){
        Move-Item -LiteralPath $receiptPath -Destination (Join-Path $run 'previous-release-receipt.json')
    }
    Write-Host 'PHASE 1/2: CODEX - SAFE RELEASE ONLY'
    $prompt=Get-Content -LiteralPath 'docs/ssot/ALPHA14_FINAL352_RELEASE_ONLY.md' -Raw -Encoding UTF8
    $sourceDir=Join-Path $HOME 'ifwee-final100-codex'
    $pgDir=Join-Path $env:LOCALAPPDATA 'IFWEE/Final100-Postgres17'
    if(!(Test-Path -LiteralPath $sourceDir) -or !(Test-Path -LiteralPath $pgDir)){throw 'Reviewed source or existing PostgreSQL directory missing.'}
    $prompt | codex -c 'approval_policy="never"' -c 'sandbox_mode="workspace-write"' -c 'sandbox_workspace_write.network_access=true' exec --add-dir $sourceDir --add-dir $pgDir -
    $releaseExit=$LASTEXITCODE
    if(!(Test-Path -LiteralPath $receiptPath)){throw ('Codex returned no release receipt. Exit: '+$releaseExit)}
    $r=Get-Content -LiteralPath $receiptPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if($releaseExit -ne 0 -or $r.kind -ne 'alpha14-release-only' -or $r.reviewCommit -ne '1c63ae0e011d4f2e3b978bd0581ebfd208699623' -or $r.version -ne 'alpha-1.4' -or $r.project -ne 'qrvevcevnadlbytapakx' -or $r.deployed -ne $true -or $r.actualLiveRestore -ne 'PASS' -or $r.releaseSafety -ne 'PASS' -or $r.edgeJWT -ne $true -or $r.anonymousDenied -ne $true -or $r.formalAcceptance -ne $false -or $r.source -notmatch '^[0-9a-f]{40}$'){
        throw 'Release gate not passed. Inspect final352-release-only-receipt.json for the exact blocker. No Playwright run on the wrong version.'
    }
    $live=Invoke-RestMethod -Uri ('https://nff98.github.io/ifwee-alpha-preview/deployment.json?check='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 30
    if($live.version -ne 'alpha-1.4' -or $live.source -ne $r.source -or $live.project -ne 'qrvevcevnadlbytapakx' -or $live.base -ne '/ifwee-alpha-preview/' -or $live.formalAcceptance -ne $false){throw 'Live release does not match the verified receipt.'}
    $source=[string]$r.source
    Write-Host ('DEPLOYED SOURCE: '+$source)
    Write-Host 'CODEX FINISHED. PHASE 2/2: INDEPENDENT PLAYWRIGHT - NO CODEX TOKENS'
    $env:IFWEE_FINAL352_RESULT_POINTER=$pointer
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'alpha14-personal-acceptance.ps1') -ReleaseSha $source -NoOpen
    $testExit=$LASTEXITCODE
    if(Test-Path -LiteralPath $pointer){
        $p=(Get-Content -LiteralPath $pointer -Raw -Encoding UTF8).Trim()
        if(Test-Path -LiteralPath $p){$bundle=$p}
    }
    $blocker='Playwright returned without a result bundle'
    if($bundle -ne '-'){$blocker=''}
}
catch {
    $blocker=$_.Exception.Message
    Write-Warning $blocker
}
finally {
    Remove-Item Env:IFWEE_FINAL352_RESULT_POINTER -ErrorAction SilentlyContinue
    try {
        & node scripts/alpha14-final352-summary.mjs $source $bundle $run $blocker
        if($LASTEXITCODE -ne 0){throw 'Result summary failed. Existing raw reports retained.'}
        if($privateOK){
            $visibility=& gh repo view $privateRepo --json visibility --jq .visibility
            if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository not verified at upload.'}
            & gh issue comment 1 --repo $privateRepo --body-file (Join-Path $run 'private-receipt.json')
            if($LASTEXITCODE -ne 0){Write-Warning 'Private report upload failed; local report retained.'}
        }
        $html=Join-Path $run 'index.html'
        Write-Host ('FINAL 352 REPORT: '+$html)
        if(Test-Path -LiteralPath $html){Invoke-Item -LiteralPath $html}
    } finally {Pop-Location}
}
exit $testExit
