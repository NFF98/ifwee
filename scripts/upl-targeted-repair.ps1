# Independent, local-only preflight of the preserved UPL candidate.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Repo)
$ErrorActionPreference='Stop'
$env:GH_PROMPT_DISABLED='1';$env:GIT_TERMINAL_PROMPT='0';$env:CI='true'
$sha='84e16d63f191222921f82359ef76233433fc2bd6'
$parent=$sha;$repairCommit=$null
$reportRepo='NFF98/ifwee-test-reports'
$runId='upl-targeted-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID
$root=Join-Path $HOME ('ifwee-upl-runs\'+$runId)
$work=Join-Path $root 'product'
[void](New-Item -ItemType Directory -Path $root -Force)
$results=@();$privateOK=$false;$stage='preflight';$blocker=$null;$exitCode=1
function GitChecked {
 & git @args
 if($LASTEXITCODE -ne 0){throw 'GIT_FAILED'}
}
function Run-Check([string]$name,[string]$command){
 $stdout=Join-Path $root ($name+'.stdout.txt')
 $stderr=Join-Path $root ($name+'.stderr.txt')
 Write-Host ('Checking '+$name)
 $proc=Start-Process -FilePath $env:ComSpec -ArgumentList @('/d','/c',$command) -WorkingDirectory $work -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru -Wait -NoNewWindow
 $lines=@(Get-Content -LiteralPath $stdout)+@(Get-Content -LiteralPath $stderr)
 $diagnostics=@($lines|ForEach-Object {
   if($_ -match '^(?<file>(?:apps|packages|supabase|tests|schemas)[/\\][\w./\\-]+)\((?<line>\d+),(?<col>\d+)\): error (?<code>TS\d+):'){
     [ordered]@{file=$Matches.file;line=[int]$Matches.line;column=[int]$Matches.col;code=$Matches.code}
   }
 }|Select-Object -First 50)
 $tap=[ordered]@{}
 foreach($line in $lines){if($line -match '^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$'){$tap[$Matches[1]]=[int]$Matches[2]}}
 $contracts=@($lines|Where-Object {$_ -match '^Ran \d+ tests? in [\d.]+s$'}|Select-Object -Last 1)
 [ordered]@{name=$name;status=$(if($proc.ExitCode -eq 0){'PASS'}else{'FAIL'});exitCode=$proc.ExitCode;typeDiagnostics=$diagnostics;tap=$tap;contractSummary=$contracts}
}
try{
 $visibility=& gh repo view $reportRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'PRIVATE_REPO_NOT_VERIFIED'}
 $privateOK=$true
 $Repo=(Resolve-Path -LiteralPath $Repo).Path
 $origin=(GitChecked -C $Repo remote get-url origin).Trim()
 if($origin -notin @('https://github.com/NFF98/ifwee.git','https://github.com/NFF98/ifwee','git@github.com:NFF98/ifwee.git')){throw 'REPO_MISMATCH'}
 GitChecked -C $Repo fetch 'https://github.com/NFF98/ifwee-test-reports.git' 'refs/heads/review/upl-targeted-repair'
 GitChecked -C $Repo cat-file -e ($sha+'^{commit}')
 $deps=Join-Path $Repo 'node_modules'
 if(!(Test-Path (Join-Path $deps '.bin/tsc.cmd')) -or !(Test-Path (Join-Path $deps 'vite/bin/vite.js'))){throw 'DEPENDENCIES_MISSING'}
 if((GitChecked -C $Repo rev-parse 'HEAD:package-lock.json').Trim() -ne (GitChecked -C $Repo rev-parse ($sha+':package-lock.json')).Trim() -or (GitChecked -C $Repo status --porcelain -- package-lock.json)){throw 'DEPENDENCY_LOCK_MISMATCH'}
 $stage='isolated-worktree'
 GitChecked -C $Repo worktree add --detach $work $sha
 $stage='targeted-product-repair'
 $prompt=@'
Implement one narrowly scoped UPL production repair on the current candidate, preserving all existing functionality and the explicit idempotent chat retry fix. No architecture rewrite, no repeated review, no external research, no tests/build/install/deploy/push/commit, no credential access, no user questions.
Problem 1 (release blocker): the existing cutover migration explicitly retires the old browser and Edge RPC contracts, and its supplied rollback only switches preview key namespace in the repaired artifacts. Implement an additive, documented reversible release transition, with versioned RPC compatibility or a guarded compatibility release, preserving all chat history, accepted operation receipts, witness/consent semantics, current membership/session checks and RLS. Prevent old/new preview generations from publishing concurrently. Do not reopen raw Broadcast/private data, relax authorization, drop data, or claim that reverting stock artifacts is safe without a demonstrable compatible path. If a true safe restoration cannot be implemented within this scope, record the exact remaining release blocker in the existing handoff rather than inventing evidence.
Problem 2 (measured bottleneck): review ONLY the normal cooperation read and authentication path. Preserve bounded queues, live authority and accuracy. Remove provably redundant RPC/reads where an existing coherent actor-authorized snapshot or committed cursor suffices. Do not remove authority checks, use stale caches, increase capacity/timeouts, add recurring polls, add new infrastructure, change solver or witness mathematics, or suppress errors. No speculative general refactors. Record exact request-count changes for each modified path; do not claim measured speedup.
Work only on necessary product source under apps/web/src, packages/social-function-runtime, supabase/functions, supabase/sql, supabase/migrations, and docs/evidence/alpha-v1.4/UPL_IMPLEMENTATION_HANDOFF.md. Keep existing tests, dependency locks and thresholds untouched. Finish once with actual changes, or explicitly report a blocker. Do not start a second pass.
'@
 Push-Location $work
 try{
  $prompt|& codex --ask-for-approval never exec --sandbox workspace-write --output-last-message (Join-Path $root 'repair-local.txt') -
  if($LASTEXITCODE -ne 0){throw 'CODEX_REPAIR_INTERRUPTED'}
 }finally{Pop-Location}
 if((GitChecked -C $work rev-parse HEAD).Trim() -ne $parent){throw 'UNEXPECTED_COMMIT'}
 $changed=@(GitChecked -C $work diff --name-only HEAD)+@(GitChecked -C $work ls-files --others --exclude-standard)
 $changed=@($changed|Where-Object {$_}|Sort-Object -Unique)
 if(!$changed -or !($changed|Where-Object {$_ -match '^(apps/web/src/|packages/social-function-runtime/|supabase/)'})){throw 'NO_PRODUCT_REPAIR'}
 foreach($p in $changed){
  if($p -notmatch '^(apps/web/src/|packages/social-function-runtime/|supabase/(functions/|sql/|migrations/)|docs/evidence/alpha-v1\.4/UPL_IMPLEMENTATION_HANDOFF\.md$)' -or $p -match '(^|/)\.env($|\.)|credential|\.pem$|\.key$|\.pfx$'){throw 'OUT_OF_SCOPE_CHANGE'}
  GitChecked -C $work add -- $p
 }
 $patch=GitChecked -C $work diff --cached --no-ext-diff
 if(($patch|Where-Object {$_ -match '^\+[^+].*(sb_secret_[A-Za-z0-9_-]{20,}|github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|postgres(?:ql)?://[^ ]+:[^ ]+@)'})){throw 'POTENTIAL_SECRET_IN_DIFF'}
 GitChecked -C $work -c 'user.name=IFWEE UPL' -c 'user.email=ifwee-upl@users.noreply.github.com' commit -m 'UPL targeted release compatibility and read-path repair'
 $sha=(GitChecked -C $work rev-parse HEAD).Trim();$repairCommit=$sha
 $visibility=& gh repo view $reportRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'PRIVATE_REPO_NOT_VERIFIED'}
 GitChecked -C $work push 'https://github.com/NFF98/ifwee-test-reports.git' ($sha+':refs/heads/review/'+$runId)
 [void](New-Item -ItemType Junction -Path (Join-Path $work 'node_modules') -Target $deps)
 $stage='local-checks'
 # Deterministic checks run once after code repair; no review model, no deployment.
 $results+=,(Run-Check 'typecheck' 'npm.cmd run typecheck')
 $results+=,(Run-Check 'unit' 'npm.cmd test')
 $results+=,(Run-Check 'contracts' 'npm.cmd run test:contracts')
 $results+=,(Run-Check 'build' 'npm.cmd run build')
 $stage='source-integrity'
 if((GitChecked -C $work rev-parse HEAD).Trim() -ne $sha -or (GitChecked -C $work status --porcelain --untracked-files=no)){throw 'SOURCE_CHANGED'}
 if(@($results|Where-Object {$_.status -ne 'PASS'}).Count -eq 0){$exitCode=0}
 $stage='finished'
}catch{
 $blocker=$stage
 Write-Warning ('Preflight blocked at '+$stage+'. Raw logs remain local.')
}finally{
 $receipt=[ordered]@{kind='upl-targeted-repair';runId=$runId;source=$sha;parent=$parent;repairCommit=$repairCommit;privateBranch=('review/'+$runId);stage=$stage;blockedAt=$blocker;checks=$results;original100=[ordered]@{PASS=0;FAIL=0;BLOCKED=0;'NOT RUN'=100};full352=[ordered]@{PASS=0;FAIL=0;BLOCKED=0;'NOT RUN'=352};liveDeployment='NOT RUN';formalAcceptance=$false}
 $file=Join-Path $root 'receipt.json'
 [IO.File]::WriteAllText($file,($receipt|ConvertTo-Json -Depth 12),(New-Object Text.UTF8Encoding($false)))
 if($privateOK){
  try{
   $v=& gh repo view $reportRepo --json visibility --jq .visibility
   if($LASTEXITCODE -ne 0 -or $v -ne 'PRIVATE'){throw 'PRIVATE_REPO_NOT_VERIFIED'}
   & gh issue comment 1 --repo $reportRepo --body-file $file
   if($LASTEXITCODE -ne 0){throw 'UPLOAD_FAILED'}
  }catch{Write-Warning 'Private upload failed; receipt retained locally.';$exitCode=1}
 }
 Write-Host ('Local evidence: '+$root)
}
exit $exitCode
