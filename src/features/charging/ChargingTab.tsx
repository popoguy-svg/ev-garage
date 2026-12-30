import { useEffect, useState } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import type { ChargingAnalyticsSummary } from '../../domain/chargingAnalytics';
import { formatDateTimeDisplay, formatDuration } from '../../domain/dateUtils';
import { CHARGER_TYPES } from '../../domain/evPresets';
import type { ChargingLog, Vehicle } from '../../domain/types';
import { ChargingCharts } from './ChargingCharts';
import { ChargingModal, type ChargingModalMode } from './ChargingModal';

interface ChargingTabProps {
  vehicle: Vehicle;
  activeCharging: ChargingLog | null;
  analytics: ChargingAnalyticsSummary;
  onSaveCharging: (
    payload: Omit<ChargingLog, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
  ) => Promise<void>;
  onDeleteCharging: (id: string) => Promise<void>;
  onOpenComplete: () => void;
  onToastError: (msg: string) => void;
}

export function ChargingTab({
  vehicle,
  activeCharging,
  analytics,
  onSaveCharging,
  onDeleteCharging,
  onOpenComplete,
  onToastError,
}: ChargingTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ChargingModalMode>('full');
  const [editingLog, setEditingLog] = useState<ChargingLog | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<string>('全部');
  const [search, setSearch] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeCharging) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [activeCharging]);

  const filtered = analytics.enrichedDesc.filter((log) => {
    if (typeFilter !== '全部' && log.chargerType !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        log.stationName.toLowerCase().includes(q) ||
        log.notes.toLowerCase().includes(q) ||
        log.chargerType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openStart = () => {
    if (activeCharging) {
      onToastError('目前已有進行中的充電紀錄，請先完成或刪除');
      return;
    }
    setEditingLog(null);
    setModalMode('start');
    setModalOpen(true);
  };

  const openFull = () => {
    setEditingLog(null);
    setModalMode('full');
    setModalOpen(true);
  };

  const openEdit = (log: ChargingLog) => {
    setEditingLog(log);
    setModalMode('edit');
    setModalOpen(true);
  };

  return (
    <div className="tab-pane section-stack">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <BatteryCharging size={22} className="text-emerald" />
            <span>充電時間與電量紀錄</span>
          </h2>
          <p className="section-subtitle">
            依電池容量 <strong className="text-emerald">{vehicle.batteryCapacity} kWh</strong>
            ，以「上次結束% − 本次開始%」計算真實區間電耗與充電損耗
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button type="button" id="btn-start-charging" className="btn btn-emerald" onClick={openStart}>
            <Play size={16} />
            <span>開始充電</span>
          </button>
          <button type="button" id="btn-add-full-charging" className="btn btn-secondary" onClick={openFull}>
            <Plus size={16} />
            <span>補登完整紀錄</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">累計補電度數</span>
          <div className="kpi-value tabular-nums">
            {analytics.totalEffectiveKwh.toFixed(1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <span className="kpi-foot tabular-nums">已完成 {analytics.count} 次充電</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">累計充電花費</span>
          <div className="kpi-value tabular-nums">
            NT$ {Math.round(analytics.totalCost).toLocaleString('zh-TW')}
          </div>
          <span className="kpi-foot tabular-nums">
            {analytics.avgUnitPrice
              ? `均價 NT$ ${analytics.avgUnitPrice.toFixed(2)} / kWh`
              : '填寫花費後自動統計均價'}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">平均充電功率</span>
          <div className="kpi-value text-cyan tabular-nums">
            {analytics.avgPowerKw ? analytics.avgPowerKw.toFixed(1) : '--'}
            <span className="kpi-unit">kW</span>
          </div>
          <span className="kpi-foot tabular-nums">家充預設 NT$ {vehicle.homeTariff}/度</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">平均真實電耗</span>
          <div className="kpi-value text-emerald tabular-nums">
            {analytics.avgEffKmPerKwh ? analytics.avgEffKmPerKwh.toFixed(2) : '--'}
            <span className="kpi-unit">km/kWh</span>
          </div>
          <span className="kpi-foot tabular-nums">
            {analytics.avgWhPerKm
              ? `${Math.round(analytics.avgWhPerKm)} Wh/km · ${analytics.avgCostPerKm ? `NT$ ${analytics.avgCostPerKm.toFixed(2)}/km` : ''}`
              : '需兩筆連續紀錄計算'}
          </span>
        </div>
      </section>

      {activeCharging && (
        <div className="charging-banner">
          <div>
            <div className="flex-row">
              <span className="badge" style={{ background: 'rgba(255,255,255,0.22)', color: '#fff' }}>
                進行中
              </span>
              <span className="text-xs">{activeCharging.chargerType}</span>
            </div>
            <div style={{ fontSize: '1.125rem', fontWeight: 700, marginTop: 4 }} className="tabular-nums">
              起始 {activeCharging.startSoc}% · 里程 {activeCharging.odometer.toLocaleString('zh-TW')} km
            </div>
            <div className="text-xs tabular-nums" style={{ opacity: 0.88, marginTop: 2 }}>
              開始：{formatDateTimeDisplay(activeCharging.startTime)}（已經過{' '}
              {formatDuration(
                Math.max(
                  0,
                  Math.round((nowMs - new Date(activeCharging.startTime).getTime()) / 60_000),
                ),
              )}
              ）
            </div>
          </div>
          <div className="flex-row">
            <button type="button" className="btn btn-white btn-sm" onClick={onOpenComplete}>
              <CheckCircle2 size={15} />
              <span>補登結束資料</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => openEdit(activeCharging)}
              aria-label="編輯進行中充電"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="btn btn-danger-soft btn-icon"
              onClick={() => setDeleteId(activeCharging.id)}
              aria-label="刪除進行中充電"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      <ChargingCharts analytics={analytics} />

      <div className="section-stack" style={{ gap: 12 }}>
        <div className="filter-bar">
          <div className="pill-tabs">
            {['全部', ...CHARGER_TYPES].map((t) => (
              <button
                key={t}
                type="button"
                className={`pill ${typeFilter === t ? 'active' : ''}`}
                onClick={() => setTypeFilter(t)}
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
              placeholder="搜尋充電站或備註..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="card empty-state">
            <span>沒有符合條件的充電紀錄</span>
          </div>
        ) : (
          <div className="record-list">
            {filtered.map((log) => (
              <article key={log.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="flex-between flex-wrap">
                  <div className="flex-row flex-wrap">
                    <span
                      className={`badge ${log.chargerType === '外出快充' ? 'badge-warning' : 'badge-cyan'}`}
                    >
                      {log.chargerType}
                    </span>
                    {log.isSegmentReset && <span className="badge badge-info">已重置基準</span>}
                    <span className="text-xs text-muted tabular-nums">
                      {formatDateTimeDisplay(log.startTime)} →{' '}
                      {log.endTime ? log.endTime.slice(11, 16) : ''}
                    </span>
                    {log.stationName && (
                      <span className="text-xs font-bold">{log.stationName}</span>
                    )}
                  </div>
                  <div className="flex-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => openEdit(log)}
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

                <div className="metrics-strip metrics-strip-5 tabular-nums">
                  <div>
                    <div className="metric-item-label">電量變化</div>
                    <div className="metric-item-value">
                      {log.startSoc}% → {log.endSoc}%{' '}
                      <span className="text-emerald">(+{log.socDiff}%)</span>
                    </div>
                  </div>
                  <div>
                    <div className="metric-item-label">
                      {log.billedKwh ? '實充 / 推估' : '推估補電'}
                    </div>
                    <div className="metric-item-value text-emerald">
                      {log.effectiveKwh.toFixed(1)} kWh
                      {log.chargingLossPct !== null && (
                        <div className="text-xs text-muted" style={{ fontWeight: 500 }}>
                          損耗 {log.chargingLossPct.toFixed(1)}%
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="metric-item-label">時長 / 平均功率</div>
                    <div className="metric-item-value">
                      {formatDuration(log.durationMin)}{' '}
                      <span className="text-cyan text-xs">({log.avgPowerKw.toFixed(1)} kW)</span>
                    </div>
                  </div>
                  <div>
                    <div className="metric-item-label">里程 / 電費</div>
                    <div className="metric-item-value">
                      {log.odometer.toLocaleString('zh-TW')} km
                      {log.cost !== null && (
                        <div className="text-xs text-amber" style={{ fontWeight: 600 }}>
                          NT$ {log.cost.toLocaleString('zh-TW')}
                          {log.unitPrice !== null ? ` (${log.unitPrice.toFixed(2)}/度)` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="metric-item-label">區間真實電耗</div>
                    <div className="metric-item-value">
                      {log.segmentStatus === 'valid' && log.efficiencyKmPerKwh !== null ? (
                        <>
                          <span className="text-emerald">
                            {log.efficiencyKmPerKwh.toFixed(2)} km/kWh
                          </span>
                          <div className="text-xs text-muted" style={{ fontWeight: 500 }}>
                            +{log.deltaKm} km · 耗 {log.consumedSoc}%
                          </div>
                        </>
                      ) : log.segmentStatus === 'reset' ? (
                        <span className="text-muted text-xs">漏記重置基準</span>
                      ) : log.segmentStatus === 'baseline' ? (
                        <span className="text-muted text-xs">首筆基準</span>
                      ) : (
                        <span className="text-amber text-xs">電量／里程不連續</span>
                      )}
                    </div>
                  </div>
                </div>

                {log.notes && (
                  <p className="text-xs text-muted" style={{ lineHeight: 1.5 }}>
                    備註：{log.notes}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <ChargingModal
        open={modalOpen}
        mode={modalMode}
        vehicle={vehicle}
        editingLog={editingLog}
        onClose={() => setModalOpen(false)}
        onSave={onSaveCharging}
      />

      <ConfirmModal
        open={deleteId !== null}
        title="刪除這筆充電紀錄？"
        message="刪除後將同步重新計算區間電耗與月度統計圖表。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDeleteCharging(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
