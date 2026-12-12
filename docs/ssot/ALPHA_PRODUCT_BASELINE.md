# IFWEE — V1.5 Alpha Product Baseline（Founder APPROVED）

> 2026-12-12 Founder 新產品方向：[主動喬 SSOT](ON_DEMAND_COOPERATION.md) 為本輪產品政策單一權威。Messenger × On-demand Cooperation；主動選擇會話而非自動掃描，AI 草稿由相關人確認，履行達成後才有打賞／已約定成功費。保留 5 Engines + 7 LEGO + 1 Core。真實付費及私人資料未授權，main/V6/B.1 不動。


## 2026-12-10｜Alpha 1.2 設計更新（Founder 確認產品方向）
**[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md)** 為本輪新增權威規格。Conditional Promise 是主要輸入（需求及供給可雙向）；Gap Intelligence 是核心分析；Active Discovery 是動態補充輸入（問誰、什麼、何時、停止）；Common Goal Achievement 是最終輸出。Hybrid Adaptive Input（開放式＋系統計算選項）、Verified Compositional Semantic Compiler、Registry Discovery Rules、有限 robust decision policy、個人安全投影均為 P0。Alpha 1.2 為測試迭代，架構仍 V1.5，不增加引擎或 LEGO。此更新優先於下方舊的範圍／流程描述；保留安全、相容及歷史證據。新增 A16–A20 未驗收，不能引用 PR35 分數宣稱完成。

---

2026-12-09｜Q04-R25。當前產品／架構／交付範圍的 SSOT，適用下一個隔離 Alpha 整合分支；不是程式完成證明。

**Messenger × On-demand**

**Conditional Promise × Gap Intelligence × Common Goal Achievement**

平時正常聊天，有需要時才啟動合作智慧，協助人類達成原本難以達成的共同目標。

**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。**

## 架構鎖定
- E01 找對功能：從本人確認的目標、語意及限制選擇／組合已批准規格與能力，不要求使用者選算法。
- E02 客製內容：本次本人條件、資源、條件式意願、合法偏好，生成不同群組與個人的適當內容及候選；不能猜測或代答。
- E03 最少確認：按結果影響選擇必要問題，必要的本人分享及承諾不可省；沉默、拒答保持區分。
- E04 精美介面：已批准視覺設計、InteractionSpec／CardPlan／A2UI、安全投影及動態操作；真人容易理解原問題、如何達成與本人下一步。
- E05 工廠基礎設施：版本化契約、Registry、獨立驗證、真人批准、權威Runtime、合法重用。工廠核心是P0；批次AI不阻塞正常聊天及既有功能。AI理解一次，數學驗證一次，經批准規則可在授權範圍全球重用。
- 初始七LEGO：SHARE、SWAP、SPLIT、MERGE、SUBSTITUTE、RESCHEDULE、DELEGATE。能力可選擇、組合及擴充；非七套固定產品。每個版本有型別、資源單位、前置條件、效果、權限、候選生成、操作語意、正反測試。
- **1 Unified Mathematical Core**：[詳細契約](UNIFIED_MATHEMATICAL_CORE.md)。舊活動求解專用策略及PR35多步規劃統一入口、資料、見證、狀態與權威執行。保留已證明的算法而非重建，不能維護兩套產品流程。數學核心共用於五引擎，非第六引擎。

## 使用者產品閉環
註冊／登入／邀請 → 正常聊天（沒有合作也完整可用）→ 本人主動提議（本機建議可忽略）→ 建立同意政策成立 → 個人條件式意願及分享範圍 → 五引擎與七LEGO組合 → 統一數學核心分析、差距修復及必要詢問 → 動態UI呈現有意義的可驗證方案 → 受影響人同版本人承諾 → 履行回報 → 完成、取消、到期轉歷史及回聊天。追蹤可選。建立、分享、承諾三種同意分離；可配置owner／owner+N／比例／all，適用成員、門檻、截止、版本鎖定；無固定50%。未決預設採明示提議者＋另一相關人（Alpha預設候選，允許在提議時選擇已支援政策，非永久全域強制）。拒絕、沉默不能當同意。未共享資料不參與群組分析。數學可行不是承諾，履行回報不是外部第三方證明。

## 規格優先順序與遷移
1. 本文件、UNIFIED_MATHEMATICAL_CORE、[V1.5 四張圖及模組索引](../design/cooperation-mvp/README.md)、[A01–A15 驗收](../design/cooperation-mvp/05-mvp-acceptance.md)、[整體藍圖](../design/cooperation-mvp/06-mvp-development-blueprint.md)、[Codex 單次實作任務](../design/cooperation-mvp/07-codex-alpha-implementation.md) 為當前 Alpha 設計；遇到矛盾，記錄並遵循此核心與共用契約，不能暗中改產品方向或降安全。
2. 既有 SSOT、原始 schema/API/DB/RLS/Runtime、視覺及回歸仍為實作約束；新舊契約衝突需以可測 migration/adapter 更新程式、schema、文件、fixture 及測試，不能僅改文件後假裝已實作。舊兩場景與12人產品限制被取代，舊實測與相容性仍保留。
3. docs/design/user-flow 下舊圖及模組為歷史；不作新版產品流程實作依據。PR33/35/36與研究報告是固定版本證據，不改寫歷史成績。已批准視覺風格保留，不為整合重設。
4. 不直接修改 main、已發布 V6/B.1 或正式環境。Web/PWA、私密邀請、零即時雲端LLM/新付費API、不代付/預約、不宣稱E2EE。以已核對隔離環境部署 Alpha；缺憑證、隔離、免費額度則明確阻礙，不擅自開付費或修改正式資料。

## 交付責任
Codex 一次完成真實程式、遷移、七能力及跨能力、五引擎協作、統一核心、容量壓測、完整UI與安全自動測試、CI、隔離 Alpha 入口。Founder 只在正常產品介面用真人生活情境測試，不操作研究Lab、JSON、CLI或逐引擎測試；需要外部帳號/憑證/人工批准才請 Founder。Alpha READY 表示可安全使用的完整測試產品及工程證據；MVP PASS 仍需 A09 真機、A13 真人批准及 A14 WOW 真人證據，不得虛報。100人代表性合作與p95≤200ms是未實測目標，按容量矩陣實測，不以12人作固定產品上限。
