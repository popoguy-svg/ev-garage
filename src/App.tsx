import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppHeader } from './components/layout/AppHeader';
import { MobileNav } from './components/layout/MobileNav';
import { OnboardingView } from './components/layout/OnboardingView';
import { OdometerModal } from './components/common/OdometerModal';
import { PhotoLightbox } from './components/common/PhotoLightbox';
import { ToastContainer } from './components/common/ToastContainer';
import { VehicleModal, type VehicleFormValues } from './components/VehicleModal';
import {
  clearAllData,
  createVehicle,
  deleteChargingLog,
  deleteCleaningLog,
  deleteConsumable,
  deleteMaintenanceLog,
  deleteVehicle,
  performTireRotation,
  recordTireMeasurement,
  saveChargingLog,
  saveCleaningLog,
  saveConsumable,
  saveMaintenanceLog,
  seedDemoVehicle,
  setActiveVehicleId,
  updateOdometer,
  updateVehicle,
  updateVehicleCleaningPrefs,
} from './db/repository';
import type { MaintenanceLog, TabId } from './domain/types';
import { ChargingTab } from './features/charging/ChargingTab';
import { CompleteChargingModal } from './features/charging/CompleteChargingModal';
import { CleaningTab } from './features/cleaning/CleaningTab';
import { DashboardTab } from './features/dashboard/DashboardTab';
import { MaintenanceModal } from './features/maintenance/MaintenanceModal';
import { MaintenanceTab } from './features/maintenance/MaintenanceTab';
import { SettingsTab } from './features/settings/SettingsTab';
import { useGarageData } from './hooks/useGarageData';
import { usePhotoUrls } from './hooks/usePhotoUrls';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';

export default function App() {
  const { mode: themeMode, resolvedTheme, setThemeMode, toggleTheme } = useTheme();
  const { toasts, showToast, dismissToast } = useToast();
  const garage = useGarageData();
  const photoUrls = usePhotoUrls(garage.photos);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  // Global modals
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [completeChgOpen, setCompleteChgOpen] = useState(false);

  const [maintModalOpen, setMaintModalOpen] = useState(false);
  const [editingMaint, setEditingMaint] = useState<MaintenanceLog | null>(null);
  const [preselectConsumableId, setPreselectConsumableId] = useState<string | null>(null);

  const [lightbox, setLightbox] = useState<{
    open: boolean;
    title: string;
    urls: string[];
    index: number;
  }>({ open: false, title: '', urls: [], index: 0 });

  const openLightbox = (urls: string[], index: number, title: string) => {
    setLightbox({ open: true, urls, index, title });
  };

  const handleLoadDemo = async () => {
    setOnboardingBusy(true);
    try {
      await seedDemoVehicle();
      setActiveTab('dashboard');
      showToast('已載入 LUXGEN n⁷ LR 長程版 (82.7 kWh) 範例車');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '載入範例車失敗', 'error');
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleCreateVehicle = async (values: VehicleFormValues) => {
    await createVehicle(values);
    setActiveTab('dashboard');
    showToast(`已建立愛車「${values.name}」`);
  };

  const handleSwitchTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (garage.isLoadingVehicles) {
    return (
      <div className="onboarding-page">
        <Loader2 size={28} className="spin text-cyan" />
      </div>
    );
  }

  if (!garage.activeVehicle) {
    return (
      <>
        <OnboardingView
          loading={onboardingBusy}
          onLoadDemo={handleLoadDemo}
          onCreateCustom={() => setVehicleModalOpen(true)}
        />
        <VehicleModal
          open={vehicleModalOpen}
          onClose={() => setVehicleModalOpen(false)}
          onSubmit={handleCreateVehicle}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const vehicle = garage.activeVehicle;

  return (
    <>
      <div className="app-shell">
        <AppHeader
          vehicles={garage.vehicles}
          activeVehicle={vehicle}
          activeTab={activeTab}
          hasActiveCharging={garage.activeCharging !== null}
          overdueCount={garage.overdueCount}
          resolvedTheme={resolvedTheme}
          onSwitchVehicle={async (vid) => {
            await setActiveVehicleId(vid);
            showToast('已切換車輛');
          }}
          onAddVehicle={() => setVehicleModalOpen(true)}
          onSwitchTab={handleSwitchTab}
          onOpenOdometer={() => setOdoModalOpen(true)}
          onToggleTheme={toggleTheme}
        />

        <main className="main-content container">
          {activeTab === 'dashboard' && (
            <DashboardTab
              vehicle={vehicle}
              evaluatedConsumables={garage.evaluatedConsumables}
              tireHistory={garage.tireHistory}
              chargingLogs={garage.chargingLogs}
              activeCharging={garage.activeCharging}
              chargingAnalytics={garage.chargingAnalytics}
              cleaningLogs={garage.cleaningLogs}
              maintenanceLogs={garage.maintenanceLogs}
              onCompleteCharging={() => setCompleteChgOpen(true)}
              onSaveConsumable={async (item) => {
                await saveConsumable(item);
                showToast(item.id ? '已更新耗材設定' : '已新增自訂耗材');
              }}
              onDeleteConsumable={async (id) => {
                await deleteConsumable(id);
                showToast('耗材項目已刪除');
              }}
              onRecordMaintForConsumable={(cid) => {
                setEditingMaint(null);
                setPreselectConsumableId(cid);
                setMaintModalOpen(true);
              }}
              onMeasureTires={async (params) => {
                await recordTireMeasurement(
                  vehicle.id,
                  params.depths,
                  params.odometer,
                  params.date,
                  params.eventType,
                  params.notes,
                );
                showToast('四輪胎紋已更新並寫入歷史');
              }}
              onRotateTires={async (params) => {
                await performTireRotation({ vehicleId: vehicle.id, ...params });
                showToast('已完成四輪調胎並同步記錄保養與重置倒數');
              }}
            />
          )}

          {activeTab === 'charging' && (
            <ChargingTab
              vehicle={vehicle}
              activeCharging={garage.activeCharging}
              analytics={garage.chargingAnalytics}
              onSaveCharging={async (payload) => {
                await saveChargingLog(payload);
                showToast(
                  payload.id
                    ? '充電紀錄已更新'
                    : payload.status === 'active'
                      ? '已開始記錄充電，充完後再補登結束電量'
                      : '已儲存完整充電紀錄',
                );
              }}
              onDeleteCharging={async (id) => {
                await deleteChargingLog(id);
                showToast('充電紀錄已刪除');
              }}
              onOpenComplete={() => setCompleteChgOpen(true)}
              onToastError={(msg) => showToast(msg, 'error')}
            />
          )}

          {activeTab === 'cleaning' && (
            <CleaningTab
              vehicle={vehicle}
              cleaningLogs={garage.cleaningLogs}
              photoUrls={photoUrls}
              onSaveCleaning={async (payload) => {
                await saveCleaningLog(payload);
              }}
              onDeleteCleaning={async (id) => {
                await deleteCleaningLog(id);
                showToast('清潔紀錄已刪除');
              }}
              onUpdatePrefs={async (prefs) => {
                await updateVehicleCleaningPrefs(vehicle.id, prefs);
              }}
              onPreviewPhotos={openLightbox}
              onToast={showToast}
            />
          )}

          {activeTab === 'maintenance' && (
            <MaintenanceTab
              maintenanceLogs={garage.maintenanceLogs}
              consumables={garage.consumables}
              photoUrls={photoUrls}
              onAdd={() => {
                setEditingMaint(null);
                setPreselectConsumableId(null);
                setMaintModalOpen(true);
              }}
              onEdit={(log) => {
                setEditingMaint(log);
                setPreselectConsumableId(null);
                setMaintModalOpen(true);
              }}
              onDelete={async (id) => {
                await deleteMaintenanceLog(id);
                showToast('保養紀錄已刪除並重新回算耗材');
              }}
              onPreviewPhotos={openLightbox}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              vehicles={garage.vehicles}
              activeVehicle={vehicle}
              evaluatedConsumables={garage.evaluatedConsumables}
              tireHistory={garage.tireHistory}
              chargingAnalytics={garage.chargingAnalytics}
              maintenanceLogs={garage.maintenanceLogs}
              cleaningLogs={garage.cleaningLogs}
              photoUrls={photoUrls}
              themeMode={themeMode}
              onSetThemeMode={setThemeMode}
              onUpdateVehicle={async (patch) => {
                await updateVehicle(vehicle.id, patch);
              }}
              onSwitchVehicle={async (vid) => {
                await setActiveVehicleId(vid);
                showToast('已切換車輛');
              }}
              onAddVehicle={() => setVehicleModalOpen(true)}
              onDeleteVehicle={async (vid) => {
                await deleteVehicle(vid);
                showToast('車輛已刪除');
              }}
              onLoadDemo={handleLoadDemo}
              onClearAll={async () => {
                await clearAllData();
                showToast('已清空所有本機資料');
              }}
              onToast={showToast}
            />
          )}
        </main>

        <MobileNav
          activeTab={activeTab}
          hasActiveCharging={garage.activeCharging !== null}
          overdueCount={garage.overdueCount}
          onSwitchTab={handleSwitchTab}
        />
      </div>

      {/* Global Modals */}
      <OdometerModal
        open={odoModalOpen}
        currentOdometer={vehicle.odometer}
        onClose={() => setOdoModalOpen(false)}
        onSubmit={async (odo, date) => {
          await updateOdometer(vehicle.id, odo, date);
          showToast(`總里程已更新為 ${odo.toLocaleString('zh-TW')} km`);
        }}
      />

      <VehicleModal
        open={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        onSubmit={handleCreateVehicle}
      />

      <CompleteChargingModal
        open={completeChgOpen}
        session={garage.activeCharging}
        vehicle={vehicle}
        onClose={() => setCompleteChgOpen(false)}
        onComplete={async (updated) => {
          await saveChargingLog(updated);
          showToast('充電紀錄已完成並自動換算電耗與功率');
        }}
      />

      <MaintenanceModal
        open={maintModalOpen}
        vehicleId={vehicle.id}
        currentOdometer={vehicle.odometer}
        consumables={garage.consumables}
        editingLog={editingMaint}
        preselectConsumableId={preselectConsumableId}
        photoUrls={photoUrls}
        onClose={() => setMaintModalOpen(false)}
        onSave={async (payload) => {
          await saveMaintenanceLog(payload);
          showToast(
            payload.id
              ? '保養紀錄已更新並回算耗材'
              : '保養紀錄已儲存並同步更新耗材健康牆',
          );
        }}
        onPreviewPhotos={openLightbox}
        onError={(msg) => showToast(msg, 'error')}
      />

      <PhotoLightbox
        open={lightbox.open}
        title={lightbox.title}
        urls={lightbox.urls}
        index={lightbox.index}
        onIndexChange={(idx) => setLightbox((prev) => ({ ...prev, index: idx }))}
        onClose={() => setLightbox((prev) => ({ ...prev, open: false }))}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
