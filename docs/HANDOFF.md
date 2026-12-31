# fr-rupture-conv 接手紀錄

## 專案定位與地區分類

- **類別**：**(A) 硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`FR`**（公開清單標記 `data-region="FR"`）。
- **版本狀態**：`v003 · Beta`（`version.js` 為 `const RELEASE = 'v003';`，已完成 A 軌 `calculator-kit` 同位取代）。
- **語系政策**：依 `webapp-kit/languages.md` (A) 類原則，產品內文 UI 提供 **法文（`fr`）與英文（`en`）**，其餘瀏覽器語系安全回退至 `en`；公開清單 `tools/directory-names.json` 已填齊 18 語系簡短名稱並註明適用地區 `(FR)` / 法國。
- **使用情境與裝置**：全裝置（手機直向單手試算＋桌面雙欄同時對照金額與時程）；純靜態 100% 本機零上傳，離線單檔 `offline.html` 完整可用。

## A 軌 `calculator-kit` 同位取代摘要（v003）

- **R0 依據**：`docs/LAW-SPEC.md` 已為 `R0-VERIFIED`（2026-01-01 ~ 2026-12-31，`reviewDue: 2027-01-15`，未擅自順延年度或覆核日）。
- **架構與單庫自足產物（16 檔 byte-for-byte parity）**：
  - `calc-kit.js`、`calc-descriptor.js`、`tools/calculator-kit/descriptor.json`、`tools/calculator-kit/calculator-kit.lock.json`、`tools/calculator-kit/calc-kit.css`、`tools/calculator-kit/runtime/*.mjs`、`tools/oracles/index.json`（14 筆獨立手算／R0 Oracle）、`tools/batch-profile.json`、`tools/batch-probes.mjs`（7 項 R230 probes）。
  - 核心補償金（`1/4` ≤10y + `1/3` >10y，精確 BigInt 通分 `÷144 HALF_UP`）、參考薪資比較（Art. R1234-4 `max(12m, 3m + bonus/12)`）、2026 PASS/IR/CSG-CRDS/40% 雇主專項捐與門檻旗標全由 `CalculatorKit` DAG 驅動。
  - `calc.js` 保留標準 `LAW_META` 顯式欄位匯出、相容 API（委派至 `CalculatorKit`）、以及 **FR 專用 TéléRC / DREETS 純 UTC 時程與 11 國定假日模組**（零功能閹割）。
- **Parity Matrix（零功能閹割）**：
  - `FR-RC-01` 法定下限補償金 → `improved`（BigInt 精確 `÷144 HALF_UP`）
  - `FR-RC-02` 參考薪資比較助手 → `improved`（BigInt 精確計算）
  - `FR-RC-03` 2026 社會捐與稅務估算 → `improved`（BigInt 精確計算）
  - `FR-RC-04` 低於法定下限退件警示／8m／2 PASS／10 PASS／IR 提示 → `preserved`
  - `FR-RC-05` 受僱日～離職日換算年資 → `improved`（`computeCompletedTenure`）
  - `FR-RC-06` TéléRC / DREETS 15 日冷靜期 + 15 個 `jours ouvrables` + R1231-1 順延 → `preserved`
  - `FR-RC-07` 嚴格輸入驗證與撤回（`months` 0..11、非法停用分享鍵與 `aria-invalid`） → `improved`
  - `FR-RC-08` 跨分頁安全版本化儲存 `fr-rupture-conv.state.v1` ↔ `v2` → `improved`（`createRevisionSafeStorage`）
  - `FR-RC-09` `#y=&m=&sal=&sig=&neg=` 歷史分享連結（含同頁 `hashchange`）與剪貼簿備援 → `preserved`
  - `FR-RC-10` `LAW_META` + `reviewDue`（`2027-01-15`）警示與 `2027+` 跨年度透明提示 → `improved`
  - `FR-RC-11` `fr`+`en` 語系、18 語目錄名、R105/R110/R154、離線單檔與歷史封存隔離 → `preserved`
- **舊版缺陷修正紀錄（`corrected`）**：
  - 2,000 組三方對拍抓出舊版 JS 浮點 `HALF_UP` `.5` 邊界誤差 **31 例**（例如 `0y 8m @ €14,199.93`：`€2,366.65` → 正確 `€2,366.66`；`avg3 €13,356.63 + bonus €1,396.02/12`：`€13,472.96` → 正確 `€13,472.97`；`50%` IR 上限 `.5` 邊界多例），均已由 BigInt 精確引擎根治並於 `tools/verify.mjs` 增設永久回歸斷言。
  - `computeCompletedTenure` 亦修正 2 例月底／閏年邊界（`2020-02-29 → 2021-02-28`: `1y 0m`、`2021-01-31 → 2021-02-28`: `0y 1m`）。
- **已發現母版缺口（待總控立案，本案未改 `webapp-kit` 共用庫）**：
  - `fr-rupture-conv` 尚未 `enroll` 至 `audit.mjs` ledger（`audit.mjs submit` 回 `Invalid proposal`），特此登記 2 則建議：
    1. `calculator-kit` 新增純日期加減日、工作日推算（支援 Mon–Sat `jours ouvrables` 與動態復活節假日清單）與 `extendNextWorkingDay`／ISO 輸出原語，以收入 FR TéléRC / DREETS 時程引擎。
    2. `batch-regression.mjs` `comparison` probe 建議支援 `objective: 'maxBenefit'`（目前硬編碼 `Math.min(...totals)`）。

## 驗收結果（全綠）

- `check-law-spec.mjs fr-rupture-conv --require-r0-verified`：`R0-VERIFIED` PASS
- `node tools/verify-differential.mjs`：**2,000/2,000**（Oracle 14/14、完全一致 1,969、舊版浮點修正 31、回歸 0、未決 0、10,000 條性質不變量、3 項變形測試、雙向 `v1↔v2` 遷移／回退／跨頁衝突／損毀保留全 PASS）
- `node --test tools/verify.mjs`：**21/21 PASS**
- `node tools/verify-calc-app.mjs fr-rupture-conv --require-law-spec --smoke`：**PASS**（R0 + 16 檔編譯雜湊一致 + 14 Oracle + `verify.mjs` + 7 R230 probes + `browser-policy` + `stability-lint --strict` **0 error / 0 warn** + `stability-smoke` **8/8 gates**）
- 實機 Chrome CDP 雙端截圖（`1280×800` / `390×844`）：`hdrH = 44px`、零溢出、零 `hidViol`（R105）、零 `tinyControls`（44×44px）、非法 `months=12` 撤回停用分享、法文範例、瀏覽器 `v1→v2` 遷移、`#fragment` 同頁 `hashchange`、`file://offline.html` 全 PASS；評審團 2.1 自評 **95 / 100**（0 P0 / 0 P1）。

## 待辦與維護提醒

- **2027-01-15 前**：安排法國 2027 年度 PASS 與 LFSS 2027 社會捐／雇主捐官方原文覆核與 R0 雙核，再獨立建立 `fr-rc-2027` ruleSet（勿提前順延 `reviewDue`）。
- **GitHub / Pages**：倉址 `https://github.com/peterkuo/fr-rupture-conv`，Pages `https://peterkuo.github.io/fr-rupture-conv/`。
