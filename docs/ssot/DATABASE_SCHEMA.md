# IFWEE Alpha 1.4 — 資料庫規格與現行結構

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
實際 Alpha catalog 44應用資料表、298欄位、140 PK/FK/unique；44/44 RLS，匿名無資料表可讀，登入者無直接權威表寫入；28 RPC匿名皆拒，15僅service。公開RLS讀取限 groups、group_members本人active列、messages、profiles本人欄位、ifwee_cooperation_events。Realtime publication messages/events。新增 impact (proposal/round/roster)及snapshot RPC；group SHARE lock一致取得授權cards/seq/roster/serverNow，保留128 notices；已套用 alpha14_reviewed_cooperation_sync。實際欄位/鍵/權限以 [catalog.json](../design/alpha14-reconciliation/06-live-catalog.json) 為準；舊概念型別非實表，禁止另建第二權威。完整check/index/內層函數及live revocation待稽核。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 Database Schema
既有 DB/SQL/RLS、Auth、group/messages、graph/typed/runtime、approved registry、cooperation_round 保留。以下新增邏輯型別須由 Codex 對照現有 schema/migrations 映射並提交回滾方案，未實作/部署。禁止建立第二套權威狀態或修改正式資料。
## Alpha 1.3 遷移映射

- `20261213003312` 透過現有輪次交易保存履行異議、本人打賞意願及方案選定版本。未選方案前，以各自條件版本接收並行共享。打賞意願以輪次、本人及成功版本作唯一索引；原履行與重放收據續用原表。
- `20261213003619` 增加私有 `cooperation_analysis_jobs`，以群組、本人、草稿 ID、版號作唯一索引，並驗證必要的作者、內容雜湊及期限。只有 Edge 的服務角色可呼叫 RPC。選取清冊和草稿只按本人回傳，資料表不另存訊息原文。
- `20261213005102` 以既有 `eligible` 欄位固定選定成員，並保留舊有的政策欄位。原訊息、群組、Auth 與 Realtime 表結構續用。輪次在群組成員變更時重新驗證存取權。
- 回滾時先停用 Alpha 1.3 前端及 Edge，再在隔離環境從上一版本 SQL 恢復兩個私有 Runtime 函式。新私有表與額外欄位可保留歷史。測試資料若需移除，另按經驗證的測試輪次處理。

## 新增資料契約
- GoalDraft / AnalysisConsent / AnalysisJob：actor/group、selection IDs+revisions/hash、purpose/provider、author/subject consent scope/version、expiry、idempotency、budget reservation、status、private IR/evidence refs；RLS/可信 host 隔離，撤回阻止後續使用，原文最小化與有限保存，不進一般日誌。
- RoundSnapshot：typed resource/predicate/conditional promise/preference/unknown domain、consent/actor、time、registry versions、goal/state/proposal revisions；已知/假設/拒答/延後/撤回分離。DecisionIntent 綁 recipient/predicate/domain/time window/cost/revision/visibility，私密答覆/延後不直接洩漏；只授權事實入群組求解。候選/見證/上下界/搜尋狀態/provenance。
- SuccessCriteria/FulfillmentEvidence/SuccessConfirmation：goal revision、可觀測條件、期限、相關人本人確認；successRevision 與 proposal/state 分離；部分/異議不算達成。RewardIntent 綁 payer/round/successRevision/policyVersion/amount/currency/idempotency；測試意願不是真付款，真支付 disabled。
- Approved Registry：版本化 operators、function/discovery/interaction、驗證證據、批准與發布；原 20261210050404 等既有策略版本及權限保留、撤銷阻止新用、歷史不改。新增語意與策略按 typed IR/CEGIS 映射。
原子交易、UUID、UTC、整數金額/單位、server-derived actor、唯一索引與冪等指紋、RLS/權限矩陣、回滾與兩帳號/外人攻擊測試保持；同一 proposal 逐人確認不互相失效。任何新增欄位以 machine schema 與程式為準，文件不是 migration。詳見 [產品](ON_DEMAND_COOPERATION.md)、[核心](UNIFIED_MATHEMATICAL_CORE.md)、[API](API_CONTRACT.md)。
## 資料表（PK / FK / 唯一性）
| 表 | 欄位與關聯 | 限制及索引 |
|---|---|---|
| profiles | id uuid PK/FK auth.users；display_name text；created_at | 名稱 1–50 字；僅本人寫 |
| groups | id PK；owner_id FK profiles；name；next_message_seq bigint default 1；created_at | owner_id 索引 |
| group_members | group_id FK groups；user_id FK profiles；role owner/member；status active/left；joined_at | PK(group_id,user_id)，索引(user_id,status) |
| invites | id PK；group_id FK；token_hash text；expires_at；revoked_at；created_by FK | token_hash UNIQUE，索引 group_id；不存原始 token |
| messages | id PK；group_id FK；author_id FK；client_message_id uuid；seq bigint；body text；created_at | UNIQUE(group_id,author_id,client_message_id)，UNIQUE(group_id,seq)，body 1–4000 字；游標索引 |
| function_versions | id PK；template_key text；version int；author_id FK；parent_id nullable FK self；spec jsonb；spec_hash text；status；visibility；reviewed_by；reviewed_at | UNIQUE(template_key,version)，只發布不可變內容；hash 索引 |
| template_group_grants | version_id FK；group_id FK；granted_by FK；revoked_at | PK(version_id,group_id) |
| action_instances | id PK；group_id FK；version_id FK；created_by FK；runtime_version text；revision bigint；proposal_revision bigint；status；params jsonb；state jsonb；deadline | group_id 索引；server-only state |
| member_conditions | instance_id FK；user_id FK；condition jsonb；updated_at | PK(instance_id,user_id)，本人可讀，僅 handler 寫 |
| function_entries | id PK；instance_id FK；user_id FK；operation_id uuid；metric_key text；value bigint；created_at | UNIQUE(instance_id,operation_id)；索引(instance_id,user_id)；值≥0 |
| action_results | instance_id FK PK；revision；safe_projection jsonb；updated_at | 只存群組可見投影，不含私人預算或原始條件 |
| confirmations | instance_id FK；user_id FK；proposal_revision bigint；confirmed_at | PK(instance_id,user_id,proposal_revision) |
| events | instance_id FK；operation_id uuid；actor_id FK；command_hash text；revision；outcome jsonb；created_at | PK(instance_id,operation_id)，索引(instance_id,revision)，server-only |
| generation_requests | id PK；requester_id FK；description text；status；cost_usd_micros bigint；result_version_id nullable FK；created_at | 索引(requester_id,status)；成本非負 |

審核者資格以伺服器受控角色表或 app_metadata 管理，不信任 user_metadata。刪除帳號/退出群組的保留政策須正式定義後才公開招募；測試資料可重設。

## RLS 權限矩陣
預設拒絕 anon；authenticated 也需逐列成員/本人/角色檢查。啟用所有暴露表 RLS 並明確 GRANT。群組成員僅在 active 時讀 group、其他 active 成員的有限 profile、messages、實例安全投影；私人條件僅本人讀。invites、原始 state、events、審核資料及私密模板由伺服器管理，禁止客戶端直接讀寫；模板授權依作者、明確 group grant 或允許公開狀態。所有權威寫入經驗證 handler/RPC；不得授予直接修改 seq、revision、role、確認或計分的權限。避免 group_members 自我遞迴 RLS；如需私有 helper，限定用途、固定 search_path、明確 auth.uid 檢查及 EXECUTE 權限，另做安全測試。
私人 Realtime topic 只傳 group/instance ID 與 revision/seq 通知，不廣播 raw row 或私人資料。成員移除需驗證現有頻道授權快取風險，禁止在通知中夾帶內容；真正資料讀取每次重新驗權。參考 https://supabase.com/docs/guides/realtime/authorization 。

## 原子交易
聊天：鎖 group counter → 檢查 active member → 去重相同作者/ID（不同內容衝突）→ 分配 seq → insert message → commit → 通知。用 group counter 而非不保證提交順序的全域序列，重連按 seq > cursor 補回。功能：讀模板及 revision → 確認權限與截止 → 計算 → 在同一交易/CAS 重查成員、版本及操作 ID → 寫 state、event、result、revision → commit → 通知。確認以獨立 proposal_revision 綁方案，普通確認增加 command revision 但不清除同方案其他確認；只有方案或條件真正變更才使舊 proposal_revision 失效。避免重試導致二次計分。
Sprint 1 用 Supabase CLI 產生 migration、實際在隔離環境執行，再測 RLS、重放、並行與回補；不得直接改其他專案。

## Sprint 1 Day 1
supabase/sql/messenger-foundation.sql 實作 profiles、groups、group_members、invites 的 DDL、RLS、列/欄位授權及原子 RPC。先在隔離 PostgreSQL 測試，CI auth.uid fixture 僅模擬 JWT subject；正式 migration 需 CLI 建立並於 IFWEE 專用環境驗證，未套用雲端。profile 目前自動建立非識別名稱、只本人讀；群組其他成員的有限顯示名稱與訊息 schema 留後續。非 owner 離開群組立即失去讀取權；owner 移交、刪除帳號、封鎖/檢舉、邀請清單及實際 Realtime 權限仍待完成。公開使用前不得略過。

## Sprint 1 Day 2
IFWEE 專用 staging 已套用 20261206003515、20261206003920、20261206004616 三筆 migration，歷史 SQL 存於 supabase/migrations。messages 表、RLS、訊息寫入/讀取 RPC、每組 seq 與 realtime.messages 成員 SELECT policy 已存在。隔離 PostgreSQL 11 組權限/交易測試 PASS，Realtime fixture 只檢查 SQL 通知/授權，未測真實 WebSocket。invites 無 policy 為刻意封鎖。實際登入、雙裝置、並行與 public channel 設定待驗證。

## Runtime 持久化第一階段（候選）
四表 function_versions/action_instances/action_results/events 均 RLS 且拒絕 anon/authenticated 直接存取。內建 A/B 由已審查 repository fixtures seed，builtin author 為 null（不是用戶生成或人工批次審查）；規格不可更新，僅可撤銷。初版以 action_instances.state 私有 aggregate 保存 conditions/entries/confirmations，尚未建立同名正規化表；之後是否拆表需維持同一交易及契約，不得雙重權威。service-only RPC 由 Edge 驗證登入後傳 actor、以群組鎖及 active members 快照做 CAS；事件只存 SHA-256 和安全結果。新建/提交通知走既有 group 私人 topic（instanceId/revision）。初版資源界限 50 實例/群組、20000 操作/實例、4MB state；只提供 organizer（實例建立者），driver/host 的授權 UI 尚未開放。這些為暫定工程限制，未做真實負載測試。未完成 template grants、批次發布、退出清理及真實 WebSocket。

- 20261206010953 runtime_persistence 已於專用 staging 套用並同步 migration；實際權限核對與 CI 連結見 SPRINT_STATUS。尚未通過真實使用者 HTTP/Realtime 驗收。

## Batch Registry（候選）
新增 shared visibility、template_group_grants、generation_requests 審核憑據；RLS 且 client/service_role 不直接讀寫。僅 DB 管理員手動 publish_reviewed_metric，須有獨立驗證報告及 Founder 批准，檢查 requester 擁有全部指定 active 群組，原子建立 immutable v1、group grants、receipt。catalog/create 僅在 builtin 或本群組有效 grant 時顯示/建立；既有實例保留原始版本與群組權限，撤銷版本立即禁止載入/操作。grant 撤銷停止新使用，不抹除已建立實例。第一版只新增 metric v1，不能 fork/覆寫，零新增 AI API 費用，既有 Edge/API/Runtime/APP 不改。未套用 staging；先 CI。


## Graph factory v0.3 持久化候選（未部署）
獨立 graph-factory-persistence.sql：私有且 RLS 開啟的 graph_versions/grants/sessions/instances/memories；客戶端及 service_role 不具直接表權限；人工獨立驗證、Founder/授權審查後由管理員 private publish_reviewed_graph，需明確群組 owner 授權。公共 security invoker RPC 僅 service_role；private definer 再以現有 group lock/active membership 取得 scoped context。可信 host 驗 canonical spec hash；每次改動以 context token、revision/hash CAS，session 一天 TTL、每 actor/group 20筆、每 group 50 instances/256 memories。記憶必須本人明確操作、取自已操作的權威 instance slot、有效期最多一年、群組只有 owner 可批准、本人可撤銷；新截止時間永不沿用。保留舊0.1表/行為。測試用 synthetic Auth subjects + 真實 PostgreSQL/HTTP handler，不算 live Supabase/真實 Auth驗收。未經安全及部署驗證不可聲稱已上線。

## 型別化 Runtime 持久化

`typed_versions` 鎖定已審規格雜湊、介面標籤、已審輸出清單及隱私審查報告雜湊。`typed_grants` 只授權規格版本，跨群重用由各群組各自建立實例。`typed_instances` 保存群組、填寫分配、成員世代、截止、版本、本人輸入及本次同意。`typed_operations` 以實例及操作 ID 去重，只保存提交者、命令雜湊和版本。RPC 沿用群組鎖，每次寫入重查成員世代及同版 CAS；群組結果只在已授權快照編譯。四張表位於私有 schema，啟用 RLS 並撤銷 API 角色的直接存取。詳 [型別化群組 Runtime](TYPED_GROUP.md)。

## 既有 Alpha 1.2 探索知識版本與私人延後（兼容）

`cooperation_discovery_versions.spec` 的組合規格可附 `bundle`，內容由 SQL 驗證，納入原有 `content_hash`、核准、固定版本與撤銷流程。私有操作表沿用既有重送雜湊。服務專用 RPC 只查當前群組版本的延後操作，提供 Edge 篩選當次可詢問者。瀏覽器取得自己的問題及本人的條件。既有輪次資料及批准記錄保留原格式。
