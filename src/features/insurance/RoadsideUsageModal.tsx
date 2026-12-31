import { useEffect, useState } from 'react';
import { AlertTriangle, Truck } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { getNowLocalISO } from '../../domain/dateUtils';
import { ROADSIDE_REASON_PRESETS } from '../../domain/evPresets';
import type { EvaluatedRoadsideQuota } from '../../domain/insurance';
import type { RoadsideUsageRecord } from '../../domain/types';

interface RoadsideUsageModalProps {
  open: boolean;
  quota: EvaluatedRoadsideQuota | null;
  insurer: string;
  editingUsage?: RoadsideUsageRecord | null;
  onClose: () => void;
  onSubmit: (usage: Omit<RoadsideUsageRecord, 'id'>) => Promise<void>;
}

export function RoadsideUsageModal({
  open,
  quota,
  insurer,
  editingUsage,
  onClose,
  onSubmit,
}: RoadsideUsageModalProps) {
  const [date, setDate] = useState(getNowLocalISO());
  const [reason, setReason] = useState(ROADSIDE_REASON_PRESETS[0]);
  const [distanceKm, setDistanceKm] = useState('');
  const [cost, setCost] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingUsage) {
      setDate(editingUsage.date);
      setReason(editingUsage.reason);
      setDistanceKm(editingUsage.distanceKm !== null ? String(editingUsage.distanceKm) : '');
      setCost(editingUsage.cost !== null ? String(editingUsage.cost) : '');
      setLocation(editingUsage.location);
      setNotes(editingUsage.notes);
    } else {
      setDate(getNowLocalISO());
      setReason(ROADSIDE_REASON_PRESETS[0]);
      setDistanceKm('');
      setCost('');
      setLocation('');
      setNotes('');
    }
  }, [open, quota?.card.id, editingUsage]);

  if (!quota) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        date: date || getNowLocalISO(),
        reason: reason.trim() || '道路救援',
        distanceKm: distanceKm === '' ? null : Math.max(0, Number(distanceKm)),
        cost: cost === '' ? null : Math.max(0, Math.round(Number(cost))),
        location: location.trim(),
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <Truck size={19} className="text-cyan" />
          <span>{editingUsage ? '編輯道路救援使用紀錄' : '記錄道路救援使用'}</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="insurance-meta-row text-xs tabular-nums">
          <span><strong>{insurer}</strong> · {quota.card.label}</span>
          {quota.card.cardNumber && <span>卡號：{quota.card.cardNumber}</span>}
          <span>
            目前剩餘：<strong>{quota.remainingCount} / {quota.card.maxCount} 次</strong>
          </span>
        </div>

        {!editingUsage && quota.isInCooldown24h && (
          <div className="insurance-claims-box text-xs">
            <span className="flex-row text-amber font-bold" style={{ gap: 5 }}>
              <AlertTriangle size={14} />
              <span>
                24H 內限制提醒：距上次使用尚餘約 {quota.cooldownRemainingHours} 小時
              </span>
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              依多數產險道路救援條款，{quota.card.cooldownHours || 24} 小時內限免費服務一次，超過可能需自付費用（仍可記錄此次使用）。
            </span>
          </div>
        )}

        <div className="field">
          <label htmlFor="rsu-date" className="field-label">使用日期時間 *</label>
          <input
            id="rsu-date"
            type="datetime-local"
            className="input tabular-nums"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <span className="field-label">救援事由快選</span>
          <div className="chips-wrap">
            {ROADSIDE_REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`chip ${reason === preset ? 'selected' : ''}`}
                onClick={() => setReason(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            className="input"
            placeholder="或自行輸入事由"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ marginTop: 4 }}
          />
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="rsu-dist" className="field-label">拖吊公里數 (km)</label>
            <input
              id="rsu-dist"
              type="number"
              min="0"
              step="0.1"
              className="input tabular-nums"
              placeholder={quota.card.freeDistanceKm ? `免費 ${quota.card.freeDistanceKm} km` : '選填'}
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rsu-cost" className="field-label">核銷／自付費用 (NT$)</label>
            <input
              id="rsu-cost"
              type="number"
              min="0"
              step="1"
              className="input tabular-nums"
              placeholder={quota.card.limitPerUseAmount ? `上限 ${quota.card.limitPerUseAmount.toLocaleString('zh-TW')}` : '選填'}
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="rsu-loc" className="field-label">救援地點</label>
          <input
            id="rsu-loc"
            type="text"
            className="input"
            placeholder="例：國道一號南下 70k / 桃園中正路"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="rsu-notes" className="field-label">備註（報修管道／拖吊廠商）</label>
          <textarea
            id="rsu-notes"
            className="textarea"
            rows={2}
            placeholder="例：已撥打 0800 報修，拖至原廠服務廠"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving
              ? '儲存中...'
              : editingUsage
                ? '更新使用紀錄'
                : '確認記錄使用 (-1 次)'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
