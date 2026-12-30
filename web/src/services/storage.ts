import type { HabitStore } from '../types/habit';

const LOCAL_STORAGE_KEY = 'nhipsong_habits_store_v1';
const GITHUB_TOKEN_KEY = 'nhipsong_github_pat_local_only';

const OLD_SAMPLE_IDS = new Set(['habit_sample_counter', 'habit_sample_quit']);

export function createDefaultStore(): HabitStore {
  const nowIso = new Date().toISOString();

  return {
    version: 1,
    updatedAt: nowIso,
    settings: {
      theme: {
        mode: 'auto',
        lightStart: '06:00',
        darkStart: '18:00',
      },
      notifications: {
        enabled: true,
        leadMinutes: 60,
      },
      weeklySkipLimit: 3,
      sync: {
        provider: 'local',
        github: {
          owner: 'Hetcuu13',
          repo: 'habit-tracker',
          branch: 'main',
          path: 'data/habits.json',
        },
      },
    },
    habits: [
      {
        id: 'habit_drink_water',
        name: 'Uống nước',
        type: 'counter',
        color: '#6BA7D6',
        target: 8,
        step: 1,
        unit: 'cốc',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 30,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_sleep_on_time',
        name: 'Ngủ đúng giờ',
        hint: 'Ngủ trước 01:00, dậy trước 09:00',
        type: 'boolean',
        color: '#5AA8B0',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '01:00',
          targetTimes: ['01:00'],
          durationMinutes: 30,
          reminderEnabled: true,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_cook_meals',
        name: 'Tự nấu cơm ở trọ',
        hint: '2 bữa: 10:30 và 17:30',
        type: 'counter',
        color: '#E8A574',
        target: 2,
        step: 1,
        unit: 'lần',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '10:30',
          targetTimes: ['10:30', '17:30'],
          durationMinutes: 45,
          reminderEnabled: true,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_room_workout',
        name: 'Vận động trong phòng trọ',
        hint: 'Gợi ý: hít đất, gập bụng, squat, plank hoặc giãn cơ',
        type: 'counter',
        color: '#5FB49C',
        target: 20,
        step: 5,
        unit: 'phút',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 20,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_tidy_wash_dishes',
        name: 'Dọn góc ngồi / Rửa chén ngay',
        type: 'boolean',
        color: '#88B378',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 20,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_hygiene_screen_off',
        name: 'Vệ sinh cá nhân & tắt màn hình',
        hint: 'Mục tiêu 00:30 (nhắc trước 1 tiếng lúc 23:30)',
        type: 'boolean',
        color: '#DFBE6F',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '00:30',
          targetTimes: ['00:30'],
          durationMinutes: 30,
          reminderEnabled: true,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_quit_late_night',
        name: 'Bỏ thức quá 1h sáng',
        type: 'quit',
        color: '#E58B88',
        startedAt: nowIso,
        resetHistory: [],
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 30,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_quit_mindless_scroll',
        name: 'Hạn chế lướt MXH / điện thoại vô thức',
        type: 'quit',
        color: '#C98F7B',
        startedAt: nowIso,
        resetHistory: [],
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 30,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_quit_junk_food',
        name: 'Hạn chế đồ ăn nhanh / nước ngọt / trà sữa',
        type: 'quit',
        color: '#E8A574',
        startedAt: nowIso,
        resetHistory: [],
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 30,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_quit_gaming_overtime',
        name: 'Kiểm soát giờ chơi game',
        type: 'quit',
        color: '#6BA7D6',
        startedAt: nowIso,
        resetHistory: [],
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '',
          durationMinutes: 30,
          reminderEnabled: false,
        },
        createdAt: nowIso,
        archived: false,
      },
    ],
    todos: [],
    logs: {},
    skips: {},
  };
}

export function normalizeStore(raw: unknown): HabitStore {
  const base = createDefaultStore();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<HabitStore>;

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    settings: {
      theme: {
        mode: obj.settings?.theme?.mode ?? base.settings.theme.mode,
        lightStart: obj.settings?.theme?.lightStart ?? base.settings.theme.lightStart,
        darkStart: obj.settings?.theme?.darkStart ?? base.settings.theme.darkStart,
      },
      notifications: {
        enabled: obj.settings?.notifications?.enabled ?? base.settings.notifications.enabled,
        leadMinutes: obj.settings?.notifications?.leadMinutes ?? 60,
      },
      weeklySkipLimit: obj.settings?.weeklySkipLimit ?? 3,
      sync: {
        provider: obj.settings?.sync?.provider ?? 'local',
        github: {
          owner: obj.settings?.sync?.github?.owner ?? base.settings.sync.github.owner,
          repo: obj.settings?.sync?.github?.repo ?? base.settings.sync.github.repo,
          branch: obj.settings?.sync?.github?.branch ?? 'main',
          path: obj.settings?.sync?.github?.path ?? 'data/habits.json',
        },
      },
    },
    habits: Array.isArray(obj.habits) ? obj.habits : [],
    todos: Array.isArray(obj.todos) ? obj.todos : [],
    logs: obj.logs && typeof obj.logs === 'object' ? obj.logs : {},
    skips: obj.skips && typeof obj.skips === 'object' ? obj.skips : {},
  };
}

export function loadFromLocalStorage(): HabitStore | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const store = normalizeStore(JSON.parse(raw));
    // Auto-upgrade if cached localStorage only contains the old sample placeholders with no logs
    const isOnlyOldSamples =
      store.habits.length > 0 &&
      store.habits.every((h) => OLD_SAMPLE_IDS.has(h.id)) &&
      Object.keys(store.logs).length === 0;
    if (isOnlyOldSamples) {
      const fresh = createDefaultStore();
      saveToLocalStorage(fresh);
      return fresh;
    }
    return store;
  } catch {
    return null;
  }
}

export function saveToLocalStorage(store: HabitStore): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors in private browsing
  }
}

// Local Vite dev server bridge (/api/habits -> ../data/habits.json)
export async function fetchFromLocalApi(): Promise<HabitStore | null> {
  try {
    const res = await fetch('/api/habits', { cache: 'no-store' });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = await res.json();
    return normalizeStore(data);
  } catch {
    return null;
  }
}

export async function pushToLocalApi(store: HabitStore): Promise<boolean> {
  try {
    const res = await fetch('/api/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(store),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Export / Import JSON
export function downloadHabitsJson(store: HabitStore): void {
  const blob = new Blob([`${JSON.stringify(store, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'habits.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function parseImportedJsonFile(file: File): Promise<HabitStore> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.habits)) {
    throw new Error('File JSON không đúng cấu trúc habits.json (thiếu mảng habits).');
  }
  return normalizeStore(parsed);
}

// Desktop File System Access API (ideal for Google Drive Desktop / OneDrive synced folder)
export interface FileSystemFileHandleLike {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showOpenFilePicker' in window;
}

export async function pickLocalHabitsFile(): Promise<{
  handle: FileSystemFileHandleLike;
  store: HabitStore;
}> {
  const picker = (window as unknown as {
    showOpenFilePicker: (opts: unknown) => Promise<FileSystemFileHandleLike[]>;
  }).showOpenFilePicker;
  const [handle] = await picker({
    types: [
      {
        description: 'Habits JSON',
        accept: { 'application/json': ['.json'] },
      },
    ],
    multiple: false,
  });
  const file = await handle.getFile();
  const store = await parseImportedJsonFile(file);
  return { handle, store };
}

export async function writeLinkedHabitsFile(
  handle: FileSystemFileHandleLike,
  store: HabitStore
): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(`${JSON.stringify(store, null, 2)}\n`);
  await writable.close();
}

// GitHub Private Repo Sync (PAT stored strictly in localStorage, NEVER inside habits.json)
export function getSavedGithubToken(): string {
  try {
    return localStorage.getItem(GITHUB_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGithubToken(token: string): void {
  try {
    if (token.trim()) {
      localStorage.setItem(GITHUB_TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(GITHUB_TOKEN_KEY);
    }
  } catch {
    // Ignore
  }
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function pullFromGithubRepo(
  owner: string,
  repo: string,
  branch: string,
  path: string,
  token: string
): Promise<HabitStore> {
  if (!owner || !repo || !path || !token) {
    throw new Error('Vui lòng nhập đầy đủ Owner, Repo, Đường dẫn và GitHub Token.');
  }
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(
    branch || 'main'
  )}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Không thể tải từ GitHub (HTTP ${res.status}). Kiểm tra lại repo và token.`);
  }
  const payload = await res.json();
  const decoded = decodeBase64Utf8(payload.content || '');
  return normalizeStore(JSON.parse(decoded));
}

export async function pushToGithubRepo(
  owner: string,
  repo: string,
  branch: string,
  path: string,
  token: string,
  store: HabitStore
): Promise<void> {
  if (!owner || !repo || !path || !token) {
    throw new Error('Vui lòng nhập đầy đủ Owner, Repo, Đường dẫn và GitHub Token.');
  }
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  // Fetch existing file SHA if present
  let sha: string | undefined;
  const checkRes = await fetch(`${baseUrl}?ref=${encodeURIComponent(branch || 'main')}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
    cache: 'no-store',
  });
  if (checkRes.ok) {
    const existing = await checkRes.json();
    sha = existing.sha;
  }

  const content = encodeBase64Utf8(`${JSON.stringify(store, null, 2)}\n`);
  const putRes = await fetch(baseUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `sync: update habits.json (${new Date().toISOString()})`,
      content,
      branch: branch || 'main',
      ...(sha ? { sha } : {}),
    }),
  });
  if (!putRes.ok) {
    throw new Error(`Không thể đẩy lên GitHub (HTTP ${putRes.status}).`);
  }
}
