# de-sepa-qr 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `de-sepa-qr` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行，不抄錄全域共通規範）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 為德國與 SEPA 地區的自由工作者、發票開立與社團會費（Rechnungen & Vereine）提供 100% 離線、零雲端上傳的 EPC069-12 SEPA GiroCode 產生器。

### 🏛️ 不可動憲法原則
- **(A) 類硬地區限定（`DE`）**：公開清單標註 `data-region="DE"`；產品內文 UI 依 `languages.md` 豁免條款只做 `de`＋`en`，其餘語系回退 `en`；`tools/directory-names.json` 維持 18 語系簡稱。
- **隱私零外洩**：IBAN、金額與用途文字絕不寫入網址參數、統計或任何外部請求；匯出 QR 固定採純黑 `#000000` 配純白 `#ffffff` 4-module 靜區以確保銀行 App 掃描可靠度。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- `2026-12-26`：產品定位為 `(A)` 類硬地區限定 `DE`、`v001 · Beta`、100% offline EPC069-12 compliant SEPA QR (GiroCode) generator，遵循 `TASTE.md` 與極簡無印風格。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-26`｜`offline.html` 與 `history.mjs` 嚴格靜態防護｜`offline.mjs` 會把 `app.js` 內聯進單檔 HTML，而 `history.mjs` 會禁止任何除 `#feedback` 外的 `href=`/`src=` 與非 `getItem/setItem/removeItem` 的 `localStorage` 字樣；因此動態下載建立連結需用 `link.setAttribute('href', url)` 而非 `link.href = url`，且頁尾不能新增外部連結。
- `2026-12-26`｜QR 銀行掃描相容性 vs 介面色票｜雖然主介面採無印風低彩度（`#345747` / `#f5f3ec`），但德國銀行 App 對反白或低對比 QR 容錯率低，故 QR 產出圖（預覽、SVG、PNG）一律維持純黑 `#000000` 於純白 `#ffffff` 4 模組靜區上，並固定使用 EPC069-12 規定的 `ECC M` 與 UTF-8（charset `1`）。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-26`｜純 JS `@paulmillr/qr` IIFE 封裝 (`qr.js`)｜自 `webapp-kit/tools/catalog-qr.mjs` 擷取 MIT 條款部分封裝為全域 `QrEncode`，免 ES Module 相依，確保 `file://` 單檔離線開啟正常。
- `2026-12-26`｜金額雙分隔符容錯 (`parseEurAmount`)｜德國習慣逗號 `25,00`，英文／系統習慣小數點 `25.00`，解析器同時容錯並統一輸出 EPC069-12 規範的 `EUR25.00`。

### 踩坑與解法（防重踩）
- `2026-12-26`｜Top Layer `#toast` 與 `display: inline-flex` 衝突｜覆寫 `[popover]` 預設 `display: none` 會讓未開啟的 popover 仍留在文件流內；加上 `#toast:not(:popover-open):not(.show) { display: none; }` 即可在開啟 Undo 按鈕時正常互動且平時完全隱藏。

### 🚫 故意不做／已否決方案（Anti-Patterns）
- `2026-12-26`｜不將付款參數編入分享網址｜IBAN 與金額屬敏感交易資訊，分享改用 PNG 圖檔或純文字摘要，不透過 URL fragment 傳遞。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
