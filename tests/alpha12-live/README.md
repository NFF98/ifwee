# IFWEE Alpha 1.2 產品驗收

從 `.alpha12-work` 執行。請備妥 Node.js 22、Python 3、`npm ci` 安裝的套件和 Playwright Chromium。可用 `npx.cmd playwright install chromium` 安裝 Chromium。若瀏覽器已放在自訂快取，請先設定 `PLAYWRIGHT_BROWSERS_PATH`。啟動後會顯示 Chromium 視窗。共用流程閘門先驗證真實 Auth、建群、邀請、錄影環境、雙端即時互傳及關閉瀏覽器。閘門失敗時停止批次，報告列出被阻擋的案例。程序完成後會開啟本輪 HTML，退出碼反映執行結果和完整驗收門檻。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\alpha12-acceptance.ps1
```

帳號檔沿用被 Git 忽略的 `.env.alpha12-founder`。已支援原有的「成員 1／2、電子郵件、密碼」格式，也支援 `ALPHA12_A_EMAIL`、`ALPHA12_A_PASSWORD` 和 B 至 T 同樣格式的鍵。曾揭露的憑證須先由有權限的人輪替，更新本機檔後加入 `ALPHA12_CREDENTIALS_ROTATED=true`。帳號 C 至 T 只可使用已獲准且有 Alpha 免費配額的隔離帳號。額外帳號缺席會記為 `BLOCKED`。群組名稱含本案 TC 編號和隨機識別，邀請兌換後會撤銷。測試群組保留供證據核對。

每人以不同 Chromium BrowserContext 真實登入。登入及邀請在未錄製的 Context 完成，登入狀態只在記憶體移交。每案留存已遮蔽畫面的 PNG、登入後 WebM 和 JSON 追蹤。JSON 追蹤只保留帳號代號、相對時間、允許列出的操作、HTTP 狀態、實測計數及本案群組名稱。第三方網路受限於該輪 Alpha 的 Pages 及 Supabase 端點。執行前和執行後都核對部署憑據與固定案例雜湊。

## 首輪逾時與修復

首輪保留在原本的 `test-results/alpha12-result`、`alpha12-html` 及 `alpha12-live`。原始報表列出 80 個逾時。Playwright HTML 的詳細步驟確認 80 個都停在 `Live.enter()` 的群組按鈕點擊。TC001 與 TC002 的追蹤均顯示登入、建群及邀請已完成。舊定位器只用群組名做完整文字比對，但畫面的名稱節點也含「建立者／成員」字樣。修正後依群組清單列的可及性名稱定位，並保留點擊後的精確群組標題核對。

共用步驟現在包含具名的開始、完成、中斷及耗時，並保留建群與邀請的真實 HTTP 狀態。通用操作最多 8 秒，共用步驟及導覽最多 12 秒。首次 120 秒單案總上限維持原設定。Realtime 保留瀏覽器原生連線並只記錄允許的事件種類，驗證可收到伺服器廣播。

修復後的 TC001 單案為 PASS，A、B 的發送請求均回傳 HTTP 200，兩端均收到對方的 Realtime 廣播。五案冒煙的閘門通過，TC001、TC011、TC022 為 PASS。TC003 的資源名稱仍為空白、數量停在預設 2，未產生核准輸入需要的 6 份預覽。TC051 的合作 API 回傳 `bounded-infeasible`，未產生兩份交接見證。這兩案各自記為 FAIL。完整驗收尚待 Founder 執行。

## 報告

- 每輪啟動器會建立 `test-results/alpha12-runs/<執行識別>/`。該輪的 `alpha12-result/index.html` 可依狀態篩選、查閱核准判準及閘門結果。
- 同輪的 `alpha12-result/acceptance.xlsx` 含摘要、原核准 100 案例結果與執行契約。`results.json` 為等效逐案機器可讀結果。
- 同輪的 `alpha12-html/index.html` 為 Playwright 詳細報告。逐案媒體與追蹤檔可從總表的證據欄或 Playwright 詳細報告開啟。
- 正式門檻為固定分母 100、至少 95 PASS，且所有 P0 PASS。部分自動斷言通過後，仍維持 `BLOCKED` 或 `NOT RUN`，直到原核准判準所需證據齊備。產品斷言不符記為 `FAIL`。

## 執行覆蓋

100 案例均有固定 ID。84 案具備完整瀏覽器斷言，5 案含瀏覽器斷言及待補證據，11 案有工程或人工執行指引。以下狀態描述的是程式路徑，實際執行結果由 Founder 本機報告產生。

| 案例 | 待補證據 |
| --- | --- |
| TC026 | 瀏覽器先核對未授權與窗前。需伺服器真實時鐘的窗內、窗後證據。 |
| TC039、TC051 | 瀏覽器驗證鍵盤或交接見證。需真人讀屏及實際交接紀錄。 |
| TC041、TC043–TC046、TC048–TC050 | 需隔離 Registry 候選與版本資料、測試角色、授權及唯讀版本證據。 |
| TC047 | 瀏覽器只允許 Alpha 必要端點。需服務端出站依賴證據。 |
| TC086、TC090 | 需獨立的群組及身份綁定稽核證據。 |
| TC096 | 量測 Alpha 中的點擊及耗時。需獨立全問卷基線才能比較。 |
| TC097 | 需兩位真人在實際情境履行並評估價值。 |

TC029、TC030、TC057、TC058、TC078–TC080 另需第三個帳號。TC099／TC100 分別需要 12／20 個隔離帳號。本機只有 A、B，且尚未標記憑證已輪替。

## 挑戰案例來源對照

以 51 個原瀏覽器測試、語意與詢問測試、數學容量和既有候選資料比對 30 個凍結挑戰案例。下表的重疊指覆蓋面相同，仍保留原本各案例的輸入與判準。

| 凍結案例 | 既有覆蓋與本輪差異 |
| --- | --- |
| TC008–TC010、TC018–TC020 | [語意測試](../unit/alpha-promise-semantics.test.mjs)及[聊天候選](../../fixtures/card-generation/chat-cases.json)已有否定、改寫、多意圖與量綱的相關機制。本輪以真實聊天和協作預覽核對。 |
| TC028–TC030 | [詢問 Oracle](../unit/alpha-inquiry-oracle.test.mjs)涵蓋拒答、替代和停止。這三案以使用者所見的入口和實際提交驗證。 |
| TC038–TC040 | [窄視窗與字體](../e2e/graph-quality.spec.ts)、[功能頁面](../e2e/typed-result.spec.ts)覆蓋部分介面風險。本輪針對合作輪次、鍵盤、長條件和並行操作。 |
| TC048–TC050 | [批次候選與規格](../../fixtures/factory-holdout/README.md)覆蓋既有生成與錯誤類別。本輪另需要隔離 Registry 審批、撤銷及跨能力泛化證據。 |
| TC058–TC060、TC068–TC070、TC078–TC080、TC098 | [數學與語意回歸](../../docs/evidence/alpha-v1.2/mathematics.md)及 [B.1 凍結案例](../../fixtures/robust-refinement/holdout.json)涵蓋部分守恆、替代、相依與多語概念。本輪要求部署版接收指定約束，並核對完整見證或可行性邊界。 |
| TC088–TC090 | [合作提議整合測試](../integration/alpha-cooperation-proposals.sql)已有版本及操作保護的相關覆蓋。本輪加入雙瀏覽器時序、斷線和安全稽核證據。 |
| TC099、TC100 | [容量量測](../../scripts/benchmark-alpha-capacity.mjs)已有 12／20 人的引擎樣本。本輪觀察真實成員加入、瀏覽器同步，以及未分享者不被計入。 |

這 30 案與既有資料有已知概念重疊，且測試作者可見輸入及核准判準。報告稱為凍結挑戰案例。

## 執行前檢查

下列命令只列出 100 個案例，無需帳號、瀏覽器或後端寫入。

```powershell
node node_modules/@playwright/test/cli.js test --config=playwright.alpha12.config.ts --project=alpha12-acceptance --no-deps --list --reporter=list
```
