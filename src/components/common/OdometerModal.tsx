import { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { Modal } from './Modal';
import { getTodayStr } from '../../domain/dateUtils';

interface OdometerModalProps {
  open: boolean;
  currentOdometer: number;
  onClose: () => void;
  onSubmit: (odometer: number, date: string) => Promise<void>;
}

export function OdometerModal({
  open,
  currentOdometer,
  onClose,
  onSubmit,
}: OdometerModalProps) {
  const [value, setValue] = useState(String(currentOdometer));
  const [date, setDate] = useState(getTodayStr());
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setValue(String(currentOdometer));
      setDate(getTodayStr());
      setError('');
    }
  }, [open, currentOdometer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      setError('請輸入有效的總里程數');
      return;
    }
    await onSubmit(Math.round(num), date || getTodayStr());
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={
        <>
          <Gauge size={19} className="text-cyan" />
          <span>5 秒更新總里程</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <label htmlFor="odo-input" className="field-label">
            最新總里程數 (km)
          </label>
          <input
            id="odo-input"
            type="number"
            min={0}
            className="input input-lg tabular-nums"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            required
          />
          {error && <span className="field-error">{error}</span>}
        </div>
        <div className="field">
          <label htmlFor="odo-date" className="field-label">
            記錄日期
          </label>
          <input
            id="odo-date"
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            確認更新
          </button>
        </div>
      </form>
    </Modal>
  );
}
