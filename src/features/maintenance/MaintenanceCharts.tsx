import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PieChart as PieIcon, BarChart2 } from 'lucide-react';
import type { MaintenanceLog } from '../../domain/types';

interface MaintenanceChartsProps {
  logs: MaintenanceLog[];
}

const CAT_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#38bdf8', '#f43f5e'];

export function MaintenanceCharts({ logs }: MaintenanceChartsProps) {
  if (logs.length === 0) return null;

  const catTotals = new Map<string, number>();
  const yearTotals = new Map<string, number>();

  for (const log of logs) {
    const c = Number(log.cost) || 0;
    catTotals.set(log.category, (catTotals.get(log.category) || 0) + c);
    const yr = log.date.slice(0, 4);
    yearTotals.set(yr, (yearTotals.get(yr) || 0) + c);
  }

  const pieData = Array.from(catTotals.entries())
    .filter(([, value]) => value > 0)
    .map(([name, value]) => ({ name, value }));

  const yearData = Array.from(yearTotals.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, cost]) => ({ year, cost }));

  return (
    <div className="charts-grid">
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <PieIcon size={17} className="text-cyan" />
            <span>保養分類花費佔比</span>
          </h3>
        </div>
        <div className="chart-box-sm">
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={72}
                  paddingAngle={2}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    border: '1px solid var(--chart-tooltip-border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(v) => [`NT$ ${Number(v).toLocaleString('zh-TW')}`, undefined]}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">暫無費用資料</div>
          )}
        </div>
        {pieData.length > 0 && (
          <div className="chips-wrap" style={{ marginTop: 6, justifyContent: 'center' }}>
            {pieData.map((d, idx) => (
              <span key={d.name} className="text-xs text-muted flex-row" style={{ gap: 5 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    background: CAT_COLORS[idx % CAT_COLORS.length],
                  }}
                />
                <span>
                  {d.name} NT$ {d.value.toLocaleString('zh-TW')}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <BarChart2 size={17} className="text-emerald" />
            <span>年度保養維修總支出</span>
          </h3>
        </div>
        <div className="chart-box-sm">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={yearData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="year"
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
                formatter={(v) => [`NT$ ${Number(v).toLocaleString('zh-TW')}`, '年度支出']}
              />
              <Bar dataKey="cost" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
