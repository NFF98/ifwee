# IFWEE Alpha 1.4 — 視覺識別（Sticker Social v6）

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
APP版本 Alpha 1.4；視覺方向仍為 Founder 已批准 Sticker Social v6（2026-12-08），非產品版本或伺服器部署編號。保留暖白/墨/薄荷/葡萄紫/莓果粉/晴空藍/陽光黃及字標ifwee；不導入v7玻璃風格、不因SSOT同步重新設計。歷史Sunshine/Aurora/Lemon為原決策軌跡，v6為現行優先。真機UAT依Q07。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Sunshine v1

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。

> 已批准視覺設計保留；新版產品流程及E04動態介面以V1.5為準。
Founder requests yellow-based UI referencing Setlog. Reference: https://apps.apple.com/jp/app/setlog/id6587576438 (friendly rounded surfaces, lightweight social feel; not a copy of its brand). IFWEE original palette: primary #FFD84D, ink #29251E, canvas #F9F7F1, soft #FFF2B8, paper #FFFDF5, outline #E8DFCB, focus #8A5D00. Use dark text on yellow; avoid white text on yellow. Warm light neutral surfaces and warm charcoal graph dark mode; preserve error semantics and existing accessibility gates. Applies to group, chat, navigation, function list, generated cards, confirmation forms and PWA chrome/icon/offline. Shared style only, no changes to navigation, authority, algorithm or data. Existing graph quality tests plus new brand palette browser test; CI and Founder UAT pending.

## Soft Aurora v2 — Founder approved visual direction
Supersedes hard yellow v1 before merge. Brand wordmark exactly ifwee (no dot). Butter yellow #FFE6A5, peach #FCE4D2, pale lavender #EDE4FA, warm ivory #FBF7EE, ink #29251E. Subtle radial background, glass navigation and panel surfaces, pill navigation, slow header gradient animation and restrained press scale; reduced-motion disables both. Opaque-enough surfaces and solid semantic graph controls retain contrast; dark graph palette retained. No group-specific colors yet. No change to existing function semantics, data or auth. Browser tests assert wordmark, gradient, reduced motion, PWA theme and graph control colors. CI required.

## Soft Lemon v3 — current design
Founder approved the restrained Soft Lemon direction after rejecting multicolour Aurora. Primary #F5EFAD, light #FCFBDD, companion #E8EDB8, canvas #FAFAF7, ink #252622, white surfaces, neutral line #E5E5DD. Approximate visual target 90% neutral / 10% accent (design intent, not measured pixel quota). Remove peach/lavender, large gradient header, nested pill tab chrome. Keep subtle animated local wordmark glow, simple underline navigation, neutral lists, dark send button, pale own-chat bubbles and restrained CTA color. Solid graph controls, dark graph palette and reduced-motion behavior retained. Superseded v1/v2 CSS overrides removed. No changes to runtime, authorization or data. Existing quality tests and updated visual contract test required before deploy. Real user visual approval remains pending.

## Sticker Social v6 — Founder confirmed 2026-12-08
取代 Soft Lemon v3；Founder 選擇 v6、拒絕更複雜的 v7。暖白 #FDFBF7、墨色 #29262E、薄荷 #83D9AF、葡萄紫 #BDA9F2、莓果粉 #F4A8BE、晴空藍 #A4CFF6、陽光黃 #F9D96F。雙色 ifwee 字標、局部貼紙與細墨色輪廓、短動畫及 reduced motion。群組維持既有資料及入口，圖示以名稱首字及色彩呈現；功能類型用共用視覺樣式，不新增產品能力或場景規則。聊天藍、功能紫、申請粉、進度綠，警告保留獨立語意；PWA/離線一致。保留既有導覽、Runtime、授權及資料，不引入 v7 玻璃介面或浮動導覽。原型示意資料不進正式產品。CI 與真機 UAT 仍須獨立核對。
