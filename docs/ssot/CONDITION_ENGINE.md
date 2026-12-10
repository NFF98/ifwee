# IFWEE 多人條件引擎 V0.2

## Alpha 1.2 Conditional Promise（P0）
[Active Cooperation Discovery §§2–5](ACTIVE_COOPERATION_DISCOVERY.md) 保留原活動條件解法，將需求與供給視為同一人可並存的 typed conditional willingness；硬條件、未知、拒絕、延後、正式承諾分離。現有已提交條件的求解作權威核心策略；主動探索用假設反事實、候選詢問與本人確認，不能將假設當作實際資源。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 舊條件求解不再是獨立產品引擎；直接計算／精確枚舉納入統一核心，保留最大人數、費用、相依條件、排序及同版確認語意，先等價回歸再移除重複程式。

## 目標
不是預測誰會來，而是根據本人已提交的意願，找出條件同時成立的候選方案。計算結果不是承諾。

## 輸入與規則
MVP 每活動 2–12 人、總費用非負整數日圓、minParticipants / maxParticipants、候選參加者與角色、截止時間。
每人狀態：未回覆、拒絕、無條件願意、條件式願意。僅後兩者可進候選；無條件者也可因容量被排除，清楚說明。
條件 DSL 只支援 AND、費用上限、最低人數、指定成員在組合中、指定角色存在。角色由本人或授權主辦者確認；不得從聊天推定。無效欄位、循環語法樹、超限及未知運算拒絕；參與者相互依賴是合法問題，不是遞迴執行。

## 求解
枚舉候選成員的所有非空子集（最多 4095），檢查活動人數上下限、每位入選者的全部條件。按最大人數、較低每人費用、穩定 ID 順序決定排序；同等方案可提示替代選擇，不自動決定。固定輸入固定結果。
費用按整數日圓分配：floor(總額/人數)，餘數依穩定 ID 分配，確保總和相等；個人費用限制用實際分配值。無解回傳 none，不能虛構方案。未回覆與拒絕不可默認加入。
伺服器權威運算；客戶端可用公開輸入預覽，但不可擅自讀其他人的私人條件。

## 狀態
draft → collecting → feasible / infeasible → confirming → confirmed；cancelled / expired 為終止狀態。可行只表示目前存在組合。方案 revision 變更時清除舊確認；所有選中者明確確認同 revision 才 confirmed。拒絕或變更條件重新求解，確認後重大變更建立新 revision 並通知。截止後禁止新確認；不自動付費或預訂。

## 測試向量
4 無條件 + 2 上限1000 + 1 最少7 + 1 最少8：
- 6400、最低4、最高8 → 8 人，每人800。
- 8800、最低4 → 4 人，每人2200。
- 8800、最低6 → 無解。
- 6401、8 人 → 1 人801、7 人800；總額守恆。
- A 要 B、B 要 A：兩人同時存在可行，不把循環依賴直接拒絕。
- A 要已拒絕的 B：A 不可進入方案。
- 未回覆、過期、版本衝突、超過12人、未授權修改、重複操作，均測試。

## V0.2 模組定位
本引擎只是 Social Function Runtime 的條件求解能力。僅被條件式活動模板呼叫；競賽、共創及其他不要求群體共識的功能，不經本引擎的確認流程。求解規則、費用及現有測試保持不變。Runtime 負責共用權限、事件、交易及版本；本引擎不得另設獨立的訊息同步後端。

## V0.3 方案版本與操作版本
每次成功 command 會增加 instance revision；方案另有 proposalRevision。只有實際改變條件、費用、參加組合或其他需重新取得同意的方案內容時，才更新 proposalRevision 並使舊確認失效。同一方案下 A 確認後 B 確認僅增加操作 revision，不清掉 A 的確認。confirm_revision 同時核對 expectedRevision 與 proposalRevision；若並行操作衝突，重新取得權威快照，由本人再次確認。正式交易與權限依 DATABASE_SCHEMA、API_CONTRACT。
