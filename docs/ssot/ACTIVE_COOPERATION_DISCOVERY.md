# IFWEE Alpha 1.4 — Active Discovery 動態探索

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行只有主動合作內、本人的明示共享及允許詢問，採 typed conditional promise 和本地草稿。composition-inquiry/round host依可詢授權與有界decision計算，未知/拒答/延後與承諾分離；不同actor合法投影。實際問答政策與Q04減問/正確率未獨立證明。Factory已批准語意/探索規則重用；真AI批次及人審仍獨立。舊Gemini描述為未啟用的設計分支。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 — Active Cooperation Discovery
2026-12-13｜主動喬後、已確認目標且建立政策與可詢授權成立才探索；正常聊天無語意監控。產品 [主動喬](ON_DEMAND_COOPERATION.md)，數學模型及 WHO/WHAT/WHEN/HOW/CONFIRM/STOP 唯一權威 [統一核心](UNIFIED_MATHEMATICAL_CORE.md)。
## E01 目標與語意
使用者選擇目標/方向/相關訊息，明示授權後 Gemini 產生 typed IR 私人草稿（必要/充分條件、AND/OR/NOT、單位、角色、時間、來源及歧義）。不自動取全歷史，不假設供需；經本人與相關參與者確認才進權威合作。手動與已批准模板始終可用。模型失敗不阻塞聊天。建立、詢問許可、資料分享、本人承諾、成功確認及打賞分離。

## 3. E02 雙向 Conditional Promise / Hybrid Adaptive Input
每個人是可能需求方及供給方，不先鎖定司機、乘客、負責人。PersonInput 含 authorized facts、demands、offers、conditional willingness、preferences、unknowns、refused、deferred、revoked、validUntil、source/consent scope。沒有資料不等於零供給或拒絕；同一人多角色需全域檢查互斥及容量；原始條件不可私下放寬。需求側與供給側皆能主動輸入、被詢問、自由修正。
Hybrid Adaptive Input：當語意未知時提供簡潔開放入口「什麼情況下你願意參加／幫忙？」及少量由批准語意／功能知識產生的情境候選（探索性而非已知事實）；已明示則顯示原句理解摘要；部分已知時由核心反事實結果提供條件選項；多個必要條件可 AND/OR 組合、修改、其他條件、這次不方便／稍後；不可強迫二選一或使自由文字被未經驗證解析為事實。選項按相關性／可行差異／互動負擔選擇，不誘導接受承諾。顯示內容、範圍及資料用途；分享前可修正，所有正式承諾仍同版明示。無需全員完成問卷或輸入全部 slots。

## 4. E05 Approved Function Registry（資料化知識庫，不是七間 APP store）
共享版本化規格與七原語 many-to-many；群組執行實例分離。Registry 三類資產：Semantic Registry、Function Registry、Verification Library。以下為目標 logical DB 契約，先對照現有 schema/RLS，優先重用，非已建表：
- semantic_rules(rule_id,version,locale,grammar,typed_ast_schema,provenance,status,verification_ref)
- function_versions(function_id,version,goal_schema,parameter_schema,primitive_graph,hard_constraints,objective_contract,confirmation_policy,interaction_spec,discovery_rule_refs,semantic_refs,verification_ref,content_hash,status)
- discovery_rules(rule_id,version,trigger_gap_type,resource_or_predicate_schema,finite_domain_or_safe_bound,repair_action_template,eligibility_predicate,known_fact_requirements,question_template,answer_schema,answer_to_fact_mapping,privacy_scope,stop_policy,cost_model_ref,tests_ref)
- verification_evidence(evidence_id,artifact_hash,baseline,oracle_version,blind_set_ref,results,limitations); approvals(version_hash,reviewer,decision,timestamp); publication_channels(function_id,approved_version,revocation_state); group_instances(group_id,round_id,spec_version,semantic_versions,discovery_versions,revision).
所有內容 declarative typed DSL；禁止 Registry 任意執行程式、網路呼叫、任意 CSS、越權。Discovery Rules 必須包含可探索資源／條件、可能修復關係、合法對象、答案／拒絕／稍後映射、何時停止、有限上界及驗證證據；不是場景專用固定問題。多能力圖可由 schema/typed graph 組合；例交通缺口可以 SHARE + RESCHEDULE + SPLIT 或 SUBSTITUTE；沒有已批准映射不可猜替代。樣例非現有已發布項目：F001 共乘 V1.2 → D001 缺座位 → 探索可提供座位、可接受時間及費用條件，並重用 E03 選問。保留版本及舊實例；不能以原有分享模板表冒充完整 Registry。
生命週期：opt-in 最小化／去識別失敗或修正 → 批次分類去重 → 強 AI 生成／修訂語意、規格、探索、InteractionSpec 及測試 → 獨立語意盲測、數學 Oracle、負例、隱私安全／回歸 → Founder 或授權真人審核 → immutable approved publication → 新輪次採新版本／既有輪次鎖定 → 可撤銷停止新使用、必要時重驗／回滾。不得上傳秘密聊天、個人條件或 API key；測試 fixture 不是 AI 輸出或人審證明。版本變更影響方案時撤銷既有未履行確認並重取本人同意，不改寫歷史。


## E03 多輪決策
依統一核心 §§2–6 建立 gap→repair→operator→未知 predicate→eligible actor→answer branch→重新求解。以多值 AND-OR 決策、minimax regret、詢問預算與時間窗計算。無資訊不可猜人；公平輪替/自願領取。無回覆不否定事實，拒絕不施壓。每人最多一個待答主操作。求解、授權、承諾全部確定性驗證。
## E04 互動
依 [UX](UX_DESIGN.md) 與 [Experience Compiler](EXPERIENCE_COMPILER.md)，不同人看到個別決策產生的內容/選項/確認；保留自由輸入、其他、修改、稍後、拒絕。沒有必要操作則保持安靜，不顯示他人私密問題或拒絕原因。V6 視覺不變。
## E05 工廠及驗收
依 [AI Factory](AI_FACTORY.md)、統一核心 §8、[驗收](ACCEPTANCE.md)；A16–20/ODC/Q 均須完成產品驗證。舊原始證據由 Git 與原測試保存，禁止用舊分數宣稱新能力。唯一工程任務 [07](../design/cooperation-mvp/07-codex-alpha-implementation.md)。
