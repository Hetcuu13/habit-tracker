import { useRef, useState } from 'react';
import { Download, Monitor, Moon, RefreshCw, Sun, SunMoon, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, HabitStore, ThemeMode } from '../types/habit';
import {
  getSavedGithubToken,
  isFileSystemAccessSupported,
  saveGithubToken,
} from '../services/storage';
import {
  EASE_BACKDROP,
  EASE_QUIET,
  MODAL_PANEL_VARIANTS,
  SPRING_GENTLE,
  SPRING_SNAPPY,
} from '../utils/motion';

interface SettingsModalProps {
  store: HabitStore;
  resolvedTheme: 'light' | 'dark';
  localApiConnected: boolean;
  linkedFileName: string | null;
  notificationPermission: NotificationPermission | 'unsupported';
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onRequestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onSendTestNotification: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onLinkLocalFile: () => Promise<void>;
  onReloadLocalApi: () => Promise<void>;
  onGithubPull: (token: string) => Promise<void>;
  onGithubPush: (token: string) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  store,
  resolvedTheme,
  localApiConnected,
  linkedFileName,
  notificationPermission,
  onUpdateSettings,
  onRequestNotificationPermission,
  onSendTestNotification,
  onExportJson,
  onImportJson,
  onLinkLocalFile,
  onReloadLocalApi,
  onGithubPull,
  onGithubPush,
  onClose,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [githubToken, setGithubToken] = useState(() => getSavedGithubToken());
  const [syncBusy, setSyncBusy] = useState(false);

  const { theme, notifications, sync } = store.settings;

  const setThemeMode = (mode: ThemeMode) => {
    onUpdateSettings((prev) => ({
      ...prev,
      theme: { ...prev.theme, mode },
    }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportJson(file);
    e.target.value = '';
  };

  const handleGithubAction = async (kind: 'pull' | 'push') => {
    saveGithubToken(githubToken);
    setSyncBusy(true);
    try {
      if (kind === 'pull') await onGithubPull(githubToken);
      else await onGithubPush(githubToken);
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={EASE_BACKDROP}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt và đồng bộ"
        variants={MODAL_PANEL_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={SPRING_GENTLE}
        className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl surface-panel max-h-[90dvh] overflow-y-auto divide-y divide-[var(--border-subtle)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold leading-[1.35]">Cài đặt &amp; đồng bộ</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.4]">
              Giao diện, thông báo nhắc trước 1 tiếng và tệp habits.json
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </motion.button>
        </div>

        {/* 1. Theme Modes */}
        <section className="px-5 py-5 sm:px-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Giao diện
            </h3>
            <span className="text-xs text-[var(--text-secondary)]">
              Đang hiển thị:{' '}
              <strong className="font-medium text-[var(--text-primary)]">
                {resolvedTheme === 'dark' ? 'Tối' : 'Sáng'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'light', label: 'Sáng', icon: Sun },
                { id: 'dark', label: 'Tối', icon: Moon },
                { id: 'system', label: 'Hệ thống', icon: Monitor },
                { id: 'auto', label: 'Theo giờ', icon: SunMoon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme.mode === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  id={`settings-theme-${opt.id}`}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setThemeMode(opt.id)}
                  className={`relative flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'border-transparent text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="settings-theme-active"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="relative z-10">{opt.label}</span>
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence initial={false}>
            {theme.mode === 'auto' && (
              <motion.div
                key="auto-theme-hours"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={EASE_QUIET}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Bắt đầu Chế độ Sáng
                    </label>
                    <input
                      id="input-light-start"
                      type="time"
                      value={theme.lightStart}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, lightStart: e.target.value || '06:00' },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Bắt đầu Chế độ Tối
                    </label>
                    <input
                      id="input-dark-start"
                      type="time"
                      value={theme.darkStart}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, darkStart: e.target.value || '18:00' },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* 2. Local Web Notifications */}
        <section className="px-5 py-5 sm:px-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Thông báo nhắc trước 1 tiếng
            </h3>
            <input
              type="checkbox"
              checked={notifications.enabled}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, enabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[var(--accent)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onRequestNotificationPermission}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Cấp quyền thông báo
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSendTestNotification}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              Gửi thử thông báo
            </motion.button>
            <span className="text-xs text-[var(--text-tertiary)]">
              Trạng thái:{' '}
              {notificationPermission === 'granted'
                ? 'Đã bật'
                : notificationPermission === 'denied'
                  ? 'Bị chặn trong trình duyệt'
                  : notificationPermission === 'unsupported'
                    ? 'Hiển thị trong ứng dụng'
                    : 'Chưa cấp quyền'}
            </span>
          </div>
        </section>

        {/* 3. habits.json Backup & Sync */}
        <section className="px-5 py-5 sm:px-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              Dữ liệu &amp; đồng bộ (habits.json)
            </h3>
            {localApiConnected && (
              <button
                type="button"
                onClick={onReloadLocalApi}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Tải lại data/habits.json</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <motion.button
              id="btn-export-json"
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onExportJson}
              className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Xuất file habits.json</span>
            </motion.button>

            <motion.button
              id="btn-import-json"
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Nhập file habits.json</span>
            </motion.button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {isFileSystemAccessSupported() && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  Liên kết trực tiếp tệp trên máy tính / Google Drive
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
                  {linkedFileName
                    ? `Đang tự động lưu vào: ${linkedFileName}`
                    : 'Chọn tệp habits.json trong thư mục đồng bộ trên máy tính để ghi trực tiếp.'}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onLinkLocalFile}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0"
              >
                {linkedFileName ? 'Đổi tệp' : 'Chọn habits.json'}
              </motion.button>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Đồng bộ qua GitHub Repo (Android ↔ Windows)
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
                Token chỉ lưu cục bộ trong trình duyệt, không ghi vào tệp{' '}
                <code className="font-mono text-[11px]">habits.json</code>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Owner (vd: username)"
                value={sync.github.owner}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    sync: {
                      ...prev.sync,
                      github: { ...prev.sync.github, owner: e.target.value },
                    },
                  }))
                }
                className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Repo (vd: habit-tracker)"
                value={sync.github.repo}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    sync: {
                      ...prev.sync,
                      github: { ...prev.sync.github, repo: e.target.value },
                    },
                  }))
                }
                className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Branch (mặc định: main)"
                value={sync.github.branch}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    sync: {
                      ...prev.sync,
                      github: { ...prev.sync.github, branch: e.target.value },
                    },
                  }))
                }
                className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Đường dẫn (data/habits.json)"
                value={sync.github.path}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    sync: {
                      ...prev.sync,
                      github: { ...prev.sync.github, path: e.target.value },
                    },
                  }))
                }
                className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <input
              type="password"
              placeholder="GitHub Fine-grained PAT (quyền Contents: Read & Write)"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
            />

            <div className="flex flex-wrap gap-2 pt-0.5">
              <motion.button
                type="button"
                disabled={syncBusy}
                whileTap={{ scale: 0.96 }}
                onClick={() => handleGithubAction('pull')}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] disabled:opacity-50 cursor-pointer"
              >
                Tải về từ GitHub
              </motion.button>
              <motion.button
                type="button"
                disabled={syncBusy}
                whileTap={{ scale: 0.96 }}
                onClick={() => handleGithubAction('push')}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                Đẩy lên GitHub
              </motion.button>
            </div>
          </div>
        </section>
      </motion.div>
    </motion.div>
  );
}
