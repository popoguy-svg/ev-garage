import { useEffect, useState } from 'react';
import { Trash2, Wrench } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { getTodayStr } from '../../domain/dateUtils';
import type { Consumable } from '../../domain/types';

interface ConsumableModalProps {
  open: boolean;
  vehicleId: string;
  currentOdometer: number;
  editingItem: Consumable | null;
  onClose: () => void;
  onSave: (item: Omit<Consumable, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }) => Promise<void>;
  onDelete?: (id: string) => void;
  onRecordMaintenance?: (consumableId: string) => void;
}

export function ConsumableModal({
  open,
  vehicleId,
  currentOdometer,
  editingItem,
  onClose,
  onSave,
  onDelete,
  onRecordMaintenance,
}: ConsumableModalProps) {
  const [name, setName] = useState('');
  const [intervalKm, setIntervalKm] = useState('10000');
  const [intervalMonths, setIntervalMonths] = useState('12');
  const [warningThresholdPct, setWarningThresholdPct] = useState('85');
  const [lastKm, setLastKm] = useState('0');
  const [lastDate, setLastDate] = useState(getTodayStr());
  const [notes, setNotes] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingItem) {
      setName(editingItem.name);
      setIntervalKm(String(editingItem.intervalKm));
      setIntervalMonths(String(editingItem.intervalMonths));
      setWarningThresholdPct(String(editingItem.warningThresholdPct));
      setLastKm(String(editingItem.lastKm));
      setLastDate(editingItem.lastDate);
      setNotes(editingItem.notes);
      setEnabled(editingItem.enabled);
    } else {
      setName('');
      setIntervalKm('10000');
      setIntervalMonths('12');
      setWarningThresholdPct('85');
      setLastKm(String(currentOdometer));
      setLastDate(getTodayStr());
      setNotes('');
      setEnabled(true);
    }
  }, [open, editingItem, currentOdometer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const km = Math.max(0, Math.round(Number(intervalKm) || 0));
    const months = Math.max(0, Math.round(Number(intervalMonths) || 0));
    if (!name.trim()) {
      setError('請輸入耗材名稱');
      return;
    }
    if (km === 0 && months === 0) {
      setError('里程週期與時間週期至少需設定一項大於 0');
      return;
    }

    const safeLastKm = Math.max(0, Math.round(Number(lastKm) || 0));
    const safeLastDate = lastDate || getTodayStr();

    await onSave({
      id: editingItem?.id,
      sortOrder: editingItem?.sortOrder,
      vehicleId,
      name: name.trim(),
      intervalKm: km,
      intervalMonths: months,
      warningThresholdPct: Math.min(99, Math.max(50, Math.round(Number(warningThresholdPct) || 85))),
      lastKm: safeLastKm,
      lastDate: safeLastDate,
      baselineKm: editingItem ? editingItem.baselineKm : safeLastKm,
      baselineDate: editingItem ? editingItem.baselineDate : safeLastDate,
      notes: notes.trim(),
      enabled,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? `耗材設定：${editingItem.name}` : '新增自訂耗材追蹤'}
    >
      {editingItem && onRecordMaintenance && (
        <div
          className="flex-between"
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--accent-cyan-soft)',
          }}
        >
          <div>
            <div className="text-sm font-bold">已完成這次保養或更換？</div>
            <div className="text-xs text-muted">直接預填保養表單並自動重置倒數</div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onClose();
              onRecordMaintenance(editingItem.id);
            }}
          >
            <Wrench size={14} />
            <span>記錄完成</span>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <label htmlFor="con-name" className="field-label">
            耗材名稱 *
          </label>
          <input
            id="con-name"
            type="text"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：冷卻液檢查、四輪定位、來令片"
            required
          />
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="con-km" className="field-label">
              里程週期 (km)
            </label>
            <input
              id="con-km"
              type="number"
              min="0"
              step="500"
              className="input tabular-nums"
              value={intervalKm}
              onChange={(e) => setIntervalKm(e.target.value)}
            />
            <span className="field-hint">填 0 表示不限里程</span>
          </div>
          <div className="field">
            <label htmlFor="con-months" className="field-label">
              時間週期 (個月)
            </label>
            <input
              id="con-months"
              type="number"
              min="0"
              className="input tabular-nums"
              value={intervalMonths}
              onChange={(e) => setIntervalMonths(e.target.value)}
            />
            <span className="field-hint">填 0 表示不限時間</span>
          </div>
          <div className="field">
            <label htmlFor="con-warn" className="field-label">
              警戒門檻 (%)
            </label>
            <input
              id="con-warn"
              type="number"
              min="50"
              max="99"
              className="input tabular-nums"
              value={warningThresholdPct}
              onChange={(e) => setWarningThresholdPct(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="con-last-km" className="field-label">
              上次保養里程 (km)
            </label>
            <input
              id="con-last-km"
              type="number"
              min="0"
              className="input tabular-nums"
              value={lastKm}
              onChange={(e) => setLastKm(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="con-last-date" className="field-label">
              上次保養日期
            </label>
            <input
              id="con-last-date"
              type="date"
              className="input"
              value={lastDate}
              onChange={(e) => setLastDate(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="con-notes" className="field-label">
            備註說明
          </label>
          <textarea
            id="con-notes"
            className="textarea"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="例如：原廠規格、料號或提醒事項"
          />
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>顯示於儀表板耗材健康牆</span>
        </label>

        {error && <span className="field-error">{error}</span>}

        <div className="flex-between" style={{ paddingTop: 6 }}>
          {editingItem && onDelete ? (
            <button
              type="button"
              className="btn btn-danger-soft btn-sm"
              onClick={() => onDelete(editingItem.id)}
            >
              <Trash2 size={14} />
              <span>刪除耗材</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex-row">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              儲存設定
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
