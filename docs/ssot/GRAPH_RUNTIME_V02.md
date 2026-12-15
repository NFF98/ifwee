# IFWEE Alpha 1.4 — Graph Runtime 0.2 相容契約

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
0.2是執行規格。現行Graph已連graph-host、SQL私有versions/grants/sessions/instances/memories和UI；context token、approved hash、revision CAS、合法投影與重放。原數值圖、12人domain及有限原語邊界仍保留，不能宣稱通用30人、任意圖或AC20 PASS。

---

## 保留原規格及歷史紀錄（原文）

# Graph Runtime 0.2 — P0.1 初版實作契約

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。
狀態：工程候選，與 legacy 0.1 並存；未接正式 Auth/DB/API/Registry/AI 或 UI。對應 US-08/09/10、AC-17/20（partial evidence）。機器 schema：schemas/graph-template.schema.json、graph-command.schema.json。僅供已驗證 AI 候選、人工審核與可信宿主使用。不可將客戶端送入的 instance/context 視為可信；host 建立前需批准規格及 slot、持久化/取回時校驗 immutable spec/hash，交易/CAS 原子寫入 state、events、revision，API 不回傳內部 state 或原始 ID。這些是後續整合閘門。
- graph-template 0.2：單一整數紀錄 metric（m/km/min/yen/count/point、上限1e8）、0–8 typed 正整數 slot（同 metric unit），1–32 node（拓撲順序）、1–16 result，append_own task label。四個註冊版本化原語 sum_group@1、sum_by_member@1、rank@1、threshold@1；型別 number/member_totals/ranked/progress；前向引用、未知 op、重複 ID、未使用 node/slot、錯型/單位拒絕。AI 不得新增運算/權限或任意程式。schema 語法驗證與 TS 語意驗證互補；文案仍需人工確認。
- 固定 host event join/append_own（本人加入、本人申報），命令 instanceId/operationId/expectedRevision/event/payload exact fields；actor/group/member/now/revoked 由宿主提供。12個曾參與者、1000筆/人、12012個成功事件、safe integer。群體分享的是明示公開的聚合數值（包含個人排名），初版不收集私密個人條件。有效群組成員才能讀，當前退出成員紀錄排除投影，重新加入則保留紀錄可重新納入；正式上線前需核准此歷史及隱私政策。UI 需用可信顯示名取代 memberId。截止只讀，目標達成指標不自動關閉；撤銷禁止讀寫；重放驗 actor/指紋，不重複執行，回當前投影。合法新操作需 expectedRevision。
- 以同一 interpreter 測 progress/rank/mixed、僅資料新組合與 target 客製、同分、授權、無效輸入、重放/修訂、退出、資源上限、獨立 JSON schema；這些手寫 fixtures 不代表真 AI 生成。舊 runtime.ts 僅增加 schema helper export，不改0.1執行。P0.1 只證明有限數值圖執行；活動配對/私密條件、完整事件圖、批次工廠接入、正式 A2UI、真機仍未實作。不能宣稱 AC-20 PASS。
