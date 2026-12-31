import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { computeChargingAnalytics } from '../domain/chargingAnalytics';
import { evaluateConsumable } from '../domain/consumables';
import { getTodayStr } from '../domain/dateUtils';
import { evaluateInsurancePolicies, flattenInsuranceClaims } from '../domain/insurance';
import type {
  ChargingLog,
  CleaningLog,
  Consumable,
  InsurancePolicy,
  MaintenanceLog,
  PhotoRecord,
  TireRecord,
  Vehicle,
} from '../domain/types';

export function useGarageData() {
  const vehicles = useLiveQuery(() => db.vehicles.orderBy('createdAt').toArray(), []);
  const activeMeta = useLiveQuery(
    async () => (await db.appMeta.get('activeVehicleId')) ?? null,
    [],
  );

  const isLoadingVehicles = vehicles === undefined || activeMeta === undefined;
  const activeVehicle: Vehicle | null =
    !vehicles || vehicles.length === 0
      ? null
      : vehicles.find((v) => v.id === activeMeta?.value) ?? vehicles[0];

  const vehicleId = activeVehicle?.id ?? null;

  const consumables = useLiveQuery(
    async (): Promise<Consumable[]> => {
      if (!vehicleId) return [];
      const rows = await db.consumables.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => a.sortOrder - b.sortOrder);
    },
    [vehicleId],
    [] as Consumable[],
  );

  const tireHistory = useLiveQuery(
    async (): Promise<TireRecord[]> => {
      if (!vehicleId) return [];
      const rows = await db.tireHistory.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        if (cmp !== 0) return cmp;
        return b.createdAt.localeCompare(a.createdAt);
      });
    },
    [vehicleId],
    [] as TireRecord[],
  );

  const chargingLogs = useLiveQuery(
    async (): Promise<ChargingLog[]> => {
      if (!vehicleId) return [];
      const rows = await db.chargingLogs.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => b.startTime.localeCompare(a.startTime));
    },
    [vehicleId],
    [] as ChargingLog[],
  );

  const cleaningLogs = useLiveQuery(
    async (): Promise<CleaningLog[]> => {
      if (!vehicleId) return [];
      const rows = await db.cleaningLogs.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        if (cmp !== 0) return cmp;
        return b.createdAt.localeCompare(a.createdAt);
      });
    },
    [vehicleId],
    [] as CleaningLog[],
  );

  const maintenanceLogs = useLiveQuery(
    async (): Promise<MaintenanceLog[]> => {
      if (!vehicleId) return [];
      const rows = await db.maintenanceLogs.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        if (cmp !== 0) return cmp;
        return b.odometer - a.odometer;
      });
    },
    [vehicleId],
    [] as MaintenanceLog[],
  );

  const insurancePolicies = useLiveQuery(
    async (): Promise<InsurancePolicy[]> => {
      if (!vehicleId) return [];
      const rows = await db.insurancePolicies.where('vehicleId').equals(vehicleId).toArray();
      return rows.sort((a, b) => {
        const cmp = b.endDate.localeCompare(a.endDate);
        if (cmp !== 0) return cmp;
        return b.createdAt.localeCompare(a.createdAt);
      });
    },
    [vehicleId],
    [] as InsurancePolicy[],
  );

  const photos = useLiveQuery(
    async (): Promise<PhotoRecord[]> => {
      if (!vehicleId) return [];
      return db.photos.where('vehicleId').equals(vehicleId).toArray();
    },
    [vehicleId],
    [] as PhotoRecord[],
  );

  const today = getTodayStr();
  const evaluatedConsumables = activeVehicle
    ? consumables
        .filter((c) => c.enabled)
        .map((c) => evaluateConsumable(c, activeVehicle.odometer, today))
        .sort((a, b) => b.rawPct - a.rawPct)
    : [];

  const insuranceSummary = evaluateInsurancePolicies(insurancePolicies, today);
  const claimsSummary = flattenInsuranceClaims(insurancePolicies);
  const insuranceAlertCount = insuranceSummary.expiredCount + insuranceSummary.expiringCount;
  const overdueConsumablesCount = evaluatedConsumables.filter((c) => c.status === 'overdue').length;
  const overdueCount = overdueConsumablesCount + insuranceSummary.expiredCount;
  const activeCharging = chargingLogs.find((c) => c.status === 'active') ?? null;
  const chargingAnalytics = computeChargingAnalytics(
    chargingLogs,
    activeVehicle?.batteryCapacity ?? 82.7,
  );

  return {
    isLoadingVehicles,
    vehicles: vehicles ?? [],
    activeVehicle,
    consumables,
    evaluatedConsumables,
    overdueCount,
    insurancePolicies,
    insuranceSummary,
    claimsSummary,
    insuranceAlertCount,
    tireHistory,
    chargingLogs,
    activeCharging,
    chargingAnalytics,
    cleaningLogs,
    maintenanceLogs,
    photos,
  };
}
