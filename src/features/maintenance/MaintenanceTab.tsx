import { useState } from 'react';
import { Pencil, Plus, Search, Store, Trash2, Wrench } from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { MAINTENANCE_CATEGORIES } from '../../domain/evPresets';
import type { Consumable, MaintenanceLog } from '../../domain/types';
import { MaintenanceCharts } from './MaintenanceCharts';

interface MaintenanceTabProps {
  maintenanceLogs: MaintenanceLog[];
  consumables: Consumable[];
  photoUrls: Record<string, string>;
  onAdd: () => void;
  onEdit: (log: MaintenanceLog) => void;
  onDelete: (id: string) => Promise<void>;
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
}

export function MaintenanceTab({
  maintenanceLogs,
  consumables,
  photoUrls,
  onAdd,
  onEdit,
  onDelete,
  onPreviewPhotos,
}: MaintenanceTabProps) {
  const [categoryFilter, setCategoryFilter] = useState('全部');
  const [yearFilter, setYearFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const years = Array.from(new Set(maintenanceLogs.map((m) => m.date.slice(0, 4)))).sort((a, b) =>
    b.localeCompare(a),
  );
  const consumableNameById = new Map(consumables.map((c) => [c.id, c.name]));

  const filtered = maintenanceLogs.filter((r) => {
    if (categoryFilter !== '全部' && r.category !== categoryFilter) return false;
    if (yearFilter !== '全部' && !r.date.startsWith(yearFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.shop.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredCost = filtered.reduce((s, r) => s + (Number(r.cost) || 0), 0);

  return (
    <div className="tab-pane section-stack">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Wrench size={22} className="text-cyan" />
            <span>保養與維修履歷</span>
          </h2>
          <p className="section-subtitle">
            篩選小計 <strong className="tabular-nums">NT$ {filteredCost.toLocaleString('zh-TW')}</strong>（{filtered.length} 筆）· 編輯或刪除時自動回算耗材健康牆
          </p>
        </div>
        <button type="button" id="btn-add-maint" className="btn btn-primary" onClick={onAdd}>
          <Plus size={16} />
          <span>新增保養 / 維修</span>
        </button>
      </div>

      <MaintenanceCharts logs={maintenanceLogs} />

      <div className="filter-bar">
        <div className="pill-tabs">
          {['全部', ...MAINTENANCE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          className="select"
          style={{ width: 'auto', minWidth: 110 }}
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="篩選年份"
        >
          <option value="全部">所有年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>

        <div className="search-input-wrap">
          <Search size={15} />
          <input
            type="search"
            className="input"
            placeholder="搜尋標題、店家或備註..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <span>沒有符合條件的保養或維修紀錄</span>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((r) => {
            const urls = r.photoIds.map((pid) => photoUrls[pid]).filter(Boolean);
            const linkedNames = (r.resetConsumables || [])
              .map((cid) => consumableNameById.get(cid))
              .filter(Boolean);

            return (
              <article key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="flex-between flex-wrap">
                  <div className="flex-row flex-wrap text-xs text-muted tabular-nums">
                    <span className="badge badge-cyan">{r.category}</span>
                    <span>{r.date}</span>
                    <span>· {r.odometer.toLocaleString('zh-TW')} km</span>
                    {r.shop && (
                      <span className="flex-row" style={{ gap: 3 }}>
                        <Store size={12} />
                        {r.shop}
                      </span>
                    )}
                  </div>
                  <div className="flex-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onEdit(r)}
                    >
                      <Pencil size={13} />
                      <span>編輯</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-rose"
                      onClick={() => setDeleteId(r.id)}
                    >
                      <Trash2 size={13} />
                      <span>刪除</span>
                    </button>
                  </div>
                </div>

                <div className="flex-between flex-wrap" style={{ alignItems: 'baseline' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{r.title}</h3>
                  <span className="text-emerald font-bold tabular-nums" style={{ fontSize: '1rem' }}>
                    NT$ {r.cost.toLocaleString('zh-TW')}
                  </span>
                </div>

                {linkedNames.length > 0 && (
                  <div className="chips-wrap">
                    {linkedNames.map((name) => (
                      <span key={name} className="badge badge-good">
                        連動：{name}
                      </span>
                    ))}
                  </div>
                )}

                {r.notes && (
                  <p className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {r.notes}
                  </p>
                )}

                {urls.length > 0 && (
                  <div className="photo-grid">
                    {urls.map((u, idx) => (
                      <div key={u} className="photo-thumb-wrap">
                        <img
                          src={u}
                          alt={`${r.title} 工單照片 ${idx + 1}`}
                          onClick={() => onPreviewPhotos(urls, idx, r.title)}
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

      <ConfirmModal
        open={deleteId !== null}
        title="刪除這筆保養紀錄？"
        message="刪除後將自動清理工單照片，並重新掃描剩餘保養紀錄以回算耗材健康牆。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDelete(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
