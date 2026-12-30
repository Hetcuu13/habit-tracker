import type { HabitStore } from '../types/habit';
import { toLocalDateStr } from '../utils/date';

const LOCAL_STORAGE_KEY = 'nhipsong_habits_store_v1';
const GITHUB_TOKEN_KEY = 'nhipsong_github_pat_local_only';

export function createDefaultStore(): HabitStore {
  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const nowIso = now.toISOString();
  const yesterdayIso = new Date(now.getTime() - 15 * 3600 * 1000).toISOString();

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
          owner: '',
          repo: '',
          branch: 'main',
          path: 'data/habits.json',
        },
      },
    },
    habits: [
      {
        id: 'habit_sample_counter',
        name: 'Đọc sách (Mẫu)',
        type: 'counter',
        color: '#5FB49C',
        target: 30,
        step: 5,
        unit: 'phút',
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '21:00',
          durationMinutes: 30,
          reminderEnabled: true,
        },
        createdAt: nowIso,
        archived: false,
      },
      {
        id: 'habit_sample_quit',
        name: 'Hạn chế lướt điện thoại khuya (Mẫu)',
        type: 'quit',
        color: '#E58B88',
        startedAt: yesterdayIso,
        resetHistory: [],
        schedule: {
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          targetTime: '22:30',
          durationMinutes: 30,
          reminderEnabled: true,
        },
        createdAt: nowIso,
        archived: false,
      },
    ],
    todos: [
      {
        id: 'todo_sample_1',
        title: 'Thêm danh sách thói quen thực tế của bạn (Mẫu)',
        date: todayStr,
        time: '10:00',
        durationMinutes: 30,
        reminderEnabled: true,
        completed: false,
        createdAt: nowIso,
      },
    ],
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
          owner: obj.settings?.sync?.github?.owner ?? '',
          repo: obj.settings?.sync?.github?.repo ?? '',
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
    return normalizeStore(JSON.parse(raw));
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
