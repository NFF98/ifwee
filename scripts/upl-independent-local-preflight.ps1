# Independent, local-only preflight of the preserved UPL candidate.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Repo)
$ErrorActionPreference='Stop'
$env:GH_PROMPT_DISABLED='1';$env:GIT_TERMINAL_PROMPT='0';$env:CI='true'
$sha='842afe77e8ea911979ad2867a9ccf5e7837f76db'
$reportRepo='NFF98/ifwee-test-reports'
$runId='upl-independent-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID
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
 GitChecked -C $Repo cat-file -e ($sha+'^{commit}')
 $deps=Join-Path $Repo 'node_modules'
 if(!(Test-Path (Join-Path $deps '.bin/tsc.cmd')) -or !(Test-Path (Join-Path $deps 'vite/bin/vite.js'))){throw 'DEPENDENCIES_MISSING'}
 if((GitChecked -C $Repo rev-parse 'HEAD:package-lock.json').Trim() -ne (GitChecked -C $Repo rev-parse ($sha+':package-lock.json')).Trim() -or (GitChecked -C $Repo status --porcelain -- package-lock.json)){throw 'DEPENDENCY_LOCK_MISMATCH'}
 $stage='isolated-worktree'
 GitChecked -C $Repo worktree add --detach $work $sha
 [void](New-Item -ItemType Junction -Path (Join-Path $work 'node_modules') -Target $deps)
 $stage='local-checks'
 # Frozen candidate source/tests only. No installations, deployment, live browser tests or Codex.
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
 $receipt=[ordered]@{kind='upl-independent-local-preflight';runId=$runId;source=$sha;stage=$stage;blockedAt=$blocker;checks=$results;original100=[ordered]@{PASS=0;FAIL=0;BLOCKED=0;'NOT RUN'=100};full352=[ordered]@{PASS=0;FAIL=0;BLOCKED=0;'NOT RUN'=352};liveDeployment='NOT RUN';formalAcceptance=$false}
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
