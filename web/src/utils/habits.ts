import type { Habit, HabitLogEntry, HabitStore, ReportRange } from '../types/habit';
import { getMondayOfWeek, getRangeDates, parseLocalDate, shiftDate, toLocalDateStr } from './date';

export const PASTEL_PALETTE = [
  { name: 'Bạc hà dịu', hex: '#5FB49C' },
  { name: 'Xanh trời pastel', hex: '#6BA7D6' },
  { name: 'Cam đào ấm', hex: '#E8A574' },
  { name: 'Hồng san hô', hex: '#E58B88' },
  { name: 'Vàng mật ong', hex: '#DFBE6F' },
  { name: 'Xanh ngọc nhạt', hex: '#5AA8B0' },
  { name: 'Xanh ô liu', hex: '#88B378' },
  { name: 'Đất nung nhẹ', hex: '#C98F7B' },
] as const;

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(95, 180, 156, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getHabitTargetTimes(habit: Habit): string[] {
  const list =
    habit.schedule?.targetTimes && habit.schedule.targetTimes.length > 0
      ? habit.schedule.targetTimes
      : habit.schedule?.targetTime
        ? [habit.schedule.targetTime]
        : [];
  return Array.from(new Set(list.map((t) => t.trim()).filter(Boolean)));
}

export function isHabitScheduledOnDate(habit: Habit, dateStr: string): boolean {
  const days = habit.schedule?.daysOfWeek;
  if (!days || days.length === 0) return true;
  const d = parseLocalDate(dateStr);
  return days.includes(d.getDay());
}

export function isHabitCompletedOnDate(
  habit: Habit,
  logs: HabitStore['logs'],
  dateStr: string
): boolean {
  if (habit.type === 'quit') {
    const createdDate = habit.createdAt ? toLocalDateStr(new Date(habit.createdAt)) : dateStr;
    const today = toLocalDateStr();
    if (dateStr < createdDate || dateStr > today) return false;
    const resets = habit.resetHistory ?? [];
    const relapsedThatDay = resets.some((r) => toLocalDateStr(new Date(r.resetAt)) === dateStr);
    return !relapsedThatDay;
  }

  const entry = logs[dateStr]?.[habit.id];
  if (!entry) return false;
  if (habit.type === 'counter') {
    const target = Math.max(1, habit.target ?? 1);
    return entry.completed || entry.value >= target;
  }
  return entry.completed || entry.value >= 1;
}

export function getHabitProgressRatio(
  habit: Habit,
  logs: HabitStore['logs'],
  dateStr: string
): number {
  if (habit.type === 'quit') {
    return isHabitCompletedOnDate(habit, logs, dateStr) ? 1 : 0;
  }
  const entry = logs[dateStr]?.[habit.id];
  if (!entry) return 0;
  if (habit.type === 'counter') {
    const target = Math.max(1, habit.target ?? 1);
    return Math.min(1, Math.max(0, entry.value / target));
  }
  return entry.completed || entry.value >= 1 ? 1 : 0;
}

export function calculateHabitStreak(
  habit: Habit,
  logs: HabitStore['logs'],
  refDateStr: string = toLocalDateStr()
): number {
  if (habit.type === 'quit') {
    const startMs = Date.parse(habit.startedAt || habit.createdAt || new Date().toISOString());
    if (Number.isNaN(startMs)) return 0;
    return Math.max(0, Math.floor((Date.now() - startMs) / 86400000));
  }

  const todayEntry: HabitLogEntry | undefined = logs[refDateStr]?.[habit.id];
  const todayDone = isHabitCompletedOnDate(habit, logs, refDateStr);
  const todaySkipped = Boolean(todayEntry?.skipped);

  let cursor = todayDone || todaySkipped ? refDateStr : shiftDate(refDateStr, -1);
  let streak = 0;

  for (let i = 0; i < 3650; i++) {
    const entry = logs[cursor]?.[habit.id];
    if (isHabitCompletedOnDate(habit, logs, cursor)) {
      streak += 1;
    } else if (entry?.skipped) {
      // Skip preserves the streak without incrementing
    } else if (!isHabitScheduledOnDate(habit, cursor)) {
      // Unscheduled day does not break streak
    } else {
      break;
    }
    cursor = shiftDate(cursor, -1);
  }

  return streak;
}

export function getWeeklySkipQuota(store: HabitStore, dateStr: string = toLocalDateStr()) {
  const weekStart = getMondayOfWeek(dateStr);
  const limit = store.settings.weeklySkipLimit || 3;
  const entries = store.skips[weekStart] ?? [];
  const used = entries.length;
  return {
    weekStart,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    entries,
  };
}

export function computeRangeStats(
  habits: Habit[],
  logs: HabitStore['logs'],
  range: ReportRange,
  todayStr: string = toLocalDateStr()
) {
  const dates = getRangeDates(range, todayStr);
  const activeHabits = habits.filter((h) => !h.archived);

  let totalScheduled = 0;
  let totalCompleted = 0;
  let totalSkipped = 0;

  for (const habit of activeHabits) {
    for (const dateStr of dates) {
      if (!isHabitScheduledOnDate(habit, dateStr)) continue;
      if (habit.type === 'quit') {
        const createdDate = habit.createdAt ? toLocalDateStr(new Date(habit.createdAt)) : dateStr;
        if (dateStr < createdDate) continue;
        totalScheduled += 1;
        if (isHabitCompletedOnDate(habit, logs, dateStr)) {
          totalCompleted += 1;
        }
      } else {
        const entry = logs[dateStr]?.[habit.id];
        if (entry?.skipped) {
          totalSkipped += 1;
          continue;
        }
        totalScheduled += 1;
        if (isHabitCompletedOnDate(habit, logs, dateStr)) {
          totalCompleted += 1;
        }
      }
    }
  }

  const completionRate = totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;

  return {
    dates,
    totalScheduled,
    totalCompleted,
    totalSkipped,
    completionRate,
  };
}

export function computeHabitRangeCompletion(
  habit: Habit,
  logs: HabitStore['logs'],
  dates: string[]
) {
  let scheduled = 0;
  let completed = 0;
  let skipped = 0;

  for (const dateStr of dates) {
    if (!isHabitScheduledOnDate(habit, dateStr)) continue;
    if (habit.type === 'quit') {
      const createdDate = habit.createdAt ? toLocalDateStr(new Date(habit.createdAt)) : dateStr;
      if (dateStr < createdDate) continue;
      scheduled += 1;
      if (isHabitCompletedOnDate(habit, logs, dateStr)) completed += 1;
    } else {
      const entry = logs[dateStr]?.[habit.id];
      if (entry?.skipped) {
        skipped += 1;
        continue;
      }
      scheduled += 1;
      if (isHabitCompletedOnDate(habit, logs, dateStr)) completed += 1;
    }
  }

  const rate = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
  return { scheduled, completed, skipped, rate };
}
