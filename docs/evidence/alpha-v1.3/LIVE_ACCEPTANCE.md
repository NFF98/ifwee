# Alpha 1.3 線上完整產品驗收
狀態：測試程式／判準已編寫，正式執行 NOT RUN，Founder 待覆核。此測試分支不重建產品、不修改部署。

## 固定分母
保留原 TC001–TC100 CSV、執行定義與歷史結果；預檢比對原始清冊 SHA256。D-033 僅覆蓋不相容的 TC002、TC004、TC010 觸發步驟／判準（manifest.ts），普通聊天無自動建議，使用者選訊息、明示同意才取得私人草稿；TC010 人工選定方向，不算自動語意準確率。修訂列待 Founder 覆核，舊結果不移植。新增案例獨立分母5，不加入原100分。

| ID | 帳號 | 操作 | 可觀察 PASS 判準 |
|---|---:|---|---|
| A13-001 | 3 | 資源及任務分屬不同人、多輪回答、各自確認 | 私存不探詢；跨人互補兩步見證；三人同版確認才承諾 |
| A13-002 | 3 | 兩名供應者、選另一分配、撤回 | 不可支配替代方案可選；撤回者不再出現在新見證 |
| A13-003 | 2 | 聊天、選本人訊息、預覽、同意、撤回 | 瀏覽器同意前無分析請求；另一人無草稿；撤回 RPC 成功並清除草稿；另驗伺服器失效與出站稽核 |
| A13-004 | 2 | 承諾、部分履行、另一人提出異議 | disputed；沒有成功／打賞入口 |
| A13-005 | 2 | 承諾、雙方履行、完成紀錄、留下意願 | 部分履行無打賞；完成後可記錄 intent；UI 明示未扣款；真實無付款另需伺服器稽核 |

## 真實線上驗收
預設測試已通過 CI 的產品提交 5ac0cdd2138c3b2873aeab09a9e609fa334e3176，僅允許 https://nff98.github.io/ifwee-alpha-preview/ 及 qrvevcevnadlbytapakx。預檢與結束均核對 deployment.json 的版本、SHA、project、base。不匹配停止，不能把 Alpha 1.2 結果當 1.3。不同已核准 release SHA 必須明示參數並核對 CI；測試程式 commit 與部署產品 commit 分開。無本機 API、無合成登入、無假資料後端；網路限制只允許 Alpha 專案與 Pages，刻意的斷線/重放測試照舊。先過真實雙帳號登入、邀請及即時互傳閘門。使用專用測試帳號、每案新測試群組，絕不使用實際使用者私訊；測試可能留下隔離測試群組，未授權不刪除既有資料。12/20人案例需足額帳號；不足 BLOCKED。媒體與 JSON 僅本機保存，公開前另人工淨化，不自動上傳。

## 執行及報告
Windows PowerShell: scripts/alpha13-live-acceptance.ps1 -AccountsFile <本機既有測試帳號檔路徑>。帳號檔使用既有 ALPHA12_A_EMAIL/PASSWORD 格式與 ALPHA12_CREDENTIALS_ROTATED=true，禁止提交或輸出密碼。-ListOnly 列案，不連線產品。需要 Node22、Python3（產生 Excel）及 Chromium。腳本使用 npm ci（缺依賴時）與 Playwright，不使用 Codex 或 AI。報告 test-results/alpha13-live-runs/<run-id>/alpha13-result/index.html、acceptance.xlsx、results.json、相鄰 alpha13-html 與媒體。原100案及新5案分開統計；門檻原100案至少95 PASS、所有P0、SAFE全10通過、共用流程、5個補充案全部通過、部署前後核對。不得以 skipped/blocked 當 pass。正式產品驗收另須獨立 Q01–Q08、ODC、AC、Founder 覆核與真人實際履行，不由自動化報告冒充。TC039、050、051、096、097 與真實 Registry 權限、伺服器稽核等缺口依實際結果標示，不強行通過。
