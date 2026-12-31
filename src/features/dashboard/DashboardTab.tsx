import { useState } from 'react';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import type { ChargingAnalyticsSummary } from '../../domain/chargingAnalytics';
import type { EvaluatedConsumable } from '../../domain/consumables';
import type { ClaimsSummary, InsuranceSummary } from '../../domain/insurance';
import type { TireRotationMode } from '../../domain/tires';
import type {
  ChargingLog,
  CleaningLog,
  Consumable,
  InsurancePolicy,
  MaintenanceLog,
  TireDepths,
  TireEventType,
  TireRecord,
  Vehicle,
} from '../../domain/types';
import { ActiveChargingBanner } from './ActiveChargingBanner';
import { ConsumableModal } from './ConsumableModal';
import { ConsumablesWall } from './ConsumablesWall';
import { InsuranceSummaryCard } from './InsuranceSummaryCard';
import { KpiGrid } from './KpiGrid';
import { SpendingSummaryChart } from './SpendingSummaryChart';
import { TireDiagramCard } from './TireDiagramCard';
import { TireMeasureModal } from './TireMeasureModal';
import { TireRotateModal } from './TireRotateModal';

interface DashboardTabProps {
  vehicle: Vehicle;
  evaluatedConsumables: EvaluatedConsumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  activeCharging: ChargingLog | null;
  chargingAnalytics: ChargingAnalyticsSummary;
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
  insurancePolicies: InsurancePolicy[];
  insuranceSummary: InsuranceSummary;
  claimsSummary: ClaimsSummary;
  onJumpToInsurance: () => void;
  onJumpToClaims: () => void;
  onCompleteCharging: () => void;
  onSaveConsumable: (
    item: Omit<Consumable, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number },
  ) => Promise<void>;
  onDeleteConsumable: (id: string) => Promise<void>;
  onRecordMaintForConsumable: (consumableId: string) => void;
  onMeasureTires: (params: {
    depths: TireDepths;
    odometer: number;
    date: string;
    eventType: TireEventType;
    notes: string;
  }) => Promise<void>;
  onRotateTires: (params: {
    currentDepths: TireDepths;
    mode: TireRotationMode;
    date: string;
    odometer: number;
    cost: number;
    shop: string;
    notes: string;
  }) => Promise<void>;
}

export function DashboardTab({
  vehicle,
  evaluatedConsumables,
  tireHistory,
  chargingLogs,
  activeCharging,
  chargingAnalytics,
  cleaningLogs,
  maintenanceLogs,
  insurancePolicies,
  insuranceSummary,
  claimsSummary,
  onJumpToInsurance,
  onJumpToClaims,
  onCompleteCharging,
  onSaveConsumable,
  onDeleteConsumable,
  onRecordMaintForConsumable,
  onMeasureTires,
  onRotateTires,
}: DashboardTabProps) {
  const [conModalOpen, setConModalOpen] = useState(false);
  const [editingCon, setEditingCon] = useState<Consumable | null>(null);
  const [deleteConId, setDeleteConId] = useState<string | null>(null);

  const [measureOpen, setMeasureOpen] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [activeDepths, setActiveDepths] = useState<TireDepths>({ fl: 6, fr: 6, rl: 6, rr: 6 });

  const totalMaintCost = maintenanceLogs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const totalCleaningCost = cleaningLogs.reduce((s, r) => s + (Number(r.cost) || 0), 0);

  return (
    <div className="tab-pane section-stack">
      {activeCharging && (
        <ActiveChargingBanner session={activeCharging} onComplete={onCompleteCharging} />
      )}

      <KpiGrid
        vehicle={vehicle}
        totalMaintCost={totalMaintCost}
        totalCleaningCost={totalCleaningCost}
        totalInsuranceCost={insuranceSummary.totalPremium}
        chargingAnalytics={chargingAnalytics}
        topConsumable={evaluatedConsumables[0] ?? null}
        onJumpToConsumable={(item) => {
          setEditingCon(item);
          setConModalOpen(true);
        }}
      />

      <InsuranceSummaryCard
        summary={insuranceSummary}
        claimsSummary={claimsSummary}
        onManage={onJumpToInsurance}
        onJumpToClaims={onJumpToClaims}
      />

      <div className="dashboard-grid">
        <ConsumablesWall
          items={evaluatedConsumables}
          onAdd={() => {
            setEditingCon(null);
            setConModalOpen(true);
          }}
          onEdit={(item) => {
            setEditingCon(item);
            setConModalOpen(true);
          }}
        />

        <TireDiagramCard
          tireSpec={vehicle.tireSpec}
          tireHistory={tireHistory}
          onMeasure={(depths) => {
            setActiveDepths(depths);
            setMeasureOpen(true);
          }}
          onRotate={(depths) => {
            setActiveDepths(depths);
            setRotateOpen(true);
          }}
        />
      </div>

      <SpendingSummaryChart
        maintenanceLogs={maintenanceLogs}
        chargingLogs={chargingLogs}
        cleaningLogs={cleaningLogs}
        insurancePolicies={insurancePolicies}
      />

      <ConsumableModal
        open={conModalOpen}
        vehicleId={vehicle.id}
        currentOdometer={vehicle.odometer}
        editingItem={editingCon}
        onClose={() => setConModalOpen(false)}
        onSave={onSaveConsumable}
        onDelete={(id) => {
          setConModalOpen(false);
          setDeleteConId(id);
        }}
        onRecordMaintenance={onRecordMaintForConsumable}
      />

      <ConfirmModal
        open={deleteConId !== null}
        title="刪除這個耗材項目？"
        message="刪除後將從健康牆移除，並解除與歷史保養紀錄的連動關聯（不會刪除歷史保養紀錄本身）。"
        confirmLabel="確認刪除"
        onCancel={() => setDeleteConId(null)}
        onConfirm={async () => {
          if (deleteConId) await onDeleteConsumable(deleteConId);
          setDeleteConId(null);
        }}
      />

      <TireMeasureModal
        open={measureOpen}
        currentDepths={activeDepths}
        currentOdometer={vehicle.odometer}
        onClose={() => setMeasureOpen(false)}
        onSubmit={onMeasureTires}
      />

      <TireRotateModal
        open={rotateOpen}
        currentDepths={activeDepths}
        currentOdometer={vehicle.odometer}
        onClose={() => setRotateOpen(false)}
        onSubmit={(params) => onRotateTires({ ...params, currentDepths: activeDepths })}
      />
    </div>
  );
}
