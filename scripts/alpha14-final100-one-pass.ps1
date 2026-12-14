# Single independent pre-deployment batch. Existing build already passed.
# Continue independent checks even when one fails. No live mutations or Codex.
$ErrorActionPreference='Stop'
$repo=Join-Path $HOME 'ifwee-alpha13-acceptance'
$privateRepo='NFF98/ifwee-test-reports'
$run=Join-Path $env:LOCALAPPDATA ('IFWEE\Final100-OnePass\'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID)
[void](New-Item -ItemType Directory -Force -Path $run)
$m=[ordered]@{kind='final100-one-pass';reviewCommit='1c63ae0e011d4f2e3b978bd0581ebfd208699623';sourceBase='b5c1d33ea60272f270beb205a045712bdb481ce3';build='PRIOR PASS: issuecomment-7693005301';originalInventory='100 recovered';localSql=$null;schema=$null;math=$null;composition=$null;liveBackup='BLOCKED: no verified live restore or authorized backup connection';deployment='NOT RUN';humanApproval='REQUIRED';formalAcceptance=$false}
function Invoke-Check {
 param([string]$Name,[string]$Exe,[string[]]$ArgsList)
 $stdout=Join-Path $run ($Name+'.json')
 $stderr=Join-Path $run ($Name+'.stderr.txt')
 try{
  $old=$ErrorActionPreference
  $ErrorActionPreference='Continue'
  try{& $Exe @ArgsList 2>$stderr | Set-Content -LiteralPath $stdout -Encoding UTF8; $code=$LASTEXITCODE}
  finally{$ErrorActionPreference=$old}
  $result=$null
  if(Test-Path -LiteralPath $stdout){try{$result=Get-Content -LiteralPath $stdout -Raw -Encoding UTF8|ConvertFrom-Json}catch{}}
  $status='FAIL'
  if($code -eq 0 -and $null -ne $result){$status='PASS'}
  $sha=$null
  if(Test-Path -LiteralPath $stdout){$sha=(Get-FileHash -LiteralPath $stdout -Algorithm SHA256).Hash.ToLowerInvariant()}
  return [ordered]@{status=$status;exitCode=$code;artifactSha256=$sha;result=$result}
 }catch{return [ordered]@{status='BLOCKED';reason='Process or local dependency unavailable'}}
}
Push-Location $repo
try{
 $v=gh repo view $privateRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $v -ne 'PRIVATE'){throw 'Private report repository required.'}
 $expected=@(
 'scripts/alpha14-factory-review.py',
 'scripts/alpha14-factory-oracle.mjs',
 'schemas/alpha-discovery-policy.schema.json',
 'batches/alpha14-factory-review/v1.raw.json',
 'batches/alpha14-factory-review/v2-revised.raw.json',
 'packages/cooperation-intelligence/adaptive-policy.ts',
 'scripts/alpha14-final100-portable-postgres.ps1'
 )
 foreach($f in $expected){
  if(!(Test-Path -LiteralPath (Join-Path $repo $f) -PathType Leaf)){throw "Required verified file missing: $f"}
 }
 git diff --quiet HEAD -- @expected
 if($LASTEXITCODE -ne 0){throw 'Verifier sources modified.'}
 # These are release prerequisites, not a repeat of 84 already-passing product cases.
 Write-Host '1/3: Independent candidate schema and mathematical checks'
 $m.schema=Invoke-Check 'schema' 'python.exe' @('scripts/alpha14-factory-review.py','schemas/alpha-discovery-policy.schema.json','batches/alpha14-factory-review/v1.raw.json','batches/alpha14-factory-review/v2-revised.raw.json')
 if($m.schema.status -eq 'PASS' -and ($m.schema.result.status -ne 'needs_review' -or @($m.schema.result.candidates).Count -ne 2 -or @($m.schema.result.candidates|Where-Object {$_.schema -ne 'PASS' -or $_.negativeRejected -ne 10}).Count -ne 0)){$m.schema.status='FAIL'}
 $m.math=Invoke-Check 'math' 'node.exe' @('--experimental-strip-types','scripts/alpha14-factory-oracle.mjs')
 if($m.math.status -eq 'PASS' -and ($m.math.result.sourceGitBlob -ne '764cb97ef9817fda5bbbd5450631595d53c101cf' -or $m.math.result.counts.decisionCases -ne 4860 -or $m.math.result.counts.fail -ne 0 -or @($m.math.result.boundaries).Count -ne 7 -or @($m.math.result.boundaries|Where-Object {!$_.pass}).Count -ne 0)){$m.math.status='FAIL'}
 Write-Host '2/3: Isolated PostgreSQL migration and restore verification'
 $pgRoot=Join-Path $env:LOCALAPPDATA 'IFWEE\Final100-Postgres17'
 $before=@()
 if(Test-Path -LiteralPath $pgRoot){$before=@(Get-ChildItem -LiteralPath $pgRoot -Directory -Filter 'run-*'|ForEach-Object {$_.FullName})}
 try{
  $old=$ErrorActionPreference
  $ErrorActionPreference='Continue'
  try{& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'scripts/alpha14-final100-portable-postgres.ps1');$childExit=$LASTEXITCODE}finally{$ErrorActionPreference=$old}
  $new=@(Get-ChildItem -LiteralPath $pgRoot -Directory -Filter 'run-*' -ErrorAction SilentlyContinue|Where-Object {$_.FullName -notin $before})
  if($new.Count -eq 1 -and (Test-Path -LiteralPath (Join-Path $new[0].FullName 'receipt.json'))){
   $r=Get-Content -LiteralPath (Join-Path $new[0].FullName 'receipt.json') -Raw -Encoding UTF8|ConvertFrom-Json
   $m.localSql=[ordered]@{status='FAIL';result=$r;exitCode=$childExit}
   if($childExit -eq 0 -and $r.reviewCommit -eq $m.reviewCommit -and $r.baseline -eq 'PASS' -and $r.syntheticRestore -eq 'PASS' -and $r.discoveryDDL -eq 'PASS' -and $r.functionDDL -eq 'PASS' -and $r.privileges -eq 'PASS'){$m.localSql.status='PASS'}
  }else{$m.localSql=[ordered]@{status='BLOCKED';reason='No unique SQL verification receipt';exitCode=$childExit}}
 }catch{$m.localSql=[ordered]@{status='BLOCKED';reason='Local SQL check interrupted'}}
 Write-Host '3/3: Candidate and deployment readiness summary'
 # Explicit limit: TC050 is not an accepted combination solver, and the CLI
 # witness does not substitute for the human/product acceptance assertion.
 $src=Join-Path $HOME 'ifwee-final100-codex'
 $goal=Join-Path $run 'unsupported-budget-goal.json'
 [IO.File]::WriteAllText($goal,'{"kind":"composition","items":[{"label":"seats","count":2,"equivalentTo":null}],"tasks":[{"label":"pickup","start":100,"end":130,"duration":15}],"budget":{"currency":"JPY","maxMinorUnits":5000}}',(New-Object Text.UTF8Encoding($false)))
 Push-Location $src
 try{$m.composition=Invoke-Check 'composition' 'node.exe' @('--experimental-strip-types','scripts/validate-batch.mjs',$goal,'--composition-goal')}finally{Pop-Location}
 # CLI deliberately returns exit 2 for an unsupported goal. Count this only as
 # a successful rejection contract when the expected constraint is preserved.
 if($m.composition.exitCode -eq 2 -and $m.composition.result.status -eq 'unsupported' -and @($m.composition.result.unsupported|Where-Object {$_.constraint -eq 'combined-cost-cap' -and $_.currency -eq 'JPY' -and $_.maxMinorUnits -eq 5000}).Count -eq 1){$m.composition.status='PASS'}elseif($m.composition.status -ne 'BLOCKED'){$m.composition.status='FAIL'}
 $m.preDeploymentPrerequisites=[ordered]@{build='verified earlier';offlineSchema=$m.schema.status;offlineMath=$m.math.status;localSql=$m.localSql.status;compositionContract=$m.composition.status;actualLiveRestore='BLOCKED';actualFactoryCandidateHumanReview='REQUIRED';actualFullProduct='NOT RUN'}
}catch{$m.blocker='One-pass preparation stopped; inspect local console.';Write-Warning $_.Exception.Message}
finally{
 Pop-Location
 # Reports contain only synthetic candidates, bounded oracle outputs and local SQL diagnostics.
 # Do not upload stderr, environment, credentials, or live database information.
 $receipt=Join-Path $run 'receipt.json'
 [IO.File]::WriteAllText($receipt,($m|ConvertTo-Json -Depth 30 -Compress),(New-Object Text.UTF8Encoding($false)))
 $vis=gh repo view $privateRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $vis -ne 'PRIVATE'){throw 'Private receipt upload blocked.'}
 gh issue comment 1 --repo $privateRepo --body-file $receipt
 if($LASTEXITCODE -ne 0){throw 'Private batch receipt upload failed.'}
 Write-Host 'FINAL100 ONE-PASS FINISHED'
 $m.preDeploymentPrerequisites|ConvertTo-Json
 Write-Host 'No live deployment, real candidate approval, or acceptance status change.'
}
