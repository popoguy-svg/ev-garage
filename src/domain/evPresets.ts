import type {
  ChargerType,
  ClaimCaseStatus,
  CleaningCombo,
  EvPreset,
  InsurancePolicyType,
  MaintenanceCategory,
  TireEventType,
} from './types';

export const TAIWAN_EV_PRESETS: EvPreset[] = [
  {
    id: 'luxgen-n7-lr',
    brand: 'LUXGEN',
    name: 'LUXGEN n⁷ LR 長程版',
    batteryCapacity: 82.7,
    chargePort: 'CCS2',
    tireSpec: '225/55 R18',
    homeTariff: 2.18,
    featured: true,
  },
  {
    id: 'luxgen-n7-std',
    brand: 'LUXGEN',
    name: 'LUXGEN n⁷ 標準版',
    batteryCapacity: 57.7,
    chargePort: 'CCS1',
    tireSpec: '225/55 R18',
    homeTariff: 2.18,
  },
  {
    id: 'tesla-model-y-rwd',
    brand: 'Tesla',
    name: 'Tesla Model Y RWD',
    batteryCapacity: 60.0,
    chargePort: 'CCS2',
    tireSpec: '255/45 R19',
    homeTariff: 2.18,
  },
  {
    id: 'tesla-model-y-lr',
    brand: 'Tesla',
    name: 'Tesla Model Y Long Range',
    batteryCapacity: 78.4,
    chargePort: 'CCS2',
    tireSpec: '255/45 R19',
    homeTariff: 2.18,
  },
  {
    id: 'tesla-model-3-rwd',
    brand: 'Tesla',
    name: 'Tesla Model 3 Highland RWD',
    batteryCapacity: 60.0,
    chargePort: 'CCS2',
    tireSpec: '235/45 R18',
    homeTariff: 2.18,
  },
  {
    id: 'tesla-model-3-lr',
    brand: 'Tesla',
    name: 'Tesla Model 3 Highland LR',
    batteryCapacity: 78.4,
    chargePort: 'CCS2',
    tireSpec: '235/45 R18',
    homeTariff: 2.18,
  },
  {
    id: 'hyundai-ioniq5-lr',
    brand: 'Hyundai',
    name: 'Hyundai IONIQ 5 / 6 長程版',
    batteryCapacity: 77.4,
    chargePort: 'CCS1',
    tireSpec: '235/55 R19',
    homeTariff: 2.18,
  },
  {
    id: 'kia-ev6-lr',
    brand: 'Kia',
    name: 'Kia EV6 Air / GT-Line',
    batteryCapacity: 77.4,
    chargePort: 'CCS1',
    tireSpec: '235/55 R19',
    homeTariff: 2.18,
  },
  {
    id: 'toyota-bz4x',
    brand: 'Toyota',
    name: 'Toyota bZ4X',
    batteryCapacity: 71.4,
    chargePort: 'CCS1',
    tireSpec: '235/60 R18',
    homeTariff: 2.18,
  },
  {
    id: 'volvo-ex30-er',
    brand: 'Volvo',
    name: 'Volvo EX30 Extended Range',
    batteryCapacity: 69.0,
    chargePort: 'CCS2',
    tireSpec: '245/45 R19',
    homeTariff: 2.18,
  },
  {
    id: 'bmw-ix1',
    brand: 'BMW',
    name: 'BMW iX1 eDrive20 / xDrive30',
    batteryCapacity: 66.5,
    chargePort: 'CCS1',
    tireSpec: '245/45 R19',
    homeTariff: 2.18,
  },
];

export interface ConsumableTemplate {
  key: string;
  name: string;
  intervalKm: number;
  intervalMonths: number;
  warningThresholdPct: number;
  notes: string;
}

export const DEFAULT_CONSUMABLES_TEMPLATE: ConsumableTemplate[] = [
  {
    key: 'tire_rotation',
    name: '輪胎對調',
    intervalKm: 10000,
    intervalMonths: 12,
    warningThresholdPct: 85,
    notes: '電動車扭力大且車重高，建議每 1 萬公里檢查並前後／交叉對調',
  },
  {
    key: 'battery_12v',
    name: '12V 電瓶',
    intervalKm: 0,
    intervalMonths: 24,
    warningThresholdPct: 85,
    notes: '建議兩年定期量測電壓與內阻，預防無預警顧路',
  },
  {
    key: 'cabin_filter',
    name: '冷氣濾網',
    intervalKm: 15000,
    intervalMonths: 12,
    warningThresholdPct: 85,
    notes: '可視台灣空氣品質提前更換活性碳／HEPA 濾網',
  },
  {
    key: 'brake_fluid',
    name: '煞車油',
    intervalKm: 40000,
    intervalMonths: 24,
    warningThresholdPct: 85,
    notes: '建議使用電動車低黏度 DOT4 LV 規範煞車油',
  },
  {
    key: 'wipers',
    name: '雨刷膠條',
    intervalKm: 0,
    intervalMonths: 12,
    warningThresholdPct: 85,
    notes: '跳動或刷不乾淨時可提前更換',
  },
  {
    key: 'gear_oil',
    name: '減速箱齒輪油',
    intervalKm: 60000,
    intervalMonths: 48,
    warningThresholdPct: 85,
    notes: '依原廠車主手冊里程或時間更換',
  },
];

export const DEFAULT_CLEANING_PRESETS: string[] = [
  '一般洗車',
  '泡沫預洗',
  '跑磁土',
  '清潔蠟',
  '擋風玻璃撥水劑',
  '鋁圈清潔',
  '內裝吸塵',
  '輪胎油',
];

export const DEFAULT_CLEANING_TRACKERS: [string, string, string] = [
  '一般洗車',
  '清潔蠟',
  '擋風玻璃撥水劑',
];

export const DEFAULT_CLEANING_COMBOS: CleaningCombo[] = [
  {
    id: 'combo_quick',
    name: '快速洗車',
    items: ['一般洗車', '泡沫預洗', '鋁圈清潔'],
  },
  {
    id: 'combo_full',
    name: '全套大美容',
    items: ['一般洗車', '跑磁土', '清潔蠟', '擋風玻璃撥水劑', '鋁圈清潔', '內裝吸塵', '輪胎油'],
  },
];

export const MAINTENANCE_CATEGORIES: MaintenanceCategory[] = [
  '定期保養',
  '輪胎',
  '電瓶',
  '耗材',
  '維修',
];

export const CHARGER_TYPES: ChargerType[] = ['家充慢充', '外出快充', '目的地慢充'];

export const TIRE_EVENT_LABELS: Record<TireEventType, string> = {
  measure: '胎紋量測',
  rotate_front_rear: '前後直調',
  rotate_rwd_cross: '後驅交叉對調',
  rotate_x_cross: 'X 型全交叉',
  replace: '更換新胎',
};

export const CHARGE_PORTS = ['CCS2', 'CCS1', 'TPC', 'NACS'] as const;

export const TAIWAN_INSURERS: string[] = [
  '富邦產險',
  '國泰產險',
  '新安東京海上',
  '明台產險',
  '華南產險',
  '新光產險',
  '旺旺友聯',
  '泰安產險',
  '兆豐產險',
  '和泰產險',
  '南山產物',
  '第一產險',
];

export const INSURANCE_POLICY_TYPE_LABELS: Record<InsurancePolicyType, string> = {
  compulsory: '強制險',
  voluntary: '任意險',
  combined: '強制＋任意合併',
};

export interface CoveragePreset {
  code: string;
  name: string;
  defaultAmount?: string;
}

export const DEFAULT_COVERAGE_PRESETS: CoveragePreset[] = [
  { code: '21', name: '強制責任險', defaultAmount: '體傷 20萬 / 死殘 200萬' },
  { code: '48', name: '強制駕駛人傷害（單一事故）', defaultAmount: '20萬 / 300萬' },
  { code: '65', name: '乙式車體損失險（純電）' },
  { code: '66', name: '丙式車體損失險（純電）' },
  { code: '64', name: '甲式車體損失險（純電）' },
  { code: '09', name: '車體險全損理賠無折舊' },
  { code: '6U', name: '電池自燃附加條款（純電）' },
  { code: '6A', name: '第三人責任險－傷害（純電）', defaultAmount: '300萬 / 3000萬' },
  { code: '6B', name: '第三人責任險－財損（純電）', defaultAmount: '50萬' },
  { code: '3P', name: '第三人失能增額附加條款', defaultAmount: '600萬' },
  { code: '2A', name: '第三人責任險慰問金費用', defaultAmount: '5萬 / 10萬 / 50萬' },
  { code: '49', name: '第三人附加駕駛人傷害險', defaultAmount: '日額 2000 / 死殘 300萬' },
  { code: '5B', name: '第三人附加乘客傷害責任險', defaultAmount: '300萬 / 1200萬' },
  { code: 'G0', name: '第三人超額附加條款（純電）', defaultAmount: '1000萬' },
  { code: '3Q', name: '律師費用補償附加條款', defaultAmount: '20萬' },
  { code: '0W', name: '道路救援險附加條款', defaultAmount: '限 3 次 / 每次 2 萬元' },
  { code: '11', name: '竊盜損失險' },
  { code: 'EV', name: '充電期間附加條款（純電）' },
];

export const DEFAULT_SPECIAL_CLAUSE_PRESETS: string[] = [
  'CB06 新約定駕駛人條款',
  'CC03 約定月折舊附加條款',
  '車體許可使用免追償',
  '指定原廠維修',
];

export const CLAIM_STATUS_ORDER: ClaimCaseStatus[] = [
  'reported',
  'preliminary',
  'repairing',
  'approved',
  'closed',
];

export const CLAIM_STATUS_LABELS: Record<ClaimCaseStatus, string> = {
  reported: '報案立案',
  preliminary: '初判／鑑定',
  repairing: '估價維修',
  approved: '理賠核定',
  closed: '已結案',
};

export const ROADSIDE_REASON_PRESETS: string[] = [
  '故障拖吊',
  '事故拖吊',
  '12V 接電啟動',
  '輪胎破胎救援',
  '急修服務',
];
