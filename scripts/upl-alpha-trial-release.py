"""Founder-authorized Alpha-only UPL trial release. Actual backup expressly waived.
No production, no Codex, no database reset, no force-push. Keep local artifacts.
"""
import argparse, datetime, hashlib, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.request, urllib.error
P=pathlib.Path
ap=argparse.ArgumentParser()
ap.add_argument("--repo",required=True)
ap.add_argument("--source",required=True)
a=ap.parse_args()
repo=P(a.repo).resolve(); src=P(a.source).resolve()
candidate="5e55822d75cc91d06f65c58e8e698d24e45e5e6f"
fallback="84e16d63f191222921f82359ef76233433fc2bd6"
stock="82db11f2829b41a5695c77fdfc541b0e2ca0d687"
verifier="caf9c063167757395abeccf5d2f64a27ead3c612"
project="qrvevcevnadlbytapakx"; origin="https://"+project+".supabase.co"
reportrepo="NFF98/ifwee-test-reports"
pagesrepo="https://github.com/NFF98/ifwee-alpha-preview.git"
oldpages="72b68925308711379cde7cadc40e48fa17df3e15"
url="https://nff98.github.io/ifwee-alpha-preview/"
run=P.home()/"ifwee-upl-runs"/("upl-release-"+datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S%f")+"-"+str(os.getpid()))
run.mkdir(parents=True)
env=os.environ.copy()
env.update(GH_PROMPT_DISABLED="1",GIT_TERMINAL_PROMPT="0",CI="true",SUPABASE_YES="1",PYTHONUTF8="1")
receipt={"kind":"upl-alpha-trial-release","source":candidate,"project":project,"actualLiveBackup":"WAIVED_BY_FOUNDER","isolatedSqlEvidence":"7738497578","formalAcceptance":False,"deployed":False,"releaseSafety":"BLOCKED","steps":[],"original100":{"PASS":0,"FAIL":0,"BLOCKED":0,"NOT RUN":100},"full352":{"PASS":0,"FAIL":0,"BLOCKED":0,"NOT RUN":352}}
stage="preflight"; private=False; maintenance=False; schema=False; pages_pushed=False; generation=0; seq=0
class Blocked(Exception): pass
def run_cmd(tag,args,cwd=repo,timeout=240,extra=None,mark=True):
    global stage,seq
    stage=tag;seq+=1
    print("Release:",tag,flush=True)
    command=list(map(str,args))
    if command[0].lower().endswith(".cmd"):
        # All CLI arguments and local paths are fixed or validated. Never put credentials on command line.
        if any(re.search(r'[&|<>^%\r\n]',x) for x in command): raise Blocked("UNSAFE_CMD_ARGUMENT")
        command=[os.environ["ComSpec"],"/d","/s","/c",subprocess.list2cmdline(command)]
    log=run/(str(seq)+"-"+tag+".log")
    with log.open("wb") as out:
        p=subprocess.run(command,cwd=cwd,env={**env,**(extra or {})},stdin=subprocess.DEVNULL,stdout=out,stderr=subprocess.STDOUT,timeout=timeout)
    output=log.read_text(encoding="utf-8",errors="replace")
    if p.returncode: raise Blocked("EXIT_"+str(p.returncode))
    if mark: receipt["steps"].append(tag)
    return output.strip()
def git(tag,*args,cwd=repo,timeout=240):
    return run_cmd(tag,["git","-c","credential.helper=","-c","credential.helper=!gh auth git-credential",*args],cwd,timeout)
def gh(tag,*args):
    return run_cmd(tag,["gh",*args])
def cli(tag,*args,cwd=src,timeout=240):
    return run_cmd(tag,["npx.cmd","--yes","supabase@3.6.0",*args],cwd,timeout)
def fetch_json(uri):
    req=urllib.request.Request(uri,headers={"Cache-Control":"no-cache","User-Agent":"IFWEE Alpha release verifier"})
    with urllib.request.urlopen(req,timeout=15) as r: return json.load(r)
def extract_json(text):
    dec=json.JSONDecoder()
    for i,c in enumerate(text):
        if c in "[{":
            try:
                value,_=dec.raw_decode(text[i:])
                if isinstance(value,(list,dict)): return value
            except ValueError: pass
    raise Blocked("CLI_JSON_MISSING")
def edge(tag):
    data=extract_json(cli(tag,"functions","list","--project-ref",project,"-o","json"))
    items=data if isinstance(data,list) else data.get("functions",[])
    item=next((x for x in items if x.get("slug")=="ifwee-runtime"),None)
    if not item or item.get("status")!="ACTIVE" or item.get("verify_jwt") is not True: raise Blocked("EDGE_JWT_OR_STATUS")
    return item
def query(tag,sql,read=False):
    file=run/(tag+".sql");file.write_text(sql,encoding="utf-8")
    flags=[*target,"--file",str(file),"-o","json"]
    if read and read_only: flags.append("--read-only")
    return cli(tag,"db","query",*flags,timeout=300)
def dbstate(tag):
    return query(tag,"select case when to_regclass('ifwee_private.upl_preview_profile') is null then 'STOCK_SCHEMA' else 'UPL_SCHEMA' end as schema_state;",True)
def deploy(tag,work):
    cli(tag,"functions","deploy","ifwee-runtime","--project-ref",project,"--use-api",cwd=work,timeout=600)
    x=edge(tag+"-verified")
    receipt["edgeVersion"]=x["version"];receipt["edgeHash"]=x.get("ezbr_sha256")
    return x
def anon_denied():
    req=urllib.request.Request(origin+"/functions/v1/ifwee-runtime",data=b'{"action":"cooperation_list"}',headers={"apikey":key,"Content-Type":"application/json"},method="POST")
    try:
        with urllib.request.urlopen(req,timeout=15): pass
    except urllib.error.HTTPError as ex:
        if ex.code in (401,403): return
    raise Blocked("ANONYMOUS_NOT_DENIED")
def save():
    (run/"receipt.json").write_text(json.dumps(receipt,ensure_ascii=True,indent=2),encoding="utf-8")
def gate(tag):
    # Independent browser gate, real isolated QA accounts, not the formal 352.
    args=["powershell.exe","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",str(verify/"scripts/alpha14-personal-acceptance.ps1"),"-GateOnly","-NoOpen","-ReleaseSha",candidate]
    run_cmd(tag,args,verify,timeout=720)
def switch(tag,from_gen,to_gen):
    return query(tag,f"""do $$
declare e bigint; n bigint;
begin
 select epoch into strict e from ifwee_private.upl_preview_profile where singleton and runtime_generation={from_gen};
 n:=ifwee_private.upl_switch_runtime_generation({from_gen},{to_gen},e);
 if n<>e+1 or not exists(select from public.ifwee_upl_profile_notice where singleton and epoch=n) then raise exception 'UPL_SWITCH_VERIFY';end if;
end $$;""")
try:
    private=gh("private-destination","repo","view",reportrepo,"--json","visibility","--jq",".visibility")=="PRIVATE"
    if not private: raise Blocked("PRIVATE_REPO_REQUIRED")
    if git("candidate-pin","rev-parse","HEAD",cwd=src)!=candidate: raise Blocked("SOURCE_MISMATCH")
    if git("source-clean","status","--porcelain","--untracked-files=no",cwd=src): raise Blocked("SOURCE_DIRTY")
    if git("origin-pin","remote","get-url","origin") not in ("https://github.com/NFF98/ifwee.git","https://github.com/NFF98/ifwee","git@github.com:NFF98/ifwee.git"): raise Blocked("REPO_MISMATCH")
    evidence=json.loads(gh("local-sql-evidence","api","repos/NFF98/ifwee-test-reports/issues/comments/7738497578"))
    e=json.loads(evidence["body"])
    if e.get("source")!=candidate or e.get("status")!="PASS" or "generation-and-privileges" not in e.get("steps",[]): raise Blocked("LOCAL_SQL_EVIDENCE_MISSING")
    git("fetch-verifier","fetch","origin","test/native-first-upl-pipeline")
    v2=run/"generation2"; old=run/"stock"; verify=run/"verifier"; pages=run/"pages"; hold=run/"maintenance"
    git("prepare-generation2","worktree","add","--detach",v2,fallback,cwd=src)
    git("prepare-stock","worktree","add","--detach",old,stock,cwd=src)
    git("prepare-independent-verifier","worktree","add","--detach",verify,verifier)
    if git("browser-generation-identity","diff","--name-only",fallback,candidate,"--","apps/web",cwd=src): raise Blocked("BROWSER_GENERATION_MISMATCH")
    if not (repo/"node_modules"/"@playwright"/"test"/"cli.js").is_file(): raise Blocked("VERIFIER_DEPENDENCIES_MISSING")
    # Directory junction avoids installing packages or writing into candidate sources.
    subprocess.run([os.environ["ComSpec"],"/d","/c","mklink","/J",str(verify/"node_modules"),str(repo/"node_modules")],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    if not (P(os.environ["LOCALAPPDATA"])/"IFWEE"/"Alpha13-full-product-private"/"accounts.env").is_file(): raise Blocked("QA_POOL_MISSING")
    run_cmd("verify-list-only",["powershell.exe","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",str(verify/"scripts/alpha14-personal-acceptance.ps1"),"-ListOnly","-NoOpen","-ReleaseSha",candidate],verify,timeout=180)
    initial=edge("current-edge")
    if initial["version"]!=8 or initial.get("ezbr_sha256")!="96d692bfd84994ebfa284714fbb29165e3bc7816a17f1bea524eb122c4c440a8": raise Blocked("LIVE_EDGE_CHANGED")
    receipt["previousEdgeVersion"]=initial["version"];receipt["previousEdgeHash"]=initial["ezbr_sha256"]
    helptext=cli("db-query-capability","db","query","--help")
    # Select explicit project targeting only. Never infer a linked project.
    if "--project-ref" in helptext: target=["--project-ref",project]
    elif "--remote" in helptext: target=["--remote="+project]
    else: raise Blocked("EXPLICIT_DB_PROJECT_FLAG_UNAVAILABLE")
    if "--file" not in helptext: raise Blocked("DB_QUERY_FILE_UNAVAILABLE")
    read_only="--read-only" in helptext
    ready=query("database-preconditions","select case when to_regclass('ifwee_private.upl_preview_profile') is null and to_regprocedure('public.ifwee_cooperation_snapshot(uuid,uuid)') is not null and not exists(select from supabase_migrations.schema_migrations where version in ('20261215070000','20261215120000','20261215130000')) then 'ALPHA_READY' else 'ALPHA_CHANGED' end as result;",True)
    if "ALPHA_READY" not in ready: raise Blocked("LIVE_SCHEMA_CHANGED")
    git("prepare-pages","clone","--single-branch","--branch","gh-pages",pagesrepo,pages,timeout=240)
    if git("previous-pages-pin","rev-parse","HEAD",cwd=pages)!=oldpages: raise Blocked("LIVE_PAGES_CHANGED")
    prior=json.loads((pages/"deployment.json").read_text(encoding="utf-8"))
    if prior.get("source")!=stock or prior.get("project")!=project or prior.get("formalAcceptance") is not False: raise Blocked("LIVE_RECEIPT_MISMATCH")
    index=(pages/"index.html").read_text(encoding="utf-8")
    m=re.search(r'<script[^>]+src="/ifwee-alpha-preview/(assets/[^"]+\.js)"',index)
    if not m: raise Blocked("PUBLIC_ASSET_MISSING")
    js=(pages/m.group(1)).read_text(encoding="utf-8")
    keys=set(re.findall(r"sb_publishable_[A-Za-z0-9_-]+",js))
    if len(keys)!=1 or origin not in js: raise Blocked("PUBLIC_KEY_NOT_UNIQUE")
    key=keys.pop()
    run_cmd("typecheck-release",["npm.cmd","run","typecheck"],src,timeout=300)
    run_cmd("build-alpha-release",["node","scripts/build-alpha-release.mjs"],src,timeout=300,extra={"ALPHA_SUPABASE_URL":origin,"ALPHA_SUPABASE_PROJECT_REF":project,"ALPHA_SUPABASE_PUBLISHABLE_KEY":key,"ALPHA_PUBLIC_BASE":"/ifwee-alpha-preview/"})
    dist=src/"apps"/"web"/"dist-alpha"
    built=json.loads((dist/"deployment.json").read_text(encoding="utf-8"))
    if built!={"version":"alpha-1.4","source":candidate,"project":project,"base":"/ifwee-alpha-preview/","formalAcceptance":False}: raise Blocked("BUILD_RECEIPT_MISMATCH")
    # Assemble the public Pages commit before any live mutation; preserve old commit in local clone.
    git("prepare-pages-tree","rm","-r","--",".",cwd=pages)
    shutil.copytree(dist,pages,dirs_exist_ok=True)
    git("stage-pages","add","-A",cwd=pages)
    git("commit-pages","-c","user.name=IFWEE Release","-c","user.email=ifwee-release@users.noreply.github.com","commit","-m","Deploy Alpha 1.4 UPL trial "+candidate[:8],cwd=pages)
    receipt["pagesCommit"]=git("pin-pages-artifact","rev-parse","HEAD",cwd=pages)
    receipt["previousPagesCommit"]=oldpages
    # Prepare maintenance Edge, and promote the exact verified transition draft to a named migration.
    (hold/"supabase"/"functions"/"ifwee-runtime").mkdir(parents=True)
    shutil.copyfile(src/"supabase"/"config.toml",hold/"supabase"/"config.toml")
    (hold/"supabase"/"functions"/"ifwee-runtime"/"index.ts").write_text('Deno.serve(()=>new Response(JSON.stringify({error:"ALPHA_MAINTENANCE"}),{status:503,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}}));\n',encoding="utf-8")
    cli("name-transition-migration","migration","new","alpha14_upl_runtime_transition",cwd=hold)
    promoted=list((hold/"supabase"/"migrations").glob("*_alpha14_upl_runtime_transition.sql"))
    if len(promoted)!=1: raise Blocked("TRANSITION_MIGRATION_NAME")
    shutil.copyfile(src/"supabase/sql/alpha14-upl-runtime-transition.draft.sql",promoted[0])
    files=[src/"supabase/migrations"/n for n in ("20261215070000_alpha14_upl.sql","20261215120000_alpha14_upl_review.sql","20261215130000_alpha14_upl_cutover.sql")]+promoted
    receipt["migrations"]=[]
    statements=[]
    def literal(v): return "'"+v.replace("'","''")+"'"
    for f in files:
        raw=f.read_bytes(); body=raw.decode("utf-8")
        # Preserve statements; only outer transaction boundaries are replaced
        # by one atomic release transaction. No arbitrary draft or db push.
        body,n=re.subn(r"(?mi)^[ \t]*begin;[ \t]*\r?$","",body,count=1)
        if n!=1 or not re.search(r"(?i)\bcommit;\s*$",body): raise Blocked("MIGRATION_BOUNDARY")
        body=re.sub(r"(?i)\bcommit;\s*$","",body)
        version,name=f.stem.split("_",1)
        if not re.fullmatch(r"\d{14}",version): raise Blocked("MIGRATION_VERSION")
        receipt["migrations"].append({"version":version,"name":name,"sha256":hashlib.sha256(raw).hexdigest()})
        statements.append(body)
        statements.append("insert into supabase_migrations.schema_migrations(version,name,statements) values ("+literal(version)+","+literal(name)+",array["+literal(body)+"]::text[]);")
    migration="begin;\nset local lock_timeout='3s';\n"+"\n".join(statements)+"\ncommit;\n"
    (run/"atomic-upl.sql").write_text(migration,encoding="utf-8")
    save()
    # Final current-state check, then a short maintenance drain; old tabs
    # must be closed by Founder. Cutover revokes the old direct RPCs.
    if edge("final-edge-pin").get("ezbr_sha256")!=initial["ezbr_sha256"]: raise Blocked("EDGE_CHANGED")
    if oldpages not in git("final-pages-pin","ls-remote",pagesrepo,"refs/heads/gh-pages"): raise Blocked("PAGES_CHANGED")
    if "STOCK_SCHEMA" not in dbstate("final-schema-pin"): raise Blocked("SCHEMA_CHANGED")
    deploy("maintenance-edge",hold);maintenance=True;save()
    print("Draining prior Alpha Edge requests",flush=True);time.sleep(35)
    query("atomic-upl-cutover",migration);schema=True;generation=2;save()
    checked=query("live-schema-security","select case when exists(select from ifwee_private.upl_preview_profile where singleton and runtime_generation=2) and not has_function_privilege('anon','public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)','EXECUTE') and not has_function_privilege('authenticated','public.ifwee_upl_runtime_call(text,jsonb,uuid,bigint,bigint)','EXECUTE') and has_function_privilege('service_role','public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)','EXECUTE') and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('messages','ifwee_cooperation_events')) then 'UPL_SECURITY_READY' else 'UPL_SECURITY_FAILED' end as result;",True)
    if "UPL_SECURITY_READY" not in checked: raise Blocked("UPL_SECURITY_NOT_VERIFIED")
    deploy("generation2-edge",v2);maintenance=False
    anon_denied()
    git("publish-alpha-pages","push","origin","HEAD:refs/heads/gh-pages",cwd=pages,timeout=180);pages_pushed=True;save()
    stage="public-pages-verification"
    for attempt in range(24):
        try:
            public=fetch_json(url+"deployment.json?upl="+str(time.time_ns()))
            if public==built: break
        except Exception: pass
        time.sleep(5)
    else: raise Blocked("PUBLIC_PAGES_NOT_READY")
    receipt["generation2Gate"]="NOT RUN"
    gate("generation2-realtime-gate")
    receipt["generation2Gate"]="PASS";save()
    # The repaired v2 fallback is actually exercised on the final schema.
    deploy("generation3-maintenance",hold);maintenance=True
    time.sleep(35)
    deploy("generation3-edge",src)
    switch("activate-generation3",2,3);generation=3;maintenance=False
    anon_denied()
    gate("generation3-realtime-gate")
    receipt["generation3Gate"]="PASS";receipt["anonymousDenied"]=True
    receipt["deployed"]=True;receipt["releaseSafety"]="PASS";receipt["activeGeneration"]=3;receipt["alphaUrl"]=url
    print("Alpha trial deployed:",url,flush=True)
except Exception as exc:
    failed=stage
    receipt["failedStage"]=failed
    receipt["reason"]=str(exc) if isinstance(exc,Blocked) else type(exc).__name__
    # Never redeploy stock against a cutover database. If commit status is
    # ambiguous, inspect real schema before restoring any artifact.
    if maintenance or schema:
        try:
            state=dbstate("failure-schema-check")
            if "STOCK_SCHEMA" in state:
                if maintenance: deploy("restore-stock-edge",old);receipt["recovery"]="STOCK_EDGE_RESTORED_BEFORE_CUTOVER"
            elif "UPL_SCHEMA" in state and receipt.get("generation2Gate")=="PASS":
                # Close traffic, fence generation, restore verified v2 Edge.
                deploy("recovery-maintenance",hold);time.sleep(35)
                state=query("recovery-generation","select 'GEN_'||runtime_generation as active from ifwee_private.upl_preview_profile where singleton;",True)
                if "GEN_3" in state: switch("rollback-generation2",3,2)
                elif "GEN_2" not in state: raise Blocked("RECOVERY_GENERATION_UNKNOWN")
                deploy("restore-generation2-edge",v2);anon_denied()
                receipt["recovery"]="VERIFIED_GENERATION2_RESTORED";receipt["activeGeneration"]=2
            else:
                # First cutover has no verified stock rollback. Keep repaired
                # schema, do not reopen legacy privileges or erase history.
                receipt["recovery"]="MANUAL_REPAIRED_HOST_RECOVERY_REQUIRED"
        except Exception:
            receipt["recovery"]="BLOCKED_DO_NOT_RERUN_BLINDLY"
    print("BLOCKED:",failed,receipt["reason"],flush=True)
finally:
    receipt["runId"]=run.name;receipt["pagesPushed"]=pages_pushed;receipt["schemaCutoverObserved"]=schema
    save()
    if private:
        try:
            if gh("verify-private-upload","repo","view",reportrepo,"--json","visibility","--jq",".visibility")=="PRIVATE":
                save()
                print(gh("upload-receipt","issue","comment","1","-R",reportrepo,"-F",str(run/"receipt.json")),flush=True)
        except Exception: print("Upload failed; local receipt retained.",flush=True)
    print("Receipt:",run/"receipt.json",flush=True)
sys.exit(0 if receipt["releaseSafety"]=="PASS" else 1)
