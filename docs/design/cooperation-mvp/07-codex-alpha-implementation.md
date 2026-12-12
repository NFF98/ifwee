# CODEX — IFWEE V1.5 完整產品 Alpha 實作任務（唯一工程任務）

## 2026-12-12 — 最新唯一工程任務：主動喬（D-032）
Founder 已確認 Messenger × On-demand Cooperation；Conditional Promise × Gap Intelligence × Common Goal Achievement。完整規格、四圖、AI 授權、成功付費及 ODC-01～12 驗收：[ON_DEMAND_COOPERATION](../../ssot/ON_DEMAND_COOPERATION.md)。本段取代下方舊工程順序及零即時 AI、自動聊天建議規則；其餘安全、架構及既有驗收保留。
1. 在現有 Windows Alpha worktree 先記錄 git status、diff、HEAD、未推送 benchmark；保留未提交成果及測試報告，不 reset/clean、不盲目切換分支。fetch design/on-demand-cooperation，從既有 implementation/alpha-1.2（已核對17eea3e）或其更新基線整合這次純文件提交；若本地有新成果，以安全 WIP 分支/commit 或人工合併保留，不覆蓋。不要直接改 main 或已部署版本。
2. 核對真實 repo：標出聊天自動語意偵測與建議入口、現有 cooperation round、typed intent、RLS/版本事件、factory、UI；先凍結新舊驗收映射與完整產品基線。現有六大技術各95%要求維持；原30案16 PASS/13 FAIL/1 BLOCKED 及本地 benchmark 0/200 僅作待核對證據，不充當新成果。
3. 先做完整無費 vertical slice：正常聊天零分析、固定「喬一下」、方向／多選／手動、授權預覽、可取消的私人草稿、相關人確認共同目標和成功判準。移除聊天自動語意掃描及自動建議入口，不移除已批准模板的手動入口。真 AI adapter feature flag 預設 OFF；用明示 mock 或手動資料進行產品流程，不冒充真 AI。
4. E01 統一 Semantic IR（現有 parser adapter 與 Gemini adapter）；服務端驗證 consent、selection hash、版本、資料最小化與預算；非同步 worker 不阻塞聊天；provider fallback 需獨立同意。構造及拒絕 prompt injection、未授權作者、跨群、撤回、重放、版本過期反例。Gemini 模型 ID/價格/資料政策以官方文件鎖定；未獲 Founder 授權不得發付費 API 請求或送真私人對話。DeepSeek/OpenAI optional，不以多家競賽當 P0。
5. E02–E05、7 LEGO、Unified Core、A2UI 重用；以同一權威 Runtime 接目標、本人條件、Gap、私密最少詢問、可行見證、同版承諾、履行。修 REVISION_CONFLICT，區分 state/goal/proposal revision、CAS、冪等事件；本人承諾與實際成功分離。TC003/TC041/TC051 查真因；不硬寫案例答案。
6. 成功契約及打賞：實際履行＋相關人確認預先成功判準才 achieved；失敗/異議/部分/逾期不開成功費。只建 Alpha 測試打賞意願、可略過、明示不扣款、冪等、無代付，不建立真支付商帳號／交易；保留未來成功費的 versioned agreement 介面但 disabled。價格、真支付、退款及法律政策另行 Founder 批准。
7. 完整產品 Playwright：ODC-01～12、A01～20、原有安全及功能回歸；先原30案再剩70案，更新 Excel Matrix，輸出 HTML、截圖、錄影、去敏感 trace 與 results.json。另完成獨立 gold 標註（200草案及8爭議需真人裁決，未取得列 BLOCKED）、同資料比較 local/online/hybrid，報 coverage、錯誤、費用、端到端 P95；沒有 API key/預算則完成所有無費工作並明確列真 AI BLOCKED。六大技術各≥95%不得平均抵銷，Founder 只測完整 APP。
8. 交付整合分支及 PR、可回滾 migration、CI/產品測試證據、可執行本機入口、差異及未測項；保護 V6/main/B.1/現行 Alpha 部署。新的隔離部署與付費需相應授權。非必要選擇自行解決；不可無限循環、假造分數、重建既有基礎設施或停在單引擎研究。
每次回報：實際完成/未完成、誰負責、下一步與精確阻礙。此文件為設計及工程任務，非已實作證明。


**Alpha 1.2（2026-12-10）**｜[Active Cooperation Discovery SSOT](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md) 為新增權威設計；5 Engines + 7 LEGO + 1 Unified Core 不變。Conditional Promise 主輸入 → Gap Intelligence → Active Discovery 動態補輸入 → Common Goal Achievement 最終輸出。零即時 AI；所有新能力仍待實作及 A16–A20 驗收。
## 2026-12-10 最新唯一工程指令（優先於下方舊任務）
Founder 決定停止原 CLI 任務，改為 Alpha 1.2。先保存本機未提交／未推送成果（git status、diff、獨立 WIP branch/commit）；不可 reset/clean 或覆蓋。核對 design/alpha-1.2-active-discovery 最新 commit，PR39 d6dab16 是已核對基線，不假設本地沒有新成果。另建整合實作分支或經安全比對合併新版設計至既有工程分支；不改 main、V6、B.1、正式資料。不要從零重做。
1. 讀 AGENTS、核心 SSOT ACTIVE_COOPERATION_DISCOVERY、ALPHA_PRODUCT_BASELINE、UNIFIED_MATHEMATICAL_CORE、AI_FACTORY、FUNCTION_REGISTRY、四圖、05/06；以 A01–A20 為唯一產品驗收。先核對現有程式及實際回歸證據，列缺口、型別/DB/RLS 遷移和工作預算。
2. 正式凍結有限數學模型、語意 gold labels、反事實 AND-OR/minimax 策略及獨立 Oracle（含無先驗對稱、最壞需全問、全部拒答及成本模型）。研究結果直接工程化於現有核心，不建立替代產品或用論文名宣稱完成。
3. E01 IDEA/Promise 語意 compiler，E05 Approved Registry 的 semantic/function/discovery/interaction/evidence 版本與審批；已批准原語以資料擴充，未知 abstain/自願批次；正式 runtime zero Online AI。
4. E02 本人主動雙向 Conditional Promise；Hybrid Adaptive Input：自由文字與可編輯計算候選、摘要確認；E03 根據 Gap 反事實動態計算問誰／什麼／何時／停止；E04 安全 actor-scoped UI、零資訊 opt-in、拒答／稍後、停止及正常聊天不中斷。單一權威求解／CAS，所有真實承諾須本人同版明示。
5. 先正式聊天完整垂直案例（無料接送條件、完全未知車資源、互補供給、驗證方案、承諾、履行），再泛化至其他原語與未知組合，禁止按共乘 hardcode。執行 A16–A20、C01–C08 及 A01–A15 回歸、安全／容量、真實 batch 與批准重用，記錄測試數據、失敗界線、CI。
6. 交付隔離 Alpha 1.2 真實登入網址、兩帳號實際流程、UAT 指南、驗收矩陣。無隔離環境或真人批准如實列 blocker，絕不冒充 READY。Founder 只測完整產品。遇到配額或安全限制先保存可用 commit、精確續接資訊；不需要每一步請 Founder 選擇，但外部憑證、人工批准及不可逆操作保留必要同意。
下方原任務為相容／歷史基線，所有衝突依本段與新增 SSOT。

Founder 已批准產品核心及架構，請立即進入實際 coding，不再進行設計研究或逐引擎Founder驗收。
**5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。**
Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement。
目標：交付可供 Founder 在 iPhone／Android 以真實帳號及朋友實際操作的隔離 Alpha 產品網址。不是研究Lab、假資料demo或進度報告。

## 0. 唯一規格與基線
先讀 AGENTS、[產品SSOT](../../ssot/ALPHA_PRODUCT_BASELINE.md)、[統一數學核心](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)、[README](README.md)、[Sequence](01-sequence.md)、[Business](02-business-flow.md)、[Data](03-data-flow.md)、[Screen](04-screen-transition.md)、[A01–A15](05-mvp-acceptance.md)、[藍圖](06-mvp-development-blueprint.md)。V1.5優先於舊產品範圍；保留機器契約、安全、已批准UI與已通過測試。
設計分支 design/cooperation-mvp-v1（PR37）為新版規格。已核對工程基線 PR33 phase-b/robust-engines fc007f058e8079c8a9050abfa2d03ea298234469、PR35 research/mathematical-cooperation-intelligence c4b718d96018001bd2e7cb96490bff38ba889d5f（包含PR33依賴）；PR36 30c564187cc11fc8ffbd69e027e64593190ff571 僅診斷／測試資產，不以其Lab為產品。不要假設PR已合併。建立／使用隔離 implementation/alpha-v1.5；從已核對PR35完整工程基線整合V1.5設計分支，對照diff及已存在實作，保留較新的技術契約並同步必要schema/測試。不能盲目覆蓋程式或歷史證據。先 npm ci、Node22、Python3.12、npm run check及原研究測試，記錄基線。main不動。

## 1. 一次實作，按依賴順序持續執行
1. 核對並整合實際代碼、UI、Auth、DB、RLS、Realtime、Runtime、PR33/35；只修缺失，不重建已有部件；保存可回滾commit。
2. 完成M00–M04：真實註冊、Email驗證、登入、復原、邀請、1:1/群組文字、同步、離開、重連；正常聊天預設。提議卡、建立政策、合法本人同意，未成立不啟動合作、不收私密條件。
3. 完成M05–M06：七LEGO typed registry、需求→基本候選生成、原條件策略與PR35整合成一個權威求解入口，依統一核心契約驗證全域見證、Gap、必要詢問、同版承諾、履行及結束回聊天。先完整垂直實作，再C01–C08全覆蓋；不得按場景硬寫答案。原有5項有限數學PASS/2項PARTIAL不是產品完成；補時段及分工候選。原舊條件語意不可退化。
4. 完成E01–E05全部P0：適用功能選擇、合法個人化、最少確認、動態UI、工廠規格生成與重用。M07可選追蹤依批准模板；真實批次工廠驗證及審查入口，禁止即時雲端LLM、假AI結果、自動批准。新可表達組合經真人批准才跨群使用；若人工批准尚未完成，保留待審，不能標A13 PASS。
5. 容量與安全：按12/20/30/50/100/200人壓測；100人典型合作與代表性p95≤200ms為工程目標，未達如實記錄，不任意排除或降級核心。M08全程落實actor授權、RLS、交易CAS、冪等、期限、撤銷、隱私、重放及全域驗證；超限UNKNOWN、聊天不中斷。
6. 依S00–S27含S13A完成真正手機UI、操作、錯誤、等待、取消、歷史；保留批准色彩／字體／版面風格。不得要求使用者選算法、七LEGO或JSON；不新增第二套測試產品。
7. 執行完整自動測試、回歸、獨立Oracle、瀏覽器E2E、兩帳號真實宿主及安全反例，確認CI；逐項A01–A15記錄PASS/PARTIAL/FAIL/NOT RUN，來源commit、命令、實際結果、未驗證邊界。修復可修的失敗，不改測試期待掩蓋缺陷。不要再開95分研究或獨立Dashboard。
8. 在確認既有隔離測試環境、免費額度、憑證及資料隔離後部署Alpha，驗證可登入網址及兩帳號真實端到端流程；不得動main、正式資料、V6/B.1或購買服務。沒有可用隔離環境或憑證時，先完成可執行產品並交付本機測試入口、精確部署阻礙及唯一必要Founder動作；不能聲稱已部署。

## 2. 唯一交付給 Founder
只提供正式Alpha入口（可訪問URL，版本commit、隔離環境），簡潔的日常使用說明：新帳號→邀請朋友→聊天→發起合作→輸入條件→查看有效方案→確認→回報履行→繼續聊天。不要讓Founder操作CLI、JSON、Lab、逐引擎手測；技術證據放repo／PR，不要塞給Founder。
提供一個整合PR、可重現測試、CI、容量矩陣、已知限制、版本及一頁簡明的Alpha UAT說明。真實部署、核心功能、安全及雙帳號E2E完成才標 ALPHA READY；真人實際WOW、真機Founder UAT及真人批准未完成列待驗，MVP PASS只能在全部硬閘及真人驗收通過後宣告。Founder只測產品Alpha，非引擎開發者。
七天為計畫目標，非工期承諾。不要因token不足降標：保存最後可用commit、真實已通過證據、精確續接位置；不重做無關研究。只遇到外部憑證、真人批准或不可逆部署決策才請Founder，其他可解工程問題自行完成。禁止在本次任務只交設計、研究、偽造成功或停止於單模組報告。
