# IFWEE 動態介面元件 V0.2

## 原則
A2UI 用來描述介面，而非任意執行程式。目標採 A2UI 1.0；實作第一天核對官方版本、授權、schema 和 renderer 支援，若有差異記錄 DECISIONS，不假造官方欄位。下表是 IFWEE 宿主能力，不聲稱是官方元件名稱。

| 元件能力 | 用途 |
|---|---|
| Text / Status | 文字及狀態 |
| Card / Row / Column | 組合介面 |
| Button | 確認、修改、複製 |
| Number / Slider | 費用、人數輸入（整數） |
| Choice / Checkbox | 選擇、條件 |
| DateTime | 截止時間（含時區） |
| List / Progress | 成員狀態、進度 |
| List / Table（宿主能力） | 排行榜、個人積分與並列名次；如官方元件未支援，以允許的 List 組合 |

## 允許動作
open_action、save_my_condition、request_solve、confirm_revision、decline、clone_template、submit_generation_request、dismiss_suggestion；競賽加入與提交紀錄使用 join_function、submit_entry，統一交給 Runtime 驗證。這些是宿主事件名，不是官方 A2UI 函數名。
宿主 action handler 必須核對登入、群組成員、角色、欄位與 revision；禁止任意 JavaScript、任意外部 URL、SQL、網路請求、檔案或裝置權限。資料綁定只看授權資料，不能用任意路徑穿透私人資料。

## 失敗處理
未知元件、schema 不符或超限：拒絕該卡，顯示文字備援；不影響聊天。介面版本與規則版本一起鎖定。正式 JSON schema 與官方 A2UI adapter 在實作 PR 提交並測試，不把概念文件當作可執行 schema。

## 非共識介面
畫面只呈現該實例允許的資料投影：條件活動顯示可行方案及本人確認；競賽顯示本人輸入、已公開分數及排行榜，不顯示無關的全員確認按鈕。A2UI 事件不得直接修改資料庫或宣稱有權限。規則與介面一併驗證，與 Runtime / primitive 版本綁定。
