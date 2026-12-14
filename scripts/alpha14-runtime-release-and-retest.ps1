[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$source='979dde86fe1ac60ab6545c44a14a0294201c29df'
$reportRepo='NFF98/ifwee-test-reports'
$repo=Split-Path $PSScriptRoot -Parent
$deployment=Join-Path $PSScriptRoot 'alpha14-runtime-hotfix.ps1'
$retest=Join-Path $PSScriptRoot 'alpha14-runtime-targeted-retest.ps1'
$stage='preflight'
$uploadAllowed=$false
Push-Location $repo
try {
    $visibility=gh repo view $reportRepo --json visibility --jq .visibility
    if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository unavailable.'}
    $uploadAllowed=$true
    foreach($script in @($deployment,$retest)){
        $tokens=$null;$errors=$null
        [void][System.Management.Automation.Language.Parser]::ParseFile($script,[ref]$tokens,[ref]$errors)
        if($errors.Count -ne 0){throw 'PowerShell script syntax check failed; no deployment.'}
    }
    $pool=Join-Path $env:LOCALAPPDATA 'IFWEE/Alpha13-full-product-private/accounts.env'
    if(!(Test-Path -LiteralPath $pool)){throw 'Existing private QA pool unavailable.'}
    if(!(Test-Path 'node_modules/@playwright/test/cli.js')){throw 'Existing Playwright missing.'}
    $stage='deploy'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $deployment
    $deployExit=$LASTEXITCODE
    if($deployExit -eq 42){
        Write-Host 'BUILD READY. Private receipt uploaded; ChatGPT can deploy the verified Edge source through the connected Supabase account. No live test started.'
        exit 42
    }
    if($deployExit -ne 0){throw 'Runtime deployment failed or unverified; no targeted test started.'}
    $stage='targeted-retest'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $retest
    $testExit=$LASTEXITCODE
    Write-Host "Targeted retest exit: $testExit. See private Issue 1 for evidence."
    exit $testExit
}catch{
    if($uploadAllowed){
        # Do not upload raw console errors, credentials or command output.
        $summary=[ordered]@{kind='runtime-release-blocked';source=$source;stage=$stage;formalAcceptance=$false;time=[DateTime]::UtcNow.ToString('o')}
        $temp=Join-Path $env:TEMP ('ifwee-release-status-'+[Guid]::NewGuid().ToString('N')+'.json')
        [IO.File]::WriteAllText($temp,($summary|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding($false)))
        try{gh issue comment 1 --repo $reportRepo --body-file $temp}finally{Remove-Item -LiteralPath $temp -ErrorAction SilentlyContinue}
    }
    throw
}finally{Pop-Location}
