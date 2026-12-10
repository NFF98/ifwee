# IFWEE — Unified Mathematical Core V1.5（Founder APPROVED）

## Alpha 1.2 決策契約（P0）
依 [Active Cooperation Discovery §5](ACTIVE_COOPERATION_DISCOVERY.md)，在單一權威核心內增補有限可能世界、反事實候選、可詢問 actor/predicate、AND-OR／minimax 決策、預算與停止策略。已知可行見證與假設 repair 分離；無資訊對稱不可猜排名；無回覆保持 unknown。輸入除既有合法快照增加已批准 discovery/semantic/interaction 版本、可詢權限、回答/拒絕/稍後狀態與詢問成本/期限；輸出共同結果契約增加 certified bounds、候選 question/action、decision reason、search completeness。權威驗證後才呈現，未批准語意不得進求解。保留 PR35 有限已知候選 minimax 及全部舊相容回歸，獨立 Oracle 檢查小域策略；A17/A20 待驗。

---

**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 2026-12-09｜[產品基線](ALPHA_PRODUCT_BASELINE.md)｜[A15 驗收](../design/cooperation-mvp/05-mvp-acceptance.md)。這是工程目標，尚未完成整合。

## 現況與統一理由
- 舊條件法：packages/reference-primitives.mjs solveActivity 及 packages/social-function-runtime/runtime.ts solve；枚舉符合資格者子集，依最大人數、低費用、穩定ID排序；整數分攤守恆；指定成員／角色、最低人數、費用上限；拒絕／未回覆不加入。[舊契約](CONDITION_ENGINE.md) 必須保留作回歸。
- PR35固定 c4b718d96018001bd2e7cb96490bff38ba889d5f：packages/cooperation-intelligence/{domain,planner,questions,privacy,commitment,factory-handoff}.ts。目標回歸、多步 transfer/convert/reserve、Gap修復、minimax問題及見證；已提供候選的有限域，96/100研究工程分數非產品通過。未證明涵蓋舊條件排序、任意大群或自動候選生成。
- 同一求解核心可以有多種算法：專用直接計算／精確枚舉、PR35多步、經證明安全的新策略。統一不是強行用PR35代替所有算術，也不是只改名字、讓兩個完整產品各自維護狀態。

## 契約（Codex 實際建立或映射至既有型別，不要求任意指定檔名）
1. 單一權威求解入口 solveRound（名稱可依既有規範），輸入 trusted group/round/revision、已批准 goal/spec/LEGO版本、硬限制、授權結構化條件/資源/條件式意願、有限候選及合法未知事實、可選已確認基準、deadline、work/time/memory budget。客戶端不提供權威actor或覆寫授權。
2. 同一契約返回 feasible / conditional / bounded-infeasible / unknown / invalid-input、搜尋完整性及最佳性狀態、已驗證見證／相關人／成本／約束／差距、必要問題、容量限制、版本摘要。無資料不猜；沒有可信基準不宣稱改善；未知或截斷不宣稱無解/最優。任何必要成員不得暗中排除；允許部分參加的目標以原目標政策為準。
3. 專用策略：日期交集、同質容量、固定分攤等直接算；舊活動語意使用相容專用方法，保留全部規則、整數成本、排名及可核對替代。不能用資源總和代替有相依性的實際配對。PR35作多步求解策略，保留候選來源、修復代價及必要詢問。新策略經同一驗證；必要時分解可證明獨立子問題並重驗全域，跨組依賴不任意切斷。
4. 共用見證驗證與權威Runtime：所有策略輸出都要對同一原始合法快照核對硬約束、資源/時間守恆、授權、受影響人、版本及期限；驗證失敗不得展示可行或承諾。計算/分享/承諾/履行分離。CAS與權威安全投影共用，UI只讀授權結果、無求解器選擇。
5. 遷移：保留舊實作作相容測試及基準，建立統一入口並映射既有caller，鎖定 A15 等價驗收。以舊完整語意、PR35 oracle、重播和同版確認/撤銷對照；測試通過後才刪重複程式，不刪真正有價值的專用算法。對已部署的舊實例保持相容或版本遷移；不可修改正式資料。
6. 容量：12是現有硬契約，非產品目標。參照06藍圖12/20/30/50/100/200人；明列成員、事實、候選、深度、記憶體、work/time預算；檢查bitmask與資料維度、DB/Runtime相關界線。100人典型有限合作、代表性核心p95≤200ms為未實測目標；不承諾任意大群有解。超限不阻塞聊天，返回可驗證已找到的方案或UNKNOWN，不強制拆群。
7. 驗收：舊活動最大人數／費用守恆／指定人及角色／同等排序／雙向依賴／拒答／版本確認；PR35原Oracle/正反例/最少詢問全部回歸；C01–C08組合、A11容量、A12五引擎、A15統一入口及共用驗證；真實產品中至少兩類結構走同一公開入口並由權威Runtime持久化。禁止只用mock、報告、fixture冒充真實產品；保存實測輸入、結果、commit、CI、失敗邊界及未完成項。

## 不做
不再做兩套平行產品求解器、不為七LEGO各建引擎、不以調高硬限制冒充擴容、不重跑無關95分研究、不加入即時雲端AI。使用者感受到的是新的合作方案及容易操作的體驗，不是算法名稱。
