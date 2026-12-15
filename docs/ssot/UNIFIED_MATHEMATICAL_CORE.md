# IFWEE Alpha 1.4 — Unified Mathematical Core

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
D033 八機制完整數學規格保留；D034–D037 優先於歷史範圍、固定分支門檻及效能策略。5 Engines + 7 LEGO + 1 Core 不變。現行語意輸入手動/本地確定性草稿，Gemini僅未啟用歷史設計。現行實作：domain typed模型、minimalConflict/minimalRepairs、capabilities→composition→solveRound、bounded planner/independent witness、consented worlds/adaptive-policy、actor A2UI、有限Factory CEGIS。[20項來源及缺口](../design/alpha14-reconciliation/09-core-traceability.md)。
- 令N為群組active成員、A為合法貢獻者、w為相依度；N≤30 Personal不意味所有函數可處理A=30，Graph/Typed仍有12人域限制。
- 等額活動若恰有k個合法候選，唯一k集合可用既有費用分配及完整見證驗一次；work=1計搜尋候選而非總時間O(1)，仍有排序/傳播/見證成本。零上限且所有允許分攤為正可直接證無解；真預算耗盡UNKNOWN。組合27世界證無解與顯式budget=1截斷分開，歷史舊測試保留。
- 一般有限搜尋的可行見證與完整性、Pareto bounds、MUS/MCS oracle、AND/OR/minimax條件均保持原規格。不能以partial frontier或未知冒充全域最佳/無解；一般 tree decomposition/Benders、全域複雜域、Q01–Q08與200ms/2s P95未證。
- 共同preview依lease/fence/current revision與合法共享輸入；個人投影不得混入共解或跨人重用。新transport與admission非數學正確性的替代。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 — Unified Mathematical Core / Adaptive Multi-Agent Cooperation Optimization

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

2026-12-13｜Founder 核准強化方向 D-033｜數學規格與工程目標，非已實作證明。
產品政策見 [主動喬](ON_DEMAND_COOPERATION.md)。5 Engines + 7 LEGO + 1 Core 不變。保留舊活動精確算法與 PR35 多步規劃，在同一權威入口 solveRound 下整合；不得以另建研究產品代替。以下八機制共用同一 typed constraint IR、revision、授權快照與驗證器；不是八個新引擎。

## 1. Dynamic Constraint Hypergraph（E01/E02）
S=(G,K,H,P,A,T,V)：G 已確認共同目標及成功條件；K 已確認且有授權之事實；H 硬限制及條件承諾；P 本人明示偏好（區間、序位、可接受集合、unknown）；A actor/consent/可詢權限；T 時間/資源期限；V schema、registry、goal、proposal、state、consent revisions。每人可同時是需求/供給方，角色由本次可用條件而非身份決定。資源節點 typed (kind, owner, unit, quantity/domain, time, location/scope, provenance, version, visibility)，超邊描述多個輸入共同產生效果。條件有 necessary/sufficient/iff、AND/OR/NOT、比較、互斥、時空、容量及依賴；willingness 不等於 commitment。供需/偏好皆為本人確認，未答/拒答/暫緩/撤回/不共享分離；不共享原值及其衍生資訊不進群組求解。已知事實不因他人推測而改。Gemini 只將明示授權資料轉成帶 evidence spans 的 draft IR；數學檢查自洽不能證明人類本意。確認後才提交。
W(K) 是批准有限域及硬限制下與 K 相容的可能世界；未知域無安全界則 unknown，不任意補數值。事件變更 K、H、P 或 A 時以依賴索引 invalidate 相關候選/問題/投影、incremental re-solve，最終全域驗證，不無條件重置所有確認。

## 2. Gap Diagnosis（Core/E02）
定義 feasibility oracle F(K,G)；先以可執行已知資源求解，再以合法假設資源產生上界。區分原方案衝突、已知不足、未知供需、搜尋截斷與真正有限域不可行。對證明不可行的硬約束集合用 QuickXplain / deletion-based MUS：反覆測試子集合，輸出 inclusion-minimal conflict（每刪一條即不再不可行）；不等於最少基數。用 hitting-set / MCS 枚舉可允許變更的修復集合（資源補充、替代、本人同意的軟偏好調整）；不可把硬條件作可鬆弛變數，假設鬆弛僅供診斷、本人另行選擇修改並重新確認。若 oracle unknown，不生成 MUS 證明。多組 conflict 及修復路徑保留來源、版本、界線；不得以總量差或固定原因詞替代真正相依性。

## 3. Symbolic Hypergraph Planning（E01/E05/Core）
Registry 每個 LEGO operator 有 typed ports、actor eligibility、preconditions/effects、resource balance、time/consent、bounded domain、objective contribution、provenance、version、validator。SHARE 容量和重疊時段；SWAP 雙向/循環交換與各人同意；SPLIT 整數分配與守恆；MERGE 兼容資源集合覆蓋；SUBSTITUTE 經批准替代關係及本人接受；RESCHEDULE 時間區間/相依/可用性；DELEGATE 技能/容量/時段/責任及本人意願。不得將七類當七套 APP。以目標回歸 AND-OR / typed hypergraph 搜尋：從未滿足 predicate 查 effect index，型別 unify 合法參數，加入前置條件，拓展多步/跨原語組合；已知 fact 走確認分支，unknown 走 hypothesis 分支；檢查循環、互斥、守恆、授權、有限 depth/candidate/work/time。對等價狀態 canonicalize、memoize；只有證明 dominance 才剪枝。候選來源及覆蓋界保存；beam/有界搜尋不證明全域無解。保留舊 planner.ts 反向搜尋可證明的專用策略，修正超限時丟棄 incumbent、候選覆蓋/位元上限；先驗證再替換。

## 4. Multi-objective Constraint Optimization（Core）
建立決策變數 x（參與、資源分配、LEGO 操作、時間、金額、任務）；所有 H、資源守恆、角色衝突、授權及目標政策為硬約束。優先 lexicographic：先達成已確認目標，再依已明示次目標與可比較尺度排序成本、時間、個人負擔及變更；未定權重保留 Pareto 非支配候選、請本人釐清影響方案的差異。不得任意把金錢/時間或他人偏好加總；公平指標採參與者已接受的上限或明示排序。依結構選擇日期交集、min-cost flow/匹配、精確枚舉、CP-SAT/MILP 或既有反向規劃；不可因引入 solver 重建 host 或要求付費服務。外部 solver 不可用時使用可測既有策略，回報界線。小域 exact brute-force oracle；大域 B&B/可證明上下界/獨立分解再驗全域。輸出 feasible（verified witness）、conditional（未確認假設）、bounded-infeasible（完整限定域證明）、unknown（超限/缺域）、invalid-input。保存已驗證 incumbent 即使超時；明示 best bound、gap、searched domain、proof/limits，未證明 optimal 不標最佳。每個 witness 由獨立 forward verifier 從原始授權快照重播全部操作、硬約束、時間、資源守恆、actor/版本；求解器輸出不是權威承諾。

## 5. Counterfactual Cooperation（Core/E03）
對每個合法修復路徑與未知 predicate 建立有限回答分支；比較 baseline witness 與反事實 witness、目標上下界及可達集合。baseline 未確認不宣稱改善。對每個 q 的所有回答 a 重跑 affected constraints，保存 T(K,q,a) 與 feasible set、品質界、可達目標、資源差、受影響 actor、詢問依賴。回答可能同時改多個供需/偏好；自由文字另行本人確認/授權語意轉換；不能硬塞 yes/no。條件資源只產生待驗證路徑。時間變更、撤回、他人回覆觸發 replan；未影響本人義務與方案的事件不失效舊同版確認。

## 6. Adaptive Decision Policy（E02/E03/Core，P0）
q=(actor,predicate,available interval,answer partition,projection,channel,cost,consent,revision)。候選由 gap→repair→predicate→eligible actor 反向生成；只問本人能控制/知悉且有可詢授權的資訊。完全零資料時對稱 actor 不可猜排名，採公平輪替或自願領取探索，最壞可能問遍所有合資格人。答案集合含 yes/no、有限多值/區間、條件式供需、其他、稍後、拒答、timeout；後三者不視為事實否定。待回覆每人至多一項（相關欄位可合併），時窗與通知偏好屬硬限制。
在已確認可比較的效用 U 下，R(K,x)=max_{w∈W(K)}(U*(w)-U(x,w))；x 必須在允許資訊下安全可執行，否則不得 propose。U* 是同目標同權限完整資訊最佳值。若無共同尺度，採 lexicographic/Pareto 的可達性、品質界與互動成本約束；不假造機率或加權效用。
有限 horizon/詢問預算 b 下 exact AND-OR DP：
V(K,b,t)=min{stopLoss(K), proposeLoss(K), waitLoss(K,t), min_q[c(q)+max_{a∈Aq}V(T(K,q,a),b-1,t')]}。
僅在 cost 與 loss 已校準同尺度時相加。時間或預算每步嚴格下降；無回覆可使純 minimax 一開始停止，故另解 responsive conditional policy（明確回覆世界），並以 no-response/拒答最壞安全及成本上限約束；有事先同意的探索預算才執行，不聲稱其為無條件 minimax 最優。無機率不稱 expected VOI；若後續有合規獨立校準分布，另報分布漂移及 robust bounds。
WHO/WHAT：比較多步反事實可行性、regret/品質界與問答成本，選可改變合法結果或減少關鍵不確定性的 q。WHEN：依期限、前置、可回覆時間、同時待答數及等待代價選 ask/wait；不背景監控普通聊天。HOW：answer partition 能區分結果的最小選項集、保留其他/拒絕，對不同答案比較可行性差異；不任意縮限合法偏好域。CONFIRM：proposal semantic digest 與 dependency footprint (actor, obligations, rights, amount/time/scope, dependencies) 比較；僅重新確認實質受影響人，所有必要承諾及全域變更依政策同版驗證，不以最少詢問跳過。STOP：已驗證達到目標與確認品質門檻、無可改善合法問題、有限域證明無解、預算/期限/撤回/拒答/取消；未知保持 unknown。
工程：小域獨立全樹枚舉 oracle；大域用 branch-and-bound、state memo、可證明 dominance、有限 horizon/beam，保留 policy lower/upper bound、work、停止原因；12問是舊實作限制非新產品保證，不得單改常數。記錄每次合法候選 q、選擇原因、預期影響、實際答案、停止及反例（去私人資料）。與 fixed questionnaire、round-robin、one-step greedy、既有 inquiry-policy.ts、full-information oracle 對照。

## 7. Personalized Experience Compiler（E04）
輸入 actor-scoped verified DecisionIntent（question/action, reason, answer domain, effects, required confirmations, expires, revision, privacy projection）。先依 schema/權限/可達/可及性/版本硬閘生成候選；再比較操作數、掃讀成本、欄寬、可理解度、選項數、延遲；無校準權重按明示序位及真人測試決定。320/360/390/430px、200%文字、鍵盤/讀屏及長文字驗收。每人只顯示合法且必要的 next action，最多一個主動作；可展開其他條件/修改/稍後/拒絕；無需操作就保持安靜。區分本人輸入、假設、已知事實、可行、承諾、履行、成功，不暴露未共享資料及可推測原因。不為每種 LEGO 寫固定畫面。沿用 V6。

## 8. Verified Learning Factory（E05）
自願去識別的失敗型別或修正 → AI 合成 typed DSL 候選（功能、operator、discovery、interaction）→ schema/type/semantic contracts → 獨立 oracle 找反例 → 修正（CEGIS，有限迭代）→ 凍結未見盲測、回歸、安全、人審 → immutable approved registry 版本；未知/驗證不完備保留待審。CEGIS 只能保證已證明的有限域或性質，不宣稱證明任意人類語意。不得 auto-publish、自我改權限/任意 code、拿同一 AI 生成答案當獨立 oracle 或跨人重用私人聊天。已批准功能離線於 AI 仍可執行；新原語須開發者 PR/CI，七 LEGO 保留。

## 9. 統一實作及驗證
現有五引擎 E01 語意/功能選擇、E02 供需及客製、E03 決策、E04 介面、E05 Registry/工廠。單一 solveRound 契約：trusted group/round/revisions + approved specs + confirmed IR + legal unknown domains + budget → verified plans/gaps/decisionIntent/quality bounds/proof limits。權威 Runtime/DB 以 CAS/冪等、RLS、server-derived actor 保障；聊天 ACK 獨立。保留 A15 舊活動/PR35 等價回歸、舊實例版本及 12/20/30/50/100/200 人容量矩陣；100人代表性 p95≤200ms 是目標不是保證。完整產品驗收詳見 [ACCEPTANCE](ACCEPTANCE.md) 與 [05](../design/cooperation-mvp/05-mvp-acceptance.md)；先修10個已失敗案例，獨立保留盲測；六大技術各95% 不得平均抵銷。
## 研究依據（方法來源，非本產品成績）
- Junker, QuickXplain: Preferred Explanations and Relaxations for Over-Constrained Problems, AAAI 2004.
- Bessiere et al., Constraint Acquisition via Partial Queries, IJCAI 2013, https://ijcai.org/proceedings/2013/78
- Boutilier et al., Constraint-based optimization and utility elicitation using the minimax decision criterion, Artificial Intelligence 170, 2006.
- Google OR-Tools CP-SAT solver status and optimization: https://developers.google.com/optimization/cp/cp_solver
- Horvitz, Principles of Mixed-Initiative User Interfaces, CHI 1999, https://doi.org/10.1145/302979.303030
- Solar-Lezama et al., Combinatorial Sketching for Finite Programs, ASPLOS 2006 (CEGIS).
