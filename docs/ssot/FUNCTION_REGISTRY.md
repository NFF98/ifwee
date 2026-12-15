# IFWEE Alpha 1.4 — 已批准功能 Registry

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行 graph/typed/discovery 授權、immutable content/source/evidence hash、stage/attest/approve/revoke/evidence，既有版本與群組scope分離。私有表禁止client直接寫，服務端重驗actor及scope。不得把已有版本/fixtures當新批次AI、人審、跨群重用Q05證明；保留實例歷史與撤銷政策。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 Approved Function Registry
共享不可變通用規格，不是七套 APP。依 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) §§3,8 與 [Active Discovery](ACTIVE_COOPERATION_DISCOVERY.md)。每個 operator 具 typed ports、preconditions/effects、resource/time/consent bounds、provenance、validator；建立 effect index 供目標反向 unify。FunctionSpec 具多原語組合、objective、discovery/interaction references；DiscoveryRule 具 gap/repair/predicate、eligible actor、有限多值 answer domain、cost/time/stop、privacy/revision、答案轉換與正反測試。E05 CEGIS 獨立反例、人審、版本發布；不把個別條件或私人聊天寫入通用規格。Alpha 1.2 的 alpha-discovery-policy.schema.json、freePickupAliases/discoveryTargets/interaction.entry 等有限資料契約是遷移基線，不作通用能力上限。Codex 先映射既有表與授權，遷移而非重建。
## 功能不是聊天紀錄
Function Template 是可重用規格；Function Instance 是某群組實際操作的互動（活動、競賽或未來其他功能）；兩者必須分開。模板保存名稱、說明、作者、版本、父版本、規則 DSL、A2UI 介面、輸入 schema、測試結果、最低相容版本、runtimeVersion、各 primitive 版本/能力清單、功能類型、授權與可見性。實例保存群組、模板版本、權威狀態與 revision；不混入模板。

## 生命週期
draft → validated → reviewed → published → deprecated / revoked。
驗證與人工批准才能發布。發布後內容不可覆寫；修改產生新版本，現有實例仍鎖定舊版。安全問題可撤銷版本、禁止新使用並給舊實例文字備援。
預設私人模板；分享群組或公開須本人主動確認，檢查規格不含姓名、ID、條件值、訊息、金鑰及私人資料。公共分享需明示允許複製修改；授權政策正式上線前確定。MVP 僅邀請制測試群組間分享。

## 重用流程
選擇模板 → 新建實例 → 填參數 → 邀請或本人加入 → 依模板執行。合作目標依適用規格進入求解及相關人方案確認；競賽按自己的規則計分及結束。複製只帶規則與介面，清除舊成員、實例金額參數、截止日期、歷史、個人分數及私人條件。
修改流程：描述需求或改允許參數 → 預覽 → 驗證 → 新版本；保留來源關係，可回退到未撤銷舊版本。不可透過公開模板讀其他群組狀態。
## 成功指標
記錄經同意且最小化的 template_created、template_reused、template_forked、action_confirmed、function_completed 事件；不收集私人對話。以其他群組的真實重用及完成率衡量功能價值，不以模板數灌水。

## 相容性
發布前驗證模板引用的原語版本、資料 schema、事件、權限與 A2UI 綁定。未知版本拒絕執行，保留文字備援。修改係數的已發布版本同樣不可覆寫；新實例使用新版本，舊競賽排名不得被偷偷改寫。

V0.3：模板發布時存規格內容雜湊、審核者及驗證報告，舊版本不可覆寫；實例綁定內容版本。C 的發布不得更動 App bundle，通過 AC-18 才證明功能庫可獨立於程式部署更新。


## 自適應 slot 與重用（提案）
ADAPTIVE_FUNCTION_ENGINE.md 定義可客製 SlotContract 及 immutable 規格/實例區分；群組與個人記憶不得混入共用規格；只重用已批准能力與合法參數，改算法/權限須新版本及審核。
