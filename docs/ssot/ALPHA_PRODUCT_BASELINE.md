# IFWEE Alpha 1.4 — Founder 核准產品基線與現行實作索引

> 2026-12-15 15:05 JST same-source report [#7725381001](https://github.com/NFF98/ifwee-test-reports/issues/1#issuecomment-7725381001) supersedes older report availability statements: 86/100, 108/352, 26 BLOCKED, 218 NOT RUN, 20-member smoke FAIL (12 HTTP429). See [UPL conditional engineering contract](NATIVE_FIRST_UPL.md). No product acceptance.

> 2026-12-15 現行基線與實作對照。產品版本統一 Alpha 1.4；保留原始規格/證據，不改批准政策。除本段明確核對的現況與範圍外，下方仍有效的設計、安全及驗收要求繼續適用；舊部署/任務/版本敘述為歷史。非正式產品驗收。

## 現行 Alpha 1.4
**現行產品名稱 IFWEE Alpha 1.4（Personal）**；來源 `82db11f2829b41a5695c77fdfc541b0e2ca0d687`，公開網址 [Alpha](https://nff98.github.io/ifwee-alpha-preview/)，專用 Supabase。伺服器部署計數僅技術 metadata，不是產品版本。

- 產品：Messenger × On-demand Cooperation；Conditional Promise → Gap Intelligence / Active Discovery → Common Goal Achievement。5 Engines + 7 LEGO + 1 Core；Personal 30、Business 1000 未來。[D034–D037](PERSONAL_BUSINESS_ARCHITECTURE.md)。
- 實作：手動/明示選取的本地草稿、同意政策、共享/撤回、差距、同版承諾、履行；普通聊天獨立。無即時雲端 AI 依賴、無付費 API 或真支付。歷史 Gemini 規格僅未啟用選項，不當作現行路徑。
- 現行技術：[系統](SYSTEM_DESIGN.md)、[API](API_CONTRACT.md)、[DB](DATABASE_SCHEMA.md)、[數學](UNIFIED_MATHEMATICAL_CORE.md)、[UX](UX_DESIGN.md)、[Factory](AI_FACTORY.md)、[部署](DEPLOYMENT.md)、[驗收](ACCEPTANCE.md)。
- [四張可視圖及稽核](../design/alpha14-reconciliation/README.md)、[核心20項追溯](../design/alpha14-reconciliation/09-core-traceability.md)。實作證據須以來源及日期標示，不代表設計已完全達成。
- 歷史正式自動報告 bbd2631：85/100、109/352，0 FAIL、25 BLOCKED、218 NOT RUN；現行 82db11f 尚無同版報告（本次核對）。程式檢查208/208、契約25/25、同步3/3均非正式產品 PASS。[完整驗收](FULL_PRODUCT_ACCEPTANCE.md)。

優先權：Founder 已批准 D034–D037、明示授權及固定驗收規格優先；各舊文件保留有效數學/安全契約，歷史版本、未核准提案與歷史執行命令不再視為現行實作/指令。此輪文件同步不新增產品政策或放寬門檻。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 — Founder 核准產品基線

**Messenger × On-demand Cooperation**
**Conditional Promise × Gap Intelligence × Common Goal Achievement**
主動喬；Free to Chat × Free to Try × Reward on Success。以 [主動喬](ON_DEMAND_COOPERATION.md) 為產品政策、[統一數學核心](UNIFIED_MATHEMATICAL_CORE.md) 為八機制演算法、[驗收](ACCEPTANCE.md) 為獨立閘門。這是核准設計，不是已達成結果。
## 鎖定架構
5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。E01 找對功能（Gemini typed IR + approved operators）、E02 客製內容（動態供需／偏好）、E03 最少確認（反事實與多輪決策）、E04 精美介面（actor-scoped A2UI）、E05 工廠（CEGIS/獨立驗證/人工批准/版本重用）。SHARE、SWAP、SPLIT、MERGE、SUBSTITUTE、RESCHEDULE、DELEGATE 為可組合 typed operators。八大數學機制共用一個核心而非新增引擎。
## 產品閉環
聊天（不監控）→ 本人主動選方向及會話 → 明示資料授權／手動 → AI 私人草稿 → 本人修改 → 相關人確認目標與成功判準 → 建立政策成立 → 動態供需、差距、LEGO、求解、最少詢問 → 同版承諾 → 履行確認 → 實際達成 → 自願測試打賞（不扣款）→ 歷史。可配置 owner/owner+N/比例/all；沉默不是同意，建立不取代本人承諾。正常聊天、已有功能及手動流程不依賴 AI。
## 遷移及交付
保留 V6、B.1、Alpha 1.2 現行部署，原 Auth/DB/RLS/Realtime/Runtime/solver/A2UI/approved registry；不重建，不改正式資料。12人是舊數學契約限制，實際容量依12/20/30/50/100/200壓測，100人典型p95≤200ms為待驗目標。保留 A01–20、AC、ODC、Q、原100案和原10案；[四圖與工程任務](../design/cooperation-mvp/README.md)。Founder 只驗收完整產品。Alpha 1.3 未實作、未驗收；不得用PR35 96分或原測試替代。
