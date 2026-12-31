import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileText,
  FileWarning,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import type { NewAttachmentInput, NewPhotoInput, SaveClaimInput } from '../../db/repository';
import { CLAIM_STATUS_LABELS, INSURANCE_POLICY_TYPE_LABELS } from '../../domain/evPresets';
import {
  buildRenewalDraft,
  evaluateRoadsideQuota,
  type ClaimsSummary,
  type EvaluatedInsurancePolicy,
  type EvaluatedRoadsideQuota,
  type FlattenedInsuranceClaim,
  type InsuranceStatus,
  type InsuranceSummary,
  type RenewalDraft,
} from '../../domain/insurance';
import type {
  InsuranceClaimRecord,
  InsuranceCoverageItem,
  InsurancePolicy,
  InsurancePolicyType,
  PhotoRecord,
  RoadsideQuotaCard,
  RoadsideUsageRecord,
} from '../../domain/types';
import { ClaimCaseModal } from './ClaimCaseModal';
import { ClaimsTrackerView } from './ClaimsTrackerView';
import { InsuranceCharts } from './InsuranceCharts';
import { InsuranceModal } from './InsuranceModal';
import { RoadsideUsageModal } from './RoadsideUsageModal';

interface InsuranceSectionProps {
  vehicleId: string;
  insuranceView: 'policies' | 'claims';
  onChangeInsuranceView: (view: 'policies' | 'claims') => void;
  insurancePolicies: InsurancePolicy[];
  insuranceSummary: InsuranceSummary;
  claimsSummary: ClaimsSummary;
  photoUrls: Record<string, string>;
  photos: PhotoRecord[];
  onSaveInsurance: (payload: {
    id?: string;
    vehicleId: string;
    policyType: InsurancePolicyType;
    insurer: string;
    policyNumber: string;
    compulsoryPolicyNumber?: string;
    driverInjuryPolicyNumber?: string;
    insuredName?: string;
    proposerName?: string;
    namedDrivers?: string;
    claimCoefficient?: string;
    replacementValue?: string;
    startDate: string;
    endDate: string;
    totalPremium: number;
    coverages: InsuranceCoverageItem[];
    specialClauses?: string[];
    agentName: string;
    agentPhone: string;
    claimsPhone: string;
    roadsidePhone?: string;
    roadsideInfo?: string;
    roadsideQuotas?: RoadsideQuotaCard[];
    claims: InsuranceClaimRecord[];
    notes: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
    keptPdfIds: string[];
    newPdfs: NewAttachmentInput[];
  }) => Promise<void>;
  onDeleteInsurance: (id: string) => Promise<void>;
  onAddRoadsideUsage: (
    policyId: string,
    quotaId: string,
    usage: Omit<RoadsideUsageRecord, 'id'>,
  ) => Promise<void>;
  onUpdateRoadsideUsage: (
    policyId: string,
    quotaId: string,
    usageId: string,
    usage: Omit<RoadsideUsageRecord, 'id'>,
  ) => Promise<void>;
  onDeleteRoadsideUsage: (
    policyId: string,
    quotaId: string,
    usageId: string,
  ) => Promise<void>;
  onSaveClaim: (policyId: string, payload: SaveClaimInput) => Promise<void>;
  onDeleteClaim: (policyId: string, claimId: string) => Promise<void>;
  onSyncClaimToMaintenance: (claim: FlattenedInsuranceClaim) => void;
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE_MAP: Record<InsuranceStatus, { label: string; className: string }> = {
  active: { label: '保障中', className: 'badge-good' },
  expiring: { label: '即將到期', className: 'badge-warn' },
  expired: { label: '已過期', className: 'badge-overdue' },
  upcoming: { label: '尚未生效', className: 'badge-cyan' },
  historical: { label: '已期滿（歷史）', className: 'badge-muted' },
};

function sanitizeTel(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function InsuranceSection({
  vehicleId,
  insuranceView,
  onChangeInsuranceView,
  insurancePolicies,
  insuranceSummary,
  claimsSummary,
  photoUrls,
  photos,
  onSaveInsurance,
  onDeleteInsurance,
  onAddRoadsideUsage,
  onUpdateRoadsideUsage,
  onDeleteRoadsideUsage,
  onSaveClaim,
  onDeleteClaim,
  onSyncClaimToMaintenance,
  onPreviewPhotos,
  onToast,
}: InsuranceSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | InsurancePolicyType>('all');
  const [yearFilter, setYearFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<InsurancePolicy | null>(null);
  const [renewalDraft, setRenewalDraft] = useState<RenewalDraft | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Roadside usage state
  const [usageModalTarget, setUsageModalTarget] = useState<{
    policyId: string;
    insurer: string;
    quota: EvaluatedRoadsideQuota;
    editingUsage?: RoadsideUsageRecord | null;
  } | null>(null);
  const [deleteUsageTarget, setDeleteUsageTarget] = useState<{
    policyId: string;
    quotaId: string;
    usageId: string;
    label: string;
    date: string;
    reason: string;
  } | null>(null);
  const [expandedQuotaIds, setExpandedQuotaIds] = useState<Set<string>>(new Set());

  // Claim case modal state
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [editingClaim, setEditingClaim] = useState<FlattenedInsuranceClaim | null>(null);
  const [defaultClaimPolicyId, setDefaultClaimPolicyId] = useState<string | null>(null);

  const toggleQuotaHistory = (qid: string) => {
    setExpandedQuotaIds((prev) => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      return next;
    });
  };

  const years = Array.from(
    new Set(insuranceSummary.evaluated.map((p) => p.startDate.slice(0, 4))),
  ).sort((a, b) => b.localeCompare(a));

  const photoById = new Map(photos.map((p) => [p.id, p]));

  const filtered = insuranceSummary.evaluated.filter((p) => {
    if (typeFilter !== 'all' && p.policyType !== typeFilter) return false;
    if (yearFilter !== '全部' && !p.startDate.startsWith(yearFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const covText = (p.coverages || [])
        .map((c) => `${c.code ?? ''} ${c.name}`)
        .join(' ')
        .toLowerCase();
      const clauseText = (p.specialClauses || []).join(' ').toLowerCase();
      return (
        p.insurer.toLowerCase().includes(q) ||
        p.policyNumber.toLowerCase().includes(q) ||
        (p.compulsoryPolicyNumber ?? '').toLowerCase().includes(q) ||
        (p.driverInjuryPolicyNumber ?? '').toLowerCase().includes(q) ||
        (p.namedDrivers ?? '').toLowerCase().includes(q) ||
        (p.roadsideInfo ?? '').toLowerCase().includes(q) ||
        p.agentName.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        covText.includes(q) ||
        clauseText.includes(q)
      );
    }
    return true;
  });

  const filteredPremium = filtered.reduce((s, p) => s + (Number(p.totalPremium) || 0), 0);

  const handleOpenAdd = () => {
    setEditingPolicy(null);
    setRenewalDraft(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (policy: EvaluatedInsurancePolicy) => {
    setEditingPolicy(policy);
    setRenewalDraft(null);
    setModalOpen(true);
  };

  const handleOpenRenew = (policy: EvaluatedInsurancePolicy) => {
    setEditingPolicy(null);
    setRenewalDraft(buildRenewalDraft(policy));
    setModalOpen(true);
  };

  return (
    <div className="section-stack">
      {/* Sub-view switcher: Policies | Claim Cases */}
      <div className="pill-tabs" role="tablist" aria-label="保險與出險檢視">
        <button
          type="button"
          role="tab"
          aria-selected={insuranceView === 'policies'}
          className={`pill flex-row ${insuranceView === 'policies' ? 'active' : ''}`}
          style={{ gap: 6 }}
          onClick={() => onChangeInsuranceView('policies')}
        >
          <ShieldCheck size={14} />
          <span>保單管理 ({insurancePolicies.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={insuranceView === 'claims'}
          className={`pill flex-row ${insuranceView === 'claims' ? 'active' : ''}`}
          style={{ gap: 6 }}
          onClick={() => onChangeInsuranceView('claims')}
        >
          <FileWarning size={14} />
          <span>出險案件 ({claimsSummary.items.length})</span>
          {claimsSummary.activeCount > 0 && (
            <span className="nav-count-badge tabular-nums" style={{ position: 'static' }}>
              {claimsSummary.activeCount}
            </span>
          )}
        </button>
      </div>

      {insuranceView === 'claims' ? (
        <ClaimsTrackerView
          claimsSummary={claimsSummary}
          hasPolicies={insurancePolicies.length > 0}
          photoUrls={photoUrls}
          onAddClaim={() => {
            setEditingClaim(null);
            setDefaultClaimPolicyId(insuranceSummary.latestVoluntary?.id ?? insurancePolicies[0]?.id ?? null);
            setClaimModalOpen(true);
          }}
          onEditClaim={(c) => {
            setEditingClaim(c);
            setDefaultClaimPolicyId(c.policyId);
            setClaimModalOpen(true);
          }}
          onDeleteClaim={onDeleteClaim}
          onSyncToMaintenance={onSyncClaimToMaintenance}
          onPreviewPhotos={onPreviewPhotos}
        />
      ) : (
        <>
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <ShieldCheck size={22} style={{ color: '#8b5cf6' }} />
            <span>汽車保險與理賠紀錄</span>
          </h2>
          <p className="section-subtitle">
            篩選保費小計{' '}
            <strong className="tabular-nums">
              NT$ {filteredPremium.toLocaleString('zh-TW')}
            </strong>
            （{filtered.length} 張）· 到期前 45 天自動提醒續保
          </p>
        </div>
        <button type="button" id="btn-add-insurance" className="btn btn-primary" onClick={handleOpenAdd}>
          <Plus size={16} />
          <span>新增保單</span>
        </button>
      </div>

      <InsuranceCharts policies={insurancePolicies} />

      <div className="filter-bar">
        <div className="pill-tabs">
          <button
            type="button"
            className={`pill ${typeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            全部
          </button>
          {(Object.keys(INSURANCE_POLICY_TYPE_LABELS) as InsurancePolicyType[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`pill ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {INSURANCE_POLICY_TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        <select
          className="select"
          style={{ width: 'auto', minWidth: 110 }}
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="篩選投保年份"
        >
          <option value="全部">所有年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>

        <div className="search-input-wrap">
          <Search size={15} />
          <input
            type="search"
            className="input"
            placeholder="搜尋產險公司、保單號、險種..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <span>尚無符合條件的保單紀錄，點擊「新增保單」開始管理強制險與任意險</span>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((p) => {
            const statusInfo = STATUS_BADGE_MAP[p.status];
            const urls = (p.photoIds || []).map((pid) => photoUrls[pid]).filter(Boolean);
            const pdfLinks = (p.pdfIds || [])
              .map((pid) => ({
                id: pid,
                url: photoUrls[pid],
                fileName: photoById.get(pid)?.fileName || '保單附件.pdf',
              }))
              .filter((x) => Boolean(x.url));

            const daysText =
              p.status === 'expired'
                ? `已過期 ${Math.abs(p.daysRemaining)} 天`
                : p.status === 'expiring'
                  ? `剩餘 ${p.daysRemaining} 天到期`
                  : p.status === 'active'
                    ? `剩餘 ${p.daysRemaining} 天`
                    : p.status === 'upcoming'
                      ? `${p.startDate} 生效`
                      : null;

            return (
              <article key={p.id} className="card insurance-card">
                <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                  <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                    <span className={`badge ${statusInfo.className}`}>{statusInfo.label}</span>
                    <span className="badge badge-cyan">{INSURANCE_POLICY_TYPE_LABELS[p.policyType]}</span>
                    {daysText && (
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          p.status === 'expired'
                            ? 'text-rose'
                            : p.status === 'expiring'
                              ? 'text-amber'
                              : 'text-muted'
                        }`}
                      >
                        {daysText}
                      </span>
                    )}
                  </div>
                  <div className="flex-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenRenew(p)}
                      title="複製去年險種與聯絡電話並將期間順延一年"
                    >
                      <RefreshCw size={13} />
                      <span>一鍵續保</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleOpenEdit(p)}
                    >
                      <Pencil size={13} />
                      <span>編輯</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-rose"
                      onClick={() => setDeleteId(p.id)}
                    >
                      <Trash2 size={13} />
                      <span>刪除</span>
                    </button>
                  </div>
                </div>

                <div className="flex-between flex-wrap" style={{ alignItems: 'baseline', gap: 6 }}>
                  <div>
                    <h3 style={{ fontSize: '1.0625rem', fontWeight: 700 }}>{p.insurer}</h3>
                    <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
                      {p.startDate} ～ {p.endDate}
                    </div>
                  </div>
                  <span className="text-emerald font-bold tabular-nums" style={{ fontSize: '1.0625rem' }}>
                    NT$ {p.totalPremium.toLocaleString('zh-TW')}
                  </span>
                </div>

                {/* Multi Policy Numbers & Underwriting Meta */}
                {(p.policyNumber ||
                  p.compulsoryPolicyNumber ||
                  p.driverInjuryPolicyNumber ||
                  p.insuredName ||
                  p.proposerName ||
                  p.namedDrivers ||
                  p.claimCoefficient ||
                  p.replacementValue) && (
                  <div className="insurance-meta-row text-xs tabular-nums">
                    {p.policyNumber && <span>任意險：<strong>{p.policyNumber}</strong></span>}
                    {p.compulsoryPolicyNumber && (
                      <span>強制險：<strong>{p.compulsoryPolicyNumber}</strong></span>
                    )}
                    {p.driverInjuryPolicyNumber && (
                      <span>駕傷險：<strong>{p.driverInjuryPolicyNumber}</strong></span>
                    )}
                    {p.insuredName && <span>被保人：{p.insuredName}</span>}
                    {p.proposerName && p.proposerName !== p.insuredName && (
                      <span>要保人：{p.proposerName}</span>
                    )}
                    {p.namedDrivers && <span>約定駕駛：{p.namedDrivers}</span>}
                    {p.claimCoefficient && <span>係數：{p.claimCoefficient}</span>}
                    {p.replacementValue && <span>重置價值：{p.replacementValue}</span>}
                  </div>
                )}

                {/* Coverages */}
                {p.coverages && p.coverages.length > 0 && (
                  <div className="chips-wrap">
                    {p.coverages.map((c) => (
                      <span key={c.id} className="coverage-pill">
                        {c.code && (
                          <span className="coverage-code tabular-nums">{c.code}</span>
                        )}
                        <strong>{c.name}</strong>
                        {c.amount ? ` · ${c.amount}` : ''}
                        {c.deductible ? ` (${c.deductible})` : ''}
                        {c.premium !== null && c.premium > 0
                          ? ` · NT$ ${c.premium.toLocaleString('zh-TW')}`
                          : ''}
                      </span>
                    ))}
                  </div>
                )}

                {/* Special Clauses */}
                {p.specialClauses && p.specialClauses.length > 0 && (
                  <div className="chips-wrap">
                    {p.specialClauses.map((clause) => (
                      <span key={clause} className="badge badge-muted">
                        條款：{clause}
                      </span>
                    ))}
                  </div>
                )}

                {/* Roadside Info & Quota Counters */}
                {p.roadsideInfo && (
                  <div className="roadside-box text-xs">
                    <strong>道路救援條件：</strong>
                    <span>{p.roadsideInfo}</span>
                  </div>
                )}

                {p.roadsideQuotas && p.roadsideQuotas.length > 0 && (
                  <div className="roadside-quotas-grid">
                    {p.roadsideQuotas.map((rawCard) => {
                      const q = evaluateRoadsideQuota(rawCard);
                      const pct =
                        rawCard.maxCount > 0
                          ? Math.min(100, Math.round((q.usedCount / rawCard.maxCount) * 100))
                          : 0;
                      const isExpanded = expandedQuotaIds.has(rawCard.id);
                      const lowQuota = q.remainingCount === 0;

                      return (
                        <div key={rawCard.id} className="roadside-quota-card">
                          <div className="flex-between flex-wrap" style={{ gap: 6 }}>
                            <div style={{ minWidth: 0 }}>
                              <div className="flex-row" style={{ gap: 5 }}>
                                <Truck size={14} className="text-cyan" />
                                <strong className="text-xs">{rawCard.label}</strong>
                                {rawCard.cardNumber && (
                                  <span className="text-xs text-muted tabular-nums">
                                    #{rawCard.cardNumber}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
                                {[
                                  rawCard.freeDistanceKm ? `免費 ${rawCard.freeDistanceKm} km` : '',
                                  rawCard.limitPerUseAmount
                                    ? `限額 NT$ ${rawCard.limitPerUseAmount.toLocaleString('zh-TW')}`
                                    : '',
                                  `${rawCard.cooldownHours || 24}H 內限 1 次`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>

                            <div className="flex-row" style={{ gap: 6 }}>
                              <span
                                className={`badge tabular-nums ${
                                  lowQuota ? 'badge-overdue' : q.isInCooldown24h ? 'badge-warn' : 'badge-good'
                                }`}
                              >
                                剩 {q.remainingCount} / {rawCard.maxCount} 次
                              </span>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() =>
                                  setUsageModalTarget({
                                    policyId: p.id,
                                    insurer: p.insurer,
                                    quota: q,
                                  })
                                }
                              >
                                <Plus size={12} />
                                <span>記錄使用</span>
                              </button>
                            </div>
                          </div>

                          <div className="progress-track" style={{ height: 5 }}>
                            <div
                              className={`progress-fill ${
                                lowQuota ? 'overdue' : pct >= 67 ? 'warning' : 'good'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {q.isInCooldown24h && (
                            <div className="text-xs text-amber font-bold flex-row" style={{ gap: 4 }}>
                              <AlertTriangle size={12} />
                              <span>
                                24H 冷卻中（尚餘約 {q.cooldownRemainingHours} 小時）
                              </span>
                            </div>
                          )}

                          {q.sortedUsages.length > 0 && (
                            <div>
                              <button
                                type="button"
                                className="timeline-toggle text-xs"
                                onClick={() => toggleQuotaHistory(rawCard.id)}
                              >
                                <span>
                                  使用紀錄（{q.sortedUsages.length} 次
                                  {q.totalCost > 0
                                    ? ` · NT$ ${q.totalCost.toLocaleString('zh-TW')}`
                                    : ''}
                                  ）
                                </span>
                                {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                              {isExpanded && (
                                <ul className="timeline-list">
                                  {q.sortedUsages.map((u) => (
                                    <li key={u.id} className="timeline-item text-xs" style={{ justifyContent: 'space-between' }}>
                                      <span className="flex-row flex-wrap" style={{ gap: 5 }}>
                                        <span className="tabular-nums text-muted">
                                          {u.date.replace('T', ' ').slice(0, 16)}
                                        </span>
                                        <strong>{u.reason}</strong>
                                        {u.distanceKm !== null && (
                                          <span className="tabular-nums">{u.distanceKm} km</span>
                                        )}
                                        {u.cost !== null && (
                                          <span className="tabular-nums">
                                            NT$ {u.cost.toLocaleString('zh-TW')}
                                          </span>
                                        )}
                                        {u.location && <span className="text-muted">· {u.location}</span>}
                                      </span>
                                      <div className="flex-row" style={{ gap: 2 }}>
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-sm"
                                          style={{ padding: '2px 6px' }}
                                          aria-label="編輯使用紀錄"
                                          onClick={() =>
                                            setUsageModalTarget({
                                              policyId: p.id,
                                              insurer: p.insurer,
                                              quota: q,
                                              editingUsage: u,
                                            })
                                          }
                                        >
                                          <Pencil size={12} />
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-sm text-rose"
                                          style={{ padding: '2px 6px' }}
                                          aria-label="刪除使用紀錄"
                                          onClick={() =>
                                            setDeleteUsageTarget({
                                              policyId: p.id,
                                              quotaId: rawCard.id,
                                              usageId: u.id,
                                              label: rawCard.label,
                                              date: u.date.replace('T', ' ').slice(0, 16),
                                              reason: u.reason,
                                            })
                                          }
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Emergency / Roadside / Agent dial actions */}
                {(p.roadsidePhone || p.claimsPhone || p.agentPhone) && (
                  <div className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {p.roadsidePhone && (
                      <a
                        href={`tel:${sanitizeTel(p.roadsidePhone)}`}
                        className="btn btn-danger-soft btn-sm dial-btn tabular-nums"
                      >
                        <Phone size={13} />
                        <span>24H 道路救援 {p.roadsidePhone}</span>
                      </a>
                    )}
                    {p.claimsPhone && (
                      <a
                        href={`tel:${sanitizeTel(p.claimsPhone)}`}
                        className="btn btn-secondary btn-sm dial-btn tabular-nums"
                      >
                        <Phone size={13} />
                        <span>理賠／客服 {p.claimsPhone}</span>
                      </a>
                    )}
                    {p.agentPhone && (
                      <a
                        href={`tel:${sanitizeTel(p.agentPhone)}`}
                        className="btn btn-secondary btn-sm dial-btn tabular-nums"
                      >
                        <Phone size={13} />
                        <span>
                          {p.agentName ? `${p.agentName} ` : '業務員 '}
                          {p.agentPhone}
                        </span>
                      </a>
                    )}
                  </div>
                )}

                {/* Claims summary */}
                {p.claims && p.claims.length > 0 && (
                  <div className="insurance-claims-box">
                    <div className="flex-between text-xs font-bold" style={{ marginBottom: 4 }}>
                      <span className="flex-row text-amber" style={{ gap: 4 }}>
                        <AlertTriangle size={13} />
                        <span>出險／理賠紀錄（{p.claims.length} 筆）</span>
                      </span>
                      <button
                        type="button"
                        className="text-xs text-cyan"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                        onClick={() => onChangeInsuranceView('claims')}
                      >
                        前往案件追蹤 →
                      </button>
                    </div>
                    {p.claims.map((clm) => (
                      <div key={clm.id} className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        <span className="tabular-nums">{clm.date}</span> · {clm.reason}
                        {clm.status && (
                          <span className="badge badge-muted" style={{ marginLeft: 5 }}>
                            {CLAIM_STATUS_LABELS[clm.status]}
                          </span>
                        )}
                        {clm.claimAmount !== null ? ` · NT$ ${clm.claimAmount.toLocaleString('zh-TW')}` : ''}
                        {clm.affectsNextYearCoeff && (
                          <span className="badge badge-warn" style={{ marginLeft: 6 }}>影響係數</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {p.notes && (
                  <p className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {p.notes}
                  </p>
                )}

                {/* Photos & PDF Attachments */}
                {(urls.length > 0 || pdfLinks.length > 0) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {urls.length > 0 && (
                      <div className="photo-grid">
                        {urls.map((u, idx) => (
                          <div key={u} className="photo-thumb-wrap">
                            <img
                              src={u}
                              alt={`${p.insurer} 保單照片 ${idx + 1}`}
                              onClick={() => onPreviewPhotos(urls, idx, `${p.insurer} 保單附件`)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    {pdfLinks.length > 0 && (
                      <div className="chips-wrap">
                        {pdfLinks.map((pdf) => (
                          <a
                            key={pdf.id}
                            href={pdf.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pdf-chip"
                          >
                            <FileText size={14} className="text-cyan" />
                            <span className="truncate">{pdf.fileName}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <InsuranceModal
        open={modalOpen}
        vehicleId={vehicleId}
        editingPolicy={editingPolicy}
        renewalDraft={renewalDraft}
        photoUrls={photoUrls}
        photos={photos}
        onClose={() => setModalOpen(false)}
        onSave={onSaveInsurance}
        onPreviewPhotos={onPreviewPhotos}
        onError={(msg) => onToast(msg, 'error')}
      />

      <ConfirmModal
        open={deleteId !== null}
        title="刪除這張保單紀錄？"
        message="刪除後將一併清理此保單的照片、PDF 附件與出險案件照片，無法復原。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDeleteInsurance(deleteId);
          setDeleteId(null);
        }}
      />
        </>
      )}

      <RoadsideUsageModal
        open={usageModalTarget !== null}
        quota={usageModalTarget?.quota ?? null}
        insurer={usageModalTarget?.insurer ?? ''}
        editingUsage={usageModalTarget?.editingUsage ?? null}
        onClose={() => setUsageModalTarget(null)}
        onSubmit={async (usage) => {
          if (!usageModalTarget) return;
          if (usageModalTarget.editingUsage) {
            await onUpdateRoadsideUsage(
              usageModalTarget.policyId,
              usageModalTarget.quota.card.id,
              usageModalTarget.editingUsage.id,
              usage,
            );
          } else {
            await onAddRoadsideUsage(
              usageModalTarget.policyId,
              usageModalTarget.quota.card.id,
              usage,
            );
          }
        }}
      />

      <ConfirmModal
        open={deleteUsageTarget !== null}
        title="刪除這筆道路救援使用紀錄？"
        message={
          deleteUsageTarget
            ? `確定刪除「${deleteUsageTarget.label}」於 ${deleteUsageTarget.date} 的「${deleteUsageTarget.reason}」紀錄？刪除後將補回 1 次可用額度。`
            : ''
        }
        confirmLabel="確認刪除"
        onCancel={() => setDeleteUsageTarget(null)}
        onConfirm={async () => {
          if (deleteUsageTarget) {
            await onDeleteRoadsideUsage(
              deleteUsageTarget.policyId,
              deleteUsageTarget.quotaId,
              deleteUsageTarget.usageId,
            );
          }
          setDeleteUsageTarget(null);
        }}
      />

      <ClaimCaseModal
        open={claimModalOpen}
        policies={insurancePolicies}
        editingClaim={editingClaim}
        defaultPolicyId={defaultClaimPolicyId}
        photoUrls={photoUrls}
        onClose={() => setClaimModalOpen(false)}
        onSave={onSaveClaim}
        onPreviewPhotos={onPreviewPhotos}
        onError={(msg) => onToast(msg, 'error')}
      />
    </div>
  );
}
