# IFWEE Alpha 1.4 — 部署規格與現行收據

> 2026-12-15 現行基線與實作對照。產品版本統一 Alpha 1.4；保留原始規格/證據，不改批准政策。除本段明確核對的現況與範圍外，下方仍有效的設計、安全及驗收要求繼續適用；舊部署/任務/版本敘述為歷史。非正式產品驗收。

## 現行 Alpha 1.4
2026-12-15 Alpha 1.4 來源 `82db11f2829b41a5695c77fdfc541b0e2ca0d687`；專用 project qrvevcevnadlbytapakx；Pages commit 72b68925308711379cde7cadc40e48fa17df3e15；Edge ACTIVE 內部部署8 JWT=true。已套用 additive alpha14_reviewed_cooperation_sync；[公開 manifest 核對](https://github.com/NFF98/ifwee-test-reports/actions/runs/49470032895) 通過，formalAcceptance=false。前端包9檔案雜湊相符、Edge bundle 38 inputs/0 external imports；現行 SQL catalog 44 RLS/15 service-only RPC。保留前一 Pages 99fdef18c8653419a1bdbafd0a872914e3e2b91a；未證明實際 live restore（Founder 已豁免本次強制復原 gate），不可聲稱備份/還原完成。沒有新增付費、啟用 AI 或改 main/V6/B.1。舊部署指令僅歷史，不可重新套用。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 部署規格
現行 V6、B.1、Alpha 1.2、main 與資料不可修改。Alpha 1.3 只允許經 Founder 確認的獨立環境；缺隔離資源、免費額度、金鑰或授權則 BLOCKED，先交付本機完整產品。不建立付費資源。Node/TS/Python 依 lockfile；發行同一 commit 的前端、DB migrations、Edge Runtime；新 migration 先驗證/備份/回滾，保留已批准 Registry 版本。環境變數 ALPHA_SUPABASE_PROJECT_REF/URL/PUBLISHABLE_KEY、ALPHA_PUBLIC_BASE；前端僅公開 key，AI/provider/service_role 僅服務端 secrets，禁止 commit。更新 build/release identity 與 deployment.json 為 alpha-1.3；驗證 JWT、RLS、精確 Auth 回跳、私密 Realtime、Email、資料隔離。線上AI預設OFF，預算/授權/供應商條款閘門；真支付 disabled。
兩帳號及外人驗證主動喬、授權/手動、不同人條件、求解、同版確認、履行、成功、測試打賞及聊天/重連；核對 SHA/URL/專案，完整 CI/驗收。Founder 真機生活案例另記。下列歷史部署收據僅作證據，不作 Alpha 1.3 部署指令；原 migration 順序以實際 repo 核對。
## 2026-12-07 Graph factory staging deployment（本次實際）
main 97cdf984c74043b680b15149b09283c0bd9b1d25 (#20) PR CI 47779539163 PASS: 16契約、101單元、18 Chromium E2E、SQL/HTTP synthetic Auth、100-case typed regression。專用 munfefvnajownwgnupgl 新增 migrations 20261207104849 graph_factory_persistence / 20261207104853 graph_batch_queue；六張 ifwee_private graph 表 RLS=true、anon/authenticated/service_role 直接 SELECT=false；public ifwee_graph_factory / ifwee_graph_batch 只 service_role EXECUTE；admin claim/review/publish 三角色均不得執行。Security advisor：13 INFO（刻意無直接 policy，原7+新6），原有 compromised-password protection WARN，不開付費。Edge ifwee-runtime v3 ACTIVE verify_jwt=true hash 9da75af38116df2c83271b23efb13e3a0bd2e0dccc39fd983bf0f001ac3dfce2，13個檔案逐一與同 commit 內容比對一致。舊2筆 instances 保留，新 graph versions/jobs/instances 均0；無擅自發布。Pages run 47803673267 待核對最終結果。ACTIVE/DB metadata 非真實 Auth/HTTP 測試，正式 AC 仍 NOT RUN。

## 2026-12-08 型別化 Runtime staging 部署收據

- [PR #26](https://github.com/NFF98/ifwee/pull/26) 合併到 `32e7a3ad633a4eef05f0d3fcdc967606b819deaa`，已驗證原始碼樹與通過 PR CI 的提交相同。[Pages 與 main CI](https://github.com/NFF98/ifwee/actions/runs/47838168418)
- IFWEE 專用 Free staging `munfefvnajownwgnupgl` 套用 `20261207144928_typed_runtime_persistence`。四張 typed 私有表均開啟 RLS，`anon`、`authenticated`、`service_role` 都無直接資料表讀寫權，`ifwee_typed_runtime` 只開放給 `service_role` 執行。Security Advisor 有 17 項無直接 policy 的 INFO 與既有弱密碼防護 WARN。維持既有方案。
- `ifwee-runtime` v5 為 ACTIVE，`verify_jwt=true`，部署 SHA-256 `ae1fb315ffbfb72a5d1ebb72ef60da9b29a87564e889715dbe6466a0f6f37688`。平台回傳的 19 份檔案均逐檔比對 main 相同。 [Pages](https://nff98.github.io/ifwee/)
- staging HTTP 驗收使用三個臨時帳號。真實 Auth 核發登入憑證後驗證未登入、錯人、跨群、直接 RPC、同版衝突、重放回執、共享及撤回。舊版 A/B 與 Graph catalog 請求成功。
- 在 390px 和 360px 的兩個獨立 Chromium context 開啟已部署的 Pages，實際登入兩個成員，驗證本人欄位、共享預設關閉、另一端自動看到共同結果及撤回後自動隱藏。兩個寬度均無水平溢出。驗收後清除臨時帳號、測試群組及測試規格。這項工程驗收採合成輸入，實體手機、真人盲測與正式批次 AI 仍待獨立驗證。

## 2026-12-08 Phase B.1 獨立手機測試部署

- B.1 來源為 PR #33 的 `6fe8e3a2116bcf87d94b09f1a0b62003a6fd98b6`。前端成品由獨立 Pages 倉庫 `NFF98/ifwee-b1-preview` 的 `9504be95272789fdf65c6465befd300e02ad31b4` 發佈。公開 `deployment.json` 核對了來源及測試專案，PWA 範圍為 `/ifwee-b1-preview/`。[測試網址](https://nff98.github.io/ifwee-b1-preview/) · [來源 CI](https://github.com/NFF98/ifwee/actions/runs/48016559668)
- Founder 確認使用 `ifwee` 免費組織。新測試專案 `gemaxhjniedxfsmfgfda` 與正式專案分開，沒有匯入正式資料。部署 `ifwee-runtime` v1，19 份來源檔案取自同一提交。平台回報 ACTIVE、`verify_jwt=true`、bundle SHA-256 `955c12551450974b3a4c642df7eb991fb2e20ee01c2cdc8b3cc601c4f1c75a0e`。正式 V6 網址仍回 HTTP 200，正式 Edge v5 的版本與 SHA-256 均與部署前相同。
- 新專案先套用基礎結構。訊息 migration 首次因平台尚未初始化 `realtime.messages` 而回滾，開啟真實 Supabase WebSocket 後重跑成功。套用八個應用程式 migrations。新專案沒有舊的 `public.rls_auto_enable()` 函數，故不套用其撤權補丁。已核對私密廣播政策存在，且 `authenticated` 不具工廠 RPC 直接執行權。
- 測試資料保留兩個預先確認的 Auth 帳號、一個經正式邀請建立的「B.1 手機驗收群組」與六個已審查測試規格。帳號密碼只在本機忽略檔案中交接，測試邀請已撤銷。沒有新增付費服務。

### 實際連線驗收

- 公開 Pages 上以 390px、412px 的獨立 Chromium 手機尺寸工作階段登入兩個真實帳號。雙向聊天及功能更新收到實際私密 WebSocket 廣播。依序核對精確功能匹配、三輪規則見證、目標與期限，以及明確建立。兩端同步通過共享版本 1–4，本人提交 4 和 7 後皆顯示 `11 / 10 km`。兩端無水平溢出。
- 首次驗收未辨識 Realtime 二進位廣播格式，修正驗收腳本的解碼後確認收到封包。下一次在雙方加入後立即操作，資料庫只寫入一筆。之後逐步等待兩端同步到當前版本，兩筆均寫入且共同結果一致。
- 公開 Edge 依閱讀頁數需求生成只含排名的候選 `b52b81bc53adf71462b5694605bb43e0fd97c71382f442da90324affe7674539`。下載檔通過獨立 Draft 2020-12 與 Runtime 審查，回報 `needs_review`。真實 HTTP 中匿名回 401、未審核候選建立回 400、直接當 Registry 規則重用回 410。候選仍待審查發布。
- 實體 iPhone／Android、真正 Batch AI 與產品 AC 尚待獨立驗收。正式環境未部署本次候選。
## 歷史：V1.5 Alpha 隔離部署

使用獨立的 Supabase 專案及 HTTPS 前端。部署帳號須能管理 Alpha 專案的 migrations、Edge Functions、Realtime 與 Auth 設定。Alpha 發行建置由 `node scripts/build-alpha-release.mjs` 執行，讀取 `ALPHA_SUPABASE_PROJECT_REF`、`ALPHA_SUPABASE_URL`、`ALPHA_SUPABASE_PUBLISHABLE_KEY`，選填 `ALPHA_PUBLIC_BASE`。建置會拒絕 V6 與 B.1 的專案識別碼，來源需要已提交。Pages 成品位於 `apps/web/dist-alpha/`，公開 `deployment.json` 包含版本、來源提交、專案識別碼與路徑。

隔離專案使用既有 IFWEE Messenger、Runtime、Factory 與 Typed Runtime 遷移，再依時間順序套用 Alpha 合作提議與輪次遷移。部署同一提交的 `ifwee-runtime`，設定私密群組廣播、精確的 Auth 回跳網址、Email 驗證與復原寄送。上線後以兩個獨立的新帳號驗證邀請、聊天室、本人資料、同版承諾、履行與歷史，再交付 Founder。

## 歷史：Alpha 1.2 發行與手機驗收（舊流程，不執行）

1. 從 `implementation/alpha-1.2` 取 CI 通過的提交。記錄 SHA、Alpha 專案識別碼及獨立 HTTPS 網址。以三個 Alpha 環境變數執行發行建置，依站點路徑設定 `ALPHA_PUBLIC_BASE`。公開的 `deployment.json` 應標記 `alpha-1.2` 與相同 SHA。
2. 在專用專案先確認 `realtime.messages` 已初始化，再依序套用 Messenger foundation、messages、Runtime persistence、Batch Registry、chat-derived。歷史 `20261206003920` 是 `public.rls_auto_enable()` 的撤權補丁；全新專案先檢查函數是否存在，再按結果記錄。接續執行 `supabase/sql/graph-factory-persistence.sql`、`supabase/sql/graph-batch-queue.sql`、`20261207144928` Typed Runtime 及 Alpha 的 `20261209134722`、`20261209220456`、`20261210050404`、`20261210061008`。兩個 graph SQL 亦納入部署紀錄。
3. 部署同一 SHA 的 `ifwee-runtime` 到隔離專案。驗證 JWT、精確的 Auth 回跳網址、Email 註冊與復原及私密群組 Realtime。保留既有 Registry 版本。候選規格經真人審核後才以來源、內容及驗證雜湊批准供新輪次使用。
4. 用兩個新的隔離帳號驗證註冊、邀請、雙向聊天、條件私存與分享、同版確認、履行、歷史與重連。以群組外帳號核對資料保護，並核對服務網址與 `deployment.json`。工程流程通過後提供 Founder 網址。
5. Founder 在 iPhone 或 Android 邀請一位朋友，選擇一個需要共用資源或接送的真實目標。先聊天，再同意開始合作。兩人分別填寫本人條件，核對後分享，看到方案時各自確認。同一方案實際完成後回報履行、查看歷史並回到聊天。記錄原作法、時間、達成結果及遇到的問題。
