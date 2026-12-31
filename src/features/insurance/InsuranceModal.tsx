import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Modal } from '../../components/common/Modal';
import { PhotoUploader, type StagedPhoto } from '../../components/common/PhotoUploader';
import type { NewAttachmentInput, NewPhotoInput } from '../../db/repository';
import { addMonths, getTodayStr, makeId } from '../../domain/dateUtils';
import {
  DEFAULT_COVERAGE_PRESETS,
  DEFAULT_SPECIAL_CLAUSE_PRESETS,
  INSURANCE_POLICY_TYPE_LABELS,
  TAIWAN_INSURERS,
  type CoveragePreset,
} from '../../domain/evPresets';
import type { RenewalDraft } from '../../domain/insurance';
import {
  INSURANCE_AI_PROMPT,
  parseInsuranceAiJson,
} from '../../domain/insuranceAiImport';
import type {
  InsuranceClaimRecord,
  InsuranceCoverageItem,
  InsurancePolicy,
  InsurancePolicyType,
  PhotoRecord,
  RoadsideQuotaCard,
} from '../../domain/types';
import { formatBytes } from '../../services/imageService';

const MAX_PDFS = 3;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

interface StagedPdf {
  tempId: string;
  fileName: string;
  sizeBytes: number;
  data: NewAttachmentInput;
}

interface InsuranceModalProps {
  open: boolean;
  vehicleId: string;
  editingPolicy: InsurancePolicy | null;
  renewalDraft: RenewalDraft | null;
  photoUrls: Record<string, string>;
  photos: PhotoRecord[];
  onClose: () => void;
  onSave: (payload: {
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
  onPreviewPhotos: (urls: string[], index: number, title: string) => void;
  onError: (msg: string) => void;
}

export function InsuranceModal({
  open,
  vehicleId,
  editingPolicy,
  renewalDraft,
  photoUrls,
  photos,
  onClose,
  onSave,
  onPreviewPhotos,
  onError,
}: InsuranceModalProps) {
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [policyType, setPolicyType] = useState<InsurancePolicyType>('combined');
  const [insurer, setInsurer] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [compulsoryPolicyNumber, setCompulsoryPolicyNumber] = useState('');
  const [driverInjuryPolicyNumber, setDriverInjuryPolicyNumber] = useState('');
  const [insuredName, setInsuredName] = useState('');
  const [proposerName, setProposerName] = useState('');
  const [namedDrivers, setNamedDrivers] = useState('');
  const [claimCoefficient, setClaimCoefficient] = useState('');
  const [replacementValue, setReplacementValue] = useState('');
  const [startDate, setStartDate] = useState(getTodayStr());
  const [endDate, setEndDate] = useState(addMonths(getTodayStr(), 12));
  const [totalPremium, setTotalPremium] = useState('');
  const [coverages, setCoverages] = useState<InsuranceCoverageItem[]>([]);
  const [specialClauses, setSpecialClauses] = useState<string[]>([]);
  const [customClauseInput, setCustomClauseInput] = useState('');
  const [agentName, setAgentName] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [claimsPhone, setClaimsPhone] = useState('');
  const [roadsidePhone, setRoadsidePhone] = useState('');
  const [roadsideInfo, setRoadsideInfo] = useState('');
  const [roadsideQuotas, setRoadsideQuotas] = useState<RoadsideQuotaCard[]>([]);
  const [removeQuotaTarget, setRemoveQuotaTarget] = useState<RoadsideQuotaCard | null>(null);
  const [claims, setClaims] = useState<InsuranceClaimRecord[]>([]);
  const [notes, setNotes] = useState('');

  const [keptPhotoIds, setKeptPhotoIds] = useState<string[]>([]);
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);
  const [keptPdfIds, setKeptPdfIds] = useState<string[]>([]);
  const [stagedPdfs, setStagedPdfs] = useState<StagedPdf[]>([]);
  const [saving, setSaving] = useState(false);

  // AI Prompt + JSON import panel states
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [showPromptText, setShowPromptText] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [aiJsonText, setAiJsonText] = useState('');
  const [aiFeedback, setAiFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
    warnings?: string[];
  } | null>(null);

  const revokeAllStaged = (items: StagedPhoto[]) => {
    items.forEach((s) => URL.revokeObjectURL(s.previewUrl));
  };

  useEffect(() => {
    if (!open) return;
    setStagedPhotos((prev) => {
      revokeAllStaged(prev);
      return [];
    });
    setStagedPdfs([]);
    setAiPanelOpen(false);
    setShowPromptText(false);
    setPromptCopied(false);
    setAiJsonText('');
    setAiFeedback(null);

    if (editingPolicy) {
      setPolicyType(editingPolicy.policyType);
      setInsurer(editingPolicy.insurer);
      setPolicyNumber(editingPolicy.policyNumber);
      setCompulsoryPolicyNumber(editingPolicy.compulsoryPolicyNumber ?? '');
      setDriverInjuryPolicyNumber(editingPolicy.driverInjuryPolicyNumber ?? '');
      setInsuredName(editingPolicy.insuredName ?? '');
      setProposerName(editingPolicy.proposerName ?? '');
      setNamedDrivers(editingPolicy.namedDrivers ?? '');
      setClaimCoefficient(editingPolicy.claimCoefficient ?? '');
      setReplacementValue(editingPolicy.replacementValue ?? '');
      setStartDate(editingPolicy.startDate);
      setEndDate(editingPolicy.endDate);
      setTotalPremium(String(editingPolicy.totalPremium));
      setCoverages(editingPolicy.coverages ? editingPolicy.coverages.map((c) => ({ ...c })) : []);
      setSpecialClauses([...(editingPolicy.specialClauses ?? [])]);
      setCustomClauseInput('');
      setAgentName(editingPolicy.agentName);
      setAgentPhone(editingPolicy.agentPhone);
      setClaimsPhone(editingPolicy.claimsPhone);
      setRoadsidePhone(editingPolicy.roadsidePhone ?? '');
      setRoadsideInfo(editingPolicy.roadsideInfo ?? '');
      setRoadsideQuotas(
        (editingPolicy.roadsideQuotas ?? []).map((q) => ({
          ...q,
          usages: [...(q.usages ?? [])],
        })),
      );
      setClaims(editingPolicy.claims ? editingPolicy.claims.map((c) => ({ ...c })) : []);
      setNotes(editingPolicy.notes);
      setKeptPhotoIds(editingPolicy.photoIds || []);
      setKeptPdfIds(editingPolicy.pdfIds || []);
    } else if (renewalDraft) {
      setPolicyType(renewalDraft.policyType);
      setInsurer(renewalDraft.insurer);
      setPolicyNumber('');
      setCompulsoryPolicyNumber('');
      setDriverInjuryPolicyNumber('');
      setInsuredName(renewalDraft.insuredName);
      setProposerName(renewalDraft.proposerName);
      setNamedDrivers(renewalDraft.namedDrivers);
      setClaimCoefficient(renewalDraft.claimCoefficient);
      setReplacementValue(renewalDraft.replacementValue);
      setStartDate(renewalDraft.startDate);
      setEndDate(renewalDraft.endDate);
      setTotalPremium(String(renewalDraft.totalPremium));
      setCoverages(renewalDraft.coverages.map((c) => ({ ...c })));
      setSpecialClauses([...renewalDraft.specialClauses]);
      setCustomClauseInput('');
      setAgentName(renewalDraft.agentName);
      setAgentPhone(renewalDraft.agentPhone);
      setClaimsPhone(renewalDraft.claimsPhone);
      setRoadsidePhone(renewalDraft.roadsidePhone);
      setRoadsideInfo(renewalDraft.roadsideInfo);
      setRoadsideQuotas(
        renewalDraft.roadsideQuotas.map((q) => ({ ...q, usages: [] })),
      );
      setClaims([]);
      setNotes('');
      setKeptPhotoIds([]);
      setKeptPdfIds([]);
    } else {
      const today = getTodayStr();
      setPolicyType('combined');
      setInsurer('');
      setPolicyNumber('');
      setCompulsoryPolicyNumber('');
      setDriverInjuryPolicyNumber('');
      setInsuredName('');
      setProposerName('');
      setNamedDrivers('');
      setClaimCoefficient('');
      setReplacementValue('');
      setStartDate(today);
      setEndDate(addMonths(today, 12));
      setTotalPremium('');
      setCoverages([]);
      setSpecialClauses([]);
      setCustomClauseInput('');
      setAgentName('');
      setAgentPhone('');
      setClaimsPhone('');
      setRoadsidePhone('');
      setRoadsideInfo('');
      setRoadsideQuotas([]);
      setClaims([]);
      setNotes('');
      setKeptPhotoIds([]);
      setKeptPdfIds([]);
    }
  }, [open, editingPolicy, renewalDraft]);

  const handleClose = () => {
    revokeAllStaged(stagedPhotos);
    setStagedPhotos([]);
    setStagedPdfs([]);
    setAiPanelOpen(false);
    setShowPromptText(false);
    setPromptCopied(false);
    setAiJsonText('');
    setAiFeedback(null);
    onClose();
  };

  const handleCopyPrompt = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(INSURANCE_AI_PROMPT);
      } else {
        throw new Error('clipboard unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = INSURANCE_AI_PROMPT;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 2000);
  };

  const handleApplyAiJson = () => {
    const result = parseInsuranceAiJson(aiJsonText);
    if (!result.ok) {
      setAiFeedback({ kind: 'error', message: result.error });
      return;
    }
    const d = result.data;
    setPolicyType(d.policyType);
    if (d.insurer) setInsurer(d.insurer);
    setPolicyNumber(d.policyNumber);
    setCompulsoryPolicyNumber(d.compulsoryPolicyNumber);
    setDriverInjuryPolicyNumber(d.driverInjuryPolicyNumber);
    setInsuredName(d.insuredName);
    setProposerName(d.proposerName);
    setNamedDrivers(d.namedDrivers);
    setClaimCoefficient(d.claimCoefficient);
    setReplacementValue(d.replacementValue);
    if (d.startDate) setStartDate(d.startDate);
    if (d.endDate) setEndDate(d.endDate);
    if (d.totalPremium !== null) setTotalPremium(String(d.totalPremium));
    setCoverages(d.coverages);
    setSpecialClauses(d.specialClauses);
    setClaimsPhone(d.claimsPhone);
    setRoadsidePhone(d.roadsidePhone);
    setRoadsideInfo(d.roadsideInfo);
    if (d.roadsideQuotas.length > 0) {
      setRoadsideQuotas(d.roadsideQuotas);
    }
    setAgentName(d.agentName);
    setAgentPhone(d.agentPhone);
    setNotes(d.notes);

    setShowPromptText(false);
    setAiFeedback({
      kind: 'success',
      message: `已填入保單資料（共 ${d.coverages.length} 項險種、${d.specialClauses.length} 項附加條款、${d.roadsideQuotas.length} 張道路救援卡），請核對後按儲存保單。`,
      warnings: result.warnings,
    });
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (!editingPolicy && nextStart) {
      setEndDate(addMonths(nextStart, 12));
    }
  };

  const toggleCoveragePreset = (preset: CoveragePreset) => {
    setCoverages((prev) => {
      const exists = prev.find((c) => c.name === preset.name || (preset.code && c.code === preset.code));
      if (exists) {
        return prev.filter((c) => c.id !== exists.id);
      }
      return [
        ...prev,
        {
          id: makeId('cov'),
          code: preset.code,
          name: preset.name,
          amount: preset.defaultAmount ?? '',
          deductible: '',
          premium: null,
        },
      ];
    });
  };

  const addCustomCoverage = () => {
    setCoverages((prev) => [
      ...prev,
      { id: makeId('cov'), code: '', name: '', amount: '', deductible: '', premium: null },
    ]);
  };

  const toggleSpecialClause = (clause: string) => {
    setSpecialClauses((prev) =>
      prev.includes(clause) ? prev.filter((c) => c !== clause) : [...prev, clause],
    );
  };

  const addCustomClause = () => {
    const val = customClauseInput.trim();
    if (!val) return;
    if (!specialClauses.includes(val)) {
      setSpecialClauses((prev) => [...prev, val]);
    }
    setCustomClauseInput('');
  };

  const updateCoverage = (
    id: string,
    patch: Partial<InsuranceCoverageItem>,
  ) => {
    setCoverages((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const sumCoveragePremiums = coverages.reduce(
    (s, c) => s + (c.premium !== null && Number.isFinite(c.premium) ? c.premium : 0),
    0,
  );
  const hasCoveragePremium = coverages.some((c) => c.premium !== null && c.premium > 0);

  const handlePdfFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const currentTotal = keptPdfIds.length + stagedPdfs.length;
    const remaining = Math.max(0, MAX_PDFS - currentTotal);
    if (remaining === 0) {
      onError(`保單 PDF 最多附加 ${MAX_PDFS} 份`);
      return;
    }

    const accepted: StagedPdf[] = [];
    for (const file of files) {
      if (accepted.length >= remaining) {
        onError(`上限為 ${MAX_PDFS} 份 PDF，僅加入前 ${remaining} 份`);
        break;
      }
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        onError(`「${file.name}」不是 PDF 檔案`);
        continue;
      }
      if (file.size > MAX_PDF_BYTES) {
        onError(`「${file.name}」超過 10 MB 上限`);
        continue;
      }
      accepted.push({
        tempId: makeId('spdf'),
        fileName: file.name,
        sizeBytes: file.size,
        data: {
          blob: file,
          mimeType: 'application/pdf',
          fileName: file.name,
          sizeBytes: file.size,
          width: 0,
          height: 0,
        },
      });
    }
    if (accepted.length > 0) {
      setStagedPdfs((prev) => [...prev, ...accepted]);
    }
  };

  const addRoadsideQuotaCard = () => {
    setRoadsideQuotas((prev) => [
      ...prev,
      {
        id: makeId('rsq'),
        label: '',
        cardNumber: '',
        maxCount: 3,
        freeDistanceKm: null,
        limitPerUseAmount: null,
        cooldownHours: 24,
        usages: [],
      },
    ]);
  };

  const updateRoadsideQuota = (id: string, patch: Partial<RoadsideQuotaCard>) => {
    setRoadsideQuotas((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!insurer.trim()) {
      onError('請輸入或選擇保險公司');
      return;
    }
    if (!startDate || !endDate || endDate <= startDate) {
      onError('到期日必須晚於投保起始日');
      return;
    }
    const premiumNum = Number(totalPremium);
    if (!Number.isFinite(premiumNum) || premiumNum < 0) {
      onError('請輸入有效的總保費金額');
      return;
    }

    const cleanedCoverages = coverages
      .map((c) => ({
        ...c,
        code: c.code?.trim() || '',
        name: c.name.trim(),
        amount: c.amount.trim(),
        deductible: c.deductible.trim(),
      }))
      .filter((c) => c.name.length > 0);

    const cleanedClaims = claims
      .map((c) => ({ ...c, reason: c.reason.trim(), notes: c.notes.trim() }))
      .filter((c) => c.reason.length > 0);

    const cleanedQuotas = roadsideQuotas
      .map((q) => ({
        ...q,
        label: q.label.trim() || '道路救援卡',
        cardNumber: q.cardNumber.trim(),
        maxCount: Math.max(1, Math.round(Number(q.maxCount) || 1)),
        cooldownHours: Math.max(1, Math.round(Number(q.cooldownHours) || 24)),
      }));

    setSaving(true);
    try {
      await onSave({
        id: editingPolicy?.id,
        vehicleId,
        policyType,
        insurer: insurer.trim(),
        policyNumber: policyNumber.trim(),
        compulsoryPolicyNumber: compulsoryPolicyNumber.trim(),
        driverInjuryPolicyNumber: driverInjuryPolicyNumber.trim(),
        insuredName: insuredName.trim(),
        proposerName: proposerName.trim(),
        namedDrivers: namedDrivers.trim(),
        claimCoefficient: claimCoefficient.trim(),
        replacementValue: replacementValue.trim(),
        startDate,
        endDate,
        totalPremium: Math.round(premiumNum),
        coverages: cleanedCoverages,
        specialClauses,
        agentName: agentName.trim(),
        agentPhone: agentPhone.trim(),
        claimsPhone: claimsPhone.trim(),
        roadsidePhone: roadsidePhone.trim(),
        roadsideInfo: roadsideInfo.trim(),
        roadsideQuotas: cleanedQuotas,
        claims: cleanedClaims,
        notes: notes.trim(),
        keptPhotoIds,
        newPhotos: stagedPhotos.map((s) => s.data),
        keptPdfIds,
        newPdfs: stagedPdfs.map((s) => s.data),
      });
      revokeAllStaged(stagedPhotos);
      setStagedPhotos([]);
      setStagedPdfs([]);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : '儲存保單失敗');
    } finally {
      setSaving(false);
    }
  };

  const photoById = new Map(photos.map((p) => [p.id, p]));
  const modalTitle = editingPolicy
    ? '編輯保單紀錄'
    : renewalDraft
      ? '續保新保單（已自動帶入去年險種與聯絡電話）'
      : '新增汽車保險保單';

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={
        <>
          <ShieldCheck size={20} style={{ color: '#8b5cf6' }} />
          <span>{modalTitle}</span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form-grid">
        {/* AI Prompt + JSON Import */}
        <div className="ai-import-box">
          <button
            type="button"
            className="ai-import-toggle"
            aria-expanded={aiPanelOpen}
            onClick={() => setAiPanelOpen((o) => !o)}
          >
            <span className="flex-row" style={{ gap: 7 }}>
              <Sparkles size={15} className="text-cyan" />
              <span className="font-bold text-sm">AI 智慧匯入保單（複製 Prompt → 貼上 JSON）</span>
            </span>
            {aiPanelOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {aiPanelOpen && (
            <div className="ai-import-body">
              <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                <span className="text-xs text-muted">
                  步驟 1：複製 Prompt，連同保單 PDF／截圖貼給 ChatGPT / Gemini / Claude
                </span>
                <div className="flex-row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowPromptText((s) => !s)}
                  >
                    {showPromptText ? '隱藏 Prompt' : '預覽 Prompt'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleCopyPrompt}
                  >
                    {promptCopied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{promptCopied ? '已複製 Prompt' : '複製 AI 轉換 Prompt'}</span>
                  </button>
                </div>
              </div>

              {showPromptText && (
                <textarea
                  readOnly
                  className="textarea ai-prompt-preview tabular-nums"
                  rows={8}
                  value={INSURANCE_AI_PROMPT}
                  aria-label="AI 轉換 Prompt 內容"
                />
              )}

              <div className="field" style={{ gap: 6 }}>
                <label htmlFor="ins-ai-json" className="text-xs text-muted">
                  步驟 2：貼上 AI 產生的 JSON（支援含 ```json 標記）
                </label>
                <textarea
                  id="ins-ai-json"
                  className="textarea tabular-nums"
                  rows={5}
                  placeholder='{ "policyType": "combined", "insurer": "國泰產險", "startDate": "2026-02-17", ... }'
                  value={aiJsonText}
                  onChange={(e) => {
                    setAiJsonText(e.target.value);
                    if (aiFeedback) setAiFeedback(null);
                  }}
                />
              </div>

              <div className="flex-row flex-wrap" style={{ justifyContent: 'flex-end', gap: 8 }}>
                {aiJsonText && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setAiJsonText('');
                      setAiFeedback(null);
                    }}
                  >
                    清空
                  </button>
                )}
                <button
                  type="button"
                  id="btn-apply-ai-json"
                  className="btn btn-emerald btn-sm"
                  disabled={!aiJsonText.trim()}
                  onClick={handleApplyAiJson}
                >
                  <Sparkles size={14} />
                  <span>解析並填入表單</span>
                </button>
              </div>

              {aiFeedback && (
                <div
                  className={`ai-import-feedback ${
                    aiFeedback.kind === 'success' ? 'success' : 'error'
                  }`}
                >
                  <div>{aiFeedback.message}</div>
                  {aiFeedback.warnings && aiFeedback.warnings.length > 0 && (
                    <ul className="ai-import-warnings">
                      {aiFeedback.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="ins-type" className="field-label">保單類型 *</label>
            <select
              id="ins-type"
              className="select"
              value={policyType}
              onChange={(e) => setPolicyType(e.target.value as InsurancePolicyType)}
            >
              {(Object.keys(INSURANCE_POLICY_TYPE_LABELS) as InsurancePolicyType[]).map((t) => (
                <option key={t} value={t}>
                  {INSURANCE_POLICY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ins-insurer" className="field-label">產險公司 *</label>
            <input
              id="ins-insurer"
              type="text"
              list="tw-insurers-list"
              className="input"
              placeholder="例：國泰產險"
              value={insurer}
              onChange={(e) => setInsurer(e.target.value)}
              required
            />
            <datalist id="tw-insurers-list">
              {TAIWAN_INSURERS.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>

        {/* 3 Policy Numbers */}
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="ins-number" className="field-label">任意險／主保單號</label>
            <input
              id="ins-number"
              type="text"
              className="input tabular-nums"
              placeholder="選填"
              value={policyNumber}
              onChange={(e) => setPolicyNumber(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ins-comp-number" className="field-label">強制險證號</label>
            <input
              id="ins-comp-number"
              type="text"
              className="input tabular-nums"
              placeholder="選填"
              value={compulsoryPolicyNumber}
              onChange={(e) => setCompulsoryPolicyNumber(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ins-drv-number" className="field-label">駕傷險證號</label>
            <input
              id="ins-drv-number"
              type="text"
              className="input tabular-nums"
              placeholder="選填"
              value={driverInjuryPolicyNumber}
              onChange={(e) => setDriverInjuryPolicyNumber(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="ins-start" className="field-label">投保起始日 *</label>
            <input
              id="ins-start"
              type="date"
              className="input tabular-nums"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ins-end" className="field-label">保單到期日 *</label>
            <input
              id="ins-end"
              type="date"
              className="input tabular-nums"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <div className="flex-between">
              <label htmlFor="ins-premium" className="field-label">總保費 (NT$) *</label>
              {hasCoveragePremium && (
                <button
                  type="button"
                  className="text-xs text-cyan"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 700 }}
                  onClick={() => setTotalPremium(String(Math.round(sumCoveragePremiums)))}
                >
                  帶入加總 ({Math.round(sumCoveragePremiums).toLocaleString('zh-TW')})
                </button>
              )}
            </div>
            <input
              id="ins-premium"
              type="number"
              min="0"
              step="1"
              className="input tabular-nums"
              placeholder="例：17833"
              value={totalPremium}
              onChange={(e) => setTotalPremium(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Insured / Proposer / Underwriting Terms */}
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="ins-insured" className="field-label">被保險人（選填）</label>
            <input
              id="ins-insured"
              type="text"
              className="input"
              placeholder="車主姓名"
              value={insuredName}
              onChange={(e) => setInsuredName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ins-proposer" className="field-label">要保人（選填）</label>
            <input
              id="ins-proposer"
              type="text"
              className="input"
              placeholder="與被保人不同再填"
              value={proposerName}
              onChange={(e) => setProposerName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ins-drivers" className="field-label">約定駕駛人（選填）</label>
            <input
              id="ins-drivers"
              type="text"
              className="input"
              placeholder="例：CB06 約定名單"
              value={namedDrivers}
              onChange={(e) => setNamedDrivers(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="ins-coeff" className="field-label">賠款紀錄係數／等級（選填）</label>
            <input
              id="ins-coeff"
              type="text"
              className="input tabular-nums"
              placeholder="例：責任 -0.3 · 車體 -0.6 · 強制等級 1"
              value={claimCoefficient}
              onChange={(e) => setClaimCoefficient(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ins-value" className="field-label">重置價值（選填）</label>
            <input
              id="ins-value"
              type="text"
              className="input tabular-nums"
              placeholder="例：124.9 萬元"
              value={replacementValue}
              onChange={(e) => setReplacementValue(e.target.value)}
            />
          </div>
        </div>

        {/* Coverages Quick Select + Optional Details */}
        <div className="field" style={{ gap: 10 }}>
          <div className="flex-between flex-wrap">
            <span className="field-label">承保險種快選（含代碼／保額／自負額／單項保費，皆可選填）</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={addCustomCoverage}>
              <Plus size={13} />
              <span>自訂險種</span>
            </button>
          </div>
          <div className="chips-wrap">
            {DEFAULT_COVERAGE_PRESETS.map((preset) => {
              const selected = coverages.some(
                (c) => c.name === preset.name || (preset.code && c.code === preset.code),
              );
              return (
                <button
                  key={preset.code}
                  type="button"
                  className={`chip ${selected ? 'selected' : ''}`}
                  onClick={() => toggleCoveragePreset(preset)}
                >
                  <span className="tabular-nums" style={{ opacity: 0.78, fontSize: '0.72rem' }}>
                    {preset.code}
                  </span>
                  <span>{preset.name}</span>
                </button>
              );
            })}
          </div>

          {coverages.length > 0 && (
            <div className="insurance-sublist">
              {coverages.map((cov) => (
                <div key={cov.id} className="coverage-edit-row">
                  <input
                    type="text"
                    className="input tabular-nums"
                    placeholder="代碼"
                    value={cov.code ?? ''}
                    onChange={(e) => updateCoverage(cov.id, { code: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="險種名稱"
                    value={cov.name}
                    onChange={(e) => updateCoverage(cov.id, { name: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="保額（選填）"
                    value={cov.amount}
                    onChange={(e) => updateCoverage(cov.id, { amount: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="自負額（選填）"
                    value={cov.deductible}
                    onChange={(e) => updateCoverage(cov.id, { deductible: e.target.value })}
                  />
                  <input
                    type="number"
                    min="0"
                    className="input tabular-nums"
                    placeholder="保費"
                    value={cov.premium ?? ''}
                    onChange={(e) =>
                      updateCoverage(cov.id, {
                        premium: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon text-rose"
                    aria-label="移除險種"
                    onClick={() => setCoverages((prev) => prev.filter((item) => item.id !== cov.id))}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Special Clauses */}
        <div className="field" style={{ gap: 8 }}>
          <span className="field-label">適用附加條款（選填）</span>
          <div className="chips-wrap">
            {DEFAULT_SPECIAL_CLAUSE_PRESETS.map((clause) => {
              const selected = specialClauses.includes(clause);
              return (
                <button
                  key={clause}
                  type="button"
                  className={`chip ${selected ? 'selected' : ''}`}
                  onClick={() => toggleSpecialClause(clause)}
                >
                  {clause}
                </button>
              );
            })}
            {specialClauses
              .filter((c) => !DEFAULT_SPECIAL_CLAUSE_PRESETS.includes(c))
              .map((custom) => (
                <button
                  key={custom}
                  type="button"
                  className="chip selected"
                  onClick={() => toggleSpecialClause(custom)}
                >
                  <span>{custom}</span>
                  <X size={12} />
                </button>
              ))}
          </div>
          <div className="flex-row" style={{ gap: 6 }}>
            <input
              type="text"
              className="input"
              placeholder="新增自訂條款（例：免追償附加條款）"
              value={customClauseInput}
              onChange={(e) => setCustomClauseInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomClause();
                }
              }}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomClause}>
              加入
            </button>
          </div>
        </div>

        {/* Emergency, Roadside & Agent Contacts */}
        <div className="field" style={{ gap: 8 }}>
          <span className="field-label flex-row" style={{ gap: 5 }}>
            <Phone size={13} className="text-cyan" />
            <span>緊急聯絡與道路救援（選填，卡片支援獨立一鍵撥號）</span>
          </span>
          <div className="form-grid form-grid-2">
            <input
              type="tel"
              className="input tabular-nums"
              placeholder="24H 理賠／客服電話（例：0800-212-880）"
              value={claimsPhone}
              onChange={(e) => setClaimsPhone(e.target.value)}
            />
            <input
              type="tel"
              className="input tabular-nums"
              placeholder="24H 道路救援專線（例：0800-020-345）"
              value={roadsidePhone}
              onChange={(e) => setRoadsidePhone(e.target.value)}
            />
          </div>
          <div className="form-grid form-grid-2">
            <input
              type="text"
              className="input"
              placeholder="業務員 / 窗口姓名"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
            />
            <input
              type="tel"
              className="input tabular-nums"
              placeholder="業務員電話"
              value={agentPhone}
              onChange={(e) => setAgentPhone(e.target.value)}
            />
          </div>
          <input
            type="text"
            className="input"
            placeholder="道路救援卡號／條件說明（例：贈送 100 公里／加購限額 2 萬 × 3 次）"
            value={roadsideInfo}
            onChange={(e) => setRoadsideInfo(e.target.value)}
          />
        </div>

        {/* Roadside Quota Cards */}
        <div className="field" style={{ gap: 8 }}>
          <div className="flex-between flex-wrap">
            <span className="field-label flex-row" style={{ gap: 5 }}>
              <Truck size={13} className="text-cyan" />
              <span>道路救援額度卡（可多張分開計次，例：贈送 100km / 0W 加購 3 次）</span>
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addRoadsideQuotaCard}>
              <Plus size={13} />
              <span>新增救援額度卡</span>
            </button>
          </div>
          {roadsideQuotas.length > 0 && (
            <div className="insurance-sublist">
              {roadsideQuotas.map((q) => (
                <div key={q.id} className="claim-edit-card">
                  <div className="form-grid form-grid-3">
                    <input
                      type="text"
                      className="input"
                      placeholder="卡別名稱（例：0W 加購道路救援）"
                      value={q.label}
                      onChange={(e) => updateRoadsideQuota(q.id, { label: e.target.value })}
                    />
                    <input
                      type="text"
                      className="input tabular-nums"
                      placeholder="救援卡號（選填）"
                      value={q.cardNumber}
                      onChange={(e) => updateRoadsideQuota(q.id, { cardNumber: e.target.value })}
                    />
                    <div className="flex-row" style={{ gap: 6 }}>
                      <input
                        type="number"
                        min="1"
                        className="input tabular-nums"
                        placeholder="年度總次數"
                        value={q.maxCount}
                        onChange={(e) =>
                          updateRoadsideQuota(q.id, { maxCount: Number(e.target.value) || 1 })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon text-rose"
                        aria-label="移除救援額度卡"
                        onClick={() => {
                          if ((q.usages?.length ?? 0) > 0) {
                            setRemoveQuotaTarget(q);
                          } else {
                            setRoadsideQuotas((prev) => prev.filter((item) => item.id !== q.id));
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="form-grid form-grid-3">
                    <input
                      type="number"
                      min="0"
                      className="input tabular-nums"
                      placeholder="免費公里數 km（選填）"
                      value={q.freeDistanceKm ?? ''}
                      onChange={(e) =>
                        updateRoadsideQuota(q.id, {
                          freeDistanceKm: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="0"
                      className="input tabular-nums"
                      placeholder="單次理賠上限 NT$（選填）"
                      value={q.limitPerUseAmount ?? ''}
                      onChange={(e) =>
                        updateRoadsideQuota(q.id, {
                          limitPerUseAmount: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="1"
                      className="input tabular-nums"
                      placeholder="冷卻小時（預設 24）"
                      value={q.cooldownHours}
                      onChange={(e) =>
                        updateRoadsideQuota(q.id, { cooldownHours: Number(e.target.value) || 24 })
                      }
                    />
                  </div>
                  {q.usages?.length > 0 && (
                    <span className="text-xs text-muted">
                      已保留 {q.usages.length} 筆使用紀錄（請於保單卡片中新增／刪除使用紀錄）
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Claims quick hint (full tracking in dedicated tab) */}
        <div className="roadside-box text-xs">
          <strong>出險紀錄與案件追蹤：</strong>
          <span>
            {claims.length > 0
              ? `此保單目前已有 ${claims.length} 筆出險紀錄（儲存時會完整保留）。`
              : ''}
            如需管理 5 階段進度、理賠專員撥號、時間軸、現場照片或同步維修紀錄，請切換至「出險案件」檢視頁操作。
          </span>
        </div>

        {/* Notes */}
        <div className="field">
          <label htmlFor="ins-notes" className="field-label">備註</label>
          <textarea
            id="ins-notes"
            className="textarea"
            rows={2}
            placeholder="例：含免費拖吊 50 公里、指定原廠維修..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Photos */}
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
          label="保單截圖／證件照片（自動壓縮，最多 5 張）"
        />

        {/* PDF Attachments */}
        <div className="field" style={{ gap: 8 }}>
          <div className="flex-between">
            <span className="field-label">保單 PDF 檔案附件（離線保存，最多 3 份，單檔 ≤ 10 MB）</span>
            <span className="field-hint tabular-nums">
              {keptPdfIds.length + stagedPdfs.length} / {MAX_PDFS}
            </span>
          </div>
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            style={{ display: 'none' }}
            onChange={handlePdfFiles}
          />
          <div className="chips-wrap">
            {keptPdfIds.map((pid) => {
              const rec = photoById.get(pid);
              const url = photoUrls[pid];
              return (
                <div key={pid} className="pdf-chip">
                  <FileText size={14} className="text-cyan" />
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="truncate">
                      {rec?.fileName || '保單附件.pdf'}
                    </a>
                  ) : (
                    <span className="truncate">{rec?.fileName || '保單附件.pdf'}</span>
                  )}
                  <button
                    type="button"
                    className="pdf-chip-remove"
                    aria-label="移除 PDF"
                    onClick={() => setKeptPdfIds((prev) => prev.filter((id) => id !== pid))}
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })}

            {stagedPdfs.map((item) => (
              <div key={item.tempId} className="pdf-chip pdf-chip-staged">
                <FileText size={14} className="text-emerald" />
                <span className="truncate">
                  {item.fileName}（{formatBytes(item.sizeBytes)}）
                </span>
                <button
                  type="button"
                  className="pdf-chip-remove"
                  aria-label="移除待儲存 PDF"
                  onClick={() => setStagedPdfs((prev) => prev.filter((s) => s.tempId !== item.tempId))}
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            {keptPdfIds.length + stagedPdfs.length < MAX_PDFS && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => pdfInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>附加 PDF</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn btn-secondary" onClick={handleClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '儲存中...' : editingPolicy ? '更新保單' : '儲存保單'}
          </button>
        </div>
      </form>

      <ConfirmModal
        open={removeQuotaTarget !== null}
        title="移除這張道路救援額度卡？"
        message={
          removeQuotaTarget
            ? `「${removeQuotaTarget.label || '道路救援卡'}」目前包含 ${removeQuotaTarget.usages?.length ?? 0} 筆使用紀錄，移除並儲存保單後將一併清除，無法復原。`
            : ''
        }
        confirmLabel="確認移除"
        onCancel={() => setRemoveQuotaTarget(null)}
        onConfirm={() => {
          if (removeQuotaTarget) {
            setRoadsideQuotas((prev) => prev.filter((item) => item.id !== removeQuotaTarget.id));
          }
          setRemoveQuotaTarget(null);
        }}
      />
    </Modal>
  );
}
