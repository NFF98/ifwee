"""Pinned Alpha 1.4 repair-only release and TC006 verification.
Do not run the original 352, TC001 or TC007. No database schema/data changes.
Uses the already authorized local GitHub/Supabase CLI and QA fixture pool.
"""
import argparse, datetime, json, os, pathlib as pl, re, shutil, subprocess, sys, time, urllib.request, urllib.error
P=pl.Path
a=argparse.ArgumentParser()
a.add_argument("--dependencies",required=True)
a.add_argument("--verifier-sha",required=True)
a.add_argument("--resume-run")
args=a.parse_args()
verify=P(__file__).resolve().parents[1]
deps=P(args.dependencies).resolve()
project="qrvevcevnadlbytapakx"
origin="https://"+project+".supabase.co"
url="https://nff98.github.io/ifwee-alpha-preview/"
reportrepo="NFF98/ifwee-test-reports"
candidate="e67235288c8674c59ef29cdb5aa67e036f2fd98a"
prior="5e55822d75cc91d06f65c58e8e698d24e45e5e6f"
priorpages="925905d7c5c3e68d095ce7b04c6562323204e6ed"
priorhash="d6847118bd4b477a375e3732bbc501a40d8ea0758b40d256dad5cc0aaf9983af"
branch="review/upl-tc006-proposal-gate-20261216"
runid="upl-tc006-repair-"+datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S%f")+"-"+str(os.getpid())
out=P.home()/"ifwee-upl-runs"/runid;out.mkdir(parents=True)
env={**os.environ,"GH_PROMPT_DISABLED":"1","GIT_TERMINAL_PROMPT":"0","CI":"true","PYTHONUTF8":"1"}
receipt={"kind":"upl-tc006-repair-verification","source":candidate,"previousSource":prior,"verifier":args.verifier_sha,"runId":runid,
 "formalAcceptance":False,"original352Unchanged":True,"steps":[],"preflight":"NOT RUN","deployment":"NOT RUN","TC006":"NOT RUN"}
class Blocked(Exception):pass
stage="preflight"; seq=0; private=False; edge_attempted=False; pages_attempted=False
src=out/"product";old=out/"prior";pages=out/"pages"
def run(tag,command,cwd=verify,timeout=300,extra=None,allow_fail=False):
 global stage,seq
 stage=tag;seq+=1;print("IFWEE:",tag,flush=True)
 command=list(map(str,command))
 if command[0].lower().endswith(".cmd"):
  if any(re.search(r"[&|<>^%\r\n]",x) for x in command):raise Blocked("UNSAFE_CMD")
  command=[os.environ["ComSpec"],"/d","/s","/c",subprocess.list2cmdline(command)]
 log=out/(str(seq)+"-"+tag+".log")
 with log.open("wb") as f:
  p=subprocess.run(command,cwd=cwd,env={**env,**(extra or {})},stdin=subprocess.DEVNULL,stdout=f,stderr=subprocess.STDOUT,timeout=timeout)
 if p.returncode and not allow_fail:raise Blocked("COMMAND_FAILED_"+str(p.returncode))
 if not p.returncode:receipt["steps"].append(tag)
 return p.returncode,log.read_text(encoding="utf8",errors="replace").strip()
def git(tag,*xs,cwd=verify,timeout=240):
 return run(tag,["git","-c","credential.helper=","-c","credential.helper=!gh auth git-credential",*xs],cwd,timeout)[1]
def gh(tag,*xs):return run(tag,["gh",*xs])[1]
def cli(tag,*xs,cwd=None,timeout=300):
 # Resolve the active checkout after resume has restored src.
 return run(tag,["npx.cmd","--yes","supabase@3.6.0","--yes",*xs],src if cwd is None else cwd,timeout)[1]
def json_from(text):
 d=json.JSONDecoder()
 for i,c in enumerate(text):
  if c in "[{":
   try:
    x,_=d.raw_decode(text[i:])
    if isinstance(x,(list,dict)):return x
   except ValueError:pass
 raise Blocked("CLI_JSON_MISSING")
def edge(tag):
 data=json_from(cli(tag,"functions","list","--project-ref",project,"-o","json"))
 items=data if isinstance(data,list) else data.get("functions",[])
 e=next((x for x in items if x.get("slug")=="ifwee-runtime"),None)
 if not e or e.get("status")!="ACTIVE" or e.get("verify_jwt") is not True:raise Blocked("EDGE_JWT_OR_STATUS")
 return e
def generation_check():
 helptext=cli("db-query-capability","db","query","--help")
 if "--project-ref" in helptext:target=["--project-ref",project]
 elif "--remote" in helptext:target=["--remote="+project]
 else:raise Blocked("EXPLICIT_DB_PROJECT_FLAG_UNAVAILABLE")
 if "--file" not in helptext:raise Blocked("DB_QUERY_FILE_UNAVAILABLE")
 sql=out/"generation-readonly.sql"
 sql.write_text("select case when runtime_generation=3 and not has_function_privilege(\'anon\',\'public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)\',\'EXECUTE\') and has_function_privilege(\'service_role\',\'public.ifwee_upl_runtime_call_v3(text,jsonb,uuid,bigint,bigint)\',\'EXECUTE\') then \'GEN3_READY\' else \'GEN3_NOT_READY\' end as result from ifwee_private.upl_preview_profile where singleton;",encoding="utf8")
 flags=[*target,"--file",str(sql),"-o","json"]
 if "--read-only" in helptext:flags.append("--read-only")
 check=cli("gen3-readonly","db","query",*flags)
 if "GEN3_READY" not in check:raise Blocked("GEN3_SECURITY_MISMATCH")
def fetch(uri):
 req=urllib.request.Request(uri,headers={"Cache-Control":"no-cache","User-Agent":"IFWEE Alpha release verifier"})
 with urllib.request.urlopen(req,timeout=20) as r:return r.read()
def expected(source):
 return {"version":"alpha-1.4","source":source,"project":project,"base":"/ifwee-alpha-preview/","formalAcceptance":False}
def live(source):
 return json.loads(fetch(url+"deployment.json?upl="+str(time.time_ns())))==expected(source)
def waitlive(source):
 for _ in range(24):
  try:
   if live(source):return
  except Exception:pass
  time.sleep(5)
 raise Blocked("LIVE_PAGES_NOT_READY")
def anon_denied():
 req=urllib.request.Request(origin+"/functions/v1/ifwee-runtime",data=b'{"action":"cooperation_list"}',
  headers={"apikey":key,"Content-Type":"application/json","X-IFWEE-UPL":"2"},method="POST")
 try:
  with urllib.request.urlopen(req,timeout=15):pass
 except urllib.error.HTTPError as e:
  if e.code in (401,403):return
 raise Blocked("ANONYMOUS_NOT_DENIED")
def remote_pages():
 return git("pages-head","ls-remote","origin","refs/heads/gh-pages",cwd=pages).split()[0]
def junction(target):
 if not target.exists():
  subprocess.run([os.environ["ComSpec"],"/d","/c","mklink","/J",str(target),str(deps)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 if not (target/"@playwright"/"test"/"cli.js").is_file():raise Blocked("DEPENDENCIES_MISSING")
def save():
 (out/"receipt.json").write_text(json.dumps(receipt,ensure_ascii=True,indent=2)+"\n",encoding="utf8")
def upload():
 save()
 if gh("private-check","repo","view",reportrepo,"--json","visibility","--jq",".visibility")!="PRIVATE":raise Blocked("PRIVATE_DESTINATION_REQUIRED")
 print(gh("upload","issue","comment","1","-R",reportrepo,"-F",str(out/"receipt.json")),flush=True)
def clean_error(value):
 # Never upload arbitrary failure text, paths, payloads or credentials.
 s=str(value or "")
 m=re.search(r"request lifecycle: sent=(\d+), response=(\d+), failed=(\d+), status=(\d+), triggerCompleted=(true|false)",s)
 result={}
 if m:result["requestLifecycle"]=dict(zip(["sent","response","failed","status","triggerCompleted"],[*(int(x) for x in m.groups()[:4]),m.group(5)=="true"]))
 stages=re.search(r"client stages: pending=(true|false), complete=(true|false), session=(true|false), network=(true|false), decode=(true|false), ack=(true|false)",s)
 if stages:result["clientStages"]=dict(zip(["pending","complete","session","network","decode","ack"],[x=="true" for x in stages.groups()]))
 return result
try:
 if os.name!="nt":raise Blocked("WINDOWS_REQUIRED")
 if not re.fullmatch(r"[0-9a-f]{40}",args.verifier_sha) or git("verifier-pin","rev-parse","HEAD")!=args.verifier_sha:raise Blocked("VERIFIER_PIN_MISMATCH")
 private=gh("private-destination","repo","view",reportrepo,"--json","visibility","--jq",".visibility")=="PRIVATE"
 if not private:raise Blocked("PRIVATE_DESTINATION_REQUIRED")
 if not (deps/"@playwright"/"test"/"cli.js").is_file():raise Blocked("DEPENDENCIES_MISSING")
 accounts=P(os.environ["LOCALAPPDATA"])/"IFWEE"/"Alpha13-full-product-private"/"accounts.env"
 if not accounts.is_file():raise Blocked("QA_POOL_MISSING")
 if args.resume_run:
  previous=P(args.resume_run).resolve()
  if previous.parent!=(P.home()/"ifwee-upl-runs").resolve():raise Blocked("RESUME_DIRECTORY_SCOPE")
  saved=json.loads((previous/"receipt.json").read_text(encoding="utf8"))
  required={"candidate-unit","verifier-unit","candidate-typecheck","build-alpha","commit-pages","gen3-readonly"}
  if saved.get("source")!=candidate or saved.get("previousSource")!=prior or saved.get("verifier")!="25435bf7cb49e84a223c799b6959ea9d0a9c7b66" or saved.get("preflight")!="PASS" or saved.get("deployment")!="NOT RUN" or saved.get("TC006")!="NOT RUN" or saved.get("failedStage")!="deploy-gen3-edge" or saved.get("rollback")!="PASS" or not required.issubset(saved.get("steps",[])):raise Blocked("RESUME_RECEIPT_MISMATCH")
  src=previous/"product";old=previous/"prior";pages=previous/"pages"
  if git("resume-source-pin","rev-parse","HEAD",cwd=src)!=candidate or git("resume-prior-pin","rev-parse","HEAD",cwd=old)!=prior:raise Blocked("RESUME_SOURCE_MISMATCH")
  for work in (src,old,pages):
   if git("resume-clean","status","--porcelain","--untracked-files=no",cwd=work):raise Blocked("RESUME_DIRTY")
  newpages=git("resume-pages-pin","rev-parse","HEAD",cwd=pages)
  if newpages!=saved.get("pagesCommit") or git("resume-pages-parent","rev-parse","HEAD^",cwd=pages)!=priorpages:raise Blocked("RESUME_PAGES_MISMATCH")
  dist=src/"apps/web/dist-alpha"
  if json.loads((dist/"deployment.json").read_text(encoding="utf8"))!=expected(candidate):raise Blocked("RESUME_BUILD_RECEIPT")
  for file in dist.rglob("*"):
   if file.is_file():
    published=pages/file.relative_to(dist)
    if not published.is_file() or published.read_bytes()!=file.read_bytes():raise Blocked("RESUME_ARTIFACT_MISMATCH")
  if json.loads((pages/"deployment.json").read_text(encoding="utf8"))!=expected(candidate):raise Blocked("RESUME_PAGES_RECEIPT")
  index=(pages/"index.html").read_text(encoding="utf8")
  m=re.search(r'<script[^>]+src="/ifwee-alpha-preview/(assets/[^"]+\.js)"',index)
  if not m:raise Blocked("PUBLIC_ASSET_MISSING")
  js=(pages/m.group(1)).read_text(encoding="utf8")
  keys=set(re.findall(r"sb_publishable_[A-Za-z0-9_-]+",js))
  if len(keys)!=1 or origin not in js:raise Blocked("PUBLIC_KEY_NOT_UNIQUE")
  key=keys.pop()
  junction(verify/"node_modules")
  receipt["resumedFrom"]=saved["runId"];receipt["preflight"]="PASS";receipt["pagesCommit"]=newpages
  save()
 else:
  git("clone-candidate","clone","--single-branch","--branch",branch,"https://github.com/NFF98/ifwee-test-reports.git",src,timeout=480)
  if git("candidate-pin","rev-parse","HEAD",cwd=src)!=candidate:raise Blocked("CANDIDATE_PIN_MISMATCH")
  git("prior-worktree","worktree","add","--detach",old,prior,cwd=src)
  changed=set(git("candidate-diff","diff","--name-only",prior,candidate,cwd=src).splitlines())
  allowed={"apps/web/src/CooperationProposals.tsx","apps/web/src/proposal-write-gate.ts","tests/unit/proposal-write-gate.test.mjs",
  "tests/unit/upstream-auth-admission.test.mjs","packages/social-function-runtime/request-metrics.ts","packages/social-function-runtime/server.ts",
  "supabase/functions/ifwee-runtime/admission.ts","supabase/functions/ifwee-runtime/index.ts"}
  if changed!=allowed:raise Blocked("CANDIDATE_DIFF_SCOPE")
  junction(src/"node_modules");junction(verify/"node_modules")
  run("candidate-unit",["node","--experimental-strip-types","--test","tests/unit/proposal-write-gate.test.mjs","tests/unit/upstream-auth-admission.test.mjs"],src)
  run("verifier-unit",["node","--experimental-strip-types","--test","tests/unit/upl-observation.test.mjs"],verify)
  run("candidate-typecheck",["npm.cmd","run","typecheck"],src)
  git("clone-pages","clone","--single-branch","--branch","gh-pages","https://github.com/NFF98/ifwee-alpha-preview.git",pages,timeout=300)
  if git("previous-pages","rev-parse","HEAD",cwd=pages)!=priorpages or json.loads((pages/"deployment.json").read_text(encoding="utf8"))!=expected(prior) or not live(prior):raise Blocked("PREVIOUS_PAGES_MISMATCH")
  initial=edge("previous-edge")
  if initial.get("version")!=12 or initial.get("ezbr_sha256")!=priorhash:raise Blocked("PREVIOUS_EDGE_MISMATCH")
  index=(pages/"index.html").read_text(encoding="utf8")
  m=re.search(r'<script[^>]+src="/ifwee-alpha-preview/(assets/[^"]+\.js)"',index)
  if not m:raise Blocked("PUBLIC_ASSET_MISSING")
  js=(pages/m.group(1)).read_text(encoding="utf8")
  keys=set(re.findall(r"sb_publishable_[A-Za-z0-9_-]+",js))
  if len(keys)!=1 or origin not in js:raise Blocked("PUBLIC_KEY_NOT_UNIQUE")
  key=keys.pop()
  run("build-alpha",["node","scripts/build-alpha-release.mjs"],src,extra={"ALPHA_SUPABASE_URL":origin,"ALPHA_SUPABASE_PROJECT_REF":project,"ALPHA_SUPABASE_PUBLISHABLE_KEY":key,"ALPHA_PUBLIC_BASE":"/ifwee-alpha-preview/"})
  dist=src/"apps/web/dist-alpha"
  if json.loads((dist/"deployment.json").read_text(encoding="utf8"))!=expected(candidate):raise Blocked("BUILD_RECEIPT_MISMATCH")
  # No schema mutation or unrelated release. This candidate is compatible with
  # the current Gen 3 gateway; both versions retain the same RPC interface.
  git("prepare-pages","rm","-r","--",".",cwd=pages)
  shutil.copytree(dist,pages,dirs_exist_ok=True)
  git("stage-pages","add","-A",cwd=pages)
  git("commit-pages","-c","user.name=IFWEE Release","-c","user.email=ifwee-release@users.noreply.github.com","commit","-m","Deploy Alpha 1.4 TC006 common repair",cwd=pages)
  newpages=git("pin-new-pages","rev-parse","HEAD",cwd=pages)
  receipt["pagesCommit"]=newpages;receipt["preflight"]="PASS";save()
 # Final lease check before any live write. Never force-push or implicitly link to a project.
 if remote_pages()!=priorpages or not live(prior) or edge("final-edge-pin").get("ezbr_sha256")!=priorhash:raise Blocked("DEPLOYMENT_CHANGED")
 generation_check()
 edge_attempted=True
 cli("deploy-gen3-edge","functions","deploy","ifwee-runtime","--project-ref",project,"--use-api",cwd=src,timeout=600)
 updated=edge("verify-new-edge")
 if updated.get("version")!=13 or not updated.get("ezbr_sha256") or updated.get("ezbr_sha256")==priorhash:raise Blocked("EDGE_UPDATE_NOT_VERIFIED")
 receipt["edgeVersion"]=updated["version"];receipt["edgeHash"]=updated["ezbr_sha256"];anon_denied()
 pages_attempted=True
 git("publish-alpha-pages","push","origin","HEAD:refs/heads/gh-pages",cwd=pages,timeout=180)
 waitlive(candidate)
 newindex=fetch(url+"?upl="+str(time.time_ns())).decode("utf8")
 m=re.search(r'<script[^>]+src="/ifwee-alpha-preview/(assets/[^"]+\.js)"',newindex)
 if not m:raise Blocked("PUBLISHED_ASSET_MISSING")
 asset=fetch(url+m.group(1))
 if asset!=(dist/m.group(1)).read_bytes():raise Blocked("PUBLISHED_ASSET_MISMATCH")
 generation_check();anon_denied();receipt["deployment"]="PASS";receipt["anonymousDenied"]=True;save()
 # Independent targeted verification; existing infrastructure gate runs as the
 # Playwright project dependency. The unmodified original TC006 recipe remains.
 testenv={**env,"IFWEE_ALPHA13_LIVE":"1","IFWEE_RELEASE_VERSION":"alpha-1.4","IFWEE_ALPHA13_RELEASE_SHA":candidate,
 "IFWEE_ALPHA12_RUN_ID":runid,"IFWEE_ALPHA13_ACCOUNTS_FILE":str(accounts),"IFWEE_UPL_TRACE_PROBE":"1","DEBUG":"","PWDEBUG":"","PLAYWRIGHT_HTML_OPEN":"never"}
 for k in ("IFWEE_ALPHA13_LOCAL","IFWEE_ALPHA13_CONTROL","IFWEE_TEST_ADMIN_KEY","IFWEE_FULL_PRODUCT","IFWEE_FULL_CAPACITY_ONLY","IFWEE_FULL_TIER","IFWEE_FULL_TRIALS","IFWEE_ALPHA14_MODULES_ONLY"):testenv.pop(k,None);env.pop(k,None)
 cache=P(os.environ.get("TEMP",os.environ.get("TMP",".")))/"ifwee-alpha12-browsers"
 if cache.exists() and not testenv.get("PLAYWRIGHT_BROWSERS_PATH"):testenv["PLAYWRIGHT_BROWSERS_PATH"]=str(cache)
 exitcode,_=run("independent-tc006",["node","node_modules/@playwright/test/cli.js","test","--config=playwright.alpha13-live.config.ts","--grep",r"\bTC006\b"],verify,timeout=420,extra=testenv,allow_fail=True)
 resultpath=verify/"test-results/alpha14-live-runs"/runid/"alpha13-result/results.json"
 if not resultpath.is_file():raise Blocked("TARGETED_RECEIPT_MISSING")
 r=json.loads(resultpath.read_text(encoding="utf8"))
 row=next((x for x in r.get("rows",[]) if x.get("id")=="TC006"),None)
 if r.get("source")!=candidate or r.get("deploymentError") or r.get("gate",{}).get("status")!="PASS" or not row:raise Blocked("TARGETED_GATE_OR_SOURCE_MISMATCH")
 receipt["TC006"]=row.get("status","NOT RUN");receipt["gate"]="PASS";receipt["targetedExitCode"]=exitcode
 if receipt["TC006"]!="PASS":
  lifecycle=clean_error(row.get("actual"))
  if lifecycle:receipt.update(lifecycle)
  raise Blocked("TC006_NOT_PASS")
 if exitcode!=0:raise Blocked("TARGETED_EXIT_NONZERO")
except Exception as e:
 receipt["failedStage"]=stage;receipt["reason"]=str(e) if isinstance(e,Blocked) else type(e).__name__
 # Roll back only an incomplete publication, never on a failed functional test.
 # Both old and new are Gen 3, with identical DB schema and grants.
 if edge_attempted and receipt["deployment"]!="PASS":
  receipt["rollback"]="BLOCKED"
  try:
   if pages_attempted:
    head=remote_pages()
    if head==newpages:
     git("rollback-pages","-c","user.name=IFWEE Release","-c","user.email=ifwee-release@users.noreply.github.com","revert","--no-edit","HEAD",cwd=pages)
     git("publish-rollback-pages","push","origin","HEAD:refs/heads/gh-pages",cwd=pages)
    elif head!=priorpages:raise Blocked("CONCURRENT_PAGES_CHANGE")
   now=edge("inspect-edge-rollback")
   if now.get("version")==13:
    cli("restore-prior-gen3","functions","deploy","ifwee-runtime","--project-ref",project,"--use-api",cwd=old,timeout=600)
    restored=edge("verify-restored-gen3")
    if restored.get("version")!=14:raise Blocked("ROLLBACK_EDGE_VERSION")
   elif now.get("version")!=12 or now.get("ezbr_sha256")!=priorhash:raise Blocked("CONCURRENT_EDGE_CHANGE")
   waitlive(prior);anon_denied();receipt["rollback"]="PASS"
  except Exception:receipt["rollback"]="BLOCKED"
finally:
 save()
 if private:
  try:upload()
  except Exception:print("PRIVATE_UPLOAD_FAILED; local receipt preserved.",flush=True);sys.exit(2)
 print(json.dumps(receipt,ensure_ascii=True,indent=2),flush=True)
sys.exit(0 if receipt["preflight"]==receipt["deployment"]==receipt["TC006"]=="PASS" else 1)
