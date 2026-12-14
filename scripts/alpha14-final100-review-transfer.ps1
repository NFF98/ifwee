[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$base='b5c1d33ea60272f270beb205a045712bdb481ce3'
$work=Join-Path $HOME 'ifwee-final100-codex'
$reportRepo='NFF98/ifwee-test-reports'
$reviewBranch='review/final100-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID
$tmp=Join-Path $env:TEMP ('ifwee-final100-review-'+[Guid]::NewGuid().ToString('N'))
function G {
    & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' @args
    if($LASTEXITCODE -ne 0){throw 'Git operation failed.'}
}
$visibility=gh repo view $reportRepo --json visibility --jq .visibility
if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private review repository required.'}
if(!(Test-Path (Join-Path $work 'docs/evidence/alpha-v1.4/FINAL100_IMPLEMENTATION_HANDOFF.md'))){throw 'Codex handoff missing.'}
$origin=(G -C $work remote get-url origin).Trim()
if($origin -notin @('https://github.com/NFF98/ifwee.git','https://github.com/NFF98/ifwee','git@github.com:NFF98/ifwee.git')){throw 'Unexpected worktree repository.'}
G -C $work merge-base --is-ancestor $base HEAD
$head=(G -C $work rev-parse HEAD).Trim()
$paths=@((G -C $work -c core.quotepath=false diff --name-only $base --);(G -C $work -c core.quotepath=false ls-files --others --exclude-standard))|Where-Object {$_}|Sort-Object -Unique
if(!$paths.Count){throw 'No Codex changes found.'}
$manifest=@()
foreach($p in $paths){
    if($p -notmatch '^(apps/web/src/|packages/|scripts/|schemas/|supabase/functions/ifwee-runtime/|supabase/sql/|docs/evidence/alpha-v1[.]4/|docs/ssot/)[A-Za-z0-9_./-]+\.(ts|tsx|js|mjs|py|json|sql|md|css|html)$' -or $p -match '(^|/)\.\.?(/|$)|(^|/)[.]env|credential|secret|accounts[.]|private[-_]key|token[-_]file'){
        throw "Unexpected review path, not uploaded: $p"
    }
    $f=Join-Path $work $p
    if(Test-Path -LiteralPath $f -PathType Leaf){
        $item=Get-Item -LiteralPath $f
        if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0 -or $item.Length -gt 2097152){throw "Unsafe or oversized review file: $p"}
        $s=[IO.File]::ReadAllText($item.FullName)
        if($s -match 'sb_secret_[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|sk-(proj-)?[A-Za-z0-9_-]{32,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}'){throw "Possible credential in $p; transfer stopped."}
        $manifest+= [ordered]@{path=$p;status='present';sha256=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant()}
    }else{
        $manifest+= [ordered]@{path=$p;status='deleted'}
    }
}
G clone --depth 1 --single-branch "https://github.com/$reportRepo.git" $tmp
G -C $tmp switch -c $reviewBranch
$dest=Join-Path $tmp 'final100-review'
if(Test-Path -LiteralPath $dest){throw 'Unexpected existing review directory.'}
[void](New-Item -ItemType Directory -Path $dest)
foreach($m in $manifest){
    if($m.status -eq 'present'){
        $target=Join-Path $dest $m.path
        [void](New-Item -ItemType Directory -Force -Path (Split-Path $target -Parent))
        Copy-Item -LiteralPath (Join-Path $work $m.path) -Destination $target
        if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $m.sha256){throw 'Copied file hash mismatch.'}
    }
}
# Only original test case IDs and statuses, no raw reports, traces or credentials.
$original=Join-Path $HOME 'ifwee-alpha13-acceptance\test-results\alpha14-live-runs\a14-20261214021822027-8612\alpha13-result\results.json'
$inventory=@()
if(Test-Path -LiteralPath $original){
    $r=Get-Content -LiteralPath $original -Raw -Encoding UTF8|ConvertFrom-Json
    if($r.source -eq 'cde624ac701040e75fb59372a3c466fb821294e4'){
        $inventory=@($r.rows|Where-Object {$_.id -match '^TC[0-9]{3}$'}|ForEach-Object {[ordered]@{id=$_.id;status=$_.status}})
    }
}
$meta=[ordered]@{kind='final100-codex-review';base=$base;localHead=$head;branch=$reviewBranch;files=$manifest;originalInventory=$inventory;formalAcceptance=$false}
[IO.File]::WriteAllText((Join-Path $dest 'manifest.json'),($meta|ConvertTo-Json -Depth 12),(New-Object Text.UTF8Encoding($false)))
# Check that Codex has not modified the worktree while copying.
foreach($m in $manifest){
    if($m.status -eq 'present' -and (Get-FileHash -LiteralPath (Join-Path $work $m.path) -Algorithm SHA256).Hash.ToLowerInvariant() -ne $m.sha256){throw 'Codex worktree changed during transfer.'}
}
G -C $tmp add -- final100-review
G -C $tmp -c 'user.name=IFWEE Review' -c 'user.email=ifwee-review@users.noreply.github.com' commit -m 'Private Final100 implementation review snapshot'
$sha=(G -C $tmp rev-parse HEAD).Trim()
$visibility=gh repo view $reportRepo --json visibility --jq .visibility
if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private review repository required.'}
G -C $tmp push origin "HEAD:refs/heads/$reviewBranch"
$remote=@(G -C $tmp ls-remote origin "refs/heads/$reviewBranch")
if($remote.Count -ne 1 -or ($remote[0] -split '\s+')[0] -ne $sha){throw 'Private review push not verified.'}
$receipt=[ordered]@{kind='final100-review-upload';repo=$reportRepo;branch=$reviewBranch;commit=$sha;base=$base;fileCount=$manifest.Count;originalInventoryCount=$inventory.Count;formalAcceptance=$false}
$receiptPath=Join-Path $tmp 'review-receipt.json'
[IO.File]::WriteAllText($receiptPath,($receipt|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding($false)))
gh issue comment 1 --repo $reportRepo --body-file $receiptPath
if($LASTEXITCODE -ne 0){throw "Private branch uploaded but receipt failed: $reviewBranch"}
Write-Host "PRIVATE REVIEW UPLOADED: $reviewBranch"
Write-Host "Changed files: $($manifest.Count); original inventory: $($inventory.Count)"
Write-Host 'No test, build, live deployment, or public repository push performed.'
