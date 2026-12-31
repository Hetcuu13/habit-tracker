import { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, Moon, RefreshCw, Settings, Sun, SunMoon } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { AppSettings, Habit, HabitStore, HabitType, TabId, ThemeMode, TodoItem } from './types/habit';
import { EASE_QUIET, SPRING_GENTLE, TAB_VARIANTS } from './utils/motion';
import { getMondayOfWeek, toLocalDateStr } from './utils/date';
import { getWeeklySkipQuota } from './utils/habits';
import {
  type FileSystemFileHandleLike,
  createDefaultStore,
  downloadHabitsJson,
  fetchFromLocalApi,
  loadFromLocalStorage,
  parseImportedJsonFile,
  pickLocalHabitsFile,
  pullFromGithubRepo,
  pushToGithubRepo,
  pushToLocalApi,
  saveToLocalStorage,
  writeLinkedHabitsFile,
} from './services/storage';
import { useThemeScheduler } from './hooks/useThemeScheduler';
import { useReminders } from './hooks/useReminders';
import { Navigation } from './components/Navigation';
import { TodayTab } from './components/TodayTab';
import { ReportsTab } from './components/ReportsTab';
import { ScheduleTab } from './components/ScheduleTab';
import { TimerTab } from './components/TimerTab';
import { HabitModal } from './components/HabitModal';
import { TodoModal } from './components/TodoModal';
import { SettingsModal } from './components/SettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function App() {
  const [store, setStore] = useState<HabitStore>(() => loadFromLocalStorage() ?? createDefaultStore());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateStr());

  // Modals
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [todoModalState, setTodoModalState] = useState<{
    open: boolean;
    todo: TodoItem | null;
    defaultDate: string;
    defaultTime?: string;
  }>({ open: false, todo: null, defaultDate: toLocalDateStr() });
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync & PWA state
  const [localApiConnected, setLocalApiConnected] = useState(false);
  const linkedFileHandleRef = useRef<FileSystemFileHandleLike | null>(null);
  const [linkedFileName, setLinkedFileName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Theme scheduler & 1-hour reminders
  const resolvedTheme = useThemeScheduler(store.settings.theme);
  const {
    permission: notificationPermission,
    requestPermission: requestNotificationPermission,
    sendTestNotification,
  } = useReminders(store, showToast);

  // Capture PWA install prompt on Android / Windows Chrome/Edge
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('Đã cài đặt Nhịp Sống lên màn hình chính!');
    }
    setInstallPrompt(null);
  };

  // Initial load from local Vite /api/habits bridge if running locally
  const hydratedFromApiRef = useRef(false);
  useEffect(() => {
    let active = true;
    fetchFromLocalApi().then((remote) => {
      if (!active || !remote) return;
      setLocalApiConnected(true);
      hydratedFromApiRef.current = true;
      setStore((local) => {
        const remoteTs = Date.parse(remote.updatedAt || '');
        const localTs = Date.parse(local.updatedAt || '');
        const chosen = Number.isNaN(localTs) || (!Number.isNaN(remoteTs) && remoteTs >= localTs) ? remote : local;
        saveToLocalStorage(chosen);
        return chosen;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to localStorage, local Vite /api/habits, and linked Drive file
  const commitStore = useCallback(
    (updater: (prev: HabitStore) => HabitStore) => {
      setStore((prev) => {
        const next: HabitStore = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        saveToLocalStorage(next);
        if (hydratedFromApiRef.current) {
          void pushToLocalApi(next);
        }
        if (linkedFileHandleRef.current) {
          void writeLinkedHabitsFile(linkedFileHandleRef.current, next).catch(() => {
            showToast('Không thể ghi tự động vào file liên kết. Hãy chọn lại file trong Cài đặt.');
          });
        }
        return next;
      });
    },
    [showToast]
  );

  // Habit CRUD & Interactions
  const handleSaveHabit = (data: {
    id?: string;
    name: string;
    hint?: string;
    type: HabitType;
    color: string;
    target?: number;
    step?: number;
    unit?: string;
    schedule: Habit['schedule'];
  }) => {
    const nowIso = new Date().toISOString();
    if (data.id) {
      commitStore((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === data.id
            ? {
                ...h,
                name: data.name,
                hint: data.hint,
                type: data.type,
                color: data.color,
                target: data.type === 'counter' ? data.target : undefined,
                step: data.type === 'counter' ? data.step : undefined,
                unit: data.type === 'counter' ? data.unit : undefined,
                startedAt: data.type === 'quit' ? h.startedAt || nowIso : undefined,
                resetHistory: data.type === 'quit' ? h.resetHistory || [] : undefined,
                schedule: data.schedule,
              }
            : h
        ),
      }));
      showToast(`Đã cập nhật "${data.name}"`);
    } else {
      const newHabit: Habit = {
        id: generateId('habit'),
        name: data.name,
        hint: data.hint,
        type: data.type,
        color: data.color,
        target: data.type === 'counter' ? data.target ?? 1 : undefined,
        step: data.type === 'counter' ? data.step ?? 1 : undefined,
        unit: data.type === 'counter' ? data.unit ?? 'lần' : undefined,
        startedAt: data.type === 'quit' ? nowIso : undefined,
        resetHistory: data.type === 'quit' ? [] : undefined,
        schedule: data.schedule,
        createdAt: nowIso,
        archived: false,
      };
      commitStore((prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }));
      showToast(`Đã thêm thói quen "${data.name}"`);
    }
  };

  const handleDeleteHabit = (habitId: string) => {
    const target = store.habits.find((h) => h.id === habitId);
    commitStore((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
    if (target) showToast(`Đã xóa "${target.name}"`);
  };

  const handleToggleBooleanHabit = (habitId: string, dateStr: string) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => {
      const dayLogs = { ...(prev.logs[dateStr] ?? {}) };
      const existing = dayLogs[habitId];
      const nextCompleted = !(existing?.completed || (existing?.value ?? 0) >= 1);
      dayLogs[habitId] = {
        value: nextCompleted ? 1 : 0,
        completed: nextCompleted,
        skipped: nextCompleted ? false : existing?.skipped ?? false,
        updatedAt: nowIso,
      };

      // Refund skip if user completes a skipped day
      let nextSkips = prev.skips;
      if (nextCompleted && existing?.skipped) {
        const weekKey = getMondayOfWeek(dateStr);
        nextSkips = {
          ...prev.skips,
          [weekKey]: (prev.skips[weekKey] ?? []).filter(
            (s) => !(s.habitId === habitId && s.date === dateStr)
          ),
        };
      }

      return {
        ...prev,
        logs: { ...prev.logs, [dateStr]: dayLogs },
        skips: nextSkips,
      };
    });
  };

  const handleIncrementCounterHabit = useCallback(
    (habitId: string, dateStr: string, delta: number) => {
      const nowIso = new Date().toISOString();
      commitStore((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;
        const target = Math.max(1, habit.target ?? 1);
        const dayLogs = { ...(prev.logs[dateStr] ?? {}) };
        const existing = dayLogs[habitId];
        const nextVal = Math.max(0, (existing?.value ?? 0) + delta);
        const completed = nextVal >= target;
        dayLogs[habitId] = {
          value: nextVal,
          completed,
          skipped: nextVal > 0 ? false : existing?.skipped ?? false,
          updatedAt: nowIso,
        };

        let nextSkips = prev.skips;
        if (nextVal > 0 && existing?.skipped) {
          const weekKey = getMondayOfWeek(dateStr);
          nextSkips = {
            ...prev.skips,
            [weekKey]: (prev.skips[weekKey] ?? []).filter(
              (s) => !(s.habitId === habitId && s.date === dateStr)
            ),
          };
        }

        return {
          ...prev,
          logs: { ...prev.logs, [dateStr]: dayLogs },
          skips: nextSkips,
        };
      });
    },
    [commitStore]
  );

  const handleLogMinutesFromTimer = useCallback(
    (habitId: string, minutes: number, dateStr: string) => {
      const habit = store.habits.find((h) => h.id === habitId);
      handleIncrementCounterHabit(habitId, dateStr, minutes);
      if (habit) {
        showToast(`Đã cộng +${minutes} ${habit.unit || 'phút'} vào "${habit.name}"!`);
      }
    },
    [store.habits, handleIncrementCounterHabit, showToast]
  );

  const handleResetQuitHabit = (habitId: string) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const prevStart = h.startedAt || h.createdAt || nowIso;
        const durationSeconds = Math.max(
          0,
          Math.floor((Date.now() - Date.parse(prevStart)) / 1000)
        );
        return {
          ...h,
          startedAt: nowIso,
          resetHistory: [
            ...(h.resetHistory ?? []),
            { from: prevStart, resetAt: nowIso, durationSeconds },
          ],
        };
      }),
    }));
    showToast('Đã reset bộ đếm thời gian. Bắt đầu lại chuỗi mới!');
  };

  const handleToggleSkipHabit = (habitId: string, dateStr: string) => {
    const weekKey = getMondayOfWeek(dateStr);
    const quota = getWeeklySkipQuota(store, dateStr);
    const existingLog = store.logs[dateStr]?.[habitId];
    const currentlySkipped = Boolean(existingLog?.skipped);

    if (!currentlySkipped && quota.remaining <= 0) {
      showToast(`Đã dùng hết ${quota.limit}/${quota.limit} lượt Skip trong tuần này (reset 00:00 Thứ Hai).`);
      return;
    }

    const nowIso = new Date().toISOString();
    commitStore((prev) => {
      const dayLogs = { ...(prev.logs[dateStr] ?? {}) };
      const entry = dayLogs[habitId] ?? {
        value: 0,
        completed: false,
        skipped: false,
        updatedAt: nowIso,
      };
      const weekSkips = [...(prev.skips[weekKey] ?? [])];

      if (currentlySkipped) {
        dayLogs[habitId] = { ...entry, skipped: false, updatedAt: nowIso };
        const filtered = weekSkips.filter(
          (s) => !(s.habitId === habitId && s.date === dateStr)
        );
        return {
          ...prev,
          logs: { ...prev.logs, [dateStr]: dayLogs },
          skips: { ...prev.skips, [weekKey]: filtered },
        };
      }

      dayLogs[habitId] = { ...entry, skipped: true, updatedAt: nowIso };
      const existsInWeek = weekSkips.some(
        (s) => s.habitId === habitId && s.date === dateStr
      );
      if (!existsInWeek) {
        weekSkips.push({ habitId, date: dateStr, createdAt: nowIso });
      }
      return {
        ...prev,
        logs: { ...prev.logs, [dateStr]: dayLogs },
        skips: { ...prev.skips, [weekKey]: weekSkips },
      };
    });

    showToast(
      currentlySkipped
        ? 'Đã hủy lượt Skip và hoàn lại vào hạn mức tuần.'
        : `Đã dùng 1 lượt Skip bảo toàn chuỗi (còn ${quota.remaining - 1}/${quota.limit} tuần này).`
    );
  };

  // Todo CRUD
  const handleQuickAddTodo = (title: string, dateStr: string) => {
    const newTodo: TodoItem = {
      id: generateId('todo'),
      title,
      date: dateStr,
      time: '',
      durationMinutes: 30,
      reminderEnabled: false,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    commitStore((prev) => ({ ...prev, todos: [...prev.todos, newTodo] }));
  };

  const handleSaveTodo = (data: {
    id?: string;
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    reminderEnabled: boolean;
  }) => {
    if (data.id) {
      commitStore((prev) => ({
        ...prev,
        todos: prev.todos.map((t) =>
          t.id === data.id
            ? {
                ...t,
                title: data.title,
                date: data.date,
                time: data.time,
                durationMinutes: data.durationMinutes,
                reminderEnabled: data.reminderEnabled,
              }
            : t
        ),
      }));
      showToast('Đã cập nhật việc cần làm');
    } else {
      const newTodo: TodoItem = {
        id: generateId('todo'),
        title: data.title,
        date: data.date,
        time: data.time,
        durationMinutes: data.durationMinutes,
        reminderEnabled: data.reminderEnabled,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      commitStore((prev) => ({ ...prev, todos: [...prev.todos, newTodo] }));
      showToast('Đã thêm việc cần làm');
    }
  };

  const handleToggleTodo = (todoId: string) => {
    commitStore((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === todoId ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const handleDeleteTodo = (todoId: string) => {
    commitStore((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== todoId),
    }));
  };

  // Settings & Sync handlers
  const handleUpdateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    commitStore((prev) => ({ ...prev, settings: updater(prev.settings) }));
  };

  const handleCycleThemeMode = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system', 'auto'];
    const currentIdx = order.indexOf(store.settings.theme.mode);
    const nextMode = order[(currentIdx + 1) % order.length];
    handleUpdateSettings((prev) => ({
      ...prev,
      theme: { ...prev.theme, mode: nextMode },
    }));
    showToast(
      nextMode === 'system'
        ? 'Giao diện: Theo hệ thống'
        : nextMode === 'auto'
          ? `Giao diện: Tự động theo giờ (${store.settings.theme.lightStart} – ${store.settings.theme.darkStart})`
          : nextMode === 'light'
            ? 'Giao diện: Sáng'
            : 'Giao diện: Tối'
    );
  };

  const handleImportJson = async (file: File) => {
    try {
      const imported = await parseImportedJsonFile(file);
      commitStore(() => imported);
      showToast(`Đã nhập dữ liệu từ ${file.name} thành công!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đọc file JSON.');
    }
  };

  const handleLinkLocalFile = async () => {
    try {
      const { handle, store: fileStore } = await pickLocalHabitsFile();
      linkedFileHandleRef.current = handle;
      setLinkedFileName(handle.name);
      setStore(fileStore);
      saveToLocalStorage(fileStore);
      showToast(`Đã liên kết đồng bộ trực tiếp với ${handle.name}`);
    } catch {
      // User cancelled picker
    }
  };

  const handleReloadLocalApi = async () => {
    const remote = await fetchFromLocalApi();
    if (remote) {
      setStore(remote);
      saveToLocalStorage(remote);
      showToast('Đã đồng bộ mới nhất từ data/habits.json!');
    } else {
      showToast('Không kết nối được /api/habits cục bộ.');
    }
  };

  const handleGithubPull = async (token: string) => {
    try {
      const { owner, repo, branch, path } = store.settings.sync.github;
      const remote = await pullFromGithubRepo(owner, repo, branch, path, token);
      commitStore(() => remote);
      showToast('Đã tải habits.json mới nhất từ GitHub!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải từ GitHub.');
    }
  };

  const handleGithubPush = async (token: string) => {
    try {
      const { owner, repo, branch, path } = store.settings.sync.github;
      await pushToGithubRepo(owner, repo, branch, path, token, store);
      showToast('Đã đẩy habits.json lên GitHub thành công!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đẩy lên GitHub.');
    }
  };

  const syncBadgeLabel = linkedFileName
    ? `Tệp: ${linkedFileName}`
    : localApiConnected
      ? 'Đồng bộ data/habits.json'
      : 'Lưu cục bộ (offline)';

  const ThemeIcon =
    store.settings.theme.mode === 'system'
      ? Monitor
      : store.settings.theme.mode === 'auto'
        ? SunMoon
        : store.settings.theme.mode === 'dark'
          ? Moon
          : Sun;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh flex flex-col md:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <Navigation
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          themeMode={store.settings.theme.mode}
          resolvedTheme={resolvedTheme}
          onCycleThemeMode={handleCycleThemeMode}
          onOpenSettings={() => setSettingsOpen(true)}
          syncBadgeLabel={syncBadgeLabel}
          canInstallPwa={Boolean(installPrompt)}
          onInstallPwa={handleInstallPwa}
        />

        {/* Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <div className="font-semibold text-[15px] tracking-[-0.01em] leading-[1.3]">
              Nhịp Sống
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] leading-[1.35] truncate">
              {syncBadgeLabel}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {localApiConnected && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleReloadLocalApi}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                aria-label="Tải lại từ habits.json"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              </motion.button>
            )}
            <motion.button
              id="btn-theme-cycle-mobile"
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleCycleThemeMode}
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
              aria-label="Đổi chế độ giao diện"
            >
              <ThemeIcon className="w-4 h-4" strokeWidth={1.75} />
            </motion.button>
            <motion.button
              id="btn-open-settings-mobile"
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
              aria-label="Cài đặt"
            >
              <Settings className="w-4 h-4" strokeWidth={1.75} />
            </motion.button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 md:pb-12">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              variants={TAB_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={EASE_QUIET}
            >
              {activeTab === 'today' && (
                <TodayTab
                  store={store}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onToggleBooleanHabit={handleToggleBooleanHabit}
                  onIncrementCounterHabit={handleIncrementCounterHabit}
                  onResetQuitHabit={handleResetQuitHabit}
                  onToggleSkipHabit={handleToggleSkipHabit}
                  onAddHabitClick={() => {
                    setEditingHabit(null);
                    setHabitModalOpen(true);
                  }}
                  onEditHabitClick={(habit) => {
                    setEditingHabit(habit);
                    setHabitModalOpen(true);
                  }}
                  onDeleteHabit={handleDeleteHabit}
                  onAddTodoClick={(defaultDate) =>
                    setTodoModalState({ open: true, todo: null, defaultDate, defaultTime: '09:00' })
                  }
                  onQuickAddTodo={handleQuickAddTodo}
                  onToggleTodo={handleToggleTodo}
                  onEditTodoClick={(todo) =>
                    setTodoModalState({ open: true, todo, defaultDate: todo.date, defaultTime: todo.time })
                  }
                  onDeleteTodo={handleDeleteTodo}
                />
              )}

              {activeTab === 'reports' && <ReportsTab store={store} />}

              {activeTab === 'schedule' && (
                <ScheduleTab
                  store={store}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onEditHabitClick={(habit) => {
                    setEditingHabit(habit);
                    setHabitModalOpen(true);
                  }}
                  onEditTodoClick={(todo) =>
                    setTodoModalState({ open: true, todo, defaultDate: todo.date, defaultTime: todo.time })
                  }
                  onCreateTodoAtSlot={(dateStr, time) =>
                    setTodoModalState({ open: true, todo: null, defaultDate: dateStr, defaultTime: time })
                  }
                />
              )}

              {activeTab === 'timer' && (
                <TimerTab store={store} onLogMinutesToHabit={handleLogMinutesFromTimer} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Modals */}
        <AnimatePresence>
          {habitModalOpen && (
            <HabitModal
              key="habit-modal"
              initialHabit={editingHabit}
              onClose={() => {
                setHabitModalOpen(false);
                setEditingHabit(null);
              }}
              onSave={handleSaveHabit}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {todoModalState.open && (
            <TodoModal
              key="todo-modal"
              initialTodo={todoModalState.todo}
              defaultDate={todoModalState.defaultDate}
              defaultTime={todoModalState.defaultTime}
              onClose={() => setTodoModalState((prev) => ({ ...prev, open: false, todo: null }))}
              onSave={handleSaveTodo}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {settingsOpen && (
            <SettingsModal
              key="settings-modal"
              store={store}
              resolvedTheme={resolvedTheme}
              localApiConnected={localApiConnected}
              linkedFileName={linkedFileName}
              notificationPermission={notificationPermission}
              onUpdateSettings={handleUpdateSettings}
              onRequestNotificationPermission={requestNotificationPermission}
              onSendTestNotification={sendTestNotification}
              onExportJson={() => {
                downloadHabitsJson(store);
                showToast('Đã xuất tệp habits.json.');
              }}
              onImportJson={handleImportJson}
              onLinkLocalFile={handleLinkLocalFile}
              onReloadLocalApi={handleReloadLocalApi}
              onGithubPull={handleGithubPull}
              onGithubPush={handleGithubPush}
              onClose={() => setSettingsOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Flat Toast Notification */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key={toastMessage}
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={SPRING_GENTLE}
              className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 md:max-w-sm px-4 py-2.5 rounded-lg bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-medium border border-[var(--border-strong)]"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default App;
