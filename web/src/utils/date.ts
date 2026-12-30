export const WEEKDAY_LABELS_SUN_FIRST = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, day] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function shiftDate(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateStr(d);
}

/**
 * Returns the 7 dates from Sunday (CN) to Saturday (T7) containing `anchorDateStr`.
 */
export function getWeekDatesSunToSat(anchorDateStr: string): string[] {
  const d = parseLocalDate(anchorDateStr);
  const sundayOffset = -d.getDay();
  const start = new Date(d);
  start.setDate(d.getDate() + sundayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(start);
    cur.setDate(start.getDate() + i);
    return toLocalDateStr(cur);
  });
}

/**
 * Returns Monday YYYY-MM-DD for the week containing `dateStr`.
 * Matches Python `d - timedelta(days=d.weekday())` so skip quotas reset at 00:00 Monday.
 */
export function getMondayOfWeek(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toLocalDateStr(d);
}

export function formatVietnameseHeaderDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const weekday = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][d.getDay()];
  return `${weekday}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

export function formatShortDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

export function timeToMinutes(timeStr: string): number | null {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) return null;
  const [h, m] = timeStr.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function subtractMinutesFromTime(timeStr: string, leadMinutes: number): string | null {
  const mins = timeToMinutes(timeStr);
  if (mins === null) return null;
  return minutesToTime(mins - leadMinutes);
}

export function formatElapsedParts(totalSeconds: number) {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(clamped / 86400);
  const hours = Math.floor((clamped % 86400) / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  return { days, hours, minutes, seconds };
}

export function formatClockMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }
  return `${pad2(m)}:${pad2(s)}`;
}

export function getRangeDates(range: 'week' | 'month' | 'year', todayStr: string = toLocalDateStr()): string[] {
  const count = range === 'week' ? 7 : range === 'month' ? 30 : 364;
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    dates.push(shiftDate(todayStr, -i));
  }
  return dates;
}
