[CmdletBinding()]
param()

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
    $report = Join-Path (Get-Location) 'test-results/alpha12-result/index.html'
    $previous = if (Test-Path -LiteralPath $report) { (Get-Item -LiteralPath $report).LastWriteTimeUtc }
    & node 'node_modules/@playwright/test/cli.js' test --config=playwright.alpha12.config.ts
    $result = $LASTEXITCODE
    if ((Test-Path -LiteralPath $report) -and ((Get-Item -LiteralPath $report).LastWriteTimeUtc -ne $previous)) {
        Invoke-Item -LiteralPath $report
    } else {
        Write-Warning '本輪未產生新的驗收 HTML，請查看上方 Playwright 錯誤。'
        if ($result -eq 0) { $result = 1 }
    }
    exit $result
} finally {
    Pop-Location
}
