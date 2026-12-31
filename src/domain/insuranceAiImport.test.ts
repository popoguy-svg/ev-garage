import { describe, expect, it } from 'vitest';
import { INSURANCE_AI_PROMPT, parseInsuranceAiJson } from './insuranceAiImport';

describe('insuranceAiImport', () => {
  it('provides a prompt covering key Taiwan EV insurance fields', () => {
    expect(INSURANCE_AI_PROMPT).toContain('YYYY-MM-DD');
    expect(INSURANCE_AI_PROMPT).toContain('compulsoryPolicyNumber');
    expect(INSURANCE_AI_PROMPT).toContain('roadsidePhone');
    expect(INSURANCE_AI_PROMPT).toContain('specialClauses');
  });

  it('parses fenced markdown JSON with surrounding commentary, ROC dates, full insurer name, and formatted premiums', () => {
    const raw = `好的，以下是我整理的保單資料：
\`\`\`json
{
  "policyType": "combined",
  "insurer": "國泰世紀產物保險股份有限公司",
  "policyNumber": "DEMO-M001",
  "compulsoryPolicyNumber": "DEMO-B001",
  "driverInjuryPolicyNumber": "DEMO-E001",
  "insuredName": "林示範",
  "proposerName": "王範例",
  "namedDrivers": "林示範、王範例",
  "claimCoefficient": "責任 -0.3 · 車體 -0.6",
  "replacementValue": "124.9 萬元",
  "startDate": "民國115年02月17日",
  "endDate": "116/02/17",
  "totalPremium": "NT$ 17,833",
  "coverages": [
    { "code": "21", "name": "強制責任險", "amount": "20萬 / 200萬", "deductible": "無", "premium": "689" },
    { "code": "6U", "name": "電池自燃附加條款（純電）", "amount": "74.4 萬", "deductible": "無", "premium": "555" }
  ],
  "specialClauses": ["CB06 新約定駕駛人條款", "CC03 約定月折舊附加條款"],
  "claimsPhone": "0800-212-880",
  "roadsidePhone": "0800-020-345",
  "roadsideInfo": "贈送 100 公里 / 加購 2 萬 × 3 次",
  "roadsideQuotas": [
    { "label": "贈送道路救援", "cardNumber": "FREE-1", "maxCount": 365, "freeDistanceKm": 100, "limitPerUseAmount": null, "cooldownHours": 24 },
    { "label": "0W 加購救援", "cardNumber": "ADDON-1", "maxCount": "3", "freeDistanceKm": null, "limitPerUseAmount": "20,000", "cooldownHours": 24 }
  ],
  "agentName": "",
  "agentPhone": "",
  "notes": "需透過 0800 專線申報"
}
\`\`\`
請確認內容是否正確。`;

    const result = parseInsuranceAiJson(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.warnings).toEqual([]);
    expect(result.data.insurer).toBe('國泰產險');
    expect(result.data.policyType).toBe('combined');
    expect(result.data.startDate).toBe('2026-02-17');
    expect(result.data.endDate).toBe('2027-02-17');
    expect(result.data.totalPremium).toBe(17833);
    expect(result.data.coverages).toHaveLength(2);
    expect(result.data.coverages[0].code).toBe('21');
    expect(result.data.coverages[0].premium).toBe(689);
    expect(result.data.specialClauses).toEqual([
      'CB06 新約定駕駛人條款',
      'CC03 約定月折舊附加條款',
    ]);
    expect(result.data.roadsidePhone).toBe('0800-020-345');
    expect(result.data.roadsideQuotas).toHaveLength(2);
    expect(result.data.roadsideQuotas[0].freeDistanceKm).toBe(100);
    expect(result.data.roadsideQuotas[1].maxCount).toBe(3);
    expect(result.data.roadsideQuotas[1].limitPerUseAmount).toBe(20000);
    expect(result.data.roadsideQuotas[1].usages).toEqual([]);
  });

  it('auto-computes missing endDate and totalPremium with warnings', () => {
    const raw = JSON.stringify({
      insurer: '富邦產物保險股份有限公司',
      startDate: '2026-05-01',
      coverages: [
        { code: '21', name: '強制責任險', amount: '20萬/200萬', deductible: '無', premium: 1200 },
        { code: '66', name: '丙式車體損失險（純電）', amount: '100萬', deductible: '無', premium: 14000 },
      ],
    });

    const result = parseInsuranceAiJson(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.insurer).toBe('富邦產險');
    expect(result.data.endDate).toBe('2027-05-01');
    expect(result.data.totalPremium).toBe(15200);
    expect(result.data.policyType).toBe('combined');
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('returns an error for invalid or non-JSON input', () => {
    const empty = parseInsuranceAiJson('');
    expect(empty.ok).toBe(false);

    const broken = parseInsuranceAiJson('{ insurer: "broken" }');
    expect(broken.ok).toBe(false);
    if (!broken.ok) {
      expect(broken.error).toContain('JSON 格式解析失敗');
    }
  });
});
