import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  CarFront,
  Download,
  FileText,
  FolderOpen,
  HardDrive,
  Monitor,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { getStorageStats, type StorageStats } from '../../db/repository';
import type { ChargingAnalyticsSummary } from '../../domain/chargingAnalytics';
import type { EvaluatedConsumable } from '../../domain/consumables';
import { CHARGE_PORTS } from '../../domain/evPresets';
import type {
  ChargePortType,
  CleaningLog,
  InsurancePolicy,
  MaintenanceLog,
  ThemeMode,
  TireRecord,
  Vehicle,
} from '../../domain/types';
import {
  applyBackupImport,
  exportBackupZip,
  inspectBackupFile,
  type InspectedBackup,
} from '../../services/backupService';
import { formatBytes } from '../../services/imageService';
import { ImportPreviewModal } from './ImportPreviewModal';
import { PrintReportModal } from './PrintReportModal';

interface SettingsTabProps {
  vehicles: Vehicle[];
  activeVehicle: Vehicle;
  evaluatedConsumables: EvaluatedConsumable[];
  tireHistory: TireRecord[];
  chargingAnalytics: ChargingAnalyticsSummary;
  maintenanceLogs: MaintenanceLog[];
  cleaningLogs: CleaningLog[];
  insurancePolicies: InsurancePolicy[];
  photoUrls: Record<string, string>;
  themeMode: ThemeMode;
  onSetThemeMode: (mode: ThemeMode) => Promise<void>;
  onUpdateVehicle: (patch: Partial<Omit<Vehicle, 'id' | 'createdAt'>>) => Promise<void>;
  onSwitchVehicle: (vehicleId: string) => Promise<void>;
  onAddVehicle: () => void;
  onDeleteVehicle: (vehicleId: string) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onClearAll: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function SettingsTab({
  vehicles,
  activeVehicle,
  evaluatedConsumables,
  tireHistory,
  chargingAnalytics,
  maintenanceLogs,
  cleaningLogs,
  insurancePolicies,
  photoUrls,
  themeMode,
  onSetThemeMode,
  onUpdateVehicle,
  onSwitchVehicle,
  onAddVehicle,
  onDeleteVehicle,
  onLoadDemo,
  onClearAll,
  onToast,
}: SettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(activeVehicle.name);
  const [nickname, setNickname] = useState(activeVehicle.nickname);
  const [plateNumber, setPlateNumber] = useState(activeVehicle.plateNumber);
  const [batteryCapacity, setBatteryCapacity] = useState(String(activeVehicle.batteryCapacity));
  const [chargePort, setChargePort] = useState<ChargePortType>(activeVehicle.chargePort);
  const [tireSpec, setTireSpec] = useState(activeVehicle.tireSpec);
  const [odometer, setOdometer] = useState(String(activeVehicle.odometer));
  const [purchaseDate, setPurchaseDate] = useState(activeVehicle.purchaseDate);
  const [homeTariff, setHomeTariff] = useState(String(activeVehicle.homeTariff));

  const [stats, setStats] = useState<StorageStats | null>(null);
  const [exporting, setExporting] = useState(false);
  const [inspection, setInspection] = useState<InspectedBackup | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [deleteVehicleId, setDeleteVehicleId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    setName(activeVehicle.name);
    setNickname(activeVehicle.nickname);
    setPlateNumber(activeVehicle.plateNumber);
    setBatteryCapacity(String(activeVehicle.batteryCapacity));
    setChargePort(activeVehicle.chargePort);
    setTireSpec(activeVehicle.tireSpec);
    setOdometer(String(activeVehicle.odometer));
    setPurchaseDate(activeVehicle.purchaseDate);
    setHomeTariff(String(activeVehicle.homeTariff));
  }, [activeVehicle]);

  useEffect(() => {
    getStorageStats().then(setStats).catch(() => {});
  }, [vehicles.length, maintenanceLogs.length, cleaningLogs.length, insurancePolicies.length, chargingAnalytics.count, tireHistory.length]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(batteryCapacity);
    if (!name.trim() || !Number.isFinite(cap) || cap <= 0) {
      onToast('請輸入有效的車型名稱與電池容量 (kWh)', 'error');
      return;
    }
    await onUpdateVehicle({
      name: name.trim(),
      nickname: nickname.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
      batteryCapacity: cap,
      chargePort,
      tireSpec: tireSpec.trim() || '225/55 R18',
      odometer: Math.max(0, Math.round(Number(odometer) || 0)),
      purchaseDate: purchaseDate || activeVehicle.purchaseDate,
      homeTariff: Math.max(0, Number(homeTariff) || 0),
    });
    onToast(`車輛設定已儲存（電池容量 ${cap} kWh 已即時套用）`);
  };

  const handleExportZip = async () => {
    setExporting(true);
    try {
      const filename = await exportBackupZip();
      onToast(`已下載完整備份：${filename}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '匯出失敗', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = await inspectBackupFile(file);
      setInspection(result);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '無法讀取備份檔案', 'error');
    }
  };

  const handleApplyImport = async (mode: 'merge' | 'overwrite') => {
    if (!inspection) return;
    try {
      await applyBackupImport(inspection, mode);
      setInspection(null);
      const nextStats = await getStorageStats();
      setStats(nextStats);
      onToast(mode === 'merge' ? '已合併新增備份車輛與紀錄' : '已覆蓋還原全部資料');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '還原失敗', 'error');
    }
  };

  return (
    <div className="tab-pane section-stack">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Settings size={22} className="text-cyan" />
            <span>車輛設定與資料主權備份</span>
          </h2>
          <p className="section-subtitle">
            所有資料與壓縮照片皆儲存於裝置 IndexedDB，支援離線操作與完整 ZIP 雙向備份
          </p>
        </div>
      </div>

      {/* Multi-vehicle Garage Management */}
      <div className="card form-grid" style={{ gap: 14 }}>
        <div className="flex-between flex-wrap">
          <h3 className="card-title">
            <CarFront size={18} className="text-cyan" />
            <span>我的車庫（{vehicles.length} 台）</span>
          </h3>
          <button type="button" id="btn-settings-add-vehicle" className="btn btn-primary btn-sm" onClick={onAddVehicle}>
            <Plus size={15} />
            <span>新增電動車</span>
          </button>
        </div>

        <div className="record-list" style={{ gap: 8 }}>
          {vehicles.map((v) => {
            const isActive = v.id === activeVehicle.id;
            return (
              <div
                key={v.id}
                className="flex-between flex-wrap"
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${isActive ? 'var(--accent-cyan-border)' : 'var(--border-default)'}`,
                  background: isActive ? 'var(--accent-cyan-soft)' : 'var(--bg-surface-muted)',
                }}
              >
                <div>
                  <div className="flex-row">
                    <strong className="text-sm">{v.name}</strong>
                    {isActive && <span className="badge badge-cyan">目前檢視</span>}
                  </div>
                  <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
                    {v.batteryCapacity} kWh · {v.chargePort} · {v.odometer.toLocaleString('zh-TW')} km
                    {v.plateNumber ? ` · ${v.plateNumber}` : ''}
                  </div>
                </div>
                <div className="flex-row">
                  {!isActive && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSwitchVehicle(v.id)}
                    >
                      切換
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-rose"
                    onClick={() => setDeleteVehicleId(v.id)}
                    aria-label={`刪除 ${v.name}`}
                  >
                    <Trash2 size={14} />
                    <span>刪除</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Vehicle Profile Form */}
      <form onSubmit={handleSaveProfile} className="card form-grid">
        <div className="flex-between flex-wrap">
          <h3 className="card-title">目前車輛詳細參數</h3>
          <span className="text-xs text-emerald font-bold">修改電池容量即時重算充電數據</span>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="set-name" className="field-label">車型名稱 *</label>
            <input id="set-name" type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="set-nickname" className="field-label">愛車暱稱</label>
            <input id="set-nickname" type="text" className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-plate" className="field-label">車牌號碼</label>
            <input id="set-plate" type="text" className="input" value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} />
          </div>
        </div>

        <div className="form-grid form-grid-4">
          <div className="field">
            <label htmlFor="set-cap" className="field-label">電池容量 (kWh) *</label>
            <input id="set-cap" type="number" step="0.1" min="1" max="300" className="input tabular-nums" value={batteryCapacity} onChange={(e) => setBatteryCapacity(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="set-port" className="field-label">快充規格</label>
            <select id="set-port" className="select" value={chargePort} onChange={(e) => setChargePort(e.target.value as ChargePortType)}>
              {CHARGE_PORTS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-tire" className="field-label">輪胎規格</label>
            <input id="set-tire" type="text" className="input" value={tireSpec} onChange={(e) => setTireSpec(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-tariff" className="field-label">預設家充電價 (NT$/度)</label>
            <input id="set-tariff" type="number" step="0.01" min="0" className="input tabular-nums" value={homeTariff} onChange={(e) => setHomeTariff(e.target.value)} />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="set-odo" className="field-label">目前總里程 (km)</label>
            <input id="set-odo" type="number" min="0" className="input tabular-nums" value={odometer} onChange={(e) => setOdometer(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-purchase" className="field-label">交車日期</label>
            <input id="set-purchase" type="date" className="input" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          </div>
        </div>

        <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary">
            儲存車輛設定
          </button>
        </div>
      </form>

      {/* Theme Mode Selector */}
      <div className="card flex-between flex-wrap">
        <div>
          <h3 className="card-title">介面外觀主題</h3>
          <p className="text-xs text-muted" style={{ marginTop: 3 }}>可手動切換深淺色，或自動跟隨作業系統偏好</p>
        </div>
        <div className="pill-tabs">
          <button type="button" className={`pill flex-row ${themeMode === 'dark' ? 'active' : ''}`} onClick={() => onSetThemeMode('dark')}>
            <Moon size={14} />
            <span>深色</span>
          </button>
          <button type="button" className={`pill flex-row ${themeMode === 'light' ? 'active' : ''}`} onClick={() => onSetThemeMode('light')}>
            <Sun size={14} />
            <span>淺色</span>
          </button>
          <button type="button" className={`pill flex-row ${themeMode === 'system' ? 'active' : ''}`} onClick={() => onSetThemeMode('system')}>
            <Monitor size={14} />
            <span>跟隨系統</span>
          </button>
        </div>
      </div>

      {/* Data Sovereignty Export / Import / Print */}
      <div className="settings-cards-grid">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="tracker-icon" style={{ marginBottom: 12 }}>
              <Archive size={20} />
            </div>
            <h3 className="card-title">下載完整備份 ZIP</h3>
            <p className="text-xs text-muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
              打包 ev_garage_backup_v4.json、七份 UTF-8 BOM CSV（含 claims.csv、roadside.csv）、images/ 照片與 attachments/ PDF 附件。
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-block" disabled={exporting} onClick={handleExportZip}>
            <Download size={16} />
            <span>{exporting ? '打包中...' : '下載完整備份 ZIP'}</span>
          </button>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="tracker-icon" style={{ marginBottom: 12, background: 'var(--status-info-bg)', color: 'var(--status-info-text)' }}>
              <UploadCloud size={20} />
            </div>
            <h3 className="card-title">匯入 ZIP / JSON 還原</h3>
            <p className="text-xs text-muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
              支援 v4/v3 完整 ZIP（含保險、照片與 PDF）與舊版原型 ev_garage_backup.json，匯入前可預覽並選擇「合併」或「覆蓋」。
            </p>
          </div>
          <div>
            <input ref={fileInputRef} type="file" accept=".zip,.json" style={{ display: 'none' }} onChange={handleImportFile} />
            <button type="button" className="btn btn-secondary btn-block" onClick={() => fileInputRef.current?.click()}>
              <FolderOpen size={16} />
              <span>選擇 ZIP 或 JSON</span>
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="tracker-icon" style={{ marginBottom: 12, background: 'var(--status-good-bg)', color: 'var(--status-good-text)' }}>
              <Printer size={20} />
            </div>
            <h3 className="card-title">數位養車履歷 / PDF</h3>
            <p className="text-xs text-muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
              開啟站內 A4 預覽視窗，自由勾選耗材、胎紋、充電、保養、清潔、保險與照片縮圖，一鍵列印或另存 PDF。
            </p>
          </div>
          <button
            type="button"
            id="btn-open-print-report"
            className="btn btn-emerald btn-block"
            onClick={() => setPrintOpen(true)}
          >
            <FileText size={16} />
            <span>預覽並列印 / 存 PDF</span>
          </button>
        </div>
      </div>

      {/* Storage Stats & Safety Tools */}
      <div className="card flex-between flex-wrap" style={{ gap: 14 }}>
        <div className="flex-row" style={{ gap: 10 }}>
          <HardDrive size={18} className="text-muted" />
          <div className="text-xs text-muted tabular-nums">
            {stats ? (
              <>
                本機已儲存：<strong>{stats.vehiclesCount}</strong> 台車 ·{' '}
                <strong>{stats.chargingCount}</strong> 充電 ·{' '}
                <strong>{stats.maintenanceCount}</strong> 保養 ·{' '}
                <strong>{stats.cleaningCount}</strong> 清潔 ·{' '}
                <strong>{stats.insuranceCount}</strong> 保險 ·{' '}
                <strong>{stats.photosCount}</strong> 份附件（{formatBytes(stats.photoBytes)}）
              </>
            ) : (
              '計算本機空間中...'
            )}
          </div>
        </div>
        <div className="flex-row flex-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadDemo}>
            <RotateCcw size={14} />
            <span>新增 n⁷ LR 範例車</span>
          </button>
          <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setConfirmClearAll(true)}>
            <Trash2 size={14} />
            <span>清空本機資料</span>
          </button>
        </div>
      </div>

      <ImportPreviewModal
        open={inspection !== null}
        inspection={inspection}
        onClose={() => setInspection(null)}
        onApply={handleApplyImport}
      />

      <PrintReportModal
        open={printOpen}
        vehicle={activeVehicle}
        evaluatedConsumables={evaluatedConsumables}
        tireHistory={tireHistory}
        chargingAnalytics={chargingAnalytics}
        maintenanceLogs={maintenanceLogs}
        cleaningLogs={cleaningLogs}
        insurancePolicies={insurancePolicies}
        photoUrls={photoUrls}
        onClose={() => setPrintOpen(false)}
      />

      <ConfirmModal
        open={deleteVehicleId !== null}
        title="確定刪除此輛電動車？"
        message="將一併刪除此車輛的所有耗材、充電、清潔、保養、胎紋歷史與照片附件，無法復原。"
        confirmLabel="確認刪除車輛"
        onCancel={() => setDeleteVehicleId(null)}
        onConfirm={async () => {
          if (deleteVehicleId) await onDeleteVehicle(deleteVehicleId);
          setDeleteVehicleId(null);
        }}
      />

      <ConfirmModal
        open={confirmClearAll}
        title="清空所有本機資料？"
        message="將清除全部車輛、所有紀錄與照片並回到初次引導畫面。建議先下載完整備份 ZIP。"
        confirmLabel="確定清空"
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={async () => {
          setConfirmClearAll(false);
          await onClearAll();
        }}
      />
    </div>
  );
}
