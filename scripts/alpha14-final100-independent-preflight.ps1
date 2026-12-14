[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$repo=Join-Path $HOME 'ifwee-alpha13-acceptance'
$source=Join-Path $HOME 'ifwee-final100-codex'
$base='b5c1d33ea60272f270beb205a045712bdb481ce3'
$privateRepo='NFF98/ifwee-test-reports'
$receiptCommit='1c63ae0e011d4f2e3b978bd0581ebfd208699623'
$work=Join-Path $HOME ('ifwee-final100-verify-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff'))
function G {
  & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' @args
  if($LASTEXITCODE -ne 0){throw 'Git operation failed.'}
}
$visibility=gh repo view $privateRepo --json visibility --jq .visibility
if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private review repository required.'}
$encoded=gh api "repos/$privateRepo/contents/final100-review/manifest.json?ref=$receiptCommit" --jq .content
if($LASTEXITCODE -ne 0){throw 'Cannot read verified private manifest.'}
$m=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($encoded -join ''))) | ConvertFrom-Json
if($m.base -ne $base -or @($m.files).Count -ne 16){throw 'Unexpected review manifest.'}
$meta=[ordered]@{kind='final100-independent-preflight';reviewCommit=$receiptCommit;sourceBase=$base;filesVerified=0;typecheck='NOT RUN';build='NOT RUN';sqlRestore='NOT RUN';reviewFix=$null;restoreEnvironment=$null;tools=@{};originalInventory=@();inventorySearchCount=0;diagnostics=@();formalAcceptance=$false}
try{
  foreach($f in $m.files){
    if($f.status -ne 'present' -or $f.path -notmatch '^(apps/web/src/|packages/|scripts/|supabase/functions/ifwee-runtime/|supabase/sql/|docs/evidence/alpha-v1[.]4/)[A-Za-z0-9_./-]+\.(ts|tsx|js|mjs|py|json|sql|md|css|html)$' -or $f.path -match '(^|/)\.\.?(/|$)'){throw 'Unexpected review file.'}
    $local=Join-Path $source $f.path
    if(!(Test-Path -LiteralPath $local -PathType Leaf) -or (Get-FileHash -LiteralPath $local -Algorithm SHA256).Hash.ToLowerInvariant() -ne $f.sha256){throw "Local snapshot changed: $($f.path)"}
    $meta.filesVerified++
  }
  # Find the original report by its immutable run identity and complete 100-case inventory,
  # rather than assuming its directory name or the reporter's source property.
  $roots=@($repo,$source,(Join-Path $HOME 'ifwee-mci-ui'),(Join-Path $HOME 'ifwee-mci-ui\.alpha12-work'))
  foreach($root in ($roots|Select-Object -Unique)){
    $results=Join-Path $root 'test-results'
    if(!(Test-Path -LiteralPath $results)){continue}
    foreach($file in (Get-ChildItem -LiteralPath $results -Recurse -File -Filter results.json -ErrorAction SilentlyContinue)){
      $meta.inventorySearchCount++
      try{
        $r=Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8|ConvertFrom-Json
        $matchesRun=($file.FullName -match 'a14-20261214021822027-8612') -or ($r.runId -eq 'a14-20261214021822027-8612')
        $matchesSource=$r.source -eq 'cde624ac701040e75fb59372a3c466fb821294e4'
        $rows=@($r.rows|Where-Object {$_.id -match '^TC[0-9]{3}$'})
        if(($matchesRun -or $matchesSource) -and $rows.Count -eq 100 -and @($rows.id|Sort-Object -Unique).Count -eq 100 -and @($rows|Where-Object {$_.status -eq 'PASS'}).Count -eq 67){
          $meta.originalInventory=@($rows|ForEach-Object {[ordered]@{id=$_.id;status=$_.status}})
          break
        }
      }catch{continue}
    }
    if($meta.originalInventory.Count -eq 100){break}
  }
  foreach($tool in @('node.exe','npm.cmd','python.exe','psql.exe','pg_dump.exe','pg_restore.exe','docker.exe','supabase.exe')){
    $meta.tools[$tool]=[bool](Get-Command $tool -ErrorAction SilentlyContinue)
  }
  # Isolated worktree; don't alter Codex's files, test tree, public repo or live Alpha.
  if(!(Test-Path (Join-Path $repo 'node_modules/typescript/bin/tsc')) -or !(Test-Path (Join-Path $repo 'node_modules/vite/bin/vite.js'))){throw 'Existing pinned build dependencies unavailable.'}
  G -C $repo worktree add --detach $work $base
  foreach($f in $m.files){
    $target=Join-Path $work $f.path
    [void](New-Item -ItemType Directory -Force -Path (Split-Path $target -Parent))
    Copy-Item -LiteralPath (Join-Path $source $f.path) -Destination $target -Force
    if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $f.sha256){throw 'Verification copy differs.'}
  }
  # Independent review fix: one missing required argument. The original 16-file
  # snapshot remains unchanged. Apply only to the separate verification tree.
  $fix=Join-Path $work 'packages/social-function-runtime/cooperation-host.ts'
  $raw=[IO.File]::ReadAllText($fix)
  $old="await call('members');"
  if(([regex]::Matches($raw,[regex]::Escape($old))).Count -ne 1){throw 'Expected review fix source mismatch.'}
  $new=$raw.Replace($old,"await call('members',{});")
  [IO.File]::WriteAllText($fix,$new,(New-Object Text.UTF8Encoding($false)))
  $meta.reviewFix=[ordered]@{path='packages/social-function-runtime/cooperation-host.ts';change="pass empty args object to authenticated members RPC";sha256=(Get-FileHash -LiteralPath $fix -Algorithm SHA256).Hash.ToLowerInvariant()}
  # Probe the local Docker engine and local images only; no pull, installation,
  # database connection, container creation or SQL execution.
  $meta.restoreEnvironment=[ordered]@{dockerReady=$false;postgresImages=@();cliCache=$false}
  if($meta.tools['docker.exe']){
    $ErrorActionPreference='Continue'
    & docker.exe info --format '{{.ServerVersion}}' 2>$null | Out-Null
    $meta.restoreEnvironment.dockerReady=($LASTEXITCODE -eq 0)
    if($meta.restoreEnvironment.dockerReady){
      $meta.restoreEnvironment.postgresImages=@(& docker.exe image ls --format '{{.Repository}}:{{.Tag}}' 2>$null|Where-Object {$_ -match '(^postgres:|supabase/postgres:)'})
    }
    $ErrorActionPreference='Stop'
  }
  $cache=Join-Path $env:LOCALAPPDATA 'npm-cache\_npx'
  if(Test-Path -LiteralPath $cache){
    $meta.restoreEnvironment.cliCache=[bool](Get-ChildItem -LiteralPath $cache -Directory|Where-Object {Test-Path (Join-Path $_.FullName 'node_modules/.bin/supabase.cmd')}|Select-Object -First 1)
  }
  [void](New-Item -ItemType Junction -Path (Join-Path $work 'node_modules') -Target (Join-Path $repo 'node_modules'))
  Push-Location $work
  try{
    # Build only. Never run live acceptance, SQL, migrations, tests or model calls here.
    $ErrorActionPreference='Continue'
    & npm.cmd run typecheck 2>&1 | Tee-Object -FilePath (Join-Path $work 'final100-typecheck.log')
    $exit=$LASTEXITCODE
    $ErrorActionPreference='Stop'
    if($exit -eq 0){$meta.typecheck='PASS'}else{
      $meta.typecheck='FAIL'
      $meta.diagnostics=@(Get-Content -LiteralPath (Join-Path $work 'final100-typecheck.log')|Where-Object {$_ -match 'error TS[0-9]+'}|Select-Object -First 30|ForEach-Object {$_ -replace '[\x1b]\[[0-9;]*m',''})
    }
    if($meta.typecheck -eq 'PASS'){
      $ErrorActionPreference='Continue'
      & npm.cmd run build 2>&1 | Tee-Object -FilePath (Join-Path $work 'final100-build.log')
      $exit=$LASTEXITCODE
      $ErrorActionPreference='Stop'
      if($exit -eq 0){$meta.build='PASS'}else{$meta.build='FAIL'}
    }
  }finally{Pop-Location}
}catch{
  $meta.blocker='Preflight stopped; inspect local console. No deployment.'
  Write-Warning $_.Exception.Message
}finally{
  # Keep diagnostics minimal; never upload raw logs, environment or credentials.
  $meta.diagnostics=@($meta.diagnostics|Where-Object {$_ -notmatch 'sb_secret_|github_pat_|gh[pousr]_|-----BEGIN|eyJ[A-Za-z0-9_-]{20,}' }|ForEach-Object {$_.Substring(0,[Math]::Min(500,$_.Length))})
  $temp=Join-Path $env:TEMP ('ifwee-final100-preflight-'+[Guid]::NewGuid().ToString('N')+'.json')
  [IO.File]::WriteAllText($temp,($meta|ConvertTo-Json -Depth 15 -Compress),(New-Object Text.UTF8Encoding($false)))
  $visibility=gh repo view $privateRepo --json visibility --jq .visibility
  if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private receipt upload blocked.'}
  gh issue comment 1 --repo $privateRepo --body-file $temp
  if($LASTEXITCODE -ne 0){throw 'Private preflight receipt upload failed.'}
  Write-Host "FINAL100 PREFLIGHT: files=$($meta.filesVerified), typecheck=$($meta.typecheck), build=$($meta.build), inventory=$($meta.originalInventory.Count)"
  Write-Host 'No live deployment, migration, approval, or product acceptance performed.'
}
