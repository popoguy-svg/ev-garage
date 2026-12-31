import { ArrowRight, FileWarning, Phone, ShieldAlert, ShieldCheck, Truck } from 'lucide-react';
import { CLAIM_STATUS_LABELS } from '../../domain/evPresets';
import {
  evaluateRoadsideQuota,
  type ClaimsSummary,
  type EvaluatedInsurancePolicy,
  type InsuranceSummary,
} from '../../domain/insurance';

interface InsuranceSummaryCardProps {
  summary: InsuranceSummary;
  claimsSummary: ClaimsSummary;
  onManage: () => void;
  onJumpToClaims: () => void;
}

function renderTrackRow(label: string, policy: EvaluatedInsurancePolicy | null) {
  if (!policy) {
    return (
      <div className="insurance-track-row">
        <span className="text-xs font-bold">{label}</span>
        <span className="badge badge-muted">尚未建立</span>
      </div>
    );
  }

  const badgeClass =
    policy.status === 'expired'
      ? 'badge-overdue'
      : policy.status === 'expiring'
        ? 'badge-warn'
        : policy.status === 'upcoming'
          ? 'badge-cyan'
          : 'badge-good';

  const statusText =
    policy.status === 'expired'
      ? `已過期 ${Math.abs(policy.daysRemaining)} 天`
      : policy.status === 'expiring'
        ? `剩 ${policy.daysRemaining} 天到期`
        : policy.status === 'upcoming'
          ? `${policy.startDate} 生效`
          : `保障中 · 剩 ${policy.daysRemaining} 天`;

  return (
    <div className="insurance-track-row">
      <div style={{ minWidth: 0 }}>
        <div className="flex-row" style={{ gap: 6 }}>
          <span className="text-xs font-bold">{label}</span>
          <span className="text-xs text-muted truncate">{policy.insurer}</span>
        </div>
        <div className="text-xs text-muted tabular-nums" style={{ marginTop: 2 }}>
          到期日：{policy.endDate}
        </div>
      </div>
      <span className={`badge ${badgeClass} tabular-nums`}>{statusText}</span>
    </div>
  );
}

export function InsuranceSummaryCard({
  summary,
  claimsSummary,
  onManage,
  onJumpToClaims,
}: InsuranceSummaryCardProps) {
  const hasAlert =
    summary.expiredCount > 0 || summary.expiringCount > 0 || claimsSummary.activeCount > 0;
  const primaryClaimsPhone =
    summary.latestVoluntary?.claimsPhone ||
    summary.latestCompulsory?.claimsPhone ||
    '';
  const primaryRoadsidePhone =
    summary.latestVoluntary?.roadsidePhone ||
    summary.latestCompulsory?.roadsidePhone ||
    '';
  const latestQuotas = (
    summary.latestVoluntary?.roadsideQuotas?.length
      ? summary.latestVoluntary.roadsideQuotas
      : summary.latestCompulsory?.roadsideQuotas ?? []
  ).map((q) => evaluateRoadsideQuota(q));
  const topActiveClaim = claimsSummary.items.find((c) => c.effectiveStatus !== 'closed') ?? null;

  return (
    <div className="card insurance-summary-card">
      <div className="card-header flex-wrap">
        <h2 className="card-title">
          {hasAlert ? (
            <ShieldAlert size={18} className={summary.expiredCount > 0 ? 'text-rose' : 'text-amber'} />
          ) : (
            <ShieldCheck size={18} style={{ color: '#8b5cf6' }} />
          )}
          <span>汽車保險狀態</span>
        </h2>
        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          {primaryRoadsidePhone && (
            <a
              href={`tel:${primaryRoadsidePhone.replace(/[^\d+]/g, '')}`}
              className="btn btn-danger-soft btn-sm dial-btn tabular-nums"
            >
              <Phone size={13} />
              <span>道路救援 {primaryRoadsidePhone}</span>
            </a>
          )}
          {primaryClaimsPhone && primaryClaimsPhone !== primaryRoadsidePhone && (
            <a
              href={`tel:${primaryClaimsPhone.replace(/[^\d+]/g, '')}`}
              className="btn btn-secondary btn-sm dial-btn tabular-nums"
            >
              <Phone size={13} />
              <span>理賠客服 {primaryClaimsPhone}</span>
            </a>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onManage}>
            <span>管理保單</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <div className="insurance-track-grid">
        {renderTrackRow('強制險', summary.latestCompulsory)}
        {renderTrackRow('任意險', summary.latestVoluntary)}
      </div>

      {topActiveClaim && (
        <button
          type="button"
          className="insurance-active-claim-bar"
          onClick={onJumpToClaims}
        >
          <span className="flex-row flex-wrap" style={{ gap: 6, minWidth: 0 }}>
            <FileWarning size={15} className="text-amber" />
            <span className="text-xs font-bold">
              進行中出險案件（{claimsSummary.activeCount} 件）
            </span>
            <span className="badge badge-warn">
              {CLAIM_STATUS_LABELS[topActiveClaim.effectiveStatus]}
            </span>
            <span className="text-xs text-muted truncate">{topActiveClaim.reason}</span>
          </span>
          <ArrowRight size={14} className="text-muted" style={{ flexShrink: 0 }} />
        </button>
      )}

      {latestQuotas.length > 0 && (
        <div className="chips-wrap" style={{ alignItems: 'center' }}>
          <span className="text-xs text-muted flex-row" style={{ gap: 4 }}>
            <Truck size={13} className="text-cyan" />
            <span>道路救援額度：</span>
          </span>
          {latestQuotas.map((q) => (
            <span
              key={q.card.id}
              className={`badge tabular-nums ${
                q.remainingCount === 0
                  ? 'badge-overdue'
                  : q.isInCooldown24h
                    ? 'badge-warn'
                    : 'badge-muted'
              }`}
            >
              {q.card.label} 剩 {q.remainingCount}/{q.card.maxCount} 次
              {q.isInCooldown24h ? '（24H冷卻）' : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
