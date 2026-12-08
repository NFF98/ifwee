# Algorithm implementation matrix — Phase B / B0 baseline
基準 main [61bef88](https://github.com/NFF98/ifwee/tree/61bef88dcf2605edf4482ae303f7889d76a2b3ba)。Founder 授權 Robust Algorithm Engineering；既有 95% 基礎設施保留。此表為實作核查，不是數學或產品認證。先凍結測試再改程式；各新算法必須補充獨立數學規格、論文來源/適用條件、Oracle 與前後比較。
| 引擎 | 現有數學機制／程式 | 缺口及下一階段證明義務 |
|---|---|---|
| 找對功能 | apps/web/src/graph-discovery.ts：字詞與 CJK bigram 交集、前5名；card-factory.ts：硬式 metric/unit/output set 閘門及兩路 RRF Σ 1/(60+r)；typed-factory.ts：精確介面配對 | 將未解析自然語言候選與本人確認的 typed predicate/意圖分開；RRF 不是語意證明。建立型別、必要/禁止能力、相依及歧義的可判定匹配；測 precision/recall/coverage/錯配。不得重啟自訓 LLM。 |
| 客製 | logic.ts：有界型別 DAG（16 inputs/32 nodes/64 items），集合／整數／布林／UTC；logic-bindings.ts：單位及依賴；card-factory.ts：同意記憶與 slot；typed-factory.ts：獨立案例審核 | 型別通過不是需求可滿足；有限約束模型、可行解/無解/未知、資源邊界、反例導向候選修正及獨立驗證。先在受控有限域，非任意程式合成。 |
| 最少確認 | card-factory.ts chooseQuestion：最大剩餘集合加成本的單步目標；begin/answerProduction revision 綁定；slot/memory/deadline | 明確定義成本、錯誤承諾風險、強制確認、全域多輪 minimax 及可選問題停止條件；未知概率不能宣稱 VOI；比較實際詢問數而非候選數。 |
| 精美介面 | card-factory.ts compileExperience：2–4 個結構候選及固定權重 proxy；typed-result.ts 依結果型別編譯；SafeSurface 安全 renderer | 建立語意資訊／任務依賴、布局硬約束、可量測多目標排名與實際 DOM 校準；不可用自評替代真人。保持 v6 主題及現有導航。 |
| 工廠基礎設施 | reviewCandidate/reviewTypedCandidate，schema CLI，typed-logic-oracle.test.mjs，graph-quality.spec.ts，SQL/HTTP integration，CI | 可重現反例、property/differential/mutation testing，跨引擎與未知需求獨立盲測；真 AI 端到端及真人 UAT 尚未完成。 |
## 證據
[既有部署 CI](https://github.com/NFF98/ifwee/actions/runs/48002078472)：18 contracts、129 unit、46 Chromium E2E；原100組 synthetic typed proposals 92/100（失敗 ID 15–21、83；books_read candidate INVALID_INPUT），修正後100/100（70 ready、15 clarify、15 needs_batch、910 surfaces）。保留兩組原始資料，不把拒絕算生成。30 組合成記憶配對 60→30 問（既有 factory-v03 測試，非真人）。
B0 新探針：fixtures/robust-baseline/requirements.json（42 原句＋16 catalog probe），tests/unit/robust-baseline.test.mjs（實際呼叫現有引擎，1024 組獨立 bitmask 複合 oracle、非法輸入、確認與布局32組、候選審核）。結果輸出 ROBUST_BASELINE_JSON，待 CI 核對；新增測試不改任何正式 Runtime/Factory/Compiler/Registry，不對預期失敗調標籤。此測試以同作者合成資料為初始凍結基準，不是獨立真人盲測。正式 AC-18/20–23 NOT RUN。
## 重現
在基準測試分支使用 Node 22：node --experimental-strip-types --test tests/unit/robust-baseline.test.mjs；npm run check；npm run e2e；完整 SQL 走既有 CI。凍結 baseline main commit 與新增測試 commit，後續使用相同 corpus 比較另加未曝光測試；CPU p95 僅同一測試環境比較，非手機效能。未測項不得填估算。現有程式只是基準，不因新增測試或文件稱算法已強化。

## Phase B 候選版

| 步驟 | 實作及工程證據 |
|---|---|
| 0 | 以 PR #32 的 `7b0b327` 重跑凍結探針、工程閘門與 Chromium。 |
| 1 | 本地目錄新增輸出、否定與單位閘門。權威生產計畫先篩除無法接受本次明確欄位值的版本。 |
| 2 | 離線 Batch CLI 新增有限 DAG 搜尋，提供可行、無解、未知與反例索引。 |
| 3 | 以有界的多輪 minimax 取代新會話單步選擇。以獨立決策樹枚舉 128 個問題庫。 |
| 4 | A2UI 候選新增欄寬限制及以掃讀區塊計算的成本。凍結編譯探針與既有 DOM 套件重跑。 |
| 5 | 工廠驗證加入門檻鄰值及反向超越，型別化審查先驗證獨立 oracle 的型別與正規形式。 |
| 6–7 | 保留逐筆前後結果，執行有界 oracle、來源變異、合成需求、PR 與 CI。 |

詳 [演算法規格](ROBUST_ALGORITHM_SPEC.md)及 [證據與缺口](../evidence/phase-b/README.md)。

Phase B.1 從同一 Registry 基礎加入彼此獨立的主題召回、語意、執行與客製階段。變更及可重現指標見 [精修規格](ROBUST_ENGINE_REFINEMENT.md)及 [實測紀錄](../evidence/phase-b/refinement.md)。
