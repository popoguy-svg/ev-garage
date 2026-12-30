import { useEffect, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { getTodayStr } from '../../domain/dateUtils';
import {
  rotateTires,
  TIRE_ROTATION_OPTIONS,
  type TireRotationMode,
} from '../../domain/tires';
import type { TireDepths } from '../../domain/types';

interface TireRotateModalProps {
  open: boolean;
  currentDepths: TireDepths;
  currentOdometer: number;
  onClose: () => void;
  onSubmit: (params: {
    mode: TireRotationMode;
    date: string;
    odometer: number;
    cost: number;
    shop: string;
    notes: string;
  }) => Promise<void>;
}

export function TireRotateModal({
  open,
  currentDepths,
  currentOdometer,
  onClose,
  onSubmit,
}: TireRotateModalProps) {
  const [mode, setMode] = useState<TireRotationMode>('rotate_front_rear');
  const [date, setDate] = useState(getTodayStr());
  const [odometer, setOdometer] = useState(String(currentOdometer));
  const [cost, setCost] = useState('0');
  const [shop, setShop] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode('rotate_front_rear');
    setDate(getTodayStr());
    setOdometer(String(currentOdometer));
    setCost('0');
    setShop('');
    setNotes('');
  }, [open, currentOdometer]);

  const preview = rotateTires(currentDepths, mode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      mode,
      date: date || getTodayStr(),
      odometer: Math.max(0, Math.round(Number(odometer) || 0)),
      cost: Math.max(0, Math.round(Number(cost) || 0)),
      shop,
      notes,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <ArrowUpDown size={19} className="text-cyan" />
          <span>執行四輪調胎</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <span className="field-label">選擇調胎模式</span>
          <div className="form-grid" style={{ gap: 8 }}>
            {TIRE_ROTATION_OPTIONS.map((opt) => {
              const selected = mode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  className="card"
                  style={{
                    padding: '10px 12px',
                    textAlign: 'left',
                    borderColor: selected ? 'var(--accent-cyan)' : 'var(--border-default)',
                    background: selected ? 'var(--accent-cyan-soft)' : 'var(--bg-input)',
                  }}
                  onClick={() => setMode(opt.mode)}
                >
                  <div className="text-sm font-bold">{opt.title}</div>
                  <div className="text-xs text-muted" style={{ marginTop: 2 }}>{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-surface-muted)',
            fontSize: '0.78125rem',
          }}
          className="tabular-nums"
        >
          <div className="text-muted" style={{ marginBottom: 4 }}>對調後胎紋預覽 (mm)：</div>
          <div>
            FL <strong>{currentDepths.fl.toFixed(1)}</strong> → <strong className="text-cyan">{preview.fl.toFixed(1)}</strong>　·　
            FR <strong>{currentDepths.fr.toFixed(1)}</strong> → <strong className="text-cyan">{preview.fr.toFixed(1)}</strong>
          </div>
          <div>
            RL <strong>{currentDepths.rl.toFixed(1)}</strong> → <strong className="text-cyan">{preview.rl.toFixed(1)}</strong>　·　
            RR <strong>{currentDepths.rr.toFixed(1)}</strong> → <strong className="text-cyan">{preview.rr.toFixed(1)}</strong>
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="rot-date" className="field-label">日期</label>
            <input id="rot-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="rot-odo" className="field-label">當時里程 (km)</label>
            <input id="rot-odo" type="number" min="0" className="input tabular-nums" value={odometer} onChange={(e) => setOdometer(e.target.value)} required />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="rot-cost" className="field-label">調胎費用 (NT$)</label>
            <input id="rot-cost" type="number" min="0" className="input tabular-nums" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rot-shop" className="field-label">店家 / 原廠</label>
            <input id="rot-shop" type="text" className="input" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="例如：專業輪胎行 / 原廠" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="rot-notes" className="field-label">備註</label>
          <input id="rot-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="例如：含動平衡、胎壓設定 40 psi" />
        </div>

        <p className="field-hint">確認後將同步寫入胎紋歷史、新增一筆「輪胎」保養紀錄並自動重置「輪胎對調」倒數。</p>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>取消</button>
          <button type="submit" className="btn btn-primary">確認執行對調</button>
        </div>
      </form>
    </Modal>
  );
}
