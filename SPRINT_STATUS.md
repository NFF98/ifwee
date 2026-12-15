# Alpha 1.4 — 2026-12-15 文件同步狀態
來源 82db11f，已發布、未正式驗收。208/208 unit、25/25 contracts、3/3 sync、build通過僅工程證據。歷史 bbd2631：85/100、109/352；現行同版正式receipt尚未確認。B 已完成55份文件的現況對照及四張靜態圖；內部權限、完整語意/數學/UX/真人及設計落差仍依獨立證據結案。C 只讀GitHub與公開manifest核對通過，Windows實際更新另驗。詳見 [產品基線](docs/ssot/ALPHA_PRODUCT_BASELINE.md)。以下舊Sprint紀錄保持原文。

---

# IFWEE 開發進度

## 2026-12-13 — Alpha 1.3 本機工程候選

從 D-033 設計提交 `4b7efe8` 與 Alpha 1.2 工程基線 `17eea3e` 整合。在本機 100 案回歸中，85 通過、0 失敗、12 受阻、3 未執行。51 項 Playwright 回歸、獨立數學枚舉、25 項契約及 201 項單元測試均通過。真正部署、正式驗收與遠端 CI 仍待外部條件。範圍、操作入口、遷移與結果見 [Alpha 1.3 工程與驗收](docs/evidence/alpha-v1.3/README.md)。

## Alpha 1.3（2026-12-13）
Founder 已批准 D-032/D-033；本次設計分支僅文件，未修改產品程式、未執行新驗收。原10案全FAIL為 Founder 回報（待核原始trace），原100案及200語意基線保留，不繼承通過率。下一步唯一 [Codex Alpha 1.3 工程](docs/design/cooperation-mvp/07-codex-alpha-implementation.md)。以下是歷史紀錄，不是現行指令；舊自動偵測、零即時AI禁令與舊排程不再適用。

## V1.5 下一工作項（2026-12-09）
**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** Founder 已批准完整 Alpha 實作；[單次 Codex 任務](docs/design/cooperation-mvp/07-codex-alpha-implementation.md) 是當前工作入口。下方為原有進度及驗證歷史，不代表新版產品完成。實際 Alpha Coding 尚未開始；新任務由 Codex 執行並以真實 commit/CI 更新進度。


## Sprint 0 — Harness Bootstrap
- 規格、機器契約、A/B fixtures、C 需求及參考算法：已建立。
- CI：第一輪 PR #3 的 [Actions run 47583415275](https://github.com/NFF98/ifwee/actions/runs/47583415275) 已核對日誌，10 契約測試＋8 參考算法測試全通過。測試的是初始 Sprint 0 commit 08d5094；後續 commit 須以各自 Actions 結果為準。Runner 提示舊 Actions 依賴 Node 20 已淘汰，後續需評估更新 Actions 及鎖定 SHA；本輪成功。
- Product AC-01–18：全部 NOT RUN。
- staging：BLOCKED，未發現 IFWEE 專用 Supabase，Hosting 尚未確認。
- A2UI adapter / 官方 schema 相容測試：NOT RUN；v0.9.1 基線、v1.0 目標。
- Batch AI 真實生成：NOT RUN，模型與憑證未定。
下一步：Sprint 1 Day 1，PWA/CI 產品骨架及隔離 Auth、群組、邀請、RLS；再依 ROADMAP。不得跳過 AC-01 或使用其他產品資料庫。

## Sprint 1 Day 1 — US-01
- React PWA、Auth UI、群組、邀請、RLS/RPC SQL 已寫入開發分支；CI 實際結果見對應 PR。
- SQL 為隔離測試版本，正式 Supabase migration / Auth 整合及 AC-01 完整驗收 BLOCKED：專用專案尚未建立。
- 真機、聊天、A2UI、Runtime、Batch AI 尚未完成。不得以瀏覽器未設定畫面或 JWT fixture 冒充實際登入。

- 初次 [CI run 47584248626](https://github.com/NFF98/ifwee/actions/runs/47584248626)：隔離 PostgreSQL 六組 RLS/RPC 檢查 PASS；原有 18 項契約/算法、lint、typecheck、build 通過。Playwright 安裝因 ubuntu-latest 升為 26.04 不相容而 FAIL；修復為 Ubuntu 24.04 並提交實際 npm lockfile。最終結果須看修復後 CI。

## Sprint 1 Day 2 — US-02（進行中）
- 2026-12-06 核對 main 1399d50b 與 [Day 1 CI](https://github.com/NFF98/ifwee/actions/runs/47584393871)，bootstrap / postgres-rls 均 success。
- 專用 Supabase munfefvnajownwgnupgl 已套用 20261206003515 messenger_foundation 與 20261206003920 restrict_rls_event_trigger_execute；實際 SQL 已同步 migration 歷史。四表 RLS 均啟用；ensure_rls event trigger 仍啟用，anon/authenticated 無 EXECUTE；Security Advisor 僅剩 invites 無 policy（刻意拒絕）。
- 新訊息 SQL、ACK、游標、私人通知及隔離 SQL 測試已提交候選分支；CI 結果與實際 migration 尚待核對，非真 Auth 或 WebSocket 驗收。
- Hosting、AC-01/02/03/10/11/12/13/14 真實產品驗收仍未完成。下一步：聊天 UI、Local Intent Engine、CI、實際部署及雙帳號測試。
- 聊天 UI、記憶體待送、相同 ID 重試、私人訂閱/游標補回與繁中/日文本地建議已提交候選分支；功能入口明示 Runtime 未開放。意圖 smoke 測試非獨立 100 則 AC-11 評估，真實 WebSocket、斷線、並行及雙帳號瀏覽器驗收未完成。

- CI [47589345235](https://github.com/NFF98/ifwee/actions/runs/47589345235) 的 SQL session 參數未保留；[47589398246](https://github.com/NFF98/ifwee/actions/runs/47589398246) 的 list RPC dollar quote 語法錯誤。均修正、測試保留。
- [47589479038](https://github.com/NFF98/ifwee/actions/runs/47589479038)（decc2e8）隔離 PostgreSQL 11 組 PASS（Day 1 六組＋Day 2 五組），npm run check PASS；Playwright 及整體 CI 在記錄時尚未完成。
- 專用 Supabase 已實際套用 20261206004616 messenger_messages，核對 messages RLS=true、anon SELECT=false、authenticated INSERT=false、authenticated SELECT=true（受 RLS 限制）；public.messages 與 realtime.messages 的 SELECT policies 已存在。Security Advisor 僅 invites 無 policy INFO。實際 migration 檔已同步。
- 前端待送僅本次登入的記憶體；重新整理/登出清除，斷線後相同 ID 手動重試；尚未證明瀏覽器持久 outbox、並行與真實連線。Realtime 已存在權限政策，但仍需核對公共頻道設定、退出後舊訂閱快取及實際雙帳號事件；通知只有 seq。AC-01/02/03/10/11/12/13/14 未完成，不可報產品 PASS。

- Day 2 PR #5 已合併 main b2217a53；[最新版 CI 47589608021](https://github.com/NFF98/ifwee/actions/runs/47589608021) 全數 PASS。真實產品驗收仍未完成。

## Sprint 1 Day 3 — US-04 / 共用 Runtime（進行中）
- 先建立實際 Runtime 單元測試，非參考算法或正式部署。目標：相同事件入口、版本/角色/輸入/重放/修訂安全、私人條件投影、A/B 通用性。A2UI、資料庫 CAS、真機仍待完成。
- 已提交純 TypeScript Runtime（真實可執行轉移核心，非原先 reference-primitives）：template/command schema、原語事件入口、權限、重放、revision、私人條件/公開投影、活動求解與 metric 計分。已新增 Runtime 型別及 lint 閘門與單元測試。CI 待驗證；未接入 DB/CAS/Auth/A2UI，不得宣稱產品 AC PASS。

- A2UI v0.9.1：核對官方固定 commit aaf3b14ece0688a1818bd968cf2991ed85899d8e；官方 basic catalog URI 使用 v0_9，修正舊 fixture。已提交共用 adapter、固定元件、本人草稿與 action-to-command，離線官方 schema 驗證測試及上游授權。CI 尚待確認；未接入 React renderer 或權威資料庫。

- Day 3 PR #6 已合併 main b3a3a641；[CI 47590571297](https://github.com/NFF98/ifwee/actions/runs/47590571297) 全數 PASS（含官方 A2UI schema）。

## Sprint 1 — Runtime 持久化（進行中）
- 新增 service-only RPC 與 function_versions/action_instances/action_results/events，內建 A/B 模板、群組鎖/CAS、成員快照重查、事件 hash、私人通知。先隔離 PostgreSQL 測試；未部署、未接 Edge handler。真實產品 AC 未完成。
- Edge HTTP host 已實作：每次驗 Auth /user，服務角色與使用者 token 分離；只接受受控 action，get 回安全投影及本人條件；用同一 Runtime 計算，SHA-256 事件 hash、CAS RPC，拒絕 body actor/state。新增 HTTP boundary 單元測試（替身 RPC/Auth，不是真服務驗收）。尚未部署。

- [SQL 版 CI 47591461442](https://github.com/NFF98/ifwee/actions/runs/47591461442) 與 [Edge 版 CI 47591605649](https://github.com/NFF98/ifwee/actions/runs/47591605649) 全數 PASS；隔離 PostgreSQL 16 組（原 11＋新增 5）。Edge handler 使用替身 Auth/RPC 的測試不代表真實 HTTP。
- 2026-12-06 專用 Supabase 套用 20261206010953 runtime_persistence；四表 RLS=true，anon/authenticated 無 SELECT/INSERT，四個 public runtime RPC anon/authenticated EXECUTE=false、service_role=true；A/B 內建版本 1 已 seed。Security Advisor 僅 5 項 RLS 無 policy INFO（四表及 invites 故意封鎖）；無額外警告。實際 migration 已同步。
- Edge ifwee-runtime v1 已部署 ACTIVE，verify_jwt=true，source commit 03cd97bb，bundle SHA256 750122739f45c14a76c4c38cff884f0b54745861d8ccccde7a522b4ebded62a0；平台部署狀態非真實 HTTP 驗收。未配置 Hosting、真 Auth、跨帳號實例互動與 A2UI React Renderer，產品 AC 均不得報 PASS。下一步接前端 catalog/create/get/command、共用 renderer、同 group revision-only 補回與真機 UAT。

- PR #7 已合併 main 0b466645；[最終 CI 47591816665](https://github.com/NFF98/ifwee/actions/runs/47591816665) PASS，專用 Edge v1 與四筆 migration 已核對。

## Sprint 1 — 聊天室共享功能卡片（進行中）
- 先加入 A2UI 安全 surface parser 與攻擊/動作測試；僅允許固定版本/元件、已知 path、有限樹及事件。未開放任意 renderer 或遠端載入。

- Chat 實際接入 ifwee-runtime Edge 的 catalog/create/get/command；同一 private group channel 接 function 通知，GET 補回、focus/reconnect/15 秒保底。手動建立，截止時間可選；主辦者配置/本人條件/確認/競賽共用 SafeSurface。未知結果保留原 operation ID 手動重試，不自動重送。待確認操作僅本次卡片記憶體，切群/重新整理/登出會清除；新 revision 重設未送草稿且介面明示。隔離 renderer Playwright 測試已加入；真 Auth/HTTP/Realtime/真機尚未驗收，CI 待核對。尚無成員選擇器（指定成員用 ID），driver/host 授權 UI、持久 outbox、模板分享仍待完成。

- CI 47595749931：4/6 Playwright PASS，兩個 A/B 操作測試於 select accessible name 精確定位逾時；SQL、npm check PASS。修正實際 ChoicePicker 的 aria-label，不修改測試預期，重新驗證。

- Founder 已啟用 GitHub Pages（repository has_pages=true）。新增 main CI 成功後 Pages 部署工作、子路徑資源/邀請/登入回跳與隔離 PWA 路徑 Playwright。缺 repository variable VITE_SUPABASE_PUBLISHABLE_KEY 則部署安全停止；需 Founder 設定公開金鑰與 Supabase Auth 回跳。尚未上線。

## Batch Factory（候選）
- main 92b54c1 已部署；[Pages run 47605137038](https://github.com/NFF98/ifwee/actions/runs/47605137038) PASS。[UAT #9](https://github.com/NFF98/ifwee/issues/9) Founder 回報首次六項線上 smoke 成功，未將雙帳號/真機 AC 標 PASS。
- 新增離線批次工廠驗證；限制 metric 類、既有 Runtime/Adapter/Renderer、獨立 schema、計分/並列/重放/授權/上限/截止測試；模型輸出仍需人工審核，不得自動發布。Function C 尚未生成及發布。

- CI 47607522414：Registry 隔離 SQL PASS；工廠兩個測試 RUNTIME_FORBIDDEN，原因為測試器第二位成員 join 遺漏 actor；修正測試器（Runtime 不改），另強化 service_role 直接表 ACL、C 的官方 A2UI schema 檢查。候選 C 為本對話手動模型生成，仍需驗證與 Founder 批准，未發布。

- CI 47607672625：43 項單元測試及 Registry SQL 通過；typecheck TS2339（callback 中 union 縮窄），保留已縮窄 divisor 常數後重跑，未改計算。

## Chat-derived 修正（候選）
- Founder 回報雙帳號註冊、邀請、互傳成功；A/B 卡片不可見。線上 log 144 POST 200、2 POST 403，現有 catalog 每群組可回兩模板；未證明前端卡片正常。原 UX 只把聊天建議導向模板選單，與 Founder 的聊天衍生目標有落差。
- PR #10 工廠/Registry CI 47607802832 PASS 已合併 main 79e982a；尚未套用 Registry migration 或發布 C。
- 新增 chat-draft：每則訊息直接手動衍生，最近五則本地建議，抽取活動名稱/費用/人數或單項競賽/係數，必要參數不猜測；確認才以 create_derived 建立具有自己標題與初始 config 的單一實例。底層 A/B 是安全 capability，不再是主要選單。server 驗證、SQL 僅允許 base program/UI 規則；原 Registry 不變。未知玩法顯示未支援（尚無 APP 內批次送審），不假裝可任意生成。CI/正式 SQL/Edge/PWA 更新待完成。

- 進一步查詢：2 個帳號、2 個群組、3 則訊息、2 個實例（活動 revision 2 collecting；競賽 revision 1 accepting_entries），證明曾建立和操作，不證明雙方 UI 或完整驗收。新增共享卡片計數與首次/新實例自動顯示（僅讀取）；複合/否定聊天不硬套單項。PR #11 待全綠與 staging 部署。

## 正式 Chat-derived staging 部署（2026-12-06）
- PR #11 CI 47612960284 全綠：11 contracts / 48 unit / 22 SQL groups / 7 Playwright；main 3469755。專用 Supabase 已套用 20261206053747_batch_registry、20261206053759_chat_derived；下列 migration files 為實際雲端歷史快照。Edge ifwee-runtime v2 ACTIVE、verify_jwt=true，SHA256 6271664f0c27b515cf362b3cabbe312887c749bd57e1c93d0525d0fb89fa79b3。正式 DB rollback smoke PASS（派生規格、catalog、replay、任意 program 拒絕），兩舊實例保留；RLS/ACL 確認。security advisor 7 intentionally no-policy INFO，1 auth_leaked_password_protection WARN，尚未啟用（不自行購買）。main Pages run 47614069103 待完成；真實 UI UAT 尚未跑新版，C 未發布。

## Dynamic Card Generation Engine（候選）
- Founder 回報卡片混亂、無法理解；同意先完善動態生成引擎，不逐張硬修。凍結新增功能與 PR #13 部署（該 PR SQL CI 尚失敗，非本項前置）。
- CARD_DESIGN_SYSTEM 定義固定語意區塊與動態資料、依本人狀態選唯一主動作、收合次要設定、A2UI 及 30 則測試閘門。先建立規格與測試，再實作；真人 UX 尚未驗收。


## 共用生成引擎設計修正（待審核）
PR #14 e4c6d18、CI 47618733533 及 main Pages 47621118106 PASS；v0.1 只有兩類能力狀態 UI 編譯，真機 UX 未完成，非通用組合。Founder 要求 design doc first；新增 DYNAMIC_GENERATION_ENGINE.md、關聯 SSOT 與 AC-20。暫停新程式/PR #13 部署，待 Founder 審核 P0。無 DB/APP 程式/付費變更；AC-20 NOT RUN。


## Experience Compiler v0.3（設計提案）
Founder 認為 v0.2 過淺。PR #15 深化 3 份核心契約：EXPERIENCE_COMPILER、EXPERIENCE_LAYOUT_CONTRACT、EXPERIENCE_QUALITY_GATE；新增 AC-21，保留 v0.1 相容及 v0.2 功能圖。P0 審核未完成；未改任何產品程式、SQL、部署或付費，品質與通用組合尚未實測。


## Design Intelligence P0 深化（2026-12-06）
Founder 同意深入設計；新增 DESIGN_INTELLIGENCE.md，離線30個語意樣本原型另交付。Chromium 5種寬度（320–1280）、30張卡渲染與頁面水平溢出、淺色 CTA高度及4種本地示意輸入 PASS；file:// 環境阻擋改同一HTML set_content。不是語意生成、Runtime、真機或美學驗收；AC-20/21 NOT RUN，原型源碼未入庫。正式 APP、DB 不改，待 Founder 審查。


## Adaptive Function v0.5（P0 設計）
PR #15 更新 ADAPTIVE_FUNCTION_ENGINE.md、AC-22、獨立 design-lab/adaptive-confirmation.mjs。30欄位＋3流程合成決策 probe PASS；首次3缺項/重用1缺項/最後僅可預覽，不能自動承諾。輸入人工構造、授權假設，未接聊天/真 Auth/DB/Runtime，不代表 AC-22 或真實詢問減量。無 APP/SQL/付費變更，待設計審核。


## Decision Algorithms v0.6（隔離實驗）
PR #15 新增 DECISION_ALGORITHM_ARCHITECTURE.md、AC-23。低成本字元 TF-IDF/logistic + 符號：62,396 bytes（僅模型）、290訓練/60校準/60測試，49/60正確，支援33/44，11澄清漏辨識、0/16反例錯配，4個事後選定情境32 DOM布局/40操作 PASS。DNS 阻擋下載預訓練模型；人工合成非獨立盲測，未接正式 Runtime/DB/A2UI，原始程式及結果 ZIP 另交付，hash 已記錄。Conditional GO，P0 設計待審，不改 APP/SQL/付費。


## v0.7 語意實驗
同一62,396 bytes模型＋修正符號解析。舊60從49→60，新100從38→94，支援62/66，直接匹配precision 93.94%、4錯配（2個歧義），slot 15/16。首輪凍結結果保留，100新句子與既有語料無精確重複但非獨立盲測。正式GO未達。附件另交付，hash見 SEMANTIC_MATCHING_EXPERIMENT_V07.md，未改 APP/SQL。


## 工程方向鎖定 v0.8
Founder 授權工程實作。停止 v0.7 自製語意模型研究主線；ENGINEERING_EXECUTION.md 定義 P0.1–P2，先版本化機器契約及 typed graph 核心。現有 main e4c6d18 / Pages 47621118106 success；PR13 暫停 SQL failure。新產品 AC NOT RUN。


## P0.1 Graph Runtime 0.2（工程候選）
新增 graph-template/command 機器契約、版本化四種原語與純可信宿主核心、三種 graph 結構與獨立契約/單元測試。0.1 相容、無前端接線、SQL、Edge 或部署變更；CI 待核對。AC-20–23 尚未 RUN。


## Factory v0.2 實作候選（2026-12-07）
PR #16 graph core 已合併 main 647e8c4，CI 47658955902 PASS（13契約/87單元/8既有 E2E）。PR #17 為實際工廠 pipeline（見 CARD_FACTORY_V02.md），legacy Batch CLI 擴充、A2UI graph profile、獨立驗證與100條凍結 synthetic typed intent 測試；首輪16契約/94單元/SQL/build PASS，E2E 一項測試語法錯誤，修正後重跑。未接正式 host/DB/真 AI 授權及實機真人，AC-18/20–23 NOT RUN；無付費/SQL/正式 graph 發布。


## Card factory v0.3（工程候選）
main 8a8ad3f (#17) CI 47768850947 success。新 PR 實作 revision-bound 確認回合、真實差異見證、30組記憶重用配對、摘要/來源 hash、進度語意視覺及可展開排名、通用確認UI。見 CARD_FACTORY_V03.md。CI 待查；正式 host/DB/真人 AC 仍未 RUN，不宣稱95%。


## Persistent Graph Factory（候選）
PR #18 合併 main 2d80525，CI 47770138002：16契約、100單元、18E2E，30合成配對60→30問。新 PR 私有持久化、service-only RPC、Auth handler 路由及真實 PostgreSQL 測試；待 CI，未套用 live migration 或 Edge，無付費。舊聊天及 runtime 0.1 相容。


## Graph factory staging + v0.4 quality audit
#19 CI 47778083187 PASS 合併 603cb8e（5組真實 SQL/HTTP、合成 Auth）；#20 CI 47779539163 PASS 合併 97cdf984（16 contracts/101 unit/18 E2E/Batch queue與跨群重用）。專用 DB 兩個 migration 和 Edge V3 已部署，詳 DEPLOYMENT；無新付費/真人新規格發布。v0.4 品質 PR：先凍結獨立 DOM 驗收、48種寬度/主題/字級/圖組合，12人與長字串、鍵盤、焦點、可展開排名、實際對比/目標尺寸/溢出。結果以 CI 為準，不冒充真人美學或正式 AC-21。


## v0.4 actual quality + memory UI
#21 CI 47804438822 PASS（16 contracts、101 unit、34 E2E，48介面組合），main 9e1dfd4。#22 已開發可見 opt-in/撤銷、只改本次及 stale preview CAS，新增真實 SQL/HTTP 測試與元件互動測試；CI 待核對，未部署 Edge 變更。真機真人、美學與廣泛功能能力仍待驗收。


## 2026-12-07 — Typed logic kernel（工程候選）
- main e94dc785，CI 47807119598 四個 jobs 全綠（含 Pages deploy）；未核對真人手機。Step 2 擴展通用集合/時間區間/數值及布林條件運算，先獨立純核心與測試，詳 docs/ssot/TYPED_LOGIC_KERNEL.md。CI 待確認；未接正式 schema/host/factory/A2UI，無新規格發布、無 DB/Edge/付費變更；工程估算仍 86%，AC-18/20–23 NOT RUN。

- #23 initial local strict typecheck TS2322; fixed via ValueMap without changing runtime or test expectations. Isolated strict typecheck and 6 Node unit groups PASS, including 185 small-domain pairs; full PR CI still required.

- #23 full PR CI 47808395673 bootstrap and PostgreSQL PASS; merged main 9e0483d. New candidate envelope and independent interval oracle regression submitted; CI pending. No production integration or new spec publication; 86% unchanged.

- #24 CI 47813245726 bootstrap + PostgreSQL PASS; merged main 97ff6bf. Candidate host binding adapter adds same-unit checks, set namespace checks, count units and transitive dependency IDs; new PR CI pending. Not production auth, factory integration or semantic proof. No new spec publication; 86% unchanged.

- #25 CI 47814082600 通過並合併至 `f11cb59`。#24 的 main CI 47813919366 含 Pages 通過。#26 開始串接型別化 Factory 的審查案例、雜湊批准、精確介面配對與 Runtime 預覽。工程估算為 87%。

- #25 [main CI 47815461625](https://github.com/NFF98/ifwee/actions/runs/47815461625) 四項皆通過，含 Pages。#26 隨後加入提交人權限、版本、同意、截止及群組結果投影，使用合成身分測試。

- #26 的 `240ef1d` 加入四種結果型別的共用唯讀 A2UI 編譯器。[PR CI 47816496592](https://github.com/NFF98/ifwee/actions/runs/47816496592) 的 `bootstrap` 和 `postgres-rls` 通過，瀏覽器測試涵蓋八種畫面組合。

## 2026-12-07 — PR #26 接手與離線送審（US-08/09、AC-18/20 工程證據）

- 為型別化候選新增獨立 JSON Schema，原始規格與獨立審查案例可經既有 CLI 送審，報告綁定兩份輸入與正規化規格的 SHA-256。CI 新增合成案例的完整送審檢查。
- 保留失敗回歸案例並修正兩個問題。Factory 依正規化後的集合與時段計算案例差異。A2UI 以完整日期及時分顯示擴展年份的 UTC 區間。
- 本機以 Node 22.23.5、Python 3.12.16 執行 `npm run check`，18 個契約測試、126 個單元測試及 lint、typecheck、build 通過。`npm run e2e` 的 43 個 Chromium 測試通過。型別化、舊版 Graph 與 Function C 的獨立 Schema CLI 通過，型別化合成案例回傳 `needs_review`。最新 CI 見 [PR #26 檢查](https://github.com/NFF98/ifwee/pull/26/checks)。
- 工程估算保留 87%。正式持久化與群組讀寫接線待 [投影和同意政策](docs/ssot/TYPED_GROUP.md) 定案。後續須以真實 PostgreSQL 驗證授權、CAS、重放及回補，再補真 Auth、雙帳號與真機驗收。本輪使用零付費 API；AC-18、20–23 正式驗收仍為 NOT RUN。

## 2026-12-07 — 型別化 Runtime 正式接線（US-04/05/08/09）

Founder 依 D-031 批准私密預設、本人共享同意與獨立隱私驗證，並授權完成合併與專用 staging 部署。接線前基準是 [`a282385` CI](https://github.com/NFF98/ifwee/actions/runs/47823812277) 與本機 `npm run check` 通過。以下門檻需附對應版本的實測證據才上調工程進度。

| 工程進度 | 驗收門檻 |
|---|---|
| 89% | PostgreSQL 中的權限、私密投影、版本 CAS、操作重放、撤回與離群重入測試通過。 |
| 91% | 聊天室使用同一 Runtime API、A2UI 與共用補回路徑，瀏覽器測試通過。 |
| 93% | PR 合併，專用 staging 的 PostgreSQL 遷移、Edge 與 Pages 部署經核對。 |
| 95% | staging 以兩個真實登入身分完成建立、本人提交、同意、撤回、回補及跨群隔離，核對原有 Runtime 相容及零付費 API。產品 AC 仍以 ACCEPTANCE 各自判定。 |

此節建立時維持 87%。進度以後續 CI 與 staging 驗證紀錄為準。

### 2026-12-08 — 工程驗收 95/100%

- 89% 與 91% 已達。PR #26 的 `9b755f9` 通過真實 PostgreSQL RLS、CAS、重放、撤回與成員重入測試，以及聊天室 A2UI 端到端測試。本機 `npm run check` 為 18 個契約、129 個單元，lint、typecheck、build 通過，`npm run e2e` 為 44 個 Chromium 測試通過。[PR CI](https://github.com/NFF98/ifwee/actions/runs/47835201391)
- 93% 已達。PR #26 合併至 `32e7a3a`，main 的 `bootstrap`、`postgres-rls`、`pages-build`、`pages-deploy` 均通過。IFWEE 專用 Supabase 已套用 `20261207144928_typed_runtime_persistence`，Edge v5 的 JWT 驗證已啟用，19 份檔案均與該 main 提交一致。[Main CI](https://github.com/NFF98/ifwee/actions/runs/47838168418)
- 95% 已達。以兩個臨時帳號實際登入 staging Auth，使用已部署的 Pages、Edge 與 PostgreSQL 驗證建立、私密提交、同意、撤回、CAS、重放，以及另一個 Chromium context 自動補回。第三個帳號的跨群讀取及已登入客戶端直接呼叫服務 RPC 均被拒絕。舊版 A/B 與 Graph 的 catalog 可讀。已核對臨時帳號、群組與規格的剩餘數量均為零，全程使用零付費 API。
- 正式 AC-18、20–23 維持獨立驗收，後續仍須取得真實批次 AI、授權發布、真人盲測及實體 iPhone／Android 的證據。詳 [部署收據](docs/ssot/DEPLOYMENT.md)。

## Founder UX feedback — navigation revision
Candidate separates group list, chat, shared list, individual function detail, new request and settings. Reversible personal browser archive (not server deletion). Factory jargon reduced. No Runtime/SQL changes. CI and Founder UAT pending; product AC unchanged.

- Added isolated typed runtime browser navigation test (create → detail → list → archive → restore → detail); synthetic fixture, not live UAT.

## Founder visual feedback — Sunshine v1
Yellow social palette inspired by Setlog's friendly visual tone, applied to shared UI and PWA identity. No Runtime/SQL changes. Existing independent graph quality suite + brand palette E2E; CI and actual user visual acceptance pending.

- Founder rejected hard yellow, approved Soft Aurora. Revised PR #29 before merge: gradient, glass surfaces, gentle motion and ifwee wordmark without dot; CI pending for new commit. No paid API or runtime changes.

## Soft Lemon v3
Founder approved restrained neutral-first palette after Aurora visual feedback. Replaced previous skins, simplified header/navigation, retained localized gentle glow and reduced-motion behavior; updated PWA identity and browser visual contract. No Runtime or database changes. CI and live UAT pending.

## Sticker Social v6（2026-12-08）
Founder 確認 v6、拒絕 v7。依 VISUAL_IDENTITY 將多色貼紙視覺落到正式共用 CSS、群組、功能清單、A2UI、PWA、離線頁；不修改資料或執行引擎。視覺原型不是正式產品。CI、部署與真人 UAT 待驗證；基礎設施工程維持 95%，演算法強健性基準 NOT RUN。

## Phase B Step 0 — Robust baseline（2026-12-08）
V6 PR #31 merged main 61bef88；[正式 CI／Pages](https://github.com/NFF98/ifwee/actions/runs/48002078472) 四 jobs success。Founder 確認 V6，Phase A 部署完成，真機 UAT 未驗收。Phase B 凍結該 main，現有 18 contracts/129 unit/46 E2E；原始100型別需求92/100、修正100/100（70 ready、15 clarify、15 needs_batch）。新增診斷 corpus、獨立有界 oracle、確認與布局探針及實作矩陣；CI 結果待查。未改正式引擎或資料庫、未增加費用；95% 基礎設施里程碑不變。AC-18/20–23 NOT RUN。

## Phase B Step 0–7 — 強健演算法候選版

- PR #32 的基準提交 `7b0b327` 已通過 GitHub bootstrap 與 PostgreSQL。本機基準 18 契約、130 單元、46 Chromium 通過。[基準 CI](https://github.com/NFF98/ifwee/actions/runs/48003724834)
- 五個引擎的改動、停止條件及適用範圍已入 SSOT。候選目錄完整判斷 6/16 → 10/16，前五主題召回 7/9 → 4/9。記錄現有目錄缺少的組合及跨語失敗。有限域求解、128 組多輪 oracle、四個程式來源變異及門檻重放證據已保存。[正式規格](docs/ssot/ROBUST_ALGORITHM_SPEC.md) · [逐筆證據](docs/evidence/phase-b/README.md)
- 候選本機 18 契約、136 單元、46 Chromium、lint、typecheck 及建置通過。修正版合成需求維持 100/100，包含 70 可預覽、15 澄清與 15 需批次。
- PR #33 接續 #32 審查。程式提交 `f3f1d4f` 的 GitHub `bootstrap` 與 `postgres-rls` 均通過。[交付 PR](https://github.com/NFF98/ifwee/pull/33) · [程式提交 CI](https://github.com/NFF98/ifwee/actions/runs/48008764631)
- 此分支沿用 V6 與既有批次／發布架構。基礎設施維持原 95% 里程碑。獨立真人、真機、真實 Batch AI、部署及 AC-18/20–23 仍待驗收。

## Phase B.1 — 通用引擎精修

- 聊天入口分開主題、語意、執行及客製。精確需求使用正式 `graph_start` 確認，合法的原語組合產生待審規格，來源版本、候選與發布仍各自驗證。無法安全執行的需求保留同意後的批次入口。[精修規格](docs/ssot/ROBUST_ENGINE_REFINEMENT.md)
- 先凍結 108 筆合成原句及預期。B.1 支援 54/54、直接匹配 23/23、客製 31/31，重大錯誤 0。原正向探針的主題召回從 4/9 到 9/9。獨立盲測及產品驗收待完成。[證據與失敗紀錄](docs/evidence/phase-b/refinement.md)
- 本機 18 契約、138 單元、48 Chromium、4 個原定向變異通過。隔離 PostgreSQL 跑過正式確認及客製審批閘門，五條見證路徑最長 3 輪。
- 沿用 PR #33、V6、95% 基礎設施及既有 Batch AI。未合併，已按 Founder 授權部署至獨立免費測試環境。兩個真實帳號確認公開前端登入、雙向聊天、三輪規則確認、多人同步及客製待審閘門；實體手機與真實 Batch AI 仍待驗收。[手機測試](https://nff98.github.io/ifwee-b1-preview/) · [部署與驗收收據](docs/ssot/DEPLOYMENT.md#2026-12-08-phase-b1-獨立手機測試部署)
