# IFWEE 功能庫 V0.2

## Alpha 1.2 Approved Function Registry（P0）
依 [Active Cooperation Discovery §4](ACTIVE_COOPERATION_DISCOVERY.md)，Registry 為共享不可變規格與知識庫，而非七套 APP：Semantic Rules、Function Versions、Discovery Rules、Interaction Specs、Verification Evidence、Approval/Publication/Revocation。DiscoveryRule 必須含 gap trigger、有限 domain、repair action、eligible actor、合法問句/答案映射、privacy scope、stop policy、成本及正反例。原私人模板／跨群授權保留；全域重用的是規格，不是個人資料。新版本需獨立驗證與真人批准；舊實例版本鎖定／撤銷／回滾。目標 logical DB schema 見 §4，實作對照既有 schema，不假設已完成。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

Alpha 1.2 已接入受限的組合探索包。`semantic.freePickupAliases` 指向既有的免費接送條件，`function.discoveryTargets` 選擇現有資源與委託探索範圍，`interaction.entry` 選擇首次輸入的呈現順序。外層探索政策控制成本、預算、選項數及截止緩衝。規格在輪次啟動時鎖定，核准與撤銷沿用同一內容雜湊。可擴充範圍以[機器契約](../../schemas/alpha-discovery-policy.schema.json)為準。更一般的語意與跨目標知識仍依完整 Registry 設計驗收。

## 功能不是聊天紀錄
Function Template 是可重用規格；Function Instance 是某群組實際操作的互動（活動、競賽或未來其他功能）；兩者必須分開。模板保存名稱、說明、作者、版本、父版本、規則 DSL、A2UI 介面、輸入 schema、測試結果、最低相容版本、runtimeVersion、各 primitive 版本/能力清單、功能類型、授權與可見性。實例保存群組、模板版本、權威狀態與 revision；不混入模板。

## 生命週期
draft → validated → reviewed → published → deprecated / revoked。
驗證與人工批准才能發布。發布後內容不可覆寫；修改產生新版本，現有實例仍鎖定舊版。安全問題可撤銷版本、禁止新使用並給舊實例文字備援。
預設私人模板；分享群組或公開須本人主動確認，檢查規格不含姓名、ID、條件值、訊息、金鑰及私人資料。公共分享需明示允許複製修改；授權政策正式上線前確定。MVP 僅邀請制測試群組間分享。

## 重用流程
選擇模板 → 新建實例 → 填參數 → 邀請或本人加入 → 依模板執行。只有條件式活動需要求解及方案確認；競賽按自己的規則計分及結束。複製只帶規則與介面，清除舊成員、實例金額參數、截止日期、歷史、個人分數及私人條件。
修改流程：描述需求或改允許參數 → 預覽 → 驗證 → 新版本；保留來源關係，可回退到未撤銷舊版本。不可透過公開模板讀其他群組狀態。
## 成功指標
記錄經同意且最小化的 template_created、template_reused、template_forked、action_confirmed、function_completed 事件；不收集私人對話。以其他群組的真實重用及完成率衡量功能價值，不以模板數灌水。

## 相容性
發布前驗證模板引用的原語版本、資料 schema、事件、權限與 A2UI 綁定。未知版本拒絕執行，保留文字備援。修改係數的已發布版本同樣不可覆寫；新實例使用新版本，舊競賽排名不得被偷偷改寫。

V0.3：模板發布時存規格內容雜湊、審核者及驗證報告，舊版本不可覆寫；實例綁定內容版本。C 的發布不得更動 App bundle，通過 AC-18 才證明功能庫可獨立於程式部署更新。


## 自適應 slot 與重用（提案）
ADAPTIVE_FUNCTION_ENGINE.md 定義可客製 SlotContract 及 immutable 規格/實例區分；群組與個人記憶不得混入共用規格；只重用已批准能力與合法參數，改算法/權限須新版本及審核。
