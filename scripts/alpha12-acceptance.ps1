[CmdletBinding()]
param(
    [string]$Cases,
    [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    # Avoid protocol logging and debug inspection of the unrecorded login contexts.
    $env:DEBUG = ''
    $env:PWDEBUG = ''
    $env:PLAYWRIGHT_HTML_OPEN = 'never'
    if (-not $env:PLAYWRIGHT_BROWSERS_PATH) {
        $defaultChromium = & node -p "require('@playwright/test').chromium.executablePath()"
        if ($LASTEXITCODE -ne 0) { throw '請先執行 npm ci 安裝 Playwright。' }
        $alphaChromiumCache = Join-Path $env:TEMP 'ifwee-alpha12-browsers'
        if (-not (Test-Path -LiteralPath $defaultChromium) -and (Test-Path -LiteralPath $alphaChromiumCache)) {
            $env:PLAYWRIGHT_BROWSERS_PATH = $alphaChromiumCache
        }
    }
    $env:IFWEE_ALPHA12_RUN_ID = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff') + '-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
    $report = Join-Path (Get-Location) "test-results/alpha12-runs/$env:IFWEE_ALPHA12_RUN_ID/alpha12-result/index.html"
    $runnerOptions = @('test', '--config=playwright.alpha12.config.ts', '--project=alpha12-acceptance')
    if ($Cases) {
        $caseIds = @($Cases.Split(',') | ForEach-Object { $_.Trim() })
        if ($caseIds | Where-Object { $_ -notmatch '^TC(00[1-9]|0[1-9][0-9]|100)$' }) { throw '請以逗號分隔 TC001 至 TC100 的有效案例編號。' }
        $casePattern = '\b(?:' + ($caseIds -join '|') + ')\b'
        $runnerOptions += @('--grep', $casePattern)
    }
    & node 'node_modules/@playwright/test/cli.js' @runnerOptions
    $result = $LASTEXITCODE
    if (Test-Path -LiteralPath $report) {
        Write-Output $report
        if (-not $NoOpen) { Invoke-Item -LiteralPath $report }
    } else {
        Write-Warning '本輪未產生新的驗收 HTML，請查看上方 Playwright 錯誤。'
        if ($result -eq 0) { $result = 1 }
    }
    exit $result
} finally {
    Pop-Location
}
