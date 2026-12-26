# fr-rupture-conv 接手紀錄

## 專案定位與地區分類

- **類別**：**(A) 硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`FR`**（公開清單須標記 `data-region="FR"`）。
- **版本狀態**：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`）。
- **語系政策**：依 `webapp-kit/languages.md` (A) 類原則，產品內文 UI 目前提供 **法文（`fr`）與英文（`en`）**，其餘瀏覽器語系安全回退至 `en`；公開清單 `tools/directory-names.json` 已填齊 18 語系簡短名稱並註明適用地區 `(FR)` / 法國。
- **使用情境與裝置**：全裝置（手機直向單手試算＋桌面雙欄同時對照金額與時程）；純靜態 100% 本機零上傳，離線單檔完整可用。

## 2026 法規常數與實作範圍

- **法定資遣／合意離職下限**（Art. L1234-9、R1234-2、L1237-13）：前 10 年每年 `1/4` 個月、第 11 年起每年 `1/3` 個月（按完整月數比例計，未滿 1 年亦按比例計算並附提示）。
- **參考薪資比較助手**（Art. R1234-4）：比較近 12 個月平均月薪 vs 近 3 個月平均月薪＋年度獎金 `1/12`，取較高者。
- **2026 社會捐與稅務估算**（LFSS 2026）：PASS = `48 060 €`（2 PASS = `96 120 €`、6 PASS = `288 360 €`、10 PASS = `480 600 €`）；高於法定下限部分計入 `9.7%` CSG/CRDS；雇主免社會保險部分計入 `40%` contribution patronale；若輸入低於法定下限之協商金額即顯示 DREETS 退件警示。
- **TéléRC / DREETS 時程引擎**（`calc.js`）：15 個日曆日冷靜期（遇週六／週日／法國 11 個法定國定假日依 Art. R1231-1 順延至下一個工作日）＋ 15 個工作日（jours ouvrables，週一至週六不含法定假日，遇週六依 R1231-1 順延）默示核准日 → 最早離職日（核准翌日）。
- **免責聲明**：於結果頁底部與「？」說明彈窗內清楚標示「僅供本機試算參考，非正式法律／稅務意見」及 2026 法源條文。

## 檔案分工、版本與單檔離線版

- 核心計算與時程：`calc.js`（純函式、UTC 日期運算防跨時區偏移，無 DOM 依賴）。
- 介面與狀態：`index.html`、`style.css`、`locales.js`、`app.js`（`schemaVersion: 1` `localStorage` 容錯包裝、`popover="manual"` Top Layer Toast 含 4 秒 Undo 復原、R053 分享摘要＋`#` 參數網址）。
- 更新、統計與離線：`version.js`、`sw.js`、`site.js`（GoatCounter `/fr-rupture-conv/`＋動態插入 `otherApps` 公開目錄連結）、`download.js`、`versions.js`、`tools/offline.mjs` 產出 `offline.html`。

## 本機預覽、測試與發布指令

```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs fr-rupture-conv
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs fr-rupture-conv
node tools/preview.mjs
```

- 發布與同步公開目錄佇列：
  `node C:\projects\webApp\webapp-kit\tools\publish-app.mjs fr-rupture-conv --publish --queue`

## GitHub 儲存庫、Pages 與佇列狀態

- 待本機驗收通過與 GitHub 建倉冷卻確認後補齊實際 SHA、Pages URL 與佇列投遞回條。
