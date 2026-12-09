# IFWEE Product Module Design V0.4 — Founder Review

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

2026-12-09｜前版全部 NG，已撤回。V0.4 仍只保留四張全產品整合圖，明確區分本機規則、Batch AI、非 AI 驗證與真人審查。不以單一聊天轉卡片流程代替整個產品。視覺 UI 70% 不細修；Founder 判定功能可用性近 0，不以 B.1 工程通過替代。

## 產品命題
IFWEE 是可程式化 Messenger：從人與群組的聊天出發，把自然需求轉為可共同操作的功能。撤回 V0.3 的「先發起事情／找玩法」獨立首頁入口提案。M07 功能庫仍保留，供本機自動匹配及聊天室內手動搜尋。

## AI 與非 AI 分工
- M03 即時路徑：本機有限規則及索引；不是即時雲端 AI，也不宣稱通用自然語言理解。
- M05 批次路徑：經有權者同意且去識別的新需求，才交 Batch AI 生成或改善 FunctionSpec、InteractionSpec 與測試候選。模型不得批准或直接執行。
- 非 AI 獨立驗證＋授權真人批准 → M07 已批准規則；M06 確定性 Runtime 重用，不再呼叫雲端 AI。
- AI 理解一次，數學驗證一次，全球重用無數次。規則可重用不等於共享私人資料；本次參數、參與承諾及權限仍逐次驗證。

## 四張整合設計圖（審查入口）

| ID | 文件 | 審查重點 |
|---|---|---|
| D01 | [Sequence Diagram](diagrams/01-sequence-diagram.md) | 角色與跨模組時序 |
| D02 | [Business Flow Diagram](diagrams/02-business-flow-diagram.md) | 全產品業務閉環與例外 |
| D03 | [Data Flow Diagram](diagrams/03-data-flow-diagram.md) | 資料來源、去向、權限與儲存 |
| D04 | [Screen Transition Diagram](diagrams/04-screen-transition-diagram.md) | 畫面狀態與導航 |

## M00–M08 模組定義（無個別流程圖）
| ID | 模組 | Founder 要決定的事 |
|---|---|---|
| M00 | [產品架構與導航](00-product-architecture.md) | APP 首頁究竟是什麼？ |
| M01 | [Registration / Identity](modules/01-registration.md) | 如何註冊、登入、受邀加入？ |
| M02 | [Chat / People / Together](modules/02-chat.md) | 聊天看到什麼？選人、好友、群組如何不同於 LINE？ |
| M03 | [AI Intent Understanding](modules/03-intent.md) | 如何表達、理解、修改意圖？ |
| M04 | [Share](modules/04-share.md) | 分享人、事情、功能、結果有何不同？ |
| M05 | [Enhancement](modules/05-enhancement.md) | 使用者如何改善、重用，形成累積價值？ |
| M06 | [Function Creation & Execution](modules/06-function.md) | 如何把意圖做成可以真的多人操作的事情？ |
| M07 | [Function Library / Discovery](modules/07-library.md) | 如何發現及找到可用的功能？ |
| M08 | [Account / Safety / Recovery](modules/08-safety.md) | 隱私、退出、封鎖、斷線、錯誤如何處理？ |

M06、M07、M08 是為完整閉環新增的待審模組，不代表擴大已批准 MVP。M01–M05 按 Founder 指定順序。分享與改善不是強制步驟。模組文件僅定義範圍、功能及待決事項，不再各自附流程圖。四張整合圖均涵蓋 M00–M08。

## 變更與限制
正式來源仍為 [BUSINESS](../../ssot/BUSINESS.md)、[REQUIREMENTS](../../ssot/REQUIREMENTS.md)、[AI_FACTORY](../../ssot/AI_FACTORY.md)、[ADAPTIVE_FUNCTION_ENGINE](../../ssot/ADAPTIVE_FUNCTION_ENGINE.md)、[SOCIAL_FUNCTION_RUNTIME](../../ssot/SOCIAL_FUNCTION_RUNTIME.md)。現有需求不含完整好友搜尋、媒體、公開群組；任何新增範圍須 Founder 決定。不得即時雲端 AI、自動送私人聊天、未經批准發布、代替他人同意。本次僅 Part 1 產品設計，不動 Part 2 演算法、不改 V6、B.1、正式 SSOT 或 DB。

審查狀態：M00–M08 全部 DRAFT，未驗收。不得據此開始 coding。
