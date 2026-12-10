# IFWEE 決策演算法架構 v0.6 — 實驗證據與下一階段契約

## Alpha 1.2 主動合作決策（P0）
2026-12-10 Alpha 1.2｜[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md) 為新版權威；以下舊契約保留作相容／安全／回歸，衝突依新版規格。架構 V1.5 不變，尚未實作或驗收。
E01 compositional semantic parsing/typed predicate＋人類核對及盲測，E02 雙向 Promise/Hybrid Input，E03 將原有有限候選差異見證擴展為 W(K) 反事實狀態、合法 Q(K)、成本與有限 minimax regret/contingent planning；既有單步 split 不等於全域最優。完全對稱零資料不推測個人，採 opt-in 或公平有限詢問；拒答、延後與期限分支明確，無機率不宣稱 expected VOI，達目標或預算停止。依 §5 獨立 oracle 與 A16–A20 工程驗收。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

2026-12-06；設計提案，不是正式產品已實作。Founder 要求證明低成本模型、社交需求、手機介面效果。v0.5 slot/來源/批准/權限仍適用；本文件補足候選保留、差異問答、反例及驗收。不得把論文名稱當成已移植其完整系統。
## 1. 技術決策
A. 找對功能：低成本自然語言候選生成 → RRF（多路檢索）→ 型別/必要能力/禁止能力/單位/輸出匹配 → 保留可行候選集合。不能用搜尋排名直接決定規則。借鑑 MISP 的互動語意解析、PICARD 的受約束解碼；本輪實際為 TF-IDF 字元 n-gram + logistic regression + 手寫符號規則，未實作神經生成式 constrained decoding 或完整 RRF pipeline。必要語意不清時拒絕自動定案，不能把拒絕算成功。
B. 客製：CBR 重用已批准規則與具來源的 slot；Expecto 式子規格分解與 CEGIS 反例迴圈驗證候選。每個 requirement 映射到型別約束、事件或投影、可測試預期結果、批准者；只有已確認語意才是規格。未表達的原意、現實事實不能用形式驗證證明。先匹配、後組合；有限圖搜尋或已批准規格，不允許任意程式。
C. 少問：Socrates 式候選差異見證。對候選程式集 H 和合法測試輸入 x，按可觀察結果 h(x) 分割 H；挑能辨別候選的短、可理解例子，顯示假設輸入與結果。候選選擇由使用者，不預勾、不默認。初版以分割後最大剩餘集合大小最小為目標（若分數相同，以較低互動成本、穩定 ID 決定）；正式風險模型以 minimax regret / VOI 決定可選問題，強制確認不可跳過。候選有不同副作用或權限時，以實際事件效果比對，不只數字。未找到區分證據時不裝作等價；詢問直接語意或標不支援。
D. 不確定性：KnowNo/共形預測思路，先固定訓練模型，再以獨立校準集的 1-p(y|x) 分數取有限樣本分位數，生成候選集合。其 coverage 保證須在相應可交換性等前提下成立。合成校準、語言漂移及後續符號過濾都不能宣稱有真實 90% coverage；候選可信度不同於現實事實與同意。此輪不是 KnowNo 原系統。
E. 精美介面：SUPPLE/Draco 思路，依安全投影、任務、語意元件與硬約束生成布局候選，再以可量測品質指標排序；人類偏好學習僅在獨立同意的品質資料及盲測下校準權重。未實作完整最佳化、Draco 或偏好學習。本輪僅共同 responsive renderer、數字/進度/排名/選擇控件與真實 DOM 操作。沒有美學盲測不得稱 Apple 等級。
## 2. 本輪實測（隔離原型、無雲端推論）
環境 Python 3.13.5、scikit-learn 1.8.0、Playwright 1.57.0、Chromium 144.0.7559.96。Hugging Face DNS 無法解析，未下載/執行 Qwen 等預訓練模型。壓縮 joblib 62,396 bytes，不含 Python/依賴/模型執行環境，不是 PWA bundle 大小。以 290 訓練、60 校準合成樣本（按 pattern 分割），另編寫60條自然語言測試；同一實驗作者，非獨立真人盲測，不保證真實泛化。模型訓練後才執行測試，期望標籤不傳入 predict。
| 指標 | 實測 | 判定 |
|---|---|---|
| 整體處理正確 | 49/60（81.7%） | 未達產品需求 |
| 支援需求正確匹配 | 33/44（75%） | 11 條進澄清，漏辨識 |
| 直接匹配正確 | 33/33 | 有限測試，不是通用 precision 保證 |
| 非支援/歧義/普通聊天 | 16/16 正確處理、0/16 錯誤 MATCH | 有限測試 |
| 分類器 top-1（支援） | 39/44 | 符號層保守拒絕，降低覆蓋 |
| 真實目標在候選集合（支援） | 42/44（95.5%） | 合成測試，非 coverage 保證 |
| 候選集合平均大小 | 1.53（全60） | 不代表提問次數 |
| 顯式 slot 正確且匹配 | 11/12 | 一例因整體未匹配而未抽取 |
| CPU 推論+符號 p95 | 約0.50ms（單次實驗機器60筆） | 非手機效能、未含載入/網路 |
| 手機 Chromium 布局 | 32/32（4種寬度×2主題×4情境） | 水平溢出與數值輸入/按鈕高度檢查 |
| 互動 | 40/40（5項×8裝置設定） | 真實 DOM 點擊、試算結果；0 JS error |
共4個原始輸入選自測試集成功/歧義/拒絕樣本，用於展示局部 pipeline，不是隨機全流程測試。桌球9600日圓/6–10人、合力跑90公里且排名、省錢歧義、收入比例不支援。語意 contracts、運算原語與示範數值人工設定，日期、個人承諾仍缺；未建立正式群組。共同 renderer 實際試算：9601/8→1201及7×1200；共同距離28+22+17→67；省錢三候選同一假設原價5000/預算6000/基準7000/實付3000，結果2000/3000/4000，有限見證搜尋分成3組，使用者選擇後實際運算。沒有全量自動生成邏輯、真實記憶、實際提問減量/滿意度、A2UI adapter、Auth/RLS、多人同步、iPhone 真機、200% 字級或美學測試。沒有宣稱正式 CEGIS 或完整 Socrates/Expecto 等系統已實作；先前 1111 組有限費用分攤反例實驗僅為算術證據。
## 3. 失敗案例與下一步
11 條漏辨識：一起散步但只比誰距離最多（「一起」不等同共同目標）；所有人的跑步里程加起來75公里不排名（「所有人」不等同時間交集）；折價券、折扣省了多少、打折節省、低於預算、預算和實際花費差額、預算減實際支出、預算剩下多少、去年同期支出、以前基準期等9句。前兩例為 scope/否定解析問題；其餘為語意特徵詞/候選缺失。候選集漏2個基準支出案例。不要針對同一測試集修正後冒充泛化成功。
優先：定義 typed Goal/Metric/Scope/Constraint/Negation 的多假設解析，避免跨語意錯誤組合；收集經同意的獨立句子及反例，分訓練/校準/盲測，測新語句和新組合。再建立版本空間的短見證、slot 多值矛盾與證據，並將已批准規格接實際可組合 Runtime；使用者驗收為必要，Founder 不逐卡批准合法 slot。
## 4. AC-23 提案（NOT RUN）
≥100條獨立標註的自然語言需求，至少3種未見過的合法組合，區分支援、歧義、未知、否定、注入、多語；不可提供人工特徵給引擎。已支援匹配/客製及邏輯結果正確≥90%，直接匹配 precision≥95%，重大錯誤或未授權義務=0（僅測試範圍）。報候選 coverage/大小及 abstain、錯誤類別，不把拒絕計成生成成功；獨立校準且檢查 shift，不宣稱零風險。差異提問以真人正確選擇及實際詢問數、時間衡量，與固定問卷基線比較，不能跳過強制確認。從原始聊天→可執行規格→真 Runtime→真雙帳號→手機 UI，AC-20/21/22 同時驗證；低成本需測 PWA/模型全體積、實機延遲、無即時雲端 AI、真實帳單。現階段 Conditional GO，只允許深化隔離原型，不准上線宣稱已達標。
## 5. 可重現證據
附件 IFWEE_Proof_v06.zip（對話另交付，原始檔尚未入庫）。解壓後在 Python 3.13.5 + scikit-learn 1.8.0 + joblib/numpy + Playwright 1.57.0 + Chromium 路徑 /usr/bin/chromium 執行 python model.py、python eval.py、python experience.py；重訓二進位 hash、延遲可能受環境影響。現有 model.joblib 只載入可信本附件，不載入未知 pickle。保存原始實驗結果與 hash：
- model.py 8ab5a78c6905795c4b5d75d89f69a8611bae050887d0d5a447bfdeadfec26a4a
- eval.py 25ab6af5e0e51340c8844f55c927c03235917c0e35e72726c8d35053605f1687
- experience.py 725aba4b368c849b3b88c1d1402bab37a325cf56524e9919a37b975a2cb3c9f7
- model.joblib 1d7c9a4f4884364f7945d31aaaaddd9707847b30900f160263e5a586ccba3963
- results.json e7ad8bb3d1dbea89a42b8697f13f719f3a258dc27ec40dc3e060c09e2505e5e2
- experience_results.json bb8c6faf6ce55efe13e890cf8b3c9a873a60edf444be7fe5df68c27855ca22d7
- Decision_Lab.html 8ff03a206cbf0427286879ca0f202c776112e147fa9b4b2f75e5d45008cce2d5
## 6. 研究依據（借鑑，非原系統重現）
RRF（Cormack et al., SIGIR 2009）；MISP（Model-based Interactive Semantic Parsing, EMNLP 2019）；PICARD（Parsing Incrementally for Constrained Auto-Regressive Decoding, EMNLP 2021）；CBR（Aamodt & Plaza 1994）；CEGIS/Program Sketching（Solar-Lezama）；Expecto / Socrates（前輪研究提案，實作前重核論文正式版本/授權/適用範圍）；KnowNo（Conformal Prediction for Language Model Planning, CoRL 2023）；minimax regret/VOI；SUPPLE（Gajos & Weld 2004）、Draco（Moritz et al. 2018）。本次使用簡化類比機制，不聲稱這些論文原系統整合達標。


## v0.7 首輪語意修正證據
SEMANTIC_MATCHING_EXPERIMENT_V07.md：原11失敗全部修正；新100測試94/100（舊38/100），支援62/66，precision 62/66 未達95%；4錯誤 MATCH（含2歧義），不得發布。仍有限 grammar、合成非獨立盲測、無正式 Runtime。AC-23 NOT RUN 正式端到端。


## v0.8 工程方向鎖定
依 ENGINEERING_EXECUTION.md。AI_FACTORY 的 Batch AI 已定義且保留；v0.7 L1 語意實驗不再是核心開發前置，停止自行重建 LLM。以已批准 AI 規格、typed graph、客製/確認/布局和 Registry 為開發主線。

## Phase B — Robust Algorithm Engineering（2026-12-08）
Founder 授權 Phase B。凍結已部署 main 61bef88，保留 Batch AI 架構和既有基礎設施；先做 Step 0。實作核查、重現命令及缺口見 [ALGORITHM_IMPLEMENTATION_MATRIX.md](ALGORITHM_IMPLEMENTATION_MATRIX.md)。後續逐引擎補正式數學規格、反例與獨立 Oracle；禁止場景 hardcode、以學術名稱宣稱完成、改原基準答案或用合成測試代替真人。未驗證前 AC 維持 NOT RUN。

Step 1–7 的有限域、排序目標、停止條件與證據要求見 [正式演算法規格](ROBUST_ALGORITHM_SPEC.md)。基準及候選的逐筆資料與已知失敗見 [Phase B 實測證據](../evidence/phase-b/README.md)。
