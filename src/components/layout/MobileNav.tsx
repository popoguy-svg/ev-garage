import {
  BatteryCharging,
  LayoutDashboard,
  Settings,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { TabId } from '../../domain/types';

interface MobileNavProps {
  activeTab: TabId;
  hasActiveCharging: boolean;
  overdueCount: number;
  onSwitchTab: (tab: TabId) => void;
}

const MOBILE_TABS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: '儀表板', icon: LayoutDashboard },
  { id: 'charging', label: '充電', icon: BatteryCharging },
  { id: 'cleaning', label: '清潔', icon: Sparkles },
  { id: 'maintenance', label: '保養', icon: Wrench },
  { id: 'settings', label: '設定', icon: Settings },
];

export function MobileNav({
  activeTab,
  hasActiveCharging,
  overdueCount,
  onSwitchTab,
}: MobileNavProps) {
  return (
    <nav className="mobile-nav no-print" aria-label="底部導覽列">
      {MOBILE_TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            data-mobile-tab={id}
            className={`mobile-tab ${isActive ? 'active' : ''}`}
            onClick={() => onSwitchTab(id)}
          >
            <Icon size={20} />
            <span>{label}</span>
            {id === 'charging' && hasActiveCharging && <span className="pulse-dot" />}
            {id === 'dashboard' && overdueCount > 0 && (
              <span className="nav-count-badge tabular-nums">{overdueCount}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
