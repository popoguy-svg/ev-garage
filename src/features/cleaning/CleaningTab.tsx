import { useState } from 'react';
import {
  Calendar,
  Check,
  Droplets,
  Gauge,
  MapPin,
  Pencil,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { PhotoUploader, type StagedPhoto } from '../../components/common/PhotoUploader';
import type { NewPhotoInput } from '../../db/repository';
import { diffDays, getTodayStr } from '../../domain/dateUtils';
import { DEFAULT_CLEANING_PRESETS } from '../../domain/evPresets';
import type { CleaningCombo, CleaningLog, Vehicle } from '../../domain/types';
import { CleaningCustomizeModal } from './CleaningCustomizeModal';
import { CleaningEditModal } from './CleaningEditModal';

interface CleaningTabProps {
  vehicle: Vehicle;
  cleaningLogs: CleaningLog[];
  photoUrls: Record<string, string>;
  onSaveCleaning: (payload: {
    id?: string;
    createdAt?: string;
    vehicleId: string;
    date: string;
    odometer: number | null;
    items: string[];
    cost: number | null;
    location: string;
    notes: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
  }) => Promise<void>;
  onDeleteCleaning: (id: string) => Promise<void>;
  onUpdatePrefs: (prefs: {
    cleaningTrackerItems?: [string, string, string];
    cleaningCombos?: CleaningCombo[];
    customCleaningTags?: string[];
  }) => Promise<void>;
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function CleaningTab({
  vehicle,
  cleaningLogs,
  photoUrls,
  onSaveCleaning,
  onDeleteCleaning,
  onUpdatePrefs,
  onPreviewPhotos,
  onToast,
}: CleaningTabProps) {
  const today = getTodayStr();
  const [selected, setSelected] = useState<Set<string>>(new Set(['一般洗車']));
  const [customTagInput, setCustomTagInput] = useState('');
  const [date, setDate] = useState(today);
  const [odometer, setOdometer] = useState('');
  const [cost, setCost] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);

  const [tagFilter, setTagFilter] = useState('全部');
  const [search, setSearch] = useState('');

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<CleaningLog | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteTagTarget, setDeleteTagTarget] = useState<string | null>(null);

  const customTags = vehicle.customCleaningTags || [];
  const allTags = Array.from(new Set([...DEFAULT_CLEANING_PRESETS, ...customTags]));

  const findDaysSince = (keyword: string): string => {
    const found = cleaningLogs.find((l) => l.items.some((i) => i.includes(keyword)));
    if (!found) return '尚無紀錄';
    const d = Math.max(0, diffDays(today, found.date));
    return d === 0 ? '今天剛做' : `${d} 天前`;
  };

  const toggleChip = (tag: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const addCustomTag = async () => {
    const val = customTagInput.trim();
    if (!val) return;
    if (!allTags.includes(val)) {
      await onUpdatePrefs({ customCleaningTags: [...customTags, val] });
      onToast(`已新增並記住自訂項目「${val}」`);
    }
    setSelected((prev) => new Set([...prev, val]));
    setCustomTagInput('');
  };

  const removeCustomTag = async (tag: string) => {
    await onUpdatePrefs({ customCleaningTags: customTags.filter((t) => t !== tag) });
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(tag);
      return next;
    });
    if (tagFilter === tag) setTagFilter('全部');
    onToast(`已移除自訂標籤「${tag}」`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.size === 0) {
      onToast('請至少選擇一項清潔項目', 'error');
      return;
    }

    await onSaveCleaning({
      vehicleId: vehicle.id,
      date: date || today,
      odometer: odometer.trim() === '' ? null : Math.max(0, Math.round(Number(odometer))),
      items: Array.from(selected),
      cost: cost.trim() === '' ? null : Math.max(0, Math.round(Number(cost))),
      location: location.trim(),
      notes: notes.trim(),
      keptPhotoIds: [],
      newPhotos: stagedPhotos.map((s) => s.data),
    });

    stagedPhotos.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStagedPhotos([]);
    setOdometer('');
    setCost('');
    setLocation('');
    setNotes('');
    onToast('清潔美容紀錄已儲存');
  };

  const filtered = cleaningLogs.filter((log) => {
    if (tagFilter !== '全部' && !log.items.includes(tagFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        log.notes.toLowerCase().includes(q) ||
        log.location.toLowerCase().includes(q) ||
        log.items.some((i) => i.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalCost = cleaningLogs.reduce((s, c) => s + (Number(c.cost) || 0), 0);

  return (
    <div className="tab-pane section-stack">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Sparkles size={22} className="text-cyan" />
            <span>車輛清潔與美容紀錄</span>
          </h2>
          <p className="section-subtitle">
            累計花費 <strong className="tabular-nums">NT$ {totalCost.toLocaleString('zh-TW')}</strong> · 支援自訂追蹤項目、一鍵組合與多張成果照
          </p>
        </div>
        <button
          type="button"
          id="btn-customize-cleaning"
          className="btn btn-secondary btn-sm"
          onClick={() => setCustomizeOpen(true)}
        >
          <SlidersHorizontal size={15} />
          <span>自訂追蹤與組合</span>
        </button>
      </div>

      {/* Customizable 3 Tracker Cards */}
      <div className="tracker-grid">
        {vehicle.cleaningTrackerItems.map((item, idx) => (
          <div key={`${item}_${idx}`} className="card tracker-card" style={{ padding: 16 }}>
            <div style={{ minWidth: 0 }}>
              <div className="text-xs text-muted truncate">距離上次「{item}」</div>
              <div style={{ fontSize: '1.375rem', fontWeight: 800, marginTop: 3 }} className="tabular-nums">
                {findDaysSince(item)}
              </div>
            </div>
            <div className="tracker-icon">
              <Droplets size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* Quick Entry Form */}
      <form onSubmit={handleSubmit} className="card form-grid" style={{ gap: 16 }}>
        <div className="flex-between flex-wrap" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-subtle)' }}>
          <h3 className="card-title">新增洗車 / 美容紀錄</h3>
          <div className="flex-row flex-wrap">
            <span className="text-xs text-muted">一鍵組合：</span>
            {vehicle.cleaningCombos.map((combo) => (
              <button
                key={combo.id}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelected(new Set(combo.items))}
              >
                {combo.name}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelected(new Set())}
            >
              清除
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label">選擇施作項目（可複選，自訂標籤可點擊 × 移除）</span>
          <div className="chips-wrap">
            {allTags.map((tag) => {
              const active = selected.has(tag);
              const isCustom = customTags.includes(tag);
              return (
                <div
                  key={tag}
                  className={`chip ${active ? 'active' : ''}`}
                  style={{ paddingRight: isCustom ? 6 : 12 }}
                >
                  <button
                    type="button"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}
                    onClick={() => toggleChip(tag)}
                  >
                    <span>{active ? '✓' : '+'}</span>
                    <span>{tag}</span>
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      className="chip-delete"
                      aria-label={`刪除自訂標籤 ${tag}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTagTarget(tag);
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-row">
          <input
            id="input-custom-clean-tag"
            type="text"
            className="input"
            placeholder="輸入自訂項目（例如：鍍膜維護、玻璃油膜清潔）..."
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomTag();
              }
            }}
          />
          <button
            type="button"
            id="btn-add-custom-tag"
            className="btn btn-secondary"
            onClick={addCustomTag}
          >
            + 加入並記住
          </button>
        </div>

        <div className="form-grid form-grid-4">
          <div className="field">
            <label htmlFor="cln-date" className="field-label">日期</label>
            <input id="cln-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cln-odo" className="field-label">里程 (選填 km)</label>
            <input id="cln-odo" type="number" min="0" className="input tabular-nums" placeholder="可留空" value={odometer} onChange={(e) => setOdometer(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cln-cost" className="field-label">花費 (NT$, 選填)</label>
            <input id="cln-cost" type="number" min="0" className="input tabular-nums" placeholder="0" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cln-loc" className="field-label">地點 (選填)</label>
            <input id="cln-loc" type="text" className="input" placeholder="自助洗車場 / 美容店" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="cln-notes" className="field-label">藥水 / 蠟品與施工備註</label>
          <input id="cln-notes" type="text" className="input" placeholder="例如：Soft99 撥水劑、美光清潔蠟..." value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <PhotoUploader
          existingPhotoIds={[]}
          photoUrls={photoUrls}
          stagedPhotos={stagedPhotos}
          onRemoveExisting={() => {}}
          onAddStaged={(items) => setStagedPhotos((prev) => [...prev, ...items])}
          onRemoveStaged={(tid) =>
            setStagedPhotos((prev) => {
              const t = prev.find((x) => x.tempId === tid);
              if (t) URL.revokeObjectURL(t.previewUrl);
              return prev.filter((x) => x.tempId !== tid);
            })
          }
          onPreview={onPreviewPhotos}
          onError={(msg) => onToast(msg, 'error')}
          label="成果照片（選填，最多 5 張）"
        />

        <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" id="btn-submit-cleaning" className="btn btn-primary">
            <Check size={16} />
            <span>儲存清潔紀錄</span>
          </button>
        </div>
      </form>

      {/* Filter & History */}
      <div className="section-stack" style={{ gap: 12 }}>
        <div className="filter-bar">
          <div className="pill-tabs">
            {['全部', ...allTags].map((t) => (
              <button
                key={t}
                type="button"
                className={`pill ${tagFilter === t ? 'active' : ''}`}
                onClick={() => setTagFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="搜尋藥水、地點或項目..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="card empty-state">
            <span>沒有符合條件的清潔美容紀錄</span>
          </div>
        ) : (
          <div className="record-list">
            {filtered.map((log) => {
              const urls = log.photoIds.map((pid) => photoUrls[pid]).filter(Boolean);
              return (
                <article key={log.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="flex-between flex-wrap">
                    <div className="flex-row flex-wrap text-xs text-muted tabular-nums">
                      <span className="font-bold" style={{ color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={13} />
                        {log.date}
                      </span>
                      {log.odometer !== null && (
                        <span className="flex-row" style={{ gap: 3 }}>
                          <Gauge size={13} />
                          {log.odometer.toLocaleString('zh-TW')} km
                        </span>
                      )}
                      {log.location && (
                        <span className="flex-row" style={{ gap: 3 }}>
                          <MapPin size={13} />
                          {log.location}
                        </span>
                      )}
                      {log.cost !== null && log.cost > 0 && (
                        <span className="text-emerald font-bold">
                          NT$ {log.cost.toLocaleString('zh-TW')}
                        </span>
                      )}
                    </div>
                    <div className="flex-row" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingLog(log)}
                      >
                        <Pencil size={13} />
                        <span>編輯</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-rose"
                        onClick={() => setDeleteId(log.id)}
                      >
                        <Trash2 size={13} />
                        <span>刪除</span>
                      </button>
                    </div>
                  </div>

                  <div className="chips-wrap">
                    {log.items.map((it) => (
                      <span key={it} className="badge badge-cyan" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                        {it}
                      </span>
                    ))}
                  </div>

                  {log.notes && (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      {log.notes}
                    </p>
                  )}

                  {urls.length > 0 && (
                    <div className="photo-grid">
                      {urls.map((u, idx) => (
                        <div key={u} className="photo-thumb-wrap">
                          <img
                            src={u}
                            alt={`清潔成果照 ${idx + 1}`}
                            onClick={() => onPreviewPhotos(urls, idx, `清潔成果 · ${log.date}`)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CleaningCustomizeModal
        open={customizeOpen}
        allTags={allTags}
        trackerItems={vehicle.cleaningTrackerItems}
        combos={vehicle.cleaningCombos}
        onClose={() => setCustomizeOpen(false)}
        onSave={async (prefs) => {
          await onUpdatePrefs(prefs);
          onToast('已更新追蹤卡片與一鍵組合');
        }}
      />

      <CleaningEditModal
        open={editingLog !== null}
        log={editingLog}
        allTags={allTags}
        photoUrls={photoUrls}
        onClose={() => setEditingLog(null)}
        onSave={async (payload) => {
          await onSaveCleaning({ ...payload, vehicleId: vehicle.id });
          onToast('清潔美容紀錄已更新');
        }}
        onPreview={onPreviewPhotos}
        onError={(msg) => onToast(msg, 'error')}
      />

      <ConfirmModal
        open={deleteId !== null}
        title="刪除這筆清潔紀錄？"
        message="刪除後將一併清理此筆紀錄的照片附件，無法復原。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDeleteCleaning(deleteId);
          setDeleteId(null);
        }}
      />

      <ConfirmModal
        open={deleteTagTarget !== null}
        title={deleteTagTarget ? `刪除自訂標籤「${deleteTagTarget}」？` : '刪除自訂標籤？'}
        message="僅會從快選標籤列移除，不會影響既有歷史清潔紀錄中的項目文字。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteTagTarget(null)}
        onConfirm={async () => {
          if (deleteTagTarget) await removeCustomTag(deleteTagTarget);
          setDeleteTagTarget(null);
        }}
      />
    </div>
  );
}
