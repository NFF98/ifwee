# IFWEE Alpha 1.4 — Typed Logic 0.1 機器契約

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
0.1為代數envelope版本，不是APP。保留原 JSON Schema＋evaluateLogic 型別/引用/overflow檢查，現行 typed factory/typed-host 提供核准後的群組授權與持久化；純代數不直接暴露任意執行端點。schema合格不等於需求或安全合格，保留獨立oracle及Q。

---

## 保留原規格及歷史紀錄（原文）

# Typed logic candidate envelope 0.1

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。
Engineering-only independent JSON Schema for the bounded algebra in TYPED_LOGIC_KERNEL.md. Shape validation is necessary but insufficient: evaluateLogic must separately reject invalid reference order, type mismatch, reversed intervals and arithmetic overflow. Inputs are trusted-host values, not client authority. This contract does not yet define unit/provenance typing, participant submissions, authorization, persistence or UI. Do not expose it to Batch AI publication or production endpoints. Independent Python schema tests and a discrete minute oracle are included; CI pending.
