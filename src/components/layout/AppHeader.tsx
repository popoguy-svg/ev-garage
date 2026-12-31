import { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Check,
  ChevronDown,
  Gauge,
  LayoutDashboard,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react';
import type { TabId, Vehicle } from '../../domain/types';

interface AppHeaderProps {
  vehicles: Vehicle[];
  activeVehicle: Vehicle;
  activeTab: TabId;
  hasActiveCharging: boolean;
  overdueCount: number;
  resolvedTheme: 'dark' | 'light';
  onSwitchVehicle: (vehicleId: string) => void;
  onAddVehicle: () => void;
  onSwitchTab: (tab: TabId) => void;
  onOpenOdometer: () => void;
  onToggleTheme: () => void;
}

const DESKTOP_TABS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: '車況儀表板', icon: LayoutDashboard },
  { id: 'charging', label: '充電紀錄', icon: BatteryCharging },
  { id: 'cleaning', label: '清潔美容', icon: Sparkles },
  { id: 'maintenance', label: '保養與保險', icon: Wrench },
  { id: 'settings', label: '備份與設定', icon: Settings },
];

export function AppHeader({
  vehicles,
  activeVehicle,
  activeTab,
  hasActiveCharging,
  overdueCount,
  resolvedTheme,
  onSwitchVehicle,
  onAddVehicle,
  onSwitchTab,
  onOpenOdometer,
  onToggleTheme,
}: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  return (
    <header className="app-header no-print">
      <div className="container">
        <div className="header-row">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <Zap size={20} strokeWidth={2.5} />
            </div>
            <div className="vehicle-switcher-wrap" ref={menuRef}>
              <button
                type="button"
                className="vehicle-switcher-btn"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-haspopup="listbox"
                id="vehicle-switcher-trigger"
              >
                <span className="vehicle-title-row">
                  <h1 className="vehicle-name">{activeVehicle.name}</h1>
                  <span className="badge badge-emerald header-battery-desktop">
                    {activeVehicle.batteryCapacity} kWh
                  </span>
                  <ChevronDown size={15} className="text-muted" style={{ flexShrink: 0 }} />
                </span>
                <span className="vehicle-meta-row tabular-nums">
                  <span className="vehicle-odo">
                    {activeVehicle.odometer.toLocaleString('zh-TW')} km
                  </span>
                  <span className="header-battery-mobile">
                    · {activeVehicle.batteryCapacity} kWh
                  </span>
                  <span className="header-meta-extra">· {activeVehicle.chargePort}</span>
                  {activeVehicle.plateNumber && (
                    <span className="header-meta-extra">· {activeVehicle.plateNumber}</span>
                  )}
                </span>
              </button>

              {menuOpen && (
                <div className="vehicle-dropdown" role="listbox" aria-label="切換電動車">
                  <div className="vehicle-dropdown-label">我的車庫（{vehicles.length}）</div>
                  {vehicles.map((v) => {
                    const isActive = v.id === activeVehicle.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={`vehicle-option ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          onSwitchVehicle(v.id);
                          setMenuOpen(false);
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="vehicle-option-title truncate">{v.name}</div>
                          <div className="vehicle-option-sub tabular-nums">
                            {v.batteryCapacity} kWh · {v.chargePort} ·{' '}
                            {v.odometer.toLocaleString('zh-TW')} km
                          </div>
                        </div>
                        {isActive && <Check size={16} className="text-cyan" />}
                      </button>
                    );
                  })}
                  <div className="divider" />
                  <button
                    type="button"
                    className="vehicle-option"
                    onClick={() => {
                      setMenuOpen(false);
                      onAddVehicle();
                    }}
                  >
                    <span className="flex-row text-cyan font-bold text-sm">
                      <Plus size={16} />
                      <span>新增電動車</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              id="btn-update-odometer"
              className="btn btn-primary btn-sm"
              onClick={onOpenOdometer}
            >
              <Gauge size={15} />
              <span>
                <span className="odo-btn-text-full">更新</span>里程
              </span>
            </button>
            <button
              type="button"
              id="btn-toggle-theme"
              className="btn btn-secondary btn-icon"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
              aria-label={resolvedTheme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={17} style={{ color: '#fbbf24' }} />
              ) : (
                <Moon size={17} />
              )}
            </button>
          </div>
        </div>

        <nav className="desktop-nav" aria-label="主導覽列">
          {DESKTOP_TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-tab={id}
                className={`desktop-tab ${isActive ? 'active' : ''}`}
                onClick={() => onSwitchTab(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
                {id === 'charging' && hasActiveCharging && (
                  <span className="pulse-dot" title="充電進行中" />
                )}
                {id === 'dashboard' && overdueCount > 0 && (
                  <span className="nav-count-badge tabular-nums" title={`${overdueCount} 項耗材逾期`}>
                    {overdueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
