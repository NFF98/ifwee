# One-click UPL candidate pipeline. Independent verifier remains separate.
# No claim of adoption; fail closed when release safety / evidence is unavailable.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Repo,[Parameter(Mandatory=$true)][string]$VerifierSha)
$ErrorActionPreference='Stop'
$env:GH_PROMPT_DISABLED='1'
$env:GIT_TERMINAL_PROMPT='0'
$env:CI='true'
$base='82db11f2829b41a5695c77fdfc541b0e2ca0d687'
$spec='9398c54167d8ea5530cfabdc5f1e1b549c589834'
$project='qrvevcevnadlbytapakx'
$url='https://nff98.github.io/ifwee-alpha-preview/'
$reportRepo='NFF98/ifwee-test-reports'
$runId='upl-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID
$root=Join-Path $env:USERPROFILE ('ifwee-upl-runs\'+$runId)
$product=Join-Path $root 'product'
$verify=Join-Path $root 'verifier'
$out=Join-Path $root 'report'
$releasePrivate=Join-Path $root 'release-private'
[void](New-Item -ItemType Directory -Force -Path $root,$out,$releasePrivate)
$stage='preflight'; $failedStage=$null; $privateOK=$false; $source='-'; $candidate=$null; $bundle='-'; $testExit=$null; $reviewStatus='NOT RUN'; $releaseStatus='NOT RUN'; $verifierReady=$false; $exitCode=1
function G {
    & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' @args
    if($LASTEXITCODE -ne 0){throw 'Git operation failed.'}
}
function Assert-Last([string]$message){if($LASTEXITCODE -ne 0){throw $message}}
function Save-Json([string]$path,$obj){[IO.File]::WriteAllText($path,($obj|ConvertTo-Json -Depth 40),(New-Object Text.UTF8Encoding($false)))}
function Read-Json([string]$path){if(!(Test-Path -LiteralPath $path)){throw 'Required JSON evidence is missing.'}; Get-Content -LiteralPath $path -Raw -Encoding UTF8|ConvertFrom-Json}
function Assert-Live([string]$sha){
    $live=Invoke-RestMethod -Uri ($url+'deployment.json?upl='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 30
    if($live.source -ne $sha -or $live.project -ne $project -or $live.version -ne 'alpha-1.4' -or $live.base -ne '/ifwee-alpha-preview/' -or $live.formalAcceptance -ne $false){throw 'Live source or project receipt mismatch.'}
}
function Assert-PrivateRepo{
    $visibility=& gh repo view $reportRepo --json visibility --jq .visibility
    if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository not verified.'}
}
function Assert-ProductClean{
    if((G -C $product rev-parse HEAD).Trim() -ne $candidate -or (G -C $product status --porcelain --untracked-files=no)){throw 'Reviewed product source changed.'}
}
function Invoke-Codex([string]$dir,[string]$prompt,[string]$sandbox,[string]$result,[bool]$network=$false){
    Push-Location $dir
    try{
        $argsCodex=@('--ask-for-approval','never')
        if($network){$argsCodex+=@('-c','sandbox_workspace_write.network_access=true')}
        $argsCodex+=@('exec','--sandbox',$sandbox,'--output-last-message',$result)
        if($network){$argsCodex+=@('--add-dir',$releasePrivate)}
        $argsCodex+='-'
        $prompt|& codex @argsCodex
        Assert-Last 'Codex session did not complete.'
    }finally{Pop-Location}
}
function Get-AlphaEdge {
    $candidates=@()
    $c=Get-Command supabase -CommandType Application,ExternalScript -ErrorAction SilentlyContinue|Select-Object -First 1
    if($c){$candidates+=$c.Source}
    foreach($p in @((Join-Path $Repo 'node_modules/.bin/supabase.cmd'),(Join-Path $HOME 'scoop/shims/supabase.exe'),(Join-Path $HOME '.local/bin/supabase.exe'),(Join-Path $HOME 'ifwee-mci-ui/node_modules/.bin/supabase.cmd'))){if(Test-Path -LiteralPath $p -PathType Leaf){$candidates+=$p}}
    $cache=(& npm.cmd config get cache|Select-Object -Last 1)
    if($LASTEXITCODE -eq 0 -and $cache){
        $npxCache=Join-Path $cache '_npx'
        if(Test-Path -LiteralPath $npxCache){$candidates+=@(Get-ChildItem -LiteralPath $npxCache -Directory|ForEach-Object {$p=Join-Path $_.FullName 'node_modules/.bin/supabase.cmd';if(Test-Path -LiteralPath $p -PathType Leaf){$p}})}
    }
    foreach($cli in @($candidates|Select-Object -Unique)){
        $help=(& $cli functions list --help|Out-String)
        if($LASTEXITCODE -ne 0){continue}
        if($help -match '--project-ref'){$target=@('--project-ref',$project)}
        elseif($help -match '--remote'){$target=@("--remote=$project")}
        else{continue}
        $raw=(& $cli functions list @target -o json|Out-String)
        if($LASTEXITCODE -ne 0){continue}
        try{$all=$raw|ConvertFrom-Json}catch{continue}
        if($null -ne $all.functions){$all=$all.functions}
        $items=@($all|Where-Object {$_.slug -eq 'ifwee-runtime'})
        if($items.Count -eq 1 -and $items[0].status -eq 'ACTIVE' -and $items[0].verify_jwt -eq $true -and $items[0].ezbr_sha256 -match '^[0-9a-f]{64}$'){return $items[0]}
    }
    throw 'Existing authenticated Supabase CLI could not verify actual Alpha Edge metadata; no deployment authorized.'
}
function Assert-BackupEvidence($r){
    if($r.backupVerified -ne $true -or $r.restoreVerified -ne $true -or @($r.backupFiles).Count -lt 1 -or !$r.restoreEvidence){throw 'Actual backup and restore gate not verified.'}
    $prefix=[IO.Path]::GetFullPath($releasePrivate).TrimEnd('\')+'\'
    foreach($item in @($r.backupFiles)+@($r.restoreEvidence)){
        if(!$item.path -or $item.sha256 -notmatch '^[0-9a-fA-F]{64}$'){throw 'Invalid backup evidence manifest.'}
        $path=[IO.Path]::GetFullPath((Join-Path $releasePrivate ([string]$item.path)))
        if(!$path.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase) -or !(Test-Path -LiteralPath $path -PathType Leaf) -or (Get-Item -LiteralPath $path).Length -le 0){throw 'Missing or out-of-scope backup evidence.'}
        if((Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash -ne $item.sha256){throw 'Backup evidence checksum mismatch.'}
    }
}
try{
    foreach($cmd in @('git','gh','codex','node','npm.cmd','python')){if(!(Get-Command $cmd -ErrorAction SilentlyContinue)){throw ('Missing command: '+$cmd)}}
    Assert-PrivateRepo; $privateOK=$true
    $Repo=(Resolve-Path -LiteralPath $Repo).Path
    $origin=(G -C $Repo remote get-url origin).Trim()
    if($origin -notin @('https://github.com/NFF98/ifwee.git','https://github.com/NFF98/ifwee','git@github.com:NFF98/ifwee.git')){throw 'Unexpected repository.'}
    if($VerifierSha -notmatch '^[0-9a-f]{40}$'){throw 'Verifier SHA invalid.'}
    G -C $Repo fetch origin 'refs/heads/implementation/alpha14-verified-release-candidate' 'refs/heads/docs/native-first-upl-conditional-adoption' 'refs/heads/test/native-first-upl-pipeline'
    foreach($sha in @($base,$spec,$VerifierSha)){G -C $Repo cat-file -e ($sha+'^{commit}')}
    $deps=Join-Path $Repo 'node_modules'
    if(!(Test-Path (Join-Path $deps '@playwright/test/cli.js')) -or !(Test-Path (Join-Path $deps 'vite/bin/vite.js'))){throw 'Existing dependencies unavailable. No package installation performed.'}
    if((G -C $Repo rev-parse 'HEAD:package-lock.json').Trim() -ne '8e13767f3d278837f4c3d2b09c6c3dc06001714c' -or (G -C $Repo status --porcelain -- package-lock.json)){throw 'Existing dependency lock mismatch.'}
    $qa=Join-Path $env:LOCALAPPDATA 'IFWEE\Alpha13-full-product-private\accounts.env'
    if(!(Test-Path -LiteralPath $qa)){throw 'Existing private QA pool missing.'}
    $stage='prepare-independent-verifier'
    G -C $Repo worktree add --detach $verify $VerifierSha
    [void](New-Item -ItemType Junction -Path (Join-Path $verify 'node_modules') -Target $deps)
    $verifierReady=$true
    Push-Location $verify
    try{
        $env:IFWEE_ALPHA13_LIVE='1';$env:IFWEE_RELEASE_VERSION='alpha-1.4';$env:IFWEE_ALPHA13_ACCOUNTS_FILE=$qa
        & node --no-warnings --experimental-strip-types --input-type=module -e "import {loadAccounts} from './tests/alpha12-live/accounts.ts';const a=loadAccounts();if(!a.rotated||a.accounts.length<33||a.accounts.some(x=>!/^ifwee-qa-[^@]+@example\.com$/i.test(x.email)))throw Error('Existing isolated QA pool unavailable');console.log('QA pool verified without printing credentials');"
        Assert-Last 'QA pool preflight failed.'
        Remove-Item Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_RELEASE_VERSION,Env:IFWEE_ALPHA13_ACCOUNTS_FILE -ErrorAction SilentlyContinue
        & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File 'scripts\alpha14-personal-acceptance.ps1' -ReleaseSha $base -ListOnly -NoOpen
        Assert-Last 'Fixed 352 inventory preflight failed.'
    }finally{Pop-Location}
    Assert-Live $base
    $contract=G -C $Repo show ($spec+':docs/ssot/NATIVE_FIRST_UPL.md')|Out-String
    $stage='codex-implementation'
    G -C $Repo worktree add --detach $product $base
    $prompt=@"
Founder authorizes one-pass UPL implementation for an Alpha candidate. Work only in this isolated product checkout. Implement actual product code, not a plan. Preserve accuracy, consent, RLS, mathematical witness/versions, V6 and existing infrastructure. Do not run tests/build/install/deploy, touch remote DB, push/merge, alter tests, package scripts/dependencies, .github, or leave this checkout. Do not open credentials. Do not commit. No interactive questions. Block unsafe items and continue safe work. Create docs/evidence/alpha-v1.4/UPL_IMPLEMENTATION_HANDOFF.md; list exact changed files, actual SQL migration(s) and rollback, invariants, unresolved issues. A partial implementation is not a PASS. Contract:
$contract
"@
    Invoke-Codex $product $prompt 'workspace-write' (Join-Path $root 'implementation-last.txt')
    $stage='freeze-code'
    if((G -C $product rev-parse HEAD).Trim() -ne $base){throw 'Implementation changed the pinned base unexpectedly.'}
    $changed=@(G -C $product diff --name-only HEAD)+@(G -C $product ls-files --others --exclude-standard)
    $changed=@($changed|Where-Object {$_}|Sort-Object -Unique)
    if($changed.Count -lt 2 -or !($changed|Where-Object {$_ -match '^(apps/web/(src|public)/|packages/|supabase/)'})){throw 'No actual product change.'}
    foreach($p in $changed){if($p -notmatch '^(apps/web/(src|public)/|packages/|schemas/|supabase/(functions/|sql/|migrations/)|docs/evidence/alpha-v1\.4/UPL_IMPLEMENTATION_HANDOFF\.md$)' -or $p -match '(^|/)\.env($|\.)|credential|\.pem$|\.key$|\.pfx$'){throw 'Out-of-scope or sensitive file change.'}}
    if(!(Test-Path (Join-Path $product 'docs/evidence/alpha-v1.4/UPL_IMPLEMENTATION_HANDOFF.md'))){throw 'Implementation handoff missing.'}
    foreach($p in $changed){G -C $product add -- $p}
    G -C $product -c 'user.name=IFWEE UPL' -c 'user.email=ifwee-upl@users.noreply.github.com' commit -m 'UPL candidate: native-first performance repair'
    $candidate=(G -C $product rev-parse HEAD).Trim()
    Assert-ProductClean
    $stage='separate-static-review'
    $reviewPrompt=@"
Read-only review of candidate $candidate against pinned baseline $base and the contract below. Inspect actual git diff, source and migrations, not just author handoff. Check consistent snapshots/read-write correctness, cross-user confidentiality and revocation, JWT, idempotency, exact math/witness, bounded queues, backward compatibility, explicit additive migration and rollback, no secret in tracked files. No live access, no write, no tests or approval of formal adoption. If a required implementation item is missing, safety is uncertain or rollback is not safe, decision BLOCKED. Return ONLY JSON, no markdown: {"source":"$candidate","decision":"PASS or BLOCKED","findings":["concrete static findings"]}. PASS is static review only, not accuracy certification.
$contract
"@
    $reviewFile=Join-Path $root 'static-review.json'
    Invoke-Codex $product $reviewPrompt 'read-only' $reviewFile
    $review=Read-Json $reviewFile
    if($review.source -ne $candidate -or $review.decision -ne 'PASS'){ $reviewStatus='BLOCKED';throw 'Static release review did not pass.' }
    $reviewStatus='PASS'
    Assert-ProductClean
    $stage='independent-typecheck-build'
    [void](New-Item -ItemType Junction -Path (Join-Path $product 'node_modules') -Target $deps)
    Assert-Live $base
    $page=Invoke-WebRequest -UseBasicParsing -Uri ($url+'?upl='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 30
    $asset=[regex]::Match($page.Content,'<script[^>]+src="(/ifwee-alpha-preview/assets/[^"]+\.js)"')
    if(!$asset.Success){throw 'Current Alpha bundle not found.'}
    $js=(Invoke-WebRequest -UseBasicParsing -Uri ('https://nff98.github.io'+$asset.Groups[1].Value) -TimeoutSec 30).Content
    if(!$js.Contains("https://$project.supabase.co")){throw 'Current bundle project mismatch.'}
    $keys=@([regex]::Matches($js,'sb_publishable_[A-Za-z0-9_-]+')|ForEach-Object {$_.Value}|Sort-Object -Unique)
    if($keys.Count -ne 1){throw 'Current public key not uniquely identified.'}
    $env:ALPHA_SUPABASE_URL="https://$project.supabase.co";$env:ALPHA_SUPABASE_PROJECT_REF=$project;$env:ALPHA_SUPABASE_PUBLISHABLE_KEY=$keys[0];$env:ALPHA_PUBLIC_BASE='/ifwee-alpha-preview/'
    $js=$null;$keys=$null
    Push-Location $product
    try{
        & npm.cmd run typecheck;Assert-Last 'Typecheck failed.'
        & node scripts/build-alpha-release.mjs;Assert-Last 'Alpha build failed.'
        $build=Read-Json (Join-Path $product 'apps/web/dist-alpha/deployment.json')
        if($build.source -ne $candidate -or $build.project -ne $project -or $build.formalAcceptance -ne $false){throw 'Built candidate receipt mismatch.'}
    }finally{Pop-Location}
    Assert-ProductClean
    $stage='backup-and-restore'
    $releaseStatus='BLOCKED'
    $edgeBefore=Get-AlphaEdge
    Assert-Live $base
    $backupFile=Join-Path $root 'backup-review.json'
    $backupPrompt=@"
Read-only remote preparation for candidate $candidate. Target ONLY Alpha $project and Pages $url, previous SHA $base. The Founder authorizes actual private backup and isolated local restoration, but NO LIVE WRITES, no deployment, no git push, no changes to code, no privilege escalation, no installations. Existing authenticated tools only. Back up actual current Alpha DB schema/data/roles and relevant storage, exact Edge and Pages in $releasePrivate. Verify restoration in an isolated local environment and additive candidate migration compatibility and rollback; synthetic-only restore not sufficient. Never read or print private data, secrets or QA account file; use backups as opaque artifacts. Preserve logs without secrets. If existing tools, credentials or isolated restore unavailable, stop BLOCKED. Prior one-time waiver does not apply. Return ONLY JSON: {"source":"$candidate","project":"$project","backupVerified":false,"restoreVerified":false,"backupFiles":[{"path":"relative to release-private","sha256":"64hex"}],"restoreEvidence":{"path":"relative transcript","sha256":"64hex"},"reasonCode":"fixed stage code"}. Set true only if actual backup/restore completed, not a plan. Do not change live state under any circumstance.
"@
    Invoke-Codex $product $backupPrompt 'workspace-write' $backupFile $true
    $backupReview=Read-Json $backupFile
    if($backupReview.source -ne $candidate -or $backupReview.project -ne $project){throw 'Backup evidence source/project mismatch.'}
    Assert-BackupEvidence $backupReview
    Assert-ProductClean
    Assert-Live $base
    $edgeCheck=Get-AlphaEdge
    if($edgeCheck.version -ne $edgeBefore.version -or $edgeCheck.ezbr_sha256 -ne $edgeBefore.ezbr_sha256){throw 'Alpha Edge changed during backup; no deployment authorized.'}
    $stage='alpha-release-safety'
    # Only a separate constrained release session; no old pinned release script or waiver.
    # The user authorizes Alpha trial deployment, not formal adoption.
    $releasePrompt=@"
Founder now authorizes a conditional Alpha-only trial release of reviewed candidate $candidate, previous exact release $base, project $project, Pages $url. The code-only contract's prohibition on deployment applies to the earlier implementation session; this session is release-only. No main/V6/B.1, no destructive data change, no new paid service, no auth-limit changes, no credential printing, no test or score editing, no full tests. No approval questions; if required evidence/credential/tool/safety gate unavailable STOP and return BLOCKED. Do not alter committed product code. Do not inspect private QA accounts or backup contents. Use existing local authenticated CLI/tools only; no package installation or privilege escalation. Existing old release scripts are references ONLY: they pin a different SHA/Edge version and must not be run unmodified. A separate backup-only session has completed a prerequisite gate. Read its exact JSON manifest at $backupFile and check backup/restore evidence hashes and transcript, source and current live receipt, actual Alpha Edge JWT, schema and relevant unchanged preconditions. Never open private backup contents. The backup evidence must cover actual current Pages, Edge, DB roles/schema/data and relevant storage; verify real isolated restore and candidate additive migration/rollback compatibility before writes. If not sufficient, stop BLOCKED with zero live writes; never substitute synthetic evidence or carry over any prior waiver. Before writes recheck target and previous head, keep rollback evidence, preserve all data, grants/RLS/JWT/permissions. Apply only exact reviewed candidate migration(s), never blindly db push unrelated pending migrations. Build already verified; publish only candidate dist, non-force Pages push; deploy candidate Edge with JWT enabled if changed; independently verify actual deployment/asset HTTP 200, anonymous 401/403, Edge metadata and matching live source. Push only reviewed candidate source to isolated branch implementation/$runId (required for independent traceability); no secrets, private backup or reports in public repositories. If partial publication or safety failure occurs, stop and use verified rollback compatible with preserved data; record exact local stage. Do not rerun tests or change verifier. Return ONLY JSON no markdown:
{"source":"$candidate","project":"$project","releaseSafety":"PASS or BLOCKED","deployed":false,"formalAcceptance":false,"edgeJWT":false,"anonymousDenied":false,"edgeVersion":0,"edgeHash":"","pagesCommit":"","backupVerified":false,"restoreVerified":false,"backupFiles":[{"path":"relative path inside release-private","sha256":"64hex"}],"restoreEvidence":{"path":"relative restore transcript inside release-private","sha256":"64hex"},"reasonCode":"safe fixed stage code"}
Set true only from actual observed evidence. Never claim success based on plan. If missing actual backup/restore, releaseSafety BLOCKED and no live mutations. No credentials or raw data in JSON. Contract:
$contract
"@
    $releaseFile=Join-Path $root 'release.json'
    Invoke-Codex $product $releasePrompt 'workspace-write' $releaseFile $true
    $r=Read-Json $releaseFile
    if($r.source -ne $candidate -or $r.project -ne $project -or $r.releaseSafety -ne 'PASS' -or $r.deployed -ne $true -or $r.formalAcceptance -ne $false -or $r.edgeJWT -ne $true -or $r.anonymousDenied -ne $true -or $r.pagesCommit -notmatch '^[0-9a-f]{40}$' -or $r.edgeVersion -lt 1 -or $r.edgeHash -notmatch '^[0-9a-f]{64}$'){throw 'Alpha release safety evidence did not pass.'}
    Assert-BackupEvidence $r
    Assert-ProductClean
    $stage='verify-live-candidate'
    Assert-Live $candidate
    $edgeAfter=Get-AlphaEdge
    if($edgeAfter.version -ne $r.edgeVersion -or $edgeAfter.ezbr_sha256 -ne $r.edgeHash){throw 'Actual Edge metadata differs from release receipt.'}
    $remote=@(G ls-remote 'https://github.com/NFF98/ifwee-alpha-preview.git' 'refs/heads/gh-pages')
    if($remote.Count -ne 1 -or ($remote[0] -split '\s+')[0] -ne $r.pagesCommit){throw 'Published Pages head does not match release evidence.'}
    & node --input-type=module -e "const r=await fetch('https://qrvevcevnadlbytapakx.supabase.co/functions/v1/ifwee-runtime',{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.ALPHA_SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'cooperation_list'})});if(![401,403].includes(r.status))throw Error('Anonymous access not denied');"
    Assert-Last 'Anonymous runtime gate failed.'
    $candidateRemote=@(G -C $product ls-remote origin ('refs/heads/implementation/'+$runId))
    if($candidateRemote.Count -ne 1 -or ($candidateRemote[0] -split '\s+')[0] -ne $candidate){throw 'Reviewed source is not pinned on the isolated remote branch.'}
    $source=$candidate;$releaseStatus='PASS'
    $stage='independent-playwright-352'
    if((G -C $verify rev-parse HEAD).Trim() -ne $VerifierSha -or (G -C $verify status --porcelain --untracked-files=no)){throw 'Independent verifier changed.'}
    $pointer=Join-Path $out 'bundle-pointer.txt'
    $env:IFWEE_FINAL352_RESULT_POINTER=$pointer
    Push-Location $verify
    try{
        & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File 'scripts\alpha14-personal-acceptance.ps1' -ReleaseSha $source -NoOpen
        $testExit=$LASTEXITCODE
        if(Test-Path -LiteralPath $pointer){$p=(Get-Content -LiteralPath $pointer -Raw -Encoding UTF8).Trim();if(Test-Path -LiteralPath $p){$bundle=$p}}
        if($bundle -eq '-'){throw 'Independent test bundle missing.'}
    }finally{Pop-Location}
    $stage='report'
    $exitCode=$testExit
}catch{
    $failedStage=$stage
    Write-Warning ('Stopped at '+$stage+'. Inspect local output. No automatic rerun.')
    # Local exception only; never publish arbitrary exception/log data.
    [IO.File]::WriteAllText((Join-Path $root 'local-blocker.txt'),[string]$_.Exception.Message)
}finally{
    Remove-Item Env:IFWEE_FINAL352_RESULT_POINTER,Env:IFWEE_ALPHA13_ACCOUNTS_FILE,Env:IFWEE_ALPHA13_LIVE,Env:IFWEE_RELEASE_VERSION,Env:ALPHA_SUPABASE_URL,Env:ALPHA_SUPABASE_PROJECT_REF,Env:ALPHA_SUPABASE_PUBLISHABLE_KEY,Env:ALPHA_PUBLIC_BASE -ErrorAction SilentlyContinue
    $receiptPath=Join-Path $out 'private-receipt.json'
    $summaryOK=$false
    if($verifierReady){
        Push-Location $verify
        try{
            & node scripts/alpha14-final352-summary.mjs $source $bundle $out ('UPL pipeline stopped at '+$failedStage)
            $summaryOK=$LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $receiptPath)
        }catch{Write-Warning 'Summary generator failed; preserve raw bundle.'}finally{Pop-Location}
    }
    if($summaryOK){
        $receipt=Read-Json $receiptPath
        $receipt|Add-Member -NotePropertyName pipeline -NotePropertyValue ([ordered]@{runId=$runId;candidate=$candidate;verifierSha=$VerifierSha;staticReview=$reviewStatus;releaseSafety=$releaseStatus;failedStage=$failedStage;testExit=$testExit;formalAcceptance=$false;uplAccuracy='INDEPENDENT Q AND HUMAN EVIDENCE STILL REQUIRED'}) -Force
        Save-Json $receiptPath $receipt
        if($receipt.thresholds.original100 -ne $true -or $receipt.thresholds.all352 -ne $true -or $receipt.thresholds.eachTier -ne $true -or $receipt.thresholds.knownP0AndSafety -ne $true -or $receipt.thresholds.allCasesExecuted -ne $true){$exitCode=1}
    }else{
        Save-Json $receiptPath ([ordered]@{kind='upl-pipeline-blocked';runId=$runId;source=$source;candidate=$candidate;verifierSha=$VerifierSha;staticReview=$reviewStatus;releaseSafety=$releaseStatus;failedStage=$failedStage;testExit=$testExit;formalAcceptance=$false;summary='UNAVAILABLE_RAW_EVIDENCE_RETAINED'})
        $exitCode=1
    }
    try{
        if($privateOK){Assert-PrivateRepo;& gh issue comment 1 --repo $reportRepo --body-file $receiptPath;Assert-Last 'Private report upload failed.';Write-Host 'Private report uploaded to GitHub issue #1.'}
    }catch{Write-Warning 'Private upload unavailable; local receipt retained.';$exitCode=1}
    Write-Host ('LOCAL RESULTS: '+$root)
    if(Test-Path -LiteralPath (Join-Path $out 'index.html')){Invoke-Item -LiteralPath (Join-Path $out 'index.html')}
}
exit $exitCode
