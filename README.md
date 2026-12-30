# EV Garage 電車車況管家

專為台灣電動車主打造的 **本機優先 PWA（Local-First Progressive Web App）**，以單檔原型為基礎全面重構與擴充，支援多車輛車庫、大容量 IndexedDB 照片儲存、離線安裝與 100% 資料主權雙向備份。

## 核心特色

- **多車輛車庫與台灣電車範本**：內建 **LUXGEN n⁷ LR 長程版（82.7 kWh / CCS2 / 225/55 R18）**、n⁷ 標準版、Tesla Model Y/3、Hyundai IONIQ 5/6、Kia EV6、Toyota bZ4X、Volvo EX30、BMW iX1 等範本，可隨時切換與管理多台電動車。
- **車況儀表板（Dashboard）**：
  - 進行中充電即時橫幅計時、總里程快速更新、累計養車總花費、真實電耗與每公里電費 KPI。
  - **電動車耗材健康牆**：支援新增自訂耗材、調整里程／時間週期與警戒門檻，與保養紀錄連動並在編輯／刪除後自動回算。
  - **四輪胎紋圖與調胎歷史**：互動式 SVG 四輪圖、前後直調／後驅交叉／X 型全交叉三種調胎模式，完整保存量測與調胎歷史。
  - **近 6 個月養車花費摘要圖表**：整合保養維修、充電電費與清潔美容支出。
- **充電紀錄（Charging）**：
  - 支援兩段式「開始充電 → 補登結束」、直接補登完整紀錄、編輯／刪除與表單合理性驗證。
  - 改採 **「上次結束 % − 本次開始 %」** 推算真實區間電耗（`km/kWh` 與 `Wh/km`），提供 **漏記充電重置基準開關**、選填 **實充計費度數**（自動計算充電損耗 %）、**花費 NT$**（家充一鍵依預設電價試算）與充電站名稱。
  - 內嵌電耗趨勢折線圖與月度補電度數／電費長條圖。
- **清潔美容（Cleaning）**：
  - 自訂上方 3 張「距離上次天數」追蹤卡片、自訂一鍵組合、可增刪的自訂標籤晶片。
  - 支援花費、地點、藥水備註與最多 5 張自動壓縮成果照，以及關鍵字與標籤篩選。
- **保養與維修履歷（Maintenance）**：
  - 支援店家／原廠／DIY、連動多選耗材重置、最多 5 張工單照片、分類／年份／關鍵字篩選。
  - 內嵌分類花費佔比圓餅圖與年度支出長條圖。
- **資料主權與數位履歷（Settings）**：
  - **完整 ZIP 備份**：打包 `ev_garage_backup_v3.json`、四份 UTF-8 BOM CSV（`maintenance.csv`、`charging.csv`、`cleaning.csv`、`tires.csv`）與 `images/` 全部真實圖片檔。
  - **雙向匯入還原**：支援匯入 v3 `.zip`（含照片）並向下相容舊版原型 `ev_garage_backup.json`，匯入前可預覽並選擇「合併新增」或「覆蓋還原」。
  - **站內 A4 履歷預覽 / PDF 列印**：可自由勾選章節與是否附照片縮圖，輸出高對比 A4 報告。
  - 深色 / 淺色 / 跟隨系統主題切換。

## 本機開發與測試

```bash
npm install
npm run dev        # 啟動本機開發伺服器
npm run typecheck  # TypeScript 型別檢查
npm test           # 執行 Vitest 單元與整合測試
npm run build      # 建置正式版與 PWA Service Worker
```

## 手機安裝 PWA

1. 開啟部署後的 GitHub Pages 網址（例如 `https://<username>.github.io/ev-garage/`）。
2. **iOS Safari**：點選「分享」→「加入主畫面」。
3. **Android Chrome**：點選右上選單 →「安裝應用程式」／「加到主螢幕」。

## 技術架構

- **前端**：React 19 + TypeScript + Vite 8 + 模組化 Vanilla CSS 設計系統
- **儲存層**：Dexie.js（IndexedDB）分離式 `photos` Blob 表
- **圖表與工具**：Recharts、Lucide React、JSZip、`vite-plugin-pwa`
- **測試**：Vitest + `fake-indexeddb` + Testing Library

## 文件導覽

- [AI 交接指南（docs/HANDOFF.md）](./docs/HANDOFF.md)：專案背景、已確認設計決策、目前進度、避坑清單與接手 Checklist。
- [系統架構說明（docs/ARCHITECTURE.md）](./docs/ARCHITECTURE.md)：分層架構圖、目錄職責、IndexedDB Schema、核心演算法與 CI/CD 部署流程。

