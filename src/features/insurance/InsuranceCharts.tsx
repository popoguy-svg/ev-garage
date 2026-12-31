import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { computeAnnualInsuranceSpend } from '../../domain/insurance';
import type { InsurancePolicy } from '../../domain/types';

interface InsuranceChartsProps {
  policies: InsurancePolicy[];
}

export function InsuranceCharts({ policies }: InsuranceChartsProps) {
  const yearlyData = computeAnnualInsuranceSpend(policies);

  if (yearlyData.length === 0) return null;

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">
          <BarChart3 size={17} style={{ color: '#8b5cf6' }} />
          <span>年度保費支出 (NT$)</span>
        </h3>
        <span className="text-xs text-muted">依投保起始年份統計</span>
      </div>
      <div className="chart-box-sm">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={yearlyData} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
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
              formatter={(val, _name, item) => [
                `NT$ ${Number(val).toLocaleString('zh-TW')}（${item.payload.count} 張）`,
                '年度保費',
              ]}
            />
            <Bar dataKey="amount" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
