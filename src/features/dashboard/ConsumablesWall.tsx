import { Activity, Plus } from 'lucide-react';
import type { EvaluatedConsumable } from '../../domain/consumables';

interface ConsumablesWallProps {
  items: EvaluatedConsumable[];
  onAdd: () => void;
  onEdit: (item: EvaluatedConsumable) => void;
}

const STATUS_META = {
  good: { label: '正常', badgeClass: 'badge-good' },
  warning: { label: '即將到期', badgeClass: 'badge-warning' },
  overdue: { label: '已逾期', badgeClass: 'badge-danger' },
} as const;

export function ConsumablesWall({ items, onAdd, onEdit }: ConsumablesWallProps) {
  return (
    <div className="section-stack" style={{ gap: 14 }}>
      <div className="flex-between flex-wrap">
        <div>
          <h2 className="card-title" style={{ fontSize: '1.0625rem' }}>
            <Activity size={18} className="text-cyan" />
            <span>電動車耗材健康牆</span>
          </h2>
          <p className="section-subtitle">里程與時間雙重倒數，點擊卡片可調整週期或記錄完成</p>
        </div>
        <button type="button" id="btn-add-consumable" className="btn btn-secondary btn-sm" onClick={onAdd}>
          <Plus size={15} />
          <span>新增耗材</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card empty-state">
          <span>尚未設定追蹤耗材，點擊右上角「新增耗材」開始建立</span>
        </div>
      ) : (
        <div className="consumables-grid">
          {items.map((c) => {
            const meta = STATUS_META[c.status];
            const intervalLabel = [
              c.intervalKm > 0 ? `${(c.intervalKm / 1000).toLocaleString('zh-TW')}k km` : '',
              c.intervalMonths > 0 ? `${c.intervalMonths} 個月` : '',
            ]
              .filter(Boolean)
              .join(' / ');

            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                className="card card-interactive"
                style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 11 }}
                onClick={() => onEdit(c)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onEdit(c);
                  }
                }}
              >
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="font-bold text-sm truncate">{c.name}</div>
                    <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
                      {intervalLabel}
                    </div>
                  </div>
                  <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>
                </div>

                <div className="progress-track">
                  <div
                    className={`progress-fill ${c.status}`}
                    style={{ width: `${c.progress}%` }}
                  />
                </div>

                <div className="flex-between text-xs tabular-nums">
                  <span>
                    {c.kmRem === null ? (
                      <span className="text-muted">不限里程</span>
                    ) : c.kmRem < 0 ? (
                      <span className="text-rose font-bold">
                        超 {Math.abs(c.kmRem).toLocaleString('zh-TW')} km
                      </span>
                    ) : (
                      <span>剩 {c.kmRem.toLocaleString('zh-TW')} km</span>
                    )}
                  </span>
                  <span>
                    {c.daysRem === null ? (
                      <span className="text-muted">不限時間</span>
                    ) : c.daysRem < 0 ? (
                      <span className="text-rose font-bold">
                        逾期 {Math.abs(c.daysRem)} 天
                      </span>
                    ) : (
                      <span>剩 {c.daysRem} 天</span>
                    )}
                  </span>
                </div>

                <div
                  className="flex-between text-xs text-muted"
                  style={{
                    paddingTop: 8,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <span className="tabular-nums">上次：{c.lastDate}</span>
                  <span className="text-cyan font-bold">設定 / 記錄 →</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
