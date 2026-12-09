# Experience Quality Gate v0.3（設計提案，尚未執行）

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。
目的：把「好看」改成可驗證的生成品質，避免 30/30 拒絕/分類測試就稱 Apple 等級。自動評分是布局選擇工具，不是用戶滿意度；不能補償任何硬性失敗。門檻是工程提案，需 Founder 批准與實測校準。
## A. Hard gates：全部必須通過
G1 Semantics：確認的需求、功能圖、事件與投影一致；每個數字/單位/狀態可追溯；不支援的能力明示。G2 Execution：每個可達互動狀態有合法操作或明確等待/終止；必要 task 有可達 UI，無與 schema/權限矛盾的操作；獨立期望值、兩人、並行、重放、截止、撤銷、非法輸入、跨群組、私密資料拒絕。G3 Accessibility：主標題/控制標籤、焦點順序、目標尺寸、對比、200%文字放大、鍵盤/讀屏，不能靠顏色；中文/日文截斷、RTL不宣稱支援直到實測。G4 Layout：320/360/390/430 CSS px、長標題/長值/最大集合、light/dark、空白/錯誤/完成；不水平溢出/重疊/不可達；必要資訊及主要動作不被裁切。G5 Stability：他人事件不重置本人草稿或搶焦點；同 revision 共享結果一致；pending/ACK/conflict/過期/撤銷行為正確。G6 Security/version：無任意 JS/CSS/網路/私有路徑，安全投影、型別/圖資源驗證、版本固定；無即時 AI 呼叫；失敗不影響聊天。
## B. Candidate ranking（建議初始 100 分，可重現）
每候選先過 A，再以五項 0..1 正規化指標排序（權重非實驗結果）：
Score = 30*T + 25*I + 20*C + 15*V + 10*S
T=task economy：從對應已知 state 到完成主要任務的多餘步驟（必要確認不扣）；以 event graph 的安全最短路徑作 baseline，實際步驟不可短於必要確認。I=information priority：must-see 結果/關鍵後果在 Inline/Expanded 的正確優先級，缺失先硬拒；對非必要內容壅塞、重複資訊扣分。C=clarity：欄位與單位/事件文案匹配、無技術 ID、每區標籤唯一、必要資訊可讀、空態可解釋；用規則檢查，語意清晰度仍需人工。V=visual consistency：token 使用、間距、對齊、分組、適當密度及寬度適配（DOM/量測）；不是為湊分數強制全卡同一布局。S=stability：共享變動前後穩定節點/焦點/草稿、移動量；必要狀態變化不懲罰。
每個指標定義成可測量分子/分母，無適用資料用 N/A 並按有效權重重正規化，不用0或100冒充；候選選擇只用當下可計算代理指標，release gate 以實際瀏覽器證據覆核。建議進入真人驗收需≥85、各適用項≥0.7；不是 Apple 官方數字。分數低優先換合法布局、精簡無關資訊，不能偷偷改功能或權限。若都不合格安全 fallback，仍必須可完成任務，否則不發布；記錄原因。
## C. 獨立測試集與驗收
1. AC-19 延續既有 30 則本地規則向量，只屬回歸；另建立 60 則 held-out 需求（由不同於生成者的審查者標註 intent、必要操作、預期結果、已支援/需澄清/不支援）；包含至少3種圖拓撲、混合目標、多語、否定/引用/歧義、複合條件、惡意輸入；開發樣本與驗收樣本分離。分報 supported coverage、正確生成率、澄清/拒絕準確率，不把拒絕算成生成成功。建議對能力已支援樣本≥90%語意+行為正確，未支援錯誤承諾=0。
2. AC-20 固定 Runtime/前端 bundle/registry version，真實 AI 新生成規格（至少1個從未見、非兩個舊 program 的組合，含混合進度+排名）不改 core、無 redeploy、另一群組授權使用。保留 raw spec hash、驗證報告、批准、真實雙帳號證據；非手寫 fixture 冒充 AI。
3. AC-21（新提案）真人 blind usability：至少5位未看教學的測試者、3種從未看過的生成卡；分別測閱讀摘要與主要操作。5秒能說出目的/目前狀態/本人下一步比例≥80%，主要任務無提示完成≥90%，錯誤承諾與不合法操作=0。記錄樣本/耗時/失敗，不把小樣本當統計市場結論；測iPhone Safari、Android Chrome，真機放大/螢幕閱讀器、雙人更新另記。優先與原0.1做盲測比較，不以團隊自評代替。截圖只是布局證據，不是真實使用者理解。
4. Performance：在固定中階手機與真實瀏覽器量測，目標本地已知規格→plan p95≤100ms、收到快照→可見更新 p95≤100ms（分離網路與渲染）；至少30次；生成批次等待、人工審核、網路延遲另計，不承諾任意需求瞬間生成。對比資源及成本；無即時 AI 推論。 
5. Release 規則：保留測試原始證據、重現版本、截圖/無障礙樹、score breakdown、failed samples。所有 hard gates 通過、AC-20/21 實測且 Founder 批准才可稱產品生成品質達標。不聲稱 Apple 官方認證、不能只靠提高分數。未達測試就標 NOT RUN/BLOCKED。
