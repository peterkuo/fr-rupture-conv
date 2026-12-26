# fr-rupture-conv 專案規則

此為獨立的 GitHub Pages Web App「French Severance Calc (FR) / Calcul Rupture Conventionnelle」。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文溝通。

## 本專案分類與特有規範

- **地區色彩分類**：**(A) 硬法規／硬格式地區限定 App**，地區代碼（ISO 3166-1 alpha-2）為 **`FR`**，公開清單須標記 `data-region="FR"`。
- **適用法規**：僅適用法國（France métropolitaine）依 *Code du travail*（art. L1234-9、R1234-2、R1234-4、L1237-11 à L1237-16、R1231-1）與 *LFSS 2026*（PASS 2026 = 48 060 €、contribution patronale 40%、CSG/CRDS 9,7%）規範之 CDI 合意終止契約（Rupture Conventionnelle）。
- **介面語系豁免（Beta／開發期）**：依 `webapp-kit/languages.md` (A) 類規定，產品內文 UI 與說明目前只做目標國母語（`fr`）＋英文（`en`），其餘語系依首選語言安全回退至 `en`（`fr-*` 回退至 `fr`）；公開清單 `tools/directory-names.json` 仍完整填齊 18 語系簡短名稱並註明適用地區 `FR`。
- **版號與標記**：目前為 **`v001 · Beta`**（`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。
- **隱私與離線底線**：100% 本機靜態運算、零上傳、零外部 CDN，僅使用 `localStorage` 保存使用者試算欄位與語言偏好（採 `schemaVersion: 1` 及 `try/catch` 降級）；正式站僅於連線頂層開啟時送出無參數 GoatCounter 瀏覽計數。
- **發布與驗收流程**：每次修改後執行 `node tools/prepare-preview.mjs`、`node --test tools/verify.mjs`，以及共用庫 `stability-lint.mjs fr-rupture-conv` 與 `stability-smoke.mjs fr-rupture-conv`。通過後才可本機提交，並以 `node ../webapp-kit/tools/publish-app.mjs fr-rupture-conv --publish --queue` 發布與排入公關 `webApps` 佇列。
