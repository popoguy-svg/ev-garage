import type { ChargingLog } from './types';
import { getYearMonth } from './dateUtils';

export type SegmentStatus = 'baseline' | 'reset' | 'valid' | 'invalid_soc' | 'invalid_odo';

export interface EnrichedChargingLog extends ChargingLog {
  socDiff: number;
  estKwh: number;
  effectiveKwh: number;
  durationMin: number;
  avgPowerKw: number;
  chargingLossPct: number | null;
  unitPrice: number | null;
  deltaKm: number | null;
  consumedSoc: number | null;
  consumedKwh: number | null;
  efficiencyKmPerKwh: number | null;
  whPerKm: number | null;
  segmentStatus: SegmentStatus;
}

export interface MonthlyChargingPoint {
  month: string;
  kwh: number;
  cost: number;
  sessions: number;
}

export interface EfficiencyTrendPoint {
  id: string;
  label: string;
  date: string;
  kmPerKwh: number;
  whPerKm: number;
  deltaKm: number;
  chargerType: string;
}

export interface ChargingAnalyticsSummary {
  enrichedDesc: EnrichedChargingLog[];
  enrichedAsc: EnrichedChargingLog[];
  totalEstKwh: number;
  totalEffectiveKwh: number;
  totalCost: number;
  count: number;
  avgPowerKw: number | null;
  avgEffKmPerKwh: number | null;
  avgWhPerKm: number | null;
  avgCostPerKm: number | null;
  avgUnitPrice: number | null;
  totalValidDeltaKm: number;
  monthlySeries: MonthlyChargingPoint[];
  efficiencySeries: EfficiencyTrendPoint[];
}

export interface ChargingValidationInput {
  status: 'active' | 'completed';
  startTime: string;
  endTime: string | null;
  startSoc: number;
  endSoc: number | null;
  odometer: number;
  billedKwh: number | null;
  cost: number | null;
}

export function validateChargingInput(input: ChargingValidationInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.startTime) {
    errors.startTime = '請填寫開始時間';
  }
  if (!Number.isFinite(input.startSoc) || input.startSoc < 0 || input.startSoc > 100) {
    errors.startSoc = '起始電量需介於 0% 至 100%';
  }
  if (!Number.isFinite(input.odometer) || input.odometer < 0) {
    errors.odometer = '里程數不可為負數';
  }

  if (input.status === 'completed') {
    if (input.endSoc === null || !Number.isFinite(input.endSoc) || input.endSoc < 0 || input.endSoc > 100) {
      errors.endSoc = '結束電量需介於 0% 至 100%';
    } else if (input.endSoc < input.startSoc) {
      errors.endSoc = '結束電量不可低於起始電量';
    }

    if (!input.endTime) {
      errors.endTime = '請填寫結束時間';
    } else if (input.startTime && new Date(input.endTime).getTime() <= new Date(input.startTime).getTime()) {
      errors.endTime = '結束時間必須晚於開始時間';
    }
  }

  if (input.billedKwh !== null && (!Number.isFinite(input.billedKwh) || input.billedKwh < 0)) {
    errors.billedKwh = '實際計費度數不可為負數';
  }
  if (input.cost !== null && (!Number.isFinite(input.cost) || input.cost < 0)) {
    errors.cost = '充電花費不可為負數';
  }

  return errors;
}

export function computeChargingAnalytics(
  logs: ChargingLog[],
  batteryCapacity: number,
): ChargingAnalyticsSummary {
  const cap = Number(batteryCapacity) > 0 ? Number(batteryCapacity) : 82.7;

  const completed = logs
    .filter((c) => c.status === 'completed' && c.endTime && c.endSoc !== null)
    .sort((a, b) => {
      const cmp = a.startTime.localeCompare(b.startTime);
      if (cmp !== 0) return cmp;
      return (Number(a.odometer) || 0) - (Number(b.odometer) || 0);
    });

  let totalEstKwh = 0;
  let totalEffectiveKwh = 0;
  let totalCost = 0;
  let totalCostWithKwh = 0;
  let totalKwhWithCost = 0;
  let powerSum = 0;
  let powerCount = 0;
  let totalValidDeltaKm = 0;
  let totalValidConsumedKwh = 0;

  const monthMap = new Map<string, MonthlyChargingPoint>();
  const efficiencySeries: EfficiencyTrendPoint[] = [];

  const enrichedAsc: EnrichedChargingLog[] = completed.map((log, idx) => {
    const startSoc = Number(log.startSoc) || 0;
    const endSoc = Number(log.endSoc) || 0;
    const socDiff = Math.max(0, endSoc - startSoc);
    const estKwh = (socDiff / 100) * cap;
    const billed = log.billedKwh !== null && log.billedKwh > 0 ? Number(log.billedKwh) : null;
    const effectiveKwh = billed ?? estKwh;

    const startMs = new Date(log.startTime).getTime();
    const endMs = new Date(log.endTime!).getTime();
    const durationMin = Math.max(1, Math.round((endMs - startMs) / 60_000));
    const avgPowerKw = effectiveKwh / (durationMin / 60);

    const chargingLossPct =
      billed !== null && estKwh > 0 && billed >= estKwh
        ? ((billed - estKwh) / estKwh) * 100
        : null;

    const costVal = log.cost !== null && log.cost >= 0 ? Number(log.cost) : null;
    const unitPrice = costVal !== null && costVal > 0 && effectiveKwh > 0 ? costVal / effectiveKwh : null;

    let deltaKm: number | null = null;
    let consumedSoc: number | null = null;
    let consumedKwh: number | null = null;
    let efficiencyKmPerKwh: number | null = null;
    let whPerKm: number | null = null;
    let segmentStatus: SegmentStatus = 'baseline';

    if (idx > 0) {
      if (log.isSegmentReset) {
        segmentStatus = 'reset';
      } else {
        const prev = completed[idx - 1];
        const prevEndSoc = Number(prev.endSoc) || 0;
        const dKm = (Number(log.odometer) || 0) - (Number(prev.odometer) || 0);
        const cSoc = prevEndSoc - startSoc;
        deltaKm = dKm > 0 ? dKm : null;
        consumedSoc = cSoc;

        if (dKm <= 0) {
          segmentStatus = 'invalid_odo';
        } else if (cSoc <= 0) {
          segmentStatus = 'invalid_soc';
        } else {
          consumedKwh = (cSoc / 100) * cap;
          efficiencyKmPerKwh = dKm / consumedKwh;
          whPerKm = (consumedKwh * 1000) / dKm;
          segmentStatus = 'valid';
          totalValidDeltaKm += dKm;
          totalValidConsumedKwh += consumedKwh;

          efficiencySeries.push({
            id: log.id,
            label: log.startTime.slice(5, 10),
            date: log.startTime.slice(0, 10),
            kmPerKwh: Number(efficiencyKmPerKwh.toFixed(2)),
            whPerKm: Math.round(whPerKm),
            deltaKm: dKm,
            chargerType: log.chargerType,
          });
        }
      }
    }

    totalEstKwh += estKwh;
    totalEffectiveKwh += effectiveKwh;
    if (costVal !== null) {
      totalCost += costVal;
      if (costVal > 0 && effectiveKwh > 0) {
        totalCostWithKwh += costVal;
        totalKwhWithCost += effectiveKwh;
      }
    }
    if (avgPowerKw > 0 && avgPowerKw < 500) {
      powerSum += avgPowerKw;
      powerCount += 1;
    }

    const ym = getYearMonth(log.startTime);
    const prevMonth = monthMap.get(ym) ?? { month: ym, kwh: 0, cost: 0, sessions: 0 };
    prevMonth.kwh = Number((prevMonth.kwh + effectiveKwh).toFixed(1));
    prevMonth.cost = Math.round(prevMonth.cost + (costVal ?? 0));
    prevMonth.sessions += 1;
    monthMap.set(ym, prevMonth);

    return {
      ...log,
      socDiff,
      estKwh,
      effectiveKwh,
      durationMin,
      avgPowerKw,
      chargingLossPct,
      unitPrice,
      deltaKm,
      consumedSoc,
      consumedKwh,
      efficiencyKmPerKwh,
      whPerKm,
      segmentStatus,
    };
  });

  const avgEffKmPerKwh =
    totalValidConsumedKwh > 0 ? totalValidDeltaKm / totalValidConsumedKwh : null;
  const avgWhPerKm = totalValidDeltaKm > 0 ? (totalValidConsumedKwh * 1000) / totalValidDeltaKm : null;
  const avgUnitPrice = totalKwhWithCost > 0 ? totalCostWithKwh / totalKwhWithCost : null;
  const avgCostPerKm =
    avgEffKmPerKwh && avgUnitPrice ? avgUnitPrice / avgEffKmPerKwh : null;

  return {
    enrichedDesc: [...enrichedAsc].reverse(),
    enrichedAsc,
    totalEstKwh,
    totalEffectiveKwh,
    totalCost,
    count: completed.length,
    avgPowerKw: powerCount > 0 ? powerSum / powerCount : null,
    avgEffKmPerKwh,
    avgWhPerKm,
    avgCostPerKm,
    avgUnitPrice,
    totalValidDeltaKm,
    monthlySeries: Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
    efficiencySeries,
  };
}
