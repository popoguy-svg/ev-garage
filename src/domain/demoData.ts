import type {
  ChargingLog,
  CleaningLog,
  Consumable,
  InsurancePolicy,
  MaintenanceLog,
  TireRecord,
  Vehicle,
} from './types';
import {
  DEFAULT_CLEANING_COMBOS,
  DEFAULT_CLEANING_TRACKERS,
  DEFAULT_CONSUMABLES_TEMPLATE,
} from './evPresets';
import { makeId } from './dateUtils';

export interface DemoBundle {
  vehicle: Vehicle;
  consumables: Consumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
  insurancePolicies: InsurancePolicy[];
}

export function createLuxgenN7LrDemoBundle(): DemoBundle {
  const nowIso = new Date().toISOString();
  const vehicleId = makeId('veh');

  const vehicle: Vehicle = {
    id: vehicleId,
    name: 'LUXGEN n⁷ LR 5人亮點版',
    nickname: '星曜灰長程',
    plateNumber: 'EAB-7788',
    batteryCapacity: 82.7,
    chargePort: 'CCS2',
    tireSpec: '225/55 R18',
    odometer: 18450,
    lastOdometerUpdate: '2026-12-28',
    purchaseDate: '2024-12-15',
    homeTariff: 2.18,
    cleaningTrackerItems: [...DEFAULT_CLEANING_TRACKERS] as [string, string, string],
    cleaningCombos: DEFAULT_CLEANING_COMBOS.map((c) => ({ ...c, items: [...c.items] })),
    customCleaningTags: ['皮革保養', '除鐵粉'],
    createdAt: nowIso,
  };

  const consumableIdMap = new Map<string, string>();
  const consumables: Consumable[] = DEFAULT_CONSUMABLES_TEMPLATE.map((tpl, idx) => {
    const id = `${vehicleId}_${tpl.key}`;
    consumableIdMap.set(tpl.key, id);

    // Match realistic past maintenance states
    let lastKm = 0;
    let lastDate = '2024-12-15';
    let baselineKm = 0;
    let baselineDate = '2024-12-15';

    if (tpl.key === 'tire_rotation') {
      lastKm = 9200;
      lastDate = '2025-11-18';
      baselineKm = 0;
      baselineDate = '2024-12-15';
    } else if (tpl.key === 'battery_12v') {
      lastKm = 0;
      lastDate = '2024-12-15';
    } else if (tpl.key === 'cabin_filter') {
      lastKm = 9200;
      lastDate = '2026-01-25';
    } else if (tpl.key === 'brake_fluid') {
      lastKm = 5100;
      lastDate = '2025-06-20';
    } else if (tpl.key === 'wipers') {
      lastKm = 12500;
      lastDate = '2026-05-10';
    } else if (tpl.key === 'gear_oil') {
      lastKm = 0;
      lastDate = '2024-12-15';
    }

    return {
      id,
      vehicleId,
      name: tpl.name,
      intervalKm: tpl.intervalKm,
      intervalMonths: tpl.intervalMonths,
      warningThresholdPct: tpl.warningThresholdPct,
      lastKm,
      lastDate,
      baselineKm,
      baselineDate,
      notes: tpl.notes,
      enabled: true,
      sortOrder: idx,
    };
  });

  const cId = (key: string) => consumableIdMap.get(key) ?? key;

  const tireHistory: TireRecord[] = [
    {
      id: makeId('tire'),
      vehicleId,
      date: '2025-05-15',
      odometer: 4800,
      fl: 6.4,
      fr: 6.4,
      rl: 6.1,
      rr: 6.0,
      eventType: 'measure',
      notes: '原廠健檢量測，四輪磨耗均勻',
      createdAt: nowIso,
    },
    {
      id: makeId('tire'),
      vehicleId,
      date: '2025-11-18',
      odometer: 9200,
      fl: 5.5,
      fr: 5.4,
      rl: 5.9,
      rr: 5.8,
      eventType: 'rotate_front_rear',
      notes: '1 萬公里前執行前後直調（對調後數值）',
      createdAt: nowIso,
    },
    {
      id: makeId('tire'),
      vehicleId,
      date: '2026-10-20',
      odometer: 16900,
      fl: 4.9,
      fr: 4.8,
      rl: 4.1,
      rr: 4.0,
      eventType: 'measure',
      notes: '後驅扭力明顯，後輪磨耗略快，預計 19,000 km 再次對調',
      createdAt: nowIso,
    },
  ];

  // Realistic LUXGEN n7 LR (82.7 kWh) charging logs (~5.6 - 6.6 km/kWh)
  // prev.endSoc - curr.startSoc determines actual segment consumption!
  const chargingLogs: ChargingLog[] = [
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-08-18T22:45',
      endTime: '2026-08-19T05:10',
      startSoc: 32,
      endSoc: 82,
      odometer: 16210,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 45.2,
      cost: 99,
      isSegmentReset: false,
      notes: '建立電耗基準（離峰電價 NT$2.18/kWh）',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-09-12T13:20',
      endTime: '2026-09-12T13:49',
      startSoc: 24,
      endSoc: 80,
      odometer: 16495,
      chargerType: '外出快充',
      stationName: 'U-POWER 桃園經國站',
      billedKwh: 48.1,
      cost: 409,
      isSegmentReset: false,
      notes: 'CCS2 峰值約 142 kW，冷氣全開高速為主',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-10-08T23:00',
      endTime: '2026-10-09T06:00',
      startSoc: 25,
      endSoc: 80,
      odometer: 16790,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 49.4,
      cost: 108,
      isSegmentReset: false,
      notes: '日常通勤慢充補電',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-11-05T15:10',
      endTime: '2026-11-05T15:39',
      startSoc: 20,
      endSoc: 85,
      odometer: 17115,
      chargerType: '外出快充',
      stationName: 'EVOASIS 新竹竹北站',
      billedKwh: 55.6,
      cost: 473,
      isSegmentReset: false,
      notes: '週末南下前補滿 85%',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-11-28T22:30',
      endTime: '2026-11-29T05:15',
      startSoc: 29,
      endSoc: 80,
      odometer: 17435,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 46.1,
      cost: 101,
      isSegmentReset: false,
      notes: '秋冬季電耗表現佳',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-12-22T22:30',
      endTime: '2026-12-23T05:25',
      startSoc: 26,
      endSoc: 80,
      odometer: 17760,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 48.6,
      cost: 106,
      isSegmentReset: false,
      notes: '離峰電價慢充補至 80%',
      createdAt: nowIso,
    },
  ];

  const cleaningLogs: CleaningLog[] = [
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-12-19',
      odometer: 18350,
      items: ['一般洗車', '泡沫預洗', '內裝吸塵'],
      cost: 220,
      location: '自助洗車場',
      notes: '高壓沖洗＋兩桶水洗車＋內裝吸塵',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-11-28',
      odometer: 17800,
      items: ['一般洗車', '跑磁土', '清潔蠟', '擋風玻璃撥水劑', '皮革保養'],
      cost: 650,
      location: '自宅車庫 DIY',
      notes: '入冬前大整理，前擋重新上 Soft99 撥水劑，星曜灰漆面滑順',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-10-18',
      odometer: 16880,
      items: ['一般洗車', '除鐵粉', '鋁圈清潔', '輪胎油'],
      cost: 300,
      location: '自助洗車場',
      notes: '鋁圈鐵粉清潔後噴上霧面輪胎保護劑',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-09-05',
      odometer: 16320,
      items: ['一般洗車', '內裝吸塵'],
      cost: 180,
      location: '自助洗車場',
      notes: '連假前快速沖洗',
      photoIds: [],
      createdAt: nowIso,
    },
  ];

  const maintenanceLogs: MaintenanceLog[] = [
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-09-20',
      odometer: 16580,
      category: '耗材',
      title: '補充雨刷精與底盤檢視',
      cost: 350,
      shop: 'DIY 自理',
      resetConsumables: [],
      notes: '補充濃縮撥水雨刷精，順便確認底盤護板無擦傷',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-05-10',
      odometer: 12500,
      category: '耗材',
      title: '更換前後軟骨雨刷膠條',
      cost: 1280,
      shop: 'DIY 自理',
      resetConsumables: [cId('wipers')],
      notes: '梅雨季前更換靜音矽膠雨刷膠條',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-01-25',
      odometer: 9200,
      category: '定期保養',
      title: '10,000 公里定期保養＋冷氣濾網',
      cost: 2150,
      shop: 'LUXGEN 原廠服務廠',
      resetConsumables: [cId('cabin_filter')],
      notes: '高壓電池系統健檢正常（SoH 99.1%），更換活性碳冷氣濾網。',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2025-11-18',
      odometer: 9200,
      category: '輪胎',
      title: '四輪前後直調與動平衡',
      cost: 800,
      shop: '專業輪胎定位行',
      resetConsumables: [cId('tire_rotation')],
      notes: '前後直調平衡磨耗，四輪胎壓設定 40 psi。',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2025-06-20',
      odometer: 5100,
      category: '定期保養',
      title: '半年健檢與煞車油預防性更換',
      cost: 1650,
      shop: 'LUXGEN 原廠服務廠',
      resetConsumables: [cId('brake_fluid')],
      notes: '更換 DOT4 LV 電動車專用煞車油並檢查底盤螺絲扭力。',
      photoIds: [],
      createdAt: nowIso,
    },
  ];

  const insurancePolicies: InsurancePolicy[] = [
    {
      id: makeId('ins'),
      vehicleId,
      policyType: 'combined',
      insurer: '富邦產險',
      policyNumber: 'DEMO-24-M001234',
      compulsoryPolicyNumber: 'DEMO-24-B001234',
      driverInjuryPolicyNumber: 'DEMO-24-E001234',
      insuredName: '林示範',
      proposerName: '林示範',
      namedDrivers: '林示範、王範例',
      claimCoefficient: '責任 0 · 車體 0 · 強制等級 4',
      replacementValue: '124.9 萬元',
      startDate: '2024-12-15',
      endDate: '2025-12-15',
      totalPremium: 34800,
      coverages: [
        {
          id: makeId('cov'),
          code: '21',
          name: '強制責任險',
          amount: '體傷 20萬 / 死殘 200萬',
          deductible: '無',
          premium: 1318,
        },
        {
          id: makeId('cov'),
          code: '65',
          name: '乙式車體損失險（純電）',
          amount: '124.9 萬',
          deductible: '無自負額',
          premium: 24800,
        },
        {
          id: makeId('cov'),
          code: '6A',
          name: '第三人責任險－傷害（純電）',
          amount: '300萬 / 600萬',
          deductible: '無',
          premium: 3400,
        },
        {
          id: makeId('cov'),
          code: '6B',
          name: '第三人責任險－財損（純電）',
          amount: '50萬',
          deductible: '無',
          premium: 2000,
        },
        {
          id: makeId('cov'),
          code: 'G0',
          name: '第三人超額附加條款（純電）',
          amount: '1,000 萬',
          deductible: '無',
          premium: 3282,
        },
      ],
      specialClauses: ['CB06 新約定駕駛人條款'],
      agentName: '林專員',
      agentPhone: '0900-000-111',
      claimsPhone: '0800-009-888',
      roadsidePhone: '0800-009-888',
      roadsideInfo: '範例卡號 DEMO-RS-01｜免費拖吊 50 公里',
      claims: [],
      notes: '交車首年投保乙式車體險，年度無出險（範例資料）。',
      photoIds: [],
      pdfIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('ins'),
      vehicleId,
      policyType: 'combined',
      insurer: '國泰產險',
      policyNumber: 'DEMO-26-M005678',
      compulsoryPolicyNumber: 'DEMO-26-B005678',
      driverInjuryPolicyNumber: 'DEMO-26-E005678',
      insuredName: '林示範',
      proposerName: '王範例',
      namedDrivers: '林示範、王範例',
      claimCoefficient: '責任 -0.3 · 車體 -0.6 · 強制等級 1',
      replacementValue: '124.9 萬元',
      startDate: '2026-01-20',
      endDate: '2027-01-20',
      totalPremium: 17833,
      coverages: [
        {
          id: makeId('cov'),
          code: '21',
          name: '強制責任險',
          amount: '體傷 20萬 / 死殘 200萬',
          deductible: '無',
          premium: 689,
        },
        {
          id: makeId('cov'),
          code: '48',
          name: '強制駕駛人傷害（單一事故）',
          amount: '20萬 / 300萬',
          deductible: '無',
          premium: 519,
        },
        {
          id: makeId('cov'),
          code: '65',
          name: '乙式車體損失險（純電）',
          amount: '106.2 萬',
          deductible: '無自負額',
          premium: 7371,
        },
        {
          id: makeId('cov'),
          code: '09',
          name: '車體險全損理賠無折舊',
          amount: '同車體損失險',
          deductible: '無',
          premium: 117,
        },
        {
          id: makeId('cov'),
          code: '6U',
          name: '電池自燃附加條款（純電）',
          amount: '74.4 萬',
          deductible: '無',
          premium: 555,
        },
        {
          id: makeId('cov'),
          code: '6A',
          name: '第三人責任險－傷害（純電）',
          amount: '300萬 / 3000萬',
          deductible: '無',
          premium: 1427,
        },
        {
          id: makeId('cov'),
          code: '6B',
          name: '第三人責任險－財損（純電）',
          amount: '50萬',
          deductible: '無',
          premium: 2025,
        },
        {
          id: makeId('cov'),
          code: '3P',
          name: '第三人失能增額附加條款',
          amount: '600萬',
          deductible: '無',
          premium: 185,
        },
        {
          id: makeId('cov'),
          code: '2A',
          name: '第三人責任險慰問金費用',
          amount: '5萬 / 10萬 / 50萬',
          deductible: '無',
          premium: 215,
        },
        {
          id: makeId('cov'),
          code: '49',
          name: '第三人附加駕駛人傷害險',
          amount: '日額 2000 / 死殘 300萬',
          deductible: '無',
          premium: 795,
        },
        {
          id: makeId('cov'),
          code: '5B',
          name: '第三人附加乘客傷害責任險',
          amount: '300萬 / 1200萬',
          deductible: '無',
          premium: 1221,
        },
        {
          id: makeId('cov'),
          code: 'G0',
          name: '第三人超額附加條款（純電）',
          amount: '1000萬',
          deductible: '無',
          premium: 1095,
        },
        {
          id: makeId('cov'),
          code: '3Q',
          name: '律師費用補償附加條款',
          amount: '20萬',
          deductible: '無',
          premium: 1372,
        },
        {
          id: makeId('cov'),
          code: '0W',
          name: '道路救援險附加條款',
          amount: '限 3 次 / 每次 2 萬元',
          deductible: '無',
          premium: 247,
        },
      ],
      specialClauses: ['CB06 新約定駕駛人條款', 'CC03 約定月折舊附加條款'],
      agentName: '陳業務',
      agentPhone: '0900-000-222',
      claimsPhone: '0800-212-880',
      roadsidePhone: '0800-020-345',
      roadsideInfo: '贈送 100 公里／加購限額 2 萬 × 3 次（24 小時內限一次）',
      roadsideQuotas: [
        {
          id: makeId('rsq'),
          label: '贈送道路救援（100km）',
          cardNumber: 'DEMO-FREE-100',
          maxCount: 365,
          freeDistanceKm: 100,
          limitPerUseAmount: null,
          cooldownHours: 24,
          usages: [],
        },
        {
          id: makeId('rsq'),
          label: '0W 加購道路救援',
          cardNumber: 'DEMO-ADDON-0W',
          maxCount: 3,
          freeDistanceKm: null,
          limitPerUseAmount: 20000,
          cooldownHours: 24,
          usages: [
            {
              id: makeId('rsu'),
              date: '2026-08-10T14:20',
              reason: '輪胎破胎救援',
              distanceKm: 18,
              cost: 2400,
              location: '國道一號範例路段',
              notes: '透過 0800 專線報修，拖吊回原廠更換輪胎（匿名範例）',
            },
          ],
        },
      ],
      claims: [
        {
          id: makeId('clm'),
          date: '2026-12-12',
          reason: '右側葉子板倒車擦撞（匿名範例案件）',
          claimAmount: 18500,
          affectsNextYearCoeff: true,
          notes: '等待原廠烤漆完工取車。',
          caseNumber: 'DEMO-CLM-202612',
          status: 'repairing',
          adjusterName: '張理賠',
          adjusterPhone: '0900-000-333',
          ourLiabilityPct: 100,
          repairShop: 'LUXGEN 原廠服務廠',
          selfPaidAmount: 0,
          linkedMaintenanceId: null,
          timeline: [
            {
              id: makeId('tl'),
              date: '2026-12-12',
              status: 'reported',
              note: '事故現場報案並聯繫 24H 理賠專線立案',
            },
            {
              id: makeId('tl'),
              date: '2026-12-16',
              status: 'repairing',
              note: '進原廠勘估，核准右側葉子板板金烤漆，預計 7 個工作天',
            },
          ],
          photoIds: [],
        },
      ],
      notes: '第二年續保純電乙式＋電池自燃＋雙專線道路救援（匿名範例資料）。',
      photoIds: [],
      pdfIds: [],
      createdAt: nowIso,
    },
  ];

  return {
    vehicle,
    consumables,
    tireHistory,
    chargingLogs,
    cleaningLogs,
    maintenanceLogs,
    insurancePolicies,
  };
}
