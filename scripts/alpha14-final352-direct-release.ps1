[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$ReceiptPath)
$ErrorActionPreference='Stop'
$source='2f68e7934784d080084d660eaeca4fd602969441'
$previous='4fcbdbc73d66ee8e0dd4bdf07067a5daa179e942'
$oldPages='d790c8786e7c60e75e943aa465ac83cd1af71e64'
$project='qrvevcevnadlbytapakx'
$url='https://nff98.github.io/ifwee-alpha-preview/'
$pagesRemote='https://github.com/NFF98/ifwee-alpha-preview.git'
$stage='preflight'
$edgeJWT=$false
$anonDenied=$false
$receipt=[ordered]@{kind='alpha14-release-only';reviewCommit='1c63ae0e011d4f2e3b978bd0581ebfd208699623';version='alpha-1.4';project=$project;source=$null;deployed=$false;actualLiveRestore='WAIVED_BY_FOUNDER';releaseSafety='BLOCKED';edgeJWT=$false;anonymousDenied=$false;formalAcceptance=$false;databaseMigration='20261214125245';preciseBlocker='preflight'}
function Save-Receipt { [IO.File]::WriteAllText($ReceiptPath,($receipt|ConvertTo-Json -Depth 5),(New-Object Text.UTF8Encoding($false))) }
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
$edgeHash='c2126e891fc4468a8bf1c0caa6f6eb7b0b5e9f9230351e40e3aaff3f50763992'
$expectedEdgeVersion=6 # Independent Supabase metadata read: V6 ACTIVE, same verified bundle hash, JWT true.
function Edge-State {
    $json=& npx.cmd --yes supabase@3.6.0 functions list --project-ref $project -o json
    if($LASTEXITCODE -ne 0){throw 'Cannot verify Alpha Edge metadata.'}
    $all=$json|Out-String|ConvertFrom-Json
    if($null -ne $all.functions){$all=$all.functions}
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
    G fetch origin 'refs/heads/implementation/alpha-1.4-final352-release:refs/remotes/origin/implementation/alpha-1.4-final352-release'
    if((G rev-parse 'refs/remotes/origin/implementation/alpha-1.4-final352-release').Trim() -ne $source){throw 'Implementation head changed; pinned hotfix not deployed.'}
    $stage='verify-current-edge'
    $edge=Edge-State
    if([int]$edge.version -ne $expectedEdgeVersion -or ($edge.ezbr_sha256 -and $edge.ezbr_sha256 -ne $edgeHash)){throw 'Live Edge no longer matches independently verified V6 metadata; no writes.'}
    Write-Host ('Verified current Edge V'+$edge.version+'; JWT enabled.')
    $stage='verify-current-pages'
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
    $stage='build-reviewed-source'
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
    $stage='deploy-reviewed-edge'
    # Migration 20261214125245 was applied and checked independently by ChatGPT.
    # No database write, backup or recovery operation is performed here.
    $before=Edge-State
    if([int]$before.version -ne $expectedEdgeVersion -or ($before.ezbr_sha256 -and $before.ezbr_sha256 -ne $edgeHash)){throw 'Edge changed during build; no deployment.'}
    $config=Get-Content 'supabase/config.toml' -Raw
    if($config -notmatch '(?ms)\[functions\.ifwee-runtime\]\s*.*?verify_jwt\s*=\s*true'){throw 'JWT configuration missing.'}
    & npx.cmd --yes supabase@3.6.0 functions deploy ifwee-runtime --project-ref $project --use-api --yes
    if($LASTEXITCODE -ne 0){throw 'Edge deployment failed.'}
    $after=Edge-State
    if([int]$after.version -ne ([int]$before.version+1)){throw 'New Edge version not verified.'}
    $receipt.edgeJWT=$true
    Assert-AnonymousDenied
    $receipt.anonymousDenied=$true
    $receipt.edgeVersion=$after.version
    $receipt.edgeHash=$after.ezbr_sha256
    $stage='publish-pages'
    Push-Location $pages
    try{
        # This is a new temporary checkout, not a development directory.
        G rm -r -- .
        Get-ChildItem -LiteralPath $dist -Force|Copy-Item -Destination $pages -Recurse -Force
        G add -A
        G -c 'user.name=IFWEE Release' -c 'user.email=ifwee-release@users.noreply.github.com' commit -m 'Deploy Alpha 1.4 reviewed final352 release'
        $releaseCommit=(G rev-parse HEAD).Trim()
        # Non-force push refuses any concurrent change to gh-pages.
        G push origin 'HEAD:refs/heads/gh-pages'
        $published=$true
        Write-Host "Pages commit: $releaseCommit"
        $receipt.pagesCommit=$releaseCommit
    }finally{Pop-Location}
    $stage='verify-public-pages'
    $ready=$false
    for($i=0;$i -lt 12;$i++){
        try{
            $liveReceipt=Invoke-RestMethod -Uri ($url+'deployment.json?hotfix='+[Guid]::NewGuid().ToString('N')) -TimeoutSec 15
            Assert-Receipt $liveReceipt $source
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
    $receipt.source=$source
    $receipt.deployed=$true
    $receipt.releaseSafety='PASS'
    $receipt.preciseBlocker=$null
    Save-Receipt
    Write-Host 'Formal acceptance: false. Founder waived database backup and recovery.'
}catch{
    $receipt.preciseBlocker=('Release stopped at '+$stage+'; inspect local console. Do not rerun blindly.')
    Save-Receipt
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
