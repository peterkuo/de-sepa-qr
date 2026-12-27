# de-sepa-qr 接手紀錄

## 目標與地區定位（(A) 類硬地區限定）

- **專案 slug**：`de-sepa-qr`（GitHub：`peterkuo/de-sepa-qr`，Pages：`https://peterkuo.github.io/de-sepa-qr/`）
- **地區分類與代碼**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 代碼 **`DE`**（公開清單 `webApps` 標記 **`data-region="DE"`**）。
- **版本狀態**：`v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta` + `by TaiOne`）。轉正移除 `Beta` 前須通過 `PERSONA-QA.md` 5 角色黑盒假人驗貨。
- **語系豁免與適用範圍**：依 `webapp-kit/languages.md` (A) 類地區限定豁免條款，產品內文 UI 僅實作德文（`de`）與英文（`en`），其餘語系安全回退至 `en`；公開清單 `tools/directory-names.json` 已填齊全 18 語系簡短名稱並標註 `DE`/德國適用地區。

## 使用者已確認的偏好與設計取捨

- **核心 MVP**：100% 離線 EPC069-12 v002（UTF-8、ECC M、4 模組靜區）SEPA GiroCode 產生器。支援 37 個 SEPA 國別 IBAN 長度與 ISO 7064 Mod 97-10 校驗、BIC 格式驗證（v002 可選）、EUR 金額（容錯德國逗號 `,` 與小數點 `.`）、UTF-8 用途說明（≤ 140 字元）與總荷載 ≤ 331 bytes 檢查；可選展開區塊提供 AT-44 Purpose Code、ISO 11649 `RF` 結構化參考（與非結構化用途互斥）與第 12 行附註。
- **匯出與日常工作流**：純 `#000000`/`#ffffff` 高對比向量 SVG 與 1024px 級 PNG 下載、本機草稿自動保存、`localStorage` 保存最多 8 組常用收款人、一鍵載入德國範例、清除附 5 秒 Top Layer Undo、結果區與「？」均附本機參考免責聲明與 EPC069-12 依據說明。
- **分享動機二分（R053 / R102）**：屬成果匯出型生成器，主預覽區提供 `Share`（行動端優先原生分享 PNG 檔案＋摘要；桌機回退複製可讀支付摘要，絕不將 IBAN 放入 URL）。

## 檔案分工、資料保存與離線機制

- `index.html`、`style.css`、`epc.js`、`qr.js`（源自 MIT 授權 `@paulmillr/qr` 0.3.0）、`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`、`manifest.webmanifest`、`icons/app-{180,192,512}.png`。
- `localStorage` 僅存本機介面語言（`de-sepa-qr.language`）、帶 `schemaVersion: 1` 的草稿（`de-sepa-qr.draft`）與常用收款人（`de-sepa-qr.recipients`），皆有 `try/catch` 保護與損毀 JSON 安全降級。
- `offline.html` 由 `node tools/prepare-preview.mjs`（呼叫 `tools/offline.mjs`）自動打包，無任何外部執行期依賴。

## 驗收結果與品質紀錄

- `node tools/prepare-preview.mjs`：`Preview v001` 產生與驗證同步。
- `node --test tools/verify.mjs`：20/20 PASS（涵蓋 (A) 類 `de`/`en` 語系回退、`offline.html` 完整性與唯一 `#feedback` 白名單、Service Worker 雙模式隔離、GoatCounter 隱私隔離、18 語系 `directory-names.json`、IBAN/BIC/EUR/RF/EPC069-12 與 `QrEncode` 單元測試）。
- `node ..\webapp-kit\tools\stability-lint.mjs de-sepa-qr --strict`：PASS（0 error, 0 warn）。
- `node ..\webapp-kit\tools\stability-smoke.mjs de-sepa-qr`：PASS（5/5 關卡：clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
- 產品端無頭 Edge CDP E2E 實測：PASS（桌面 1280×800 與手機 390×844 雙視窗無水平溢位、零 console/page error、所有可見互動控件通過 `elementFromPoint` Hit-Test 與 ≥ 44×44px 觸控檢查、範例載入／SVG QR 算圖／收款人保存與重整還原／Clear 5 秒 Undo／`file://offline.html` 離線實開全數通過）。

## 本機預覽、測試與發布指令

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ..\webapp-kit\tools\stability-lint.mjs de-sepa-qr --strict
node ..\webapp-kit\tools\stability-smoke.mjs de-sepa-qr
node tools/preview.mjs
```

## GitHub 儲存庫、Pages 與公開清單狀態

- **GitHub 儲存庫**：`https://github.com/peterkuo/de-sepa-qr`（公開、`main` 分支）
- **GitHub Pages 正式網址**：`https://peterkuo.github.io/de-sepa-qr/`（`build_type: legacy`、`source: main /`、`https_enforced: true`）
- **首版發布狀態**：`v001 · Beta`，已推送初始程式提交 `dfa4e0fac0d9b200c0c3f4ac62789cbfd04275c9`，GitHub Pages `deployments` 與 `pages/builds/latest` 皆回報 `built` / `success`（本機環境直連 `peterkuo.github.io` 逾時，實機／一般網路請於清單收錄前順便開頁複驗）。
- **公開清單投遞（`webApps` 佇列）**：已透過 `node C:\projects\webApp\webapp-kit\tools\publish-app.mjs de-sepa-qr --publish --queue` 投遞至 `directory_queue`（entry `#183`）；請 `webApps` 窗口收錄時標記 **`data-region="DE"`**（(A) 類硬地區限定）與低調 **`Beta`** 標籤。
- **Local 清單**：已執行 `catalog.mjs --add de-sepa-qr "SEPA GiroCode (DE)"` 登記。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
