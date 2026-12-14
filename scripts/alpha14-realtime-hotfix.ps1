[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$source='969a7dcfd0585e213fe020460aeb4bcb0f6e1254'
$previous='2c94e35d75414269fcc8e5d19f3eff0daa78321b'
$oldPages='83c309ac3ab45a7b765003c72c3dd2e60f410818'
$project='qrvevcevnadlbytapakx'
$url='https://nff98.github.io/ifwee-alpha-preview/'
$pagesRemote='https://github.com/NFF98/ifwee-alpha-preview.git'
$backup='backup/alpha-1.4-before-private-realtime'
$repo=Split-Path $PSScriptRoot -Parent
$pages=Join-Path $env:TEMP ('ifwee-alpha14-pages-'+[Guid]::NewGuid().ToString('N'))
function G { & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' @args; if($LASTEXITCODE -ne 0){throw 'Git operation failed.'} }
function Assert-Receipt($receipt,$sha){
    if($receipt.version -ne 'alpha-1.4' -or $receipt.source -ne $sha -or $receipt.project -ne $project -or $receipt.base -ne '/ifwee-alpha-preview/' -or $receipt.formalAcceptance -ne $false){throw 'Unexpected Alpha deployment receipt.'}
}
Push-Location $repo
$original=$null
$originalBranch=$null
$published=$false
try {
    if(!(Test-Path 'node_modules/vite/bin/vite.js')){throw 'Existing Vite build dependency missing. No installation performed.'}
    if((G status --porcelain --untracked-files=no)){throw 'Tracked local changes detected; not overwritten.'}
    $original=(G rev-parse HEAD).Trim()
    $originalBranch=(& git symbolic-ref --quiet --short HEAD 2>$null)
    $origin=(G remote get-url origin).Trim()
    if($origin -notin @('https://github.com/NFF98/ifwee.git','https://github.com/NFF98/ifwee','git@github.com:NFF98/ifwee.git')){throw 'Unexpected source repository.'}
    G fetch origin 'refs/heads/implementation/alpha-1.4-personal-performance:refs/remotes/origin/implementation/alpha-1.4-personal-performance'
    if((G rev-parse 'refs/remotes/origin/implementation/alpha-1.4-personal-performance').Trim() -ne $source){throw 'Implementation head changed; pinned hotfix not deployed.'}
    G clone --single-branch --branch gh-pages $pagesRemote $pages
    Push-Location $pages
    try{
        if((G rev-parse HEAD).Trim() -ne $oldPages){throw 'Alpha Pages head changed; no overwrite.'}
        Assert-Receipt (Get-Content deployment.json -Raw -Encoding UTF8|ConvertFrom-Json) $previous
        # Read only the existing public browser key, never a service role key or admin credential.
        $index=Get-Content index.html -Raw -Encoding UTF8
        $match=[regex]::Match($index,'<script[^>]+src="/ifwee-alpha-preview/(assets/[^"]+\.js)"')
        if(!$match.Success){throw 'Current deployed JS asset not found.'}
        $js=Get-Content -LiteralPath $match.Groups[1].Value -Raw -Encoding UTF8
        if(!$js.Contains("https://$project.supabase.co")){throw 'Published bundle project mismatch.'}
        $keys=@([regex]::Matches($js,'sb_publishable_[A-Za-z0-9_-]+')|ForEach-Object {$_.Value}|Sort-Object -Unique)
        if($keys.Count -ne 1){throw 'Cannot uniquely identify existing public key.'}
        $key=$keys[0];$js=$null;$keys=$null
    }finally{Pop-Location}
    G switch --detach $source
    $env:ALPHA_SUPABASE_URL="https://$project.supabase.co"
    $env:ALPHA_SUPABASE_PROJECT_REF=$project
    $env:ALPHA_SUPABASE_PUBLISHABLE_KEY=$key
    $env:ALPHA_PUBLIC_BASE='/ifwee-alpha-preview/'
    & node scripts/build-alpha-release.mjs
    if($LASTEXITCODE -ne 0){throw 'Build failed. Existing Pages unchanged.'}
    $dist=Join-Path $repo 'apps\web\dist-alpha'
    Assert-Receipt (Get-Content (Join-Path $dist 'deployment.json') -Raw -Encoding UTF8|ConvertFrom-Json) $source
    Push-Location $pages
    try{
        # Preserve the exact old release remotely before publishing a new commit.
        $existing=@(G ls-remote origin "refs/heads/$backup")
        if($existing.Count -eq 0){G push origin "$($oldPages):refs/heads/$backup"}
        elseif(($existing[0] -split '\s+')[0] -ne $oldPages){throw 'Existing backup ref mismatch.'}
        $verified=@(G ls-remote origin "refs/heads/$backup")
        if($verified.Count -ne 1 -or ($verified[0] -split '\s+')[0] -ne $oldPages){throw 'Backup verification failed.'}
        # This is a new temporary checkout, not a development directory.
        G rm -r -- .
        Get-ChildItem -LiteralPath $dist -Force|Copy-Item -Destination $pages -Recurse -Force
        G add -A
        G -c 'user.name=IFWEE Release' -c 'user.email=ifwee-release@users.noreply.github.com' commit -m 'Deploy Alpha 1.4 private Realtime hotfix'
        $releaseCommit=(G rev-parse HEAD).Trim()
        # Non-force push refuses any concurrent change to gh-pages.
        G push origin 'HEAD:refs/heads/gh-pages'
        $published=$true
        Write-Host "Pages commit: $releaseCommit"
        Write-Host "Backup: $backup"
    }finally{Pop-Location}
    $ready=$false
    for($i=0;$i -lt 12;$i++){
        try{
            $receipt=Invoke-RestMethod -Uri ($url+'deployment.json?hotfix='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 15
            Assert-Receipt $receipt $source
            $pageResponse=Invoke-WebRequest -UseBasicParsing -Uri ($url+'?hotfix='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 15
            if($pageResponse.StatusCode -ne 200){throw 'APP HTTP failure'}
            $assets=@([regex]::Matches($pageResponse.Content,'(?:src|href)="(/ifwee-alpha-preview/assets/[^"]+\.(?:js|css))"')|ForEach-Object {$_.Groups[1].Value})
            if(!($assets -match '\.js$') -or !($assets -match '\.css$')){throw 'APP assets missing'}
            foreach($asset in $assets){$r=Invoke-WebRequest -UseBasicParsing -Uri ('https://nff98.github.io'+$asset) -TimeoutSec 15;if($r.StatusCode -ne 200){throw 'Asset HTTP failure'}}
            $ready=$true;break
        }catch{if($i -lt 11){Start-Sleep -Seconds 10}}
    }
    if(!$ready){throw 'Pages push completed, but public receipt/assets are not yet independently verified. Do not rerun blindly.'}
    Write-Host "Verified Alpha 1.4 hotfix: $url"
    Write-Host "Source: $source"
    Write-Host 'Formal acceptance: false. Database and Edge unchanged.'
}finally{
    Remove-Item Env:ALPHA_SUPABASE_URL,Env:ALPHA_SUPABASE_PROJECT_REF,Env:ALPHA_SUPABASE_PUBLISHABLE_KEY,Env:ALPHA_PUBLIC_BASE -ErrorAction SilentlyContinue
    $key=$null
    if($original){
        if($originalBranch){G switch $originalBranch}else{G switch --detach $original}
    }
    Pop-Location
}
