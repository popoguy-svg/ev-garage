import { addMonths, makeId } from './dateUtils';
import type {
  InsuranceCoverageItem,
  InsurancePolicyType,
  RoadsideQuotaCard,
} from './types';

export const INSURANCE_AI_PROMPT = `請幫我閱讀我附上的台灣汽車保險保單（PDF 或截圖），並嚴格只輸出一個合法的 JSON 物件（不要任何額外解釋、前言或結尾文字）。

轉換規則：
1. 所有日期請統一轉為西元 YYYY-MM-DD（台灣民國年請 +1911，例如 民國115年02月17日 → "2026-02-17"）。
2. 所有金額請填純整數數字（移除逗號與 NT$），找不到填 null。
3. policyType 僅可填："compulsory"（僅強制險）、"voluntary"（僅任意險）、"combined"（強制＋任意合併）。
4. insurer 請填簡稱（例如：國泰產險、富邦產險、新安東京海上、明台產險、和泰產險）。
5. 找不到的欄位請留空字串 ""、空陣列 [] 或 null，切勿編造。
6. 為了保護個資，請勿輸出身分證字號、出生日期、住址、引擎/車身號碼或車主私人手機。

請依照以下 JSON Schema 輸出：
{
  "policyType": "combined",
  "insurer": "產險公司簡稱",
  "policyNumber": "任意險或主保單號碼",
  "compulsoryPolicyNumber": "強制險證號（若無填空字串）",
  "driverInjuryPolicyNumber": "駕傷險證號（若無填空字串）",
  "insuredName": "被保險人姓名（可保留或留空）",
  "proposerName": "要保人姓名（若與被保人不同再填）",
  "namedDrivers": "約定駕駛人名單（例：甲、乙）",
  "claimCoefficient": "賠款紀錄係數與強制等級（例：責任 -0.3 · 車體 -0.6 · 強制等級 1）",
  "replacementValue": "重置價值（例：124.9 萬元）",
  "startDate": "YYYY-MM-DD",
  "endDate": "YYYY-MM-DD",
  "totalPremium": 17833,
  "coverages": [
    {
      "code": "險種代碼（例：21、65、6U、G0、0W，無則空字串）",
      "name": "保險種類名稱",
      "amount": "保險金額說明",
      "deductible": "自負額（無則填 無 或 無自負額）",
      "premium": 689
    }
  ],
  "specialClauses": ["適用附加條款，例如 CB06 新約定駕駛人條款"],
  "claimsPhone": "24H理賠/免費申訴或客服電話",
  "roadsidePhone": "24H道路救援專線",
  "roadsideInfo": "道路救援條件與卡號摘要（例如免費拖吊公里數、加購次數與上限）",
  "roadsideQuotas": [
    {
      "label": "道路救援卡名稱（例：贈送 100km 卡 或 0W 自費加購）",
      "cardNumber": "卡號（無則空字串）",
      "maxCount": 3,
      "freeDistanceKm": 100,
      "limitPerUseAmount": 20000,
      "cooldownHours": 24
    }
  ],
  "agentName": "業務員姓名（若有）",
  "agentPhone": "業務員電話（若有）",
  "notes": "其他重要注意事項（例如未撥救援專線不予免費拖吊、行駛區域限制等）"
}`;

export interface ParsedInsuranceImport {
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
  totalPremium: number | null;
  coverages: InsuranceCoverageItem[];
  specialClauses: string[];
  claimsPhone: string;
  roadsidePhone: string;
  roadsideInfo: string;
  roadsideQuotas: RoadsideQuotaCard[];
  agentName: string;
  agentPhone: string;
  notes: string;
}

export type ParseInsuranceAiResult =
  | { ok: true; data: ParsedInsuranceImport; warnings: string[] }
  | { ok: false; error: string };

const INSURER_SHORT_NAME_RULES: Array<[RegExp, string]> = [
  [/國泰/, '國泰產險'],
  [/富邦/, '富邦產險'],
  [/新安東京/, '新安東京海上'],
  [/明台/, '明台產險'],
  [/華南/, '華南產險'],
  [/新光/, '新光產險'],
  [/旺旺友聯/, '旺旺友聯'],
  [/泰安/, '泰安產險'],
  [/兆豐/, '兆豐產險'],
  [/和泰/, '和泰產險'],
  [/南山/, '南山產物'],
  [/第一/, '第一產險'],
];

function normalizeInsurer(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  for (const [pattern, shortName] of INSURER_SHORT_NAME_RULES) {
    if (pattern.test(s)) return shortName;
  }
  return s;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeDate(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';

  // ROC format: 民國115年02月17日 or 115年2月17日
  const rocCnMatch = s.match(/(?:民國\s*)?(\d{2,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if (rocCnMatch) {
    const year = Number(rocCnMatch[1]) + 1911;
    const month = Number(rocCnMatch[2]);
    const day = Number(rocCnMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // Western or ROC slash/dash: 2026-02-17, 2026/2/17, 115/02/17, 115-02-17
  const sepMatch = s.match(/^(\d{2,4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (sepMatch) {
    let year = Number(sepMatch[1]);
    const month = Number(sepMatch[2]);
    const day = Number(sepMatch[3]);
    if (year > 0 && year < 1911) {
      year += 1911;
    }
    if (year >= 1990 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  return '';
}

function normalizeNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : null;
  }
  const cleaned = String(raw).replace(/[^\d.-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : null;
}

function str(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : raw === null || raw === undefined ? '' : String(raw).trim();
}

function extractJsonObject(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Strip ```json ... ``` markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  return candidate.slice(firstBrace, lastBrace + 1);
}

function inferPolicyType(
  rawType: unknown,
  policyNumber: string,
  compulsoryPolicyNumber: string,
  coverages: InsuranceCoverageItem[],
): InsurancePolicyType {
  const t = str(rawType).toLowerCase();
  if (t === 'compulsory' || t === 'voluntary' || t === 'combined') return t;
  if (t.includes('合併') || (t.includes('強制') && t.includes('任意'))) return 'combined';
  if (t.includes('強制')) return 'compulsory';
  if (t.includes('任意')) return 'voluntary';

  const hasComp =
    Boolean(compulsoryPolicyNumber) ||
    coverages.some((c) => c.code === '21' || c.name.includes('強制責任'));
  const hasVol =
    Boolean(policyNumber) ||
    coverages.some((c) => c.code !== '21' && !c.name.includes('強制責任'));

  if (hasComp && hasVol) return 'combined';
  if (hasComp) return 'compulsory';
  return 'voluntary';
}

export function parseInsuranceAiJson(rawText: string): ParseInsuranceAiResult {
  const jsonSlice = extractJsonObject(rawText);
  if (!jsonSlice) {
    return {
      ok: false,
      error: '找不到合法的 JSON 物件（請貼上包含 { ... } 的 AI 轉換結果）',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch (err) {
    return {
      ok: false,
      error: `JSON 格式解析失敗：${err instanceof Error ? err.message : '語法錯誤'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON 內容必須是一個物件（{ ... }）' };
  }

  const obj = parsed as Record<string, unknown>;
  const warnings: string[] = [];

  const coveragesRaw = Array.isArray(obj.coverages) ? obj.coverages : [];
  const coverages: InsuranceCoverageItem[] = coveragesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      id: makeId('cov'),
      code: str(item.code),
      name: str(item.name),
      amount: str(item.amount),
      deductible: str(item.deductible),
      premium: normalizeNumber(item.premium),
    }))
    .filter((c) => c.name.length > 0);

  let specialClauses: string[] = [];
  if (Array.isArray(obj.specialClauses)) {
    specialClauses = obj.specialClauses.map((x) => str(x)).filter(Boolean);
  } else if (typeof obj.specialClauses === 'string' && obj.specialClauses.trim()) {
    specialClauses = obj.specialClauses
      .split(/[、,，;；\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const roadsideQuotasRaw = Array.isArray(obj.roadsideQuotas) ? obj.roadsideQuotas : [];
  const roadsideQuotas: RoadsideQuotaCard[] = roadsideQuotasRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const maxCountNum = normalizeNumber(item.maxCount);
      const cooldownNum = normalizeNumber(item.cooldownHours);
      return {
        id: makeId('rsq'),
        label: str(item.label) || '道路救援卡',
        cardNumber: str(item.cardNumber),
        maxCount: maxCountNum !== null && maxCountNum > 0 ? maxCountNum : 1,
        freeDistanceKm: normalizeNumber(item.freeDistanceKm),
        limitPerUseAmount: normalizeNumber(item.limitPerUseAmount),
        cooldownHours: cooldownNum !== null && cooldownNum > 0 ? cooldownNum : 24,
        usages: [],
      };
    });

  const policyNumber = str(obj.policyNumber);
  const compulsoryPolicyNumber = str(obj.compulsoryPolicyNumber);
  const driverInjuryPolicyNumber = str(obj.driverInjuryPolicyNumber);

  const startDate = normalizeDate(obj.startDate);
  let endDate = normalizeDate(obj.endDate);
  if (startDate && !endDate) {
    endDate = addMonths(startDate, 12);
    warnings.push('缺少到期日，已依起始日自動順延 12 個月');
  } else if (!startDate && !endDate) {
    warnings.push('未辨識到起迄日期，請手動確認投保期間');
  }

  let totalPremium = normalizeNumber(obj.totalPremium);
  const coverageSum = coverages.reduce((s, c) => s + (c.premium ?? 0), 0);
  if ((totalPremium === null || totalPremium <= 0) && coverageSum > 0) {
    totalPremium = coverageSum;
    warnings.push(`未提供總保費，已自動帶入明細加總 NT$ ${coverageSum.toLocaleString('zh-TW')}`);
  }

  const insurer = normalizeInsurer(obj.insurer);
  if (!insurer) {
    warnings.push('未辨識到產險公司，請手動選擇或填入');
  }

  const policyType = inferPolicyType(
    obj.policyType,
    policyNumber,
    compulsoryPolicyNumber,
    coverages,
  );

  return {
    ok: true,
    warnings,
    data: {
      policyType,
      insurer,
      policyNumber,
      compulsoryPolicyNumber,
      driverInjuryPolicyNumber,
      insuredName: str(obj.insuredName),
      proposerName: str(obj.proposerName),
      namedDrivers: str(obj.namedDrivers),
      claimCoefficient: str(obj.claimCoefficient),
      replacementValue: str(obj.replacementValue),
      startDate,
      endDate,
      totalPremium,
      coverages,
      specialClauses,
      claimsPhone: str(obj.claimsPhone),
      roadsidePhone: str(obj.roadsidePhone),
      roadsideInfo: str(obj.roadsideInfo),
      roadsideQuotas,
      agentName: str(obj.agentName),
      agentPhone: str(obj.agentPhone),
      notes: str(obj.notes),
    },
  };
}
