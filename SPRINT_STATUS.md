# IFWEE 開發進度

## Sprint 0 — Harness Bootstrap
- 規格、機器契約、A/B fixtures、C 需求及參考算法：已建立。
- CI：第一輪 PR #3 的 [Actions run 47583415275](https://github.com/NFF98/ifwee/actions/runs/47583415275) 已核對日誌，10 契約測試＋8 參考算法測試全通過。測試的是初始 Sprint 0 commit 08d5094；後續 commit 須以各自 Actions 結果為準。Runner 提示舊 Actions 依賴 Node 20 已淘汰，後續需評估更新 Actions 及鎖定 SHA；本輪成功。
- Product AC-01–18：全部 NOT RUN。
- staging：BLOCKED，未發現 IFWEE 專用 Supabase，Hosting 尚未確認。
- A2UI adapter / 官方 schema 相容測試：NOT RUN；v0.9.1 基線、v1.0 目標。
- Batch AI 真實生成：NOT RUN，模型與憑證未定。
下一步：Sprint 1 Day 1，PWA/CI 產品骨架及隔離 Auth、群組、邀請、RLS；再依 ROADMAP。不得跳過 AC-01 或使用其他產品資料庫。

## Sprint 1 Day 1 — US-01
- React PWA、Auth UI、群組、邀請、RLS/RPC SQL 已寫入開發分支；CI 實際結果見對應 PR。
- SQL 為隔離測試版本，正式 Supabase migration / Auth 整合及 AC-01 完整驗收 BLOCKED：專用專案尚未建立。
- 真機、聊天、A2UI、Runtime、Batch AI 尚未完成。不得以瀏覽器未設定畫面或 JWT fixture 冒充實際登入。

- 初次 [CI run 47584248626](https://github.com/NFF98/ifwee/actions/runs/47584248626)：隔離 PostgreSQL 六組 RLS/RPC 檢查 PASS；原有 18 項契約/算法、lint、typecheck、build 通過。Playwright 安裝因 ubuntu-latest 升為 26.04 不相容而 FAIL；修復為 Ubuntu 24.04 並提交實際 npm lockfile。最終結果須看修復後 CI。

## Sprint 1 Day 2 — US-02（進行中）
- 2026-12-06 核對 main 1399d50b 與 [Day 1 CI](https://github.com/NFF98/ifwee/actions/runs/47584393871)，bootstrap / postgres-rls 均 success。
- 專用 Supabase munfefvnajownwgnupgl 已套用 20261206003515 messenger_foundation 與 20261206003920 restrict_rls_event_trigger_execute；實際 SQL 已同步 migration 歷史。四表 RLS 均啟用；ensure_rls event trigger 仍啟用，anon/authenticated 無 EXECUTE；Security Advisor 僅剩 invites 無 policy（刻意拒絕）。
- 新訊息 SQL、ACK、游標、私人通知及隔離 SQL 測試已提交候選分支；CI 結果與實際 migration 尚待核對，非真 Auth 或 WebSocket 驗收。
- Hosting、AC-01/02/03/10/11/12/13/14 真實產品驗收仍未完成。下一步：聊天 UI、Local Intent Engine、CI、實際部署及雙帳號測試。
- 聊天 UI、記憶體待送、相同 ID 重試、私人訂閱/游標補回與繁中/日文本地建議已提交候選分支；功能入口明示 Runtime 未開放。意圖 smoke 測試非獨立 100 則 AC-11 評估，真實 WebSocket、斷線、並行及雙帳號瀏覽器驗收未完成。
