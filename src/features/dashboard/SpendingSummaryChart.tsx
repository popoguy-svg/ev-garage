import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { getLastNMonths, getYearMonth } from '../../domain/dateUtils';
import type {
  ChargingLog,
  CleaningLog,
  InsurancePolicy,
  MaintenanceLog,
} from '../../domain/types';

interface SpendingSummaryChartProps {
  maintenanceLogs: MaintenanceLog[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  insurancePolicies: InsurancePolicy[];
}

export function SpendingSummaryChart({
  maintenanceLogs,
  chargingLogs,
  cleaningLogs,
  insurancePolicies,
}: SpendingSummaryChartProps) {
  const [includeInsurance, setIncludeInsurance] = useState(false);

  const months = getLastNMonths(6);
  const data = months.map((ym) => {
    const maint = maintenanceLogs
      .filter((m) => getYearMonth(m.date) === ym)
      .reduce((s, m) => s + (Number(m.cost) || 0), 0);
    const charge = chargingLogs
      .filter((c) => c.status === 'completed' && getYearMonth(c.startTime) === ym)
      .reduce((s, c) => s + (Number(c.cost) || 0), 0);
    const clean = cleaningLogs
      .filter((c) => getYearMonth(c.date) === ym)
      .reduce((s, c) => s + (Number(c.cost) || 0), 0);
    const ins = insurancePolicies
      .filter((p) => getYearMonth(p.startDate) === ym)
      .reduce((s, p) => s + (Number(p.totalPremium) || 0), 0);

    return {
      month: ym.slice(2).replace('-', '/'),
      保養維修: Math.round(maint),
      充電電費: Math.round(charge),
      清潔美容: Math.round(clean),
      汽車保險: Math.round(ins),
    };
  });

  const hasData = data.some(
    (d) => d.保養維修 > 0 || d.充電電費 > 0 || d.清潔美容 > 0 || (includeInsurance && d.汽車保險 > 0),
  );

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">
          <BarChart3 size={17} className="text-cyan" />
          <span>近 6 個月養車花費摘要 (NT$)</span>
        </h2>
        <label className="checkbox-row text-xs" style={{ color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={includeInsurance}
            onChange={(e) => setIncludeInsurance(e.target.checked)}
          />
          <span>含保費</span>
        </label>
      </div>
      {hasData ? (
        <div className="chart-box-sm">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: 'var(--chart-tick)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border-default)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--chart-tooltip-bg)',
                  border: '1px solid var(--chart-tooltip-border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
                formatter={(val) => [`NT$ ${Number(val).toLocaleString('zh-TW')}`, undefined]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="保養維修" stackId="a" fill="#06b6d4" radius={[0, 0, 0, 0]} />
              <Bar dataKey="充電電費" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar
                dataKey="清潔美容"
                stackId="a"
                fill="#f59e0b"
                radius={includeInsurance ? [0, 0, 0, 0] : [4, 4, 0, 0]}
              />
              {includeInsurance && (
                <Bar dataKey="汽車保險" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '28px 16px' }}>
          <span>尚無近 6 個月花費紀錄，新增充電、保養或清潔費用後將自動繪製圖表</span>
        </div>
      )}
    </div>
  );
}
