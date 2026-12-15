# IFWEE Alpha 1.4 — 設計智慧

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行actor-scoped cards/round permissions與受控adapter保留V6；選案/確認禁用stale，獨立輸入可在未完成preview階段使用；明示錯誤/離線/重試。原資訊、視覺、互動、layout優化目標有效，未證所有UI由數學最佳化，Q07及真手機仍待。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 Design Intelligence
E04 以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 的 actor-specific DecisionIntent 作輸入。WHO/WHAT/WHEN/HOW/CONFIRM/STOP 由數學策略決定；介面只在合法答案分割與允許動作內選擇最佳呈現，不能自行問人、放寬條件或洩漏私人資料。保留 V6，以下受限資訊/視覺/操作/布局候選與硬閘有效，舊 Lab 為歷史證據。
## 1. Information Intelligence：從任務反推資訊
先建立使用者此刻必須知道的資訊，而非依原始欄位排序。以可信 runtime 的 current state、actor、allowedActions、task preconditions、effect、risk、resultRefs 建立 dependency graph：每個可執行 task 反向追蹤必要欄位、決策後果、結果及群體限制。分類 M（必須先知道，如本人將承擔費用/不可逆後果）、A（本人下一步）、G（共同目標或當前關鍵結果）、S（有助於決策的比較/解釋）、D（歷史與管理）。M/A 永遠可見；G 依主要目標挑選唯一焦點，複合目標可呈現第二摘要。S 依任務需要決定可見，不得因字數過長而藏起重要後果。D 可收合。數字須標單位/分母/時間語意，空值不當零，名次/進度由權威計算。沒有足夠證據的 importance 不當客觀事實；要求補充或採用安全文字。
候選排序先以必要性與狀態（M→A/G→S→D）作 lexicographic constraints，再以同類重要性排序；不得以高分抵銷缺失。每個信息項目記錄 reasonCode、taskRef、projectionRef、visibility、semantic role；Founder 可追查為何出現/隱藏。
## 2. Visual Intelligence：語意對應視覺而非「好看就用」
從安全 projection 型別與資料關係決定 encoding。單一決策值→大數字＋單位；已知目標和實際值→進度條＋精確數字；有限類別數值比較→同尺度條形/列表；排名→有序列表及並列名次；可選時段→選擇列表（不將回覆人數誤稱交集）；任務→狀態列表；單段文字→文字。未具備可信時間序列不畫趨勢；缺分母不畫比例；不同單位不共用量尺；只有真正同等比較價值才並排。圓形進度、圖表等為可選元件，必須有無障礙替代及真實數字，不因裝飾價值替換清晰表示。受控語意元件 registry 每項有 acceptedSemantic、units、data cardinality、layout bounds、empty/error、accessible text、focus、event bindings；catalog 未支援則拒絕或安全降級。
## 3. Interaction Intelligence：以任務完成為目標
由事件契約建立 task→required input→effect→completion graph，列出所有被宿主允許的操作，不由 UI 提升授權。主要行動：必須本人確認/處理阻塞→共同目標下一步→可選；同級互斥先呈現選擇，非自動代決。數值用有單位/上下限/精度的輸入，互斥選項單選、可複數選擇多選、重要承諾明示後果才確認。可逆且低風險動作不強制多餘確認；不可逆不聲稱可取消。提交 pending 不顯示成功，ACK 後才更新共享結果；衝突保留草稿並要求重審，撤銷清除不再授權資料。單一主要 CTA、所有必要任務可達，無需閱讀長說明。
## 4. Layout Intelligence：有限的候選搜尋
輸入不是聊天原文或領域名，而是上三層已驗證結果。依 viewport 真實內容寬度、字級、語系、元件尺寸、task/decision dependency 產生至多6個 grammar 候選；Inline 摘要與 Expanded 全部必要操作使用同一 instance。可選候選：焦點優先（goal/own task）、同量比較（同等重要且容納時並排）、逐項堆疊（小屏/放大/長欄位）、必要任務優先（有時效且本人阻塞）、結果回顧（沒有合法寫操作）。候選的內容必須一致，不能為適配刪除操作/規則；先淘汰 missing M/A、overflow、不可達、對比/標籤/焦點問題；再依 EXPERIENCE_QUALITY_GATE 的代理指標排序，固定 tie break。可使用 CSS grid/flex 受控 token；不允許模型 CSS 或任意座標。layout 實際尺寸以 DOM 測量校準，不只估算字數。元件視覺樣式和品牌主題由宿主統一，狀態資料 patch 不整張 remount；已聚焦欄位及草稿保留。
## 5. Design Critic：先淘汰，再比較，再改善
五個獨立檢查器：資訊（缺必要、錯量尺、重複）、操作（無法完成、錯誤 CTA、風險未說明）、視覺（層級不清、擁擠、對齊、對比）、響應（窄屏、字級、深色、內容極值）、穩定（focus、pending、revision）。硬閘全部 PASS 才可計分；修復只能改合法布局或次要資訊位置，不得修改需求/資料/權限。每個候選記錄 ruleId、證據、修復建議、版本。至多兩次 deterministic refinement（工程提案），仍失敗就降級到可完成任務的安全畫面或不發布。美學代理分數不能代替人類判斷，正式分數須從 DOM、可達性、操作路徑、真機盲測量化，未適用項 N/A。原型固定 heuristic 分數僅為測試選擇器，不是正式 Critic。
## 6. Design Lab 與證據（2026-12-06）
獨立離線 HTML 原型（IFWEE_Experience_Lab.html，另由對話交付檔案；本 PR 僅設計與證據紀錄，原型源碼尚未入庫）。30 則人工編寫的語意輸入：共同目標/協調/選擇/競賽/輪值/清單/個人目標；含27個可示意操作狀態、3個終止狀態。由同一 JS semantic renderer + 三種有限候選（focus/pair/stack）生成；不依場景名稱選布局。可切換分類、候選布局、深淺模式，展開原因。數值/單選/多選/確認輸入檢查均為本機示意，不提交群組、不變更真實數據。已知不足：語意重要度及 task 契約由人工輸入，並排相容及資訊必見規則仍為簡化 heuristic，未實作依賴圖、真正權威運算、同步、AI intent、正式評分、雙表面、完整 A2UI wire、盲測；此原型不能作 AC-20/21 PASS。
實測：Chromium/Playwright，直接 file:// 受環境政策阻擋，改用 page.set_content 同一 HTML，每次新空白頁載入；320/360/390/430/1280 CSS px 各30張卡，淺/深色頁面水平溢出檢查 PASS，淺色卡片內部寬度及主要按鈕高度>=44px PASS；四個示意輸入路徑 PASS，頁面 JS error=0。初次重複 set_content 因同一頁全域宣告未重置而失敗，重置空白頁後通過。目視檢查發現桌面等高卡片造成過多留白、數值單位換行；已調整對齊與輸入欄，重跑上述測試 PASS。未測原生 iPhone、讀屏、200% 字級、對比工具、所有候選/動態狀態及真人理解，不稱 Apple 級。
## 7. Alpha 1.3 驗收
Founder 先審視30個生成示意的視覺與操作；按失敗分類修改語意與布局規則而非逐張 hardcode。正式開發前凍結正式 schema/registry、完成需求依賴判定、量化 critic 指標及獨立測試集，明確區分生成輸入與人工標註。AC-20/21 仍 NOT RUN。不得因原型渲染成功就宣布通用功能引擎完成或部署。
參考 Apple HIG Designing for iOS https://developer.apple.com/design/human-interface-guidelines/designing-for-ios 、Design principles https://developer.apple.com/design/human-interface-guidelines/design-principles 、Layout https://developer.apple.com/design/human-interface-guidelines/layout 、Typography https://developer.apple.com/design/human-interface-guidelines/typography 、Accessibility https://developer.apple.com/design/human-interface-guidelines/accessibility （本輪已核對官方搜尋結果；44pt 是原生 iOS 建議，PWA 44 CSS px 為本產品目標，並非同一單位）。