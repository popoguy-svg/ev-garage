import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { PhotoUploader, type StagedPhoto } from '../../components/common/PhotoUploader';
import type { NewPhotoInput } from '../../db/repository';
import { getTodayStr } from '../../domain/dateUtils';
import { MAINTENANCE_CATEGORIES } from '../../domain/evPresets';
import type { Consumable, MaintenanceCategory, MaintenanceLog } from '../../domain/types';

export interface MaintenancePrefillDraft {
  date: string;
  category: MaintenanceCategory;
  title: string;
  cost: number;
  shop: string;
  notes: string;
}

interface MaintenanceModalProps {
  open: boolean;
  vehicleId: string;
  currentOdometer: number;
  consumables: Consumable[];
  editingLog: MaintenanceLog | null;
  preselectConsumableId: string | null;
  prefillDraft?: MaintenancePrefillDraft | null;
  photoUrls: Record<string, string>;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    createdAt?: string;
    vehicleId: string;
    date: string;
    odometer: number;
    category: MaintenanceCategory;
    title: string;
    cost: number;
    shop: string;
    resetConsumables: string[];
    notes: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
  }) => Promise<void>;
  onPreviewPhotos: (urls: string[], idx: number, title: string) => void;
  onError: (msg: string) => void;
}

export function MaintenanceModal({
  open,
  vehicleId,
  currentOdometer,
  consumables,
  editingLog,
  preselectConsumableId,
  prefillDraft,
  photoUrls,
  onClose,
  onSave,
  onPreviewPhotos,
  onError,
}: MaintenanceModalProps) {
  const [date, setDate] = useState(getTodayStr());
  const [odometer, setOdometer] = useState(String(currentOdometer));
  const [category, setCategory] = useState<MaintenanceCategory>('定期保養');
  const [cost, setCost] = useState('0');
  const [title, setTitle] = useState('');
  const [shop, setShop] = useState('');
  const [notes, setNotes] = useState('');
  const [resetIds, setResetIds] = useState<Set<string>>(new Set());
  const [keptPhotoIds, setKeptPhotoIds] = useState<string[]>([]);
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setStagedPhotos([]);
    if (editingLog) {
      setDate(editingLog.date);
      setOdometer(String(editingLog.odometer));
      setCategory(editingLog.category);
      setCost(String(editingLog.cost));
      setTitle(editingLog.title);
      setShop(editingLog.shop || '');
      setNotes(editingLog.notes || '');
      setResetIds(new Set(editingLog.resetConsumables || []));
      setKeptPhotoIds([...(editingLog.photoIds || [])]);
    } else if (prefillDraft) {
      setDate(prefillDraft.date || getTodayStr());
      setOdometer(String(currentOdometer));
      setCategory(prefillDraft.category);
      setCost(String(prefillDraft.cost));
      setTitle(prefillDraft.title);
      setShop(prefillDraft.shop);
      setNotes(prefillDraft.notes);
      setResetIds(new Set());
      setKeptPhotoIds([]);
    } else {
      setDate(getTodayStr());
      setOdometer(String(currentOdometer));
      setCategory('定期保養');
      setCost('0');
      setShop('');
      setNotes('');
      setKeptPhotoIds([]);
      if (preselectConsumableId) {
        setResetIds(new Set([preselectConsumableId]));
        const found = consumables.find((c) => c.id === preselectConsumableId);
        setTitle(found ? `完成「${found.name}」保養 / 更換` : '');
      } else {
        setResetIds(new Set());
        setTitle('');
      }
    }
  }, [open, editingLog, preselectConsumableId, prefillDraft, currentOdometer, consumables]);

  const cleanupStaged = () => {
    stagedPhotos.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStagedPhotos([]);
  };

  const toggleReset = (id: string) => {
    setResetIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('請輸入項目標題');
      return;
    }
    const odoNum = Number(odometer);
    const costNum = Number(cost);
    if (!Number.isFinite(odoNum) || odoNum < 0) {
      setError('請輸入有效里程');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      setError('費用不可為負數');
      return;
    }

    await onSave({
      id: editingLog?.id,
      createdAt: editingLog?.createdAt,
      vehicleId,
      date: date || getTodayStr(),
      odometer: Math.round(odoNum),
      category,
      title: title.trim(),
      cost: Math.round(costNum),
      shop: shop.trim(),
      resetConsumables: Array.from(resetIds),
      notes: notes.trim(),
      keptPhotoIds,
      newPhotos: stagedPhotos.map((s) => s.data),
    });
    cleanupStaged();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        cleanupStaged();
        onClose();
      }}
      size="lg"
      title={
        <>
          <Wrench size={19} className="text-cyan" />
          <span>{editingLog ? '編輯保養 / 維修紀錄' : '新增保養 / 維修紀錄'}</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="mnt-date" className="field-label">日期 *</label>
            <input id="mnt-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="mnt-odo" className="field-label">當時里程 (km) *</label>
            <input id="mnt-odo" type="number" min="0" className="input tabular-nums" value={odometer} onChange={(e) => setOdometer(e.target.value)} required />
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="mnt-cat" className="field-label">分類 *</label>
            <select
              id="mnt-cat"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as MaintenanceCategory)}
            >
              {MAINTENANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="mnt-cost" className="field-label">費用 (NT$) *</label>
            <input id="mnt-cost" type="number" min="0" className="input tabular-nums" value={cost} onChange={(e) => setCost(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="mnt-shop" className="field-label">店家 / 原廠 / DIY</label>
            <input id="mnt-shop" type="text" className="input" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="例如：原廠服務廠 / DIY" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="mnt-title" className="field-label">項目標題 *</label>
          <input id="mnt-title" type="text" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：20,000 公里定期保養" required />
        </div>

        {consumables.length > 0 && (
          <div className="field">
            <span className="field-label">連動重置儀表板耗材（可多選，刪除或編輯紀錄會自動回算）</span>
            <div className="chips-wrap">
              {consumables.map((c) => {
                const active = resetIds.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ fontSize: '0.78125rem', padding: '6px 11px' }}
                    onClick={() => toggleReset(c.id)}
                  >
                    {active ? '✓ ' : '+ '}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="mnt-notes" className="field-label">備註明細</label>
          <textarea
            id="mnt-notes"
            className="textarea"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="工單內容、SoH 健康度、更換品牌與料號..."
          />
        </div>

        <PhotoUploader
          existingPhotoIds={keptPhotoIds}
          photoUrls={photoUrls}
          stagedPhotos={stagedPhotos}
          onRemoveExisting={(pid) => setKeptPhotoIds((prev) => prev.filter((x) => x !== pid))}
          onAddStaged={(items) => setStagedPhotos((prev) => [...prev, ...items])}
          onRemoveStaged={(tid) =>
            setStagedPhotos((prev) => {
              const t = prev.find((x) => x.tempId === tid);
              if (t) URL.revokeObjectURL(t.previewUrl);
              return prev.filter((x) => x.tempId !== tid);
            })
          }
          onPreview={onPreviewPhotos}
          onError={onError}
          label="工單與發票照片（自動壓縮，最多 5 張）"
        />

        {error && <span className="field-error">{error}</span>}

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              cleanupStaged();
              onClose();
            }}
          >
            取消
          </button>
          <button type="submit" id="btn-save-maint" className="btn btn-primary">
            儲存紀錄
          </button>
        </div>
      </form>
    </Modal>
  );
}
