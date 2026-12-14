$ErrorActionPreference='Stop'
$source=Join-Path $HOME 'ifwee-final100-codex'
$base='b5c1d33ea60272f270beb205a045712bdb481ce3'
$privateRepo='NFF98/ifwee-test-reports'
$root=Join-Path $env:LOCALAPPDATA 'IFWEE\Final100-Postgres17'
$run=Join-Path $root ('run-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')+'-'+$PID)
$zip=Join-Path $root 'postgresql-17.12-2-windows-x64-binaries.zip'
$url='https://get.enterprisedb.com/postgresql/postgresql-17.12-2-windows-x64-binaries.zip'
$expected='520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91'
$meta=[ordered]@{kind='final100-portable-postgres';reviewCommit='1c63ae0e011d4f2e3b978bd0581ebfd208699623';base=$base;environment='local PostgreSQL 17 with synthetic Auth/Realtime';download='NOT RUN';baseline='NOT RUN';syntheticRestore='NOT RUN';discoveryDDL='NOT RUN';functionDDL='NOT RUN';privileges='NOT RUN';liveBackup='NOT RUN';formalAcceptance=$false;steps=@();failedStep=$null;diagnostics=@()}
$started=$false
$pgPassword=$env:PGPASSWORD
$sslmode=$env:PGSSLMODE
$step='preflight'
[void](New-Item -ItemType Directory -Force -Path $run)
$log=Join-Path $run 'verification.log'
function Run-Native {
 param([string]$Exe,[string[]]$Arguments)
 $old=$ErrorActionPreference
 try {
  $ErrorActionPreference='Continue'
  & $Exe @Arguments 2>&1 | ForEach-Object { $_.ToString() } | Tee-Object -FilePath $log -Append | Out-Host
  $code=$LASTEXITCODE
 }finally{$ErrorActionPreference=$old}
 if($code -ne 0){throw "Native process failed at $step (exit $code)."}
}
# pg_ctl starts a persistent child. Do not put its native stdout in a
# PowerShell pipeline: on Windows an inherited pipe can keep the reader open.
function Run-PgCtl {
 param([string]$Ctl,[string]$ArgumentLine,[string]$Tag,[int]$Timeout=45)
 $out=Join-Path $run ($Tag+'.stdout.log')
 $err=Join-Path $run ($Tag+'.stderr.log')
 Write-Host "PostgreSQL: $Tag (maximum $Timeout seconds)"
 $p=Start-Process -FilePath $Ctl -ArgumentList $ArgumentLine -NoNewWindow -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
 if(!$p.WaitForExit($Timeout*1000)){
  if(!$p.HasExited){Stop-Process -Id $p.Id -ErrorAction SilentlyContinue}
  throw "pg_ctl timed out: $Tag"
 }
 $p.Refresh()
 $code=$p.ExitCode
 if(Test-Path -LiteralPath $out){Get-Content -LiteralPath $out|Tee-Object -FilePath $log -Append|Out-Host}
 if(Test-Path -LiteralPath $err){Get-Content -LiteralPath $err|Tee-Object -FilePath $log -Append|Out-Host}
 if($code -ne 0){throw "pg_ctl failed: $Tag (exit $code)"}
}
function SqlFile {
 param([string]$Db,[string]$File)
 if(!(Test-Path -LiteralPath $File -PathType Leaf)){throw 'Required SQL file missing.'}
 Run-Native $psql @('-X','-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d',$Db,'-v','ON_ERROR_STOP=1','-f',$File)
}
function SqlText {
 param([string]$Db,[string]$Sql)
 Run-Native $psql @('-X','-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d',$Db,'-v','ON_ERROR_STOP=1','-c',$Sql)
}
try{
 $vis=gh repo view $privateRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $vis -ne 'PRIVATE'){throw 'Private receipt destination required.'}
 $head=git -C $source rev-parse HEAD
 if($LASTEXITCODE -ne 0 -or $head -ne $base){throw 'Unexpected source baseline.'}
 $drafts=@(
  @{path='supabase/sql/alpha14-final100-scoped-discovery.draft.sql';sha='a2354895f666e3ca4795f16deac7a284accaa3ac3a25515f0bdba16788327d9e'},
  @{path='supabase/sql/alpha14-final100-function-publication.draft.sql';sha='1388f74f0483d0f2b9c3da5701aa70ab4bdc0ed99eda26f19698777e7379a0de'}
 )
 foreach($draft in $drafts){
  if((Get-FileHash -LiteralPath (Join-Path $source $draft.path) -Algorithm SHA256).Hash.ToLowerInvariant() -ne $draft.sha){throw 'Private reviewed SQL hash mismatch.'}
 }
 $step='download'
 if(!(Test-Path -LiteralPath $zip)){
  Write-Host 'Downloading official EDB PostgreSQL 17 portable archive; no Docker or installer.'
  $oldProgress=$ProgressPreference
  try{
   $ProgressPreference='SilentlyContinue'
   Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile ($zip+'.partial')
   if((Get-FileHash -LiteralPath ($zip+'.partial') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected){throw 'Vendor archive checksum mismatch.'}
   Move-Item -LiteralPath ($zip+'.partial') -Destination $zip
  }finally{$ProgressPreference=$oldProgress}
 }
 if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected){throw 'Cached archive checksum mismatch.'}
 $vendor=(Invoke-WebRequest -UseBasicParsing -Uri ($url+'.sha256')).Content
 if($vendor -is [byte[]]){$vendor=[Text.Encoding]::UTF8.GetString($vendor)}
 if(([string]$vendor).ToLowerInvariant() -notmatch [regex]::Escape($expected)){throw 'Official checksum sidecar did not agree with pinned digest.'}
 $meta.download='PASS'
 $step='cleanup-stalled-local'
 foreach($prior in (Get-ChildItem -LiteralPath $root -Directory -Filter 'run-*' -ErrorAction SilentlyContinue)){
  if($prior.FullName -eq $run){continue}
  $priorData=Join-Path $prior.FullName 'data'
  $pidFile=Join-Path $priorData 'postmaster.pid'
  $priorCtl=Join-Path $prior.FullName 'tools\pgsql\bin\pg_ctl.exe'
  $priorPostgres=Join-Path $prior.FullName 'tools\pgsql\bin\postgres.exe'
  if(!(Test-Path -LiteralPath $pidFile) -or !(Test-Path -LiteralPath $priorCtl)){continue}
  $first=Get-Content -LiteralPath $pidFile -TotalCount 1
  if($first -notmatch '^[1-9][0-9]* Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $run 'tools')
 $bin=Join-Path $run 'tools\pgsql\bin'
 $psql=Join-Path $bin 'psql.exe'
 $pgctl=Join-Path $bin 'pg_ctl.exe'
 $data=Join-Path $run 'data'
 $pwfile=Join-Path $run 'init-password.txt'
 $env:PGPASSWORD=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 $env:PGSSLMODE='disable'
 [IO.File]::WriteAllText($pwfile,$env:PGPASSWORD+[Environment]::NewLine,(New-Object Text.UTF8Encoding($false)))
 $step='initdb'
 try{Run-Native (Join-Path $bin 'initdb.exe') @('-D',$data,'-U','ifwee_local','-A','scram-sha-256','--encoding=UTF8','--locale=C','--pwfile',$pwfile)}
 finally{Remove-Item -LiteralPath $pwfile -Force -ErrorAction SilentlyContinue}
 $listener=New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback,0)
 $listener.Start()
 $port=$listener.LocalEndpoint.Port
 $listener.Stop()
 $step='start-local'
 $serverLog=Join-Path $run 'postgres.log'
 # Mark the isolated instance for cleanup even if pg_ctl times out.
 $started=$true
 $startArgs='-D "{0}" -l "{1}" -o "-h 127.0.0.1 -p {2} -c wal_level=logical" -w -t 30 start' -f $data,$serverLog,$port
 Run-PgCtl $pgctl $startArgs 'start-local' 45
 Write-Host 'PostgreSQL startup verified; applying baseline SQL.'
 $step='baseline'
 SqlText 'postgres' 'create database ifwee_synthetic;'
 $files=@(
  'tests/integration/postgres-auth-fixture.sql',
  'supabase/sql/messenger-foundation.sql',
  'tests/integration/realtime-fixture.sql',
  'supabase/sql/messenger-messages.sql',
  'supabase/sql/runtime-persistence.sql',
  'supabase/sql/batch-registry.sql',
  'supabase/sql/chat-derived.sql',
  'supabase/sql/graph-factory-persistence.sql',
  'supabase/sql/graph-batch-queue.sql',
  'supabase/sql/typed-runtime-persistence.sql',
  'supabase/migrations/20261209134722_alpha_cooperation_proposals.sql',
  'supabase/migrations/20261209220456_alpha_cooperation_rounds.sql',
  'supabase/migrations/20261210050404_alpha12_discovery_registry.sql',
  'supabase/migrations/20261210061008_alpha12_approved_knowledge.sql',
  'supabase/migrations/20261213003312_alpha13_version_and_success.sql',
  'supabase/migrations/20261213003619_alpha13_analysis_consent.sql',
  'supabase/migrations/20261213005102_alpha13_participant_scope.sql',
  'supabase/migrations/20261213015134_alpha13_operator_knowledge.sql',
  'supabase/migrations/20261213053208_alpha13_withdrawal_version.sql',
  'supabase/migrations/20261213151807_alpha14_personal_transport.sql'
 )
 foreach($f in $files){
  $step='baseline:'+ $f
  Write-Host "SQL: $f"
  git -C $source diff --quiet $base -- $f
  if($LASTEXITCODE -ne 0){throw 'Baseline fixture or SQL differs from reviewed source.'}
  if($f -match '20261213151807'){
   SqlText 'ifwee_synthetic' 'do $$ begin if not exists(select from pg_publication where pubname=''supabase_realtime'') then create publication supabase_realtime; end if; end $$;'
  }
  SqlFile 'ifwee_synthetic' (Join-Path $source $f)
  $meta.steps+=@($f)
 }
 $meta.baseline='PASS'
 $step='synthetic-backup-restore'
 Write-Host 'SQL: synthetic backup and restore'
 $dump=Join-Path $run 'synthetic-before.dump'
 Run-Native (Join-Path $bin 'pg_dump.exe') @('-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d','ifwee_synthetic','-Fc','-f',$dump)
 SqlText 'postgres' 'create database ifwee_restore;'
 Run-Native (Join-Path $bin 'pg_restore.exe') @('-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d','ifwee_restore','--exit-on-error','--single-transaction',$dump)
 $meta.syntheticRestore='PASS'
 $step='discovery-DDL'
 Write-Host 'SQL: Discovery migration'
 SqlFile 'ifwee_restore' (Join-Path $source $drafts[0].path)
 $meta.discoveryDDL='PASS'
 $step='function-DDL'
 Write-Host 'SQL: Graph/Typed migration'
 SqlFile 'ifwee_restore' (Join-Path $source $drafts[1].path)
 $meta.functionDDL='PASS'
 $step='privilege-check'
 Write-Host 'SQL: privilege checks'
 $check=@'
do $$
declare r text; f text; t text;
begin
 foreach r in array array['anon','authenticated'] loop
  foreach f in array array['public.ifwee_factory_discovery(uuid,text,uuid,jsonb)','public.ifwee_factory_function(uuid,text,uuid,jsonb)','public.ifwee_cooperation_round(uuid,text,jsonb)','public.ifwee_typed_runtime(uuid,text,jsonb)'] loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Unexpected EXECUTE: % %',r,f; end if;
  end loop;
 end loop;
 foreach r in array array['anon','authenticated','service_role'] loop
  foreach t in array array['discovery_factory_authorities','factory_qa_scopes','discovery_factory_submissions','discovery_factory_group_grants','function_factory_reviews'] loop
   if not exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='ifwee_private' and c.relname=t and c.relrowsecurity) then raise exception 'Missing RLS: %',t; end if;
   if has_table_privilege(r,'ifwee_private.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'Unexpected table privilege: % %',r,t; end if;
  end loop;
 end loop;
 foreach f in array array['public.ifwee_factory_discovery(uuid,text,uuid,jsonb)','public.ifwee_factory_function(uuid,text,uuid,jsonb)'] loop
  if not has_function_privilege('service_role',f,'EXECUTE') then raise exception 'Missing service EXECUTE: %',f; end if;
 end loop;
 begin
  perform public.ifwee_factory_discovery('00000000-0000-4000-8000-000000000001','approve','00000000-0000-4000-8000-000000000099','{}');
  raise exception 'Unauthorized discovery approval accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.ifwee_factory_function('00000000-0000-4000-8000-000000000001','typed','approve','00000000-0000-4000-8000-000000000099','{}');
  raise exception 'Unauthorized typed approval accepted';
 exception when insufficient_privilege then null;
 end;
end $$;
'@
 # Use a file rather than native inline SQL with complex quoting.
 $checkFile=Join-Path $run 'privilege-check.sql'
 [IO.File]::WriteAllText($checkFile,$check,(New-Object Text.UTF8Encoding($false)))
 SqlFile 'ifwee_restore' $checkFile
 $meta.privileges='PASS'
 $step='complete'
}catch{
 $meta.failedStep=$step
 Write-Warning $_.Exception.Message
 if(Test-Path -LiteralPath $log){
  $meta.diagnostics=@(Get-Content -LiteralPath $log -Tail 30 | Where-Object {$_ -match '(ERROR|FATAL|PANIC|error:|failed)' -and $_ -notmatch 'password|secret|token|credential|eyJ[A-Za-z0-9_-]{20,}'} | ForEach-Object {$_.Substring(0,[Math]::Min($_.Length,500))})
 }
}finally{
 if($started){
  try{
   if(Test-Path -LiteralPath (Join-Path $data 'postmaster.pid')){
    Run-PgCtl $pgctl ('-D "{0}" -m fast -w -t 30 stop' -f $data) 'stop-local' 45
   }
  }catch{Write-Warning 'Local database stop failed; local instance retained for manual recovery.'; $meta.localStop='BLOCKED'}
 }
 $env:PGPASSWORD=$pgPassword
 $env:PGSSLMODE=$sslmode
 $receipt=Join-Path $run 'receipt.json'
 [IO.File]::WriteAllText($receipt,($meta|ConvertTo-Json -Depth 12 -Compress),(New-Object Text.UTF8Encoding($false)))
 $vis=gh repo view $privateRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $vis -ne 'PRIVATE'){throw 'Private receipt upload blocked.'}
 gh issue comment 1 --repo $privateRepo --body-file $receipt
 if($LASTEXITCODE -ne 0){throw 'Private receipt upload failed.'}
 Write-Host "FINAL100 LOCAL SQL: baseline=$($meta.baseline), restore=$($meta.syntheticRestore), discovery=$($meta.discoveryDDL), function=$($meta.functionDDL), privileges=$($meta.privileges), failedStep=$($meta.failedStep)"
 Write-Host 'Synthetic local DB only. No live backup, SQL, product acceptance, candidate approval or deployment performed.'
}
){continue}
  $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$first" -ErrorAction SilentlyContinue
  if(!$proc -or $proc.ExecutablePath -ne $priorPostgres){continue}
  if(!$proc.CommandLine -or $proc.CommandLine.Replace('/','\').IndexOf($priorData,[StringComparison]::OrdinalIgnoreCase) -lt 0){continue}
  # Only an older IFWEE isolated loopback cluster can reach this line.
  Write-Host "Stopping interrupted IFWEE local cluster $($prior.Name)"
  Run-PgCtl $priorCtl ('-D "{0}" -m fast -w -t 30 stop' -f $priorData) ('cleanup-'+$prior.Name) 45
 }
 $step='extract'
 Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $run 'tools')
 $bin=Join-Path $run 'tools\pgsql\bin'
 $psql=Join-Path $bin 'psql.exe'
 $pgctl=Join-Path $bin 'pg_ctl.exe'
 $data=Join-Path $run 'data'
 $pwfile=Join-Path $run 'init-password.txt'
 $env:PGPASSWORD=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 $env:PGSSLMODE='disable'
 [IO.File]::WriteAllText($pwfile,$env:PGPASSWORD+[Environment]::NewLine,(New-Object Text.UTF8Encoding($false)))
 $step='initdb'
 try{Run-Native (Join-Path $bin 'initdb.exe') @('-D',$data,'-U','ifwee_local','-A','scram-sha-256','--encoding=UTF8','--locale=C','--pwfile',$pwfile)}
 finally{Remove-Item -LiteralPath $pwfile -Force -ErrorAction SilentlyContinue}
 $listener=New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback,0)
 $listener.Start()
 $port=$listener.LocalEndpoint.Port
 $listener.Stop()
 $step='start-local'
 $serverLog=Join-Path $run 'postgres.log'
 # Mark the isolated instance for cleanup even if pg_ctl times out.
 $started=$true
 $startArgs='-D "{0}" -l "{1}" -o "-h 127.0.0.1 -p {2} -c wal_level=logical" -w -t 30 start' -f $data,$serverLog,$port
 Run-PgCtl $pgctl $startArgs 'start-local' 45
 Write-Host 'PostgreSQL startup verified; applying baseline SQL.'
 $step='baseline'
 SqlText 'postgres' 'create database ifwee_synthetic;'
 $files=@(
  'tests/integration/postgres-auth-fixture.sql',
  'supabase/sql/messenger-foundation.sql',
  'tests/integration/realtime-fixture.sql',
  'supabase/sql/messenger-messages.sql',
  'supabase/sql/runtime-persistence.sql',
  'supabase/sql/batch-registry.sql',
  'supabase/sql/chat-derived.sql',
  'supabase/sql/graph-factory-persistence.sql',
  'supabase/sql/graph-batch-queue.sql',
  'supabase/sql/typed-runtime-persistence.sql',
  'supabase/migrations/20261209134722_alpha_cooperation_proposals.sql',
  'supabase/migrations/20261209220456_alpha_cooperation_rounds.sql',
  'supabase/migrations/20261210050404_alpha12_discovery_registry.sql',
  'supabase/migrations/20261210061008_alpha12_approved_knowledge.sql',
  'supabase/migrations/20261213003312_alpha13_version_and_success.sql',
  'supabase/migrations/20261213003619_alpha13_analysis_consent.sql',
  'supabase/migrations/20261213005102_alpha13_participant_scope.sql',
  'supabase/migrations/20261213015134_alpha13_operator_knowledge.sql',
  'supabase/migrations/20261213053208_alpha13_withdrawal_version.sql',
  'supabase/migrations/20261213151807_alpha14_personal_transport.sql'
 )
 foreach($f in $files){
  $step='baseline:'+ $f
  Write-Host "SQL: $f"
  git -C $source diff --quiet $base -- $f
  if($LASTEXITCODE -ne 0){throw 'Baseline fixture or SQL differs from reviewed source.'}
  if($f -match '20261213151807'){
   SqlText 'ifwee_synthetic' 'do $$ begin if not exists(select from pg_publication where pubname=''supabase_realtime'') then create publication supabase_realtime; end if; end $$;'
  }
  SqlFile 'ifwee_synthetic' (Join-Path $source $f)
  $meta.steps+=@($f)
 }
 $meta.baseline='PASS'
 $step='synthetic-backup-restore'
 Write-Host 'SQL: synthetic backup and restore'
 $dump=Join-Path $run 'synthetic-before.dump'
 Run-Native (Join-Path $bin 'pg_dump.exe') @('-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d','ifwee_synthetic','-Fc','-f',$dump)
 SqlText 'postgres' 'create database ifwee_restore;'
 Run-Native (Join-Path $bin 'pg_restore.exe') @('-w','-h','127.0.0.1','-p',"$port",'-U','ifwee_local','-d','ifwee_restore','--exit-on-error','--single-transaction',$dump)
 $meta.syntheticRestore='PASS'
 $step='discovery-DDL'
 Write-Host 'SQL: Discovery migration'
 SqlFile 'ifwee_restore' (Join-Path $source $drafts[0].path)
 $meta.discoveryDDL='PASS'
 $step='function-DDL'
 Write-Host 'SQL: Graph/Typed migration'
 SqlFile 'ifwee_restore' (Join-Path $source $drafts[1].path)
 $meta.functionDDL='PASS'
 $step='privilege-check'
 Write-Host 'SQL: privilege checks'
 $check=@'
do $$
declare r text; f text; t text;
begin
 foreach r in array array['anon','authenticated'] loop
  foreach f in array array['public.ifwee_factory_discovery(uuid,text,uuid,jsonb)','public.ifwee_factory_function(uuid,text,uuid,jsonb)','public.ifwee_cooperation_round(uuid,text,jsonb)','public.ifwee_typed_runtime(uuid,text,jsonb)'] loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Unexpected EXECUTE: % %',r,f; end if;
  end loop;
 end loop;
 foreach r in array array['anon','authenticated','service_role'] loop
  foreach t in array array['discovery_factory_authorities','factory_qa_scopes','discovery_factory_submissions','discovery_factory_group_grants','function_factory_reviews'] loop
   if not exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='ifwee_private' and c.relname=t and c.relrowsecurity) then raise exception 'Missing RLS: %',t; end if;
   if has_table_privilege(r,'ifwee_private.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'Unexpected table privilege: % %',r,t; end if;
  end loop;
 end loop;
 foreach f in array array['public.ifwee_factory_discovery(uuid,text,uuid,jsonb)','public.ifwee_factory_function(uuid,text,uuid,jsonb)'] loop
  if not has_function_privilege('service_role',f,'EXECUTE') then raise exception 'Missing service EXECUTE: %',f; end if;
 end loop;
 begin
  perform public.ifwee_factory_discovery('00000000-0000-4000-8000-000000000001','approve','00000000-0000-4000-8000-000000000099','{}');
  raise exception 'Unauthorized discovery approval accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.ifwee_factory_function('00000000-0000-4000-8000-000000000001','typed','approve','00000000-0000-4000-8000-000000000099','{}');
  raise exception 'Unauthorized typed approval accepted';
 exception when insufficient_privilege then null;
 end;
end $$;
'@
 # Use a file rather than native inline SQL with complex quoting.
 $checkFile=Join-Path $run 'privilege-check.sql'
 [IO.File]::WriteAllText($checkFile,$check,(New-Object Text.UTF8Encoding($false)))
 SqlFile 'ifwee_restore' $checkFile
 $meta.privileges='PASS'
 $step='complete'
}catch{
 $meta.failedStep=$step
 Write-Warning $_.Exception.Message
 if(Test-Path -LiteralPath $log){
  $meta.diagnostics=@(Get-Content -LiteralPath $log -Tail 30 | Where-Object {$_ -match '(ERROR|FATAL|PANIC|error:|failed)' -and $_ -notmatch 'password|secret|token|credential|eyJ[A-Za-z0-9_-]{20,}'} | ForEach-Object {$_.Substring(0,[Math]::Min($_.Length,500))})
 }
}finally{
 if($started){
  try{
   if(Test-Path -LiteralPath (Join-Path $data 'postmaster.pid')){
    Run-PgCtl $pgctl ('-D "{0}" -m fast -w -t 30 stop' -f $data) 'stop-local' 45
   }
  }catch{Write-Warning 'Local database stop failed; local instance retained for manual recovery.'; $meta.localStop='BLOCKED'}
 }
 $env:PGPASSWORD=$pgPassword
 $env:PGSSLMODE=$sslmode
 $receipt=Join-Path $run 'receipt.json'
 [IO.File]::WriteAllText($receipt,($meta|ConvertTo-Json -Depth 12 -Compress),(New-Object Text.UTF8Encoding($false)))
 $vis=gh repo view $privateRepo --json visibility --jq .visibility
 if($LASTEXITCODE -ne 0 -or $vis -ne 'PRIVATE'){throw 'Private receipt upload blocked.'}
 gh issue comment 1 --repo $privateRepo --body-file $receipt
 if($LASTEXITCODE -ne 0){throw 'Private receipt upload failed.'}
 Write-Host "FINAL100 LOCAL SQL: baseline=$($meta.baseline), restore=$($meta.syntheticRestore), discovery=$($meta.discoveryDDL), function=$($meta.functionDDL), privileges=$($meta.privileges), failedStep=$($meta.failedStep)"
 Write-Host 'Synthetic local DB only. No live backup, SQL, product acceptance, candidate approval or deployment performed.'
}
