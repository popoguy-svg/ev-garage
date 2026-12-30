import { BatteryCharging, CarFront, PlusCircle, ShieldCheck, Zap } from 'lucide-react';

interface OnboardingViewProps {
  onLoadDemo: () => Promise<void>;
  onCreateCustom: () => void;
  loading?: boolean;
}

export function OnboardingView({ onLoadDemo, onCreateCustom, loading }: OnboardingViewProps) {
  return (
    <main className="onboarding-page">
      <div className="onboarding-wrap">
        <div
          className="brand-mark"
          style={{ width: 64, height: 64, borderRadius: 20 }}
          aria-hidden="true"
        >
          <Zap size={32} strokeWidth={2.5} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.375rem)', fontWeight: 800, letterSpacing: '-0.03em' }}>
            EV Garage 電車車況管家
          </h1>
          <p className="text-muted" style={{ maxWidth: 520, lineHeight: 1.65, fontSize: '0.9375rem' }}>
            專為台灣電動車主打造的本機優先 PWA。完整掌握耗材倒數、真實電耗與電費、四輪調胎歷史與清潔保養工單，所有資料安全儲存在您的裝置中。
          </p>
        </div>

        <div className="onboarding-cards">
          <div className="card onboarding-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="flex-row">
                <div className="tracker-icon">
                  <BatteryCharging size={22} />
                </div>
                <span className="badge badge-emerald">快速體驗推薦</span>
              </div>
              <div>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>
                  載入 LUXGEN n⁷ LR 長程版範例車
                </h2>
                <p className="text-xs text-muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
                  預載 82.7 kWh / CCS2 / 18,450 km 範例車況、真實充電紀錄與圖表、耗材狀態與胎紋歷史，立即體驗全部功能。
                </p>
              </div>
            </div>
            <button
              type="button"
              id="btn-onboarding-demo"
              className="btn btn-emerald btn-lg btn-block"
              disabled={loading}
              onClick={onLoadDemo}
            >
              <CarFront size={18} />
              <span>{loading ? '載入中...' : '體驗 n⁷ LR 範例車'}</span>
            </button>
          </div>

          <div className="card onboarding-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="flex-row">
                <div className="tracker-icon" style={{ background: 'var(--bg-hover)', color: 'var(--text-primary)' }}>
                  <PlusCircle size={22} />
                </div>
                <span className="badge badge-cyan">台灣常見車型範本</span>
              </div>
              <div>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>直接建立我的電動車</h2>
                <p className="text-xs text-muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
                  內建 LUXGEN n⁷ LR／標準版、Tesla Model Y/3、IONIQ 5/6、EV6、bZ4X、EX30、iX1 電池容量與充電規格範本。
                </p>
              </div>
            </div>
            <button
              type="button"
              id="btn-onboarding-create"
              className="btn btn-primary btn-lg btn-block"
              disabled={loading}
              onClick={onCreateCustom}
            >
              <PlusCircle size={18} />
              <span>建立我的愛車</span>
            </button>
          </div>
        </div>

        <div className="flex-row text-xs text-muted" style={{ justifyContent: 'center', gap: 6 }}>
          <ShieldCheck size={15} className="text-emerald" />
          <span>100% 離線本機儲存（IndexedDB）· 隨時匯出完整 ZIP 與 CSV 備份</span>
        </div>
      </div>
    </main>
  );
}
