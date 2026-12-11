# Alpha 1.2 — Founder-approved product acceptance round
Founder approved all ten review principles and explicitly directed implementation and execution on 2026-12-11. Use the 100-case matrix as the frozen execution baseline; no separate per-row review signatures are inferred. Workbook extraction retains the original 未審 and NOT RUN fields, which are not results. Original expected results are immutable in this round.

- Deployed product SHA: 880a55ac5b0adcb9cd3948eafa9cd7ef58f4d429
- Only live product: https://nff98.github.io/ifwee-alpha-preview/
- Only database project: qrvevcevnadlbytapakx
- Original case IDs TC001–TC100, ten categories, 70 baseline + 30 challenge candidates.
- See cases.csv for the exact case input, steps, independent expected results, design references and priority. See execution.csv for the original execution contract.
- Do not change product sources, main, V6, B.1, database schema or production knowledge. Only acceptance test code/configuration and sanitized reports may change. No paid resources or Docker.
- Deduplicate 30 challenge candidates against 51 browser cases and existing semantic/math corpora; report overlaps. Keep fixed IDs and original scoring criteria. Because candidate cases and oracle are visible to the test author, call these frozen challenge cases, not a developer-blind experiment. Do not silently replace them; if additional unseen cases are needed, report separately.
- Implement all 100 case IDs as a one-to-one manifest of executable assertions or explicitly justified ENG/HUMAN/BLOCKED paths. A test must not pass merely because its own input or heading exists. A missing required feature is FAIL, not an infrastructure blocker, and do not replace automatic behavior with manual fallback.
- Use true live HTTPS, real Auth, independent BrowserContexts for A/B, real Realtime, fresh isolated groups, bounded timeouts and explicit state assertions. No mocked responses, fixture-only UI, or product changes. Never execute writes to non-Alpha project. Before testing use node scripts/alpha12-acceptance-preflight.mjs; abort if source/project differs. Compare release receipt again after execution.
- Read existing local .env.alpha12-founder safely as UTF-8. Credentials previously appeared in chat: rotate those test credentials before use via authorized account-management flow and update only the ignored local file. Never echo passwords, JWTs, invite secrets, or store auth state in Git. Keep login outside recorded sessions; create independent post-login contexts from ignored temporary state. Capture redacted screenshots, and sanitized post-login videos/traces where safe. Do not publish sensitive evidence.
- Additional isolated accounts only within free limits; no real users. Do not delete existing Founder data. Test-created data may be cleaned up only by verified test IDs. No unreviewed knowledge published; test-only approved records require isolated test scope and existing approval policy.
- Use playwright.alpha12.config.ts as the independent config. Place specs under tests/alpha12-live/ (not tests/e2e). One worker, headed mode, no automatic retries to hide failures. Implement report generator mapping each case ID to PASS/FAIL/BLOCKED/NOT RUN/N/A, expected/actual, evidence, timings, counts and human review. Only genuine assertions can produce PASS. Report an explicit reason for every nonpass. Missing capability = FAIL even if safe refusal. Human-only cases cannot be asserted by Playwright. N/A only with Founder approval; fixed denominator 100.
- Deliver local HTML report + original Excel result matrix (preserve cases/oracles), machine-readable results, screenshots/video and an actionable failure list. HTML path must not be published publicly. 95/100 overall and every P0 PASS required for acceptance; no claim about real-world achievement or WOW without Founder review. Preserve all evidence for failures.
- Run the full implemented suite and report the precise 100-case tally. Do not stop after writing scripts. If browser execution is unavailable, report blocker and exact single-command recovery. Never run old 51 tests as a substitute.

## Codex launch after implementation
From .alpha12-work:
```powershell
node scripts/alpha12-acceptance-preflight.mjs
npx.cmd playwright test --config=playwright.alpha12.config.ts
npx.cmd playwright show-report test-results/alpha12-html
```
Implement the test suite first. This handoff is not a test result. The separate config and preflight alone do not constitute the 100-case suite.
