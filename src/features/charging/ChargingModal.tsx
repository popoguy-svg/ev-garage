import { useEffect, useState } from 'react';
import { BatteryCharging, Calculator } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { validateChargingInput } from '../../domain/chargingAnalytics';
import { CHARGER_TYPES } from '../../domain/evPresets';
import { getNowLocalISO } from '../../domain/dateUtils';
import type { ChargerType, ChargingLog, Vehicle } from '../../domain/types';

export type ChargingModalMode = 'start' | 'full' | 'edit';

interface ChargingModalProps {
  open: boolean;
  mode: ChargingModalMode;
  vehicle: Vehicle;
  editingLog: ChargingLog | null;
  onClose: () => void;
  onSave: (payload: Omit<ChargingLog, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => Promise<void>;
}

export function ChargingModal({
  open,
  mode,
  vehicle,
  editingLog,
  onClose,
  onSave,
}: ChargingModalProps) {
  const [startSoc, setStartSoc] = useState('');
  const [endSoc, setEndSoc] = useState('');
  const [odometer, setOdometer] = useState(String(vehicle.odometer));
  const [startTime, setStartTime] = useState(getNowLocalISO());
  const [endTime, setEndTime] = useState(getNowLocalISO());
  const [chargerType, setChargerType] = useState<ChargerType>('家充慢充');
  const [stationName, setStationName] = useState('');
  const [billedKwh, setBilledKwh] = useState('');
  const [cost, setCost] = useState('');
  const [isSegmentReset, setIsSegmentReset] = useState(false);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isFullOrCompleted =
    mode === 'full' || (mode === 'edit' && editingLog?.status === 'completed');

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (mode === 'edit' && editingLog) {
      setStartSoc(String(editingLog.startSoc));
      setEndSoc(editingLog.endSoc !== null ? String(editingLog.endSoc) : '');
      setOdometer(String(editingLog.odometer));
      setStartTime(editingLog.startTime);
      setEndTime(editingLog.endTime || getNowLocalISO());
      setChargerType(editingLog.chargerType);
      setStationName(editingLog.stationName || '');
      setBilledKwh(editingLog.billedKwh !== null ? String(editingLog.billedKwh) : '');
      setCost(editingLog.cost !== null ? String(editingLog.cost) : '');
      setIsSegmentReset(Boolean(editingLog.isSegmentReset));
      setNotes(editingLog.notes || '');
    } else {
      setStartSoc('');
      setEndSoc('');
      setOdometer(String(vehicle.odometer));
      setStartTime(getNowLocalISO());
      setEndTime(getNowLocalISO());
      setChargerType('家充慢充');
      setStationName('');
      setBilledKwh('');
      setCost('');
      setIsSegmentReset(false);
      setNotes('');
    }
  }, [open, mode, editingLog, vehicle.odometer]);

  const handleAutoCalcHomeCost = () => {
    const kwhInput = Number(billedKwh);
    let kwh = Number.isFinite(kwhInput) && kwhInput > 0 ? kwhInput : 0;
    if (kwh === 0) {
      const s = Number(startSoc);
      const e = Number(endSoc);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
        kwh = ((e - s) / 100) * vehicle.batteryCapacity;
      }
    }
    if (kwh > 0) {
      setCost(String(Math.round(kwh * vehicle.homeTariff)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const status: 'active' | 'completed' = isFullOrCompleted ? 'completed' : 'active';
    const parsedStartSoc = startSoc === '' ? NaN : Number(startSoc);
    const parsedEndSoc = isFullOrCompleted ? (endSoc === '' ? NaN : Number(endSoc)) : null;
    const parsedOdo = odometer === '' ? NaN : Number(odometer);
    const parsedBilled = billedKwh.trim() === '' ? null : Number(billedKwh);
    const parsedCost = cost.trim() === '' ? null : Number(cost);

    const validationErrors = validateChargingInput({
      status,
      startTime,
      endTime: isFullOrCompleted ? endTime : null,
      startSoc: parsedStartSoc,
      endSoc: parsedEndSoc,
      odometer: parsedOdo,
      billedKwh: parsedBilled,
      cost: parsedCost,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    await onSave({
      id: mode === 'edit' ? editingLog?.id : undefined,
      createdAt: mode === 'edit' ? editingLog?.createdAt : undefined,
      vehicleId: vehicle.id,
      status,
      startTime,
      endTime: isFullOrCompleted ? endTime : null,
      startSoc: Math.round(parsedStartSoc),
      endSoc: parsedEndSoc !== null ? Math.round(parsedEndSoc) : null,
      odometer: Math.round(parsedOdo),
      chargerType,
      stationName: stationName.trim(),
      billedKwh: parsedBilled !== null && Number.isFinite(parsedBilled) ? parsedBilled : null,
      cost: parsedCost !== null && Number.isFinite(parsedCost) ? Math.round(parsedCost) : null,
      isSegmentReset,
      notes: notes.trim(),
    });
    onClose();
  };

  const titleText =
    mode === 'edit'
      ? '編輯充電紀錄'
      : mode === 'full'
        ? '補登完整充電紀錄'
        : '開始充電紀錄';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <BatteryCharging size={20} className="text-emerald" />
          <span>{titleText}</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="chg-start-soc" className="field-label">起始電量 (%) *</label>
            <input
              id="chg-start-soc"
              type="number"
              min="0"
              max="100"
              className="input input-lg tabular-nums"
              value={startSoc}
              onChange={(e) => setStartSoc(e.target.value)}
              placeholder="例如：26"
            />
            {errors.startSoc && <span className="field-error">{errors.startSoc}</span>}
          </div>

          <div className="field">
            <label htmlFor="chg-odo" className="field-label">當下里程 (km) *</label>
            <input
              id="chg-odo"
              type="number"
              min="0"
              className="input input-lg tabular-nums"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
            />
            {errors.odometer && <span className="field-error">{errors.odometer}</span>}
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="chg-start-time" className="field-label">開始時間 *</label>
            <input
              id="chg-start-time"
              type="datetime-local"
              className="input"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            {errors.startTime && <span className="field-error">{errors.startTime}</span>}
          </div>

          {isFullOrCompleted ? (
            <div className="field">
              <label htmlFor="chg-end-time" className="field-label">結束時間 *</label>
              <input
                id="chg-end-time"
                type="datetime-local"
                className="input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
              {errors.endTime && <span className="field-error">{errors.endTime}</span>}
            </div>
          ) : (
            <div className="field">
              <label htmlFor="chg-type" className="field-label">充電類型</label>
              <select
                id="chg-type"
                className="select"
                value={chargerType}
                onChange={(e) => setChargerType(e.target.value as ChargerType)}
              >
                {CHARGER_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {isFullOrCompleted && (
          <>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label htmlFor="chg-end-soc" className="field-label">結束電量 (%) *</label>
                <input
                  id="chg-end-soc"
                  type="number"
                  min="0"
                  max="100"
                  className="input input-lg tabular-nums"
                  value={endSoc}
                  onChange={(e) => setEndSoc(e.target.value)}
                  placeholder="例如：80"
                />
                {errors.endSoc && <span className="field-error">{errors.endSoc}</span>}
              </div>

              <div className="field">
                <label htmlFor="chg-type-full" className="field-label">充電類型</label>
                <select
                  id="chg-type-full"
                  className="select"
                  value={chargerType}
                  onChange={(e) => setChargerType(e.target.value as ChargerType)}
                >
                  {CHARGER_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="field">
                <label htmlFor="chg-billed" className="field-label">實際計費度數 (kWh, 選填)</label>
                <input
                  id="chg-billed"
                  type="number"
                  step="0.1"
                  min="0"
                  className="input tabular-nums"
                  value={billedKwh}
                  onChange={(e) => setBilledKwh(e.target.value)}
                  placeholder="未填則依 SoC 推估"
                />
                {errors.billedKwh && <span className="field-error">{errors.billedKwh}</span>}
              </div>

              <div className="field">
                <div className="flex-between">
                  <label htmlFor="chg-cost" className="field-label">充電花費 (NT$, 選填)</label>
                  {chargerType === '家充慢充' && (
                    <button
                      type="button"
                      className="text-xs text-cyan font-bold flex-row"
                      style={{ gap: 3 }}
                      onClick={handleAutoCalcHomeCost}
                    >
                      <Calculator size={12} />
                      <span>依 NT${vehicle.homeTariff} 試算</span>
                    </button>
                  )}
                </div>
                <input
                  id="chg-cost"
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
          </>
        )}

        <div className="field">
          <label htmlFor="chg-station" className="field-label">充電站 / 地點 (選填)</label>
          <input
            id="chg-station"
            type="text"
            className="input"
            value={stationName}
            onChange={(e) => setStationName(e.target.value)}
            placeholder="例如：自宅壁掛 / U-POWER 桃園站"
          />
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={isSegmentReset}
            onChange={(e) => setIsSegmentReset(e.target.checked)}
          />
          <span>中間曾漏記充電（以此筆重置區間電耗基準，避免誤差）</span>
        </label>

        <div className="field">
          <label htmlFor="chg-notes" className="field-label">備註 (選填)</label>
          <input
            id="chg-notes"
            type="text"
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="例如：離峰電價慢充 / 高速路段為主"
          />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" id="btn-save-charging" className="btn btn-emerald">
            儲存紀錄
          </button>
        </div>
      </form>
    </Modal>
  );
}
