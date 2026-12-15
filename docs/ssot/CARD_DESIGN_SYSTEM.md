# IFWEE Alpha 1.4 — 卡片設計系統

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
產品沿用V6視覺。現行受控A2UI adapter/typed-result/card-plan與React合作卡；主操作依本人權限/階段、錯誤/stale/pending顯示，選案/確認要求當前digest。保留Header/Summary/Action/Details語意和44px產品目標；通用布局/所有場景、真手機/讀屏Q07仍未證，不逐卡硬寫。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Dynamic Card Generation Engine v0.1 — CARD DESIGN SYSTEM

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。
狀態：Founder 同意優先完善生成引擎；本版為工程候選，未經真人 UX 驗收。不是羽球/運動/省錢專用 UI。所有資料與操作仍由已驗證 DSL、權威投影及本人授權決定；卡片不是第二套業務 Runtime。

## 1. 固定規範、動態內容
固定：外殼、資訊層級、行距、字級、觸控尺寸、狀態、可及性、行動優先級、錯誤與權限。動態：功能標題、目的、規則、計算結果、本人狀態、實際允許的下一步、額外設定。生成器不得以 templateKey/特定運動/商業場景決定 UI；依能力與資料語意生成。舊 DSL 的 ui 僅提供語意宣告及 label，不再信任其順序或按鈕文案；標題取 template.title，行動由宿主給出與事件一致的用語。禁止 AI 自造承諾、預估結果、數字、角色、URL、CSS 或 executable code。
- Header：唯一功能名稱（h2）與狀態，禁止重複標題、技術字眼。
- Summary：先顯示使用者最關心的已知數值與群體結果；沒有資料說明原因，不以空白或零假裝已知。
- Action：依本人當前狀態最多一個主要動作，名稱是人類可理解的動詞。必要輸入與動作放同一區，不要求不相關資料。未加入者先加入；已加入者才填紀錄。活動可先表態；只有本人在可行方案且未確認才顯示確認。本人條件或修改仍可取用；不得偷偷自動接受。
- Detail：次要輸入/規則及主辦者設定收合，預設不佔主要畫面；修改可能使確認失效的動作明示。
- Ended：已截止、撤銷或非最新連線時禁止寫入，保留可安全顯示的結果。無法生成時顯示可理解的文字備援；聊天不受影響。
- 名字：不顯示 UUID 或要求輸入 UUID；目前無可靠成員姓名資料時使用匿名成員編號或「你」。指定成員/角色的舊條件仍保留與驗證；缺乏完整授權成員選擇資料時保留既有值，不提供任意 ID 輸入。新增指定成員條件 UI 待後續安全成員名單。
- 設計 token：12px 分區間隔、16px 卡片內距、16px 圓角、44px 最小觸控目標、單欄窄屏，文字可換行；不靠顏色判斷狀態。次要設定收合，主 CTA 有唯一識別。
- 金額以實際日圓整數，排名及權重依權威 config；不假定所有排名皆為運動、不以總費除人數猜測可行個人費用。
- 觀察狀態與控制項：此版不重作 Runtime、資料庫或新 primitive。UI 隱藏並非授權；server 仍逐一檢查。使用者可手動拒絕，不自動發送承諾。

## 2. 生成管線
聊天 → 確認需求與缺失欄位 → 已知能力直接編譯或本人同意的批次 DSL → validateTemplate → composeCardPlan(規格, projection, viewer) → A2UI v0.9.1 固定 catalog → parseSurface → 共用 renderer。
CardPlan 是宿主確定性的呈現 IR，無任意程式；固定 slots header/summary/primary/detail/settings，AI 不得提供 slots 或 viewerId；依能力/狀態生成節點、唯一主要動作與安全綁定。現存 schema 不變，A2UI Column 子樹以宿主保留 ID 表示區塊；不新增假官方欄位。renderer 以固定樣式與收合語意呈現，所有事件沿原 commandFromAction。
AI 工廠輸出既有 DSL；驗證器用同一 engine 生成初始/執行後卡片並拒絕無效語意。新版引擎正式 freeze 後重新記錄 AC-18 bundle baseline；不把之前產生的 C 當成已發布。

## 3. 驗收（新增 AC-19）
- 30 則人工編寫的不同聊天測試向量：支援的需求必須抽取準確內容、編譯真 DSL/Runtime/Renderer；不支援或不完整需求必須明確停在待澄清/批次，不生成錯誤卡片。分開報告成功、拒絕與待補欄位；不是 30 個皆支援，也不是 AC-11 的 100 則獨立語料或真 AI 生成。
- 一個標題、標題一致；摘要先於操作；最多一個主要動作；未加入無提交、非本人或無可行方案無確認、截止無寫入、非主辦者無設定；本人未表態不得預填接受。
- 360/390px 實際瀏覽器：無水平溢出、主要操作可看見、次要設定收合、可辨識狀態、觸控目標≥44px、測試完成活動與競賽，真 iPhone/Android UAT另記。
- 任意元件/不明事件/資料路徑/惡意內容/重複表單/未知能力拒絕；舊功能與資料保留。官方 schema 和所有既有計算/安全測試不得弱化。
- 產品 UX 尚需 Founder 審核：在不看教學下能辨識「這是什麼、目前如何、我要做什麼」；未經真人測試不標 PASS。


## 下一版共用生成契約（待審核）
上述 v0.1 UI 規範保留；不是按 activity/metric 分支就稱為通用引擎。目標依 DYNAMIC_GENERATION_ENGINE.md 的 InteractionSpec/result semantic/eventRef 與宿主授權組合元件；不新增場景卡片，不將目前支援的元件冒充任意元件。Header/Summary/Action/Details/Settings 是固定設計語言，不固定各卡功能或必有欄位。


## v0.3 品質提案
EXPERIENCE_LAYOUT_CONTRACT.md 定義語意元件 registry、有限布局 grammar、Inline/Expanded、設計 tokens、生命週期/焦點穩定；EXPERIENCE_QUALITY_GATE.md 為發佈閘門。保留舊版為相容基線，不直接將固定槽位的平鋪稱為手機級品質。
