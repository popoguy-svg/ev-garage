import { useEffect, useState } from 'react';
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { makeId } from '../../domain/dateUtils';
import type { CleaningCombo } from '../../domain/types';

interface CleaningCustomizeModalProps {
  open: boolean;
  allTags: string[];
  trackerItems: [string, string, string];
  combos: CleaningCombo[];
  onClose: () => void;
  onSave: (prefs: {
    cleaningTrackerItems: [string, string, string];
    cleaningCombos: CleaningCombo[];
  }) => Promise<void>;
}

export function CleaningCustomizeModal({
  open,
  allTags,
  trackerItems,
  combos,
  onClose,
  onSave,
}: CleaningCustomizeModalProps) {
  const [trackers, setTrackers] = useState<[string, string, string]>([...trackerItems] as [string, string, string]);
  const [draftCombos, setDraftCombos] = useState<CleaningCombo[]>([]);
  const [newComboName, setNewComboName] = useState('');
  const [newComboItems, setNewComboItems] = useState<Set<string>>(new Set(['一般洗車']));

  useEffect(() => {
    if (!open) return;
    setTrackers([...trackerItems] as [string, string, string]);
    setDraftCombos(combos.map((c) => ({ ...c, items: [...c.items] })));
    setNewComboName('');
    setNewComboItems(new Set(['一般洗車']));
  }, [open, trackerItems, combos]);

  const toggleNewItem = (tag: string) => {
    setNewComboItems((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const addCombo = () => {
    const trimmed = newComboName.trim();
    if (!trimmed || newComboItems.size === 0) return;
    setDraftCombos((prev) => [
      ...prev,
      { id: makeId('combo'), name: trimmed, items: Array.from(newComboItems) },
    ]);
    setNewComboName('');
    setNewComboItems(new Set());
  };

  const removeCombo = (id: string) => {
    setDraftCombos((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSave = async () => {
    await onSave({ cleaningTrackerItems: trackers, cleaningCombos: draftCombos });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={
        <>
          <SlidersHorizontal size={19} className="text-cyan" />
          <span>自訂追蹤卡片與一鍵組合</span>
        </>
      }
    >
      <div className="form-grid">
        <div className="field">
          <span className="field-label">上方 3 張「距離上次天數」追蹤項目</span>
          <div className="form-grid form-grid-3">
            {[0, 1, 2].map((idx) => (
              <select
                key={idx}
                className="select"
                value={trackers[idx]}
                onChange={(e) => {
                  const next = [...trackers] as [string, string, string];
                  next[idx] = e.target.value;
                  setTrackers(next);
                }}
              >
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ))}
          </div>
        </div>

        <div className="divider" />

        <div className="field">
          <span className="field-label">現有一鍵組合（{draftCombos.length}）</span>
          <div className="record-list" style={{ gap: 8 }}>
            {draftCombos.map((c) => (
              <div
                key={c.id}
                className="flex-between"
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-muted)',
                }}
              >
                <div>
                  <div className="text-sm font-bold">{c.name}</div>
                  <div className="text-xs text-muted">{c.items.join('、')}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon text-rose"
                  onClick={() => removeCombo(c.id)}
                  aria-label={`刪除組合 ${c.name}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div
          className="form-grid"
          style={{
            padding: 12,
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-default)',
            gap: 10,
          }}
        >
          <span className="field-label">新增一鍵組合</span>
          <input
            type="text"
            className="input"
            placeholder="組合名稱，例如：雨天快速防護"
            value={newComboName}
            onChange={(e) => setNewComboName(e.target.value)}
          />
          <div className="chips-wrap">
            {allTags.map((tag) => {
              const active = newComboItems.has(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${active ? 'active' : ''}`}
                  style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                  onClick={() => toggleNewItem(tag)}
                >
                  {active ? '✓ ' : '+ '}
                  {tag}
                </button>
              );
            })}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!newComboName.trim() || newComboItems.size === 0}
              onClick={addCombo}
            >
              <Plus size={14} />
              <span>加入組合</span>
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            儲存自訂設定
          </button>
        </div>
      </div>
    </Modal>
  );
}
