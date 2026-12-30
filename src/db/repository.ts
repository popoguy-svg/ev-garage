import { db as defaultDb, type EvGarageDB } from './database';
import { computeConsumableLastState } from '../domain/consumables';
import { createLuxgenN7LrDemoBundle } from '../domain/demoData';
import {
  DEFAULT_CLEANING_COMBOS,
  DEFAULT_CLEANING_TRACKERS,
  DEFAULT_CONSUMABLES_TEMPLATE,
  TIRE_EVENT_LABELS,
} from '../domain/evPresets';
import { rotateTires, type TireRotationMode } from '../domain/tires';
import { getTodayStr, makeId } from '../domain/dateUtils';
import type {
  ChargePortType,
  ChargingLog,
  CleaningCombo,
  CleaningLog,
  Consumable,
  MaintenanceLog,
  PhotoRecord,
  ThemeMode,
  TireDepths,
  TireEventType,
  TireRecord,
  Vehicle,
} from '../domain/types';

export interface NewPhotoInput {
  blob: Blob;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export async function getMeta(key: string, targetDb: EvGarageDB = defaultDb): Promise<string | null> {
  const row = await targetDb.appMeta.get(key);
  return row ? row.value : null;
}

export async function setMeta(key: string, value: string, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await targetDb.appMeta.put({ key, value });
}

export async function setThemeMeta(mode: ThemeMode, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await setMeta('theme', mode, targetDb);
}

export async function setActiveVehicleId(vehicleId: string, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await setMeta('activeVehicleId', vehicleId, targetDb);
}

export async function seedDemoVehicle(targetDb: EvGarageDB = defaultDb): Promise<Vehicle> {
  const bundle = createLuxgenN7LrDemoBundle();
  await targetDb.transaction(
    'rw',
    [
      targetDb.vehicles,
      targetDb.consumables,
      targetDb.tireHistory,
      targetDb.chargingLogs,
      targetDb.cleaningLogs,
      targetDb.maintenanceLogs,
      targetDb.appMeta,
    ],
    async () => {
      await targetDb.vehicles.put(bundle.vehicle);
      await targetDb.consumables.bulkPut(bundle.consumables);
      await targetDb.tireHistory.bulkPut(bundle.tireHistory);
      await targetDb.chargingLogs.bulkPut(bundle.chargingLogs);
      await targetDb.cleaningLogs.bulkPut(bundle.cleaningLogs);
      await targetDb.maintenanceLogs.bulkPut(bundle.maintenanceLogs);
      await targetDb.appMeta.put({ key: 'activeVehicleId', value: bundle.vehicle.id });
      await targetDb.appMeta.put({ key: 'onboardingCompleted', value: 'true' });
      await targetDb.appMeta.put({ key: 'schemaVersion', value: '3' });
    },
  );
  return bundle.vehicle;
}

export interface CreateVehicleInput {
  name: string;
  nickname: string;
  plateNumber: string;
  batteryCapacity: number;
  chargePort: ChargePortType;
  tireSpec: string;
  odometer: number;
  purchaseDate: string;
  homeTariff: number;
}

export async function createVehicle(
  input: CreateVehicleInput,
  targetDb: EvGarageDB = defaultDb,
): Promise<Vehicle> {
  const nowIso = new Date().toISOString();
  const today = getTodayStr();
  const vehicleId = makeId('veh');
  const vehicle: Vehicle = {
    id: vehicleId,
    name: input.name.trim(),
    nickname: input.nickname.trim(),
    plateNumber: input.plateNumber.trim().toUpperCase(),
    batteryCapacity: Number(input.batteryCapacity),
    chargePort: input.chargePort,
    tireSpec: input.tireSpec.trim() || '225/55 R18',
    odometer: Math.max(0, Math.round(Number(input.odometer) || 0)),
    lastOdometerUpdate: today,
    purchaseDate: input.purchaseDate || today,
    homeTariff: Math.max(0, Number(input.homeTariff) || 2.18),
    cleaningTrackerItems: [...DEFAULT_CLEANING_TRACKERS] as [string, string, string],
    cleaningCombos: DEFAULT_CLEANING_COMBOS.map((c) => ({ ...c, items: [...c.items] })),
    customCleaningTags: [],
    createdAt: nowIso,
  };

  const consumables: Consumable[] = DEFAULT_CONSUMABLES_TEMPLATE.map((tpl, idx) => ({
    id: `${vehicleId}_${tpl.key}`,
    vehicleId,
    name: tpl.name,
    intervalKm: tpl.intervalKm,
    intervalMonths: tpl.intervalMonths,
    warningThresholdPct: tpl.warningThresholdPct,
    lastKm: vehicle.odometer,
    lastDate: vehicle.purchaseDate,
    baselineKm: vehicle.odometer,
    baselineDate: vehicle.purchaseDate,
    notes: tpl.notes,
    enabled: true,
    sortOrder: idx,
  }));

  await targetDb.transaction(
    'rw',
    [targetDb.vehicles, targetDb.consumables, targetDb.appMeta],
    async () => {
      await targetDb.vehicles.put(vehicle);
      await targetDb.consumables.bulkPut(consumables);
      await targetDb.appMeta.put({ key: 'activeVehicleId', value: vehicleId });
      await targetDb.appMeta.put({ key: 'onboardingCompleted', value: 'true' });
    },
  );
  return vehicle;
}

export async function updateVehicle(
  vehicleId: string,
  patch: Partial<Omit<Vehicle, 'id' | 'createdAt'>>,
  targetDb: EvGarageDB = defaultDb,
): Promise<void> {
  await targetDb.vehicles.update(vehicleId, patch);
}

export async function deleteVehicle(
  vehicleId: string,
  targetDb: EvGarageDB = defaultDb,
): Promise<string | null> {
  let nextActiveId: string | null = null;
  await targetDb.transaction(
    'rw',
    [
      targetDb.vehicles,
      targetDb.consumables,
      targetDb.tireHistory,
      targetDb.chargingLogs,
      targetDb.cleaningLogs,
      targetDb.maintenanceLogs,
      targetDb.photos,
      targetDb.appMeta,
    ],
    async () => {
      await targetDb.consumables.where('vehicleId').equals(vehicleId).delete();
      await targetDb.tireHistory.where('vehicleId').equals(vehicleId).delete();
      await targetDb.chargingLogs.where('vehicleId').equals(vehicleId).delete();
      await targetDb.cleaningLogs.where('vehicleId').equals(vehicleId).delete();
      await targetDb.maintenanceLogs.where('vehicleId').equals(vehicleId).delete();
      await targetDb.photos.where('vehicleId').equals(vehicleId).delete();
      await targetDb.vehicles.delete(vehicleId);

      const remaining = await targetDb.vehicles.orderBy('createdAt').toArray();
      nextActiveId = remaining.length > 0 ? remaining[0].id : null;
      if (nextActiveId) {
        await targetDb.appMeta.put({ key: 'activeVehicleId', value: nextActiveId });
      } else {
        await targetDb.appMeta.delete('activeVehicleId');
      }
    },
  );
  return nextActiveId;
}

export async function updateOdometer(
  vehicleId: string,
  odometer: number,
  date: string,
  targetDb: EvGarageDB = defaultDb,
): Promise<void> {
  await targetDb.vehicles.update(vehicleId, {
    odometer: Math.max(0, Math.round(odometer)),
    lastOdometerUpdate: date || getTodayStr(),
  });
}

// ---------------------------------------------------------------------------
// Consumables
// ---------------------------------------------------------------------------
export async function recalculateConsumablesForVehicle(
  vehicleId: string,
  targetDb: EvGarageDB = defaultDb,
): Promise<void> {
  const [consumables, maintLogs] = await Promise.all([
    targetDb.consumables.where('vehicleId').equals(vehicleId).toArray(),
    targetDb.maintenanceLogs.where('vehicleId').equals(vehicleId).toArray(),
  ]);

  const updates: Consumable[] = consumables.map((c) => {
    const next = computeConsumableLastState(c, maintLogs);
    return { ...c, lastKm: next.lastKm, lastDate: next.lastDate };
  });

  if (updates.length > 0) {
    await targetDb.consumables.bulkPut(updates);
  }
}

export async function saveConsumable(
  consumable: Omit<Consumable, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number },
  targetDb: EvGarageDB = defaultDb,
): Promise<Consumable> {
  const existing = consumable.id ? await targetDb.consumables.get(consumable.id) : undefined;
  let sortOrder = consumable.sortOrder ?? existing?.sortOrder;
  if (sortOrder === undefined) {
    sortOrder = await targetDb.consumables.where('vehicleId').equals(consumable.vehicleId).count();
  }
  const saved: Consumable = {
    ...consumable,
    id: consumable.id ?? makeId('con'),
    sortOrder,
  };
  await targetDb.consumables.put(saved);
  return saved;
}

export async function deleteConsumable(
  consumableId: string,
  targetDb: EvGarageDB = defaultDb,
): Promise<void> {
  const target = await targetDb.consumables.get(consumableId);
  if (!target) return;
  await targetDb.transaction(
    'rw',
    [targetDb.consumables, targetDb.maintenanceLogs],
    async () => {
      const maintLogs = await targetDb.maintenanceLogs
        .where('vehicleId')
        .equals(target.vehicleId)
        .toArray();
      const affected = maintLogs.filter((m) => m.resetConsumables.includes(consumableId));
      if (affected.length > 0) {
        await targetDb.maintenanceLogs.bulkPut(
          affected.map((m) => ({
            ...m,
            resetConsumables: m.resetConsumables.filter((id) => id !== consumableId),
          })),
        );
      }
      await targetDb.consumables.delete(consumableId);
    },
  );
}

// ---------------------------------------------------------------------------
// Tires
// ---------------------------------------------------------------------------
export async function recordTireMeasurement(
  vehicleId: string,
  depths: TireDepths,
  odometer: number,
  date: string,
  eventType: TireEventType = 'measure',
  notes = '',
  targetDb: EvGarageDB = defaultDb,
): Promise<TireRecord> {
  const record: TireRecord = {
    id: makeId('tire'),
    vehicleId,
    date,
    odometer: Math.max(0, Math.round(odometer)),
    fl: Number(depths.fl),
    fr: Number(depths.fr),
    rl: Number(depths.rl),
    rr: Number(depths.rr),
    eventType,
    notes: notes.trim(),
    createdAt: new Date().toISOString(),
  };

  await targetDb.transaction('rw', [targetDb.tireHistory, targetDb.vehicles], async () => {
    await targetDb.tireHistory.put(record);
    const vehicle = await targetDb.vehicles.get(vehicleId);
    if (vehicle && record.odometer > vehicle.odometer) {
      await targetDb.vehicles.update(vehicleId, {
        odometer: record.odometer,
        lastOdometerUpdate: date,
      });
    }
  });

  return record;
}

export async function performTireRotation(
  params: {
    vehicleId: string;
    currentDepths: TireDepths;
    mode: TireRotationMode;
    date: string;
    odometer: number;
    cost: number;
    shop: string;
    notes: string;
  },
  targetDb: EvGarageDB = defaultDb,
): Promise<{ rotated: TireDepths; tireRecord: TireRecord; maintenanceLog: MaintenanceLog }> {
  const rotated = rotateTires(params.currentDepths, params.mode);
  const nowIso = new Date().toISOString();
  const modeLabel = TIRE_EVENT_LABELS[params.mode];
  const odo = Math.max(0, Math.round(params.odometer));
  const tireRecord: TireRecord = {
    id: makeId('tire'),
    vehicleId: params.vehicleId,
    date: params.date,
    odometer: odo,
    ...rotated,
    eventType: params.mode,
    notes: params.notes.trim() || `${modeLabel}（對調後數值）`,
    createdAt: nowIso,
  };

  let maintenanceLog!: MaintenanceLog;

  await targetDb.transaction(
    'rw',
    [targetDb.tireHistory, targetDb.maintenanceLogs, targetDb.consumables, targetDb.vehicles],
    async () => {
      const consumables = await targetDb.consumables
        .where('vehicleId')
        .equals(params.vehicleId)
        .toArray();
      const rotationItem = consumables.find(
        (c) => c.id.endsWith('_tire_rotation') || c.name.includes('輪胎對調'),
      );
      const resetIds = rotationItem ? [rotationItem.id] : [];

      maintenanceLog = {
        id: makeId('mnt'),
        vehicleId: params.vehicleId,
        date: params.date,
        odometer: odo,
        category: '輪胎',
        title: `四輪${modeLabel}`,
        cost: Math.max(0, Math.round(params.cost || 0)),
        shop: params.shop.trim(),
        resetConsumables: resetIds,
        notes: [
          `對調後胎紋：FL ${rotated.fl.toFixed(1)} / FR ${rotated.fr.toFixed(1)} / RL ${rotated.rl.toFixed(1)} / RR ${rotated.rr.toFixed(1)} mm`,
          params.notes.trim(),
        ]
          .filter(Boolean)
          .join('｜'),
        photoIds: [],
        createdAt: nowIso,
      };

      await targetDb.tireHistory.put(tireRecord);
      await targetDb.maintenanceLogs.put(maintenanceLog);

      const vehicle = await targetDb.vehicles.get(params.vehicleId);
      if (vehicle && odo > vehicle.odometer) {
        await targetDb.vehicles.update(params.vehicleId, {
          odometer: odo,
          lastOdometerUpdate: params.date,
        });
      }

      await recalculateConsumablesForVehicle(params.vehicleId, targetDb);
    },
  );

  return { rotated, tireRecord, maintenanceLog };
}

// ---------------------------------------------------------------------------
// Charging
// ---------------------------------------------------------------------------
export async function saveChargingLog(
  input: Omit<ChargingLog, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
  targetDb: EvGarageDB = defaultDb,
): Promise<ChargingLog> {
  const saved: ChargingLog = {
    ...input,
    id: input.id ?? makeId('chg'),
    createdAt: input.createdAt ?? new Date().toISOString(),
  };

  await targetDb.transaction('rw', [targetDb.chargingLogs, targetDb.vehicles], async () => {
    await targetDb.chargingLogs.put(saved);
    const vehicle = await targetDb.vehicles.get(saved.vehicleId);
    if (vehicle && saved.odometer > vehicle.odometer) {
      await targetDb.vehicles.update(saved.vehicleId, {
        odometer: saved.odometer,
        lastOdometerUpdate: saved.startTime.slice(0, 10),
      });
    }
  });
  return saved;
}

export async function deleteChargingLog(id: string, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await targetDb.chargingLogs.delete(id);
}

// ---------------------------------------------------------------------------
// Cleaning (with multi-photo Blobs)
// ---------------------------------------------------------------------------
export async function saveCleaningLog(
  input: Omit<CleaningLog, 'id' | 'createdAt' | 'photoIds'> & {
    id?: string;
    createdAt?: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
  },
  targetDb: EvGarageDB = defaultDb,
): Promise<CleaningLog> {
  const id = input.id ?? makeId('cln');
  const nowIso = new Date().toISOString();

  let saved!: CleaningLog;
  await targetDb.transaction('rw', [targetDb.cleaningLogs, targetDb.photos, targetDb.vehicles], async () => {
    const existing = input.id ? await targetDb.cleaningLogs.get(input.id) : undefined;
    const removedIds = (existing?.photoIds ?? []).filter((pid) => !input.keptPhotoIds.includes(pid));
    if (removedIds.length > 0) {
      await targetDb.photos.bulkDelete(removedIds);
    }

    const newPhotoRecords: PhotoRecord[] = input.newPhotos.map((p) => ({
      id: makeId('pho'),
      vehicleId: input.vehicleId,
      parentType: 'cleaning',
      parentId: id,
      blob: p.blob,
      mimeType: p.mimeType,
      fileName: p.fileName,
      sizeBytes: p.sizeBytes,
      width: p.width,
      height: p.height,
      createdAt: nowIso,
    }));
    if (newPhotoRecords.length > 0) {
      await targetDb.photos.bulkPut(newPhotoRecords);
    }

    saved = {
      id,
      vehicleId: input.vehicleId,
      date: input.date,
      odometer: input.odometer,
      items: input.items,
      cost: input.cost,
      location: input.location,
      notes: input.notes,
      photoIds: [...input.keptPhotoIds, ...newPhotoRecords.map((p) => p.id)].slice(0, 5),
      createdAt: input.createdAt ?? existing?.createdAt ?? nowIso,
    };

    await targetDb.cleaningLogs.put(saved);

    if (saved.odometer !== null) {
      const vehicle = await targetDb.vehicles.get(saved.vehicleId);
      if (vehicle && saved.odometer > vehicle.odometer) {
        await targetDb.vehicles.update(saved.vehicleId, {
          odometer: saved.odometer,
          lastOdometerUpdate: saved.date,
        });
      }
    }
  });
  return saved;
}

export async function deleteCleaningLog(id: string, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await targetDb.transaction('rw', [targetDb.cleaningLogs, targetDb.photos], async () => {
    const existing = await targetDb.cleaningLogs.get(id);
    if (existing?.photoIds.length) {
      await targetDb.photos.bulkDelete(existing.photoIds);
    }
    await targetDb.cleaningLogs.delete(id);
  });
}

export async function updateVehicleCleaningPrefs(
  vehicleId: string,
  prefs: {
    cleaningTrackerItems?: [string, string, string];
    cleaningCombos?: CleaningCombo[];
    customCleaningTags?: string[];
  },
  targetDb: EvGarageDB = defaultDb,
): Promise<void> {
  await targetDb.vehicles.update(vehicleId, prefs);
}

// ---------------------------------------------------------------------------
// Maintenance (with multi-photo Blobs + auto consumable recalculation)
// ---------------------------------------------------------------------------
export async function saveMaintenanceLog(
  input: Omit<MaintenanceLog, 'id' | 'createdAt' | 'photoIds'> & {
    id?: string;
    createdAt?: string;
    keptPhotoIds: string[];
    newPhotos: NewPhotoInput[];
  },
  targetDb: EvGarageDB = defaultDb,
): Promise<MaintenanceLog> {
  const id = input.id ?? makeId('mnt');
  const nowIso = new Date().toISOString();
  let saved!: MaintenanceLog;

  await targetDb.transaction(
    'rw',
    [targetDb.maintenanceLogs, targetDb.consumables, targetDb.photos, targetDb.vehicles],
    async () => {
      const existing = input.id ? await targetDb.maintenanceLogs.get(input.id) : undefined;
      const removedIds = (existing?.photoIds ?? []).filter((pid) => !input.keptPhotoIds.includes(pid));
      if (removedIds.length > 0) {
        await targetDb.photos.bulkDelete(removedIds);
      }

      const newPhotoRecords: PhotoRecord[] = input.newPhotos.map((p) => ({
        id: makeId('pho'),
        vehicleId: input.vehicleId,
        parentType: 'maintenance',
        parentId: id,
        blob: p.blob,
        mimeType: p.mimeType,
        fileName: p.fileName,
        sizeBytes: p.sizeBytes,
        width: p.width,
        height: p.height,
        createdAt: nowIso,
      }));
      if (newPhotoRecords.length > 0) {
        await targetDb.photos.bulkPut(newPhotoRecords);
      }

      saved = {
        id,
        vehicleId: input.vehicleId,
        date: input.date,
        odometer: Math.max(0, Math.round(input.odometer)),
        category: input.category,
        title: input.title.trim(),
        cost: Math.max(0, Math.round(input.cost)),
        shop: input.shop.trim(),
        resetConsumables: input.resetConsumables,
        notes: input.notes.trim(),
        photoIds: [...input.keptPhotoIds, ...newPhotoRecords.map((p) => p.id)].slice(0, 5),
        createdAt: input.createdAt ?? existing?.createdAt ?? nowIso,
      };

      await targetDb.maintenanceLogs.put(saved);

      const vehicle = await targetDb.vehicles.get(saved.vehicleId);
      if (vehicle && saved.odometer > vehicle.odometer) {
        await targetDb.vehicles.update(saved.vehicleId, {
          odometer: saved.odometer,
          lastOdometerUpdate: saved.date,
        });
      }

      await recalculateConsumablesForVehicle(saved.vehicleId, targetDb);
    },
  );
  return saved;
}

export async function deleteMaintenanceLog(id: string, targetDb: EvGarageDB = defaultDb): Promise<void> {
  await targetDb.transaction(
    'rw',
    [targetDb.maintenanceLogs, targetDb.consumables, targetDb.photos],
    async () => {
      const existing = await targetDb.maintenanceLogs.get(id);
      if (!existing) return;
      if (existing.photoIds.length > 0) {
        await targetDb.photos.bulkDelete(existing.photoIds);
      }
      await targetDb.maintenanceLogs.delete(id);
      await recalculateConsumablesForVehicle(existing.vehicleId, targetDb);
    },
  );
}

// ---------------------------------------------------------------------------
// Storage Stats & Clear All
// ---------------------------------------------------------------------------
export interface StorageStats {
  vehiclesCount: number;
  consumablesCount: number;
  tireCount: number;
  chargingCount: number;
  cleaningCount: number;
  maintenanceCount: number;
  photosCount: number;
  photoBytes: number;
}

export async function getStorageStats(targetDb: EvGarageDB = defaultDb): Promise<StorageStats> {
  const [
    vehiclesCount,
    consumablesCount,
    tireCount,
    chargingCount,
    cleaningCount,
    maintenanceCount,
    photos,
  ] = await Promise.all([
    targetDb.vehicles.count(),
    targetDb.consumables.count(),
    targetDb.tireHistory.count(),
    targetDb.chargingLogs.count(),
    targetDb.cleaningLogs.count(),
    targetDb.maintenanceLogs.count(),
    targetDb.photos.toArray(),
  ]);

  return {
    vehiclesCount,
    consumablesCount,
    tireCount,
    chargingCount,
    cleaningCount,
    maintenanceCount,
    photosCount: photos.length,
    photoBytes: photos.reduce((s, p) => s + (p.sizeBytes || p.blob.size || 0), 0),
  };
}

export async function clearAllData(targetDb: EvGarageDB = defaultDb): Promise<void> {
  await targetDb.transaction(
    'rw',
    [
      targetDb.vehicles,
      targetDb.consumables,
      targetDb.tireHistory,
      targetDb.chargingLogs,
      targetDb.cleaningLogs,
      targetDb.maintenanceLogs,
      targetDb.photos,
      targetDb.appMeta,
    ],
    async () => {
      await targetDb.vehicles.clear();
      await targetDb.consumables.clear();
      await targetDb.tireHistory.clear();
      await targetDb.chargingLogs.clear();
      await targetDb.cleaningLogs.clear();
      await targetDb.maintenanceLogs.clear();
      await targetDb.photos.clear();
      await targetDb.appMeta.delete('activeVehicleId');
      await targetDb.appMeta.delete('onboardingCompleted');
    },
  );
}
