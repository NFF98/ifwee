# IFWEE Alpha 1.3 — Adaptive Decision Algorithm
正式數學規格以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) §§1–8 為準。本文件只說明實作責任，避免平行算法契約。舊 v0.6/v0.7/Phase B 實驗可由 Git 與原研究報告重現，不是新產品實作要求。
E01 使用主動授權的 Gemini typed IR／手動；E02 動態供需與本人偏好；E03 多輪反事實決策：q=(actor,predicate,time window,answer partition,projection,cost,consent,revision)，所有回答分支重新求解；校準效用時 minimax regret/AND-OR DP，無尺度用字典序/Pareto，無機率不宣稱 expected VOI，拒答安全/探索價值分開。WHO/WHAT/WHEN/HOW/CONFIRM/STOP 由同一策略輸出。E04 合法個別 A2UI；E05 CEGIS。已證明可用的舊專用算法保留，固定二元/位元上限不得當通用解。
獨立小域 oracle、大域 bounds/UNKNOWN、隱藏資訊、回答/拒答/撤回/變更、全問卷/順序/greedy/舊版比較；[Q04](ACCEPTANCE.md) 及完整產品驗收。不自建 LLM，不自動掃描聊天，不以舊研究數字冒充完成。
