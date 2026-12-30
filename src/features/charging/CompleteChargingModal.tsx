import { useEffect, useState } from 'react';
import { Calculator, CheckCircle2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { validateChargingInput } from '../../domain/chargingAnalytics';
import { formatDateTimeDisplay, getNowLocalISO } from '../../domain/dateUtils';
import type { ChargingLog, Vehicle } from '../../domain/types';

interface CompleteChargingModalProps {
  open: boolean;
  session: ChargingLog | null;
  vehicle: Vehicle;
  onClose: () => void;
  onComplete: (updated: ChargingLog) => Promise<void>;
}

export function CompleteChargingModal({
  open,
  session,
  vehicle,
  onClose,
  onComplete,
}: CompleteChargingModalProps) {
  const [endSoc, setEndSoc] = useState('');
  const [endTime, setEndTime] = useState(getNowLocalISO());
  const [billedKwh, setBilledKwh] = useState('');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open || !session) return;
    setErrors({});
    setEndSoc(String(Math.min(100, Math.max(session.startSoc + 10, 80))));
    const nowStr = getNowLocalISO();
    const startMs = new Date(session.startTime).getTime();
    const nowMs = new Date(nowStr).getTime();
    if (nowMs <= startMs) {
      const bumped = new Date(startMs + 60_000);
      const pad = (n: number) => String(n).padStart(2, '0');
      setEndTime(
        `${bumped.getFullYear()}-${pad(bumped.getMonth() + 1)}-${pad(bumped.getDate())}T${pad(bumped.getHours())}:${pad(bumped.getMinutes())}`,
      );
    } else {
      setEndTime(nowStr);
    }
    setBilledKwh('');
    setCost('');
    setNotes(session.notes || '');
  }, [open, session]);

  if (!session) return null;

  const handleCalcCost = () => {
    const k = Number(billedKwh);
    let kwh = Number.isFinite(k) && k > 0 ? k : 0;
    if (kwh === 0) {
      const e = Number(endSoc);
      if (Number.isFinite(e) && e > session.startSoc) {
        kwh = ((e - session.startSoc) / 100) * vehicle.batteryCapacity;
      }
    }
    if (kwh > 0) setCost(String(Math.round(kwh * vehicle.homeTariff)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEndSoc = endSoc === '' ? NaN : Number(endSoc);
    const parsedBilled = billedKwh.trim() === '' ? null : Number(billedKwh);
    const parsedCost = cost.trim() === '' ? null : Number(cost);

    const validationErrors = validateChargingInput({
      status: 'completed',
      startTime: session.startTime,
      endTime,
      startSoc: session.startSoc,
      endSoc: parsedEndSoc,
      odometer: session.odometer,
      billedKwh: parsedBilled,
      cost: parsedCost,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    await onComplete({
      ...session,
      status: 'completed',
      endSoc: Math.round(parsedEndSoc),
      endTime,
      billedKwh: parsedBilled,
      cost: parsedCost !== null ? Math.round(parsedCost) : null,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <CheckCircle2 size={20} className="text-emerald" />
          <span>結束充電並補登資料</span>
        </>
      }
    >
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-surface-muted)',
          fontSize: '0.8125rem',
        }}
        className="tabular-nums"
      >
        起始電量：<strong>{session.startSoc}%</strong> · 開始時間：
        {formatDateTimeDisplay(session.startTime)} · {session.chargerType}
      </div>

      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="comp-end-soc" className="field-label">結束電量 (%) *</label>
            <input
              id="comp-end-soc"
              type="number"
              min="0"
              max="100"
              className="input input-lg tabular-nums"
              value={endSoc}
              onChange={(e) => setEndSoc(e.target.value)}
            />
            {errors.endSoc && <span className="field-error">{errors.endSoc}</span>}
          </div>
          <div className="field">
            <label htmlFor="comp-end-time" className="field-label">結束時間 *</label>
            <input
              id="comp-end-time"
              type="datetime-local"
              className="input"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
            {errors.endTime && <span className="field-error">{errors.endTime}</span>}
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="comp-billed" className="field-label">實充度數 (kWh, 選填)</label>
            <input
              id="comp-billed"
              type="number"
              step="0.1"
              min="0"
              className="input tabular-nums"
              value={billedKwh}
              onChange={(e) => setBilledKwh(e.target.value)}
              placeholder="選填"
            />
            {errors.billedKwh && <span className="field-error">{errors.billedKwh}</span>}
          </div>
          <div className="field">
            <div className="flex-between">
              <label htmlFor="comp-cost" className="field-label">花費 (NT$, 選填)</label>
              {session.chargerType === '家充慢充' && (
                <button
                  type="button"
                  className="text-xs text-cyan font-bold flex-row"
                  style={{ gap: 3 }}
                  onClick={handleCalcCost}
                >
                  <Calculator size={12} />
                  <span>試算</span>
                </button>
              )}
            </div>
            <input
              id="comp-cost"
              type="number"
              min="0"
              className="input tabular-nums"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0"
            />
            {errors.cost && <span className="field-error">{errors.cost}</span>}
          </div>
        </div>

        <div className="field">
          <label htmlFor="comp-notes" className="field-label">補充備註</label>
          <input
            id="comp-notes"
            type="text"
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="選填"
          />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" id="btn-confirm-complete-charging" className="btn btn-emerald">
            完成充電
          </button>
        </div>
      </form>
    </Modal>
  );
}
