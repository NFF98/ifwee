# Function C 手動 AI 批次候選（尚未發布）

- 來源：本次 ChatGPT 對話，依既有合成測試需求 fixtures/requests/function-c.json 及 schemas/function-template.schema.json 生成單一 JSON；無傳送群組聊天或帳號資料，未使用另行付費 API。這是手動使用模型的候選，不是自動供應商 API 工作紀錄。
- 原始模型候選：function-c.raw.json；不修改此檔，若需修訂另存新候選及重新驗證。每筆上限 1,000,000 日圓為安全上限的模型設計選擇，尚待 Founder 確認。每一日圓 1 分，依累計分數排名，同分並列，截止後禁止新增。未驗證真實銀行資料，也不接金融 API。
- 此合成測試不代表真實使用者同意上傳資料，需 Founder 明確批准候選規格與兩個授權群組後才發布。獨立驗證輸出只可為 needs_review；人工批准不由模型代替。
- CI 驗證：python scripts/validate-batch-schema.py batches/function-c.raw.json；node --experimental-strip-types scripts/validate-batch.mjs batches/function-c.raw.json --savings。報告 artifact 含原始檔 SHA-256、模板、固定測試結果。若 CI 失敗，候選不得發布。
