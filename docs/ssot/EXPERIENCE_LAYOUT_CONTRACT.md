# IFWEE Alpha 1.4 — Experience Layout v0.3 設計契約

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
v0.3僅元件規格。現行V6 React/A2UI採可信投影、pending/離線/衝突、原操作重試；已知plan stale阻止選案/確認。原layout grammar、tokens、焦點、放大、鍵盤/讀屏要求保留，不能把現有CSS當成數學布局最優或全狀態驗收。

---

## 保留原規格及歷史紀錄（原文）

# Experience Layout Contract v0.3（設計提案）

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。
以 EXPERIENCE_COMPILER.md 為架構權威。本文件定義可編譯布局，不是領域模板。不宣稱 native iOS 認證。
## 1. 元件不是卡片：Component Registry
每個元件註冊 id@version、接受 semantic/type/unit/nullable、最少/最多資料量、required props、allowed event/field bindings、minWidth/preferredWidth、height estimate、density variants、a11y role/label、空狀態、focus strategy、renderer 與測試。生成器只能使用已發布版本，元件與業務原語獨立。
| 語意 | 優先元件 | 選擇條件／備援 |
|---|---|---|
| headline goal/state | Title + StatusText | 一個主標題，精確狀態；非裝飾徽章 |
| count/amount/duration | Stat | 單一決策數字顯著，兩同類數字可並排；標示單位與來源 |
| ratio/target | Progress | 已知合法分母、實際分子；超標顯示真值、條形最多100%；未知目標改數值/文字 |
| ranked records | RankingList | 明確排序/並列、本人辨識；空榜說尚無紀錄；列表超過摘要容量則展開 |
| time choices / options | ChoiceGroup | 小量互斥選單/多選；大量選項展開可搜尋（未實作即拒絕） |
| number + constraints | NumberField + unit | 小數精度/界限/錯誤須與 schema 一致；避免單位含糊 |
| action | Primary/Secondary/DestructiveAction | 事件已允許、效果明示；風險確認；不可逆不承諾 undo |
| history / rule | DetailDisclosure | 非關鍵資料可展開，不能隱藏必要後果 |
這些是 IFWEE 語意元件名，不聲稱是官方 A2UI 元件。現有只支援固定子集，完整 registry 待實作。
## 2. Layout Grammar（有限、可確定性生成）
Root→Header, Summary, TaskArea?, Details?, Settings?；Header→Title+Status；Summary→Stack(Stat/Progress/Comparison/List/Text) 或 Pair(兩同等重要且均可容納的 Stat)；TaskArea→TaskContext + Fields + ActionBar；Details→Disclosure(規則/歷史/次要 task)；Settings→Disclosure(授權管理)。Inline 的摘要使用同一 result spec，Expanded 有完整任務；沒有必要內容的區塊不生成。根據資訊重要性與任務目的選組合，而非固定同樣資訊欄數。No auto-scroll、No nested card-in-card、No multiple competing primary CTA。所有合法必要任務可達，任何重要警示不得藏在 Disclosure。
候選生成：按 viewport/字級/locale 建立組合；小寬度或大字級強制 Stack，Pair 僅在文字/數值不截斷時使用；優先將主要目的/本人行動置頂，必要長表單展開。固定最多6個候選，用硬閘先排除再依 QualityReport 排序；無有效候選，降為可操作安全文字/表單或拒絕生成。不要自動跳轉、刪除必填欄位或改變規則來提高評分。
## 3. 實際設計 tokens（PWA CSS 目標，依裝置測試調整）
Spacing 4/8/12/16/24/32 CSS px；卡片內距16、區塊間距16、圓角16、層級分隔使用留白/細線，避免每塊都套外框。字級：headline20–24、body16–17、secondary14–15、關鍵數值28–36（rem 實作，文字放大不得溢出）；數值使用 tabular-nums，語系格式化且顯示單位，語句自然短。字體 system-ui、支援中文日文；不把小字作必須操作資訊。單一品牌強調色，狀態同時使用文字；light/dark 由宿主主題 token 控制，不讓生成器選任意顏色。對比至少 WCAG AA 4.5:1 普通文字、3:1 大字與必要控制邊界；真實裝置及放大測試。點擊區≥44×44 CSS px 目標，足夠間隔；焦點可見，鍵盤與螢幕閱讀器可完成主要任務；動效只在狀態/結果變更且尊重 reduced-motion，PWA 不承諾原生 haptic。安全區/鍵盤彈出時主要輸入不被遮蔽。
## 4. 行為設計及生命週期
| 狀態 | UI 應做 | 禁止 |
|---|---|---|
| draft | 預覽目的、規則、缺失、分享範圍；確認才建立 | 假造已承諾 |
| loading/empty | 保留布局、說明無資料與下一步 | 用 0 冒充未知 |
| active | 本人任務＋可信共享結果 | 無關控制、硬塞所有欄位 |
| pending | 鎖定同一操作ID，明示等待/可重試 | 假 ACK、重複提交 |
| revision conflict | 保留草稿，顯示實際變更，要求重審 | 靜默重新提交 |
| completed/expired/cancelled | 成果回顧＋狀態（已完成不等於達標） | 不合法提交 |
| offline/revoked | 最近快照明示過時／撤銷則清除不再授權的資料 | 將舊資料當最新、放寬權限 |
多成員同步：同一 revision 共享數字一致；本人任務由 actor-scoped snapshot 推導。穩定 component ID=semanticPath+taskId+version，不以排名索引作 key；資料變動優先 patch，不整張 remount；焦點/輸入保留，若欄位契約或授權變化明示並清除失效資料。真正成功由 server ACK 或權威快照證明，不以動畫代替。
