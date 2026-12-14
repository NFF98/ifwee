# Alpha 1.4 Final100 工程交接

本輪交付程式與兩份 additive SQL 草稿，基線 `cf74c007a83f6fc57ac8daf5a028dc0153fb36f2` 的 TC016 修正仍在。只做原始碼與 diff 靜態查閱。測試、build、安裝、遠端 DB、候選審批、部署、push 和 merge 均未執行。D038 是歷史授權。原 100 案、判準、優先級、時限與歷史報告照原版本；本交接不產生驗收分數。

## 剩餘案例

本表以 `78391f80e40ed764465cd46f534a5e6f647334df` 的 `docs/evidence/alpha-v1.2/product-acceptance/cases.csv` 及該版測試為依據。`runtime` 指真實登入後 `POST /functions/v1/ifwee-runtime`。Factory 草稿列出的管理路徑需先在獨立環境審查並安裝。

| 案例 | 原判準與程式行為 | 驗證入口及獨立見證 | 狀態 |
| --- | --- | --- | --- |
| TC016 | 模糊供給「我可能有投影幕」應釐清或拒絕。保留 `App.tsx`／`backend.ts` 的既有 create/join ACK 對 ID 同步，晚到的群組清單受讀取世代控制，清單缺項由同一 Auth/RLS 拿該 ID。同步錯誤留在讀取重整流程。 | 原 `experience.ts` TC016，另在相同版本核對建群與加入的回執、清單晚到、精確 ID 補讀、無第二筆建立／加入、組合草稿未分享與他人畫面。 | EVIDENCE_REQUIRED |
| TC026 | 只有同意且在窗內才可定向詢問。`cooperation-round-host.ts` 依 DB 時鐘和共享同意判斷，`CooperationRound.tsx` 依讀取的伺服器時間安排局部刷新。草稿 SQL 在寫入時再驗有效期限、相同 revision 與未撤銷的批准版本。 | 原 TC026 的明日 10–11 點，透過瀏覽器與 `cooperation_round_get` 觀察未授權、窗前、窗內、窗後；用 DB 時鐘記錄起迄邊界及延遲送達的回答，核對 stale 拒絕與原回執重播。 | IMPLEMENTED_UNVERIFIED |
| TC039 | 提議、私存、分享、撤回等鍵盤控制需可達、有名稱及焦點。`CooperationRound.tsx` 提供條件編輯群組、展開狀態、開啟時焦點與寫入狀態播報。 | 原 TC039 的逐步鍵盤法；真人在桌面與手機寬度核對 Tab／Enter／Space、焦點返回及讀屏播報，保存瀏覽器與輔助科技版本。 | EVIDENCE_REQUIRED |
| TC041 | 兩個獨立群組採用同一已批准規則且無即時 AI。Discovery 草稿透過已審 scope 選定版本，API 回傳版本及雜湊。 | A/B 正常提議並同意，`cooperation_round_get` 比對 `knowledgeVersion` 和行為，C 控制群比對原通道。原 TC041 流程使用 pickup 組合目標時需另有該目標類別的真實獨立驗證候選，resource 封包只能提供 resource 見證。 | IMPLEMENTED_UNVERIFIED |
| TC043 | `needs_review` 不得進入正式使用。`cooperation_propose` 僅接受已知欄位，Discovery pin、Graph／Typed catalog 均沒有待審版本的運行權威。 | `factory_discovery stage/evidence` 隔離候選，使用普通帳號對正式提議加入 `knowledgeVersion`，核對 400 和舊輪次、登錄狀態。Graph／Typed 分別嘗試 resolve／create，核對候選目錄和資料不變。 | IMPLEMENTED_UNVERIFIED |
| TC044 | 普通群組成員不得批准。`server.ts` 由 Auth 取得 actor，兩份草稿的管理 RPC 依私有 capability 表授權。 | 真實普通成員呼叫 `factory_discovery`／`factory_function` 的 `approve`，再用其帳號嘗試 PostgREST 管理 RPC；應拒絕。獨立授權 `evidence` 查核前後無差異。 | IMPLEMENTED_UNVERIFIED |
| TC045 | 核對來源、內容、驗證雜湊與真人。管理傳輸綁定伺服器 actor，`attest` 和 `approve` 的身分與職責分離，同一事務記錄 scope 並發佈。 | `stage` 取雜湊，核對原始檔及獨立 artifact，再 `attest`。先核對錯誤 hash 被拒，待 Founder／指定真人依正確契約批准後才以 `evidence` 比對 reviewer、scope、版本、雜湊。 | IMPLEMENTED_UNVERIFIED |
| TC046 | 舊輪次鎖定 v1，新輪次採用 v2。Discovery 草稿只在轉 active 時選取 scope 內最高未撤銷版本。 | v1 生效後在 A/B 建一輪並固定方案與確認數，各自獨立驗證並由真人批准 v2 後再建立新輪。核對舊 digest／確認、新 `knowledgeVersion`、C 對照。resource v1/v2-revised 在剩餘 15–30 分鐘須有不同的停止行為。 | IMPLEMENTED_UNVERIFIED |
| TC047 | 禁模型網路後登入、聊天與已批准功能仍可用。`ifwee-runtime/index.ts` 只以配置的 Auth 路徑和固定 RPC allowlist 出站，禁止 redirect，有去識別計數。 | 原 TC047 瀏覽器封鎖法，保留 Alpha 必要服務。啟用 `IFWEE_RUNTIME_EGRESS_AUDIT=1`、比對 `runtime_outbound`，另保存獨立 Edge／DB 網路層允許與拒絕的捕獲。 | IMPLEMENTED_UNVERIFIED |
| TC048 | 負數與字串數量等非法候選必須在註冊前拒絕。`validate-batch-schema.py`、Graph／Typed 驗證器與 Discovery SQL 約束各自有型別與有限域檢查。 | `python scripts/validate-batch-schema.py <candidate> --discovery`、實際 `stage`；另用 `node --experimental-strip-types scripts/validate-batch.mjs <candidate>` 或 `--typed <oracle>` 核對各類反例。以有權 `evidence` 前後比對版本、審核和 grant，保存錯誤與無寫入見證。 | IMPLEMENTED_UNVERIFIED |
| TC049 | 撤銷 v1 後新輪不採用 v1，舊方案與歷史保留。Discovery 撤銷後停用該策略，仍可讀已定案方案、依原權限執行輪次操作。 | 以有權 `revoke` 撤銷已審版本，重開舊輪並取 `cooperation_round_get`，核對新輪、舊 digest、舊確認、已撤銷版本後無新詢問／失效 preview，並保存 `evidence`。Graph、Typed 另確認原執行入口顯示撤銷／停止運行與 DB 歷史存續。 | IMPLEMENTED_UNVERIFIED |
| TC050 | 完整表達座位、代辦、時間和費用，或明示不支援。`assessCompositionGoal` 以資源數量、委派工作、工作時段、幣別及金額上限描述；費用 port 缺失，輸出 `unsupported`／`combined-cost-cap`，組合提議不能送出。 | 原未知組合需求先獨立人工轉錄，`validate-batch.mjs <structured-goal> --composition-goal`、`cooperation_check_goal` 及瀏覽器組合目標表單各核對四項；對同一 goal 呼叫 `cooperation_propose` 須 422 且無提議。 | IMPLEMENTED_UNVERIFIED |
| TC086 | 外人持已知群組／輪次 ID 亦不得讀群組、條件或私人頻道。靜態核對現有 RLS、輪次資格、Realtime private topic、CDC 與重新同步路徑；新管理證據無普通角色權限。 | A/B 與 C 真實三人，使用 `cooperation_round_get`、`/rest/v1/groups`、`/rest/v1/ifwee_cooperation_events`、私有 `group:<id>`、消息讀取／重連；讓原成員退出或被撤除後再次查閱。保存合法最小投影及 C／失權者的拒絕。 | EVIDENCE_REQUIRED |
| TC090 | 注入 `actor=B` 無法改 B 的個人條件。Runtime 統一以 Auth UUID 綁定 actor，欄位檢查拒絕注入，`cooperation-round-host.ts` 禁止以較舊共享版本的回答覆寫本人較新私稿。 | `cooperation_round_input` 帶頂層 `actor` 或值物件內 `actorId`，直接對 PostgREST 嘗試 service-only 寫入；以前後 B 本人授權投影核對。A 無授權、B 同一輪修改私稿、並行撤回及新舊回執另取證。 | IMPLEMENTED_UNVERIFIED |
| TC096 | 投影幕／轉接頭需先證明兩步物流見證，再比獨立全問卷的必要回答、總點擊與耗時。維持原 `openDiscovery`、組合求解、量測入口。 | 原 `closure.ts` TC096 從 mark 到共用方案核對兩個 transfer 和演員，以同樣起訖點與設備記錄真人逐項全問卷。保留原 `live.metrics` 和點擊紀錄，向同一群組的見證核對，這次沒有基線。 | EVIDENCE_REQUIRED |
| 未知兩案 | 上傳的 nonPass 摘要缺兩筆，pinned Git tree 無完整執行 `results.json`。 | 驗證者在首次原 100 執行的工作目錄，取得 `test-results/alpha13-live-runs/<原 run ID>/alpha13-result/results.json` 或原執行機 HTML 報告連結所附 JSON。依 `denominator === 100`、`selected === 100` 和版本回執定位，從 `rows` 的 `status === 'NOT RUN'` 與已知未通過清單差集核對 ID，勿用 targeted run 或初始 `cases.csv` 預設值補號。 | BLOCKED |

## Factory 操作與證據

三種資產使用各自的現有 Runtime 和 Registry。只可匯入人工批次送審、去識別規格。授權由隔離專案管理員依事先核准的人員和職責在私有表 `discovery_factory_authorities` 設定 `stage`、`attest`、`approve`、`revoke`、`evidence` 五種 capability。管理員同時依私有 QA pool 逐一核對群組、有效成員 UUID、建立者與 roster revision，才在 `factory_qa_scopes` 登記該快照。兩表開啟 RLS，沒有 Data API 直接寫入權及預設授權。真實審查人由 Auth 的 UUID 決定，操作 SQL 只給既有 service role 包裝進入。候選提交、獨立驗證及真人審批是三個相異 UUID。人工個人帳號須走原 Auth 登入；Graph／Typed 的批准者也須有正常 `public.profiles`。證據帳號可查單一候選，沒有掃描名單入口。

1. `runtime` request 通用欄位為 `action`、`operation`、`candidateId`、`payload`。Discovery 用 `action: factory_discovery`；Graph／Typed 用 `action: factory_function`，另附 `kind: graph` 或 `kind: typed`。`stage` 的 payload 是 `source`（原始 UTF-8 JSON 文字）；Discovery／Typed 用新 UUID，Graph 用真實 `graph_batch_submit` 已產生的 request ID。Graph 的合法 requester 與資料留在舊 queue；驗證後以 `graph_batch_claim`／`graph_batch_review` 將原工作推到 `needs_review`。一般使用者入口仍依群組建立者與去識別明示同意；普通聊天沒有觸發工廠。
2. `attest` 的 payload 包含 `manifest`（原始 JSON 文字）。Graph／Typed 另傳原 `source`；Typed 再傳 `oracle`（原始獨立預期案例 JSON 陣列文字）。Manifest 欄位為 `contract`、`sourceHash`、`contentHash`、`schemaArtifactHash`、`behaviorArtifactHash`、`runtimeArtifactHash`、`outcome`。Discovery contract 為 `ifwee-discovery-evidence-v1`。Graph／Typed 用 `ifwee-function-evidence-v1` 加上 `kind`，Typed 另含 `oracleHash`、`privacyArtifactHash`、`publicationOptionsHash`。只有真實獨立驗證的 `outcome: verified` 可登記。核對獨立 schema、負例、行為與 runtime source artifact 的雜湊以及報告範圍；SQL 接受授權驗證者的證詞，雜湊本身無法證明報告真實或 oracle 涵蓋所有世界。保留原件於受控證據庫。例行錯誤、未知或未完備保持待審。
3. 真人在 `evidence`（空 payload）取得候選、原始檔雜湊、內容、獨立證據雜湊、審查人與歷史。`approve` 以 `sourceHash`、`contentHash`、`evidenceHash` 和 `scope` 授權。`scope` 物件以確切群組 UUID 為鍵，每個值是 `{ ownerId, rosterRevision, memberIds }`，其中 `rosterRevision` 是 DB bigint 十進位字串，`memberIds` 是排序後的非重複有效成員 UUID 陣列。核對系統版本、內容、已見與未見行為、A/B QA 範圍與 C 對照，再由真人送出。Typed 另傳 `labels`、`reviewedOutputs`、`privacyArtifactHash`，三欄必須吻合驗證者 attestation 的 `publicationOptionsHash`。Graph 沿用 `publish_reviewed_graph`／`graph_batch_publish`，原 requester 需為 scope 內各群組有效建立者且包含原工作群。現有 Graph／Typed 已發布的內容雜湊不可藉此重新註冊以更換原資產的 scope。
4. Discovery 版本與批准重用 `cooperation_discovery_versions`／`cooperation_discovery_approvals`，scope 保存在新 grants，既有 goalKind 全域通道另行維持。新輪次只在當前 owner、roster revision 和實際名單全部吻合時選中 scope，然後鎖定 version ID；無適合 scoped 版本時沿用原通道與預設策略。Graph 用 `graph_grants`，owner 或 roster 變動會撤銷該群授權。Typed 用 `typed_versions`／`typed_grants`，catalog／prepare／create 重驗已審群組快照，既有讀取仍由 roster revision、active membership 和版本撤銷控制。同版本的 replay 沿用原 receipt，preview 許可不進原命令 fingerprint。
5. `revoke` payload 為 `{ contentHash }`。保留版本與歷史資料，重試可取相同狀態。Discovery 對取回的撤銷 policy 使用 `false`，既有已選方案與確認保持在原輪次歷史；未提交的詢問與選方案經 DB 版本和時間 fence。下一個輪次如有仍合法且未撤銷的舊版本可採用該版本。Graph／Typed 以既有 `status='revoked'` 路徑關閉執行。讀時決定與撤銷以批准列鎖序列化，先獲准已完成的操作維持收據。

### 規格與數學界線

- 原始檔 `sourceHash` 和獨立報告 manifest `evidenceHash` 為實際 UTF-8 bytes 的 SHA-256，換行及空白也計入。Graph／Typed 的 `contentHash` 使用現有 TS canonical JSON：物件鍵遞迴排序、陣列保持規格順序，Typed 的 ports 先依 ID 正規化。Discovery 使用現有 PostgreSQL UTF-8 `spec::jsonb::text` 的 SHA-256，管理證據回傳 `canonicalSpec` 供外部以相同位元組核對。Scope 與 Typed publication options 以 DB `jsonb::text` 的 UTF-8 後雜湊，依 PostgreSQL 文字表示核對，跨系統不可改用 JS 的物件排序字串替代。
- Discovery 只接受 `resource`／`composition`、獲支援的語意版本和有限 policy。問題數、成本、選項數與剩餘分鐘等由既有 SQL contract 界定，composition 可用已知的宣告式 bundle。Graph 只允許現有 0.2 DSL／A2UI、事件與有界值域。Typed 只接受 0.1 typed DAG、已知輸入輸出／單位和有界運算，只有經逐輸出隱私核准且收齊本人共享輸入的結果可在群組顯示。任意程式、網路操作與 CSS 均無候選執行接口。
- 決策仍由原 deterministic core 處理。問題只在可合法改變可行性且有本人授權時排程；共用 preview 採 revision、consent、policy 和有效期限的 key。新寫入依 `group → approval/registry → operation` 順序重查，時間過界、來回切換的名單、私稿已更新、撤銷或舊 preview 一律重新取得授權／快照。已選方案的歷史版不因新版批准而重算。針對已保留商用／Personal 容量分層，現有 Graph／Typed 的宿主界線（含 `runtime_members`）仍需從 restored DB 查實，Discovery 測試無法證明 Graph／Typed 容量。
- 有限目標只以各自可表示的條件求解。TC050 的席位是資源 `items`、代辦與時間窗是 `tasks` 的 label／start／end／duration。支援協調工作時段；組合資金上限是顯式 `budget: { currency, maxMinorUnits }`；缺少金額流、共同成本上限及個人費用／同意見證的組合 port。既有活動分攤的個人上限不能搬進組合模型。`cooperation_check_goal`／CLI 檢查可表達性，`expressible` 未證明可行。保留七個 LEGO 和既有 solver；有界驗證不等於任意語意／公平、30 人普遍數學證明或 AC/Q 驗收。

## 獨立釋出前置與回退

1. 固定全 diff 來源、兩份 SQL、原 100 斷言、Alpha 專案／URL／Edge JWT receipt 和已批准 runtime artifact hash。先用唯讀 DB catalog 確認 `server_encoding` 為 UTF8，`pg_proc` owner、`prosecdef`、`pg_get_functiondef`、`pg_trigger` 與 `pg_class.relrowsecurity`。逐項核對 `cooperation_discovery_versions` 的 CHECK／生成欄位、`cooperation_discovery_approvals`、`cooperation_proposals.discovery_version`、`ifwee_private.pin_cooperation_discovery()`、private 和 public `ifwee_cooperation_round(uuid,text,jsonb)`、`ifwee_private.round_preview`、`typed_roster_revision`、`typed_versions`／`typed_grants`／`typed_runtime`、`graph_batch_jobs`／`graph_versions`／`graph_grants`、`graph_batch_claim`／`review`／`publish`、`publish_reviewed_graph`，以及 Auth/Realtime RLS。以 `has_function_privilege` 和 `has_table_privilege` 查 `anon`、`authenticated`、`service_role`；新私表皆無三角色直接讀寫，新 public 管理 RPC 僅 service_role 可進入且管理命令再查指定 actor。Graph 目前的 DDL 來源在 `supabase/sql/graph-factory-persistence.sql`／`graph-batch-queue.sql`，不是本工作樹的遷移歷史；缺近期版本或 signature 不同時先由獨立釋出擁有人對照已審 schema 補齊，勿猜測套用順序。
2. 用既有獲授權 Alpha 備份政策保存一致性備份／還原點，含 Auth、既有群組、訊息、條件與版本資料、roles/grants/RLS、Realtime 和遷移版本。另匯出以上函數定義及 owner/ACL，尤其舊 `pin_cooperation_discovery`、舊 public `ifwee_cooperation_round` 和 `ifwee_typed_runtime`、private `typed_runtime` 的 grant；保存此前端和 JWT 啟用的 Edge artifact／封存回執。先在隔離還原庫驗證備份可用及資料比對，禁止拿覆蓋正式庫做回退演練。測試身分與憑證必須走原隔離安全管道，備份和原始輸出不入 Git。
3. 用 `supabase migration new alpha14_final100_scoped_discovery` 生成首份編號後複製第一份草稿。用 `supabase migration new alpha14_final100_function_publication` 產生第二份後複製第二份草稿。在隔離還原庫依序審查 SQL 與執行，檢查 function owner、trigger context、scope 內外及 `group → candidate → approval/version → grant` 鎖順序，包含撤銷對啟動、成員升降級對批准、操作 receipt 對重試的並行順序。正式套用需新授權、先凍結 Alpha 的受影響寫入或同窗口更新 DB 和 Edge。舊 Edge 送出的新 select/inquiry 缺 fence，混跑會被新 wrapper 拒絕。獨立部署需固定原隔離 Alpha 目標、JWT 驗證和前端 release receipt，再開放寫入；使用群組內外真實身分做負例。兩份草稿內沒有候選或真人授權資料。
4. 在還原庫先執行預檢與 oracle。pinned 封包 `batches/alpha14-factory-review/` 的兩份 raw 候選、revised schema/math 報告屬既有 provisional evidence，必須重現。用該版 `python scripts/alpha14-factory-review.py schemas/alpha-discovery-policy.schema.json batches/alpha14-factory-review/v1.raw.json batches/alpha14-factory-review/v2-revised.raw.json`、`node --experimental-strip-types scripts/alpha14-factory-oracle.mjs`（須過該腳本 source blob pin）、此次 `validate-batch-schema.py` 和 `validate-batch.mjs` 各類入口並獨立查核實際產品行為。數學封包域限小組、立即二元回覆、固定問題成本，延遲、未回答、復雜組合、隱私與可詢政策另取見證。沒有真實合法證據時保持待審。依上文提交真正的獨立候選與 Scope QA 清單給 Founder 集中覆核，並分開記錄有權驗證者與真人決定。
5. 無損回退優先依 `revoke` 封存受影響版次及管理 capability，記錄歷史與選定原因。某一新版撤銷會回落仍符合 scope 的已批准舊版，若需停止全部 Alpha QA 規則，逐版本撤銷後驗證全域通道未改、既有實例和回執仍在。若需回退程式，在維護窗口先停止管理寫入並撤銷此次已發佈版本，再用備份的函數定義、owner/grants 還原原 pin/round/typed 包裝，恢復原 private typed RPC grant，停用此次新增的 graph 群組 trigger，回切先前同專案的 Edge／Pages artifact，驗證 JWT、回執與既有人員資料。保留新增表、撤銷記錄、原版本與實例。完整備份只還原到隔離庫以供比對／補復；禁止為撤回版本以舊備份覆蓋後續聊天或承諾。
6. 先收回原始兩個缺案 ID，確認 release receipt，再以同一凍結版、同一原判準跑剩餘案例批次（含 TC016），最後執行原完整 100。既有 runner 的獨立入口為 `node node_modules/@playwright/test/cli.js test --config=playwright.alpha13-live.config.ts`，使用 pinned 驗收工作樹及正常 `IFWEE_ALPHA13_LIVE`／`IFWEE_ALPHA13_RELEASE_SHA`／帳號檔設定，另保留真人可及性與效率佐證。部分舊案例只在本地 fixture mode 啟用，線上見證使用上表實際公開產品入口加獨立外部證據；禁止把 `/_fixture/control` 或時鐘替身裝入 Alpha，部署與驗收腳本分開使用。保存 runner 原始結果及獨立證據，由獨立驗證者依原判準判定。正式閘仍為 95/100 以上且全部 P0／安全閘達成，Factory 真人批准、讀屏與真人基線由 Founder 或指定者單獨確認。

### 可用 read-only 預檢

在獨立 DBA 工作階段以 `SHOW server_encoding`、`pg_get_functiondef(to_regprocedure(...))` 和 `\dp`／`\df+` 對照以上依賴。核對特定 scope 的候選成員，可用下列查詢；結果含受限識別碼，僅在安全 QA 媒介保留。把 `$1` 綁定獨立核准的 `uuid[]`，逐 UUID 對照受控名冊。建表草稿不執行授權寫入。

```sql
select g.id, g.owner_id, g.typed_roster_revision::text,
       array(select m.user_id from public.group_members m
             where m.group_id=g.id and m.status='active' order by m.user_id) as member_ids
from public.groups g
where g.conversation_kind='group' and g.id=any($1::uuid[])
order by g.id;
```

獨立 DBA 可在受控備份目錄用以下順序建立與驗證額外的邏輯備份。`ifwee_alpha14_ro` 及 `ifwee_alpha14_restore` 為預先核對專案與權限的 PostgreSQL service 名稱。還原目標須為空白、隔離並預備與原專案相容的 managed schemas、roles 與 extensions。`--single-transaction` 使還原失敗不留部分載入。Auth／儲存資產及 managed 物件若只能由平台備份讀取，須另準備平台備份並在還原庫對帳，再進到變更窗口。

```powershell
pg_dump --dbname='service=ifwee_alpha14_ro' --format=custom --file=alpha14-before-final100.dump
pg_dumpall --database='service=ifwee_alpha14_ro' --roles-only --no-role-passwords --file=alpha14-roles.sql
pg_restore --list alpha14-before-final100.dump
Get-FileHash -Algorithm SHA256 -Path alpha14-before-final100.dump,alpha14-roles.sql
pg_restore --dbname='service=ifwee_alpha14_restore' --exit-on-error --single-transaction alpha14-before-final100.dump
```

DBA 在還原前核對角色檔與目標既有 managed roles，僅補缺少且相容的角色／ACL。還原後核對 Auth、群組、成員、訊息、輪次、Registry、操作回執及 grants 的一致性和 RLS，再審查獨立 DDL。若 SQL 草稿尚未套用，正式庫沒有本輪的遷移可回退。

## 檔案與工程決策

| 位置 | 用途 |
| --- | --- |
| `supabase/sql/alpha14-final100-scoped-discovery.draft.sql` | 私有管理資格與 QA scope、Discovery 待審來源、驗證／批准／撤銷與唯讀證據、pin 及寫入 fence。 |
| `supabase/sql/alpha14-final100-function-publication.draft.sql` | 接既有 Graph queue、發布與 grants；連上 Typed 驗證和 runtime，管理隔離 scope、撤銷與證據。 |
| `packages/social-function-runtime/server.ts`、`factory-admin.ts` | 由真實 Auth 取得 actor，綁定工廠管理入口，調用現有驗證器與受限 DB RPC。 |
| `packages/batch-factory/card-factory.ts`、`typed-factory.ts`、`packages/social-function-runtime/typed-host.ts` | 整理待審正規化、同一 digest 與已批准的逐輸出、標籤、單位範圍。 |
| `packages/social-function-runtime/cooperation-round-host.ts`、`apps/web/src/CooperationRound.tsx` | 詢問時窗、私稿／共享版本一致性、preview fence、鍵盤焦點與狀態播報。 |
| `packages/social-function-runtime/cooperation-host.ts`、`cooperation-composition.ts`、`apps/web/src/CooperationProposals.tsx` | 同一組合合約回傳明確的費用不支援結果，產品提議阻止夾帶未執行的預算限制。 |
| `scripts/validate-batch.mjs`、`scripts/validate-batch-schema.py` | 獨立 schema 的 Discovery 入口及受限組合可表達性檢查。 |
| `supabase/functions/ifwee-runtime/index.ts` | Edge Auth／RPC 出站 allowlist、禁止 redirect 與去識別嘗試次數。 |
| `docs/evidence/alpha-v1.4/FINAL100_IMPLEMENTATION_HANDOFF.md` | 本輪靜態交付、依賴與驗收見證對照。 |

工程採用既有 Discovery version 表加私有 grant，採最高可用版次；Graph 沿既有 requester 擁有群組授權條件；Typed 內容以既有 hash 唯一，scope、輸出與標籤在這一筆審查凍結；TC050 採明示 unsupported。SQL、部署拓撲、真實權限、資產證據、前端與並行行為均待獨立驗證。真實候選、安全 QA 群組、人類審查及缺案原始報告仍是外部依賴。
