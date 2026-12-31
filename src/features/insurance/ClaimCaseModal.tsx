import { useEffect, useState } from 'react';
import { FileWarning, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { PhotoUploader, type StagedPhoto } from '../../components/common/PhotoUploader';
import type { SaveClaimInput } from '../../db/repository';
import { getTodayStr, makeId } from '../../domain/dateUtils';
import { CLAIM_STATUS_LABELS, CLAIM_STATUS_ORDER } from '../../domain/evPresets';
import type { FlattenedInsuranceClaim } from '../../domain/insurance';
import type {
  ClaimCaseStatus,
  ClaimTimelineEntry,
  InsurancePolicy,
} from '../../domain/types';

interface ClaimCaseModalProps {
  open: boolean;
  policies: InsurancePolicy[];
  editingClaim: FlattenedInsuranceClaim | null;
  defaultPolicyId?: string | null;
  photoUrls: Record<string, string>;
  onClose: () => void;
  onSave: (policyId: string, payload: SaveClaimInput) => Promise<void>;
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
  onError: (msg: string) => void;
}

export function ClaimCaseModal({
  open,
  policies,
  editingClaim,
  defaultPolicyId,
  photoUrls,
  onClose,
  onSave,
  onPreviewPhotos,
  onError,
}: ClaimCaseModalProps) {
  const [policyId, setPolicyId] = useState('');
  const [date, setDate] = useState(getTodayStr());
  const [caseNumber, setCaseNumber] = useState('');
  const [status, setStatus] = useState<ClaimCaseStatus>('reported');
  const [reason, setReason] = useState('');
  const [ourLiabilityPct, setOurLiabilityPct] = useState('');
  const [adjusterName, setAdjusterName] = useState('');
  const [adjusterPhone, setAdjusterPhone] = useState('');
  const [repairShop, setRepairShop] = useState('');
  const [selfPaidAmount, setSelfPaidAmount] = useState('');
  const [claimAmount, setClaimAmount] = useState('');
  const [affectsNextYearCoeff, setAffectsNextYearCoeff] = useState(false);
  const [notes, setNotes] = useState('');
  const [timeline, setTimeline] = useState<ClaimTimelineEntry[]>([]);
  const [keptPhotoIds, setKeptPhotoIds] = useState<string[]>([]);
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);
  const [saving, setSaving] = useState(false);

  const revokeStaged = (items: StagedPhoto[]) => {
    items.forEach((s) => URL.revokeObjectURL(s.previewUrl));
  };

  useEffect(() => {
    if (!open) return;
    setStagedPhotos((prev) => {
      revokeStaged(prev);
      return [];
    });

    if (editingClaim) {
      setPolicyId(editingClaim.policyId);
      setDate(editingClaim.date);
      setCaseNumber(editingClaim.caseNumber ?? '');
      setStatus(editingClaim.effectiveStatus);
      setReason(editingClaim.reason);
      setOurLiabilityPct(
        editingClaim.ourLiabilityPct !== null && editingClaim.ourLiabilityPct !== undefined
          ? String(editingClaim.ourLiabilityPct)
          : '',
      );
      setAdjusterName(editingClaim.adjusterName ?? '');
      setAdjusterPhone(editingClaim.adjusterPhone ?? '');
      setRepairShop(editingClaim.repairShop ?? '');
      setSelfPaidAmount(
        editingClaim.selfPaidAmount !== null && editingClaim.selfPaidAmount !== undefined
          ? String(editingClaim.selfPaidAmount)
          : '',
      );
      setClaimAmount(
        editingClaim.claimAmount !== null && editingClaim.claimAmount !== undefined
          ? String(editingClaim.claimAmount)
          : '',
      );
      setAffectsNextYearCoeff(Boolean(editingClaim.affectsNextYearCoeff));
      setNotes(editingClaim.notes ?? '');
      setTimeline((editingClaim.timeline ?? []).map((t) => ({ ...t })));
      setKeptPhotoIds([...(editingClaim.photoIds ?? [])]);
    } else {
      const today = getTodayStr();
      setPolicyId(defaultPolicyId || policies[0]?.id || '');
      setDate(today);
      setCaseNumber('');
      setStatus('reported');
      setReason('');
      setOurLiabilityPct('');
      setAdjusterName('');
      setAdjusterPhone('');
      setRepairShop('');
      setSelfPaidAmount('');
      setClaimAmount('');
      setAffectsNextYearCoeff(false);
      setNotes('');
      setTimeline([
        { id: makeId('tl'), date: today, status: 'reported', note: '報案立案' },
      ]);
      setKeptPhotoIds([]);
    }
  }, [open, editingClaim, defaultPolicyId, policies]);

  const handleClose = () => {
    revokeStaged(stagedPhotos);
    setStagedPhotos([]);
    onClose();
  };

  const addTimelineNode = () => {
    setTimeline((prev) => [
      ...prev,
      { id: makeId('tl'), date: getTodayStr(), status, note: '' },
    ]);
  };

  const updateTimelineNode = (id: string, patch: Partial<ClaimTimelineEntry>) => {
    setTimeline((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policyId) {
      onError('請先選擇所屬保單');
      return;
    }
    if (!reason.trim()) {
      onError('請輸入出險事由');
      return;
    }

    const liabilityNum =
      ourLiabilityPct === '' ? null : Math.min(100, Math.max(0, Math.round(Number(ourLiabilityPct))));

    const cleanedTimeline = timeline
      .map((t) => ({ ...t, note: t.note.trim() }))
      .filter((t) => t.note.length > 0);

    setSaving(true);
    try {
      await onSave(policyId, {
        id: editingClaim?.id,
        date,
        reason: reason.trim(),
        caseNumber: caseNumber.trim(),
        status,
        ourLiabilityPct: liabilityNum,
        adjusterName: adjusterName.trim(),
        adjusterPhone: adjusterPhone.trim(),
        repairShop: repairShop.trim(),
        selfPaidAmount: selfPaidAmount === '' ? null : Math.max(0, Math.round(Number(selfPaidAmount))),
        claimAmount: claimAmount === '' ? null : Math.max(0, Math.round(Number(claimAmount))),
        affectsNextYearCoeff,
        linkedMaintenanceId: editingClaim?.linkedMaintenanceId ?? null,
        notes: notes.trim(),
        timeline: cleanedTimeline,
        keptPhotoIds,
        newPhotos: stagedPhotos.map((s) => s.data),
      });
      revokeStaged(stagedPhotos);
      setStagedPhotos([]);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : '儲存出險案件失敗');
    } finally {
      setSaving(false);
    }
  };

  const liabilityDisplay =
    ourLiabilityPct !== '' && Number.isFinite(Number(ourLiabilityPct))
      ? Math.min(100, Math.max(0, Math.round(Number(ourLiabilityPct))))
      : null;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={
        <>
          <FileWarning size={20} className="text-amber" />
          <span>{editingClaim ? '編輯出險案件追蹤' : '新增出險案件追蹤'}</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="clm-policy" className="field-label">所屬保單 *</label>
            <select
              id="clm-policy"
              className="select"
              value={policyId}
              disabled={Boolean(editingClaim)}
              onChange={(e) => setPolicyId(e.target.value)}
              required
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.insurer}（{p.startDate} ～ {p.endDate}）
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="clm-status" className="field-label">目前案件狀態 *</label>
            <select
              id="clm-status"
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value as ClaimCaseStatus)}
            >
              {CLAIM_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {CLAIM_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="clm-date" className="field-label">出險日期 *</label>
            <input
              id="clm-date"
              type="date"
              className="input tabular-nums"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="clm-case-no" className="field-label">案件編號</label>
            <input
              id="clm-case-no"
              type="text"
              className="input tabular-nums"
              placeholder="選填（立案後補登）"
              value={caseNumber}
              onChange={(e) => setCaseNumber(e.target.value)}
            />
          </div>
          <div className="field">
            <div className="flex-between">
              <label htmlFor="clm-liability" className="field-label">我方肇責 (%)</label>
              {liabilityDisplay !== null && (
                <span className="field-hint tabular-nums">對方 {100 - liabilityDisplay}%</span>
              )}
            </div>
            <input
              id="clm-liability"
              type="number"
              min="0"
              max="100"
              step="1"
              className="input tabular-nums"
              placeholder="例：0 / 30 / 100"
              value={ourLiabilityPct}
              onChange={(e) => setOurLiabilityPct(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="clm-reason" className="field-label">出險事由 *</label>
          <input
            id="clm-reason"
            type="text"
            className="input"
            placeholder="例：右側葉子板倒車擦撞／路口遭追撞"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="clm-adj-name" className="field-label">理賠專員姓名</label>
            <input
              id="clm-adj-name"
              type="text"
              className="input"
              placeholder="選填"
              value={adjusterName}
              onChange={(e) => setAdjusterName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="clm-adj-phone" className="field-label">理賠專員電話</label>
            <input
              id="clm-adj-phone"
              type="tel"
              className="input tabular-nums"
              placeholder="選填（卡片支援一鍵撥號）"
              value={adjusterPhone}
              onChange={(e) => setAdjusterPhone(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="clm-shop" className="field-label">維修廠</label>
            <input
              id="clm-shop"
              type="text"
              className="input"
              placeholder="例：LUXGEN 原廠服務廠"
              value={repairShop}
              onChange={(e) => setRepairShop(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="clm-self-paid" className="field-label">自付額／自費 (NT$)</label>
            <input
              id="clm-self-paid"
              type="number"
              min="0"
              step="1"
              className="input tabular-nums"
              placeholder="0"
              value={selfPaidAmount}
              onChange={(e) => setSelfPaidAmount(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="clm-amount" className="field-label">保險理賠金額 (NT$)</label>
            <input
              id="clm-amount"
              type="number"
              min="0"
              step="1"
              className="input tabular-nums"
              placeholder="核定後補填"
              value={claimAmount}
              onChange={(e) => setClaimAmount(e.target.value)}
            />
          </div>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={affectsNextYearCoeff}
            onChange={(e) => setAffectsNextYearCoeff(e.target.checked)}
          />
          <span>此出險案件會影響隔年保費賠款係數</span>
        </label>

        {/* Progress Timeline */}
        <div className="field" style={{ gap: 8 }}>
          <div className="flex-between">
            <span className="field-label">進度日誌時間軸（{timeline.length} 筆）</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addTimelineNode}>
              <Plus size={13} />
              <span>新增進度</span>
            </button>
          </div>
          {timeline.length > 0 && (
            <div className="insurance-sublist">
              {timeline.map((t) => (
                <div key={t.id} className="timeline-edit-row">
                  <input
                    type="date"
                    className="input tabular-nums"
                    value={t.date}
                    onChange={(e) => updateTimelineNode(t.id, { date: e.target.value })}
                  />
                  <select
                    className="select"
                    value={t.status ?? status}
                    onChange={(e) =>
                      updateTimelineNode(t.id, { status: e.target.value as ClaimCaseStatus })
                    }
                  >
                    {CLAIM_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {CLAIM_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    className="input"
                    placeholder="說明（例：完成勘估、簽署和解書）"
                    value={t.note}
                    onChange={(e) => updateTimelineNode(t.id, { note: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon text-rose"
                    aria-label="移除進度"
                    onClick={() => setTimeline((prev) => prev.filter((item) => item.id !== t.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="clm-notes" className="field-label">案件備註</label>
          <textarea
            id="clm-notes"
            className="textarea"
            rows={2}
            placeholder="警局聯單編號、和解條件、待補文件..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <PhotoUploader
          existingPhotoIds={keptPhotoIds}
          photoUrls={photoUrls}
          stagedPhotos={stagedPhotos}
          onRemoveExisting={(pid) => setKeptPhotoIds((prev) => prev.filter((id) => id !== pid))}
          onAddStaged={(items) => setStagedPhotos((prev) => [...prev, ...items])}
          onRemoveStaged={(tid) =>
            setStagedPhotos((prev) => {
              const target = prev.find((s) => s.tempId === tid);
              if (target) URL.revokeObjectURL(target.previewUrl);
              return prev.filter((s) => s.tempId !== tid);
            })
          }
          onPreview={onPreviewPhotos}
          onError={onError}
          label="現場照片／警局聯單／估價單（最多 5 張）"
        />

        <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={handleClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '儲存中...' : editingClaim ? '更新案件' : '儲存案件'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
