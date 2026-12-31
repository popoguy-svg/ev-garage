import type { ChargingAnalyticsSummary } from '../../domain/chargingAnalytics';
import type { EvaluatedConsumable } from '../../domain/consumables';
import type { Vehicle } from '../../domain/types';

interface KpiGridProps {
  vehicle: Vehicle;
  totalMaintCost: number;
  totalCleaningCost: number;
  totalInsuranceCost: number;
  chargingAnalytics: ChargingAnalyticsSummary;
  topConsumable: EvaluatedConsumable | null;
  onJumpToConsumable: (item: EvaluatedConsumable) => void;
}

export function KpiGrid({
  vehicle,
  totalMaintCost,
  totalCleaningCost,
  totalInsuranceCost,
  chargingAnalytics,
  topConsumable,
  onJumpToConsumable,
}: KpiGridProps) {
  const totalCareSpend =
    totalMaintCost +
    Math.round(chargingAnalytics.totalCost) +
    totalCleaningCost +
    totalInsuranceCost;

  const urgentClass =
    topConsumable?.status === 'overdue'
      ? 'text-rose'
      : topConsumable?.status === 'warning'
        ? 'text-amber'
        : 'text-emerald';

  const urgentLabel = !topConsumable
    ? '尚無啟用耗材'
    : topConsumable.status === 'overdue'
      ? '已逾期，建議安排保養'
      : topConsumable.status === 'warning'
        ? '即將到期，請留意'
        : '目前狀態良好';

  return (
    <section className="kpi-grid" aria-label="核心車況指標">
      <div className="kpi-card">
        <span className="kpi-label">目前總里程</span>
        <div className="kpi-value tabular-nums">
          {vehicle.odometer.toLocaleString('zh-TW')}
          <span className="kpi-unit">km</span>
        </div>
        <span className="kpi-foot text-cyan">更新於 {vehicle.lastOdometerUpdate}</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">累計養車總花費</span>
        <div className="kpi-value tabular-nums">
          NT$ {totalCareSpend.toLocaleString('zh-TW')}
        </div>
        <span className="kpi-foot tabular-nums">
          保養 {totalMaintCost.toLocaleString('zh-TW')} · 電費{' '}
          {Math.round(chargingAnalytics.totalCost).toLocaleString('zh-TW')} · 美容{' '}
          {totalCleaningCost.toLocaleString('zh-TW')} · 保險{' '}
          {totalInsuranceCost.toLocaleString('zh-TW')}
        </span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">平均真實電耗</span>
        <div className="kpi-value text-emerald tabular-nums">
          {chargingAnalytics.avgEffKmPerKwh ? chargingAnalytics.avgEffKmPerKwh.toFixed(1) : '--'}
          <span className="kpi-unit">km/kWh</span>
        </div>
        <span className="kpi-foot tabular-nums">
          {chargingAnalytics.avgCostPerKm
            ? `每公里約 NT$ ${chargingAnalytics.avgCostPerKm.toFixed(2)}`
            : `電池容量 ${vehicle.batteryCapacity} kWh`}
        </span>
      </div>

      <div
        className={`kpi-card ${topConsumable ? 'card-interactive' : ''}`}
        onClick={() => topConsumable && onJumpToConsumable(topConsumable)}
      >
        <span className="kpi-label">最優先關注耗材</span>
        <div className="kpi-value truncate" style={{ fontSize: '1.125rem' }}>
          {topConsumable ? topConsumable.name : '--'}
        </div>
        <span className={`kpi-foot font-bold ${urgentClass}`}>{urgentLabel}</span>
      </div>
    </section>
  );
}
