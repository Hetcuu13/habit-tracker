import {
  BarChart2,
  Calendar,
  CheckSquare,
  Download,
  Monitor,
  Moon,
  Settings,
  Sun,
  SunMoon,
  Timer,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { TabId, ThemeMode } from '../types/habit';
import { SPRING_SNAPPY } from '../utils/motion';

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

const NAV_ITEMS: { id: TabId; label: string; icon: typeof CheckSquare }[] = [
  { id: 'today', label: 'Hôm nay', icon: CheckSquare },
  { id: 'reports', label: 'Báo cáo', icon: BarChart2 },
  { id: 'schedule', label: 'Lịch', icon: Calendar },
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
    themeMode === 'system'
      ? `Hệ thống (${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'})`
      : themeMode === 'auto'
        ? `Theo giờ (${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'})`
        : themeMode === 'dark'
          ? 'Tối'
          : 'Sáng';

  const ThemeIcon =
    themeMode === 'system'
      ? Monitor
      : themeMode === 'auto'
        ? SunMoon
        : themeMode === 'dark'
          ? Moon
          : Sun;

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-56 md:shrink-0 md:sticky md:top-0 md:h-dvh px-3.5 py-5 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="px-2.5 pb-5 mb-4 border-b border-[var(--border-subtle)]">
          <div className="font-semibold text-[15px] tracking-[-0.01em] leading-[1.3]">
            Nhịp Sống
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1 leading-[1.4] truncate">
            {syncBadgeLabel}
          </div>
        </div>

        <nav className="flex flex-col gap-0.5 flex-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                id={`nav-desktop-${item.id}`}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectTab(item.id)}
                className={`relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-[var(--accent-soft)]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="relative z-10 leading-[1.4]">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-0.5 pt-3 border-t border-[var(--border-subtle)]">
          {canInstallPwa && (
            <motion.button
              id="btn-install-pwa-desktop"
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onInstallPwa}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer mb-1"
            >
              <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Cài đặt ứng dụng</span>
            </motion.button>
          )}

          <motion.button
            id="btn-theme-cycle-desktop"
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onCycleThemeMode}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Chuyển nhanh: Sáng / Tối / Hệ thống / Theo giờ"
          >
            <ThemeIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate leading-[1.4]">Giao diện: {themeLabel}</span>
          </motion.button>

          <motion.button
            id="btn-open-settings-desktop"
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onOpenSettings}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="leading-[1.4]">Cài đặt &amp; đồng bộ</span>
          </motion.button>
        </div>
      </aside>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 max-w-lg mx-auto px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                id={`nav-mobile-${item.id}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 transition-colors cursor-pointer ${
                  active ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={SPRING_SNAPPY}
                    className="absolute top-0 inset-x-5 h-0.5 rounded-full bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2 : 1.75} />
                <span className="text-[11px] font-medium leading-[1.3]">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
