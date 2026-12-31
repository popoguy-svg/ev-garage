import Dexie, { type Table } from 'dexie';
import type {
  AppMetaRecord,
  ChargingLog,
  CleaningLog,
  Consumable,
  InsurancePolicy,
  MaintenanceLog,
  PhotoRecord,
  TireRecord,
  Vehicle,
} from '../domain/types';

export class EvGarageDB extends Dexie {
  vehicles!: Table<Vehicle, string>;
  consumables!: Table<Consumable, string>;
  tireHistory!: Table<TireRecord, string>;
  chargingLogs!: Table<ChargingLog, string>;
  cleaningLogs!: Table<CleaningLog, string>;
  maintenanceLogs!: Table<MaintenanceLog, string>;
  insurancePolicies!: Table<InsurancePolicy, string>;
  photos!: Table<PhotoRecord, string>;
  appMeta!: Table<AppMetaRecord, string>;

  constructor(name = 'ev_garage_db') {
    super(name);
    this.version(1).stores({
      vehicles: '&id, createdAt',
      consumables: '&id, vehicleId, sortOrder',
      tireHistory: '&id, vehicleId, [vehicleId+date]',
      chargingLogs: '&id, vehicleId, [vehicleId+startTime], status',
      cleaningLogs: '&id, vehicleId, [vehicleId+date]',
      maintenanceLogs: '&id, vehicleId, [vehicleId+date], category',
      photos: '&id, vehicleId, parentId, createdAt',
      appMeta: '&key',
    });
    this.version(2).stores({
      vehicles: '&id, createdAt',
      consumables: '&id, vehicleId, sortOrder',
      tireHistory: '&id, vehicleId, [vehicleId+date]',
      chargingLogs: '&id, vehicleId, [vehicleId+startTime], status',
      cleaningLogs: '&id, vehicleId, [vehicleId+date]',
      maintenanceLogs: '&id, vehicleId, [vehicleId+date], category',
      insurancePolicies: '&id, vehicleId, [vehicleId+endDate], policyType',
      photos: '&id, vehicleId, parentId, createdAt',
      appMeta: '&key',
    });
  }
}

export const db = new EvGarageDB();
