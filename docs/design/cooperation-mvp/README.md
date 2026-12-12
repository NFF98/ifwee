# IFWEE — Chat-first × On-demand Cooperation MVP V1.5｜Founder APPROVED（待實作）

> 2026-12-12 最新設計：[主動喬 SSOT（含新版四張整合圖）](../../ssot/ON_DEMAND_COOPERATION.md)，Messenger × On-demand Cooperation。下方四張舊圖保留作歷史相容參照；新版以主動選取、明示授權、相關人確認及履行成功後打賞為準。M00–M08 及五引擎保留。


**Alpha 1.2（2026-12-10）**｜[Active Cooperation Discovery SSOT](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md) 為新增權威設計；5 Engines + 7 LEGO + 1 Unified Core 不變。Conditional Promise 主輸入 → Gap Intelligence → Active Discovery 動態補輸入 → Common Goal Achievement 最終輸出。零即時 AI；所有新能力仍待實作及 A16–A20 驗收。
## Alpha 1.2 設計索引（最新）
[完整核心規格](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md)｜[四圖](#四張整合圖)｜[A01–A20](05-mvp-acceptance.md)｜[新工程任務](07-codex-alpha-implementation.md)。M03：本人 Conditional Promise 的 verified semantic compiler／Hybrid Adaptive Input；M05：Approved Registry DiscoveryRules 與已知/假設候選；M06：統一求解＋反事實＋最少主動詢問；M07：批次 AI 生成及批准重用；M08：actor-scoped 私密問題、獨立授權及停止。正常聊天始終獨立。M00–M08 既有模組保留。


**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。 [統一數學核心 SSOT](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)｜[Alpha 實作任務](07-codex-alpha-implementation.md)。
2026-12-09｜Founder 已批准產品方向與統一架構，啟動 Alpha 整體實作。正常聊天為預設；保留已批准 UI 配色、字體、版面及元件風格。此分支 SSOT 為 Alpha 實作基準，舊分支、PR33/35/36 歷史證據、main、V6/B.1 與正式部署保留。

**產品定位：Messenger × On-demand。**

**Conditional Promise × Gap Intelligence × Common Goal Achievement。** 平時正常聊天，有需要時才啟動合作智慧，協助人類達成原本難以達成的共同目標。五大引擎、七大 LEGO、數學核心及 UI/UX 是達成 WOW 的共同手段，不是產品本身。

| 核心引擎 | 對使用者的價值 |
|---|---|
| E01 找對功能 | 理解目標，選擇及組合已批准的合作能力，不要求使用者自己選算法 |
| E02 客製內容 | 同一規格依本次本人條件生成不同方案；合法偏好可重用 |
| E03 最少確認 | 只問真正影響結果的未知條件，保留必要本人同意 |
| E04 精美介面 | 用既有批准的視覺元件，依本人任務及結果動態組成可操作介面 |
| E05 工廠基礎設施 | 版本化規格、生成、獨立驗證、真人批准、權威執行及重用 |

初始七大 LEGO：SHARE、SWAP、SPLIT、MERGE、SUBSTITUTE、RESCHEDULE、DELEGATE。數學核心為跨引擎共用的搜尋、差距修復、最少必要詢問與見證驗證，非第六獨立引擎。Conditional Promise 指本人明示「若條件成立，我願意」，不是實際承諾；Gap Intelligence 比較已確認的原方案與可行替代，若沒有可靠基準就不宣稱改善；Common Goal Achievement 區分找到方案、本人同版承諾及履行結果。

WOW 驗收：在真實生活情境中，使用者不必理解七個英文名詞、數學或 JSON；從聊天內少量操作取得原本難以發現且可核對的合作方案，並有實際完成證據。不能以漂亮卡片、AI輸出或CI通過代替。

## 四張整合圖
1. [Sequence Diagram](01-sequence.md)
2. [Business Flow Diagram](02-business-flow.md)
3. [Data Flow Diagram](03-data-flow.md)
4. [Screen Transition / mobile wireflow](04-screen-transition.md)
[範圍、契約、逐項驗收](05-mvp-acceptance.md)｜[Codex 唯一 Alpha 實作任務](07-codex-alpha-implementation.md)

**最新整體規劃：[V1.5 MVP Development Blueprint](06-mvp-development-blueprint.md)** — 與四圖及[驗收契約](05-mvp-acceptance.md)同版；五引擎中期目標、七大合作 LEGO、容量、WOW 驗收與一次工程整合。Founder 已鎖定產品及架構，進入單次 Alpha 工程實作；容量及真人產品驗收仍待實測。

## 共用模組 M00–M08（取代舊設計的產品職責）
| 模組 | 新職責 | 工程處理 |
|---|---|---|
| M00 | 聊天首頁、對話列表、選配待操作及合作歷史 | 改導航與投影，重用已批准 UI |
| M01 | Email 註冊、驗證、登入、最少個人資料、復原、邀請續接 | 優先重用現有 Auth；實際服務設定需驗證 |
| M02 | 私密群組（不以12人作產品限制，容量依實測）、成員與文字聊天 | 重用群組／訊息；聊天不阻塞合作 |
| M03 | 共同目標、必要條件、可提供資源、私人輸入與授權預覽 | 有限結構化表單、已審核目標模型；不把自由文字當事實 |
| M04 | 邀請、本人回覆／分享同意、選擇性成果分享 | 重用權限；邀請與承諾分離 |
| M05 | 七能力候選生成、差距補充、未知需求與批次改善 | 新薄層；重用 registry、既有批次審核 |
| M06 | 數學求解、最少必要問題、方案比較、本人同版確認、履行與完成 | 整合舊條件策略與 PR35，共用求解契約、權威 Runtime/DB |
| M07 | 可版本化能力庫、已審核規則、選擇性追蹤 APP | 非七套 APP；重用五大引擎及 Factory |
| M08 | 登入權限、RLS、資料投影、CAS、撤銷、離群、重連、錯誤及帳號安全 | 重用並驗證正式宿主；不得信任客戶端 actor |

## 一次完整 MVP
註冊或登入 → 一對一／群組聊天（無目標也完整可用） → 有需求且本人提議 → 建立合作同意政策成立 → 發起共同目標 → 本人填寫最少條件與分享範圍 → 七能力候選生成 → 數學求解／必要問題 → 可行方案或可理解的差距 → 同版本本人確認 → 履行回報 → 完成或重新規劃。需要持續追蹤才進既有 APP Factory。合作完成、取消或到期後，聊天室仍存在，合作卡轉歷史；未履行的承諾保留如實狀態。
- 首頁是聊天／對話列表，沿用已批准視覺風格；建議導航「聊天」「群組」「我的」，待本人操作及進行中合作只作選配提示，不設強制合作首頁。聊天室中可以一直聊天而沒有任何目標。
- 有需要時，任何具發起權限成員可從聊天手動提議；本機規則可提示但不可自動發起。先在聊天內發布提議卡，鎖定建立政策、適用成員、目標摘要、期限及版本；依群組預設政策或事先明示 owner／owner+N／比例／全員等條件取得有效本人同意，政策成立才建立合作輪次。拒絕、忽略、未達門檻、取消或逾期均不啟動。MVP 預設提議者加至少一位其他相關人明示同意（候選預設，Founder 待審），不得默認沉默同意。建立同意、資料分享同意、本人方案承諾彼此分離。共同目標及硬限制鎖定於本輪版本。
- 追蹤 APP 可選：owner、owner+指定人數、最低人數、比例、全員及明示 AND/OR 政策；發起時鎖定，依有效成員及明示 Yes 計算；不得替代受影響人本人同版確認。MVP 先實作 owner-only / owner+N / 明示比例 / all，已存在安全政策組合才重用 AND/OR；不另建投票產品。
- 私密邀請制、Web/PWA；現有PR35數學契約上限12人，非產品目標；100人代表性合作為候選驗收目標，實際容量依壓測與安全限制公布。不得強制拆群或刪除候選。即時零 LLM，不增加付費 API、不訓練模型，不代付／訂位、不做實物原子交易、不宣稱 E2EE。
- 私人原始資料預設本人可見。MVP 群組求解只使用已授權分享的結構化摘要（先展示分享範圍）；未分享內容不影響群組結果，不宣稱可運算全體秘密條件。拒答/沉默保留未知。
- 未知語意用本人修正或明示不支援；選擇性去識別批次需求由 Founder 審核，不是每次聊天或合作的必經步驟，但工廠的生成、驗證、批准、跨群重用是MVP核心工程驗收。已批准規則可重用，不需再次AI。未有資料不得捏造。
- 設計重設不等於刪除既有程式。PR35 96/100 為結構化研究宿主驗收；正式登入、多人成員同步、真機及真人產品驗收另計。
