# IFWEE Alpha 1.4 — 路線圖

> 2026-12-15 現行基線與實作對照。產品版本統一 Alpha 1.4；保留原始規格/證據，不改批准政策。除本段明確核對的現況與範圍外，下方仍有效的設計、安全及驗收要求繼續適用；舊部署/任務/版本敘述為歷史。非正式產品驗收。

## 現行 Alpha 1.4
現行已發布 Alpha 1.4 候選 82db11f，正在獨立產品驗收；不重啟 Alpha 1.3 工程。A：同版352案及共通缺陷；B：55份 SSOT 和實作/圖表核對；C：只讀 Dashboard。A/B/C 並行，達全部門檻後 Founder 真機；Q01–Q08、人審與真人價值仍各自核對。Business 不在此輪。


## Alpha 1.5 後續規劃（2026-12-15）
Founder 指定參考 LINE/WhatsApp 的訊息操作與基本聊天功能：可見「⋯」單擊選單整合提議合作（Founder 選定主要入口，長按僅可選捷徑）、指定回覆、本人刪除、全員收回、複製、多選、編輯、表情反應、轉傳、置頂收藏及聊天管理。詳見 [Alpha 1.5 Messenger backlog](../design/alpha15-planning/MESSENGER_BASELINE.md)。先完成 Alpha 1.4 固定352案及原品質閘門；不改本輪產品、測試或原有 Messenger 需求。新增功能及政策留待 Alpha 1.5 獨立驗收。

## Alpha 1.5 — 聊天首頁、好友及群組清單（Founder 2026-12-15 確認方向）
- 聊天首頁同時顯示已建立的一對一私聊與群聊，按最近訊息排序，顯示名稱、最近訊息、時間、未讀及靜音狀態；進入私聊不要求先建立群組。
- 好友與群組有各自清楚可見的清單入口（可採聯絡人頁內「好友／群組」切換）；好友列直接開啟私聊，群組列直接開啟群聊，保留邀請、搜尋、接受及治理權限。已有好友但尚未聊天亦可直接開啟對話。
- 建議主要導航「聊天／聯絡人／合作／設定」，聯絡人內好友與群組並列；具體視覺布局待 Alpha 1.5 設計驗收，不視為 Founder 核准每個細節。維持 V6 視覺、可見 ⋯ 訊息操作、共用現行 Auth/RLS、accepted-pair direct conversation 與唯一私聊；不為新清單重建訊息系統。
- 驗收：無教學能找到好友及群組、開啟1對1／群聊、返回首頁；跨帳號隔離、好友撤除或封鎖、群組離開與未讀狀態均由權威資料驗證；不得用列表快取繞過授權。僅後續規劃，不改 Alpha 1.4 產品及固定352案。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 路線圖

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

一次完整產品工程，不重建既有系統、不承諾固定工期。依 [唯一任務](../design/cooperation-mvp/07-codex-alpha-implementation.md)。
| 階段 | 工程與交付閘門 |
|---|---|
| 1 基線 | 保存 WIP；找原10案失敗原因；凍結 gold/Oracle、原100案及 Q 指標；核對 schema/現有程式。 |
| 2 入口 | 主動喬、授權、私人草案、共同目標/成功判準，手動可用；Gemini adapter 預設 OFF。 |
| 3 核心 | 動態供需圖、Gap MUS/MCS、七 LEGO typed planning、求解/見證、多輪反事實決策、個別 A2UI、工廠 CEGIS；修原10案與 revision。 |
| 4 閉環 | 同版承諾、履行、達成、可略過打賞意願；所有硬性條件、安全及回滾。 |
| 5 驗收 | 原100案、A/AC/ODC/Q、六大技術各95%目標、完整產品盲測/容量/CI；獲授權才真AI測試。 |
| 6 交付 | 隔離 Alpha 1.3 環境授權與核對後部署；兩帳號真實流程、Founder 真機生活情境。 |
不動 main/V6/B.1/現行 Alpha 1.2；沒有真AI、實機、批准或部署證據列 BLOCKED/NOT RUN。MVP 後真實商業驗收及支付政策另議。


本輪順序：原始碼稽核及可觀測性→Personal 30 tier→事件配送/單次共同計算/資源治理→adaptive core及五引擎→四報告確認缺陷與安全功能缺口→Codex local handoff→ChatGPT獨立驗收。Business 1000 是後續獨立發布，不在本輪冒稱完成。