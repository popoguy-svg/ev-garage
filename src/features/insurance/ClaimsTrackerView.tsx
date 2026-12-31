import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileWarning,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { CLAIM_STATUS_LABELS, CLAIM_STATUS_ORDER } from '../../domain/evPresets';
import type { ClaimsSummary, FlattenedInsuranceClaim } from '../../domain/insurance';
import type { ClaimCaseStatus } from '../../domain/types';

interface ClaimsTrackerViewProps {
  claimsSummary: ClaimsSummary;
  hasPolicies: boolean;
  photoUrls: Record<string, string>;
  onAddClaim: () => void;
  onEditClaim: (claim: FlattenedInsuranceClaim) => void;
  onDeleteClaim: (policyId: string, claimId: string) => Promise<void>;
  onSyncToMaintenance: (claim: FlattenedInsuranceClaim) => void;
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
}

function sanitizeTel(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function ClaimsTrackerView({
  claimsSummary,
  hasPolicies,
  photoUrls,
  onAddClaim,
  onEditClaim,
  onDeleteClaim,
  onSyncToMaintenance,
  onPreviewPhotos,
}: ClaimsTrackerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | ClaimCaseStatus>('all');
  const [expandedTimelineIds, setExpandedTimelineIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<FlattenedInsuranceClaim | null>(null);

  const filtered = claimsSummary.items.filter((c) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return c.effectiveStatus !== 'closed';
    return c.effectiveStatus === statusFilter;
  });

  const toggleTimeline = (id: string) => {
    setExpandedTimelineIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="section-stack">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <FileWarning size={22} className="text-amber" />
            <span>汽車出險紀錄與案件追蹤</span>
          </h2>
          <p className="section-subtitle">
            追蹤理賠進度、肇責比例、現場照片，並支援一鍵同步至維修履歷
          </p>
        </div>
        <button
          type="button"
          id="btn-add-claim-case"
          className="btn btn-primary"
          disabled={!hasPolicies}
          onClick={onAddClaim}
          title={hasPolicies ? '新增出險案件' : '請先建立至少一張保單'}
        >
          <Plus size={16} />
          <span>新增出險案件</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="metrics-strip metrics-strip-4 tabular-nums">
        <div>
          <div className="metric-item-label">總案件數</div>
          <div className="metric-item-value">{claimsSummary.items.length} 件</div>
        </div>
        <div>
          <div className="metric-item-label">進行中案件</div>
          <div className={`metric-item-value ${claimsSummary.activeCount > 0 ? 'text-amber' : 'text-emerald'}`}>
            {claimsSummary.activeCount} 件
          </div>
        </div>
        <div>
          <div className="metric-item-label">累計保險理賠</div>
          <div className="metric-item-value text-emerald">
            NT$ {claimsSummary.totalClaimAmount.toLocaleString('zh-TW')}
          </div>
        </div>
        <div>
          <div className="metric-item-label">累計自付／自費</div>
          <div className="metric-item-value">
            NT$ {claimsSummary.totalSelfPaid.toLocaleString('zh-TW')}
          </div>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="pill-tabs">
        <button
          type="button"
          className={`pill ${statusFilter === 'all' ? 'active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          全部
        </button>
        <button
          type="button"
          className={`pill ${statusFilter === 'active' ? 'active' : ''}`}
          onClick={() => setStatusFilter('active')}
        >
          進行中 ({claimsSummary.activeCount})
        </button>
        {CLAIM_STATUS_ORDER.map((st) => (
          <button
            key={st}
            type="button"
            className={`pill ${statusFilter === st ? 'active' : ''}`}
            onClick={() => setStatusFilter(st)}
          >
            {CLAIM_STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {!hasPolicies ? (
        <div className="card empty-state">
          <span>請先在「保單管理」建立至少一張保單後再新增出險案件</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <span>目前沒有符合條件的出險案件紀錄</span>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((c) => {
            const stepIdx = CLAIM_STATUS_ORDER.indexOf(c.effectiveStatus);
            const urls = (c.photoIds ?? []).map((pid) => photoUrls[pid]).filter(Boolean);
            const timelineSorted = [...(c.timeline ?? [])].sort((a, b) =>
              b.date.localeCompare(a.date),
            );
            const timelineOpen = expandedTimelineIds.has(c.id);
            const isSynced = Boolean(c.linkedMaintenanceId);

            return (
              <article key={c.id} className="card insurance-card">
                <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                  <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                    <span
                      className={`badge ${
                        c.effectiveStatus === 'closed' ? 'badge-good' : 'badge-warn'
                      }`}
                    >
                      {CLAIM_STATUS_LABELS[c.effectiveStatus]}
                    </span>
                    <span className="badge badge-cyan">{c.insurer}</span>
                    {c.caseNumber && (
                      <span className="badge badge-muted tabular-nums">案號 {c.caseNumber}</span>
                    )}
                    {c.affectsNextYearCoeff && (
                      <span className="badge badge-overdue">影響隔年係數</span>
                    )}
                  </div>
                  <div className="flex-row flex-wrap" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${isSynced ? 'btn-secondary' : 'btn-emerald'}`}
                      onClick={() => onSyncToMaintenance(c)}
                    >
                      {isSynced ? <CheckCircle2 size={13} /> : <Wrench size={13} />}
                      <span>{isSynced ? '已同步維修' : '同步至維修紀錄'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onEditClaim(c)}
                    >
                      <Pencil size={13} />
                      <span>編輯</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-rose"
                      onClick={() => setDeleteTarget(c)}
                    >
                      <Trash2 size={13} />
                      <span>刪除</span>
                    </button>
                  </div>
                </div>

                {/* 5-Stage Progress Bar */}
                <div className="claim-stepper" aria-label="案件進度">
                  {CLAIM_STATUS_ORDER.map((st, idx) => (
                    <div
                      key={st}
                      className={`claim-step ${
                        idx < stepIdx ? 'done' : idx === stepIdx ? 'current' : ''
                      }`}
                    >
                      <div className="claim-step-dot" />
                      <span className="claim-step-label">{CLAIM_STATUS_LABELS[st]}</span>
                    </div>
                  ))}
                </div>

                <div className="flex-between flex-wrap" style={{ alignItems: 'baseline', gap: 6 }}>
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{c.reason}</h3>
                    <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
                      出險日：{c.date}
                      {c.repairShop ? ` · 維修廠：${c.repairShop}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="text-emerald font-bold tabular-nums">
                      理賠 NT$ {(c.claimAmount ?? 0).toLocaleString('zh-TW')}
                    </div>
                    {c.selfPaidAmount !== null &&
                      c.selfPaidAmount !== undefined &&
                      c.selfPaidAmount > 0 && (
                        <div className="text-xs text-muted tabular-nums">
                          自付 NT$ {c.selfPaidAmount.toLocaleString('zh-TW')}
                        </div>
                      )}
                  </div>
                </div>

                {/* Liability Bar */}
                {c.ourLiabilityPct !== null && c.ourLiabilityPct !== undefined && (
                  <div className="liability-wrap text-xs tabular-nums">
                    <div className="flex-between" style={{ marginBottom: 4 }}>
                      <span>我方肇責 <strong>{c.ourLiabilityPct}%</strong></span>
                      <span>對方肇責 <strong>{100 - c.ourLiabilityPct}%</strong></span>
                    </div>
                    <div className="liability-bar">
                      <div
                        className="liability-ours"
                        style={{ width: `${c.ourLiabilityPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Adjuster Dial Button */}
                {c.adjusterPhone && (
                  <div>
                    <a
                      href={`tel:${sanitizeTel(c.adjusterPhone)}`}
                      className="btn btn-secondary btn-sm dial-btn tabular-nums"
                    >
                      <Phone size={13} />
                      <span>
                        理賠專員 {c.adjusterName ? `${c.adjusterName} ` : ''}
                        {c.adjusterPhone}
                      </span>
                    </a>
                  </div>
                )}

                {c.notes && (
                  <p className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {c.notes}
                  </p>
                )}

                {/* Timeline Toggle */}
                {timelineSorted.length > 0 && (
                  <div className="timeline-box">
                    <button
                      type="button"
                      className="timeline-toggle"
                      onClick={() => toggleTimeline(c.id)}
                    >
                      <span>進度日誌時間軸（{timelineSorted.length} 筆）</span>
                      {timelineOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {timelineOpen && (
                      <ul className="timeline-list">
                        {timelineSorted.map((t) => (
                          <li key={t.id} className="timeline-item text-xs">
                            <span className="tabular-nums text-muted">{t.date}</span>
                            {t.status && (
                              <span className="badge badge-muted">
                                {CLAIM_STATUS_LABELS[t.status]}
                              </span>
                            )}
                            <span>{t.note}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Photos */}
                {urls.length > 0 && (
                  <div className="photo-grid">
                    {urls.map((u, idx) => (
                      <div key={u} className="photo-thumb-wrap">
                        <img
                          src={u}
                          alt={`${c.reason} 照片 ${idx + 1}`}
                          onClick={() => onPreviewPhotos(urls, idx, c.reason)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="刪除這筆出險案件？"
        message="刪除後將一併清除此案件的進度時間軸與現場照片，無法復原。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteClaim(deleteTarget.policyId, deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
