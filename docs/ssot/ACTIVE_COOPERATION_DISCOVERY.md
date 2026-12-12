# IFWEE — Active Cooperation Discovery / Alpha 1.2（2026-12-10 Founder 產品方向確認）

> 2026-12-12 更新：[主動喬 SSOT](ON_DEMAND_COOPERATION.md) 為最新入口/AI 政策/成功判準。Active Discovery 僅在相關人確認目標且建立政策成立的輪次內運作；保留確定性 E03、Registry、七原語及數學核心。§2 語意入口與 §7 絕對禁止線上 AI 由新版 §4 取代，禁止模型自行作出承諾或求解。

狀態：當前目標設計；未實作／未驗證。Alpha 1.2 是下一次測試產品迭代名稱，不將 V1.5 產品架構降版。保留 PR35 c4b718d 研究證據、PR39 d6dab16 已整合成果、既有 V6/B.1 和已批准 Soft Pop V6 視覺。與舊規格矛盾時，本規格及同步後產品基線優先，原安全契約及通過的回歸不可降低。

## 1. 產品核心（LOCKED）
Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement。
Conditional Promise 是主要輸入（需求與供給皆可由本人表達）；Gap Intelligence 是核心分析；Active Discovery 是動態補充輸入（誰、問什麼、何時、何時停止）；Common Goal Achievement 是最終輸出（本人承諾、實際履行，不是產生 APP 或找到候選即成功）。正常聊天完整獨立；本人提出目標、建立政策成立才啟動合作輪次。建立、詢問許可、資料分享、正式承諾分別授權；owner／owner+N／比例／all 按輪次設定，不硬編50%；沉默不是同意。
架構不變：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。E01 verified semantic compiler/功能匹配；E02 本人雙向條件、客製與候選；E03 決策式最少詢問；E04 Hybrid Adaptive Input / 個別互動；E05 離線 AI 工廠及版本化 Registry；統一核心作已確認求解、假設求解、差距及詢問策略評估。SHARE、SWAP、SPLIT、MERGE、SUBSTITUTE、RESCHEDULE、DELEGATE 保留為可組合原語，探索不是第八種資源轉移或第六引擎。

## 2. E01 IDEA / 語意轉換（Verified Compositional Semantic Compiler）
不是以關鍵詞直接建 APP；本機規則可提出低干擾建議，使用者明示目標／選取對話片段後以確定性有限文法、typed predicate logic、compositional parsing 生成語意候選。使用已批准詞彙、同義詞、單位、否定、比較、條件、AND/OR、時段、指涉、語意組合與來源跨度；區分「只有 X 才 Y」必要條件與「如果 X 就願意 Y」條件意願，不能把後者當無條件承諾。型別、單位、actor、時態、參照、約束一致性、範圍與 schema 檢查；保留歧義候選而非猜測。
IntentSpec/PromiseSpec：actor 由可信宿主提供；goal、action、direction（demand/offer/both）、condition AST、hard/soft（未指定不推斷放寬）、scope、source span、revision、semanticVersion、explicit confirmation/consent。例「若有人免費接送，我就參加」→ ride cost to actor = 0 implies willingness(join); 「油錢平攤才願意載人」→ offer ride conditional on authorized cost-sharing。數學可檢查語意表示的自洽，不能證明翻譯符合人的本意。原句＋可讀摘要並列，實質歧義只問能區分含義的問題，明確未知則開放修正、結構化建構或標 unsupported；不能用空值、猜測或高信心替代本人意願。新語意經選擇性去識別送審；批次工廠產出文法、ontology、反例、標註資料；獨立人類標註盲測、拒答與跨組合測試；修正後版本化發布，已存條件依原語意版本鎖定。聊天原文不自動傳雲端模型。
建立 APP 五閘：G1 語意有效／本人核對；G2 已批准功能／原語組合相容可執行；G3 本人可讀預覽及實質歧義確認；G4 獨立規格、數學與安全驗證；G5 建立政策及版本授權成立。建立提議前僅最小目標摘要，未授權不收集私人條件。可合併不必要的 UI 步驟，但不能合併或省略獨立授權語意。若缺規格，只能以已批准原語生成待審候選或明示不支援，不自動發布。Tracking APP 可選。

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

## 5. E03 × Unified Core：正式有限決策模型
學術基礎：Bessiere 等 [Constraint Acquisition via Partial Queries, IJCAI 2013](https://ijcai.org/proceedings/2013/78)；Boutilier 等 [Constraint-based optimization and utility elicitation using minimax decision criterion, AIJ 2006](https://www.sciencedirect.com/science/article/pii/S0004370206000245)；Horvitz [Principles of Mixed-Initiative User Interfaces, CHI 1999](https://doi.org/10.1145/302979.303030)。採有限狀態／AND-OR contingent planning 和 typed compositional semantics。這些文獻提供方法，不代表 IFWEE 達到其假設或最優性；adaptive submodularity 僅在證明其適用性後用貪婪近似，不假設互補資源滿足該性質。
令 K 為本輪可信且合法共享的事實與條件，W(K) 為在批准有限 domain、限制、版本及資訊預算下尚相容的世界；unknown domain 不可當無限任意資源，無可信有限界線回 unsupported/unknown。P(w) 為所有硬限制、資源守恆、角色互斥、允許七原語與目標政策下的可行方案。效用 U(p,w) 採已明示目標排序／權重及可驗證尺度（例如先達成目標、再明示次級成本）；禁止推斷個人偏好、擅自用人數換取硬條件或任意加總貨幣與時間。無可校準單一尺度時採字典序／Pareto，公開比較規則；實際承諾與履行另記。已知可行見證、假設可能上界、確定無解（僅完整有限域）及未知分開；max over w 的 optimistic bound 不能當承諾；可證明成果由已授權事實驗證。未知被假設為 true 的 repair 只產生候選詢問，不產生實際可行方案。
Q(K) 由 DiscoveryRule、Gap 因果／相依圖、反向規劃與 eligibility 生成；每個問題包含 actor（或自願領取的群組邀請）、predicate/answer domain、允許呈現的理由、cost、deadline、visibility、revision、answer mapping。對每個 q、每個合法回答 a，計算 K'=K∪confirmed(a) 的反事實可行性、目標上下界、可行候選及風險。No 只否定該明示範圍；later/timeout 不縮減真實資源世界，更新可詢狀態與成本／期限；其他條件經語意確認形成新有限域或 abstain。問題須能區別影響目標／權利／品質的結果或可證明降低決策不確定性，否則不問。私密未分享事實不能進入群組求解，也不能藉詢問排序、理由、通知或進度洩漏。
定義有限 horizon H、問題預算 b、actor 層級詢問上限、時間與運算預算、合法策略 π。若用同尺度成本及可比較效用，regret(p,w)=U*(w)-U(p,w)（U* 為完整資訊的可行最佳；沒有完整資訊下不可執行的 p 視為不合法，WAIT/STOP 為安全回退且效用明示）。候選策略最小化 max_w [regret(terminal(π,w),w)+Σ cost(q)+等待/通知成本]；拒答、延遲及變動為環境分支，不假設獨立、回覆機率或全知。精確有限樹可用 minimax Bellman：V(K,b)=min{V_stop(K), V_propose(K), V_wait(K), min_{q∈Q(K)}[c(q)+max_{a∈A(q,K)} V(T(K,q,a),b-1)]}；所有分支須隨時間／預算下降，禁止循環。已驗證的候選只能在合法分享及見證充分時 propose；承諾不屬於可省略的詢問成本。無機率不宣稱 expected VOI；可用明示決策品質界線、成本及同分規則，研究中比較不同風險目標。若拒答造成所有策略最壞結果相同，純 minimax 可能一開始就停；必須揭露並比較「合作可解且有回覆」的條件化模型、最壞成本界、機會上界及明示探索預算，不能承諾一定提升，也不能把假設的回覆機率包裝成科學。Exact small cases 用獨立完全枚舉 Oracle；大域可用 branch-and-bound、memoization、可證明的 dominance/pruning、有限 beam 或分解（證明獨立），超限返回 UNKNOWN 或已驗證 incumbent，揭露 bound，不宣稱最優。
問誰：只限本輪可詢問且本人可控制的 predicate；有可分享的相關資源證據，按上述決策值比較；完全零資料且人員對稱時無科學依據排名，不推斷誰有車。採一張 opt-in 群組探索卡自願領取（不公開個別私密答案），或對已同意被詢問的人公平輪替／批次有限詢問，穩定 tie-break，不暗中以社交身份或未授權資訊排序。沒有任何算法保證只問一人找到唯一提供者；若唯一資源在最後一人且無先驗，最壞需探索全部合資格成員。
問什麼：初始以本人 Conditional Promise 開放＋候選輸入；從目標缺口、批准知識找低負擔可區分的供需及條件問題，例「你願意提供接送嗎？在什麼條件下？」而非假定他有車；已知車輛且本次意願未知才問條件式提供。需求者也可成為資源方，但拒絕不重問、原始需求不改。
何時：建立政策及詢問授權成立、聊天中空閒／本人開啟合作或允許的通知時間、具有未解阻塞、仍在預算與期限；收到新資料／撤回／變更才重算。單人同時至多一個待回答探索操作（可合併相關必要條件），無回覆可等待或探索其他合法分支；普通聊天絕不阻塞。不得以打擾成本豁免明示授權。
何時停止：已找到達到目標及明示品質門檻的見證，或不存在可改善問題，或已知限定域無解、預算／期限／權限耗盡、本人拒絕／撤回、合作完成或取消。未知≠無解；使用者可明示要求重新探索，更新版本並驗證，不循環施壓。達成可行性後只需必要本人確認，不再為增加候選而詢問；品質未達明示目標才考慮額外探索。

## 6. E04 Apple 級互動目標（非 Apple 認證）
[Apple HIG Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data)；Mixed-Initiative Interaction。沿用已批准 UI V6 色彩／字體／元件。正常聊天→有需要本人提出／同意→群組共同目標 Living Message→本人可直接說「如果有人免費接送，我就參加」或點選可編輯條件→安全預覽／分享→系統在背景決策（非即時 AI）→必要的個人私密下一步→群組可驗證方案→本人同版承諾→履行→回聊天。群組只看已授權摘要與如實狀態，不看其他人的私人問題或拒答原因；服務端 Auth/RLS/可信投影保護，不只 CSS 隱藏。允許「其他條件」「稍後」「這次不方便」「修改／撤回」，清楚說明目的；自由輸入不能被假裝成功解析；不能強迫一問一答、全員表單、預選同意。問題、候選選項及 UI 來自 E01/E02/E03 typed decision 與 approved InteractionSpec 編譯；同一元件跨場景，不寫死卡片。無操作時保持安靜；失效／未知／等待可理解；保留可及性、鍵盤、讀屏、手機觸控及錯誤恢復。
完整案例：10人想打球，A 表達免費接送才願意。起初完全無車資料，系統只向授權成員發出自願供給探索，不稱缺幾個座位除非已知；B 回應可載1人但油錢要有人負擔，C 表達可負擔油錢條件；由 core 驗證 A 的零成本、B 的成本及 C 本人條件與時間、路線、容量相容。必要時才問某人補資訊；B 拒絕則尊重並搜索替代；不把 A 的免費乘車條件改成付費；可行後停止探索，相關人同版確認，履行後才記完成。上述只為示例，不是硬編流程或已完成證據。

## 7. AI / Non-AI 鎖定（P0）
Founder 可使用強 AI（含 ChatGPT/Codex、現有訂閱或免費／本地資源）進行批次研究、生成語意知識、FunctionSpec、DiscoveryRule、InteractionSpec、反例與測試，非自行訓練大型模型。AI 產出一律待審；獨立驗證／真人批准後發布為可確定執行資料。正式使用者所有日常聊天、語意有限解析、候選選項、Gap、問誰／問什麼／何時／停止、七 LEGO 組合、數學、動態 UI、承諾履行皆由 deterministic Non-AI 執行，不需即時雲端 AI、不增加付費 API、不在使用者端訓練或部署大型模型。AI 工廠關閉、失敗或配額耗盡不阻塞既有功能；未知需求可 abstain 或本人選擇送批次，非運行時 fallback。基礎設施仍可能有成本，不宣稱全成本為零。AI 理解一次，數學驗證一次，全球重用無數次。

## 8. 科學驗收（新增 A16–A20，不改寫 A01–A15/PR35 歷史）
A16 Verified Semantic Compiler：獨立真人 gold 標註 ≥100 條，分校準與盲測，涵蓋同義、多語、否定、條件／角色、指涉、組合、未知、注入；建議支持域語意正確率≥95%、錯誤直接接受率≤1%，分母、coverage、abstain、置信區間及嚴重誤解逐項報告，不將拒答計成功；人工核對非僅 schema 驗證。目標需預先凍結並依樣本量驗證。
A17 Active Discovery：零資訊對稱、唯一提供者在最後、全部拒絕、稍後、條件互補、需多步資源、需求者轉供給、多個未見 LEGO 組合、超限、撤回。與全問卷、順序詢問、原 PR35、完整資訊 oracle 對照；小域獨立枚舉驗證最優策略及見證；大域報上下界、延遲及失敗。建議可解且可回覆測試域目標發掘率≥95%、相對全問卷中位詢問數減少≥50%，同時報達成率不可犧牲、拒答與預算分層、所有人操作數、時間、通知、停止率；不是已達指標或普遍保證。
A18 Hybrid UI：真人首次與重用雙組盲測，原始意願可自行表達、選項確實來自決策而非 hardcode、同意可撤回、無不必要問題、iPhone/Android、鍵盤/讀屏、聊天不中斷；測理解正確率、操作次數、時間、誤承諾、滿意度與基準。不得以美觀代理分數聲稱 Apple 級。
A19 Registry / AI isolation：實際批次生成一個未見可表達的 semantic+function+discovery+interaction 規格，獨立驗證、真人批准、不同授權群組在不改 core/bundle 下重用，固定版本／回滾及故障注入，AI 關閉仍可聊天及全部已批准流程，量測 runtime 外部模型呼叫=0。不得用手寫 fixture 代替真實 AI 結果。與 A13 聯動。
A20 安全／完整閉環：未授權洩漏、越權詢問、虛假承諾、過期/重送/並發/版本錯誤在驗收集為0；權威 RLS、CAS、真實兩帳號及裝置，跨群及旁觀者攻擊；個人拒答／通知不洩漏原始條件。A14 真人完成、比較原方案及實際履行不可代替。容量沿用 A11；100人代表性合作與 p95≤200ms 仍待驗；chat latency 與推論／探索獨立預算。所有項目初始 NOT RUN，完成狀態依實測、不可繼承96分。保存 commit、命令、基準、失敗及回歸；Founder 只用產品 UAT，非操作 JSON/CLI/研究頁。

## 9. Codex Alpha 1.2 工程交接
從此設計分支及 PR39 已核對基線開始。Founder 停止原本本機工作時先保存未推送變更（git status、diff、獨立 WIP commit/branch，不 reset/clean/stash pop 覆蓋），再比較最新分支／設計 commit，整合有價值的新程式與已批准 SSOT。實作依賴：基線回歸→typed intent/registry/discovery schema→有限模型與 oracle→一條真實 vertical slice→E01–E05 泛化／七原語→完整 UI/安全／容量→真 AI batch+人工批准→隔離部署及真人測試。研究與工程同一產品分支，不開另一個 Lab 充當產品。保留原 solver、Auth、聊天、視覺及安全證據，修缺口、不重建；任何不能實證的最佳性、語意或容量如實標示。不得改 main/V6/B.1／購買服務。下一個工程指令以 07-codex-alpha-implementation.md 為準。
