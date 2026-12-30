import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Moon,
  Settings,
  Sun,
  SunMoon,
  Timer,
} from 'lucide-react';
import type { TabId, ThemeMode } from '../types/habit';

interface NavigationProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  onCycleThemeMode: () => void;
  onOpenSettings: () => void;
  syncBadgeLabel: string;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof CheckCircle2 }[] = [
  { id: 'today', label: 'Hôm nay', icon: CheckCircle2 },
  { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
  { id: 'schedule', label: 'Lịch', icon: CalendarDays },
  { id: 'timer', label: 'Hẹn giờ', icon: Timer },
];

export function Navigation({
  activeTab,
  onSelectTab,
  themeMode,
  resolvedTheme,
  onCycleThemeMode,
  onOpenSettings,
  syncBadgeLabel,
  canInstallPwa,
  onInstallPwa,
}: NavigationProps) {
  const themeLabel =
    themeMode === 'auto'
      ? `Tự động (${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'})`
      : themeMode === 'dark'
        ? 'Chế độ Tối'
        : 'Chế độ Sáng';

  const ThemeIcon = themeMode === 'auto' ? SunMoon : themeMode === 'dark' ? Moon : Sun;

  return (
    <>
      {/* Desktop compact sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 md:sticky md:top-0 md:h-dvh p-4 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center gap-3 px-2 py-2 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-[#5FB49C] text-white flex items-center justify-center shadow-sm">
            <CheckCircle2 className="w-5 h-5" strokeWidth={2.4} />
          </div>
          <div>
            <div className="font-semibold text-[16px] tracking-tight leading-tight">Nhịp Sống</div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">{syncBadgeLabel}</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5 flex-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-desktop-${item.id}`}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-sage-soft)] text-[#3C8D76] dark:text-[#7CD3B9]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--border-subtle)]">
          {canInstallPwa && (
            <button
              id="btn-install-pwa-desktop"
              type="button"
              onClick={onInstallPwa}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-medium bg-[#5FB49C] text-white hover:opacity-95 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Cài đặt ứng dụng (PWA)</span>
            </button>
          )}

          <button
            id="btn-theme-cycle-desktop"
            type="button"
            onClick={onCycleThemeMode}
            className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
            title="Chuyển đổi nhanh: Tự động theo giờ / Sáng / Tối"
          >
            <span className="flex items-center gap-2.5 truncate">
              <ThemeIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">{themeLabel}</span>
            </span>
            {themeMode === 'auto' && <Clock className="w-3.5 h-3.5 opacity-60 shrink-0" />}
          </button>

          <button
            id="btn-open-settings-desktop"
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Cài đặt & Đồng bộ JSON</span>
          </button>
        </div>
      </aside>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 max-w-lg mx-auto px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-mobile-${item.id}`}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition cursor-pointer ${
                  active
                    ? 'text-[#3C8D76] dark:text-[#7CD3B9]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition ${
                    active ? 'bg-[var(--accent-sage-soft)]' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.8} />
                </div>
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
