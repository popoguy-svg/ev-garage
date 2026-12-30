import { describe, expect, it } from 'vitest';
import { computeChargingAnalytics, validateChargingInput } from './chargingAnalytics';
import type { ChargingLog } from './types';

const CAP_LR = 82.7; // LUXGEN n7 LR battery capacity

describe('computeChargingAnalytics', () => {
  it('computes real segment efficiency using prev.endSoc - curr.startSoc, charging loss, and cost/km', () => {
    const logs: ChargingLog[] = [
      {
        id: 'c1',
        vehicleId: 'v1',
        status: 'completed',
        startTime: '2026-10-01T22:00',
        endTime: '2026-10-02T04:00',
        startSoc: 30,
        endSoc: 80,
        odometer: 10000,
        chargerType: '家充慢充',
        stationName: '家裡',
        billedKwh: 45.485, // 10% loss over est 41.35 kWh
        cost: 100,
        isSegmentReset: false,
        notes: '',
        createdAt: '',
      },
      {
        id: 'c2',
        vehicleId: 'v1',
        status: 'completed',
        startTime: '2026-10-10T14:00',
        endTime: '2026-10-10T14:30',
        startSoc: 30, // consumed 80 - 30 = 50% => 41.35 kWh
        endSoc: 80,
        odometer: 10248, // delta 248 km => 248 / 41.35 = ~6.0 km/kWh
        chargerType: '外出快充',
        stationName: 'U-POWER',
        billedKwh: null,
        cost: 350,
        isSegmentReset: false,
        notes: '',
        createdAt: '',
      },
    ];

    const summary = computeChargingAnalytics(logs, CAP_LR);
    expect(summary.count).toBe(2);

    const first = summary.enrichedAsc[0];
    expect(first.estKwh).toBeCloseTo(41.35, 2);
    expect(first.chargingLossPct).toBeCloseTo(10.0, 1);
    expect(first.segmentStatus).toBe('baseline');

    const second = summary.enrichedAsc[1];
    expect(second.deltaKm).toBe(248);
    expect(second.consumedSoc).toBe(50);
    expect(second.consumedKwh).toBeCloseTo(41.35, 2);
    expect(second.efficiencyKmPerKwh).toBeCloseTo(248 / 41.35, 2);
    expect(second.segmentStatus).toBe('valid');

    expect(summary.avgEffKmPerKwh).toBeCloseTo(248 / 41.35, 2);
    expect(summary.totalCost).toBe(450);
    expect(summary.monthlySeries).toHaveLength(1);
    expect(summary.efficiencySeries).toHaveLength(1);
  });

  it('excludes reset segments and invalid SoC discontinuities from average efficiency', () => {
    const logs: ChargingLog[] = [
      {
        id: 'c1',
        vehicleId: 'v1',
        status: 'completed',
        startTime: '2026-11-01T10:00',
        endTime: '2026-11-01T11:00',
        startSoc: 20,
        endSoc: 80,
        odometer: 1000,
        chargerType: '家充慢充',
        stationName: '',
        billedKwh: null,
        cost: null,
        isSegmentReset: false,
        notes: '',
        createdAt: '',
      },
      {
        id: 'c2',
        vehicleId: 'v1',
        status: 'completed',
        startTime: '2026-11-05T10:00',
        endTime: '2026-11-05T11:00',
        startSoc: 40,
        endSoc: 80,
        odometer: 1500,
        chargerType: '外出快充',
        stationName: '',
        billedKwh: null,
        cost: null,
        isSegmentReset: true, // Missed a charge in between!
        notes: '',
        createdAt: '',
      },
      {
        id: 'c3',
        vehicleId: 'v1',
        status: 'completed',
        startTime: '2026-11-09T10:00',
        endTime: '2026-11-09T11:00',
        startSoc: 85, // Higher than previous endSoc 80 -> invalid_soc
        endSoc: 95,
        odometer: 1600,
        chargerType: '家充慢充',
        stationName: '',
        billedKwh: null,
        cost: null,
        isSegmentReset: false,
        notes: '',
        createdAt: '',
      },
    ];

    const summary = computeChargingAnalytics(logs, CAP_LR);
    expect(summary.enrichedAsc[1].segmentStatus).toBe('reset');
    expect(summary.enrichedAsc[2].segmentStatus).toBe('invalid_soc');
    expect(summary.avgEffKmPerKwh).toBeNull();
    expect(summary.efficiencySeries).toHaveLength(0);
  });
});

describe('validateChargingInput', () => {
  it('flags invalid endSoc and endTime order', () => {
    const errs = validateChargingInput({
      status: 'completed',
      startTime: '2026-12-01T12:00',
      endTime: '2026-12-01T11:00',
      startSoc: 60,
      endSoc: 40,
      odometer: 1000,
      billedKwh: -1,
      cost: -10,
    });

    expect(errs.endSoc).toBeTruthy();
    expect(errs.endTime).toBeTruthy();
    expect(errs.billedKwh).toBeTruthy();
    expect(errs.cost).toBeTruthy();
  });
});
