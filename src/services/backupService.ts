import JSZip from 'jszip';
import { db as defaultDb, type EvGarageDB } from '../db/database';
import { computeChargingAnalytics } from '../domain/chargingAnalytics';
import {
  DEFAULT_CLEANING_COMBOS,
  DEFAULT_CLEANING_TRACKERS,
  TIRE_EVENT_LABELS,
} from '../domain/evPresets';
import { getTodayStr, makeId } from '../domain/dateUtils';
import type {
  BackupEnvelopeV3,
  ChargerType,
  ChargingLog,
  CleaningLog,
  Consumable,
  LegacyPrototypeBackupV2,
  MaintenanceCategory,
  MaintenanceLog,
  PhotoMetaBackup,
  PhotoRecord,
  TireRecord,
  Vehicle,
} from '../domain/types';
import { dataUrlToBlob } from './imageService';

function csvEsc(value: unknown): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function getExtFromMime(mimeType: string): string {
  if (mimeType.includes('webp')) return 'webp';
  if (mimeType.includes('png')) return 'png';
  return 'jpg';
}

async function blobToBase64(blob: Blob): Promise<string> {
  let buf: ArrayBuffer;
  if (typeof blob.arrayBuffer === 'function') {
    buf = await blob.arrayBuffer();
  } else {
    buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error ?? new Error('無法讀取圖片或備份檔案'));
      reader.readAsArrayBuffer(blob);
    });
  }
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface BackupBuildResult {
  blob: Blob;
  filename: string;
  envelope: BackupEnvelopeV3;
}

export async function buildBackupZip(targetDb: EvGarageDB = defaultDb): Promise<BackupBuildResult> {
  const [
    vehicles,
    consumables,
    tireHistory,
    chargingLogs,
    cleaningLogs,
    maintenanceLogs,
    photos,
    activeMeta,
  ] = await Promise.all([
    targetDb.vehicles.orderBy('createdAt').toArray(),
    targetDb.consumables.toArray(),
    targetDb.tireHistory.toArray(),
    targetDb.chargingLogs.toArray(),
    targetDb.cleaningLogs.toArray(),
    targetDb.maintenanceLogs.toArray(),
    targetDb.photos.toArray(),
    targetDb.appMeta.get('activeVehicleId'),
  ]);

  const zip = new JSZip();
  const imgFolder = zip.folder('images');
  const photoPathMap = new Map<string, string>();
  const photoMeta: PhotoMetaBackup[] = [];

  for (const photo of photos) {
    const ext = getExtFromMime(photo.mimeType);
    const zipPath = `images/${photo.id}.${ext}`;
    photoPathMap.set(photo.id, zipPath);
    if (imgFolder) {
      const b64 = await blobToBase64(photo.blob);
      imgFolder.file(`${photo.id}.${ext}`, b64, { base64: true });
    }
    photoMeta.push({
      id: photo.id,
      vehicleId: photo.vehicleId,
      parentType: photo.parentType,
      parentId: photo.parentId,
      zipPath,
      mimeType: photo.mimeType,
      fileName: photo.fileName,
      sizeBytes: photo.sizeBytes || photo.blob.size,
      width: photo.width,
      height: photo.height,
      createdAt: photo.createdAt,
    });
  }

  const vehicleNameById = new Map(vehicles.map((v) => [v.id, v.name]));

  const envelope: BackupEnvelopeV3 = {
    format: 'ev-garage-backup',
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    activeVehicleId: activeMeta?.value ?? vehicles[0]?.id ?? null,
    vehicles,
    consumables,
    tireHistory,
    chargingLogs,
    cleaningLogs,
    maintenanceLogs,
    photos: photoMeta,
  };

  zip.file('ev_garage_backup_v3.json', JSON.stringify(envelope, null, 2));

  // 1. maintenance.csv (UTF-8 BOM)
  const mRows = [
    ['車輛', '日期', '里程(km)', '分類', '標題', '費用(NT$)', '店家/DIY', '備註', '附件路徑'].join(','),
  ];
  for (const r of [...maintenanceLogs].sort((a, b) => b.date.localeCompare(a.date))) {
    const paths = (r.photoIds || []).map((pid) => photoPathMap.get(pid) || '').filter(Boolean);
    mRows.push(
      [
        csvEsc(vehicleNameById.get(r.vehicleId) || ''),
        csvEsc(r.date),
        r.odometer,
        csvEsc(r.category),
        csvEsc(r.title),
        r.cost,
        csvEsc(r.shop),
        csvEsc(r.notes),
        csvEsc(paths.join(' ; ')),
      ].join(','),
    );
  }
  zip.file('maintenance.csv', '\uFEFF' + mRows.join('\n'));

  // 2. charging.csv (UTF-8 BOM)
  const cRows = [
    [
      '車輛',
      '狀態',
      '開始時間',
      '結束時間',
      '里程(km)',
      '充電類型',
      '充電站/地點',
      '起始%',
      '結束%',
      '推估補電(kWh)',
      '實充度數(kWh)',
      '平均功率(kW)',
      '充電損耗(%)',
      '花費(NT$)',
      '單度電價(NT$/kWh)',
      '區間行駛(km)',
      '區間電耗(km/kWh)',
      '漏記重置',
      '備註',
    ].join(','),
  ];
  for (const v of vehicles) {
    const vLogs = chargingLogs.filter((l) => l.vehicleId === v.id);
    const analytics = computeChargingAnalytics(vLogs, v.batteryCapacity);
    for (const r of analytics.enrichedDesc) {
      cRows.push(
        [
          csvEsc(v.name),
          csvEsc(r.status),
          csvEsc(r.startTime),
          csvEsc(r.endTime || ''),
          r.odometer,
          csvEsc(r.chargerType),
          csvEsc(r.stationName),
          r.startSoc,
          r.endSoc ?? '',
          r.estKwh.toFixed(2),
          r.billedKwh !== null ? r.billedKwh.toFixed(2) : '',
          r.avgPowerKw.toFixed(1),
          r.chargingLossPct !== null ? r.chargingLossPct.toFixed(1) : '',
          r.cost !== null ? r.cost : '',
          r.unitPrice !== null ? r.unitPrice.toFixed(2) : '',
          r.deltaKm !== null ? r.deltaKm : '',
          r.efficiencyKmPerKwh !== null ? r.efficiencyKmPerKwh.toFixed(2) : '',
          csvEsc(r.isSegmentReset ? '是' : '否'),
          csvEsc(r.notes),
        ].join(','),
      );
    }
    for (const active of vLogs.filter((l) => l.status === 'active')) {
      cRows.push(
        [
          csvEsc(v.name),
          csvEsc('active'),
          csvEsc(active.startTime),
          '',
          active.odometer,
          csvEsc(active.chargerType),
          csvEsc(active.stationName),
          active.startSoc,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          csvEsc(active.isSegmentReset ? '是' : '否'),
          csvEsc(active.notes),
        ].join(','),
      );
    }
  }
  zip.file('charging.csv', '\uFEFF' + cRows.join('\n'));

  // 3. cleaning.csv (UTF-8 BOM)
  const clRows = [
    ['車輛', '日期', '里程(km)', '施作項目', '花費(NT$)', '地點', '備註', '附件路徑'].join(','),
  ];
  for (const r of [...cleaningLogs].sort((a, b) => b.date.localeCompare(a.date))) {
    const paths = (r.photoIds || []).map((pid) => photoPathMap.get(pid) || '').filter(Boolean);
    clRows.push(
      [
        csvEsc(vehicleNameById.get(r.vehicleId) || ''),
        csvEsc(r.date),
        r.odometer ?? '',
        csvEsc((r.items || []).join(' / ')),
        r.cost ?? '',
        csvEsc(r.location),
        csvEsc(r.notes),
        csvEsc(paths.join(' ; ')),
      ].join(','),
    );
  }
  zip.file('cleaning.csv', '\uFEFF' + clRows.join('\n'));

  // 4. tires.csv (UTF-8 BOM)
  const tRows = ['車輛', '日期', '里程(km)', '事件', 'FL(mm)', 'FR(mm)', 'RL(mm)', 'RR(mm)', '備註'].join(',');
  const tLines = [tRows];
  for (const r of [...tireHistory].sort((a, b) => b.date.localeCompare(a.date))) {
    tLines.push(
      [
        csvEsc(vehicleNameById.get(r.vehicleId) || ''),
        csvEsc(r.date),
        r.odometer,
        csvEsc(TIRE_EVENT_LABELS[r.eventType] || r.eventType),
        r.fl.toFixed(1),
        r.fr.toFixed(1),
        r.rl.toFixed(1),
        r.rr.toFixed(1),
        csvEsc(r.notes),
      ].join(','),
    );
  }
  zip.file('tires.csv', '\uFEFF' + tLines.join('\n'));

  const zipBase64 = await zip.generateAsync({ type: 'base64' });
  const { blob } = dataUrlToBlob(`data:application/zip;base64,${zipBase64}`);
  return {
    blob,
    filename: `EV_Garage_Backup_${getTodayStr()}.zip`,
    envelope,
  };
}

export async function exportBackupZip(targetDb: EvGarageDB = defaultDb): Promise<string> {
  const { blob, filename } = await buildBackupZip(targetDb);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}

export interface InspectedBackup {
  sourceFormat: 'v3-zip' | 'v3-json' | 'v2-legacy-json';
  exportedAt: string | null;
  vehicles: Vehicle[];
  consumables: Consumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
  photos: PhotoRecord[];
  activeVehicleId: string | null;
  summary: {
    vehiclesCount: number;
    consumablesCount: number;
    tireCount: number;
    chargingCount: number;
    cleaningCount: number;
    maintenanceCount: number;
    photosCount: number;
  };
}

function isV3Envelope(raw: unknown): raw is BackupEnvelopeV3 {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return obj.schemaVersion === 3 && Array.isArray(obj.vehicles);
}

function isLegacyV2(raw: unknown): raw is LegacyPrototypeBackupV2 {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.vehicle === 'object' &&
    obj.vehicle !== null &&
    Array.isArray(obj.consumables)
  );
}

function normalizeChargerType(raw: string | undefined): ChargerType {
  if (raw === '外出快充' || raw === '目的地慢充' || raw === '家充慢充') return raw;
  return '家充慢充';
}

function normalizeMaintCategory(raw: string | undefined): MaintenanceCategory {
  if (
    raw === '定期保養' ||
    raw === '輪胎' ||
    raw === '電瓶' ||
    raw === '耗材' ||
    raw === '維修'
  ) {
    return raw;
  }
  return '定期保養';
}

function convertLegacyV2ToInspection(legacy: LegacyPrototypeBackupV2): InspectedBackup {
  const nowIso = new Date().toISOString();
  const today = getTodayStr();
  const vehicleId = makeId('veh');

  const vehicle: Vehicle = {
    id: vehicleId,
    name: legacy.vehicle.name || '匯入電動車',
    nickname: legacy.vehicle.nickname || '',
    plateNumber: '',
    batteryCapacity: Number(legacy.vehicle.batteryCapacity) || 57.7,
    chargePort: Number(legacy.vehicle.batteryCapacity) >= 75 ? 'CCS2' : 'CCS1',
    tireSpec: '225/55 R18',
    odometer: Math.max(0, Number(legacy.vehicle.odometer) || 0),
    lastOdometerUpdate: legacy.vehicle.lastOdometerUpdate || today,
    purchaseDate: legacy.vehicle.purchaseDate || today,
    homeTariff: 2.18,
    cleaningTrackerItems: [...DEFAULT_CLEANING_TRACKERS] as [string, string, string],
    cleaningCombos: DEFAULT_CLEANING_COMBOS.map((c) => ({ ...c, items: [...c.items] })),
    customCleaningTags: Array.isArray(legacy.customCleaningTags) ? legacy.customCleaningTags : [],
    createdAt: nowIso,
  };

  const consumableIdMap = new Map<string, string>();
  const consumables: Consumable[] = (legacy.consumables || []).map((c, idx) => {
    const newId = `${vehicleId}_${c.id || makeId('con')}`;
    consumableIdMap.set(c.id, newId);
    return {
      id: newId,
      vehicleId,
      name: c.name,
      intervalKm: Number(c.intervalKm) || 0,
      intervalMonths: Number(c.intervalMonths) || 0,
      warningThresholdPct: 85,
      lastKm: Number(c.lastKm) || 0,
      lastDate: c.lastDate || today,
      baselineKm: Number(c.lastKm) || 0,
      baselineDate: c.lastDate || today,
      notes: '',
      enabled: true,
      sortOrder: idx,
    };
  });

  const tireHistory: TireRecord[] = [];
  if (legacy.tires) {
    tireHistory.push({
      id: makeId('tire'),
      vehicleId,
      date: legacy.tires.lastChecked || today,
      odometer: vehicle.odometer,
      fl: Number(legacy.tires.fl) || 0,
      fr: Number(legacy.tires.fr) || 0,
      rl: Number(legacy.tires.rl) || 0,
      rr: Number(legacy.tires.rr) || 0,
      eventType: 'measure',
      notes: '自舊版原型備份匯入',
      createdAt: nowIso,
    });
  }

  const chargingLogs: ChargingLog[] = (legacy.chargingLogs || []).map((c) => ({
    id: makeId('chg'),
    vehicleId,
    status: c.status === 'active' ? 'active' : 'completed',
    startTime: c.startTime,
    endTime: c.endTime ?? null,
    startSoc: Number(c.startSoc) || 0,
    endSoc: c.endSoc !== null && c.endSoc !== undefined ? Number(c.endSoc) : null,
    odometer: Number(c.odometer) || 0,
    chargerType: normalizeChargerType(c.chargerType),
    stationName: '',
    billedKwh: null,
    cost: null,
    isSegmentReset: false,
    notes: c.notes || '',
    createdAt: nowIso,
  }));

  const photos: PhotoRecord[] = [];
  const cleaningLogs: CleaningLog[] = (legacy.cleaningLogs || []).map((c) => {
    const id = makeId('cln');
    const photoIds: string[] = [];
    if (c.photo && c.photo.startsWith('data:image/')) {
      try {
        const { blob, mimeType, ext } = dataUrlToBlob(c.photo);
        const pid = makeId('pho');
        photoIds.push(pid);
        photos.push({
          id: pid,
          vehicleId,
          parentType: 'cleaning',
          parentId: id,
          blob,
          mimeType,
          fileName: `legacy_clean_${c.date}.${ext}`,
          sizeBytes: blob.size,
          width: 0,
          height: 0,
          createdAt: nowIso,
        });
      } catch {
        // skip corrupt legacy base64
      }
    }
    return {
      id,
      vehicleId,
      date: c.date || today,
      odometer: c.odometer !== undefined && c.odometer !== null ? Number(c.odometer) : null,
      items: Array.isArray(c.items) ? c.items : [],
      cost: null,
      location: '',
      notes: c.notes || '',
      photoIds,
      createdAt: nowIso,
    };
  });

  const maintenanceLogs: MaintenanceLog[] = (legacy.maintenanceLogs || []).map((m) => {
    const id = makeId('mnt');
    const photoIds: string[] = [];
    if (m.photo && m.photo.startsWith('data:image/')) {
      try {
        const { blob, mimeType, ext } = dataUrlToBlob(m.photo);
        const pid = makeId('pho');
        photoIds.push(pid);
        photos.push({
          id: pid,
          vehicleId,
          parentType: 'maintenance',
          parentId: id,
          blob,
          mimeType,
          fileName: `legacy_maint_${m.date}.${ext}`,
          sizeBytes: blob.size,
          width: 0,
          height: 0,
          createdAt: nowIso,
        });
      } catch {
        // skip corrupt legacy base64
      }
    }
    return {
      id,
      vehicleId,
      date: m.date || today,
      odometer: Number(m.odometer) || 0,
      category: normalizeMaintCategory(m.category),
      title: m.title || '保養紀錄',
      cost: Number(m.cost) || 0,
      shop: '',
      resetConsumables: (m.resetConsumables || [])
        .map((oldId) => consumableIdMap.get(oldId) || '')
        .filter(Boolean),
      notes: m.notes || '',
      photoIds,
      createdAt: nowIso,
    };
  });

  return {
    sourceFormat: 'v2-legacy-json',
    exportedAt: null,
    vehicles: [vehicle],
    consumables,
    tireHistory,
    chargingLogs,
    cleaningLogs,
    maintenanceLogs,
    photos,
    activeVehicleId: vehicleId,
    summary: {
      vehiclesCount: 1,
      consumablesCount: consumables.length,
      tireCount: tireHistory.length,
      chargingCount: chargingLogs.length,
      cleaningCount: cleaningLogs.length,
      maintenanceCount: maintenanceLogs.length,
      photosCount: photos.length,
    },
  };
}

export async function inspectBackupFile(file: File | Blob, fileName?: string): Promise<InspectedBackup> {
  const name = (fileName || (file instanceof File ? file.name : '')).toLowerCase();

  if (name.endsWith('.zip') || file.type === 'application/zip') {
    const zipBase64 = await blobToBase64(file);
    const zip = await JSZip.loadAsync(zipBase64, { base64: true });
    const v3Entry =
      zip.file('ev_garage_backup_v3.json') || zip.file('ev_garage_backup.json');
    if (!v3Entry) {
      throw new Error('ZIP 檔案中找不到 ev_garage_backup_v3.json');
    }
    const text = await v3Entry.async('string');
    const parsed = JSON.parse(text);

    if (isLegacyV2(parsed)) {
      return convertLegacyV2ToInspection(parsed);
    }
    if (!isV3Envelope(parsed)) {
      throw new Error('無法辨識的備份 JSON 格式');
    }

    const photos: PhotoRecord[] = [];
    for (const meta of parsed.photos || []) {
      const entry = zip.file(meta.zipPath);
      if (!entry) continue;
      const b64 = await entry.async('base64');
      const { blob } = dataUrlToBlob(`data:${meta.mimeType || 'image/jpeg'};base64,${b64}`);
      photos.push({
        id: meta.id,
        vehicleId: meta.vehicleId,
        parentType: meta.parentType,
        parentId: meta.parentId,
        blob,
        mimeType: meta.mimeType || 'image/jpeg',
        fileName: meta.fileName,
        sizeBytes: blob.size,
        width: meta.width || 0,
        height: meta.height || 0,
        createdAt: meta.createdAt || new Date().toISOString(),
      });
    }

    return {
      sourceFormat: 'v3-zip',
      exportedAt: parsed.exportedAt || null,
      vehicles: parsed.vehicles || [],
      consumables: parsed.consumables || [],
      tireHistory: parsed.tireHistory || [],
      chargingLogs: parsed.chargingLogs || [],
      cleaningLogs: parsed.cleaningLogs || [],
      maintenanceLogs: parsed.maintenanceLogs || [],
      photos,
      activeVehicleId: parsed.activeVehicleId || parsed.vehicles?.[0]?.id || null,
      summary: {
        vehiclesCount: parsed.vehicles?.length || 0,
        consumablesCount: parsed.consumables?.length || 0,
        tireCount: parsed.tireHistory?.length || 0,
        chargingCount: parsed.chargingLogs?.length || 0,
        cleaningCount: parsed.cleaningLogs?.length || 0,
        maintenanceCount: parsed.maintenanceLogs?.length || 0,
        photosCount: photos.length,
      },
    };
  }

  const text = await file.text();
  const parsed = JSON.parse(text);
  if (isV3Envelope(parsed)) {
    return {
      sourceFormat: 'v3-json',
      exportedAt: parsed.exportedAt || null,
      vehicles: parsed.vehicles || [],
      consumables: parsed.consumables || [],
      tireHistory: parsed.tireHistory || [],
      chargingLogs: parsed.chargingLogs || [],
      cleaningLogs: parsed.cleaningLogs || [],
      maintenanceLogs: parsed.maintenanceLogs || [],
      photos: [],
      activeVehicleId: parsed.activeVehicleId || parsed.vehicles?.[0]?.id || null,
      summary: {
        vehiclesCount: parsed.vehicles?.length || 0,
        consumablesCount: parsed.consumables?.length || 0,
        tireCount: parsed.tireHistory?.length || 0,
        chargingCount: parsed.chargingLogs?.length || 0,
        cleaningCount: parsed.cleaningLogs?.length || 0,
        maintenanceCount: parsed.maintenanceLogs?.length || 0,
        photosCount: 0,
      },
    };
  }
  if (isLegacyV2(parsed)) {
    return convertLegacyV2ToInspection(parsed);
  }

  throw new Error('無效的備份檔案格式（僅支援 EV Garage ZIP 或 JSON 備份）');
}

export async function applyBackupImport(
  inspection: InspectedBackup,
  mode: 'merge' | 'overwrite',
  targetDb: EvGarageDB = defaultDb,
): Promise<string | null> {
  let finalActiveVehicleId: string | null = null;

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
      if (mode === 'overwrite') {
        await targetDb.vehicles.clear();
        await targetDb.consumables.clear();
        await targetDb.tireHistory.clear();
        await targetDb.chargingLogs.clear();
        await targetDb.cleaningLogs.clear();
        await targetDb.maintenanceLogs.clear();
        await targetDb.photos.clear();

        if (inspection.vehicles.length) await targetDb.vehicles.bulkPut(inspection.vehicles);
        if (inspection.consumables.length) await targetDb.consumables.bulkPut(inspection.consumables);
        if (inspection.tireHistory.length) await targetDb.tireHistory.bulkPut(inspection.tireHistory);
        if (inspection.chargingLogs.length) await targetDb.chargingLogs.bulkPut(inspection.chargingLogs);
        if (inspection.cleaningLogs.length) await targetDb.cleaningLogs.bulkPut(inspection.cleaningLogs);
        if (inspection.maintenanceLogs.length)
          await targetDb.maintenanceLogs.bulkPut(inspection.maintenanceLogs);
        if (inspection.photos.length) await targetDb.photos.bulkPut(inspection.photos);

        finalActiveVehicleId = inspection.activeVehicleId || inspection.vehicles[0]?.id || null;
      } else {
        // Merge mode: remap all IDs so existing vehicles/records are never overwritten
        const vehMap = new Map<string, string>();
        const conMap = new Map<string, string>();
        const photoMap = new Map<string, string>();
        const parentMap = new Map<string, string>();

        const newVehicles: Vehicle[] = inspection.vehicles.map((v) => {
          const newId = makeId('veh');
          vehMap.set(v.id, newId);
          return { ...v, id: newId };
        });

        const newConsumables: Consumable[] = inspection.consumables
          .filter((c) => vehMap.has(c.vehicleId))
          .map((c) => {
            const newId = makeId('con');
            conMap.set(c.id, newId);
            return { ...c, id: newId, vehicleId: vehMap.get(c.vehicleId)! };
          });

        const newTires: TireRecord[] = inspection.tireHistory
          .filter((t) => vehMap.has(t.vehicleId))
          .map((t) => ({ ...t, id: makeId('tire'), vehicleId: vehMap.get(t.vehicleId)! }));

        const newCharging: ChargingLog[] = inspection.chargingLogs
          .filter((c) => vehMap.has(c.vehicleId))
          .map((c) => ({ ...c, id: makeId('chg'), vehicleId: vehMap.get(c.vehicleId)! }));

        const newCleaning: CleaningLog[] = inspection.cleaningLogs
          .filter((c) => vehMap.has(c.vehicleId))
          .map((c) => {
            const newId = makeId('cln');
            parentMap.set(c.id, newId);
            const newPhotoIds = (c.photoIds || []).map((pid) => {
              const np = photoMap.get(pid) || makeId('pho');
              photoMap.set(pid, np);
              return np;
            });
            return {
              ...c,
              id: newId,
              vehicleId: vehMap.get(c.vehicleId)!,
              photoIds: newPhotoIds,
            };
          });

        const newMaint: MaintenanceLog[] = inspection.maintenanceLogs
          .filter((m) => vehMap.has(m.vehicleId))
          .map((m) => {
            const newId = makeId('mnt');
            parentMap.set(m.id, newId);
            const newPhotoIds = (m.photoIds || []).map((pid) => {
              const np = photoMap.get(pid) || makeId('pho');
              photoMap.set(pid, np);
              return np;
            });
            return {
              ...m,
              id: newId,
              vehicleId: vehMap.get(m.vehicleId)!,
              resetConsumables: (m.resetConsumables || [])
                .map((cid) => conMap.get(cid) || '')
                .filter(Boolean),
              photoIds: newPhotoIds,
            };
          });

        const newPhotos: PhotoRecord[] = inspection.photos
          .filter((p) => vehMap.has(p.vehicleId))
          .map((p) => ({
            ...p,
            id: photoMap.get(p.id) || makeId('pho'),
            vehicleId: vehMap.get(p.vehicleId)!,
            parentId: parentMap.get(p.parentId) || p.parentId,
          }));

        if (newVehicles.length) await targetDb.vehicles.bulkPut(newVehicles);
        if (newConsumables.length) await targetDb.consumables.bulkPut(newConsumables);
        if (newTires.length) await targetDb.tireHistory.bulkPut(newTires);
        if (newCharging.length) await targetDb.chargingLogs.bulkPut(newCharging);
        if (newCleaning.length) await targetDb.cleaningLogs.bulkPut(newCleaning);
        if (newMaint.length) await targetDb.maintenanceLogs.bulkPut(newMaint);
        if (newPhotos.length) await targetDb.photos.bulkPut(newPhotos);

        finalActiveVehicleId = newVehicles[0]?.id ?? null;
      }

      if (finalActiveVehicleId) {
        await targetDb.appMeta.put({ key: 'activeVehicleId', value: finalActiveVehicleId });
        await targetDb.appMeta.put({ key: 'onboardingCompleted', value: 'true' });
      }
    },
  );

  return finalActiveVehicleId;
}
