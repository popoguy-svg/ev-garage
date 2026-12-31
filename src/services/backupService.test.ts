// @vitest-environment node
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { EvGarageDB } from '../db/database';
import {
  deleteMaintenanceLog,
  performTireRotation,
  saveInsuranceClaim,
  saveInsurancePolicy,
  saveMaintenanceLog,
  seedDemoVehicle,
} from '../db/repository';
import {
  applyBackupImport,
  buildBackupZip,
  inspectBackupFile,
} from './backupService';

// 1x1 transparent PNG base64 for legacy prototype migration test
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('backupService & repository integration', () => {
  it('exports v4 ZIP with UTF-8 BOM CSVs + images + insurance PDFs and restores via overwrite and merge', async () => {
    const db1 = new EvGarageDB(`test_ev_export_${Date.now()}`);
    const veh = await seedDemoVehicle(db1);

    // Attach a photo Blob to a maintenance log
    await saveMaintenanceLog(
      {
        vehicleId: veh.id,
        date: '2026-12-25',
        odometer: 18500,
        category: '定期保養',
        title: '附工單保養測試',
        cost: 2000,
        shop: '原廠',
        resetConsumables: [`${veh.id}_cabin_filter`],
        notes: '測試 ZIP 照片打包',
        keptPhotoIds: [],
        newPhotos: [
          {
            blob: new Blob(['fake-image-bytes'], { type: 'image/webp' }),
            mimeType: 'image/webp',
            fileName: 'receipt.webp',
            sizeBytes: 16,
            width: 100,
            height: 100,
          },
        ],
      },
      db1,
    );

    // Attach a photo + PDF to an insurance policy
    const savedPol = await saveInsurancePolicy(
      {
        vehicleId: veh.id,
        policyType: 'combined',
        insurer: '和泰產險',
        policyNumber: 'HT-2026-999',
        startDate: '2026-12-01',
        endDate: '2027-12-01',
        totalPremium: 28000,
        coverages: [
          { id: 'cov_t1', code: '21', name: '強制責任險', amount: '依規定', deductible: '', premium: 1200 },
        ],
        agentName: '王專員',
        agentPhone: '0933-111-222',
        claimsPhone: '0800-880-550',
        claims: [],
        notes: '測試保險 PDF 打包',
        keptPhotoIds: [],
        newPhotos: [],
        keptPdfIds: [],
        newPdfs: [
          {
            blob: new Blob(['%PDF-1.4-fake'], { type: 'application/pdf' }),
            mimeType: 'application/pdf',
            fileName: 'policy.pdf',
            sizeBytes: 13,
            width: 0,
            height: 0,
          },
        ],
      },
      db1,
    );

    await saveInsuranceClaim(
      savedPol.id,
      {
        date: '2026-12-10',
        reason: '測試案件照片',
        claimAmount: 9000,
        affectsNextYearCoeff: false,
        notes: '測試',
        caseNumber: 'TEST-CLM-1',
        status: 'reported',
        timeline: [{ id: 'tl_1', date: '2026-12-10', status: 'reported', note: '立案' }],
        keptPhotoIds: [],
        newPhotos: [
          {
            blob: new Blob(['claim-photo-bytes'], { type: 'image/jpeg' }),
            mimeType: 'image/jpeg',
            fileName: 'scene.jpg',
            sizeBytes: 17,
            width: 100,
            height: 100,
          },
        ],
      },
      db1,
    );

    const { blob, filename } = await buildBackupZip(db1);
    expect(filename).toMatch(/^EV_Garage_Backup_\d{4}-\d{2}-\d{2}\.zip$/);

    // Verify ZIP entries and UTF-8 BOM on CSVs
    const zip = await JSZip.loadAsync(Array.from(new Uint8Array(await blob.arrayBuffer())));
    expect(zip.file('ev_garage_backup_v4.json')).not.toBeNull();
    for (const csvName of [
      'maintenance.csv',
      'charging.csv',
      'cleaning.csv',
      'tires.csv',
      'insurance.csv',
      'claims.csv',
      'roadside.csv',
    ]) {
      const text = await zip.file(csvName)!.async('string');
      expect(text.charCodeAt(0)).toBe(0xfeff);
    }

    // Overwrite into a fresh DB
    const db2 = new EvGarageDB(`test_ev_restore_${Date.now()}`);
    const inspected = await inspectBackupFile(blob, filename);
    expect(inspected.sourceFormat).toBe('v4-zip');
    expect(inspected.summary.vehiclesCount).toBe(1);
    expect(inspected.summary.insuranceCount).toBe(3);
    expect(inspected.summary.photosCount).toBe(3);

    await applyBackupImport(inspected, 'overwrite', db2);
    expect(await db2.vehicles.count()).toBe(1);
    expect(await db2.insurancePolicies.count()).toBe(3);
    expect(await db2.photos.count()).toBe(3);
    const allPhotos = await db2.photos.toArray();
    const imgRec = allPhotos.find((p) => p.mimeType === 'image/webp')!;
    const pdfRec = allPhotos.find((p) => p.mimeType === 'application/pdf')!;
    const claimImg = allPhotos.find((p) => p.mimeType === 'image/jpeg')!;
    expect(await imgRec.blob.text()).toBe('fake-image-bytes');
    expect(await pdfRec.blob.text()).toBe('%PDF-1.4-fake');
    expect(await claimImg.blob.text()).toBe('claim-photo-bytes');

    // Merge mode adds a second vehicle without wiping the first
    await applyBackupImport(inspected, 'merge', db2);
    expect(await db2.vehicles.count()).toBe(2);
    expect(await db2.insurancePolicies.count()).toBe(6);
    expect(await db2.photos.count()).toBe(6);

    // Verify merged PDF ID and claim photo ID map to actual remapped photo records
    const allPolicies = await db2.insurancePolicies.toArray();
    const pdfPolicies = allPolicies.filter((p) => p.pdfIds.length > 0);
    expect(pdfPolicies).toHaveLength(2);
    expect(pdfPolicies[0].pdfIds[0]).not.toBe(pdfPolicies[1].pdfIds[0]);
    for (const pp of pdfPolicies) {
      expect(await db2.photos.get(pp.pdfIds[0])).toBeDefined();
      const claimWithPho = pp.claims.find((c) => (c.photoIds?.length ?? 0) > 0);
      expect(claimWithPho).toBeDefined();
      expect(await db2.photos.get(claimWithPho!.photoIds![0])).toBeDefined();
    }

    await db1.delete();
    await db2.delete();
  });

  it('remains backward compatible with v3 JSON backup without insurancePolicies', async () => {
    const v3Json = {
      format: 'ev-garage-backup',
      schemaVersion: 3,
      exportedAt: '2026-12-01T00:00:00.000Z',
      activeVehicleId: 'veh_old',
      vehicles: [
        {
          id: 'veh_old',
          name: 'Legacy v3 Car',
          nickname: '',
          plateNumber: '',
          batteryCapacity: 60,
          chargePort: 'CCS2',
          tireSpec: '225/55 R18',
          odometer: 1000,
          lastOdometerUpdate: '2026-12-01',
          purchaseDate: '2026-01-01',
          homeTariff: 2.18,
          cleaningTrackerItems: ['一般洗車', '清潔蠟', '擋風玻璃撥水劑'],
          cleaningCombos: [],
          customCleaningTags: [],
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      consumables: [],
      tireHistory: [],
      chargingLogs: [],
      cleaningLogs: [],
      maintenanceLogs: [],
      photos: [],
    };
    const blob = new Blob([JSON.stringify(v3Json)], { type: 'application/json' });
    const inspected = await inspectBackupFile(blob, 'ev_garage_backup_v3.json');
    expect(inspected.sourceFormat).toBe('v3-json');
    expect(inspected.summary.insuranceCount).toBe(0);
    expect(inspected.insurancePolicies).toEqual([]);
  });

  it('migrates legacy v2 prototype JSON (ev_garage.html format) including base64 photos', async () => {
    const legacy = {
      vehicle: {
        name: 'LUXGEN n⁷ 5人純粹版',
        nickname: '純電小白',
        batteryCapacity: 57.7,
        odometer: 18450,
        lastOdometerUpdate: '2026-12-20',
        purchaseDate: '2024-06-15',
      },
      tires: { fl: 5.2, fr: 5.1, rl: 4.3, rr: 4.2, lastChecked: '2026-10-20' },
      consumables: [
        {
          id: 'tire_rotation',
          name: '輪胎對調',
          intervalKm: 10000,
          intervalMonths: 12,
          lastKm: 9200,
          lastDate: '2025-11-18',
        },
      ],
      chargingLogs: [
        {
          id: 'chg_1',
          status: 'completed',
          startTime: '2026-12-22T22:30',
          endTime: '2026-12-23T03:05',
          startSoc: 28,
          endSoc: 80,
          odometer: 18420,
          chargerType: '家充慢充',
          notes: '離峰電價',
        },
      ],
      customCleaningTags: ['鍍膜維護'],
      cleaningLogs: [
        {
          id: 'cln_1',
          date: '2026-12-18',
          odometer: 18350,
          items: ['一般洗車'],
          notes: '自助洗車',
          photo: TINY_PNG_DATA_URL,
        },
      ],
      maintenanceLogs: [
        {
          id: 'm_1',
          date: '2026-01-25',
          odometer: 9200,
          category: '定期保養',
          title: '10,000 公里保養',
          cost: 2150,
          notes: 'SoH 98.4%',
          resetConsumables: ['tire_rotation'],
          photo: TINY_PNG_DATA_URL,
        },
      ],
    };

    const jsonBlob = new Blob([JSON.stringify(legacy)], { type: 'application/json' });
    const inspected = await inspectBackupFile(jsonBlob, 'ev_garage_backup.json');
    expect(inspected.sourceFormat).toBe('v2-legacy-json');
    expect(inspected.summary.photosCount).toBe(2);
    expect(inspected.summary.tireCount).toBe(1);

    const db3 = new EvGarageDB(`test_ev_legacy_${Date.now()}`);
    await applyBackupImport(inspected, 'overwrite', db3);
    expect(await db3.vehicles.count()).toBe(1);
    expect(await db3.photos.count()).toBe(2);

    const importedMaint = (await db3.maintenanceLogs.toArray())[0];
    const importedCon = (await db3.consumables.toArray())[0];
    expect(importedMaint.resetConsumables).toEqual([importedCon.id]);
    await db3.delete();
  });

  it('recalculates consumables when tire rotation maintenance log is added and deleted', async () => {
    const db4 = new EvGarageDB(`test_ev_recalc_${Date.now()}`);
    const veh = await seedDemoVehicle(db4);
    const rotConId = `${veh.id}_tire_rotation`;

    const before = await db4.consumables.get(rotConId);
    expect(before?.lastKm).toBe(9200);

    const { maintenanceLog } = await performTireRotation(
      {
        vehicleId: veh.id,
        currentDepths: { fl: 4.9, fr: 4.8, rl: 4.1, rr: 4.0 },
        mode: 'rotate_rwd_cross',
        date: '2026-12-28',
        odometer: 18450,
        cost: 600,
        shop: '測試輪胎行',
        notes: '交叉對調',
      },
      db4,
    );

    const afterAdd = await db4.consumables.get(rotConId);
    expect(afterAdd?.lastKm).toBe(18450);
    expect(afterAdd?.lastDate).toBe('2026-12-28');

    // Now delete the rotation maintenance log -> should automatically revert to 9200 / 2025-11-18!
    await deleteMaintenanceLog(maintenanceLog.id, db4);
    const afterDel = await db4.consumables.get(rotConId);
    expect(afterDel?.lastKm).toBe(9200);
    expect(afterDel?.lastDate).toBe('2025-11-18');

    await db4.delete();
  });
});
