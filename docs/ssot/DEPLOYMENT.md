# IFWEE 部署規格 V0.3

> 本輪不改 main/V6/B.1/現行部署，不購買服務；AI adapter 伺服器端、預設 disabled，真實模型與支付須核對授權、預算、資料政策和隔離環境。[主動喬 SSOT](ON_DEMAND_COOPERATION.md) §4 取代舊零即時 AI 絕對規則；原歷史部署收據不變。


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 交付隔離Alpha測試環境，驗證網址、真實Auth/DB/RLS、免費額度、資料隔離、可回復性；不觸及V6/B.1/main/正式環境、不購買服務。憑證或隔離不可得時列實際阻礙。


## 環境
| 環境 | 用途 | 狀態 |
|---|---|---|
| 開發/CI | Node 22、Python 3.12，依 lockfile 與 requirements-dev.txt 驗證 | Sprint 0 |
| local DB | Supabase CLI + Docker，獨立測試資料庫 | 未配置 |
| staging | 專用 Supabase + HTTPS 靜態 PWA（Cloudflare Pages 候選） | BLOCKED：尚無 IFWEE 專案及 hosting 確認 |
| production | 商用服務，與 staging 隔離 | 不在 MVP |

GitHub 連線可建立 PR 與 Actions；Supabase 連線目前未發現 IFWEE 專用專案。禁止使用其他產品專案。建立資源之前核對免費額度、區域、帳單及 Founder 授權，不自動開付費。先實作可本地測試部分。
設定模板見 .env.example；前端只放專案 URL 與 publishable key，服務金鑰、DB URL、模型憑證只放安全伺服器環境，禁止 commit；測試不用真實私人資料。環境變數由工具/CI secrets 管理；缺憑證即標 BLOCKED，不印出金鑰。
Sprint 1 鎖定 React/Vite/TS/Supabase client 版本與 lockfile，核對 A2UI 官方協定及 renderer，建立可回滾 migration 與 staging URL。CI 綠燈、安全、真機及人工審查後才允許發佈；不自動部署到正式環境。
成本目標：初期 0–35 美元/月、批次上限 10、即時雲端 AI 0。免費資源不等於無上限；監控資料庫、Realtime、出站流量、CI 及批次成本。若無法取得 changelog.md，改用官方 changelog 網頁及實作版本文件核對。
## Runtime Edge staging
ifwee-runtime v1 已部署至 munfefvnajownwgnupgl（verify_jwt=true）。Edge 使用 Supabase 環境注入的 publishable/secret 或 legacy anon/service-role key；不在 Git 保存任何實值。部署檔案以 repository 路徑保存，entrypoint 為 supabase/functions/ifwee-runtime/index.ts，依賴 packages/social-function-runtime/server.ts、runtime.ts、schemas/function-template.schema.json、command.schema.json。所有檔案取同一 commit；不得擅改 Runtime 副本。平台 ACTIVE 不等於 HTTP 已驗收。前端 Hosting 仍未配置，兩真實帳號 UAT 待完成。

## GitHub Pages staging（候選）
2026-12-06 Founder 已啟用 GitHub Actions Source；repository API has_pages=true。採公開 repo 的免費靜態 Pages（候選 URL https://nff98.github.io/ifwee/），私人資料仍在專用 Supabase，無秘密放前端。main push 經 bootstrap、postgres-rls 全通過才 pages-build/deploy；configure-pages base_path 供 Vite，PWA manifest/icon/SW/離線頁及邀請/登入回跳支援子路徑。GitHub repository variable VITE_SUPABASE_PUBLISHABLE_KEY 必須由 Founder 設 IFWEE sb_publishable_ 公開金鑰，工具無權設定 repository variable；URL 固定專用專案，不 commit 實際 key。缺變數 fail closed，不發假登入頁。Supabase Auth URL Configuration 的 Site URL/Redirect URLs 設 https://nff98.github.io/ifwee/（保留 email 驗證、不使用萬用 wildcard）。實際 Pages URL 由 deploy action 核對；真實 UAT 未完成。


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
## V1.5 Alpha 隔離部署

使用獨立的 Supabase 專案及 HTTPS 前端。部署帳號須能管理 Alpha 專案的 migrations、Edge Functions、Realtime 與 Auth 設定。Alpha 發行建置由 `node scripts/build-alpha-release.mjs` 執行，讀取 `ALPHA_SUPABASE_PROJECT_REF`、`ALPHA_SUPABASE_URL`、`ALPHA_SUPABASE_PUBLISHABLE_KEY`，選填 `ALPHA_PUBLIC_BASE`。建置會拒絕 V6 與 B.1 的專案識別碼，來源需要已提交。Pages 成品位於 `apps/web/dist-alpha/`，公開 `deployment.json` 包含版本、來源提交、專案識別碼與路徑。

隔離專案使用既有 IFWEE Messenger、Runtime、Factory 與 Typed Runtime 遷移，再依時間順序套用 Alpha 合作提議與輪次遷移。部署同一提交的 `ifwee-runtime`，設定私密群組廣播、精確的 Auth 回跳網址、Email 驗證與復原寄送。上線後以兩個獨立的新帳號驗證邀請、聊天室、本人資料、同版承諾、履行與歷史，再交付 Founder。

## Alpha 1.2 發行與手機驗收

1. 從 `implementation/alpha-1.2` 取 CI 通過的提交。記錄 SHA、Alpha 專案識別碼及獨立 HTTPS 網址。以三個 Alpha 環境變數執行發行建置，依站點路徑設定 `ALPHA_PUBLIC_BASE`。公開的 `deployment.json` 應標記 `alpha-1.2` 與相同 SHA。
2. 在專用專案先確認 `realtime.messages` 已初始化，再依序套用 Messenger foundation、messages、Runtime persistence、Batch Registry、chat-derived。歷史 `20261206003920` 是 `public.rls_auto_enable()` 的撤權補丁；全新專案先檢查函數是否存在，再按結果記錄。接續執行 `supabase/sql/graph-factory-persistence.sql`、`supabase/sql/graph-batch-queue.sql`、`20261207144928` Typed Runtime 及 Alpha 的 `20261209134722`、`20261209220456`、`20261210050404`、`20261210061008`。兩個 graph SQL 亦納入部署紀錄。
3. 部署同一 SHA 的 `ifwee-runtime` 到隔離專案。驗證 JWT、精確的 Auth 回跳網址、Email 註冊與復原及私密群組 Realtime。保留既有 Registry 版本。候選規格經真人審核後才以來源、內容及驗證雜湊批准供新輪次使用。
4. 用兩個新的隔離帳號驗證註冊、邀請、雙向聊天、條件私存與分享、同版確認、履行、歷史與重連。以群組外帳號核對資料保護，並核對服務網址與 `deployment.json`。工程流程通過後提供 Founder 網址。
5. Founder 在 iPhone 或 Android 邀請一位朋友，選擇一個需要共用資源或接送的真實目標。先聊天，再同意開始合作。兩人分別填寫本人條件，核對後分享，看到方案時各自確認。同一方案實際完成後回報履行、查看歷史並回到聊天。記錄原作法、時間、達成結果及遇到的問題。
