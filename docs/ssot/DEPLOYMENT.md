# IFWEE 部署規格 V0.3

## 環境
| 環境 | 用途 | 狀態 |
|---|---|---|
| 開發/CI | Node 22、Python 3.12，依 lockfile 與 requirements-dev.txt 驗證 | Sprint 0 |
| local DB | Supabase CLI + Docker，獨立測試資料庫 | 未配置 |
| staging | 專用 Supabase + HTTPS 靜態 PWA（Cloudflare Pages 候選） | BLOCKED：尚無 IFWEE 專案及 hosting 確認 |
| production | 商用服務，與 staging 隔離 | 不在 MVP |

GitHub 連線可建立 PR 與 Actions；Supabase 連線目前未發現 IFWEE 專用專案。禁止使用其他產品專案。建立資源之前核對免費額度、區域、帳單及 Founder 授權，不自動開付費。先實作可本地測試部分。
設定模板見 .env.example；前端只放專案 URL 與 publishable key，服務金鑰、DB URL、模型憑證只放安全伺服器環境，禁止 commit；測試不用真實私人資料。環境變數由工具/CI secrets 管理；缺憑證即標 BLOCKED，不印出金鑰。
Sprint 1 鎖定 React/Vite/TS/Supabase client 版本與 lockfile，核對 A2UI 官方協定及 renderer，建立可回滾 migration 與 staging URL。CI 綠燈、安全、真機及人工審查後才允許發佈；不自動部署到正式環境。
成本目標：初期 0–35 美元/月、批次上限 10、即時雲端 AI 0。免費資源不等於無上限；監控資料庫、Realtime、出站流量、CI 及批次成本。若無法取得 changelog.md，改用官方 changelog 網頁及實作版本文件核對。
## Runtime Edge staging
ifwee-runtime v1 已部署至 munfefvnajownwgnupgl（verify_jwt=true）。Edge 使用 Supabase 環境注入的 publishable/secret 或 legacy anon/service-role key；不在 Git 保存任何實值。部署檔案以 repository 路徑保存，entrypoint 為 supabase/functions/ifwee-runtime/index.ts，依賴 packages/social-function-runtime/server.ts、runtime.ts、schemas/function-template.schema.json、command.schema.json。所有檔案取同一 commit；不得擅改 Runtime 副本。平台 ACTIVE 不等於 HTTP 已驗收。前端 Hosting 仍未配置，兩真實帳號 UAT 待完成。

## GitHub Pages staging（候選）
2026-12-06 Founder 已啟用 GitHub Actions Source；repository API has_pages=true。採公開 repo 的免費靜態 Pages（候選 URL https://nff98.github.io/ifwee/），私人資料仍在專用 Supabase，無秘密放前端。main push 經 bootstrap、postgres-rls 全通過才 pages-build/deploy；configure-pages base_path 供 Vite，PWA manifest/icon/SW/離線頁及邀請/登入回跳支援子路徑。GitHub repository variable VITE_SUPABASE_PUBLISHABLE_KEY 必須由 Founder 設 IFWEE sb_publishable_ 公開金鑰，工具無權設定 repository variable；URL 固定專用專案，不 commit 實際 key。缺變數 fail closed，不發假登入頁。Supabase Auth URL Configuration 的 Site URL/Redirect URLs 設 https://nff98.github.io/ifwee/（保留 email 驗證、不使用萬用 wildcard）。實際 Pages URL 由 deploy action 核對；真實 UAT 未完成。


## 2026-12-07 Graph factory staging deployment（本次實際）
main 97cdf984c74043b680b15149b09283c0bd9b1d25 (#20) PR CI 47779539163 PASS: 16契約、101單元、18 Chromium E2E、SQL/HTTP synthetic Auth、100-case typed regression。專用 munfefvnajownwgnupgl 新增 migrations 20261207104849 graph_factory_persistence / 20261207104853 graph_batch_queue；六張 ifwee_private graph 表 RLS=true、anon/authenticated/service_role 直接 SELECT=false；public ifwee_graph_factory / ifwee_graph_batch 只 service_role EXECUTE；admin claim/review/publish 三角色均不得執行。Security advisor：13 INFO（刻意無直接 policy，原7+新6），原有 compromised-password protection WARN，不開付費。Edge ifwee-runtime v3 ACTIVE verify_jwt=true hash 9da75af38116df2c83271b23efb13e3a0bd2e0dccc39fd983bf0f001ac3dfce2，13個檔案逐一與同 commit 內容比對一致。舊2筆 instances 保留，新 graph versions/jobs/instances 均0；無擅自發布。Pages run 47803673267 待核對最終結果。ACTIVE/DB metadata 非真實 Auth/HTTP 測試，正式 AC 仍 NOT RUN。
