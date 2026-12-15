"""UPL isolated PostgreSQL 17 migration / rollback gate. No live database access."""
import argparse, hashlib, json, os, pathlib, re, secrets, shutil, socket, subprocess, sys, urllib.request, zipfile, datetime
P=pathlib.Path
ap=argparse.ArgumentParser()
ap.add_argument("--source",required=True)
a=ap.parse_args()
src=P(a.source).resolve()
sha="5e55822d75cc91d06f65c58e8e698d24e45e5e6f"
repo="NFF98/ifwee-test-reports"
root=P(os.environ["LOCALAPPDATA"])/"IFWEE"/"Final100-Postgres17"
run=root/("upl-"+datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S%f")+"-"+str(os.getpid()))
run.mkdir(parents=True)
env=os.environ.copy()
for k in list(env):
    if k.startswith("PG"): env.pop(k)
env.update(PGCONNECT_TIMEOUT="5",PGSSLMODE="disable",PGCLIENTENCODING="UTF8",PGPASSWORD=secrets.token_hex(32))
receipt={"kind":"upl-local-sql-gate","source":sha,"steps":[],"status":"BLOCKED","liveBackup":"NOT RUN","liveDeployment":"NOT RUN","formalAcceptance":False}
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
    stage="postgres-archive"
    archive=root/"postgresql-17.12-2-windows-x64-binaries.zip"
    digest="520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91"
    def hashfile(p):
        with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
    if not archive.exists():
        print("Downloading pinned PostgreSQL archive",flush=True)
        url="https://get.enterprisedb.com/postgresql/postgresql-17.12-2-windows-x64-binaries.zip"
        tmp=run/"download.zip"
        with urllib.request.urlopen(url,timeout=60) as response,tmp.open("wb") as f: shutil.copyfileobj(response,f)
        if hashfile(tmp)!=digest: raise RuntimeError("ARCHIVE_HASH_MISMATCH")
        tmp.replace(archive)
    if hashfile(archive)!=digest: raise RuntimeError("ARCHIVE_HASH_MISMATCH")
    stage="postgres-extract"
    # Keep native program paths short and use Windows extended-length paths
    # when unpacking the verified archive. Do not unpack documentation,
    # installers or development files that the database runtime does not use.
    tools=root/("p"+str(os.getpid())+"-"+secrets.token_hex(3))
    tools.mkdir()
    destination=str(tools.resolve())
    if os.name=="nt":
        destination="\\\\?\\"+destination
    with zipfile.ZipFile(archive) as z:
        members=[m for m in z.infolist() if m.filename.replace("\\","/").startswith(("pgsql/bin/","pgsql/lib/","pgsql/share/"))]
        if not members: raise RuntimeError("POSTGRES_ARCHIVE_LAYOUT")
        for m in members:
            try:
                z.extract(m,destination)
            except OSError as exc:
                receipt["extractError"]={"errno":exc.errno,"winerror":getattr(exc,"winerror",None),"member":m.filename[:200],"memberLength":len(m.filename)}
                raise
    bin=tools/"pgsql"/"bin"
    for name in ("postgres.exe","initdb.exe","pg_ctl.exe","psql.exe","pg_dump.exe","pg_restore.exe"):
        if not (bin/name).is_file(): raise RuntimeError("POSTGRES_BINARY_MISSING_"+name)
    receipt["steps"].append("verified-postgres-extract")
    psql=bin/"psql.exe"; ctl=bin/"pg_ctl.exe"; data=run/"data"
    pw=run/"init-password.txt";pw.write_text(env["PGPASSWORD"]+"\n",encoding="ascii")
    try: native("initdb",bin/"initdb.exe",["-D",data,"-U","ifwee_local","-A","scram-sha-256","--encoding=UTF8","--locale=C","--pwfile",pw])
    finally: pw.unlink(missing_ok=True)
    with socket.socket() as sock: sock.bind(("127.0.0.1",0));port=str(sock.getsockname()[1])
    started=True
    native("start-local",ctl,["-D",data,"-l",run/"postgres.log","-o",f"-h 127.0.0.1 -p {port} -c wal_level=logical","-w","-t","30","start"],60)
    inline("create-baseline","postgres","create database ifwee_synthetic;")
    db="ifwee_synthetic"
    sql("auth-fixture",db,src/"tests/integration/postgres-auth-fixture.sql")
    inline("upl-auth-fixture",db,"""
alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz, add column is_anonymous boolean not null default false;
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
grant execute on function auth.jwt() to anon,authenticated;
create publication supabase_realtime;
""")
    baseline=[
        "supabase/sql/messenger-foundation.sql",
        "tests/integration/realtime-fixture.sql",
        "supabase/sql/messenger-messages.sql",
        "supabase/sql/runtime-persistence.sql",
        "supabase/sql/batch-registry.sql",
        "supabase/sql/chat-derived.sql",
        "supabase/sql/graph-factory-persistence.sql",
        "supabase/sql/graph-batch-queue.sql",
        "supabase/sql/typed-runtime-persistence.sql",
        "supabase/migrations/20261209134722_alpha_cooperation_proposals.sql",
        "supabase/migrations/20261209220456_alpha_cooperation_rounds.sql",
        "supabase/migrations/20261210050404_alpha12_discovery_registry.sql",
        "supabase/migrations/20261210061008_alpha12_approved_knowledge.sql",
        "supabase/migrations/20261213003312_alpha13_version_and_success.sql",
        "supabase/migrations/20261213003619_alpha13_analysis_consent.sql",
        "supabase/migrations/20261213005102_alpha13_participant_scope.sql",
        "supabase/migrations/20261213015134_alpha13_operator_knowledge.sql",
        "supabase/migrations/20261213053208_alpha13_withdrawal_version.sql",
        "supabase/migrations/20261213151807_alpha14_personal_transport.sql",
        "supabase/sql/alpha14-final100-scoped-discovery.draft.sql",
        "supabase/sql/alpha14-final100-function-publication.draft.sql",
        "supabase/sql/alpha14-cooperation-sync.draft.sql",
    ]
    for i,path in enumerate(baseline): sql("baseline-"+str(i)+"-"+P(path).stem,db,src/path)
    dump=run/"synthetic-before.dump"
    native("synthetic-backup",bin/"pg_dump.exe",["-w","-h","127.0.0.1","-p",port,"-U","ifwee_local","-d",db,"-Fc","-f",dump])
    inline("create-restore","postgres","create database ifwee_restore;")
    db="ifwee_restore"
    native("synthetic-restore",bin/"pg_restore.exe",["-w","-h","127.0.0.1","-p",port,"-U","ifwee_local","-d",db,"--exit-on-error","--single-transaction",dump])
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
sys.exit(0 if receipt["status"]=="PASS" else 1)
