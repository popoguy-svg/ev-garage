export type ThemeMode = 'dark' | 'light' | 'system';

export type ChargePortType = 'CCS2' | 'CCS1' | 'TPC' | 'NACS';

export type ChargerType = '家充慢充' | '外出快充' | '目的地慢充';

export type MaintenanceCategory = '定期保養' | '輪胎' | '電瓶' | '耗材' | '維修';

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

export interface PhotoRecord {
  id: string;
  vehicleId: string;
  parentType: 'maintenance' | 'cleaning';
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
  parentType: 'maintenance' | 'cleaning';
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
