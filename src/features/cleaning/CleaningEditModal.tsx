import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { PhotoUploader, type StagedPhoto } from '../../components/common/PhotoUploader';
import type { NewPhotoInput } from '../../db/repository';
import type { CleaningLog } from '../../domain/types';

interface CleaningEditModalProps {
  open: boolean;
  log: CleaningLog | null;
  allTags: string[];
  photoUrls: Record<string, string>;
  onClose: () => void;
  onSave: (payload: {
    id: string;
    date: string;
    odometer: number | null;
    items: string[];
    cost: number | null;
    location: string;
    notes: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
    createdAt: string;
  }) => Promise<void>;
  onPreview: (urls: string[], idx: number, title: string) => void;
  onError: (msg: string) => void;
}

export function CleaningEditModal({
  open,
  log,
  allTags,
  photoUrls,
  onClose,
  onSave,
  onPreview,
  onError,
}: CleaningEditModalProps) {
  const [date, setDate] = useState('');
  const [odometer, setOdometer] = useState('');
  const [cost, setCost] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [keptIds, setKeptIds] = useState<string[]>([]);
  const [staged, setStaged] = useState<StagedPhoto[]>([]);

  useEffect(() => {
    if (!open || !log) return;
    setDate(log.date);
    setOdometer(log.odometer !== null ? String(log.odometer) : '');
    setCost(log.cost !== null ? String(log.cost) : '');
    setLocation(log.location || '');
    setNotes(log.notes || '');
    setSelected(new Set(log.items));
    setKeptIds([...log.photoIds]);
    setStaged([]);
  }, [open, log]);

  const cleanupStaged = () => {
    staged.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStaged([]);
  };

  if (!log) return null;

  const mergedTags = Array.from(new Set([...allTags, ...log.items]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.size === 0) {
      onError('請至少選擇一項清潔項目');
      return;
    }
    await onSave({
      id: log.id,
      createdAt: log.createdAt,
      date: date || log.date,
      odometer: odometer.trim() === '' ? null : Math.max(0, Math.round(Number(odometer))),
      cost: cost.trim() === '' ? null : Math.max(0, Math.round(Number(cost))),
      location: location.trim(),
      notes: notes.trim(),
      items: Array.from(selected),
      keptPhotoIds: keptIds,
      newPhotos: staged.map((s) => s.data),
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
          <Sparkles size={19} className="text-cyan" />
          <span>編輯清潔美容紀錄</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <span className="field-label">施作項目（可複選）</span>
          <div className="chips-wrap">
            {mergedTags.map((tag) => {
              const active = selected.has(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${active ? 'active' : ''}`}
                  onClick={() =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (next.has(tag)) next.delete(tag);
                      else next.add(tag);
                      return next;
                    })
                  }
                >
                  {active ? '✓ ' : '+ '}
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-grid form-grid-4">
          <div className="field">
            <label htmlFor="cln-edit-date" className="field-label">日期</label>
            <input id="cln-edit-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="cln-edit-odo" className="field-label">里程 (選填)</label>
            <input id="cln-edit-odo" type="number" min="0" className="input tabular-nums" value={odometer} onChange={(e) => setOdometer(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cln-edit-cost" className="field-label">花費 (NT$)</label>
            <input id="cln-edit-cost" type="number" min="0" className="input tabular-nums" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cln-edit-loc" className="field-label">地點</label>
            <input id="cln-edit-loc" type="text" className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="cln-edit-notes" className="field-label">藥水 / 施工備註</label>
          <input id="cln-edit-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <PhotoUploader
          existingPhotoIds={keptIds}
          photoUrls={photoUrls}
          stagedPhotos={staged}
          onRemoveExisting={(pid) => setKeptIds((prev) => prev.filter((x) => x !== pid))}
          onAddStaged={(items) => setStaged((prev) => [...prev, ...items])}
          onRemoveStaged={(tid) =>
            setStaged((prev) => {
              const target = prev.find((x) => x.tempId === tid);
              if (target) URL.revokeObjectURL(target.previewUrl);
              return prev.filter((x) => x.tempId !== tid);
            })
          }
          onPreview={onPreview}
          onError={onError}
        />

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
          <button type="submit" className="btn btn-primary">
            儲存修改
          </button>
        </div>
      </form>
    </Modal>
  );
}
