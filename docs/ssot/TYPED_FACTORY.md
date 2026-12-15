# IFWEE Alpha 1.4 — 型別化 Factory

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行 typed factory 由 factory-admin.ts 及 service-only ifwee_factory_function 接入授權 stage/attest/approve/revoke/evidence。候選、獨立案例、來源/內容/證據雜湊及逐輸出隱私審查保持分離，原 CLI 只送審，不是發布。舊最少兩筆不同案例不是全面品質保證；Q05 真批次及授權真人審查、AC18/20仍需證據。

---

## 保留原規格及歷史紀錄（原文）

# 型別化 Factory 整合（工程候選）

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。

> E05共用規格及七LEGO，使用統一核心驗證可行性；保留獨立語意及安全驗證、真人批准與不可變版本。

離線流程先以型別化輸入、輸出及有界 DAG 建立候選規格，由獨立審查者提供驗證案例，再以規格雜湊綁定審核與功能庫批准。依介面精確配對，零筆轉批次，多筆請使用者澄清。選定規格後以 Runtime 試算。可重用規格只保存規則與介面，全球重用批准與本次實例確認各自授權。兩筆案例是最低門檻，完整正確性與自然語言原意仍需另外驗證。正式宿主須提供批准紀錄、確認輸入授權及審查來源。

最少兩筆驗證案例須在 Runtime 正規化後仍有不同輸入。集合重新排序、同一 UTC 時段拆成相鄰或重疊的區間，都視為同一筆。預期結果仍由獨立審查者提供。不同輸入即使得到相同結果，仍可作為兩筆案例。

## 人工批次送審入口

先對原始候選執行獨立 JSON Schema 驗證，再使用獨立審查者提供的案例執行 Runtime。型別化候選的機器契約是 `schemas/typed-factory.schema.json`，運算節點沿用 `schemas/typed-logic.schema.json`。CLI 離線讀取兩份各自受 64 KiB 限制的 JSON 檔，產出 `needs_review` 及候選原始檔、案例原始檔和正規化規格的 SHA-256，供人工核對。送審入口止於產出審查報告。

```sh
python scripts/validate-batch-schema.py candidate.json --typed
node --experimental-strip-types scripts/validate-batch.mjs candidate.json --typed reviewer-cases.json
```

CI 使用 `fixtures/typed-factory/` 的合成樣本執行相同流程。JSON Schema 驗證結構、型別資料及運算子形狀，Runtime 另驗證欄位 ID 唯一性、引用順序、輸入輸出型別與單位、資源上限及預期結果。正式 AC-18 與 AC-20 仍需要獨立的產品驗收證據。

審查完成後，具資料庫管理權的審查流程保存不可變的規格、核對後的標籤、逐輸出許可清單及隱私審查雜湊，並依群組授權提供重用。聊天室在每次建立實例時重新分配填寫成員及截止，各群組保留自己的私密條件。staging 測試規格僅供隔離驗證，驗收後已清理。政策見 [型別化群組 Runtime](TYPED_GROUP.md)。
