[CmdletBinding()]
param([switch]$Full,[switch]$Recovery,[switch]$Remaining,[ValidateSet(0,2,3,5,8,12,20,30,50,100)][int]$Tier=0,[switch]$ListOnly,[switch]$NoOpen)
$ErrorActionPreference='Stop'
if(($Recovery -or $Remaining) -and ($Full -or $Tier -ne 0 -or ($Recovery -and $Remaining))){throw 'Select one targeted recovery mode, without -Full or -Tier.'}
$awake=$false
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
    # Windows PowerShell 5.1: modify the DACL only. Do not write owner, group or SACL
    # (SACL requires SeSecurityPrivilege). Restrict only the dedicated test directory.
    $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
    $directory=Get-Item -LiteralPath $pool -Force
    if(!$directory.PSIsContainer -or ($directory.Attributes -band [IO.FileAttributes]::ReparsePoint)){
        throw 'Private test pool must be a real directory, not a junction or link.'
    }
    $section=[System.Security.AccessControl.AccessControlSections]::Access
    $acl=$directory.GetAccessControl($section)
    $acl.SetAccessRuleProtection($true,$false)
    foreach($existing in @($acl.GetAccessRules($true,$false,[System.Security.Principal.SecurityIdentifier]))){
        $acl.RemoveAccessRuleSpecific($existing)
    }
    $rule=[System.Security.AccessControl.FileSystemAccessRule]::new($sid,[System.Security.AccessControl.FileSystemRights]::FullControl,([System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit),[System.Security.AccessControl.PropagationFlags]::None,[System.Security.AccessControl.AccessControlType]::Allow)
    $acl.AddAccessRule($rule)
    $directory.SetAccessControl($acl)
    $verified=$directory.GetAccessControl($section)
    $rules=@($verified.GetAccessRules($true,$true,[System.Security.Principal.SecurityIdentifier]))
    if(!$verified.AreAccessRulesProtected -or $rules.Count -ne 1 -or $rules[0].IdentityReference.Value -ne $sid.Value -or $rules[0].AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow -or (($rules[0].FileSystemRights -band [System.Security.AccessControl.FileSystemRights]::FullControl) -ne [System.Security.AccessControl.FileSystemRights]::FullControl)){
        throw 'Private test pool DACL verification failed; no accounts created.'
    }
    Write-Host 'Private test pool: current-user DACL verified.'
    $file=Join-Path $pool 'accounts.env'
    if(!(Test-Path -LiteralPath $file)){
        # Reuse an installed CLI or an existing npm cache only. Never install global tools.
        $secret=$null;$raw=$null;$entry=$null;$keys=$null
        $cli=Get-Command supabase -ErrorAction SilentlyContinue | Select-Object -First 1
        $prefix=@()
        if($cli){$exe=$cli.Source}
        else {
            $npx=Get-Command npx.cmd -ErrorAction SilentlyContinue
            if($npx){$exe=$npx.Source;$prefix=@('--no-install','supabase')}
            else{$exe=$null}
        }
        if($exe){
            try {
                $help=& $exe @prefix projects api-keys --help 2>$null | Out-String
                if($LASTEXITCODE -eq 0){
                    $argsKey=@('projects','api-keys')
                    if($help -match '--project-ref'){$argsKey+=@('--project-ref','qrvevcevnadlbytapakx')}
                    else{throw 'No explicit Alpha target flag'}
                    if($help -match '--reveal'){$argsKey+='--reveal'}
                    $argsKey+=@('-o','json')
                    $raw=& $exe @prefix @argsKey 2>$null | Out-String
                    if($LASTEXITCODE -eq 0){
                        $keys=$raw | ConvertFrom-Json -ErrorAction Stop
                        $entry=@($keys|Where-Object {$_.name -eq 'service_role'}) | Select-Object -First 1
                        if($entry){$secret=$entry.api_key;if(!$secret){$secret=$entry.apiKey}}
                    }
                }
            } catch {
                # Never print raw API responses or credentials, even on parse errors.
                $secret=$null
            } finally {$raw=$null;$entry=$null;$keys=$null}
        }
        if(!$secret -or $secret -notmatch '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'){
            Write-Host 'Existing CLI authorization unavailable. No installation required.'
            Write-Host 'Open ONLY the Alpha preview project API Keys page, copy the legacy service_role key.'
            Write-Host 'https://supabase.com/dashboard/project/qrvevcevnadlbytapakx/settings/api-keys'
            Write-Host 'Paste into the masked local prompt below, never into chat or a command.'
            $secure=Read-Host 'Alpha service_role key (masked)' -AsSecureString
            $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
            try{$secret=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()}
            finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr);$secure.Dispose()}
            if($secret -notmatch '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'){throw 'Expected a legacy service_role JWT; no account mutation performed.'}
        }
        # Validate legacy JWT role and project before passing it to the Alpha-only Admin client.
        try {
            $payload=$secret.Split('.')[1].Replace('-','+').Replace('_','/')
            $payload=$payload.PadRight($payload.Length+((4-$payload.Length%4)%4),'=')
            $claims=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))|ConvertFrom-Json -ErrorAction Stop
            if($claims.role -ne 'service_role' -or $claims.ref -ne 'qrvevcevnadlbytapakx'){throw 'Wrong project or role'}
        } catch {$secret=$null;throw 'Key is not the Alpha preview service_role. No account mutation performed.'}
        try {
            $env:IFWEE_TEST_ADMIN_KEY=$secret
            & node scripts/alpha13-provision-test-pool.mjs $pool
            if($LASTEXITCODE -ne 0){throw 'Account preparation stopped; private checkpoint retained.'}
        } finally {
            Remove-Item Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
            $secret=$null;$raw=$null;$entry=$null;$keys=$null
        }
    }
    # Keep the host awake only while this process runs, without changing system power policy.
    if(-not ('IFWEE.TestWake' -as [type])){
        Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
namespace IFWEE {
    public static class TestWake {
        [DllImport("kernel32.dll")]
        public static extern uint SetThreadExecutionState(uint flags);
    }
}
'@
    }
    $awake=([IFWEE.TestWake]::SetThreadExecutionState([uint32]2147483649) -ne 0)
    if(!$awake){Write-Warning 'Sleep inhibition unavailable; keep the PC powered and awake during the run.'}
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
    $smokeArgs=@('test','--config=playwright.alpha13-full.config.ts')
    if($Recovery){
        # Recorded 2026-12-13 run: preserve the nine prior PASS and avoid 19 known missing-feature cases.
        $smokeArgs+=@('--grep','Q06-(030|050|100)-01\b|FP-A(01|03|14)\b|FP-M(01|02|03|04|05|08|18)\b')
    }
    if($Remaining){$smokeArgs+=@('--grep','Q06-(050|100)-01\b')}
    & node node_modules/@playwright/test/cli.js @smokeArgs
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
        $originalPattern=if($Remaining){'TC(080|099|100)\b'}else{'TC(029|030|057|058|078|079|080|099|100)\b|A13-00[12]\b'}
        & node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-live.config.ts --grep $originalPattern
        $originalExit=$LASTEXITCODE
        $originalFile=Join-Path (Get-Location) "test-results/alpha13-live-runs/$env:IFWEE_ALPHA12_RUN_ID/alpha13-result/results.json"
        if(Test-Path $originalFile){
            $o=Get-Content $originalFile -Raw -Encoding UTF8 | ConvertFrom-Json
            $original=[ordered]@{source=$o.source;gate=$o.gate;deploymentError=$o.deploymentError;rows=@($o.rows|Where-Object {($_.id+' ') -match $originalPattern});supplemental=@($o.supplemental|Where-Object {($_.id+' ') -match $originalPattern})}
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
    $bundle=[ordered]@{recovery=[bool]$Recovery;remaining=[bool]$Remaining;priorReport=if($Remaining){'full-20261213-114504-651-b8cb3696'}elseif($Recovery){'full-20261213-090619-784-b9cd2cf1'}else{$null};smoke=$smoke;originalMultiplayer=$original;extendedCapacity=$extended;formalAcceptance=$false}
    $download=Join-Path $HOME "Downloads/IFWEE-Alpha13-FullProduct-$runId.txt"
    $bundle|ConvertTo-Json -Depth 100|Set-Content $download -Encoding UTF8
    Write-Host "Full product report: $download"
    if(!$NoOpen){Invoke-Item (Join-Path $root 'full-html/index.html');explorer.exe /select,$download}
    exit $exitCode
} finally {
    if($awake){[void][IFWEE.TestWake]::SetThreadExecutionState([uint32]2147483648)}
    Remove-Item Env:IFWEE_FULL_PRODUCT,Env:IFWEE_FULL_TRIALS,Env:IFWEE_FULL_TIER,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_RELEASE_SHA,Env:IFWEE_TEST_ADMIN_KEY -ErrorAction SilentlyContinue
    Pop-Location
}
