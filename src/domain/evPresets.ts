import type {
  ChargerType,
  CleaningCombo,
  EvPreset,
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
