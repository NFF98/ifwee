# IFWEE Alpha 1.4 — A2UI 元件目錄

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
保留現有wire與元件白名單、可信宿主 action meta、禁止任意程式/URL/CSS。現行 adapter.ts、SafeSurface.tsx、typed-result.ts 依權威投影產生合法 UI；合作輪次另有 React 專用畫面，不能宣稱所有新卡皆已由通用compiler生成。A2UI 1.0 是歷史目標，無未經驗證升版；Q07/手機/讀屏仍待。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE 動態介面元件 V0.2

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。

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

## Sprint 0 版本閘門
官方 https://a2ui.org/ 的版本表將 v1.0 標為 Candidate、v0.9.1 標為 Current；官方資料仍可能更新。V0.3 暫以 v0.9.1 wire 格式作 Adapter 基線，v1.0 保留升級目標。Runtime 及模板內部 UI 語意不綁 wire 版本。參考 https://a2ui.org/specification/v0.9.1-a2ui/ 。fixtures/a2ui/ 只提供最小官方格式範例；未通過官方 schema、實際 React renderer、手機互動驗證前，不宣稱 A2UI 整合完成。自訂元件必須有明確 catalog 和授權；不讓 AI 載入遠端程式或動態 catalog。

## Sprint 1 Day 3 Adapter 候選
依官方 v0.9.1 commit aaf3b14ece0688a1818bd968cf2991ed85899d8e 的 server-to-client/common/basic catalog schema，catalogId 固定 https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json（官方 URI 沿用 v0_9）。已加入固定版本 Apache-2.0 schema 與離線驗證測試；packages/a2ui-adapter/adapter.ts 將 A/B template UI 和安全投影轉成三種 wire message；表單 action 轉型後仍必須交由 Runtime 驗權。元件白名單 Column/Text/Button/ChoicePicker/TextField，禁止外部載入與 sendDataModel。含輸入的事件須經固定表單，初版顯式 button 僅 join/decline/request_solve/confirm；configure 的主辦者表單留後續。尚無 React renderer 或 DB handler，手機驗收 NOT RUN。

## 共享功能卡片候選
SafeSurface 解析固定 v0.9.1 wire，白名單 Column/Text/TextField/ChoicePicker/Button；拒絕額外屬性、遠端 catalog、函數、未知元件/路徑、重複/循環/孤立節點。React 只顯示純文字和受控輸入，事件透過 commandFromAction 及 Edge Runtime；主辦者配置表單也用同一 adapter。測試入口 apps/web/test-fixtures 僅 Vite dev server，不進 production build；Playwright 隔離測試使用真 adapter/renderer/runtime，沒有真 Auth/DB。正式手機及跨帳號尚未驗收。

## Dynamic CardPlan（候選）
以 CARD_DESIGN_SYSTEM.md 為 UI 權威；固定 A2UI wire 版本及元件白名單不變。Column 區塊保留 ID 由宿主產生，AI 不得任意設定；CardPlan 根據已驗證能力與本人狀態排列 Header/Summary/Primary/Detail/Settings，所有動作仍經原 Runtime。既有 templates 無需改寫；新實例與批次生成走同一路徑。真機 UX 待驗收。
