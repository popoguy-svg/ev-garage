import { addMonths, diffDays, makeId } from './dateUtils';
import type {
  ClaimCaseStatus,
  InsuranceClaimRecord,
  InsurancePolicy,
  InsurancePolicyType,
  RoadsideQuotaCard,
  RoadsideUsageRecord,
} from './types';

export const INSURANCE_WARNING_DAYS = 45;

export type InsuranceStatus = 'active' | 'expiring' | 'expired' | 'upcoming' | 'historical';

export interface EvaluatedInsurancePolicy extends InsurancePolicy {
  status: InsuranceStatus;
  daysRemaining: number;
  isHistorical: boolean;
  totalClaimAmount: number;
}

export interface InsuranceSummary {
  evaluated: EvaluatedInsurancePolicy[];
  latestCompulsory: EvaluatedInsurancePolicy | null;
  latestVoluntary: EvaluatedInsurancePolicy | null;
  expiringCount: number;
  expiredCount: number;
  totalPremium: number;
}

function comparePoliciesDesc(a: InsurancePolicy, b: InsurancePolicy): number {
  const endCmp = b.endDate.localeCompare(a.endDate);
  if (endCmp !== 0) return endCmp;
  const startCmp = b.startDate.localeCompare(a.startDate);
  if (startCmp !== 0) return startCmp;
  return b.createdAt.localeCompare(a.createdAt);
}

function coversCompulsory(type: InsurancePolicyType): boolean {
  return type === 'compulsory' || type === 'combined';
}

function coversVoluntary(type: InsurancePolicyType): boolean {
  return type === 'voluntary' || type === 'combined';
}

export function evaluateInsurancePolicies(
  policies: InsurancePolicy[],
  todayStr: string,
  warningDays = INSURANCE_WARNING_DAYS,
): InsuranceSummary {
  const sorted = [...policies].sort(comparePoliciesDesc);

  const compTrack = sorted.filter((p) => coversCompulsory(p.policyType));
  const volTrack = sorted.filter((p) => coversVoluntary(p.policyType));

  const maxCompEndDate = compTrack.length > 0 ? compTrack[0].endDate : null;
  const maxVolEndDate = volTrack.length > 0 ? volTrack[0].endDate : null;

  const evaluated: EvaluatedInsurancePolicy[] = sorted.map((p) => {
    const hasComp = coversCompulsory(p.policyType);
    const hasVol = coversVoluntary(p.policyType);

    const compSuperseded = !hasComp || (maxCompEndDate !== null && maxCompEndDate > p.endDate);
    const volSuperseded = !hasVol || (maxVolEndDate !== null && maxVolEndDate > p.endDate);
    const isHistorical = compSuperseded && volSuperseded;

    const daysRemaining = diffDays(p.endDate, todayStr);
    const totalClaimAmount = (p.claims || []).reduce(
      (sum, c) => sum + (Number(c.claimAmount) || 0),
      0,
    );

    let status: InsuranceStatus;
    if (isHistorical) {
      status = 'historical';
    } else if (p.startDate > todayStr) {
      status = 'upcoming';
    } else if (daysRemaining < 0) {
      status = 'expired';
    } else if (daysRemaining <= warningDays) {
      status = 'expiring';
    } else {
      status = 'active';
    }

    return {
      ...p,
      status,
      daysRemaining,
      isHistorical,
      totalClaimAmount,
    };
  });

  const latestCompulsory = evaluated.find((p) => coversCompulsory(p.policyType)) ?? null;
  const latestVoluntary = evaluated.find((p) => coversVoluntary(p.policyType)) ?? null;

  const expiringCount = evaluated.filter((p) => p.status === 'expiring').length;
  const expiredCount = evaluated.filter((p) => p.status === 'expired').length;
  const totalPremium = evaluated.reduce((s, p) => s + (Number(p.totalPremium) || 0), 0);

  return {
    evaluated,
    latestCompulsory,
    latestVoluntary,
    expiringCount,
    expiredCount,
    totalPremium,
  };
}

export interface RenewalDraft {
  policyType: InsurancePolicyType;
  insurer: string;
  policyNumber: string;
  compulsoryPolicyNumber: string;
  driverInjuryPolicyNumber: string;
  insuredName: string;
  proposerName: string;
  namedDrivers: string;
  claimCoefficient: string;
  replacementValue: string;
  startDate: string;
  endDate: string;
  totalPremium: number;
  coverages: InsurancePolicy['coverages'];
  specialClauses: string[];
  agentName: string;
  agentPhone: string;
  claimsPhone: string;
  roadsidePhone: string;
  roadsideInfo: string;
  roadsideQuotas: RoadsideQuotaCard[];
  claims: InsurancePolicy['claims'];
  notes: string;
  photoIds: string[];
  pdfIds: string[];
}

export function buildRenewalDraft(policy: InsurancePolicy): RenewalDraft {
  return {
    policyType: policy.policyType,
    insurer: policy.insurer,
    policyNumber: '',
    compulsoryPolicyNumber: '',
    driverInjuryPolicyNumber: '',
    insuredName: policy.insuredName ?? '',
    proposerName: policy.proposerName ?? '',
    namedDrivers: policy.namedDrivers ?? '',
    claimCoefficient: policy.claimCoefficient ?? '',
    replacementValue: policy.replacementValue ?? '',
    startDate: policy.endDate,
    endDate: addMonths(policy.endDate, 12),
    totalPremium: policy.totalPremium,
    coverages: (policy.coverages || []).map((c) => ({
      ...c,
      id: makeId('cov'),
    })),
    specialClauses: [...(policy.specialClauses ?? [])],
    agentName: policy.agentName,
    agentPhone: policy.agentPhone,
    claimsPhone: policy.claimsPhone,
    roadsidePhone: policy.roadsidePhone ?? '',
    roadsideInfo: policy.roadsideInfo ?? '',
    roadsideQuotas: (policy.roadsideQuotas ?? []).map((q) => ({
      ...q,
      id: makeId('rsq'),
      cardNumber: '',
      usages: [],
    })),
    claims: [],
    notes: '',
    photoIds: [],
    pdfIds: [],
  };
}

export interface EvaluatedRoadsideQuota {
  card: RoadsideQuotaCard;
  sortedUsages: RoadsideUsageRecord[];
  usedCount: number;
  remainingCount: number;
  totalCost: number;
  isInCooldown24h: boolean;
  cooldownRemainingHours: number;
  latestUsageAt: string | null;
}

export function evaluateRoadsideQuota(
  card: RoadsideQuotaCard,
  nowIso: string = new Date().toISOString(),
): EvaluatedRoadsideQuota {
  const sortedUsages = [...(card.usages ?? [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const usedCount = sortedUsages.length;
  const maxCount = Math.max(0, Number(card.maxCount) || 0);
  const remainingCount = Math.max(0, maxCount - usedCount);
  const totalCost = sortedUsages.reduce((s, u) => s + (Number(u.cost) || 0), 0);

  const cooldownHours = card.cooldownHours > 0 ? card.cooldownHours : 24;
  let isInCooldown24h = false;
  let cooldownRemainingHours = 0;
  let latestUsageAt: string | null = null;

  if (sortedUsages.length > 0) {
    latestUsageAt = sortedUsages[0].date;
    const usageTs = new Date(
      latestUsageAt.length === 10 ? `${latestUsageAt}T00:00:00` : latestUsageAt,
    ).getTime();
    const nowTs = new Date(nowIso).getTime();
    if (Number.isFinite(usageTs) && Number.isFinite(nowTs)) {
      const diffHours = (nowTs - usageTs) / 3_600_000;
      if (diffHours >= 0 && diffHours < cooldownHours) {
        isInCooldown24h = true;
        cooldownRemainingHours = Math.max(
          0.1,
          Math.ceil((cooldownHours - diffHours) * 10) / 10,
        );
      }
    }
  }

  return {
    card,
    sortedUsages,
    usedCount,
    remainingCount,
    totalCost,
    isInCooldown24h,
    cooldownRemainingHours,
    latestUsageAt,
  };
}

export interface FlattenedInsuranceClaim extends InsuranceClaimRecord {
  policyId: string;
  insurer: string;
  policyNumber: string;
  policyStartDate: string;
  policyEndDate: string;
  effectiveStatus: ClaimCaseStatus;
}

export interface ClaimsSummary {
  items: FlattenedInsuranceClaim[];
  activeCount: number;
  totalClaimAmount: number;
  totalSelfPaid: number;
}

export function flattenInsuranceClaims(policies: InsurancePolicy[]): ClaimsSummary {
  const items: FlattenedInsuranceClaim[] = [];
  for (const p of policies) {
    for (const c of p.claims ?? []) {
      items.push({
        ...c,
        policyId: p.id,
        insurer: p.insurer,
        policyNumber: p.policyNumber,
        policyStartDate: p.startDate,
        policyEndDate: p.endDate,
        effectiveStatus: c.status ?? 'closed',
      });
    }
  }

  items.sort((a, b) => {
    const aActive = a.effectiveStatus !== 'closed' ? 0 : 1;
    const bActive = b.effectiveStatus !== 'closed' ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return b.date.localeCompare(a.date);
  });

  const activeCount = items.filter((i) => i.effectiveStatus !== 'closed').length;
  const totalClaimAmount = items.reduce((s, i) => s + (Number(i.claimAmount) || 0), 0);
  const totalSelfPaid = items.reduce((s, i) => s + (Number(i.selfPaidAmount) || 0), 0);

  return {
    items,
    activeCount,
    totalClaimAmount,
    totalSelfPaid,
  };
}

export interface AnnualInsuranceSpendItem {
  year: string;
  amount: number;
  count: number;
}

export function computeAnnualInsuranceSpend(
  policies: InsurancePolicy[],
): AnnualInsuranceSpendItem[] {
  const byYear = new Map<string, { amount: number; count: number }>();
  for (const p of policies) {
    const year = (p.startDate || '').slice(0, 4);
    if (!year) continue;
    const prev = byYear.get(year) ?? { amount: 0, count: 0 };
    byYear.set(year, {
      amount: prev.amount + (Number(p.totalPremium) || 0),
      count: prev.count + 1,
    });
  }
  return Array.from(byYear.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, val]) => ({
      year,
      amount: Math.round(val.amount),
      count: val.count,
    }));
}
