import { describe, expect, it } from 'vitest';
import {
  buildRenewalDraft,
  computeAnnualInsuranceSpend,
  evaluateInsurancePolicies,
  evaluateRoadsideQuota,
  flattenInsuranceClaims,
} from './insurance';
import type { InsurancePolicy } from './types';

function makePolicy(overrides: Partial<InsurancePolicy> = {}): InsurancePolicy {
  return {
    id: overrides.id ?? 'ins_1',
    vehicleId: 'veh_1',
    policyType: 'combined',
    insurer: '國泰產險',
    policyNumber: 'POL-001',
    startDate: '2026-01-20',
    endDate: '2027-01-20',
    totalPremium: 26500,
    coverages: [
      { id: 'cov_1', code: '21', name: '強制責任險', amount: '體傷 20萬 / 死殘 200萬', deductible: '無', premium: 689 },
      { id: 'cov_2', code: '65', name: '乙式車體損失險（純電）', amount: '106.2萬', deductible: '無自負額', premium: 7371 },
    ],
    specialClauses: ['CB06 新約定駕駛人條款'],
    compulsoryPolicyNumber: 'COMP-001',
    driverInjuryPolicyNumber: 'DRV-001',
    namedDrivers: '王小明、陳小華',
    claimCoefficient: '責任 -0.3 · 車體 -0.6',
    replacementValue: '124.9 萬元',
    agentName: '陳業務',
    agentPhone: '0912-345-678',
    claimsPhone: '0800-036-599',
    roadsidePhone: '0800-020-345',
    roadsideInfo: '贈送 100 公里／加購 2 萬 × 3 次',
    claims: [],
    notes: '',
    photoIds: [],
    pdfIds: [],
    createdAt: '2026-01-20T00:00:00.000Z',
    ...overrides,
  };
}

describe('insurance domain logic', () => {
  it('flags expiring policies within 45 days and marks older policies historical', () => {
    const oldPolicy = makePolicy({
      id: 'ins_old',
      startDate: '2024-12-15',
      endDate: '2025-12-15',
      totalPremium: 34800,
    });
    const currentPolicy = makePolicy({
      id: 'ins_cur',
      startDate: '2026-01-20',
      endDate: '2027-01-20',
      totalPremium: 26500,
    });

    const summary = evaluateInsurancePolicies([oldPolicy, currentPolicy], '2026-12-31', 45);
    const evaluatedOld = summary.evaluated.find((p) => p.id === 'ins_old')!;
    const evaluatedCur = summary.evaluated.find((p) => p.id === 'ins_cur')!;

    expect(evaluatedOld.isHistorical).toBe(true);
    expect(evaluatedOld.status).toBe('historical');
    expect(evaluatedCur.status).toBe('expiring');
    expect(evaluatedCur.daysRemaining).toBe(20);
    expect(summary.expiringCount).toBe(1);
    expect(summary.expiredCount).toBe(0);
    expect(summary.totalPremium).toBe(61300);
    expect(summary.latestCompulsory?.id).toBe('ins_cur');
    expect(summary.latestVoluntary?.id).toBe('ins_cur');
  });

  it('tracks expired status only when no newer policy supersedes the track', () => {
    const compExpired = makePolicy({
      id: 'ins_comp',
      policyType: 'compulsory',
      startDate: '2025-10-01',
      endDate: '2026-10-01',
    });
    const volActive = makePolicy({
      id: 'ins_vol',
      policyType: 'voluntary',
      startDate: '2026-06-01',
      endDate: '2027-06-01',
    });

    const summary = evaluateInsurancePolicies([compExpired, volActive], '2026-12-31');
    expect(summary.latestCompulsory?.id).toBe('ins_comp');
    expect(summary.latestCompulsory?.status).toBe('expired');
    expect(summary.latestVoluntary?.id).toBe('ins_vol');
    expect(summary.latestVoluntary?.status).toBe('active');
    expect(summary.expiredCount).toBe(1);
  });

  it('does not alert on an older policy if a future renewal already exists', () => {
    const current = makePolicy({
      id: 'ins_cur',
      startDate: '2025-12-31',
      endDate: '2026-12-31',
    });
    const nextYear = makePolicy({
      id: 'ins_next',
      startDate: '2026-12-31',
      endDate: '2027-12-31',
    });

    const summary = evaluateInsurancePolicies([current, nextYear], '2026-12-30');
    const evCur = summary.evaluated.find((p) => p.id === 'ins_cur')!;
    const evNext = summary.evaluated.find((p) => p.id === 'ins_next')!;

    expect(evCur.status).toBe('historical');
    expect(evNext.status).toBe('upcoming');
    expect(summary.expiringCount).toBe(0);
    expect(summary.expiredCount).toBe(0);
  });

  it('builds a renewal draft shifting dates by +12 months and clearing policyNumber/claims/attachments', () => {
    const policy = makePolicy({
      roadsideQuotas: [
        {
          id: 'rsq_1',
          label: '0W 加購道路救援',
          cardNumber: 'CARD-001',
          maxCount: 3,
          freeDistanceKm: null,
          limitPerUseAmount: 20000,
          cooldownHours: 24,
          usages: [
            {
              id: 'rsu_1',
              date: '2026-06-01T10:00',
              reason: '故障拖吊',
              distanceKm: 15,
              cost: 2000,
              location: '桃園',
              notes: '',
            },
          ],
        },
      ],
      claims: [
        {
          id: 'clm_1',
          date: '2026-05-01',
          reason: '前保桿擦撞',
          claimAmount: 18000,
          affectsNextYearCoeff: true,
          notes: '出險一次',
        },
      ],
      photoIds: ['pho_1'],
      pdfIds: ['pdf_1'],
      notes: '舊年度備註',
    });

    const draft = buildRenewalDraft(policy);
    expect(draft.startDate).toBe('2027-01-20');
    expect(draft.endDate).toBe('2028-01-20');
    expect(draft.insurer).toBe('國泰產險');
    expect(draft.claimsPhone).toBe('0800-036-599');
    expect(draft.roadsidePhone).toBe('0800-020-345');
    expect(draft.namedDrivers).toBe('王小明、陳小華');
    expect(draft.specialClauses).toEqual(['CB06 新約定駕駛人條款']);
    expect(draft.policyNumber).toBe('');
    expect(draft.compulsoryPolicyNumber).toBe('');
    expect(draft.driverInjuryPolicyNumber).toBe('');
    expect(draft.claims).toEqual([]);
    expect(draft.notes).toBe('');
    expect(draft.photoIds).toEqual([]);
    expect(draft.pdfIds).toEqual([]);
    expect(draft.coverages).toHaveLength(2);
    expect(draft.coverages[0].id).not.toBe('cov_1');
    expect(draft.coverages[0].code).toBe('21');
    expect(draft.roadsideQuotas).toHaveLength(1);
    expect(draft.roadsideQuotas[0].id).not.toBe('rsq_1');
    expect(draft.roadsideQuotas[0].cardNumber).toBe('');
    expect(draft.roadsideQuotas[0].usages).toEqual([]);
  });

  it('evaluates roadside quota remaining count and 24-hour cooldown state', () => {
    const card = {
      id: 'rsq_test',
      label: '0W 加購',
      cardNumber: 'C1',
      maxCount: 3,
      freeDistanceKm: null,
      limitPerUseAmount: 20000,
      cooldownHours: 24,
      usages: [
        {
          id: 'u1',
          date: '2026-12-30T20:00',
          reason: '故障拖吊',
          distanceKm: 12,
          cost: 2200,
          location: '中壢',
          notes: '',
        },
      ],
    };

    const inCooldown = evaluateRoadsideQuota(card, '2026-12-31T08:00:00');
    expect(inCooldown.usedCount).toBe(1);
    expect(inCooldown.remainingCount).toBe(2);
    expect(inCooldown.totalCost).toBe(2200);
    expect(inCooldown.isInCooldown24h).toBe(true);
    expect(inCooldown.cooldownRemainingHours).toBe(12);

    const outCooldown = evaluateRoadsideQuota(card, '2027-01-01T10:00:00');
    expect(outCooldown.isInCooldown24h).toBe(false);
    expect(outCooldown.cooldownRemainingHours).toBe(0);
  });

  it('flattens claims with active cases prioritized before closed cases', () => {
    const pol = makePolicy({
      claims: [
        {
          id: 'c_closed',
          date: '2026-12-20',
          reason: '已結案舊案',
          claimAmount: 10000,
          selfPaidAmount: 1000,
          affectsNextYearCoeff: false,
          notes: '',
          status: 'closed',
        },
        {
          id: 'c_active',
          date: '2026-12-01',
          reason: '維修中案件',
          claimAmount: 25000,
          selfPaidAmount: 0,
          affectsNextYearCoeff: true,
          notes: '',
          status: 'repairing',
        },
      ],
    });

    const summary = flattenInsuranceClaims([pol]);
    expect(summary.activeCount).toBe(1);
    expect(summary.totalClaimAmount).toBe(35000);
    expect(summary.totalSelfPaid).toBe(1000);
    expect(summary.items[0].id).toBe('c_active');
    expect(summary.items[1].id).toBe('c_closed');
  });

  it('aggregates annual insurance spend sorted by year ascending', () => {
    const result = computeAnnualInsuranceSpend([
      makePolicy({ id: 'a', startDate: '2026-01-20', totalPremium: 26500 }),
      makePolicy({ id: 'b', startDate: '2024-12-15', totalPremium: 34800 }),
      makePolicy({ id: 'c', startDate: '2026-03-10', totalPremium: 1500 }),
    ]);

    expect(result).toEqual([
      { year: '2024', amount: 34800, count: 1 },
      { year: '2026', amount: 28000, count: 2 },
    ]);
  });
});
