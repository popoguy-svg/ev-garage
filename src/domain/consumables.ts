import type { Consumable, MaintenanceLog } from './types';
import { addMonths, diffDays, getTodayStr } from './dateUtils';

export type ConsumableStatus = 'good' | 'warning' | 'overdue';

export interface EvaluatedConsumable extends Consumable {
  kmUsed: number | null;
  kmRem: number | null;
  daysRem: number | null;
  dueDate: string | null;
  progress: number;
  rawPct: number;
  status: ConsumableStatus;
}

export function evaluateConsumable(
  item: Consumable,
  currentOdo: number,
  today = getTodayStr(),
): EvaluatedConsumable {
  const safeOdo = Number(currentOdo) || 0;
  const threshold = Math.min(99, Math.max(50, Number(item.warningThresholdPct) || 85));

  let kmPct = 0;
  let kmUsed: number | null = null;
  let kmRem: number | null = null;
  if (item.intervalKm > 0) {
    kmUsed = Math.max(0, safeOdo - (Number(item.lastKm) || 0));
    kmRem = item.intervalKm - kmUsed;
    kmPct = (kmUsed / item.intervalKm) * 100;
  }

  let timePct = 0;
  let daysRem: number | null = null;
  let dueDate: string | null = null;
  if (item.intervalMonths > 0 && item.lastDate) {
    dueDate = addMonths(item.lastDate, item.intervalMonths);
    const totalDays = Math.max(1, diffDays(dueDate, item.lastDate));
    daysRem = diffDays(dueDate, today);
    timePct = ((totalDays - daysRem) / totalDays) * 100;
  }

  const rawPct = Math.max(kmPct, timePct);
  let status: ConsumableStatus = 'good';
  if (
    rawPct >= 100 ||
    (kmRem !== null && kmRem <= 0) ||
    (daysRem !== null && daysRem <= 0)
  ) {
    status = 'overdue';
  } else if (
    rawPct >= threshold ||
    (kmRem !== null && kmRem <= 1000) ||
    (daysRem !== null && daysRem <= 30)
  ) {
    status = 'warning';
  }

  return {
    ...item,
    kmUsed,
    kmRem,
    daysRem,
    dueDate,
    progress: Math.min(100, Math.max(0, Math.round(rawPct))),
    rawPct,
    status,
  };
}

export function computeConsumableLastState(
  consumable: Pick<Consumable, 'id' | 'baselineKm' | 'baselineDate'>,
  maintenanceLogs: MaintenanceLog[],
): { lastKm: number; lastDate: string } {
  const matched = maintenanceLogs
    .filter((log) => Array.isArray(log.resetConsumables) && log.resetConsumables.includes(consumable.id))
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (Number(b.odometer) || 0) - (Number(a.odometer) || 0);
    });

  if (matched.length > 0) {
    return {
      lastKm: Number(matched[0].odometer) || 0,
      lastDate: matched[0].date,
    };
  }

  return {
    lastKm: Number(consumable.baselineKm) || 0,
    lastDate: consumable.baselineDate,
  };
}
