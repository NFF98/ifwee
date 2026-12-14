[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$source='979dde86fe1ac60ab6545c44a14a0294201c29df'
$previous='1bd8ff2b01b0315c1c25c96d6644d210f1ff7ce7'
$oldPages='3a779d211e44eb6a8ea5905710caa509c879cb2a'
$project='qrvevcevnadlbytapakx'
$url='https://nff98.github.io/ifwee-alpha-preview/'
$pagesRemote='https://github.com/NFF98/ifwee-alpha-preview.git'
$backup='backup/alpha-1.4-before-queue-hotfix'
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
$edgeChanged=$false
$edgeBackup='backup/alpha-1.4-before-queue-edge-v4'
$edgeHash='9f9404dcc39a81820a2020bcd1e29ec99da6d6cd4c5415665c80acf793c1d758'
# Reuse the CLI from the existing Windows toolchain, including npm's npx cache.
# Do not install a package, request a token, or alter PATH globally.
$script:supabaseCli=$null
$script:edgeTargetArgs=@()
function Resolve-SupabaseCli {
    $candidates=@()
    $command=Get-Command supabase -CommandType Application,ExternalScript -ErrorAction SilentlyContinue|Select-Object -First 1
    if($command){$candidates+= $command.Source}
    foreach($candidate in @(
        (Join-Path $repo 'node_modules/.bin/supabase.cmd'),
        (Join-Path $HOME 'scoop/shims/supabase.exe'),
        (Join-Path $HOME '.local/bin/supabase.exe'),
        (Join-Path $HOME 'ifwee-mci-ui/node_modules/.bin/supabase.cmd')
    )){if(Test-Path -LiteralPath $candidate -PathType Leaf){$candidates+=$candidate}}
    $npm=Get-Command npm.cmd -ErrorAction SilentlyContinue
    if($npm){
        $cache=(& $npm.Source config get cache|Select-Object -Last 1)
        if($LASTEXITCODE -eq 0 -and $cache){
            $npxCache=Join-Path $cache '_npx'
            if(Test-Path -LiteralPath $npxCache){
                $cached=@(Get-ChildItem -LiteralPath $npxCache -Directory|Sort-Object LastWriteTime -Descending|ForEach-Object {
                    $p=Join-Path $_.FullName 'node_modules/.bin/supabase.cmd'
                    if(Test-Path -LiteralPath $p -PathType Leaf){$p}
                })
                $candidates+=$cached
            }
        }
    }
    foreach($candidate in @($candidates|Select-Object -Unique)){
        try{
            $version=(& $candidate --version|Out-String).Trim()
            if($LASTEXITCODE -ne 0 -or !$version){continue}
            $deployHelp=(& $candidate functions deploy --help|Out-String)
            if($LASTEXITCODE -ne 0 -or $deployHelp -notmatch '--use-api'){continue}
            $listHelp=(& $candidate functions list --help|Out-String)
            if($LASTEXITCODE -ne 0){continue}
            if($deployHelp -match '--project-ref' -and $listHelp -match '--project-ref'){
                $script:edgeTargetArgs=@('--project-ref',$project)
            }elseif($deployHelp -match '--remote' -and $listHelp -match '--remote'){
                $script:edgeTargetArgs=@("--remote=$project")
            }else{continue}
            $script:supabaseCli=$candidate
            Write-Host "Existing Supabase CLI located: $version"
            return
        }catch{continue}
    }
    throw 'No usable existing Supabase CLI found in PATH, project tools, Scoop, or npm cache. No installation or deployment performed.'
}
function Edge-State {
    $json=& $script:supabaseCli functions list @edgeTargetArgs -o json
    if($LASTEXITCODE -ne 0){throw 'Cannot verify Alpha Edge metadata.'}
    $all=$json|Out-String|ConvertFrom-Json
    $items=@($all|Where-Object {$_.slug -eq 'ifwee-runtime'})
    if($items.Count -ne 1 -or $items[0].status -ne 'ACTIVE' -or $items[0].verify_jwt -ne $true){throw 'Unexpected Edge state or JWT configuration.'}
    return $items[0]
}
function Assert-AnonymousDenied {
    & node --input-type=module -e "const r=await fetch('https://qrvevcevnadlbytapakx.supabase.co/functions/v1/ifwee-runtime',{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.ALPHA_SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'cooperation_list'})}); if(![401,403].includes(r.status))throw Error('Anonymous Runtime not denied: '+r.status); console.log('Anonymous Runtime denied: '+r.status)"
    if($LASTEXITCODE -ne 0){throw 'Anonymous access gate failed.'}
}
try {
    if(!(Test-Path 'node_modules/vite/bin/vite.js')){throw 'Existing Vite build dependency missing. No installation performed.'}
    if((G status --porcelain --untracked-files=no)){throw 'Tracked local changes detected; not overwritten.'}
    $original=(G rev-parse HEAD).Trim()
    $originalBranch=(& git symbolic-ref --quiet --short HEAD 2>$null)
    $origin=(G remote get-url origin).Trim()
    if($origin -notin @('https://github.com/NFF98/ifwee.git','https://github.com/NFF98/ifwee','git@github.com:NFF98/ifwee.git')){throw 'Unexpected source repository.'}
    G fetch origin 'refs/heads/implementation/alpha-1.4-personal-performance:refs/remotes/origin/implementation/alpha-1.4-personal-performance'
    if((G rev-parse 'refs/remotes/origin/implementation/alpha-1.4-personal-performance').Trim() -ne $source){throw 'Implementation head changed; pinned hotfix not deployed.'}
    $cliAvailable=$true
    try{Resolve-SupabaseCli}catch{
        $cliAvailable=$false
        Write-Warning 'Existing CLI unavailable; preparing the frontend build for connector deployment instead.'
    }
    if($cliAvailable){
        $edge=Edge-State
        if($edge.version -ne 4 -or $edge.ezbr_sha256 -ne $edgeHash){throw 'Live Edge no longer matches verified V4 bundle; no writes.'}
    }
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
    & npm.cmd run typecheck
    if($LASTEXITCODE -ne 0){throw 'Typecheck failed; no deployment.'}
    & node scripts/build-alpha-release.mjs
    if($LASTEXITCODE -ne 0){throw 'Build failed. Existing Pages unchanged.'}
    $dist=Join-Path $repo 'apps\web\dist-alpha'
    Assert-Receipt (Get-Content (Join-Path $dist 'deployment.json') -Raw -Encoding UTF8|ConvertFrom-Json) $source
    if(!$cliAvailable){
        # The existing connector can deploy Edge after this build receipt is reported.
        # No production writes have been made; do not publish Pages until Edge is verified.
        $reportRepo='NFF98/ifwee-test-reports'
        $visibility=gh repo view $reportRepo --json visibility --jq .visibility
        if($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE'){throw 'Private report repository unavailable.'}
        $receipt=[ordered]@{kind='runtime-build-ready';source=$source;project=$project;typecheck='PASS';build='PASS';formalAcceptance=$false;edge='connector-required';time=[DateTime]::UtcNow.ToString('o')}
        $tmp=Join-Path $env:TEMP ('ifwee-build-ready-'+[Guid]::NewGuid().ToString('N')+'.json')
        [IO.File]::WriteAllText($tmp,($receipt|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding($false)))
        try{
            gh issue comment 1 --repo $reportRepo --body-file $tmp
            if($LASTEXITCODE -ne 0){throw 'Build receipt upload failed.'}
        }finally{Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue}
        Write-Host 'BUILD READY: connector deployment required. Pages unchanged; no tests started.'
        exit 42
    }
    Push-Location $pages
    try{
        # Preserve the exact old release remotely before publishing a new commit.
        $existing=@(G ls-remote origin "refs/heads/$backup")
        if($existing.Count -eq 0){G push origin "$($oldPages):refs/heads/$backup"}
        elseif(($existing[0] -split '\s+')[0] -ne $oldPages){throw 'Existing backup ref mismatch.'}
        $verified=@(G ls-remote origin "refs/heads/$backup")
        if($verified.Count -ne 1 -or ($verified[0] -split '\s+')[0] -ne $oldPages){throw 'Backup verification failed.'}
        # Pages rollback verified before changing Edge. Its 36 deployed files were
        # matched against the pinned prior source by Git blob SHA (LF normalization).
        Pop-Location
        try {
            $existingEdge=@(G ls-remote origin "refs/heads/$edgeBackup")
            if($existingEdge.Count -eq 0){G push origin "$($previous):refs/heads/$edgeBackup"}
            elseif(($existingEdge[0] -split '\s+')[0] -ne $previous){throw 'Edge rollback ref mismatch.'}
            $verifiedEdge=@(G ls-remote origin "refs/heads/$edgeBackup")
            if($verifiedEdge.Count -ne 1 -or ($verifiedEdge[0] -split '\s+')[0] -ne $previous){throw 'Edge rollback ref verification failed.'}
            $before=Edge-State
            if($before.version -ne 4 -or $before.ezbr_sha256 -ne $edgeHash){throw 'Edge changed during build; no deployment.'}
            $env:SUPABASE_YES='true'
            & $script:supabaseCli functions deploy ifwee-runtime @edgeTargetArgs --use-api
            if($LASTEXITCODE -ne 0){throw 'Edge deploy failed or uncertain; inspect Edge state before retry.'}
            $edgeChanged=$true
            $after=Edge-State
            if($after.version -le 4 -or $after.ezbr_sha256 -eq $edgeHash){throw 'New Edge version not independently verified.'}
            Assert-AnonymousDenied
            Write-Host "Edge V$($after.version) ACTIVE; JWT enabled."
        } finally { Push-Location $pages }
        # This is a new temporary checkout, not a development directory.
        G rm -r -- .
        Get-ChildItem -LiteralPath $dist -Force|Copy-Item -Destination $pages -Recurse -Force
        G add -A
        G -c 'user.name=IFWEE Release' -c 'user.email=ifwee-release@users.noreply.github.com' commit -m 'Deploy Alpha 1.4 bounded queue and background read hotfix'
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
    Write-Host "Verified Alpha 1.4 Runtime hotfix: $url"
    Write-Host "Source: $source"
    Write-Host 'Formal acceptance: false. Database unchanged; Edge and Pages updated.'
}catch{
    if($edgeChanged){Write-Warning 'Edge changed. Do not rerun blindly. Prior source is preserved at backup/alpha-1.4-before-queue-edge-v4; Pages backup is also preserved. No database rollback required.'}
    throw
}finally{
    Remove-Item Env:SUPABASE_YES -ErrorAction SilentlyContinue
    Remove-Item Env:ALPHA_SUPABASE_URL,Env:ALPHA_SUPABASE_PROJECT_REF,Env:ALPHA_SUPABASE_PUBLISHABLE_KEY,Env:ALPHA_PUBLIC_BASE -ErrorAction SilentlyContinue
    $key=$null
    if($original){
        if($originalBranch){G switch $originalBranch}else{G switch --detach $original}
    }
    Pop-Location
}
