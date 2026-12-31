import { Layers, RefreshCw, UploadCloud } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import type { InspectedBackup } from '../../services/backupService';

interface ImportPreviewModalProps {
  open: boolean;
  inspection: InspectedBackup | null;
  onClose: () => void;
  onApply: (mode: 'merge' | 'overwrite') => Promise<void>;
}

const FORMAT_LABELS: Record<InspectedBackup['sourceFormat'], string> = {
  'v4-zip': 'EV Garage v4 完整備份 ZIP（含保險、照片與 PDF）',
  'v4-json': 'EV Garage v4 JSON 備份（不含照片與 PDF 檔）',
  'v3-zip': 'EV Garage v3 備份 ZIP（自動升級相容）',
  'v3-json': 'EV Garage v3 JSON 備份（自動升級相容）',
  'v2-legacy-json': '舊版原型 ev_garage_backup.json（自動升級遷移）',
};

export function ImportPreviewModal({
  open,
  inspection,
  onClose,
  onApply,
}: ImportPreviewModalProps) {
  if (!inspection) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <UploadCloud size={20} className="text-cyan" />
          <span>預覽並確認還原備份</span>
        </>
      }
    >
      <div className="form-grid">
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-surface-muted)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <span className="badge badge-cyan" style={{ alignSelf: 'flex-start' }}>
            {FORMAT_LABELS[inspection.sourceFormat]}
          </span>
          {inspection.exportedAt && (
            <div className="text-xs text-muted tabular-nums">
              匯出時間：{inspection.exportedAt.replace('T', ' ').slice(0, 19)}
            </div>
          )}
          <div className="text-sm font-bold" style={{ marginTop: 4 }}>
            包含車輛：{inspection.vehicles.map((v) => `${v.name} (${v.batteryCapacity} kWh)`).join('、')}
          </div>
        </div>

        <div className="metrics-strip metrics-strip-4 tabular-nums">
          <div>
            <div className="metric-item-label">車輛數</div>
            <div className="metric-item-value">{inspection.summary.vehiclesCount}</div>
          </div>
          <div>
            <div className="metric-item-label">耗材項目</div>
            <div className="metric-item-value">{inspection.summary.consumablesCount}</div>
          </div>
          <div>
            <div className="metric-item-label">充電紀錄</div>
            <div className="metric-item-value">{inspection.summary.chargingCount}</div>
          </div>
          <div>
            <div className="metric-item-label">保養 / 清潔</div>
            <div className="metric-item-value">
              {inspection.summary.maintenanceCount} / {inspection.summary.cleaningCount}
            </div>
          </div>
          <div>
            <div className="metric-item-label">胎紋紀錄</div>
            <div className="metric-item-value">{inspection.summary.tireCount}</div>
          </div>
          <div>
            <div className="metric-item-label">保險保單</div>
            <div className="metric-item-value">{inspection.summary.insuranceCount}</div>
          </div>
          <div>
            <div className="metric-item-label">照片 / PDF 附件</div>
            <div className="metric-item-value">{inspection.summary.photosCount} 份</div>
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => onApply('merge')}
          >
            <Layers size={16} />
            <span>合併新增（保留現有車庫）</span>
          </button>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => onApply('overwrite')}
          >
            <RefreshCw size={16} />
            <span>覆蓋還原（取代全部資料）</span>
          </button>
        </div>
        <button type="button" className="btn btn-secondary btn-block" onClick={onClose}>
          取消匯入
        </button>
      </div>
    </Modal>
  );
}
