# Typed logic candidate envelope 0.1

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。
Engineering-only independent JSON Schema for the bounded algebra in TYPED_LOGIC_KERNEL.md. Shape validation is necessary but insufficient: evaluateLogic must separately reject invalid reference order, type mismatch, reversed intervals and arithmetic overflow. Inputs are trusted-host values, not client authority. This contract does not yet define unit/provenance typing, participant submissions, authorization, persistence or UI. Do not expose it to Batch AI publication or production endpoints. Independent Python schema tests and a discrete minute oracle are included; CI pending.
