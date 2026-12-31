export type ThemeMode = 'dark' | 'light' | 'system';

export type ChargePortType = 'CCS2' | 'CCS1' | 'TPC' | 'NACS';

export type ChargerType = '家充慢充' | '外出快充' | '目的地慢充';

export type MaintenanceCategory = '定期保養' | '輪胎' | '電瓶' | '耗材' | '維修';

export type InsurancePolicyType = 'compulsory' | 'voluntary' | 'combined';

export type TireEventType =
  | 'measure'
  | 'rotate_front_rear'
  | 'rotate_rwd_cross'
  | 'rotate_x_cross'
  | 'replace';

export type TabId = 'dashboard' | 'charging' | 'cleaning' | 'maintenance' | 'settings';

export interface CleaningCombo {
  id: string;
  name: string;
  items: string[];
}

export interface Vehicle {
  id: string;
  name: string;
  nickname: string;
  plateNumber: string;
  batteryCapacity: number; // kWh
  chargePort: ChargePortType;
  tireSpec: string;
  odometer: number; // km
  lastOdometerUpdate: string; // YYYY-MM-DD
  purchaseDate: string; // YYYY-MM-DD
  homeTariff: number; // NT$/kWh
  cleaningTrackerItems: [string, string, string];
  cleaningCombos: CleaningCombo[];
  customCleaningTags: string[];
  createdAt: string; // ISO
}

export interface Consumable {
  id: string;
  vehicleId: string;
  name: string;
  intervalKm: number; // 0 = no mileage limit
  intervalMonths: number; // 0 = no time limit
  warningThresholdPct: number; // default 85
  lastKm: number;
  lastDate: string; // YYYY-MM-DD
  baselineKm: number;
  baselineDate: string; // YYYY-MM-DD
  notes: string;
  enabled: boolean;
  sortOrder: number;
}

export interface TireDepths {
  fl: number;
  fr: number;
  rl: number;
  rr: number;
}

export interface TireRecord extends TireDepths {
  id: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  odometer: number;
  eventType: TireEventType;
  notes: string;
  createdAt: string;
}

export interface ChargingLog {
  id: string;
  vehicleId: string;
  status: 'active' | 'completed';
  startTime: string; // YYYY-MM-DDTHH:mm
  endTime: string | null;
  startSoc: number; // 0-100
  endSoc: number | null; // 0-100
  odometer: number;
  chargerType: ChargerType;
  stationName: string;
  billedKwh: number | null;
  cost: number | null;
  isSegmentReset: boolean;
  notes: string;
  createdAt: string;
}

export interface CleaningLog {
  id: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  odometer: number | null;
  items: string[];
  cost: number | null;
  location: string;
  notes: string;
  photoIds: string[];
  createdAt: string;
}

export interface MaintenanceLog {
  id: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  odometer: number;
  category: MaintenanceCategory;
  title: string;
  cost: number;
  shop: string;
  resetConsumables: string[];
  notes: string;
  photoIds: string[];
  createdAt: string;
}

export interface InsuranceCoverageItem {
  id: string;
  code?: string; // 險種代碼，例：21、65、6U、G0、0W
  name: string;
  amount: string; // e.g. '300萬 / 600萬 / 50萬'
  deductible: string; // e.g. '無自負額'
  premium: number | null;
}

export type ClaimCaseStatus =
  | 'reported'     // 報案立案
  | 'preliminary'  // 初判／鑑定
  | 'repairing'    // 估價維修
  | 'approved'     // 理賠核定
  | 'closed';      // 已結案

export interface ClaimTimelineEntry {
  id: string;
  date: string; // YYYY-MM-DD
  status?: ClaimCaseStatus;
  note: string;
}

export interface RoadsideUsageRecord {
  id: string;
  date: string; // YYYY-MM-DDTHH:mm
  reason: string;
  distanceKm: number | null;
  cost: number | null;
  location: string;
  notes: string;
}

export interface RoadsideQuotaCard {
  id: string;
  label: string;
  cardNumber: string;
  maxCount: number;
  freeDistanceKm: number | null;
  limitPerUseAmount: number | null;
  cooldownHours: number; // default 24
  usages: RoadsideUsageRecord[];
}

export interface InsuranceClaimRecord {
  id: string;
  date: string; // YYYY-MM-DD
  reason: string;
  claimAmount: number | null;
  affectsNextYearCoeff: boolean;
  notes: string;
  // Extended case tracking fields (optional for backward compatibility)
  caseNumber?: string;
  status?: ClaimCaseStatus;
  adjusterName?: string;
  adjusterPhone?: string;
  ourLiabilityPct?: number | null;
  repairShop?: string;
  selfPaidAmount?: number | null;
  linkedMaintenanceId?: string | null;
  timeline?: ClaimTimelineEntry[];
  photoIds?: string[]; // max 5 photos stored in photos table (parentType='insurance')
}

export interface InsurancePolicy {
  id: string;
  vehicleId: string;
  policyType: InsurancePolicyType;
  insurer: string;
  policyNumber: string; // 主保單／任意險證號
  compulsoryPolicyNumber?: string; // 強制險證號
  driverInjuryPolicyNumber?: string; // 駕傷險證號
  insuredName?: string; // 被保險人
  proposerName?: string; // 要保人
  namedDrivers?: string; // 約定駕駛人（如 CB06）
  claimCoefficient?: string; // 賠款紀錄係數，例：責任 -0.3 · 車體 -0.6 · 強制等級 1
  replacementValue?: string; // 重置價值，例：124.9 萬元
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalPremium: number;
  coverages: InsuranceCoverageItem[];
  specialClauses?: string[]; // 適用附加條款
  agentName: string;
  agentPhone: string;
  claimsPhone: string; // 24H 理賠／客服電話
  roadsidePhone?: string; // 24H 道路救援專線
  roadsideInfo?: string; // 道路救援卡號與條件說明
  roadsideQuotas?: RoadsideQuotaCard[]; // 多張道路救援額度卡
  claims: InsuranceClaimRecord[];
  notes: string;
  photoIds: string[]; // 最多 5 張保單照片（存於 photos 表，parentType='insurance'）
  pdfIds: string[]; // 最多 3 份保單 PDF（存於 photos 表，parentType='insurance'）
  createdAt: string;
}

export interface PhotoRecord {
  id: string;
  vehicleId: string;
  parentType: 'maintenance' | 'cleaning' | 'insurance';
  parentId: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export interface PhotoMetaBackup {
  id: string;
  vehicleId: string;
  parentType: 'maintenance' | 'cleaning' | 'insurance';
  parentId: string;
  zipPath: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export interface AppMetaRecord {
  key: string;
  value: string;
}

export interface BackupEnvelopeV3 {
  format: 'ev-garage-backup';
  schemaVersion: 3;
  exportedAt: string;
  activeVehicleId: string | null;
  vehicles: Vehicle[];
  consumables: Consumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
  photos: PhotoMetaBackup[];
}

export interface BackupEnvelopeV4 {
  format: 'ev-garage-backup';
  schemaVersion: 4;
  exportedAt: string;
  activeVehicleId: string | null;
  vehicles: Vehicle[];
  consumables: Consumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
  insurancePolicies: InsurancePolicy[];
  photos: PhotoMetaBackup[];
}

/** Legacy single-vehicle backup format produced by ev_garage.html prototype */
export interface LegacyPrototypeBackupV2 {
  vehicle: {
    name: string;
    nickname?: string;
    batteryCapacity: number;
    odometer: number;
    lastOdometerUpdate?: string;
    purchaseDate?: string;
  };
  tires?: {
    fl: number;
    fr: number;
    rl: number;
    rr: number;
    lastChecked?: string;
  };
  consumables: Array<{
    id: string;
    name: string;
    intervalKm: number;
    intervalMonths: number;
    lastKm: number;
    lastDate: string;
  }>;
  chargingLogs?: Array<{
    id: string;
    status: 'active' | 'completed';
    startTime: string;
    endTime: string | null;
    startSoc: number;
    endSoc: number | null;
    odometer: number;
    chargerType: ChargerType | string;
    notes?: string;
  }>;
  customCleaningTags?: string[];
  cleaningLogs?: Array<{
    id: string;
    date: string;
    odometer?: number | null;
    items?: string[];
    notes?: string;
    photo?: string | null;
  }>;
  maintenanceLogs?: Array<{
    id: string;
    date: string;
    odometer: number;
    category: MaintenanceCategory | string;
    title: string;
    cost: number;
    notes?: string;
    resetConsumables?: string[];
    photo?: string | null;
  }>;
}

export interface EvPreset {
  id: string;
  brand: string;
  name: string;
  batteryCapacity: number;
  chargePort: ChargePortType;
  tireSpec: string;
  homeTariff: number;
  featured?: boolean;
}
