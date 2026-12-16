# Alpha 1.4 remaining-failure verification

This is diagnostic verification on the deployed product `e67235288c8674c59ef29cdb5aa67e036f2fd98a`, Edge version 13. It does not replace or update the formal original100/full352 report.

## Execute

From the committed verifier checkout with its existing dependencies and approved local QA pool:

```powershell
node .\scripts\upl-remaining30.mjs
if ($LASTEXITCODE -ne 0) { throw 'Selected verification incomplete; inspect the new private GitHub receipt.' }
```

The runner resolves its working directory from its own file. It checks the committed verifier, live Pages source/assets and exact Edge version/JWT/hash. Existing local tools and account pool are required; no dependency installation, product deployment, schema mutation or relationship cleanup is performed by this runner.

## Scope

- Phase 1: 22 original proposal-timeout cases other than TC099 plus TC075/TC076/TC079/TC095, retaining the original 15-second response timeout and UI assertions.
- Phase 2: FP-M03, FP-M12 and A14-004 on the existing full-product configuration and its original assertions/timeouts.
- Phase 3: TC099 (12 identities), only after all preceding 29 selected cases PASS.
- No TC001/TC006/TC007 or full 100/352 execution. No automatic retry.
- A 429 stops the owned test phase and subsequent test load. An incomplete deployment/source check stops the run. Other assertion failures retain their evidence and hold the later capacity case.
- The original infrastructure gate still runs as the existing project's dependency when required; gate checks are not added to the 30-case denominator.

## Verifier correction

FP-M03 deliberately blocks the second device's history reads while losing an accepted write acknowledgement. Once the explicit same-ID retry returns successfully, its history route is now restored and foreground reconciliation is requested before the original device/all-recipient ordering and duplicate assertions. Leaving that route blocked through those assertions prevented the authoritative delivery evidence from returning. The original concurrent delivery, lost ACK, same operation ID and final exact-history assertions remain.

The optional existing UPL stage probe now captures all allowlisted runtime actions, including round input. It records stage booleans and request lifecycle counts, not request bodies or credentials.

## Evidence

Original reporters remain active. A second metadata reporter collects selected test outcomes, HTTP status counts and oracle read/transport counts from the existing sanitized trace attachment. The runner checks both reporters before retaining a positive result, verifies deployment again after each phase, retains incomplete/failed outcomes and prevents overwriting completed cases.

Only a summary with fixed case IDs, source/verifier SHAs, statuses, allowlisted error codes, request counts and stage flags is uploaded to the confirmed private `NFF98/ifwee-test-reports` issue 1. Raw execution logs, QA credentials, URLs, group/member IDs, messages and screenshots are not uploaded. Local detailed evidence stays in the verifier's existing test-results directory.

## Validation limits

Seven contract tests and five network-free process simulations passed in the cloud Linux workspace. The process simulations use POSIX CLI stubs and are explicitly skipped on Windows; the real Windows CLI/browser run remains required. Modified TypeScript files passed parsing after type stripping; this was not a full typecheck or browser acceptance.

Formal counts remain original100 PASS6/FAIL84/BLOCKED9/NOT RUN1 and full352 PASS25/FAIL94/BLOCKED22/NOT RUN211 until a separate formal run.
