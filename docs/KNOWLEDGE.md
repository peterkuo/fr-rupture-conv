# fr-rupture-conv 專案知識庫

> 最後壓縮日期：2027-01-01
> 本檔為 `fr-rupture-conv` 專案專屬知識（壓縮後 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- `2027-01-01`｜`fr-rupture-conv` 尚未 `enroll` 至 `webapp-kit` `audit.mjs` ledger，兩則母版缺口提案暫記於 `docs/HANDOFF.md` 待總控代為立案（① `calculator-kit` 擴充 `date.addWorkdays` / `extendNextWorkingDay` / 復活節假日原語；② `batch-regression.mjs` `comparison` probe 支援 `maxBenefit`）。
- `2027-01-15`｜`LAW_META.reviewDue` 即將屆期，需於 2027-01-15 前獨立查證法國 2027 PASS 與 LFSS 2027 並完成 R0 雙核後再新增 `fr-rc-2027` ruleSet。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 為法國受僱者與人資提供 100% 本機、零上傳的合意離職補償金（Rupture Conventionnelle）與 DREETS/TéléRC 法定時程即時試算工具。

### 🏛️ 不可動憲法原則
- 列為 **(A) 硬法規／硬格式地區限定 App**（地區代碼 `FR`，公開清單標記 `data-region="FR"`），清楚揭露僅適用法國 *Code du travail* 與 2026 常數來源，並附「僅供本機試算參考，非正式法律／稅務意見」免責聲明。
- Beta 期介面語系維持 `fr` + `en`（其餘語系回退 `en`），公開清單 `tools/directory-names.json` 維持完整 18 語系並標註適用地區。
- 嚴守無印良品式實體工具極簡美學（TASTE.md）：等寬數字防抖動、100% 離線可用、零外部執行期 CDN。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-26`：「Calculates statutory minimum French severance (1/4 month/yr up to 10 yrs, 1/3 month/yr beyond) plus the 15-calendar-day cooling-off and 15-working-day DREETS approval timeline.」

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- **2027-01-01｜`calculator-kit` 精確通分 `÷144`**：法定下限 `1/4`（≤10y）與 `1/3`（>10y）按完整月數換算為 `firstTenMonths / 48 + beyondTenMonths / 36 = (firstTenMonths*3 + beyondTenMonths*4) / 144`，以 BigInt `HALF_UP` 運算消滅 IEEE-754 浮點 `.5` 誤差（三方對拍抓出並修正 31 例）。
- **2027-01-01｜2026 視窗固定與 `2027+` 透明提示**：`ruleSets` 嚴格釘選 `2026-01-01` 至 `2027-01-01`（半開區間），未經官方原文 R0 雙核絕不偷標 2027；預設介面以 `effectiveFrom` 保持試算開放，若 `signatureDate >= 2027-01-01` 或逾 `reviewDue` 則顯示低調提示條。
- **2027-01-01｜時程模組暫留 `calc.js`**：因 `calculator-kit` v1.1 尚無工作日順延與復活節假日原語，為保住既有核心賣點（零閹割），法國 11 國定假日與 TéléRC/DREETS 時程保留於 `calc.js` 純 UTC 模組，金額與稅捐全部由 `calc-kit.js` + `calc-descriptor.js` 驅動。
- **2026-12-26｜LFSS 2026 雇主專項捐**：自 2026-01-01 起合意離職雇主專項捐由 30% 調升為 40%，PASS 2026 為 `48 060 €`，集中宣告於 `tools/calculator-kit/descriptor.json` 的 `params.fr2026`。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2027-01-01`｜`fr-rupture-conv.state.v1` ↔ `v2` 採 `createRevisionSafeStorage` 雙向無損投影，保留原 slug 鍵與歷史 `#y=&m=&sal=&sig=&neg=` 分享連結（含同頁 `hashchange` 監聽）。
- `2027-01-01`｜以 `math.max` + `logic.gte` 表達參考薪資取較高者（避開 `batch-regression.mjs` `comparison` probe 目前僅支援 `Math.min` 的限制）。
- `2026-12-26`｜採雙欄響應式＋可折疊輔助輸入（日期換算年資、12 個月 vs 3 個月參考薪資），手機 `.metrics-grid` 前兩卡並排、日期卡跨滿整行；`.btn-primary` 滿寬第一行，次要按鈕均分第二行。

### 踩坑與解法（防重踩）
- `2027-01-01`｜`calc.js` 內不可使用結尾為 `Src` 的變數賦值（如 `_lawSrc = ...`），會觸發 `offline.html` / `history.mjs` 靜態安全掃描 `/(?:href|src)\s*=/i` 誤報。
- `2027-01-01`｜`stability-lint` 對 `LAW_META` 為靜態欄位掃描，需以顯式鍵名列出 `region/taxYear/effectiveFrom/reviewDue/authority/officialUrl`（不可僅用 `...spread`）。
- `2026-12-26`｜`verify.mjs` 必須允許 `calc-kit.js` / `calc-descriptor.js` / `calc.js` 並同步列入 `sw.js` `files` 清單。

### 🚫 故意不做／已否決方案（Anti-Patterns）
- `2026-12-26`｜故意不做全法國數百個 *Convention collective* 個別條款資料庫。
- `2026-12-26`｜故意不在 `localStorage` 以外使用 `clear()` 或動態鍵名（`history.mjs` 封存隔離僅放行單鍵 `getItem/setItem/removeItem`）。

## 📥 第四層：近期討論收件區（待壓縮）

（無）
