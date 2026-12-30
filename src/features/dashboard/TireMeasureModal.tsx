import { useEffect, useState } from 'react';
import { Disc } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { getTodayStr } from '../../domain/dateUtils';
import type { TireDepths, TireEventType } from '../../domain/types';

interface TireMeasureModalProps {
  open: boolean;
  currentDepths: TireDepths;
  currentOdometer: number;
  onClose: () => void;
  onSubmit: (params: {
    depths: TireDepths;
    odometer: number;
    date: string;
    eventType: TireEventType;
    notes: string;
  }) => Promise<void>;
}

export function TireMeasureModal({
  open,
  currentDepths,
  currentOdometer,
  onClose,
  onSubmit,
}: TireMeasureModalProps) {
  const [fl, setFl] = useState(String(currentDepths.fl));
  const [fr, setFr] = useState(String(currentDepths.fr));
  const [rl, setRl] = useState(String(currentDepths.rl));
  const [rr, setRr] = useState(String(currentDepths.rr));
  const [date, setDate] = useState(getTodayStr());
  const [odometer, setOdometer] = useState(String(currentOdometer));
  const [eventType, setEventType] = useState<TireEventType>('measure');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setFl(String(currentDepths.fl));
    setFr(String(currentDepths.fr));
    setRl(String(currentDepths.rl));
    setRr(String(currentDepths.rr));
    setDate(getTodayStr());
    setOdometer(String(currentOdometer));
    setEventType('measure');
    setNotes('');
  }, [open, currentDepths, currentOdometer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      depths: {
        fl: Math.max(0, Math.min(15, Number(fl) || 0)),
        fr: Math.max(0, Math.min(15, Number(fr) || 0)),
        rl: Math.max(0, Math.min(15, Number(rl) || 0)),
        rr: Math.max(0, Math.min(15, Number(rr) || 0)),
      },
      odometer: Math.max(0, Math.round(Number(odometer) || 0)),
      date: date || getTodayStr(),
      eventType,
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
          <Disc size={19} className="text-cyan" />
          <span>更新四輪胎紋深度 (mm)</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="tire-fl" className="field-label">左前輪 (FL)</label>
            <input id="tire-fl" type="number" step="0.1" min="0" max="15" className="input input-lg tabular-nums" value={fl} onChange={(e) => setFl(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="tire-fr" className="field-label">右前輪 (FR)</label>
            <input id="tire-fr" type="number" step="0.1" min="0" max="15" className="input input-lg tabular-nums" value={fr} onChange={(e) => setFr(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="tire-rl" className="field-label">左後輪 (RL)</label>
            <input id="tire-rl" type="number" step="0.1" min="0" max="15" className="input input-lg tabular-nums" value={rl} onChange={(e) => setRl(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="tire-rr" className="field-label">右後輪 (RR)</label>
            <input id="tire-rr" type="number" step="0.1" min="0" max="15" className="input input-lg tabular-nums" value={rr} onChange={(e) => setRr(e.target.value)} required />
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="tire-date" className="field-label">量測日期</label>
            <input id="tire-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="tire-odo" className="field-label">當時里程 (km)</label>
            <input id="tire-odo" type="number" min="0" className="input tabular-nums" value={odometer} onChange={(e) => setOdometer(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="tire-event" className="field-label">事件類型</label>
            <select id="tire-event" className="select" value={eventType} onChange={(e) => setEventType(e.target.value as TireEventType)}>
              <option value="measure">定期量測</option>
              <option value="replace">更換新胎</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="tire-notes" className="field-label">備註（例如胎壓、輪胎品牌型號）</label>
          <input id="tire-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="選填" />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>取消</button>
          <button type="submit" className="btn btn-primary">儲存並寫入歷史</button>
        </div>
      </form>
    </Modal>
  );
}
