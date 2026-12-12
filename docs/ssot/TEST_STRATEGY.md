# IFWEE Alpha 1.3 測試策略
以 [ACCEPTANCE](ACCEPTANCE.md)、[05 A01–20/C01–08](../design/cooperation-mvp/05-mvp-acceptance.md)、[ODC-01–12](ON_DEMAND_COOPERATION.md) 為準。新增 Q01–08。原10案全失敗為 Founder 回報，先取得實際 trace；修通用機制後重跑原10案，再原100案，不更改舊結果或刪失敗。凍結獨立未見測試、gold/Oracle、分母與預算，不允許 Codex 在開發時讀取盲測答案。
## 測試層
- npm ci、Python requirements、npm run check、lint/typecheck/build/unit/schema/fixtures、SQL RLS/HTTP、CI。獨立小域完整枚舉、數學見證、候選覆蓋、反例、屬性/變形測試；不是 Founder 驗收入口。
- 完整產品 Playwright：登入/邀請/正常聊天→主動喬/授權→草案/共同確認→多角色供需變動與多步策略→個別UI→同版承諾/履行→成功/打賞/歷史；真實兩帳號、第三外人、兩群，跨群/撤回/重放/並行/過期/超限；網路攔截+服務端稽核驗普通聊天0 AI，停機仍可手動及用已批准功能。
- 隱藏資源/偏好由獨立環境保管，只透過合法回答提供。與全問卷、順序、貪婪、舊策略、完整資訊 oracle 對照；人工/純Gemini 比較相同資訊、參與者/權限、時間/成本預算，真人隨機或配對，非模擬當真人。
- Playwright 100案 Excel matrix、HTML、results.json、截圖/錄影/去敏感 trace、每案根因與修復；記 commit/環境/命令/退出碼及 PASS/FAIL/BLOCKED/NOT RUN。測 P50/P95、容量、真 AI 成本/coverage，缺 key/預算為 BLOCKED；mock 不算真 AI。真人手機、批准、實際達成與收入另驗。
