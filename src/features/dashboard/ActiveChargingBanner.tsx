import { useEffect, useState } from 'react';
import { CheckCircle2, Zap } from 'lucide-react';
import type { ChargingLog } from '../../domain/types';
import { formatDateTimeDisplay, formatDuration } from '../../domain/dateUtils';

interface ActiveChargingBannerProps {
  session: ChargingLog;
  onComplete: () => void;
}

export function ActiveChargingBanner({ session, onComplete }: ActiveChargingBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const elapsedMin = Math.max(0, Math.round((nowMs - new Date(session.startTime).getTime()) / 60_000));

  return (
    <div className="charging-banner">
      <div className="flex-row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <div className="charging-banner-icon" aria-hidden="true">
          <Zap size={22} />
        </div>
        <div>
          <div className="flex-row" style={{ gap: 8 }}>
            <span
              className="badge"
              style={{ background: 'rgba(255,255,255,0.22)', color: '#fff' }}
            >
              充電中
            </span>
            <span style={{ fontSize: '0.78125rem', opacity: 0.92 }}>
              {session.chargerType}
              {session.stationName ? ` · ${session.stationName}` : ''}
            </span>
          </div>
          <div style={{ fontSize: '1.0625rem', fontWeight: 700, marginTop: 4 }} className="tabular-nums">
            起始電量 {session.startSoc}% · 已充 {formatDuration(elapsedMin)}
          </div>
          <div style={{ fontSize: '0.75rem', opacity: 0.85, marginTop: 2 }} className="tabular-nums">
            開始時間：{formatDateTimeDisplay(session.startTime)} · 里程 {session.odometer.toLocaleString('zh-TW')} km
          </div>
        </div>
      </div>

      <button type="button" className="btn btn-white" onClick={onComplete}>
        <CheckCircle2 size={17} />
        <span>結束充電並補登</span>
      </button>
    </div>
  );
}
