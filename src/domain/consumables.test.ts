import { describe, expect, it } from 'vitest';
import { computeConsumableLastState, evaluateConsumable } from './consumables';
import type { Consumable, MaintenanceLog } from './types';

const baseItem: Consumable = {
  id: 'veh1_tire_rotation',
  vehicleId: 'veh1',
  name: '輪胎對調',
  intervalKm: 10000,
  intervalMonths: 12,
  warningThresholdPct: 85,
  lastKm: 9200,
  lastDate: '2025-11-18',
  baselineKm: 0,
  baselineDate: '2024-12-15',
  notes: '',
  enabled: true,
  sortOrder: 0,
};

describe('evaluateConsumable', () => {
  it('returns good when below warning threshold on both km and time', () => {
    const res = evaluateConsumable(baseItem, 12000, '2026-02-01');
    expect(res.status).toBe('good');
    expect(res.kmRem).toBe(7200);
    expect(res.daysRem).toBeGreaterThan(200);
  });

  it('returns warning when mileage reaches warning threshold or <= 1000km remaining', () => {
    const res = evaluateConsumable(baseItem, 18300, '2026-05-01');
    expect(res.status).toBe('warning');
    expect(res.kmRem).toBe(900);
  });

  it('returns overdue when mileage or time is exceeded', () => {
    const resKm = evaluateConsumable(baseItem, 19500, '2026-05-01');
    expect(resKm.status).toBe('overdue');
    expect(resKm.kmRem).toBe(-300);

    const resTime = evaluateConsumable(baseItem, 10000, '2026-12-01');
    expect(resTime.status).toBe('overdue');
    expect(resTime.daysRem).toBeLessThan(0);
  });

  it('handles time-only consumables (intervalKm = 0)', () => {
    const battery12v: Consumable = { ...baseItem, intervalKm: 0, intervalMonths: 24, lastDate: '2025-01-01' };
    const res = evaluateConsumable(battery12v, 99000, '2025-06-01');
    expect(res.kmRem).toBeNull();
    expect(res.status).toBe('good');
  });
});

describe('computeConsumableLastState', () => {
  it('picks the latest maintenance log matching resetConsumables (tie-break odometer)', () => {
    const logs: MaintenanceLog[] = [
      {
        id: 'm1',
        vehicleId: 'veh1',
        date: '2025-05-01',
        odometer: 5000,
        category: '輪胎',
        title: '第一次對調',
        cost: 0,
        shop: '',
        resetConsumables: ['veh1_tire_rotation'],
        notes: '',
        photoIds: [],
        createdAt: '',
      },
      {
        id: 'm2',
        vehicleId: 'veh1',
        date: '2025-11-18',
        odometer: 9200,
        category: '輪胎',
        title: '第二次對調',
        cost: 800,
        shop: '輪胎行',
        resetConsumables: ['veh1_tire_rotation'],
        notes: '',
        photoIds: [],
        createdAt: '',
      },
    ];

    expect(computeConsumableLastState(baseItem, logs)).toEqual({
      lastKm: 9200,
      lastDate: '2025-11-18',
    });

    // Simulate deleting latest log m2 -> falls back to m1
    expect(computeConsumableLastState(baseItem, [logs[0]])).toEqual({
      lastKm: 5000,
      lastDate: '2025-05-01',
    });

    // Simulate deleting all logs -> falls back to baselineKm/baselineDate
    expect(computeConsumableLastState(baseItem, [])).toEqual({
      lastKm: 0,
      lastDate: '2024-12-15',
    });
  });
});
