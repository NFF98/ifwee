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