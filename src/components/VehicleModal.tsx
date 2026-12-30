import { useEffect, useState } from 'react';
import { CarFront } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { CHARGE_PORTS, TAIWAN_EV_PRESETS } from '../domain/evPresets';
import { getTodayStr } from '../domain/dateUtils';
import type { ChargePortType, EvPreset, Vehicle } from '../domain/types';

export interface VehicleFormValues {
  name: string;
  nickname: string;
  plateNumber: string;
  batteryCapacity: number;
  chargePort: ChargePortType;
  tireSpec: string;
  odometer: number;
  purchaseDate: string;
  homeTariff: number;
}

interface VehicleModalProps {
  open: boolean;
  editingVehicle?: Vehicle | null;
  onClose: () => void;
  onSubmit: (values: VehicleFormValues) => Promise<void>;
}

export function VehicleModal({ open, editingVehicle, onClose, onSubmit }: VehicleModalProps) {
  const [name, setName] = useState('LUXGEN n⁷ LR 長程版');
  const [nickname, setNickname] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [batteryCapacity, setBatteryCapacity] = useState('82.7');
  const [chargePort, setChargePort] = useState<ChargePortType>('CCS2');
  const [tireSpec, setTireSpec] = useState('225/55 R18');
  const [odometer, setOdometer] = useState('0');
  const [purchaseDate, setPurchaseDate] = useState(getTodayStr());
  const [homeTariff, setHomeTariff] = useState('2.18');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingVehicle) {
      setName(editingVehicle.name);
      setNickname(editingVehicle.nickname);
      setPlateNumber(editingVehicle.plateNumber);
      setBatteryCapacity(String(editingVehicle.batteryCapacity));
      setChargePort(editingVehicle.chargePort);
      setTireSpec(editingVehicle.tireSpec);
      setOdometer(String(editingVehicle.odometer));
      setPurchaseDate(editingVehicle.purchaseDate);
      setHomeTariff(String(editingVehicle.homeTariff));
    } else {
      setName('LUXGEN n⁷ LR 長程版');
      setNickname('');
      setPlateNumber('');
      setBatteryCapacity('82.7');
      setChargePort('CCS2');
      setTireSpec('225/55 R18');
      setOdometer('0');
      setPurchaseDate(getTodayStr());
      setHomeTariff('2.18');
    }
  }, [open, editingVehicle]);

  const applyPreset = (preset: EvPreset) => {
    setName(preset.name);
    setBatteryCapacity(String(preset.batteryCapacity));
    setChargePort(preset.chargePort);
    setTireSpec(preset.tireSpec);
    setHomeTariff(String(preset.homeTariff));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(batteryCapacity);
    const odo = Number(odometer);
    const tariff = Number(homeTariff);

    if (!name.trim()) {
      setError('請輸入車型名稱');
      return;
    }
    if (!Number.isFinite(cap) || cap <= 0 || cap > 300) {
      setError('請輸入有效的電池容量（1 ~ 300 kWh）');
      return;
    }
    if (!Number.isFinite(odo) || odo < 0) {
      setError('里程不可為負數');
      return;
    }

    await onSubmit({
      name: name.trim(),
      nickname: nickname.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
      batteryCapacity: cap,
      chargePort,
      tireSpec: tireSpec.trim() || '225/55 R18',
      odometer: Math.round(odo),
      purchaseDate: purchaseDate || getTodayStr(),
      homeTariff: Number.isFinite(tariff) && tariff >= 0 ? tariff : 2.18,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={
        <>
          <CarFront size={20} className="text-cyan" />
          <span>{editingVehicle ? '編輯車輛資料' : '新增電動車'}</span>
        </>
      }
    >
      {!editingVehicle && (
        <div className="field">
          <span className="field-label">快速帶入台灣常見車型範本</span>
          <div className="chips-wrap" style={{ maxHeight: 120, overflowY: 'auto' }}>
            {TAIWAN_EV_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`chip ${name === p.name ? 'active' : ''}`}
                style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                onClick={() => applyPreset(p)}
              >
                {p.featured ? '★ ' : ''}
                {p.name}（{p.batteryCapacity} kWh）
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="veh-name" className="field-label">
              車型名稱 *
            </label>
            <input
              id="veh-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：LUXGEN n⁷ LR 5人亮點版"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="veh-nickname" className="field-label">
              愛車暱稱
            </label>
            <input
              id="veh-nickname"
              type="text"
              className="input"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="例如：星曜灰長程"
            />
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="veh-cap" className="field-label">
              電池容量 (kWh) *
            </label>
            <input
              id="veh-cap"
              type="number"
              step="0.1"
              min="1"
              max="300"
              className="input tabular-nums"
              value={batteryCapacity}
              onChange={(e) => setBatteryCapacity(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="veh-port" className="field-label">
              快充規格
            </label>
            <select
              id="veh-port"
              className="select"
              value={chargePort}
              onChange={(e) => setChargePort(e.target.value as ChargePortType)}
            >
              {CHARGE_PORTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="veh-plate" className="field-label">
              車牌號碼
            </label>
            <input
              id="veh-plate"
              type="text"
              className="input"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="例如：EAB-7788"
            />
          </div>
        </div>

        <div className="form-grid form-grid-4">
          <div className="field">
            <label htmlFor="veh-odo" className="field-label">
              目前里程 (km)
            </label>
            <input
              id="veh-odo"
              type="number"
              min="0"
              className="input tabular-nums"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="veh-date" className="field-label">
              交車日期
            </label>
            <input
              id="veh-date"
              type="date"
              className="input"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="veh-tire" className="field-label">
              輪胎規格
            </label>
            <input
              id="veh-tire"
              type="text"
              className="input"
              value={tireSpec}
              onChange={(e) => setTireSpec(e.target.value)}
              placeholder="225/55 R18"
            />
          </div>
          <div className="field">
            <label htmlFor="veh-tariff" className="field-label">
              預設家充電價 (NT$/度)
            </label>
            <input
              id="veh-tariff"
              type="number"
              step="0.01"
              min="0"
              className="input tabular-nums"
              value={homeTariff}
              onChange={(e) => setHomeTariff(e.target.value)}
            />
          </div>
        </div>

        {error && <span className="field-error">{error}</span>}

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" id="btn-save-vehicle" className="btn btn-primary">
            {editingVehicle ? '儲存修改' : '建立車輛'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
