export type HabitType = 'boolean' | 'counter' | 'quit';

export type ThemeMode = 'auto' | 'system' | 'light' | 'dark';

export type TabId = 'today' | 'reports' | 'schedule' | 'timer';

export type ReportRange = 'week' | 'month' | 'year';

export interface ThemeSettings {
  mode: ThemeMode;
  lightStart: string; // HH:mm, default "06:00"
  darkStart: string;  // HH:mm, default "18:00"
}

export interface NotificationSettings {
  enabled: boolean;
  leadMinutes: number; // default 60 (1 hour before target time)
}

export interface GithubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export interface SyncSettings {
  provider: 'local' | 'file' | 'github';
  github: GithubSyncConfig;
}

export interface AppSettings {
  theme: ThemeSettings;
  notifications: NotificationSettings;
  weeklySkipLimit: number;
  sync: SyncSettings;
}

export interface HabitSchedule {
  daysOfWeek: number[]; // 0=CN, 1=T2 ... 6=T7
  targetTime: string;   // "HH:mm" or ""
  targetTimes?: string[]; // Optional multiple times e.g. ["10:30", "17:30"]
  durationMinutes: number;
  reminderEnabled: boolean;
}

export interface QuitResetRecord {
  from: string;
  resetAt: string;
  durationSeconds: number;
  note?: string;
}

export interface Habit {
  id: string;
  name: string;
  hint?: string;
  type: HabitType;
  color: string;
  target?: number;
  step?: number;
  unit?: string;
  startedAt?: string;
  resetHistory?: QuitResetRecord[];
  schedule: HabitSchedule;
  createdAt: string;
  archived: boolean;
}

export interface TodoItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or ""
  durationMinutes: number;
  reminderEnabled: boolean;
  completed: boolean;
  createdAt: string;
}

export interface HabitLogEntry {
  value: number;
  completed: boolean;
  skipped: boolean;
  updatedAt: string;
}

export interface SkipEntry {
  habitId: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface HabitStore {
  version: number;
  updatedAt: string;
  settings: AppSettings;
  habits: Habit[];
  todos: TodoItem[];
  logs: Record<string, Record<string, HabitLogEntry>>;
  skips: Record<string, SkipEntry[]>; // keyed by Monday YYYY-MM-DD
}
