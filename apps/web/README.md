# IFWEE Web — Sprint 1 Day 1
React/TypeScript/Vite。根目錄 npm ci、npm run dev 或 npm run build。缺少 IFWEE 專用 HTTPS URL／publishable key 時顯示明確未設定頁面，不建立假資料。
設定根目錄 .env.local（依 .env.example，僅公開 key），Supabase Auth 電子郵件/密碼；需配置郵件驗證及 redirect URL。未部署前請勿使用真實私人資料。
groupApi 對應 SQL RPC，群組列表為 RLS SELECT；邀請用 256-bit 隨機 token、只存 SHA-256、網址 fragment、24 小時、登入後預覽及確認；目前只能撤銷本次建立的邀請，之後補完整清單。owner 暫不能離群；封鎖/檢舉與資料清理仍待完成。登入後群組不是聊天室，Day 2 加入文字訊息。
PWA manifest、公開離線提示 SW；沒有私人快取。正式 iPhone/Android 安裝驗收未做。