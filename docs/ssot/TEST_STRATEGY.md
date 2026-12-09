# IFWEE 測試策略 V0.3

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> A01–A15及舊回歸、PR35 Oracle與大群容量測試均由Codex執行；保留獨立測試及真實端到端證據。Founder只使用Alpha產品，真人與真機待驗不報PASS。

## Sprint 0 真正執行
npm ci；python -m pip install -r requirements-dev.txt；npm run check。Node 內建 test runner 驗證參考計算；Python jsonschema 驗證機器契約及負向案例、fixture、README 連結。GitHub Actions 執行相同命令。通過僅代表契約與參考算法可測，不等於產品運作。
| 閘門 | 測試 |
|---|---|
| S0-01 | A/B 模板、命令及結果 schema 正負例；拒絕未知事件/原語、任意 JS、非法數值 |
| S0-02 | 6400/8800/6401 日圓求解及相依條件，半分 90、並列、非法計分 |
| S0-03 | A2UI 最小 wire fixture 結構（非官方 renderer 驗收）、README 連結、C 僅為需求 |
| S0-04 | GitHub Actions 執行並取得真實結果 |

## Sprint 1 必須增加（目前 NOT RUN）
| AC | 實際測試 |
|---|---|
| 01/04/14 | 真實 RLS：兩群組、第三外人、本人/主辦者、撤銷邀請；讀寫/Realtime 拒絕 |
| 02/12 | 兩獨立瀏覽器上下文，傳訊 ACK、斷線、回補、去重、並行及 p95 |
| 03/11 | 獨立標註繁中/日文 100+ 則，計算 precision/recall；先固定測試集 |
| 05/06/16/17 | 真正 Runtime 執行 A/B、不同 proposal revision、重放、截止、同步與費用守恆 |
| 07/08/09/18 | 真實 Batch AI 輸出 C、審查發布、跨群組重用；Runtime/bundle 雜湊不變 |
| 10 | iPhone Safari、Android Chrome 真機 UAT（Founder 操作） |
| 13/15 | AI 端點封鎖及真實網路/帳單證據、預算硬停 |

產品測試使用 Vitest/Playwright 或同等工具，需實際鎖版及執行。單元、typecheck、lint、build、integration、security、E2E、AI-offline 分開報告，不可用 mock 取代真實資料庫與真機。失敗依 HARNESS 最多修復三次，保留錯誤，不能刪測試或降低標準。證據記 commit、環境、日期、命令、退出碼、結果及未測項；CI 檔存在不等於已執行。