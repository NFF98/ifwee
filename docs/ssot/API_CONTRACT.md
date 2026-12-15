# IFWEE Alpha 1.4 — API 契約與現行實作

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行入口 POST /functions/v1/ifwee-runtime、Auth衍生actor、精確欄位/64KiB、受控錯誤與 Retry-After。28個RPC（13登入者可執行、15 service-only）、45 Edge actions。`cooperation_list` 舊回 `{ok:true,data:cards}`；可選 `syncVersion:1` 時回 `{ok:true,data:cards,sync:{seq,rosterSize,serverNow}}`，僅 missing snapshot RPC時fallback；403/429不繞過。聊天仍直接 authenticated send/list RPC，ACK非已讀。完整實際欄位、輸入、回傳形狀、守衛及來源見 [API/DB目錄](../design/alpha14-reconciliation/05-api-db-current.md)、[45項契約](../design/alpha14-reconciliation/08-edge-operation-contracts.md)。歷史REST路徑是邏輯映射，不宣稱部署獨立HTTP端點；內層schema/權限仍待實證。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 API 契約
以下保留既有 HTTP/RPC/Edge 認證及機器契約兼容；新欄位為目標，Codex 對照實際 handlers/schema 原子遷移，不宣稱已部署。
## Alpha 1.3 實作中的 HTTP 映射

- `cooperation_members(groupId)` 回傳群組內現任成員。提議可指定 `participantIds`，需包含發起者及建立政策要求的成員。活動的 `costPolicy=within_caps` 在投票前揭示，明示允許依共享上限計算不等額方案。無此欄位的歷史活動仍依原等額規則。
- `cooperation_analysis_start/status/revoke` 採 [命令契約](../../schemas/cooperation-analysis-command.schema.json)。授權綁工作、草稿版本、用途、供應商、群組、作者與所選內容雜湊，有效 10 分鐘。服務只處理本人選取的訊息。已提交的本機工作在查詢狀態時完成確定性草稿，驗證後只回目標、來源範圍和未知欄位。更高草稿版本及撤回阻止上一版發布。Gemini 路徑回 `disabled`。
- `cooperation_round_answer` 接受原有布林值，以及此輪特別提供的整數數量選項。`defer` 不更改共享意願。`cooperation_round_dispute` 可由已承諾方案的相關成員提出履行異議。`cooperation_round_reward` 只接受對已達成版本的本人意願，綁既有 `digest`、版本和操作識別碼。
- `cooperation_round_get` 可回 `success`、本人 `reward` 狀態，以及已批准的 `knowledgeVersion` 唯讀來源雜湊。選定方案的確認接受同一方案版本下的並行操作。共享輸入未選方案前按本人版本控制，選方案後依依賴範圍保留或失效。

## 新增/擴充邏輯操作（名稱可映射現有 API）
- draft_start/analysis_consent/analysis_start/analysis_get/analysis_cancel：本人選定 group、message ID+revision/hash、方向與用途、作者/資料授權、provider、expiry、idempotency；server-side 驗證 actor/RLS/預算後非同步，取消撤回拒絕後續呼叫與發布。回私人草稿、typed IR、evidence/unknowns/status，絕不回跨人原文或代承諾。
- goal_confirm：相關人確認 goal/criteria/revision/creation policy；未成立不建立 active round。manual 路徑同契約。
- cooperation_round_get/input/answer/select/confirm/defer/refuse/fulfill 沿用：擴充 verified witness、hypothetical bounds、search completeness、gap/repair、actor-scoped DecisionIntent（recipient/predicate/time window/multivalued answer schema/allowed actions/projection/cost/expiry/revision）、dependency footprint。每次合法答案增量重算；確認綁實質 proposal digest，state revision與proposal revision分開，重放冪等，權限由服務端推導；不得以 caller 指定 actor、權威可行性或任意付款。
- achievement_confirm/reward_intent：預先確定 successCriteria、履行證據、相關人確認、successRevision；達成才允許本人自願意願，Alpha不扣款；重放不重複。
HTTPS JSON、JWT/actor、CAS、私密投影、錯誤不洩漏、server budget、schema 版本及原安全界線保持。[產品](ON_DEMAND_COOPERATION.md)、[核心](UNIFIED_MATHEMATICAL_CORE.md) 為新語意權威。下列既有路徑保留兼容，舊有限 free-pickup 分支只作版本回歸，不能限制新通用域。
| 方法／路徑（規劃） | 輸入 | 成功 |
|---|---|---|
| POST /groups | name | groupId |
| GET /groups | cursor optional | 本人 active groups |
| POST /groups/:id/invites | expiresAt | 一次返回隨機邀請 token |
| POST /invites/redeem | token | groupId（已登入） |
| POST /groups/:id/messages | clientMessageId、body | messageId、seq、createdAt（ACK 非已讀） |
| GET /groups/:id/messages | afterSeq、limit 1–100 | 按 seq 升序 messages、nextCursor、hasMore |
| GET /templates | groupId、query | 授權模板版本 |
| POST /instances | groupId、templateVersionId、params、deadline | instanceId、revision |
| GET /instances/:id | — | 授權快照及 revision / proposalRevision |
| POST /instances/:id/commands | schemas/command.schema.json；路徑與 instanceId 必須一致 | schemas/result.schema.json |
| POST /generation-requests | description、consent、allowedVersion | requestId、queued |
| GET /generation-requests/:id | — | 本人請求狀態 |
| POST /templates/:id/publish | 驗證報告及審核者身分 | published version；僅授權審核者 |
| POST /templates/:id/grants | groupId、允許衍生 | 授權分享；僅作者或明確授權者 |

上述路徑是 IFWEE 邏輯路由，實作可映射 Supabase Edge Function 或 RPC；不得提供客戶端繞過 handler 的權威寫入。聊天與功能 API 分離。邀請撤銷、退出/檢舉及帳號清理 handler 於 Sprint 1 一併定義驗收。

## 命令
operationId UUID、instanceId UUID、expectedRevision、eventType、payload。加入/拒絕/求解為空 payload；提交 metric 為 metricKey/value；提交條件為 intent + 可選限制；確認為 proposalRevision。配置事件僅主辦者，變更費用及人數界限需重新求解；非空 ID/版本/型別均驗證。模板未宣告事件、無授權及超界拒絕。命令 success/error 由 result schema 驗證，重放同一 actor、同一 canonical command hash 返回原結果；不同內容同 ID 拒絕。先驗證當前存取權才回傳去重結果，避免離群後取得內容。競爭修訂衝突回 409，客戶端讀新快照重試（新 operationId；原事件未成功）；已成功重放不加分。proposalRevision 不等於 command revision，逐人確認不取消其他已確認。
HTTP：400 INVALID_INPUT、401 UNAUTHENTICATED、403 FORBIDDEN、404 NOT_FOUND（可隱藏不可見資源）、409 REVISION_CONFLICT / OPERATION_CONFLICT、410 EXPIRED / TEMPLATE_REVOKED、422 UNSUPPORTED_EVENT / UNSUPPORTED_VERSION / LIMIT_EXCEEDED、429 RATE_LIMITED、500 INTERNAL_ERROR。不得把錯誤當 success；無解為正常業務結果，不是伺服器錯誤。
Realtime：group:<groupId> / instance:<instanceId> 私人通知只含 seq 或 revision；通知可遺失或重複，權威 HTTP 補回；後端重查成員資格。

## Sprint 1 Day 1 實作映射
群組列表為 RLS SELECT(id,name,owner_id,created_at)，建立/邀請/預覽/接受/撤銷/離開分別為 public.ifwee_create_group、ifwee_create_invite、ifwee_preview_invite、ifwee_redeem_invite、ifwee_revoke_invite、ifwee_leave_group。公開 wrapper SECURITY INVOKER，私有 handler 逐次驗 auth.uid 與角色。邀請 URL 使用 fragment；token 只一次返回，DB 僅存 hash；預覽需登入及有效 token，不自動加入。初版邀請由 owner 建立，每組同時最多 10 個有效邀請，期限 1–168 小時、UI 預設 24 小時。群組名上限 80 字。RPC 錯誤使用受控 SQLSTATE/錯誤碼，前端顯示人話。正式 Supabase API/登入整合尚待專用 staging。

## Sprint 1 Day 2 候選映射
POST messages → public.ifwee_send_message(p_group_id,p_client_message_id,p_body)，回傳 messageId/seq/createdAt；GET messages → public.ifwee_list_messages(p_group_id,p_after_seq,p_limit)，回傳 messages/nextCursor/hasMore。寫入私有 handler 鎖群組、驗成員、去重、遞增序號，讀取 invoker 保留 RLS；私人 group:<groupId> Broadcast event=message，payload 僅 seq。瀏覽器接到通知後補回；15 秒補回及 focus/reconnect 保底。未確認訊息可用同 ID 手動重試，本次登入記憶體暫存。真 Auth/WebSocket 及真機尚待驗收。

## Runtime Edge 候選映射
POST /functions/v1/ifwee-runtime 以 action=catalog/create/get/command 對應邏輯路由。catalog: groupId；create: groupId,templateVersionId,instanceId（客戶端 UUID 冪等）、deadline（epoch ms）；get: instanceId；command: instanceId,command。非 command 成功為 {ok:true,data}；command 回 Result。get 僅回本人條件、模板及安全投影。Edge 驗證 Auth /user，service-role RPC 不對客戶端開放；HTTP 錯誤不回 DB 細節，超 64KiB 拒絕。群組鎖重查 membership、版本與截止，再以 expected revision 原子提交。隔離 SQL/handler 測試不能替代真 Auth/部署。

### 型別化群組功能

同一 Edge 提供 `typed_catalog(groupId)`、`typed_create(groupId,instanceId,hash,owners,deadline,confirmed)`、`typed_get(instanceId)`、`typed_command(instanceId,command)`。命令含 `portId`、`operationId`、`expectedRevision`，以及 `value` 與明確的 `consentToGroupResult`，或 `withdrawSharing: true`。公開請求不得提供 actor、群組上下文或權威狀態。`typed_get` 回本人可編輯欄位及經核准的 A2UI。命令及重放回版本回執；並行修改 409 後重新讀取快照。私密原值、其他成員的欄位分配和內部來源不進共同投影。

### Graph 確認與客製候選

Phase B.1 採用既有 `graph_start(groupId,sessionId,intent)`。瀏覽器只送本人核對的型別化需求。若會話為 `needs_batch` 且可由有效來源客製，會話回應可附 `customization`，包含依 Graph 候選契約驗證的 `candidate`、`candidateHash`、`sourceHash`。同一回應的 `preview` 維持空值。客製規格可下載供獨立審查。權威建立仍需有效 Registry 授權、已完成的確認會話及預覽雜湊。格式、資料庫與原有批次送審介面不變。
## V1.5 Alpha 合作交易

共用 `ifwee-runtime` 身分邊界。提議請求使用 [合作提議命令 Schema](../../schemas/cooperation-proposal-command.schema.json)。`cooperation_propose` 鎖定目標、建立政策及截止，`cooperation_list` 只回群組安全摘要與本人的允許操作，`cooperation_respond` 接受本人同意或拒絕，`cooperation_cancel` 接受有權限者取消。建立同意及撤回與方案承諾分開。

### 既有 Alpha 1.2 輪次兼容契約

- `cooperation_round_get` 可向合資格的成員回傳自願補充資源或工作選項 `discovery`。本人已共享的需求及時段仍有效，候選選項需本人另行輸入及分享。`promiseKnowledge` 只在本輪鎖定並批准的組合規格可用時回傳有限的語意及互動資料。定向問題限已同意被問的本人，可在提交條件時指定 `questionNotBefore` 及 `questionNotAfter`（Unix 毫秒，前含後不含）。
- `cooperation_round_answer` 依本人已分享的資源量與保留量生成命令，核對公開版本及私密版本。回答同意只更新用來找方案的意願，正式承諾仍須本人確認同一版方案。`cooperation_round_defer` 以私密操作暫停本版本的詢問資格，授權探索可以嘗試其他成員，但回應不回傳延後名單、理由或私人條件。
- 組合輸入可用 `inquiry` 主動允許詢問一項尚未提供的資源或工作。資源指定項目和上限，工作指定任務和可用的 UTC 分鐘區間。`notBefore` 與 `notAfter` 為可選的 Unix 毫秒詢問窗，前含後不含。只使用已共享的詢問許可。`cooperation_round_get` 只將 `compositionQuestion` 交給本人。`cooperation_round_answer` 驗證目前問題、答案域、共享條件與本人資料版本。選擇稍後保留原共享資料，逾期或無回答不補寫供給。
- 組合目標的 `tradeoffs:true` 啟用多目標前緣。`alternatives` 傳回各方案摘要與選案資格，`frontierComplete:false` 表示已列方案可行且搜尋或顯示仍有邊界。選案須核對權威當前候選，之後維持原本的多人確認及履行流程。
- 合作組合的 `condition` 綁定語意版本與有限分支，`implication` 保留語意方向。`participation` 表示本人有條件參與，每個分支都須綁定本輪已宣告的 `free-pickup`，並由其他成員在同一方案中交付。免費接送不可設為等量替代的來源或目標。語意預覽原句留在瀏覽器，已送出到聊天的文字仍依聊天契約處理。[輪次命令 Schema](../../schemas/cooperation-round-command.schema.json)

合作成立後，使用 [輪次命令 Schema](../../schemas/cooperation-round-command.schema.json)。`cooperation_round_get` 以群組及輪次識別碼讀取本人的條件、合法方案及履行進度。`cooperation_round_input` 支援 `private`、`share`、`withdraw`，核對本人的私密資料版本，只有共享與撤回更新群組版本。輪次仍有效時，其他成員選案或確認造成的群組版號更新不會阻擋本人撤回。撤回仍核對本人的資料版本，並保留相同操作的冪等回執。`cooperation_round_select`、`cooperation_round_confirm`、`cooperation_round_refuse`、`cooperation_round_fulfill` 要求目前方案摘要及群組版本。操作識別碼重送時核對本人與請求指紋。所有命令由宿主驗證使用者身分，不接受客戶端傳入操作者。數量依資源守恆，時段用 UTC 整數分鐘。宿主另核對欄位間相依、同意及截止。
