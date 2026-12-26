# fr-rupture-conv 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `fr-rupture-conv` 專案專屬知識（壓縮後 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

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

- **2026-12-26｜日期計算與時區防抖**：`calc.js` 一律使用 `YYYY-MM-DD` 純 UTC 日曆算術加上匿名格里高利復活節演算法，確保任何時區或夏令時間切換下，法國 11 個法定假日與 15 日冷靜期／15 個工作日計算完全一致；阿爾薩斯-莫澤爾（Alsace-Moselle）額外 2 天地方假日於「？」說明中揭露，主引擎採全法通用 11 天以免複雜化。
- **2026-12-26｜2026 年 40% 雇主捐變動**：LFSS 2026 自 2026-01-01 起將合意離職雇主專項捐（contribution patronale）由 30% 調升為 40%，PASS 2026 為 `48 060 €`；此為年度常數，未來年度調整僅須更新 `calc.js` 的 `CONSTANTS_2026`。
- **2026-12-26｜`otherApps` 連結放 `site.js` 動態插入**：`tools/history.mjs` 的 `fixedHTML()` 僅白名單放行 `#feedback` 外部連結，將 `otherApps` 公開目錄連結放在 `site.js` 動態附加，可兼顧線上版導覽合規與 `offline.html`/歷史封存零外部連結檢查通過。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-26`｜採雙欄響應式＋可折疊輔助輸入（日期換算年資、12 個月 vs 3 個月參考薪資）｜守住 80/20 首屏簡潔，同時支援法國實務高頻換算需求。

### 踩坑與解法（防重踩）
- `2026-12-26`｜`verify.mjs` 必須允許 `calc.js` 並同步列入 `sw.js` `files` 清單｜漏列會被 `stability-lint` 擋下（`sw-unlisted-asset`）。

### 🚫 故意不做／已否決方案（Anti-Patterns）
- `2026-12-26`｜故意不做全法國數百個 *Convention collective* 個別條款資料庫｜各行業別附約極龐雜且頻繁修訂，維持法定地板試算＋明確提醒核對自身附約，守住純靜態離線與準確度邊界。
- `2026-12-26`｜故意不在 `localStorage` 以外使用 `clear()` 或動態鍵名｜`history.mjs` 封存隔離僅放行 `localStorage.getItem/setItem/removeItem` 單鍵形式。

## 📥 第四層：近期討論收件區（待壓縮）

（無）
