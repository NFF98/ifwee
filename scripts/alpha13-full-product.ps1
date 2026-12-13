[CmdletBinding()]
param([switch]$Full,[ValidateSet(0,2,3,5,8,12,20,30,50,100)][int]$Tier=0,[switch]$ListOnly,[switch]$NoOpen)
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:IFWEE_ALPHA13_LIVE='1'
    $env:IFWEE_ALPHA13_RELEASE_SHA='5ac0cdd2138c3b2873aeab09a9e609fa334e3176'
    $env:IFWEE_FULL_PRODUCT='1'
    $env:IFWEE_FULL_TRIALS=if($Full){'30'}else{'1'}
    $env:IFWEE_FULL_TIER=[string]$Tier
    $env:DEBUG=''; $env:PWDEBUG=''; $env:PLAYWRIGHT_HTML_OPEN='never'
    Remove-Item Env:IFWEE_ALPHA13_LOCAL,Env:IFWEE_ALPHA13_CONTROL,Env:IFWEE_FULL_CAPACITY_ONLY,Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
    if(!(Test-Path 'node_modules/@playwright/test/cli.js')){ & npm.cmd ci; if($LASTEXITCODE -ne 0){throw 'npm ci failed'} }
    if($ListOnly){& node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-full.config.ts --list --reporter=list; exit $LASTEXITCODE}
    & node scripts/alpha12-acceptance-preflight.mjs
    if($LASTEXITCODE -ne 0){throw 'Pinned Alpha deployment verification failed'}
    $pool=Join-Path $env:LOCALAPPDATA 'IFWEE\Alpha13-full-product-private'
    if(!(Test-Path $pool)){New-Item -ItemType Directory -Path $pool | Out-Null}
    # Restrict only this dedicated test directory, never touch the old repository ACL.
    $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl=New-Object System.Security.AccessControl.DirectorySecurity
    $acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false)
    $rule=[System.Security.AccessControl.FileSystemAccessRule]::new($sid,[System.Security.AccessControl.FileSystemRights]::FullControl,([System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit),[System.Security.AccessControl.PropagationFlags]::None,[System.Security.AccessControl.AccessControlType]::Allow)
    $acl.AddAccessRule($rule);Set-Acl -LiteralPath $pool -AclObject $acl
    $file=Join-Path $pool 'accounts.env'
    if(!(Test-Path -LiteralPath $file)){
        if(!(Get-Command supabase -ErrorAction SilentlyContinue)){throw 'Supabase CLI not available; no account mutation performed.'}
        $help=& supabase projects api-keys --help 2>$null | Out-String
        if($LASTEXITCODE -ne 0 -or $help -notmatch 'project-ref'){throw 'Supabase CLI does not support verified API-key lookup.'}
        # Existing authenticated CLI; never echo the API key or commit it.
        $raw=& supabase projects api-keys --project-ref qrvevcevnadlbytapakx -o json 2>$null | Out-String
        if($LASTEXITCODE -ne 0){throw 'Alpha Admin key lookup failed. Existing CLI authorization is required.'}
        try { $keys=$raw | ConvertFrom-Json -ErrorAction Stop } catch { $raw=$null; throw 'Admin key lookup returned unsupported JSON; no key printed.' }
        $entry=@($keys | Where-Object { $_.name -eq 'service_role' }) | Select-Object -First 1
        if(!$entry){throw 'No legacy service_role key returned; provisioning stopped without mutation.'}
        $secret=$entry.api_key
        if(!$secret){$secret=$entry.apiKey}
        if(!$secret){throw 'Admin key response format unsupported.'}
        try {
            $env:IFWEE_TEST_ADMIN_KEY=$secret
            & node scripts/alpha13-provision-test-pool.mjs $pool
            if($LASTEXITCODE -ne 0){throw 'Account preparation stopped; private checkpoint retained.'}
        } finally {
            Remove-Item Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
            $secret=$null;$raw=$null;$entry=$null;$keys=$null
        }
    }
    $env:IFWEE_ALPHA13_ACCOUNTS_FILE=$file
    # Verify format/count without emitting identity data or secrets.
    $check="import {loadAccounts} from './tests/alpha12-live/accounts.ts'; const x=loadAccounts(); if(!x.rotated||x.accounts.length!==100)throw Error('100 valid private accounts required'); console.log('Private pool format: 100 identities');"
    & node --no-warnings --experimental-strip-types --input-type=module -e $check
    if($LASTEXITCODE -ne 0){throw 'Private pool verification failed.'}
    if(!$env:PLAYWRIGHT_BROWSERS_PATH){
        $chromium=& node -p "require('@playwright/test').chromium.executablePath()"
        $cache=Join-Path $env:TEMP 'ifwee-alpha12-browsers'
        if(!(Test-Path $chromium) -and (Test-Path $cache)){$env:PLAYWRIGHT_BROWSERS_PATH=$cache}
    }
    $env:IFWEE_ALPHA12_RUN_ID='full-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8)
    $runId=$env:IFWEE_ALPHA12_RUN_ID
    $root=Join-Path (Get-Location) "test-results/alpha13-live-runs/$runId"
    # Always run smoke before the 30-case tiers; do not burn quota on a known blocker.
    $env:IFWEE_FULL_TRIALS='1'
    & node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-full.config.ts
    $exitCode=$LASTEXITCODE
    $result=Join-Path $root 'full-product-results.json'
    if(!(Test-Path $result)){throw 'No full-product report generated.'}
    $smoke=Get-Content $result -Raw -Encoding UTF8 | ConvertFrom-Json
    if(!$smoke.deploymentVerified){throw 'Deployment receipt mismatch; report cannot be accepted.'}
    $original=$null
    $extended=$null
    $selected=@($smoke.capacity | Where-Object {$_.selected -gt 0})
    # Original 11 previously blocked multiplayer cases, independent report. No rerun of 75 PASS.
    if($Tier -eq 0){
        $env:IFWEE_ALPHA12_RUN_ID=$runId+'-original'
        & node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-live.config.ts --grep 'TC(029|030|057|058|078|079|080|099|100)\b|A13-00[12]\b'
        $originalExit=$LASTEXITCODE
        $originalFile=Join-Path (Get-Location) "test-results/alpha13-live-runs/$env:IFWEE_ALPHA12_RUN_ID/alpha13-result/results.json"
        if(Test-Path $originalFile){
            $o=Get-Content $originalFile -Raw -Encoding UTF8 | ConvertFrom-Json
            $original=[ordered]@{source=$o.source;gate=$o.gate;deploymentError=$o.deploymentError;rows=@($o.rows|Where-Object {$_.id -match '^TC(029|030|057|058|078|079|080|099|100)$'});supplemental=@($o.supplemental|Where-Object {$_.id -match '^A13-00[12]$'})}
        }
        if($originalExit -ne 0){$exitCode=$originalExit}
    }
    $smokeOK=$selected.Count -gt 0 -and @($selected|Where-Object {$_.PASS -ne $_.selected}).Count -eq 0
    $originalOK=($Tier -ne 0) -or ($null -ne $original -and !$original.deploymentError -and $original.gate.status -eq 'PASS' -and @($original.rows+$original.supplemental|Where-Object {$_.status -ne 'PASS'}).Count -eq 0)
    if($Full -and $smokeOK -and $originalOK){
        $env:IFWEE_FULL_TRIALS='30';$env:IFWEE_FULL_CAPACITY_ONLY='1'
        $env:IFWEE_ALPHA12_RUN_ID=$runId+'-30'
        & node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-full.config.ts --max-failures=1
        $fullExit=$LASTEXITCODE
        $f=Join-Path (Get-Location) "test-results/alpha13-live-runs/$env:IFWEE_ALPHA12_RUN_ID/full-product-results.json"
        if(Test-Path $f){$extended=Get-Content $f -Raw -Encoding UTF8|ConvertFrom-Json}
        if($fullExit -ne 0){$exitCode=$fullExit}
    } elseif($Full){
        Write-Warning 'At least one smoke/original multiplayer case did not pass. 30-case load deliberately not started; inspect evidence first.'
        $exitCode=1
    }
    $bundle=[ordered]@{smoke=$smoke;originalMultiplayer=$original;extendedCapacity=$extended;formalAcceptance=$false}
    $download=Join-Path $HOME "Downloads/IFWEE-Alpha13-FullProduct-$runId.txt"
    $bundle|ConvertTo-Json -Depth 100|Set-Content $download -Encoding UTF8
    Write-Host "Full product report: $download"
    if(!$NoOpen){Invoke-Item (Join-Path $root 'full-html/index.html');explorer.exe /select,$download}
    exit $exitCode
} finally {
    Remove-Item Env:IFWEE_FULL_PRODUCT,Env:IFWEE_FULL_TRIALS,Env:IFWEE_FULL_TIER,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
    Pop-Location
}
