[CmdletBinding()]
param([switch]$SmokeOnly,[switch]$ListOnly,[switch]$NoOpen,[switch]$GateOnly,[ValidatePattern('^[0-9a-f]{40}
$ErrorActionPreference='Stop'
$awake=$false
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:IFWEE_ALPHA13_LIVE='1'
    $env:IFWEE_RELEASE_VERSION='alpha-1.4'
    $env:IFWEE_ALPHA13_RELEASE_SHA=$ReleaseSha
    $env:IFWEE_FULL_PRODUCT='1'
    $env:DEBUG='';$env:PWDEBUG='';$env:PLAYWRIGHT_HTML_OPEN='never'
    Remove-Item Env:IFWEE_ALPHA13_LOCAL,Env:IFWEE_ALPHA13_CONTROL,Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
    if(!(Test-Path 'node_modules/@playwright/test/cli.js')){throw 'Existing Playwright missing; use the previous acceptance checkout, no installation performed.'}
    if(!(Get-Command node -ErrorAction SilentlyContinue) -or !(Get-Command python -ErrorAction SilentlyContinue)){throw 'Existing Node/Python missing; no environment installation performed.'}
    $file=Join-Path $env:LOCALAPPDATA 'IFWEE\Alpha13-full-product-private\accounts.env'
    if(!$ListOnly){
        if(!(Test-Path -LiteralPath $file)){throw 'Existing private test pool unavailable. No accounts created and no admin key requested.'}
        $env:IFWEE_ALPHA13_ACCOUNTS_FILE=$file
        $check="import {loadAccounts} from './tests/alpha12-live/accounts.ts'; const x=loadAccounts(); if(!x.rotated||x.accounts.length<33||x.accounts.some(a=>!/^ifwee-qa-[^@]+@example\.com$/i.test(a.email)))throw Error('Existing isolated QA pool (at least 33 identities) required'); console.log('Existing isolated test pool verified; no identities printed or created');"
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
namespace IFWEE {
    public static class TestWake14 {
        [DllImport("kernel32.dll")]
        public static extern uint SetThreadExecutionState(uint flags);
    }
}
'@
        }
        $awake=([IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483649) -ne 0)
        if(!$awake){Write-Warning 'Sleep inhibition unavailable; keep PC powered and awake.'}
    }
    $argsRun=@()
    if($SmokeOnly){$argsRun+='--smoke-only'}
    if($GateOnly){$argsRun+='--gate-only'}
    if($ListOnly){$argsRun+='--list-only'}
    if($NoOpen){$argsRun+='--no-open'}
    & node scripts/alpha14-personal-run.mjs @argsRun
    $code=$LASTEXITCODE
    exit $code
} finally {
    if($awake){[void][IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483648)}
    Remove-Item Env:IFWEE_RELEASE_VERSION,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_FULL_PRODUCT -ErrorAction SilentlyContinue
    Pop-Location
}
)][string]$ReleaseSha='cde624ac701040e75fb59372a3c466fb821294e4')
$ErrorActionPreference='Stop'
$awake=$false
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:IFWEE_ALPHA13_LIVE='1'
    $env:IFWEE_RELEASE_VERSION='alpha-1.4'
    $env:IFWEE_ALPHA13_RELEASE_SHA='cde624ac701040e75fb59372a3c466fb821294e4'
    $env:IFWEE_FULL_PRODUCT='1'
    $env:DEBUG='';$env:PWDEBUG='';$env:PLAYWRIGHT_HTML_OPEN='never'
    Remove-Item Env:IFWEE_ALPHA13_LOCAL,Env:IFWEE_ALPHA13_CONTROL,Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
    if(!(Test-Path 'node_modules/@playwright/test/cli.js')){throw 'Existing Playwright missing; use the previous acceptance checkout, no installation performed.'}
    if(!(Get-Command node -ErrorAction SilentlyContinue) -or !(Get-Command python -ErrorAction SilentlyContinue)){throw 'Existing Node/Python missing; no environment installation performed.'}
    $file=Join-Path $env:LOCALAPPDATA 'IFWEE\Alpha13-full-product-private\accounts.env'
    if(!$ListOnly){
        if(!(Test-Path -LiteralPath $file)){throw 'Existing private test pool unavailable. No accounts created and no admin key requested.'}
        $env:IFWEE_ALPHA13_ACCOUNTS_FILE=$file
        $check="import {loadAccounts} from './tests/alpha12-live/accounts.ts'; const x=loadAccounts(); if(!x.rotated||x.accounts.length<33||x.accounts.some(a=>!/^ifwee-qa-[^@]+@example\.com$/i.test(a.email)))throw Error('Existing isolated QA pool (at least 33 identities) required'); console.log('Existing isolated test pool verified; no identities printed or created');"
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
namespace IFWEE {
    public static class TestWake14 {
        [DllImport("kernel32.dll")]
        public static extern uint SetThreadExecutionState(uint flags);
    }
}
'@
        }
        $awake=([IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483649) -ne 0)
        if(!$awake){Write-Warning 'Sleep inhibition unavailable; keep PC powered and awake.'}
    }
    $argsRun=@()
    if($SmokeOnly){$argsRun+='--smoke-only'}
    if($GateOnly){$argsRun+='--gate-only'}
    if($ListOnly){$argsRun+='--list-only'}
    if($NoOpen){$argsRun+='--no-open'}
    & node scripts/alpha14-personal-run.mjs @argsRun
    $code=$LASTEXITCODE
    exit $code
} finally {
    if($awake){[void][IFWEE.TestWake14]::SetThreadExecutionState([uint32]2147483648)}
    Remove-Item Env:IFWEE_RELEASE_VERSION,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_FULL_PRODUCT -ErrorAction SilentlyContinue
    Pop-Location
}
