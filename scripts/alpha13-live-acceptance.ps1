[CmdletBinding()]
param(
    [string]$AccountsFile,
    [string]$ReleaseSha = '5ac0cdd2138c3b2873aeab09a9e609fa334e3176',
    [switch]$NoOpen,
    [switch]$ListOnly
)
$ErrorActionPreference = 'Stop'
if ($ReleaseSha -notmatch '^[0-9a-f]{40}$') { throw 'ReleaseSha must be a full verified release SHA.' }
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:DEBUG = ''
    $env:PWDEBUG = ''
    $env:PLAYWRIGHT_HTML_OPEN = 'never'
    Remove-Item Env:IFWEE_ALPHA13_LOCAL -ErrorAction SilentlyContinue
    Remove-Item Env:IFWEE_ALPHA13_CONTROL -ErrorAction SilentlyContinue
    $env:IFWEE_ALPHA13_LIVE = '1'
    $env:IFWEE_ALPHA13_RELEASE_SHA = $ReleaseSha
    if (-not (Test-Path 'node_modules/@playwright/test/cli.js')) {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
    }
    if ($ListOnly) {
        & node 'node_modules/@playwright/test/cli.js' test --config=playwright.alpha13-live.config.ts --list --reporter=list
        exit $LASTEXITCODE
    }
    # Version / project / SHA mismatch blocks ALL live interactions.
    & node 'scripts/alpha12-acceptance-preflight.mjs'
    if ($LASTEXITCODE -ne 0) { throw 'Live deployment preflight failed. No product test started.' }
    if (-not $AccountsFile) { $AccountsFile = '.env.alpha12-founder' }
    if (-not (Test-Path -LiteralPath $AccountsFile -PathType Leaf)) { throw 'Provide the existing private test-account file via -AccountsFile (path only).' }
    $env:IFWEE_ALPHA13_ACCOUNTS_FILE = (Resolve-Path -LiteralPath $AccountsFile).Path
    if (-not $env:PLAYWRIGHT_BROWSERS_PATH) {
        $defaultChromium = & node -p "require('@playwright/test').chromium.executablePath()"
        $oldCache = Join-Path $env:TEMP 'ifwee-alpha12-browsers'
        if (-not (Test-Path -LiteralPath $defaultChromium) -and (Test-Path -LiteralPath $oldCache)) { $env:PLAYWRIGHT_BROWSERS_PATH = $oldCache }
    }
    & node 'node_modules/@playwright/test/cli.js' install chromium
    if ($LASTEXITCODE -ne 0) { throw 'Chromium install failed' }
    $env:IFWEE_ALPHA12_RUN_ID = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8)
    $report = Join-Path (Get-Location) "test-results/alpha13-live-runs/$env:IFWEE_ALPHA12_RUN_ID/alpha13-result/index.html"
    & node 'node_modules/@playwright/test/cli.js' test --config=playwright.alpha13-live.config.ts
    $result = $LASTEXITCODE
    if (Test-Path -LiteralPath $report) {
        Write-Output $report
        if (-not $NoOpen) { Invoke-Item -LiteralPath $report }
    } else { Write-Warning 'No report produced.'; if ($result -eq 0) { $result = 1 } }
    exit $result
} finally {
    Remove-Item Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_ALPHA13_ACCOUNTS_FILE -ErrorAction SilentlyContinue
    Pop-Location
}
