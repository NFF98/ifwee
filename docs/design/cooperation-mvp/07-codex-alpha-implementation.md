# CODEX — IFWEE Alpha 1.3 主動喬完整產品工程（唯一任務）
2026-12-13 D-033 Founder 核准立即工程。取代舊版所有工程指令。**Messenger × On-demand Cooperation；Conditional Promise × Gap Intelligence × Common Goal Achievement。** 5 Engines + 7 LEGO + 1 Unified Mathematical Core 不變。重做「喬」的核心能力與體驗，不重建產品、Auth、DB、RLS、Realtime、V6、既有 Runtime/solver/Registry。以 [產品](../../ssot/ON_DEMAND_COOPERATION.md)、[正式八機制數學規格](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)、[Q/AC](../../ssot/ACCEPTANCE.md)、[A/C](05-mvp-acceptance.md)、[四圖](README.md)、[HARNESS](../../ssot/HARNESS.md) 為準。

## 0 基線及安全
在現有 Alpha worktree 保留 git status/diff/HEAD/未提交 WIP/benchmark/測試證據，不 reset/clean/stash pop 覆蓋。fetch origin/design/alpha-1.3（本文件所在分支）及 implementation/alpha-1.2，核對實際分支差異；從現有有效工程建立 implementation/alpha-1.3 整合分支，安全合入純設計，保留所有較新本機成果。不要把尚未 push 當不存在。main/V6/B.1/現行 Alpha1.2/正式資料不動。若本地有衝突先保護成果、釐清相容，不能盲目覆蓋。
先取得 Founder 回報10案全FAIL的原始 matrix/trace；若不在本機標證據缺失，仍完成其他工程。保留原100案、30案既有報告、200語意草案及爭議；不以任何舊分數當新版通過。凍結獨立 oracle/gold/held-out/分母、A/AC/ODC/Q 驗收及安全反例；未見答案不由開發者調參。真實付費、私人聊天送第三方、支付/部署額外資源未核准，adapter 預設OFF，不能因無 key 停止無費工作。模型官方 API/政策核對後鎖版本；Gemini主力，不進行供應商競賽。

## 1–4 主動喬入口、AI、語意、共同確認
停用一般聊天的自動掃描與建議；新增固定「喬一下」、多選與手動方向、資料授權預覽、非同步私人草稿、使用者修正及相關人共同目標/成功條件確認。正常聊天 ACK 路徑獨立。實作 server-side consent、selected IDs/hash、expiry、provider、budget、idempotency、revocation、RLS/actor、結果發布版本閘。不授權的其他人訊息不送；prompt injection 作不可信資料；typed Semantic IR 的必要/充分/AND/OR/NOT/量與單位/來源/未知；模型不得作權威承諾。明示手動/ mock 走產品流程，但不得當真AI。所有新 schema、migration、tests 及 API/DB docs 同步。

## 5 合作智慧強化（P0，不可只重做UI）
依統一核心逐項工程化，寫實際 math contract、適用域、失敗界與證據：
1. Dynamic Constraint Hypergraph：每人雙向需求/供給/條件/偏好/授權/未知/期限；事件依賴索引、局部失效及全域重新驗證。
2. Gap Diagnosis：feasibility oracle、QuickXplain/MUS 最小性證明、MCS/hitting-set 合法修復；硬條件不自動放寬，unknown不作unsat證明。
3. Symbolic Hypergraph Planning：從目標反向索引 operator effects、typed unification、跨七LEGO多步候選、前置及作用、守恆、授權、provenance；等價狀態去重與有證明剪枝；未知只生成假設分支。
4. Multi-objective Solver：整合舊活動與 PR35、專用匹配/flow/精確枚舉、適合時CP-SAT/MILP；合法 Pareto/lexicographic，不亂加權偏好；獨立前向見證；超時保留有效 incumbent、bounds、UNKNOWN。修 planner.ts 截斷丟解與 TC051 等誤判；不可僅調大 work limit。
5. Counterfactual：對 repair、actor、predicate 及每種合法多值/條件回答模擬重新求解，計算可達性與品質界，供需角色可反轉；不把未答當否定。
6. Adaptive Decision Policy：重點替換/擴充 inquiry-policy.ts 的固定二元、12問題限制；用有限 AND-OR 多輪、minimax regret、時間窗、等待/通知成本、拒答、探索預算、停止；小域獨立全樹 Oracle，大域可證明界/有限近似。不能假造回覆機率、純 minimax 遇拒答退化要如實處理。輸出 who/what/when/how/confirm/stop 的可核對 DecisionIntent，不用固定問卷或固定詢問順序。
7. E04 actor-specific A2UI：動態選項、可自訂、拒絕、稍後、回聊天，無需操作者保持安靜；驗證每個選項的合法性及資訊價值，布局/掃讀/操作最小化，沿用V6；不按場景硬寫卡片。
8. E05 CEGIS：typed registry/function/discovery/operator/interaction，獨立反例修正、未見盲測、真人批准及 immutable version；既有工廠重用，不自動發布、不共享私人資料。真AI batch需相應授權。
先一個完整產品 vertical slice（未知接送＋費用＋時間多步互補），再七LEGO跨場景、需求者變供給、拒答/改期/撤回/新條件。既有 E01–E05 與同一 solveRound/Runtime/權威資料接線，禁止建立第二產品或逐案特製 handler。所有數學機制真正進入完整產品流程，不止單元研究。

## 6–8 版本、成功、打賞
修 REVISION_CONFLICT：區分 state/goal/proposal/consent/success revisions、CAS與冪等；同版連續兩人確認不得互相失效，實質變更依 dependency footprint 及共同政策重新確認。修 TC003/TC041/TC051 及原10案根因。成功判準預先共同確認；feasible/committed/partial/disputed/expired 均非 achieved；本人履行與相關人確認才達成。達成後可選略過的打賞意願（明示不扣款），禁止真支付及代付；未來成功費契約 disabled，定價/退款另批准。

## 9 完整產品驗收及交付
先原10案目標10/10，再原100案≥95%、安全100%、ODC-01–12、A01–20/C01–08、AC、Q01–08。六大技術各95%單獨報告，WHO/WHAT/WHEN/HOW決策與UX亦硬閘；真實比較舊方法/問卷/順序/貪婪/Oracle，真人對照純Gemini/人工需實際證據，不能用合成代理當真人。每項統計分母、置信界、失敗、覆蓋、最佳性界、成本/P95及容量（12/20/30/50/100/200）。盲測 gold 需獨立真人標註；無API預算/真實標註則 BLOCKED，不假造95%。原失敗案改通用機制，不硬寫答案。連續同問題3次未解保留阻礙並繼續其他項。
執行 npm run check、lint/typecheck/build/unit/schema/RLS/integration/Playwright/CI。輸出 Excel Matrix、HTML可視報告、results.json、截圖/錄影/去敏感trace、commit/命令/環境/實際退出碼；新舊測試映射（僅替換不適用的背景AI期待）。保留原測試。更新本機開發文件及實際 API/DB schema，清除剩餘衝突指令。
交付一份 implementation/alpha-1.3 整合PR、實際程式、可回滾遷移、可操作本機產品入口；新獨立 Alpha1.3 部署須核對隔離/授權/免費額度，未批准不動既有部署。兩個真實帳號＋群外驗證；真機 Founder UAT 只測完整APP。進度只按實際證據，沒有真AI/人審/真機/部署不宣稱通過；沒有商業實際達成不宣稱MOAT。每次回報：完成狀態、責任、下一步、阻礙。一次執行到所有可完成工作完成，不因非必要選擇停下。
