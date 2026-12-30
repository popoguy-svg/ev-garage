import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import type { ChargingAnalyticsSummary } from '../../domain/chargingAnalytics';
import type { EvaluatedConsumable } from '../../domain/consumables';
import { formatDateTimeDisplay, getTodayStr } from '../../domain/dateUtils';
import { TIRE_EVENT_LABELS } from '../../domain/evPresets';
import type { CleaningLog, MaintenanceLog, TireRecord, Vehicle } from '../../domain/types';

interface PrintReportModalProps {
  open: boolean;
  vehicle: Vehicle;
  evaluatedConsumables: EvaluatedConsumable[];
  tireHistory: TireRecord[];
  chargingAnalytics: ChargingAnalyticsSummary;
  maintenanceLogs: MaintenanceLog[];
  cleaningLogs: CleaningLog[];
  photoUrls: Record<string, string>;
  onClose: () => void;
}

export function PrintReportModal({
  open,
  vehicle,
  evaluatedConsumables,
  tireHistory,
  chargingAnalytics,
  maintenanceLogs,
  cleaningLogs,
  photoUrls,
  onClose,
}: PrintReportModalProps) {
  const [includeConsumables, setIncludeConsumables] = useState(true);
  const [includeTires, setIncludeTires] = useState(true);
  const [includeCharging, setIncludeCharging] = useState(true);
  const [includeMaintenance, setIncludeMaintenance] = useState(true);
  const [includeCleaning, setIncludeCleaning] = useState(true);
  const [includePhotos, setIncludePhotos] = useState(false);

  const totalMaintCost = maintenanceLogs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const totalCleanCost = cleaningLogs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const latestTire = tireHistory[0] ?? null;

  const attachedPhotos: Array<{ url: string; caption: string }> = [];
  if (includePhotos) {
    for (const m of maintenanceLogs) {
      for (const pid of m.photoIds || []) {
        if (photoUrls[pid]) attachedPhotos.push({ url: photoUrls[pid], caption: `保養 · ${m.date} ${m.title}` });
      }
    }
    for (const c of cleaningLogs) {
      for (const pid of c.photoIds || []) {
        if (photoUrls[pid]) attachedPhotos.push({ url: photoUrls[pid], caption: `清潔 · ${c.date}` });
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      className="print-modal-backdrop"
      title={
        <>
          <FileText size={20} className="text-emerald" />
          <span>數位養車履歷預覽（A4 列印 / 存 PDF）</span>
        </>
      }
    >
      <div className="no-print form-grid" style={{ gap: 10 }}>
        <div className="flex-between flex-wrap">
          <div className="chips-wrap">
            <label className="checkbox-row">
              <input type="checkbox" checked={includeConsumables} onChange={(e) => setIncludeConsumables(e.target.checked)} />
              <span>耗材狀態</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeTires} onChange={(e) => setIncludeTires(e.target.checked)} />
              <span>四輪胎紋</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeCharging} onChange={(e) => setIncludeCharging(e.target.checked)} />
              <span>充電統計</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeMaintenance} onChange={(e) => setIncludeMaintenance(e.target.checked)} />
              <span>保養履歷</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeCleaning} onChange={(e) => setIncludeCleaning(e.target.checked)} />
              <span>清潔美容</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includePhotos} onChange={(e) => setIncludePhotos(e.target.checked)} />
              <span>附照片縮圖</span>
            </label>
          </div>
          <button type="button" id="btn-trigger-print" className="btn btn-emerald" onClick={() => window.print()}>
            <Printer size={16} />
            <span>列印 / 另存 PDF</span>
          </button>
        </div>
      </div>

      <div id="print-report-sheet" className="report-preview-shell">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            borderBottom: '2px solid #0f172a',
            paddingBottom: 12,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#0891b2', letterSpacing: '0.06em' }}>
              EV GARAGE · 數位養車履歷報告
            </div>
            <h1>
              {vehicle.name}
              {vehicle.plateNumber ? `（${vehicle.plateNumber}）` : ''}
            </h1>
            {vehicle.nickname && (
              <div style={{ fontSize: 11, color: '#475569' }}>愛車暱稱：{vehicle.nickname}</div>
            )}
          </div>
          <div style={{ textAlign: 'right', fontSize: 11, color: '#475569' }}>
            <div>產出日期：{getTodayStr()}</div>
            <div>
              總里程：<strong>{vehicle.odometer.toLocaleString('zh-TW')} km</strong> · 交車：{vehicle.purchaseDate}
            </div>
            <div>
              電池：<strong>{vehicle.batteryCapacity} kWh</strong> · 規格：{vehicle.chargePort} · 胎規：{vehicle.tireSpec}
            </div>
          </div>
        </div>

        <div className="report-kpi-row">
          <div className="report-kpi-box">
            <div style={{ fontSize: 10, color: '#64748b' }}>累計養車總花費</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>
              NT$ {(totalMaintCost + Math.round(chargingAnalytics.totalCost) + totalCleanCost).toLocaleString('zh-TW')}
            </div>
          </div>
          <div className="report-kpi-box">
            <div style={{ fontSize: 10, color: '#64748b' }}>平均真實電耗</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>
              {chargingAnalytics.avgEffKmPerKwh ? `${chargingAnalytics.avgEffKmPerKwh.toFixed(2)} km/kWh` : '--'}
            </div>
          </div>
          <div className="report-kpi-box">
            <div style={{ fontSize: 10, color: '#64748b' }}>累計補電 / 次數</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>
              {chargingAnalytics.totalEffectiveKwh.toFixed(1)} kWh / {chargingAnalytics.count} 次
            </div>
          </div>
          <div className="report-kpi-box">
            <div style={{ fontSize: 10, color: '#64748b' }}>最新胎紋 (FL/FR/RL/RR)</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>
              {latestTire
                ? `${latestTire.fl.toFixed(1)} / ${latestTire.fr.toFixed(1)} / ${latestTire.rl.toFixed(1)} / ${latestTire.rr.toFixed(1)}`
                : '--'}
            </div>
          </div>
        </div>

        {includeConsumables && evaluatedConsumables.length > 0 && (
          <div className="report-section">
            <h2>一、耗材健康狀態（共 {evaluatedConsumables.length} 項）</h2>
            <table className="report-table">
              <thead>
                <tr>
                  <th>耗材名稱</th>
                  <th>保養週期</th>
                  <th>上次施作</th>
                  <th>剩餘里程 / 天數</th>
                  <th>狀態</th>
                </tr>
              </thead>
              <tbody>
                {evaluatedConsumables.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>
                      {[c.intervalKm > 0 ? `${c.intervalKm.toLocaleString('zh-TW')} km` : '', c.intervalMonths > 0 ? `${c.intervalMonths} 個月` : ''].filter(Boolean).join(' / ')}
                    </td>
                    <td>{c.lastDate}（{c.lastKm.toLocaleString('zh-TW')} km）</td>
                    <td>
                      {c.kmRem !== null ? `${c.kmRem.toLocaleString('zh-TW')} km` : '不限里程'} ／{' '}
                      {c.daysRem !== null ? `${c.daysRem} 天` : '不限時間'}
                    </td>
                    <td>{c.status === 'overdue' ? '已逾期' : c.status === 'warning' ? '即將到期' : '正常'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {includeTires && tireHistory.length > 0 && (
          <div className="report-section">
            <h2>二、四輪胎紋與調胎歷史（共 {tireHistory.length} 筆）</h2>
            <table className="report-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>里程</th>
                  <th>事件</th>
                  <th>FL / FR / RL / RR (mm)</th>
                  <th>備註</th>
                </tr>
              </thead>
              <tbody>
                {tireHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{h.date}</td>
                    <td>{h.odometer.toLocaleString('zh-TW')} km</td>
                    <td>{TIRE_EVENT_LABELS[h.eventType]}</td>
                    <td>{h.fl.toFixed(1)} / {h.fr.toFixed(1)} / {h.rl.toFixed(1)} / {h.rr.toFixed(1)}</td>
                    <td>{h.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {includeCharging && chargingAnalytics.enrichedDesc.length > 0 && (
          <div className="report-section">
            <h2>
              三、充電摘要與紀錄（共 {chargingAnalytics.count} 筆，累計 NT$ {Math.round(chargingAnalytics.totalCost).toLocaleString('zh-TW')}）
            </h2>
            <table className="report-table">
              <thead>
                <tr>
                  <th>開始時間</th>
                  <th>類型 / 地點</th>
                  <th>電量</th>
                  <th>度數 / 功率</th>
                  <th>區間電耗</th>
                  <th style={{ textAlign: 'right' }}>花費</th>
                </tr>
              </thead>
              <tbody>
                {chargingAnalytics.enrichedDesc.map((c) => (
                  <tr key={c.id}>
                    <td>{formatDateTimeDisplay(c.startTime)}</td>
                    <td>{c.chargerType}{c.stationName ? ` · ${c.stationName}` : ''}</td>
                    <td>{c.startSoc}% → {c.endSoc}%</td>
                    <td>{c.effectiveKwh.toFixed(1)} kWh ({c.avgPowerKw.toFixed(1)} kW)</td>
                    <td>{c.efficiencyKmPerKwh ? `${c.efficiencyKmPerKwh.toFixed(2)} km/kWh` : '--'}</td>
                    <td style={{ textAlign: 'right' }}>{c.cost !== null ? `NT$ ${c.cost.toLocaleString('zh-TW')}` : '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {includeMaintenance && maintenanceLogs.length > 0 && (
          <div className="report-section">
            <h2>
              四、保養與維修履歷（共 {maintenanceLogs.length} 筆，累計 NT$ {totalMaintCost.toLocaleString('zh-TW')}）
            </h2>
            <table className="report-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>里程</th>
                  <th>分類</th>
                  <th>項目與明細</th>
                  <th>店家 / DIY</th>
                  <th style={{ textAlign: 'right' }}>費用</th>
                </tr>
              </thead>
              <tbody>
                {maintenanceLogs.map((m) => (
                  <tr key={m.id}>
                    <td>{m.date}</td>
                    <td>{m.odometer.toLocaleString('zh-TW')} km</td>
                    <td>{m.category}</td>
                    <td>
                      <strong>{m.title}</strong>
                      {m.notes && <div style={{ color: '#64748b', fontSize: 10 }}>{m.notes}</div>}
                    </td>
                    <td>{m.shop || '--'}</td>
                    <td style={{ textAlign: 'right' }}>NT$ {m.cost.toLocaleString('zh-TW')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {includeCleaning && cleaningLogs.length > 0 && (
          <div className="report-section">
            <h2>
              五、清潔與美容紀錄（共 {cleaningLogs.length} 筆，累計 NT$ {totalCleanCost.toLocaleString('zh-TW')}）
            </h2>
            <table className="report-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>施作項目</th>
                  <th>地點</th>
                  <th>備註</th>
                  <th style={{ textAlign: 'right' }}>花費</th>
                </tr>
              </thead>
              <tbody>
                {cleaningLogs.map((c) => (
                  <tr key={c.id}>
                    <td>{c.date}</td>
                    <td>{c.items.join('、')}</td>
                    <td>{c.location || '--'}</td>
                    <td>{c.notes}</td>
                    <td style={{ textAlign: 'right' }}>{c.cost !== null ? `NT$ ${c.cost.toLocaleString('zh-TW')}` : '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {includePhotos && attachedPhotos.length > 0 && (
          <div className="report-section">
            <h2>六、附件照片縮圖（共 {attachedPhotos.length} 張）</h2>
            <div className="report-photo-grid">
              {attachedPhotos.map((p, i) => (
                <div key={`${p.url}_${i}`} className="report-photo-item">
                  <img src={p.url} alt={p.caption} />
                  <div className="report-photo-caption">{p.caption}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
