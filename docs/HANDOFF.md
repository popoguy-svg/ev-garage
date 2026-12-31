# EV Garage 電車車況管家 — AI 交接指南（HANDOFF）

本文件專供後續接手開發或除錯的 AI Agent 與開發者快速恢復完整脈絡。若需深入資料表、演算法與模組依賴細節，請一併閱讀 [ARCHITECTURE.md](./ARCHITECTURE.md)。

---

## 1. 專案基本資訊

| 項目 | 內容 |
| :--- | :--- |
| 專案名稱 | **EV Garage 電車車況管家** |
| GitHub 倉庫 | https://github.com/popoguy-svg/ev-garage（Public，`main` 分支） |
| 線上 PWA（GitHub Pages） | https://popoguy-svg.github.io/ev-garage/（已啟用 HTTPS 與 Actions 自動部署） |
| 原型來源 | 使用者上傳之單檔 Gemini 原型 `ev_garage.html`（已完整重構並擴充） |
| 核心技術棧 | React `19.3.1`、TypeScript `~7.1.2`、Vite `8.4.5`、Dexie `4.4.7`、`dexie-react-hooks` `4.4.0`、Recharts `3.11.3`、JSZip `3.10.2`、Lucide React `1.97.0`、`vite-plugin-pwa` `2.0.0`、Vitest `5.1.2`、`fake-indexeddb` `6.2.9` |
| 語言與排版 | 繁體中文（`zh-Hant`），使用者位於台灣 |

---

## 2. 使用者背景與已確認的設計決策（不可擅自推翻）

以下規格皆於需求訪談中與使用者確認完成，後續修改請務必遵守：

1. **使用者主力車輛與使用裝置**
   - 主力愛車為 **LUXGEN n⁷ LR 長程版**（`82.7 kWh`、`CCS2`／Type 2、`225/55 R18`、預設家充電價 `NT$2.18/kWh`）。
   - 主要使用情境包含 **iPhone 加入主畫面（iOS standalone PWA）**。
2. **架構與資料主權**
   - **100% 本機優先 PWA（Local-First）**，使用 IndexedDB（Dexie.js），無後端伺服器、免帳號登入。
   - **不引入外部 CDN**（Google Fonts 僅透過 Workbox `StaleWhileRevalidate` 快取，離線自動退回系統字體）。
3. **樣式與 UI 原則**
   - **純模組化 Vanilla CSS 設計系統（禁用 TailwindCSS）**。
   - 延續原型 **Slate 深淺雙色＋Cyan／Emerald 科技風**（預設深色，支援深色／淺色／跟隨系統切換）。
   - 維持 **5 分頁架構**（桌面頂部導覽＋行動端固定底部 5 分頁：儀表板／充電／清潔／保養／設定），圖表自然嵌入各分頁，不另開第 6 分頁。
4. **已定案的核心功能規格**
   - **多車輛車庫**：可新增、切換、刪除多台車；首次開啟提供「體驗 n⁷ LR 範例車」與「直接建立我的電車（含台灣常見電車範本）」。
   - **充電真實電耗演算法**：採 `prev.endSoc - curr.startSoc` 換算區間實際耗電，支援 **「中間曾漏記充電（`isSegmentReset`）」** 重置基準、選填 **實際計費度數（`billedKwh`）** 計算充電損耗 `%`、**花費（`cost`）** 與預設家充電價試算、充電站名稱與表單合理性驗證。
   - **耗材健康牆**：支援自訂新增、編輯里程／時間週期與警戒門檻、手動調整基準、停用／刪除，與保養紀錄連動並在新增／編輯／刪除保養後 **同一交易內自動回算**（無紀錄時安全回退至 `baselineKm`/`baselineDate`）。
   - **四輪胎紋與調胎**：互動式 SVG 四輪圖、量測歷史紀錄表、支援三種調胎模式（前後直調／後驅交叉對調／X 型全交叉），調胎同步新增「輪胎」保養紀錄並重置輪胎對調倒數。
   - **清潔美容**：上方 3 張「距離上次天數」追蹤卡片與一鍵組合皆可自訂，自訂標籤支援新增與刪除，紀錄含花費、地點、最多 5 張成果照，支援編輯與標籤／關鍵字篩選。
   - **保養與維修／汽車保險**：維持 5 分頁架構，於「保養與保險」分頁內提供 `保養與維修` / `汽車保險` 子切換；「汽車保險」再細分 `保單管理` / `出險案件`。保單支援強制險／任意險／合併保單、三組證號（任意／強制／駕傷）、被保險人／要保人／約定駕駛人、賠款係數／重置價值、18 種台灣純電車險種代碼快選（`21`、`48`、`65`、`6U`、`G0`、`0W` 等）、附加條款快選（CB06／CC03 等）、雙 24H 一鍵撥號（道路救援／理賠客服）＋業務員撥號、**多張道路救援額度卡計數器**（剩餘次數進度條、24H 冷卻限制提醒、使用紀錄**新增／編輯／確認刪除**）、**AI Prompt 轉 JSON 智慧匯入**（含自動擷取救援額度卡）、最多 5 張保單照片、最多 3 份離線 PDF 附件、到期前 45 天提醒（僅追蹤強制險與任意險各自最新保單軌道，歷史保單不誤報，過期併入導覽列紅點）、一鍵續保（日期自動 +1 年、清空救援使用次數與卡號）與年度保費長條圖。出險案件支援 5 階段進度追蹤（報案立案→初判→估價維修→理賠核定→已結案）、案件編號、理賠專員一鍵撥號、肇責比例條、進度時間軸、最多 5 張現場／估價單照片與「一鍵同步至維修紀錄」。**全站刪除操作（含清潔自訂標籤、道路救援使用紀錄、含使用紀錄的救援額度卡）皆強制彈出 `ConfirmModal` 二次確認警示**。儀表板保單狀態卡同步顯示進行中案件與救援剩餘次數，累計花費 KPI 計入保費，近 6 個月長條圖預設不含保費並提供「含保費」開關。
   - **雙向資料主權備份與 PDF 履歷**：匯出完整 v4 `.zip`（`ev_garage_backup_v4.json`＋7 份 UTF-8 BOM CSV 含 `insurance.csv`、`claims.csv`、`roadside.csv`＋`images/`＋`attachments/` PDF）；匯入支援 v4/v3 `.zip`、v4/v3 `.json` 與向下相容舊版原型 `ev_garage_backup.json`（v2 Base64 轉 Blob），匯入前預覽並可選 **合併新增** 或 **覆蓋還原**；站內 A4 列印／PDF 預覽視窗可勾選保險、救援額度、出險明細與照片縮圖。

---

## 3. 目前進度與最新變更

| Commit | 摘要 | 狀態 |
| :--- | :--- | :--- |
| `970e38e` | 完成全專案建置：5 分頁 UI、多車車庫、Dexie IndexedDB、Recharts 圖表、ZIP/JSON 雙向備份、A4 列印預覽、15 項 Vitest 測試與 GitHub Pages 自動部署 | 已完成並通過 CI & 瀏覽器 11 項實測 |
| `408a440` | 修復 iPhone standalone PWA 頂部導覽列遭動態島／狀態列遮擋且無法點擊問題：補上 `env(safe-area-inset-top / left / right)`、`overflow-x: clip`、`100dvh`、`mobile-web-app-capable`、淺色 `theme-color: #ffffff`，並加入 Workbox `skipWaiting: true`、`clientsClaim: true` | GitHub Actions `build` & `deploy` 皆 `success`；**待使用者於 iPhone 真機滑掉重開確認** |
| 分支 `add_car_insurance_records` → 合併 `main` | 完整新增汽車保險系統：Dexie v2 `insurancePolicies` 表、18 項純電險種代碼與附加條款快選、雙 24H 一鍵撥號、AI Prompt 轉 JSON 智慧匯入（`insuranceAiImport.ts`）、多張道路救援額度卡計數器（含使用紀錄編輯與 24H 冷卻提醒）、5 階段出險案件追蹤（時間軸、肇責條、現場照片、一鍵同步維修紀錄）、全站刪除確認警示補齊（清潔自訂標籤、救援使用紀錄、含紀錄的救援額度卡）、v4 ZIP 備份（7 份 UTF-8 BOM CSV＋PDF 附件）、A4 列印履歷整合與匿名 n⁷ LR 範例保單 | `typecheck` / `test`（6 檔 27 測項）/ `lint`（0 error）/ `build` 皆通過；準備 commit、push 並 merge 至 `main` |

---

## 4. 已知陷阱與避坑清單（Gotchas）

1. **Dexie `useLiveQuery` 空資料庫無限轉圈問題**
   - `db.appMeta.get('activeVehicleId')` 在鍵不存在時回傳 `undefined`，與 `useLiveQuery` 的「載入中」狀態無法區分。
   - 解決方式（已套用於 `src/hooks/useGarageData.ts`）：查詢函式末尾必須寫 `?? null`，不要讓任何已完成的 `useLiveQuery` 回傳 `undefined`。
2. **JSZip + `fake-indexeddb` 跨 realm Blob/ArrayBuffer 失敗**
   - 在 Vitest + `jsdom` 環境下，`fake-indexeddb` 的 `structuredClone` 會將 `jsdom` 的 `Blob` 損壞成非 Blob 物件，且 JSZip `getTypeOf()` 對跨 realm `ArrayBuffer`/`Uint8Array` 的 `instanceof` 檢查會失敗。
   - 規範：`src/services/backupService.ts` 必須維持分塊 `blobToBase64()`＋`FileReader` 後備；`src/services/backupService.test.ts` 頂部必須保留 `// @vitest-environment node` 以測試原生 `Blob` 往返還原。
3. **iOS Safari 與 Standalone PWA 樣式規則**
   - `html, body` 必須維持 `overflow-x: clip`（改成 `hidden` 會破壞 iOS Safari `position: sticky`）。
   - `.app-header`、`.container`、`.mobile-nav`、`.modal-backdrop`、`.modal-panel`、`.onboarding-page` 必須維持 `env(safe-area-inset-*)`。
   - `.badge.header-battery-desktop` 的雙 class 權重不可降低，否則 `.badge { display: inline-flex; }` 會覆蓋手機版隱藏設定，導致 `390px` 寬度重複顯示兩次 `82.7 kWh`。
4. **Recharts 外層容器高度**
   - `<ResponsiveContainer width="100%" height="100%">` 必須包在有明確像素高度的 `.chart-box`（`230px`）或 `.chart-box-sm`（`190px`）內，否則圖表高度會塌陷為 `0`。
5. **TypeScript 嚴格編譯選項**
   - `tsconfig.app.json` 啟用 `verbatimModuleSyntax: true`、`erasableSyntaxOnly: true`、`noUnusedLocals: true`、`noUnusedParameters: true`。純型別引入務必使用 `import type`。
6. **GitHub Pages 子路徑與 PWA Manifest**
   - 線上部署透過 `VITE_BASE_PATH=/ev-garage/ npm run build` 打包；`vite.config.ts` 的 `manifest.start_url`、`manifest.scope` 與 `icons[].src` 須維持 `./` 相對路徑。
7. **同分鐘結束充電驗證**
   - `CompleteChargingModal.tsx` 預設 `endTime` 若 `<= startTime` 會自動順延 `+1` 分鐘，修改時請保留此體驗保護。

---

## 5. 常用指令

在倉庫根目錄 `/home/antigravity/ev-garage` 執行：

```bash
npm run dev                                  # 啟動本機開發伺服器
npm run typecheck                            # tsc --noEmit 型別檢查
npm test                                     # Vitest 單元與整合測試（6 檔 / 27 測項）
npm run lint                                 # oxlint 檢查
npm run build                                # 建置預設 base '/' 版本
VITE_BASE_PATH=/ev-garage/ npm run build     # 建置 GitHub Pages 子路徑版本
npx vite preview --port 4173 --host 127.0.0.1 --strictPort
```

---

## 6. 建議後續待辦與可選優化

- **高優先確認**：
  - 合併推送 `main` 後確認 GitHub Actions `Build and Deploy to GitHub Pages` 雙 job 皆 `success`。
  - 於瀏覽器／iPhone 實測新增的汽車保險模組（AI Prompt 轉 JSON 匯入、PDF 離線附件開新分頁預覽、道路救援額度卡新增／編輯／刪除警示、5 階段出險案件追蹤與同步維修紀錄、桌面／手機 390px 排版與深淺色模式）。
  - 於 iPhone 主畫面將 EV Garage **滑掉重開**（必要時重新從 Safari 加入主畫面），確認 `408a440` 的頂部安全區域修正效果。
- **程式碼整理**：移除未使用的 Vite 樣板圖片（`src/assets/hero.png`、`src/assets/react.svg`、`src/assets/vite.svg`）。
- **打包體積優化（可選）**：目前單一 JS bundle 約 `1.18 MB`（gzip `338 KB`），可於 `vite.config.ts` 透過 `build.rolldownOptions.output.codeSplitting` 拆分 `recharts` 與 `jszip` 消除 chunk > 500 kB 提示。
- **進階功能候選（可選）**：保單到期 `.ics` 行事曆匯出（方便加入 iPhone 行事曆設提醒）、胎紋磨耗速率與剩餘壽命預估、充電曲線或 AC/DC 佔比統計圖。

---

## 7. 下一位 AI 快速接手 Checklist

1. 先閱讀 `docs/HANDOFF.md`（本檔）與 `docs/ARCHITECTURE.md`。
2. 執行 `git status && git log -n 5 --oneline` 確認工作目錄狀態。
3. 執行 `npm run typecheck && npm test` 確認基線全綠。
4. 若有 UI 或 RWD 修改，建議同步確認桌面（`1280×800`）、手機（`390×844`）、深／淺色模式與 `safe-area-inset-*`。
5. 若修改 `backupService` 或 IndexedDB Schema，務必維持向下相容與 Dexie `this.version(N)` 升級遷移，並補齊 Vitest 測試。
6. 推送 `main` 後，檢查 GitHub Actions `Build and Deploy to GitHub Pages` 的 `build` 與 `deploy` 兩個 job 皆為 `success`。
