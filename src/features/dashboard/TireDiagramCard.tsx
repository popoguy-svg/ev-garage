import { useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronUp, Disc } from 'lucide-react';
import { TIRE_EVENT_LABELS } from '../../domain/evPresets';
import { getTireColor } from '../../domain/tires';
import type { TireDepths, TireRecord } from '../../domain/types';

interface TireDiagramCardProps {
  tireSpec: string;
  tireHistory: TireRecord[];
  onMeasure: (current: TireDepths) => void;
  onRotate: (current: TireDepths) => void;
}

const DEFAULT_DEPTHS: TireDepths = { fl: 6.0, fr: 6.0, rl: 6.0, rr: 6.0 };

export function TireDiagramCard({
  tireSpec,
  tireHistory,
  onMeasure,
  onRotate,
}: TireDiagramCardProps) {
  const [showHistory, setShowHistory] = useState(false);
  const latest = tireHistory[0] ?? null;
  const current: TireDepths = latest
    ? { fl: latest.fl, fr: latest.fr, rl: latest.rl, rr: latest.rr }
    : DEFAULT_DEPTHS;

  const wheels: Array<{
    key: keyof TireDepths;
    x: number;
    y: number;
    tx: number;
    ty: number;
    label: string;
  }> = [
    { key: 'fl', x: 26, y: 60, tx: 43, ty: 90, label: '左前輪' },
    { key: 'fr', x: 200, y: 60, tx: 217, ty: 90, label: '右前輪' },
    { key: 'rl', x: 26, y: 226, tx: 43, ty: 256, label: '左後輪' },
    { key: 'rr', x: 200, y: 226, tx: 217, ty: 256, label: '右後輪' },
  ];

  return (
    <div className="section-stack" style={{ gap: 14 }}>
      <div className="flex-between">
        <div>
          <h2 className="card-title" style={{ fontSize: '1.0625rem' }}>
            <Disc size={18} className="text-cyan" />
            <span>四輪胎紋圖</span>
          </h2>
          <p className="section-subtitle">點擊輪胎更新深度 (mm) · {tireSpec}</p>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="tire-svg-wrap">
          <svg viewBox="0 0 260 350" style={{ width: '100%', height: 'auto', userSelect: 'none' }}>
            <text x="130" y="18" textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontWeight="600" letterSpacing="2">
              FRONT 車頭
            </text>

            <line x1="56" y1="92" x2="204" y2="92" stroke="var(--border-strong)" strokeWidth="3" strokeDasharray="4 4" />
            <line x1="56" y1="258" x2="204" y2="258" stroke="var(--border-strong)" strokeWidth="3" strokeDasharray="4 4" />

            <rect
              x="68"
              y="32"
              width="124"
              height="286"
              rx="44"
              fill="var(--bg-surface-muted)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <path
              d="M 84 92 Q 130 75 176 92 L 170 138 Q 130 128 90 138 Z"
              fill="rgba(6,182,212,0.14)"
              stroke="rgba(6,182,212,0.42)"
              strokeWidth="1.5"
            />
            <rect
              x="88"
              y="144"
              width="84"
              height="92"
              rx="14"
              fill="var(--bg-hover)"
              stroke="var(--border-strong)"
              strokeWidth="1.2"
            />
            <path
              d="M 92 244 Q 130 252 168 244 L 174 280 Q 130 290 86 280 Z"
              fill="rgba(6,182,212,0.12)"
              stroke="rgba(6,182,212,0.32)"
              strokeWidth="1.5"
            />
            <path d="M 82 40 Q 100 34 114 40" stroke="#06b6d4" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M 146 40 Q 160 34 178 40" stroke="#06b6d4" strokeWidth="3" strokeLinecap="round" fill="none" />
            <line x1="86" y1="308" x2="174" y2="308" stroke="#f43f5e" strokeWidth="3" strokeLinecap="round" />

            {wheels.map((w) => {
              const val = current[w.key];
              const color = getTireColor(val);
              return (
                <g
                  key={w.key}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onMeasure(current)}
                  role="button"
                  aria-label={`${w.label} 胎紋 ${val.toFixed(1)} mm`}
                >
                  <rect
                    x={w.x}
                    y={w.y}
                    width="34"
                    height="64"
                    rx="8"
                    fill={color}
                    fillOpacity="0.2"
                    stroke={color}
                    strokeWidth="2.5"
                  />
                  <text
                    x={w.tx}
                    y={w.ty}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {val.toFixed(1)}
                  </text>
                  <text x={w.tx} y={w.ty + 14} textAnchor="middle" fill="var(--text-muted)" fontSize="9">
                    mm
                  </text>
                </g>
              );
            })}

            <text x="130" y="342" textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontWeight="600" letterSpacing="2">
              REAR 車尾
            </text>
          </svg>
        </div>

        <div
          className="flex-between text-xs text-muted"
          style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}
        >
          <span className="tabular-nums">
            最後量測：{latest ? `${latest.date}` : '尚未紀錄'}
          </span>
          <button
            type="button"
            className="text-cyan font-bold"
            onClick={() => onMeasure(current)}
          >
            編輯數值
          </button>
        </div>

        <button
          type="button"
          id="btn-rotate-tires"
          className="btn btn-secondary btn-block"
          onClick={() => onRotate(current)}
        >
          <ArrowUpDown size={15} className="text-cyan" />
          <span>執行四輪調胎（支援交叉對調）</span>
        </button>

        {tireHistory.length > 0 && (
          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-block"
              onClick={() => setShowHistory((s) => !s)}
            >
              <span>量測與調胎歷史（{tireHistory.length}）</span>
              {showHistory ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showHistory && (
              <div className="data-table-wrap" style={{ marginTop: 8 }}>
                <table className="data-table tabular-nums">
                  <thead>
                    <tr>
                      <th>日期</th>
                      <th>里程</th>
                      <th>類型</th>
                      <th>FL/FR</th>
                      <th>RL/RR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tireHistory.map((h) => (
                      <tr key={h.id}>
                        <td>{h.date}</td>
                        <td>{h.odometer.toLocaleString('zh-TW')}</td>
                        <td>{TIRE_EVENT_LABELS[h.eventType]}</td>
                        <td>
                          {h.fl.toFixed(1)} / {h.fr.toFixed(1)}
                        </td>
                        <td>
                          {h.rl.toFixed(1)} / {h.rr.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
