"""Read-only Alpha database backup and isolated restore, followed by exact UPL migration gate."""
import argparse, hashlib, json, os, pathlib, re, secrets, shutil, socket, subprocess, sys, urllib.request, zipfile, datetime, urllib.parse
P=pathlib.Path
ap=argparse.ArgumentParser()
ap.add_argument("--source",required=True)
a=ap.parse_args()
src=P(a.source).resolve()
sha="5e55822d75cc91d06f65c58e8e698d24e45e5e6f"
repo="NFF98/ifwee-test-reports"
root=P(os.environ["LOCALAPPDATA"])/"IFWEE"/"Final100-Postgres17"
run=root/("upl-live-backup-"+datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S%f")+"-"+str(os.getpid()))
run.mkdir(parents=True)
env=os.environ.copy()
for k in list(env):
    if k.startswith("PG"): env.pop(k)
env.update(PGCONNECT_TIMEOUT="5",PGSSLMODE="disable",PGCLIENTENCODING="UTF8",PGPASSWORD=secrets.token_hex(32))
receipt={"kind":"upl-live-backup-gate","source":sha,"steps":[],"status":"BLOCKED","liveBackup":"NOT RUN","liveRestore":"NOT RUN","liveDeployment":"NOT RUN","formalAcceptance":False}
stage="preflight"
started=False
private=False
def gh(*args):
    return subprocess.run(["gh",*args],check=True,capture_output=True,text=True,encoding="utf-8").stdout.strip()
def native(tag,exe,args,timeout=180):
    global stage
    stage=tag
    print("SQL gate:",tag,flush=True)
    log=run/(tag+".log")
    with log.open("wb") as out:
        p=subprocess.run([str(exe),*map(str,args)],cwd=src,env=env,stdin=subprocess.DEVNULL,stdout=out,stderr=subprocess.STDOUT,timeout=timeout)
    if p.returncode:
        lines=log.read_text(encoding="utf-8",errors="replace").splitlines()
        receipt["diagnostics"]=[x[:400] for x in lines if re.search(r"\b(ERROR|FATAL|PANIC):",x,re.I) and not re.search(r"password|secret|token|credential|eyJ|postgresql://",x,re.I)][-8:]
        raise RuntimeError("NATIVE_EXIT_"+str(p.returncode))
    receipt["steps"].append(tag)
def sql(tag,db,path):
    native(tag,psql,["-X","-w","-h","127.0.0.1","-p",port,"-U","ifwee_local","-d",db,"-v","ON_ERROR_STOP=1","-f",path])
def inline(tag,db,code):
    p=run/(tag+".sql")
    p.write_text(code,encoding="utf-8")
    sql(tag,db,p)
try:
    private=gh("repo","view",repo,"--json","visibility","--jq",".visibility")=="PRIVATE"
    if not private: raise RuntimeError("PRIVATE_REPO_REQUIRED")
    if subprocess.check_output(["git","-C",str(src),"rev-parse","HEAD"],text=True).strip()!=sha: raise RuntimeError("SOURCE_MISMATCH")
    if subprocess.check_output(["git","-C",str(src),"status","--porcelain","--untracked-files=no"],text=True).strip(): raise RuntimeError("SOURCE_DIRTY")
    stage="authorized-alpha-connection"
    ref="qrvevcevnadlbytapakx"
    liveenv=env.copy()
    url=next((os.environ[k] for k in ("IFWEE_ALPHA_DB_URL","ALPHA_DATABASE_URL","SUPABASE_DB_URL","DATABASE_URL") if os.environ.get(k)),None)
    if url:
        parsed=urllib.parse.urlsplit(url)
        if parsed.scheme not in ("postgres","postgresql"): raise RuntimeError("ALPHA_CONNECTION_SCHEME")
        host=parsed.hostname or ""
        user=urllib.parse.unquote(parsed.username or "")
        password=urllib.parse.unquote(parsed.password or "")
        port_live=parsed.port or 5432
        db=urllib.parse.unquote(parsed.path.lstrip("/"))
    else:
        host=os.environ.get("PGHOST","")
        user=os.environ.get("PGUSER","")
        password=os.environ.get("PGPASSWORD","")
        port_live=int(os.environ.get("PGPORT","5432"))
        db=os.environ.get("PGDATABASE","postgres")
    direct=host==f"db.{ref}.supabase.co" and user=="postgres"
    pooled=host.endswith(".pooler.supabase.com") and user==f"postgres.{ref}"
    if not ((direct or pooled) and port_live==5432 and db=="postgres"):
        raise RuntimeError("AUTHORIZED_ALPHA_SESSION_CONNECTION_REQUIRED")
    liveenv.update(PGHOST=host,PGPORT=str(port_live),PGUSER=user,PGDATABASE=db,PGSSLMODE="require",PGOPTIONS="-c default_transaction_read_only=on -c lock_timeout=5000",PGPASSWORD=password)
    stage="verified-postgres-tools"
    archive=root/"postgresql-17.12-2-windows-x64-binaries.zip"
    with archive.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!="520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91":
            raise RuntimeError("ARCHIVE_HASH_MISMATCH")
    # Reuse binaries from the successful isolated gate; no second extraction.
    candidates=[p/"pgsql"/"bin" for p in root.glob("p1324-*")]
    required=("postgres.exe","initdb.exe","pg_ctl.exe","psql.exe","pg_dump.exe","pg_restore.exe","pg_dumpall.exe")
    bin=next((p for p in candidates if all((p/n).is_file() for n in required)),None)
    if bin is None: raise RuntimeError("VERIFIED_POSTGRES_TOOLS_MISSING")
    psql=bin/"psql.exe"; ctl=bin/"pg_ctl.exe"; data=run/"data"
    def live(tag,exe,args,timeout=900):
        global stage
        stage=tag
        print("Live read-only:",tag,flush=True)
        with (run/(tag+".log")).open("wb") as out:
            result=subprocess.run([str(exe),*map(str,args)],cwd=src,env=liveenv,stdin=subprocess.DEVNULL,stdout=out,stderr=subprocess.STDOUT,timeout=timeout)
        if result.returncode: raise RuntimeError("LIVE_NATIVE_EXIT_"+str(result.returncode))
        receipt["steps"].append(tag)
    live("live-preconditions",psql,["-X","-w","-At","-v","ON_ERROR_STOP=1","-c","select case when not exists(select from storage.objects) and not exists(select from storage.buckets) and to_regclass('ifwee_private.upl_preview_profile') is null and to_regprocedure('public.ifwee_cooperation_snapshot(uuid,uuid)') is not null then 'ALPHA_BASELINE_READY' else 'ALPHA_BASELINE_MISMATCH' end"])
    if (run/"live-preconditions.log").read_text(encoding="utf-8").strip()!="ALPHA_BASELINE_READY":
        raise RuntimeError("ALPHA_BASELINE_OR_STORAGE_MISMATCH")
    dump=run/"actual-alpha.dump"
    roles=run/"actual-alpha-roles.sql"
    live("actual-backup",bin/"pg_dump.exe",["-w","-Fc","--lock-wait-timeout=5000","-f",dump])
    live("actual-roles",bin/"pg_dumpall.exe",["-w","--roles-only","--no-role-passwords","-f",roles])
    if not dump.stat().st_size or not roles.stat().st_size: raise RuntimeError("EMPTY_BACKUP")
    receipt["backupFiles"]=[]
    for file in (dump,roles):
        with file.open("rb") as f: digest=hashlib.file_digest(f,"sha256").hexdigest()
        receipt["backupFiles"].append({"name":file.name,"sha256":digest,"bytes":file.stat().st_size})
    receipt["liveBackup"]="PASS"
    # No backup payload, roles SQL, credentials or raw logs are uploaded.
    pw=run/"init-password.txt";pw.write_text(env["PGPASSWORD"]+"\n",encoding="ascii")
    try: native("initdb",bin/"initdb.exe",["-D",data,"-U","ifwee_local","-A","scram-sha-256","--encoding=UTF8","--locale=C","--pwfile",pw])
    finally: pw.unlink(missing_ok=True)
    with socket.socket() as sock: sock.bind(("127.0.0.1",0));port=str(sock.getsockname()[1])
    started=True
    native("start-local",ctl,["-D",data,"-l",run/"postgres.log","-o",f"-h 127.0.0.1 -p {port} -c wal_level=logical","-w","-t","30","start"],60)
    inline("create-restore","postgres","create database ifwee_restore;")
    db="ifwee_restore"
    sql("restore-roles","postgres",roles)
    native("actual-restore",bin/"pg_restore.exe",["-w","-h","127.0.0.1","-p",port,"-U","ifwee_local","-d",db,"--exit-on-error","--single-transaction",dump],900)
    receipt["liveRestore"]="PASS"
    for path in [
        "supabase/migrations/20261215070000_alpha14_upl.sql",
        "supabase/migrations/20261215120000_alpha14_upl_review.sql",
        "supabase/migrations/20261215130000_alpha14_upl_cutover.sql",
        "supabase/sql/alpha14-upl-runtime-transition.draft.sql",
    ]: sql(P(path).stem,db,src/path)
    inline("generation-and-privileges",db,"""
do $$
declare e bigint; e3 bigint; e2 bigint; role_name text; sig text;
begin
 select epoch into strict e from ifwee_private.upl_preview_profile where singleton and runtime_generation=2;
 e3:=ifwee_private.upl_switch_runtime_generation(2,3,e);
 if e3<>e+1 then raise exception 'GEN3_EPOCH';end if;
 if not exists(select from public.ifwee_upl_profile_notice where singleton and epoch=e3) then raise exception 'GEN3_NOTICE';end if;
 begin
  perform ifwee_private.upl_switch_runtime_generation(3,2,e);
  raise exception 'STALE_EPOCH_ACCEPTED';
 exception when serialization_failure then null;end;
 e2:=ifwee_private.upl_switch_runtime_generation(3,2,e3);
 if e2<>e3+1 or not exists(select from public.ifwee_upl_profile_notice where singleton and epoch=e2) then raise exception 'GEN2_EPOCH';end if;
 foreach role_name in array array['anon','authenticated'] loop
  foreach sig in array array['public.ifwee_upl_runtime_call(text,jsonb,uuid,bigint,bigint)','public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)'] loop
   if has_function_privilege(role_name,sig,'EXECUTE') then raise exception 'UNAUTHORIZED_GATEWAY';end if;
  end loop;
 end loop;
 if not has_function_privilege('service_role','public.ifwee_upl_runtime_call(text,jsonb,uuid,bigint,bigint)','EXECUTE') or not has_function_privilege('service_role','public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)','EXECUTE') then raise exception 'SERVICE_GATEWAY_MISSING';end if;
 if has_function_privilege('authenticated','public.ifwee_list_messages(uuid,bigint,integer)','EXECUTE') then raise exception 'LEGACY_CHAT_OPEN';end if;
 if has_function_privilege('anon','public.ifwee_upl_chat_list_v2(uuid,uuid,bigint,integer,uuid)','EXECUTE') then raise exception 'ANON_CHAT_OPEN';end if;
 if exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('messages','ifwee_cooperation_events')) then raise exception 'LEGACY_CDC_OPEN';end if;
end $$;
""")
    receipt["status"]="PASS"
except Exception as exc:
    receipt["failedStage"]=stage
    receipt["error"]=type(exc).__name__
    receipt["errno"]=getattr(exc,"errno",None)
    receipt["winerror"]=getattr(exc,"winerror",None)
    if isinstance(exc,RuntimeError) and re.fullmatch(r"[A-Z0-9_]+(?:\.exe)?",str(exc)):
        receipt["reason"]=str(exc)
    if isinstance(exc,OSError):
        # Full paths and traceback stay local.
        import traceback
        (run/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    print("BLOCKED:",stage,type(exc).__name__,flush=True)
finally:
    if started and (data/"postmaster.pid").exists():
        try: native("stop-local",ctl,["-D",data,"-m","fast","-w","-t","30","stop"],60)
        except Exception: receipt["localStop"]="BLOCKED";receipt["status"]="BLOCKED"
    receipt["runId"]=run.name
    path=run/"receipt.json";path.write_text(json.dumps(receipt,ensure_ascii=True,indent=2),encoding="utf-8")
    if private:
        try:
            if gh("repo","view",repo,"--json","visibility","--jq",".visibility")=="PRIVATE":
                print(gh("issue","comment","1","-R",repo,"-F",str(path)),flush=True)
        except Exception: print("Private upload failed; receipt retained.",flush=True)
    print("Result:",receipt["status"],"Local evidence:",path,flush=True)
    if receipt.get("reason")=="AUTHORIZED_ALPHA_SESSION_CONNECTION_REQUIRED": print("No authorized Alpha session database connection in existing environment. No network/database changes.",flush=True)
sys.exit(0 if receipt["status"]=="PASS" else 1)
