# EV Garage 電車車況管家 — 系統架構說明（ARCHITECTURE）

本文件詳述 **EV Garage** 的分層架構、目錄結構、IndexedDB 資料模型、核心領域演算法、CSS 設計系統以及測試與部署流程。

---

## 1. 高階分層架構

本專案採 **本機優先（Local-First）單頁應用** 架構，UI 與資料庫透過 Dexie Live Queries 雙向響應，商業計算邏輯完全抽離為純函式（`src/domain/`），所有 I/O 與交易封裝於 `src/db/` 與 `src/services/`。

```mermaid
flowchart TD
    UI["React 19 UI\nApp.tsx · 5 Feature Tabs · Modals · PrintPreview"]
    Styles["Vanilla CSS 設計系統\ntokens.css · base.css · components.css · print.css"]
    Hooks["Reactive Hooks\nuseGarageData (useLiveQuery) · useTheme · usePhotoUrls · useToast"]
    Domain["Pure Domain Engines (無副作用)\ntypes · evPresets · demoData · dateUtils\nconsumables · chargingAnalytics · tires"]
    Repo["Transactional Repository\nsrc/db/repository.ts"]
    Services["Services\nimageService (Canvas WebP/JPEG)\nbackupService (v3 ZIP / UTF-8 BOM CSV / v2 JSON 遷移)"]
    DB[("IndexedDB (EvGarageDB v2 via Dexie.js)\nvehicles · consumables · tireHistory · chargingLogs\ncleaningLogs · maintenanceLogs · insurancePolicies · photos (Blob) · appMeta")]
    PWA["Service Worker (vite-plugin-pwa / Workbox)\nskipWaiting · clientsClaim · Offline Precache"]

    UI --> Styles
    UI --> Hooks
    UI --> Domain
    UI --> Repo
    UI --> Services
    Hooks --> Domain
    Hooks <--> DB
    Repo <--> DB
    Services <--> DB
    Services --> Domain
    PWA -. "離線快取靜態資源" .-> UI
```

---

## 2. 專案目錄結構與模組職責

```text
ev-garage/
├── .github/workflows/deploy.yml       # GitHub Actions CI/CD（型別檢查 → 測試 → 建置 → 部署 Pages）
├── docs/
│   ├── ARCHITECTURE.md                # 本文件
│   └── HANDOFF.md                     # 交接指南、已定案決策與避坑清單
├── public/
│   ├── favicon.svg                    # 向量圖示
│   └── icons/                         # PNG PWA 圖示（192×192 / 512×512 / apple-touch-icon）
├── index.html                         # zh-Hant HTML 入口、PWA & viewport-fit=cover meta
├── vite.config.ts                     # Vite + configurable VITE_BASE_PATH + VitePWA 設定
├── vitest.config.ts                   # Vitest (jsdom 預設) + setupFiles
├── package.json
└── src/
    ├── main.tsx                       # 匯入 CSS 設計系統並掛載 App
    ├── App.tsx                        # 全域狀態串接、5 分頁路由、共用 Modal 與 Onboarding 切換
    ├── test/setup.ts                  # fake-indexeddb/auto + @testing-library/jest-dom
    ├── styles/
    │   ├── tokens.css                 # 深／淺色語意變數（[data-theme="dark" | "light"]）
    │   ├── base.css                   # Reset、字體、overflow-x: clip、捲軸、動畫
    │   ├── components.css             # Header、MobileNav、KPI、卡片、表單、Modal、safe-area
    │   └── print.css                  # A4 @media print 列印隔離樣式
    ├── domain/                        # 純函式領域模型與計算核心
    │   ├── types.ts                   # 全部 TypeScript 介面（含 v3/v2 備份格式）
    │   ├── dateUtils.ts               # 本地時區安全日期、時長、ID 與貨幣格式
    │   ├── evPresets.ts               # 台灣常見電動車範本（n⁷ LR 82.7 kWh 置頂）、耗材與清潔預設
    │   ├── demoData.ts                # LUXGEN n⁷ LR 5人亮點版完整示範資料產生器
    │   ├── consumables.ts             # 雙重倒數評估與保養連動回算純函式
    │   ├── consumables.test.ts
    │   ├── chargingAnalytics.ts       # 真實區間電耗、充電損耗、電費、驗證與圖表序列
    │   ├── chargingAnalytics.test.ts
    │   ├── tires.ts                   # 三種調胎座標轉換與胎紋警戒色門檻
    │   ├── tires.test.ts
    │   ├── insurance.ts               # 保單軌道狀態評估（45天提醒）、續保草稿、年度統計
    │   ├── insurance.test.ts
    │   ├── insuranceAiImport.ts       # AI 轉換 Prompt 與 JSON 寬容解析正規化引擎
    │   └── insuranceAiImport.test.ts
    ├── db/
    │   ├── database.ts                # Dexie EvGarageDB v2（9 張資料表定義與索引）
    │   └── repository.ts              # 所有 IndexedDB 交易、級聯刪除、耗材回算與空間統計
    ├── services/
    │   ├── imageService.ts            # Canvas 壓縮（長邊 1600px / WebP 0.8）、DataURL→Blob
    │   ├── backupService.ts           # v3 ZIP（JSON+4 CSV+images/）與 v2 JSON 雙向備份遷移
    │   └── backupService.test.ts      # Node 環境整合測試（原生 Blob 往返還原）
    ├── hooks/
    │   ├── useGarageData.ts           # useLiveQuery 響應式讀取當前車輛與關聯資料
    │   ├── useTheme.ts                # dark / light / system 切換與 meta theme-color 同步
    │   ├── usePhotoUrls.ts            # Blob ObjectURL 建立與自動 revokeObjectURL 清理
    │   └── useToast.ts                # Toast 通知佇列管理
    ├── components/
    │   ├── VehicleModal.tsx           # 新增／編輯車輛表單（含台灣電車範本快選）
    │   ├── layout/
    │   │   ├── AppHeader.tsx          # Sticky 頂部列、多車切換下拉選單、更新里程、桌面 5 分頁
    │   │   ├── MobileNav.tsx          # 底部固定 5 分頁導覽（含充電脈動綠點／逾期紅點）
    │   │   └── OnboardingView.tsx     # 首次無資料引導頁（範例車 vs 自建愛車）
    │   └── common/
    │       ├── Modal.tsx              # 支援 Esc 關閉與背景鎖定捲動的通用 Modal
    │       ├── ConfirmModal.tsx       # 刪除／重置二次確認對話框
    │       ├── OdometerModal.tsx      # 5 秒快速更新總里程
    │       ├── PhotoUploader.tsx      # 多圖選取、壓縮與預覽（上限 5 張）
    │       ├── PhotoLightbox.tsx      # 多圖燈箱（支援左右鍵盤切換）
    │       └── ToastContainer.tsx
    └── features/
        ├── dashboard/                 # 分頁 1：車況儀表板
        │   ├── DashboardTab.tsx
        │   ├── ActiveChargingBanner.tsx   # 每 30 秒自動更新已充時長
        │   ├── KpiGrid.tsx                # 4 張 KPI 卡（里程、總花費含保險拆分、電耗、最優先耗材）
        │   ├── InsuranceSummaryCard.tsx   # 強制險／任意險狀態與一鍵理賠撥號卡片
        │   ├── SpendingSummaryChart.tsx   # 近 6 個月保養／電費／美容（可切換含保費）堆疊長條圖
        │   ├── ConsumablesWall.tsx        # 耗材健康卡片牆
        │   ├── ConsumableModal.tsx        # 調整週期／門檻／基準、增刪耗材、一鍵記保養
        │   ├── TireDiagramCard.tsx        # 互動 SVG 四輪胎紋圖＋可展開歷史表
        │   ├── TireMeasureModal.tsx       # 胎紋量測／換胎紀錄
        │   └── TireRotateModal.tsx        # 前後直調／後驅交叉／X 型對調預覽與執行
        ├── charging/                  # 分頁 2：充電紀錄
        │   ├── ChargingTab.tsx
        │   ├── ChargingCharts.tsx         # 電耗折線圖＋月度度數／電費雙軸長條圖
        │   ├── ChargingModal.tsx          # 開始充電／補登完整／編輯＋家充電價試算
        │   └── CompleteChargingModal.tsx  # 兩段式結束補登（同分鐘自動順延 +1 分）
        ├── cleaning/                  # 分頁 3：清潔美容
        │   ├── CleaningTab.tsx            # 自訂 3 追蹤卡、組合、可刪自訂標籤、篩選與歷史
        │   ├── CleaningEditModal.tsx      # 編輯清潔紀錄與照片
        │   └── CleaningCustomizeModal.tsx # 自訂 3 追蹤項目與一鍵組合
        ├── maintenance/               # 分頁 4：保養與保險
        │   ├── MaintenanceTab.tsx         # 頂部 Segmented 子切換：保養維修 / 汽車保險
        │   ├── MaintenanceCharts.tsx      # 分類圓餅圖＋年度總支出長條圖
        │   └── MaintenanceModal.tsx       # 新增／編輯＋連動耗材多選＋工單照片
        ├── insurance/                 # 分頁 4 子分頁：汽車保險與出險案件
        │   ├── InsuranceSection.tsx       # 保單管理 / 出險案件子切換、救援額度計數器、撥號、照片與 PDF
        │   ├── InsuranceModal.tsx         # 新增／編輯／續保表單（含 AI Prompt JSON 匯入、救援額度卡）
        │   ├── InsuranceCharts.tsx        # 年度保費支出長條圖
        │   ├── RoadsideUsageModal.tsx     # 道路救援使用紀錄新增／編輯＋24H 冷卻限制警告
        │   ├── ClaimsTrackerView.tsx      # 出險案件追蹤（5 階段進度、肇責條、時間軸、同步維修）
        │   └── ClaimCaseModal.tsx         # 新增／編輯出險案件（含進度日誌與現場照片）
        └── settings/                  # 分頁 5：備份與設定
            ├── SettingsTab.tsx            # 多車管理、車輛參數、主題切換、備份還原、空間統計
            ├── ImportPreviewModal.tsx     # 備份格式辨識與「合併／覆蓋」預覽確認
            └── PrintReportModal.tsx       # 站內 A4 勾選式數位養車履歷預覽與列印
```

---

## 3. IndexedDB 資料模型（`EvGarageDB` v2）

資料庫名稱為 `ev_garage_db`，共 9 張表。所有業務紀錄皆以 `vehicleId` 區隔多車輛資料；圖片與 PDF 附件二進位內容獨立存於 `photos` 表，避免查詢列表時讀取大型 Blob。

| 資料表 | 主鍵與索引 | 關鍵欄位 | 關聯與刪除規則 |
| :--- | :--- | :--- | :--- |
| `vehicles` | `&id, createdAt` | `name`, `nickname`, `plateNumber`, `batteryCapacity`, `chargePort`, `tireSpec`, `odometer`, `lastOdometerUpdate`, `purchaseDate`, `homeTariff`, `cleaningTrackerItems` (`[string, string, string]`), `cleaningCombos`, `customCleaningTags` | 刪除車輛時交易內級聯刪除其下所有 6 張子表資料 |
| `consumables` | `&id, vehicleId, sortOrder` | `vehicleId`, `name`, `intervalKm`, `intervalMonths`, `warningThresholdPct` (預設 `85`), `lastKm`, `lastDate`, `baselineKm`, `baselineDate`, `notes`, `enabled`, `sortOrder` | 刪除耗材時同步移除各 `maintenanceLogs.resetConsumables` 中的該 ID |
| `tireHistory` | `&id, vehicleId, [vehicleId+date]` | `vehicleId`, `date`, `odometer`, `fl`, `fr`, `rl`, `rr`, `eventType`, `notes`, `createdAt` | 依 `date` 與 `createdAt` 降冪取最新一筆作為目前四輪胎紋 |
| `chargingLogs` | `&id, vehicleId, [vehicleId+startTime], status` | `vehicleId`, `status` (`active`/`completed`), `startTime`, `endTime`, `startSoc`, `endSoc`, `odometer`, `chargerType`, `stationName`, `billedKwh`, `cost`, `isSegmentReset`, `notes` | 寫入時若 `odometer > vehicle.odometer` 會自動同步更新車輛里程 |
| `cleaningLogs` | `&id, vehicleId, [vehicleId+date]` | `vehicleId`, `date`, `odometer`, `items` (`string[]`), `cost`, `location`, `notes`, `photoIds` (上限 5) | 更新／刪除時自動清除被移除或孤兒的 `photos` 紀錄 |
| `maintenanceLogs` | `&id, vehicleId, [vehicleId+date], category` | `vehicleId`, `date`, `odometer`, `category`, `title`, `cost`, `shop`, `resetConsumables` (`string[]`), `notes`, `photoIds` (上限 5) | 增／改／刪皆在同交易觸發 `recalculateConsumablesForVehicle` 並清理孤兒照片 |
| `insurancePolicies` | `&id, vehicleId, [vehicleId+endDate], policyType` | `vehicleId`, `policyType`, `insurer`, `policyNumber`, `compulsoryPolicyNumber?`, `driverInjuryPolicyNumber?`, `insuredName?`, `proposerName?`, `namedDrivers?`, `claimCoefficient?`, `replacementValue?`, `startDate`, `endDate`, `totalPremium`, `coverages` (含 `code`), `specialClauses?`, `agentName`, `agentPhone`, `claimsPhone`, `roadsidePhone?`, `roadsideInfo?`, `claims`, `notes`, `photoIds` (上限 5), `pdfIds` (上限 3) | 更新／刪除時自動清除被移除或孤兒的照片與 PDF Blob |
| `photos` | `&id, vehicleId, parentId, createdAt` | `vehicleId`, `parentType` (`maintenance`/`cleaning`/`insurance`), `parentId`, `blob`, `mimeType`, `fileName`, `sizeBytes`, `width`, `height` | 與主紀錄分離儲存，由 `usePhotoUrls` 產生並釋放 ObjectURL |
| `appMeta` | `&key` | `key`（`activeVehicleId`、`theme`、`onboardingCompleted`、`schemaVersion`）、`value` | `useGarageData` 查詢 `activeVehicleId` 時需將 `undefined` 轉為 `null` |

### 未來 Schema 升級指引
新增欄位或索引時，請在 `src/db/database.ts` 保留 `this.version(1)` 並累加 `this.version(2).stores(...).upgrade(tx => ...)`，同時同步更新 `src/domain/types.ts`、`src/services/backupService.ts` 的 `schemaVersion` 與舊版匯入遷移邏輯。

---

## 4. 核心業務演算法與資料流

### 4.1 充電電耗、損耗與費用分析（`src/domain/chargingAnalytics.ts`）
1. 僅取 `status === 'completed'` 且具 `endTime`／`endSoc` 的紀錄，依 `startTime`（同時間以 `odometer`）**升冪**排序。
2. 單筆計算：
   - `socDiff = max(0, endSoc - startSoc)`
   - `estKwh = (socDiff / 100) * batteryCapacity`
   - `effectiveKwh = billedKwh > 0 ? billedKwh : estKwh`
   - `avgPowerKw = effectiveKwh / (durationMin / 60)`
   - `chargingLossPct`（當 `billedKwh >= estKwh > 0`）：`((billedKwh - estKwh) / estKwh) * 100`
   - `unitPrice`（當 `cost > 0 && effectiveKwh > 0`）：`cost / effectiveKwh`
3. 區間真實電耗（`idx > 0`）：
   - 若 `isSegmentReset === true` → `segmentStatus = 'reset'`（排除平均）
   - 否則 `deltaKm = curr.odometer - prev.odometer`、`consumedSoc = prev.endSoc - curr.startSoc`
   - `deltaKm <= 0` → `'invalid_odo'`；`consumedSoc <= 0` → `'invalid_soc'`
   - 皆大於 0 → `'valid'`，`consumedKwh = (consumedSoc / 100) * batteryCapacity`，`efficiencyKmPerKwh = deltaKm / consumedKwh`，`whPerKm = (consumedKwh * 1000) / deltaKm`。
4. 彙總總平均採 **距離加權平均**：`totalValidDeltaKm / totalValidConsumedKwh`，避免短距離異常樣本稀釋真實電耗；`avgCostPerKm = avgUnitPrice / avgEffKmPerKwh`。

### 4.2 耗材雙重倒數與保養自動回算（`src/domain/consumables.ts` + `src/db/repository.ts`）
- `evaluateConsumable` 分別計算里程進度與時間進度並取最大值 `rawPct`：
  - `overdue`：`rawPct >= 100` 或 `kmRem <= 0` 或 `daysRem <= 0`
  - `warning`：`rawPct >= warningThresholdPct`（預設 `85`）或 `kmRem <= 1000` 或 `daysRem <= 30`
  - 其餘為 `good`
- `computeConsumableLastState` 掃描該車剩餘 `maintenanceLogs` 中 `resetConsumables` 包含該耗材 ID 者，取 `date` 最新（同日取 `odometer` 最高）之紀錄；若無則安全回退至 `baselineKm` / `baselineDate`。

### 4.3 四輪調胎座標轉換（`src/domain/tires.ts` + `performTireRotation`）
| 模式 | 鍵名 | 交換結果（新 `FL / FR / RL / RR`） |
| :--- | :--- | :--- |
| 前後直調 | `rotate_front_rear` | `RL / RR / FL / FR` |
| 後驅交叉對調 | `rotate_rwd_cross` | `RL / RR / FR / FL`（後輪直上前、前輪交叉到後） |
| X 型全交叉 | `rotate_x_cross` | `RR / RL / FR / FL`（對角互換） |

`performTireRotation` 在單一 Dexie 讀寫交易中完成：(1) 寫入新 `tireHistory`、(2) 自動建立一筆分類為 `輪胎` 的 `maintenanceLogs`、(3) 若新里程較高則更新車輛總里程、(4) 呼叫 `recalculateConsumablesForVehicle` 重置輪胎對調倒數。

### 4.4 圖片壓縮與生命週期（`src/services/imageService.ts` + `src/hooks/usePhotoUrls.ts`）
- `compressImageFile`：透過 Canvas 將長邊等比縮至上限 `1600px`，優先編碼為 `image/webp`（品質 `0.8`），若瀏覽器不支援則回退 `image/jpeg`。
- `usePhotoUrls`：針對當前車輛 `photos` 陣列建立 `URL.createObjectURL(blob)` 映射表，並在相依更新或卸載時執行 `URL.revokeObjectURL` 避免記憶體洩漏。

### 4.5 雙向備份、CSV 匯出與舊版遷移（`src/services/backupService.ts`）
- **匯出 v4 ZIP（`EV_Garage_Backup_YYYY-MM-DD.zip`）**：
  - `ev_garage_backup_v4.json`（含 `schemaVersion: 4` 與全部 8 張資料表＋`photoMeta`）
  - 7 份 UTF-8 BOM（`\uFEFF`）CSV：`maintenance.csv`、`charging.csv`、`cleaning.csv`、`tires.csv`、`insurance.csv`、`claims.csv`、`roadside.csv`
  - `images/<photoId>.<ext>` 與 `attachments/<pdfId>.pdf`（皆以分塊 `blobToBase64` 寫入 JSZip，避開跨 realm Blob/ArrayBuffer 問題）
- **匯入還原（`inspectBackupFile` + `applyBackupImport`）**：
  - 自動識別 `v4-zip`、`v4-json`、`v3-zip`、`v3-json` 與原型 `ev_garage_backup.json`（`v2-legacy-json`，自動轉置為多車輛陣列並將內嵌 Base64 轉回 `Blob`）。
  - `overwrite`：清空 8 張業務表後完整寫入。
  - `merge`：重建 `vehicleId`、`consumableId`、`parentId` 與 `photoId`／`pdfId` 映射表後寫入，不覆蓋現有車庫。

---

## 5. CSS 設計系統、安全區域與列印規格

- **`tokens.css`**：以 `[data-theme="dark"]`（預設）與 `[data-theme="light"]` 定義全部色票、陰影、圓角與圖表變數；`useTheme.ts` 同步更新 `<meta name="theme-color">`（深色 `#0f172a`／淺色 `#ffffff`）。
- **`base.css`**：統一 `box-sizing`、字體與捲軸；使用 `overflow-x: clip` 防止橫向溢出並維持 iOS Safari `position: sticky`。
- **`components.css`**：
  - 響應式斷點：`480px`（精簡里程鈕文字）、`640px`（顯示桌面電池徽章與額外資訊）、`768px`（切換桌面頂部 Tabs 與手機底部固定導覽列）、`900px`（雙欄圖表）、`1024px`（4 欄 KPI 與 2:1 儀表板）。
  - 安全區域：`.app-header`（`standalone` 額外 `+6px`）、`.container`、`.mobile-nav`、`.modal-backdrop`／`.modal-panel`、`.onboarding-page` 皆處理 `env(safe-area-inset-*)`。
- **`print.css`**：`@media print` 強制 A4 `14mm` 邊界與白底高對比樣式，隱藏 `.no-print` / `.app-shell` / `.mobile-nav` / `.toast-stack`，並將 `PrintReportModal` 內容展開為多頁不截斷表格（`break-inside: avoid`）。

---

## 6. 測試、PWA 與 CI/CD 部署

- **Vitest 測試（`npm test`，共 6 檔 27 測項）**：
  - `src/domain/consumables.test.ts`：雙重倒數狀態門檻與保養回算／基準回退。
  - `src/domain/chargingAnalytics.test.ts`：`82.7 kWh` 真實電耗、充電損耗、`isSegmentReset`、不連續電量排除與驗證。
  - `src/domain/tires.test.ts`：3 種調胎模式座標與胎紋狀態分類。
  - `src/domain/insurance.test.ts`：45 天到期提醒、強制／任意軌道追蹤、歷史保單防誤報、一鍵續保草稿與年度保費彙總。
  - `src/domain/insuranceAiImport.test.ts`：AI Prompt 內容、Markdown fence 擷取、民國年轉西元年、千分位保費正規化、產險簡稱與缺漏欄位推算。
  - `src/services/backupService.test.ts`（`// @vitest-environment node`）：v4 ZIP＋5 份 UTF-8 BOM CSV＋原生 Blob 照片／PDF 往返、`merge`/`overwrite`、舊版 v3/v2 JSON 遷移、調胎保養刪除回算。
- **PWA（`vite-plugin-pwa`）**：`registerType: 'autoUpdate'`、`skipWaiting: true`、`clientsClaim: true`、`cleanupOutdatedCaches: true`，預快取 `**/*.{js,css,html,ico,png,svg,webmanifest}`。
- **GitHub Actions（`.github/workflows/deploy.yml`）**：push 至 `main` 或手動觸發時，以 Node 22 執行 `npm ci` → `npm run typecheck` → `npm test` → `VITE_BASE_PATH=/ev-garage/ npm run build`，再以 `actions/upload-pages-artifact@v3` 與 `actions/deploy-pages@v4` 部署至 GitHub Pages。
