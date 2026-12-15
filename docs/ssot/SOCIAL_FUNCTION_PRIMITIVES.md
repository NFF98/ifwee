# IFWEE Alpha 1.4 — 底層 Runtime Primitives 與七 LEGO

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
高層七LEGO實際 registry L15–21：SHARE/SWAP/SPLIT/MERGE transfer、SUBSTITUTE convert、RESCHEDULE/DELEGATE reserve。capabilities生成帶tag候選，composition/solveRound驗見證；底層舊安全數值/角色/狀態原語相容。註冊不等於各domain/交叉組合達標；Q02逐原語及跨原語獨立驗證。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE 底層 Runtime Primitives（Alpha 1.3 兼容）

七個合作 LEGO 為 SHARE/SWAP/SPLIT/MERGE/SUBSTITUTE/RESCHEDULE/DELEGATE；不是下方底層執行 primitives 的替換清單。其 typed operator 契約見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) §3。

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。

> 七合作LEGO為高層可組合能力，既有typed原語是實作基礎；不是七套runtime或七個固定功能。新增能力需有版本、型別、授權、前置效果及證據。

狀態：能力藍圖，尚未實作。原語是小型、可測試的程式能力，不是 AI 提示詞。使用者透過模板組合，AI 只可使用已發布且允許的能力。

## 1. 能力表
| 原語 | 人話 | MVP 支援範圍 |
|---|---|---|
| Condition | 判斷條件 | AND、整數比較、成員/角色存在；GO |
| Formula | 計算結果 | 整數加乘、受控費用分配、半分計分；GO |
| Ranking | 比較名次 | 依分數排序，同分並列；GO |
| Matching | 找出相符組合 | 僅活動條件求解（2–12 人）；GO；通用交換 HOLD |
| Timer | 時間限制 | 伺服器截止時間檢查；GO；背景定時任務 HOLD |
| Counter | 計數 | 參加人數及個人積分彙總；GO |
| State | 記錄及轉移狀態 | 有限狀態、事件與 revision；GO |
| Role | 誰能做什麼 | 主辦者、成員、參與者；GO |
| Random | 隨機結果 | HOLD；將來以伺服器記錄可稽核結果 |
| Collection | 收集多人的資料 | 受控個人條件、運動紀錄；GO；任意共創編輯 HOLD |
| Trigger | 事件觸發 | 使用者操作引發有限計算及狀態轉移；GO；任意自動外部行動 HOLD |
| Permission | 保護私人資料 | 成員、本人與宿主授權政策；GO；模板不得提升權限 |

GO 是規格目標，不代表已交付。七個合作 LEGO 與底層 runtime primitives 分層；不另建獨立引擎。Role、Permission、Trigger 等屬 Runtime 內建宿主能力，非 AI 可自由改動的規則。

## 2. 組合與限制
| Use Case | 組合 | 狀態 |
|---|---|---|
| Agree | Condition + Matching + Formula + State | MVP 條件式活動 |
| Compete | Collection + Formula + Counter + Ranking + Timer | MVP 運動競賽 |
| Disagree | Collection + Formula + State | 後續，保留不同方案 |
| Exchange | Matching + Condition + Permission | 後續，需要雙方同意 |
| Create | Collection + Role + Permission | 後續，需要共創資料模型 |
| Predict | Timer + Condition + Formula + Ranking | 後續，需可信結果來源 |
| Discover | Collection + Permission | 後續，文字/影像理解另評估 |
| Play | State + Trigger + Random + Counter | 後續，不涉及下注 |
| Simulate | Formula + Condition + State | 後續，需要額外模型 |
| Support | Matching + Role + Condition | 後續，需要資源與安全規則 |

表中是可組合的方向，不能保證所有現實需求都能由這些積木完成。涉及自由文字理解、圖片辨識、真實世界結果及外部服務，不會自動獲得能力；先以本人輸入或人工確認支援，其他另提規格。

## 3. 運動競賽範例
模板參數：活動種類 run/swim/gym、係數（每分鐘的半分單位）2/4/1、截止時間。
事件：join_function、submit_entry；僅本人可加入及提交。每筆分鐘為 0–1440 的整數，累積上限依 Runtime 規定；不允許任意文字作公式、不接受負數。紀錄屬自我申報，不代表運動真實性已驗證。
計算：每筆半分 = 分鐘 × 係數；按本人彙總後除 2 顯示；排名分數降序，同分並列（1、1、3），同分展示順序以穩定 ID 決定。係數限 0–20 的整數半分單位，避免任意精度與超界。不同模板係數必須建立新版本，不能修改正在進行的計分規則。
測試：30×2 + 20×4 + 40×1 = 180 半分 = 90 分。分數90、90、65 → 名次1、1、3。1 分鐘重訓 = 0.5 分。重複事件不加分；非法種類、負數、替他人提交、截止後提交均拒絕。

## 4. 條件式活動範例
Condition + Matching + Formula 依 CONDITION_ENGINE 的測試向量求解。6400 日圓、8 人可行時每人800；8800 日圓、最低6 人時無解。以原語註冊方式接入 Runtime，不另設活動專用即時通道。個人預算仍是私人資料。

## 5. 新原語發布
新增前先證明既有能力無法表達需求；由開發者定義型別、版本、確定性、權限、複雜度上限、錯誤碼、測試及相容性。PR/CI 通過後才登錄到 AI 工廠及 A2UI 可用能力清單。AI 不得發明未登錄的原語並假裝可以執行。

## 第三種功能驗證
為測試可組合性，Formula / Ranking / Collection 的數值紀錄設計為通用 metric，不限運動分鐘。新模板可指定 metric key、整數上限、權重、顯示除數與單位；省錢競賽以日圓整數記錄、權重 1、除數 1。仍為自我申報，不驗證帳戶或收集金融憑證。正式 Function C 必須由批次 AI 生成與審查，不可用手寫模板冒充。
