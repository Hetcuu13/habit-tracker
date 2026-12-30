import { useRef, useState } from 'react';
import {
  Bell,
  CloudDownload,
  CloudUpload,
  Download,
  FolderSync,
  GitBranch,
  Moon,
  RefreshCw,
  Sun,
  SunMoon,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings, HabitStore, ThemeMode } from '../types/habit';
import {
  getSavedGithubToken,
  isFileSystemAccessSupported,
  saveGithubToken,
} from '../services/storage';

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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt và đồng bộ"
        className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl surface-card p-5 sm:p-6 max-h-[90dvh] overflow-y-auto space-y-6 animate-soft-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Cài đặt & Đồng bộ</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Giao diện tự động theo giờ, thông báo cục bộ và đồng bộ habits.json
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl surface-muted text-[var(--text-secondary)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Auto Light / Dark Mode Scheduler */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Chế độ Sáng / Tối</h3>
            <span className="text-xs text-[var(--text-secondary)]">
              Đang hiển thị: <strong>{resolvedTheme === 'dark' ? 'Tối' : 'Sáng'}</strong>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'auto', label: 'Tự động theo giờ', icon: SunMoon },
                { id: 'light', label: 'Sáng (Light)', icon: Sun },
                { id: 'dark', label: 'Tối (Dark)', icon: Moon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  id={`settings-theme-${opt.id}`}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'border-[#5FB49C] bg-[var(--accent-sage-soft)] text-[#3C8D76] dark:text-[#7CD3B9]'
                      : 'border-[var(--border-subtle)] surface-muted/60 text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl surface-muted/70">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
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
                className="w-full px-3 py-1.5 rounded-xl text-sm bg-[var(--bg-surface)] tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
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
                className="w-full px-3 py-1.5 rounded-xl text-sm bg-[var(--bg-surface)] tabular-nums focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Local Web Notifications */}
        <section className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#E8A574]" />
              <span>Thông báo nhắc trước 1 tiếng</span>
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
              className="w-4 h-4 accent-[#5FB49C]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#5FB49C] text-white cursor-pointer"
              >
                Cấp quyền thông báo trình duyệt
              </button>
            )}
            <button
              type="button"
              onClick={onSendTestNotification}
              className="px-3.5 py-2 rounded-xl text-xs font-medium surface-muted text-[var(--text-primary)] cursor-pointer"
            >
              Gửi thông báo thử nghiệm
            </button>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Trạng thái:{' '}
              {notificationPermission === 'granted'
                ? 'Đã bật'
                : notificationPermission === 'denied'
                  ? 'Bị chặn trong trình duyệt'
                  : notificationPermission === 'unsupported'
                    ? 'Dùng thông báo trong ứng dụng'
                    : 'Chưa cấp quyền'}
            </span>
          </div>
        </section>

        {/* 3. habits.json Backup & Sync */}
        <section className="space-y-3.5 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Dữ liệu & Đồng bộ (habits.json)</h3>
            {localApiConnected && (
              <button
                type="button"
                onClick={onReloadLocalApi}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3C8D76] dark:text-[#7CD3B9] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tải lại từ data/habits.json</span>
              </button>
            )}
          </div>

          {/* Export / Import / Google Drive Folder */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              id="btn-export-json"
              type="button"
              onClick={onExportJson}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-semibold surface-muted hover:opacity-85 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#5FB49C]" />
              <span>Xuất file habits.json</span>
            </button>

            <button
              id="btn-import-json"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-semibold surface-muted hover:opacity-85 transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#6BA7D6]" />
              <span>Nhập file habits.json</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Google Drive / Local Folder direct link via File System Access API */}
          {isFileSystemAccessSupported() && (
            <div className="p-3.5 rounded-2xl surface-muted/70 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <FolderSync className="w-4 h-4 text-[#5FB49C]" />
                  <span>Liên kết trực tiếp thư mục Google Drive / máy tính</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {linkedFileName
                    ? `Đang tự động lưu vào file: ${linkedFileName}`
                    : 'Chọn file habits.json nằm trong thư mục Google Drive trên Windows 11 để tự động ghi đè.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onLinkLocalFile}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer shrink-0"
              >
                {linkedFileName ? 'Đổi file' : 'Chọn habits.json'}
              </button>
            </div>
          )}

          {/* GitHub Private Repo Sync */}
          <div className="p-4 rounded-2xl surface-muted/70 space-y-3">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4" />
              <span className="text-xs font-semibold">Đồng bộ qua GitHub Repo riêng tư (Android ↔ Windows)</span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Token chỉ lưu cục bộ trên trình duyệt (localStorage), tuyệt đối không ghi vào file{' '}
              <code className="font-mono">habits.json</code>.
            </p>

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
                className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[#5FB49C] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Repo (vd: my-habits-data)"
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
                className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[#5FB49C] focus:outline-none"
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
                className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[#5FB49C] focus:outline-none"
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
                className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[#5FB49C] focus:outline-none"
              />
            </div>

            <input
              type="password"
              placeholder="GitHub Fine-grained PAT (quyền Contents: Read & Write)"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[#5FB49C] focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => handleGithubAction('pull')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] disabled:opacity-50 cursor-pointer"
              >
                <CloudDownload className="w-3.5 h-3.5 text-[#6BA7D6]" />
                <span>Tải về từ GitHub</span>
              </button>
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => handleGithubAction('push')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#5FB49C] text-white disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Đẩy lên GitHub</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
