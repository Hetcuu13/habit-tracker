import { useMemo, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Habit, HabitStore, TodoItem } from '../types/habit';
import {
  WEEKDAY_LABELS_SUN_FIRST,
  formatShortDate,
  getWeekDatesSunToSat,
  pad2,
  shiftDate,
  subtractMinutesFromTime,
  timeToMinutes,
  toLocalDateStr,
} from '../utils/date';
import { getHabitTargetTimes, hexToRgba, isHabitScheduledOnDate } from '../utils/habits';

interface ScheduleTabProps {
  store: HabitStore;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onEditHabitClick: (habit: Habit) => void;
  onEditTodoClick: (todo: TodoItem) => void;
  onCreateTodoAtSlot: (dateStr: string, time: string) => void;
}

interface TimelineBlock {
  id: string;
  kind: 'habit' | 'todo';
  title: string;
  color: string;
  startMinutes: number;
  durationMinutes: number;
  targetTime: string;
  remindTime: string | null;
  reminderEnabled: boolean;
  habit?: Habit;
  todo?: TodoItem;
}

const HOUR_HEIGHT = 56; // px per hour (00:00 -> 23:00 = 24 * 56 = 1344px)
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function ScheduleTab({
  store,
  selectedDate,
  onSelectDate,
  onEditHabitClick,
  onEditTodoClick,
  onCreateTodoAtSlot,
}: ScheduleTabProps) {
  const [showEarlyReminders, setShowEarlyReminders] = useState(true);
  const todayStr = toLocalDateStr();
  const weekDates = useMemo(() => getWeekDatesSunToSat(selectedDate), [selectedDate]);
  const leadMinutes = store.settings.notifications.leadMinutes || 60;

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const blocksByDay = useMemo(() => {
    const map: Record<string, TimelineBlock[]> = {};
    const activeHabits = store.habits.filter((h) => !h.archived);

    for (const dateStr of weekDates) {
      const blocks: TimelineBlock[] = [];

      for (const habit of activeHabits) {
        if (!isHabitScheduledOnDate(habit, dateStr)) continue;
        const times = getHabitTargetTimes(habit);
        for (const tStr of times) {
          const startMins = timeToMinutes(tStr);
          if (startMins === null) continue;

          blocks.push({
            id: `habit-${habit.id}-${dateStr}-${tStr}`,
            kind: 'habit',
            title: habit.name,
            color: habit.color,
            startMinutes: startMins,
            durationMinutes: Math.max(25, habit.schedule.durationMinutes || 30),
            targetTime: tStr,
            remindTime: habit.schedule.reminderEnabled
              ? subtractMinutesFromTime(tStr, leadMinutes)
              : null,
            reminderEnabled: habit.schedule.reminderEnabled,
            habit,
          });
        }
      }

      for (const todo of store.todos) {
        if (todo.date !== dateStr || !todo.time) continue;
        const startMins = timeToMinutes(todo.time);
        if (startMins === null) continue;

        blocks.push({
          id: `todo-${todo.id}`,
          kind: 'todo',
          title: todo.title,
          color: '#6BA7D6',
          startMinutes: startMins,
          durationMinutes: Math.max(25, todo.durationMinutes || 30),
          targetTime: todo.time,
          remindTime: todo.reminderEnabled
            ? subtractMinutesFromTime(todo.time, leadMinutes)
            : null,
          reminderEnabled: todo.reminderEnabled,
          todo,
        });
      }

      blocks.sort((a, b) => a.startMinutes - b.startMinutes);
      map[dateStr] = blocks;
    }
    return map;
  }, [store.habits, store.todos, weekDates, leadMinutes]);

  const unscheduledCount = useMemo(
    () => store.habits.filter((h) => !h.archived && getHabitTargetTimes(h).length === 0).length,
    [store.habits]
  );

  return (
    <div className="space-y-4 animate-soft-in">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Lịch biểu tuần</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Time-blocking 00:00 – 23:00 · Tuần {formatShortDate(weekDates[0])} –{' '}
            {formatShortDate(weekDates[6])}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-toggle-early-reminders"
            type="button"
            onClick={() => setShowEarlyReminders((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-medium transition cursor-pointer ${
              showEarlyReminders
                ? 'bg-[#E8A574]/20 text-[#C97B42] dark:text-[#F0B486]'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Nhắc trước 1h</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
              className="p-2 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              className="px-3 py-1.5 rounded-xl surface-card text-xs font-medium hover:opacity-85 cursor-pointer"
            >
              Tuần này
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
              className="p-2 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {unscheduledCount > 0 && (
        <div className="text-xs text-[var(--text-secondary)] px-1">
          Gợi ý: Có {unscheduledCount} thói quen chưa đặt giờ mục tiêu. Hãy chỉnh sửa thói quen và chọn giờ để hiển thị trên lịch.
        </div>
      )}

      {/* Weekly Grid (horizontally scrollable on small phones) */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            {/* Sticky Day Header */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 z-20">
              <div className="p-2 text-[10px] font-medium text-[var(--text-secondary)] flex items-end justify-center">
                Giờ
              </div>
              {weekDates.map((dStr, idx) => {
                const isToday = dStr === todayStr;
                const dayNum = Number(dStr.split('-')[2]);
                return (
                  <div
                    key={dStr}
                    className={`py-2.5 px-1 text-center border-l border-[var(--border-subtle)] ${
                      isToday ? 'bg-[var(--accent-sage-soft)]' : ''
                    }`}
                  >
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {WEEKDAY_LABELS_SUN_FIRST[idx]}
                    </div>
                    <div
                      className={`text-sm font-bold tabular-nums mt-0.5 ${
                        isToday ? 'text-[#3C8D76] dark:text-[#7CD3B9]' : ''
                      }`}
                    >
                      {dayNum}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scrollable 00:00 - 23:00 Canvas */}
            <div className="max-h-[65vh] overflow-y-auto relative">
              <div
                className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] relative"
                style={{ height: `${24 * HOUR_HEIGHT}px` }}
              >
                {/* Time gutter */}
                <div className="relative">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="text-[11px] text-[var(--text-secondary)] tabular-nums text-right pr-2.5 -mt-2"
                      style={{ position: 'absolute', top: `${h * HOUR_HEIGHT + 6}px`, right: 0 }}
                    >
                      {pad2(h)}:00
                    </div>
                  ))}
                </div>

                {/* 7 Day Columns */}
                {weekDates.map((dStr) => {
                  const isToday = dStr === todayStr;
                  const blocks = blocksByDay[dStr] ?? [];

                  return (
                    <div
                      key={dStr}
                      className={`relative border-l border-[var(--border-subtle)] ${
                        isToday ? 'bg-[var(--accent-sage-soft)]/30' : ''
                      }`}
                    >
                      {/* Hour slot lines (click to add todo) */}
                      {HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => onCreateTodoAtSlot(dStr, `${pad2(h)}:00`)}
                          title={`Thêm việc lúc ${pad2(h)}:00 ngày ${formatShortDate(dStr)}`}
                          className="group absolute inset-x-0 border-t border-[var(--border-subtle)]/70 hover:bg-[var(--bg-surface-muted)]/60 transition text-left cursor-pointer"
                          style={{ top: `${h * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                        >
                          <span className="opacity-0 group-hover:opacity-60 inline-flex items-center gap-0.5 text-[10px] text-[var(--text-secondary)] px-1.5 py-0.5">
                            <Plus className="w-2.5 h-2.5" />
                            {pad2(h)}:00
                          </span>
                        </button>
                      ))}

                      {/* Current time indicator line */}
                      {isToday && (
                        <div
                          className="absolute inset-x-0 z-10 pointer-events-none flex items-center"
                          style={{ top: `${(nowMinutes / 60) * HOUR_HEIGHT}px` }}
                        >
                          <span className="w-2 h-2 rounded-full bg-[#E58B88] -ml-1" />
                          <span className="h-[1.5px] flex-1 bg-[#E58B88]" />
                        </div>
                      )}

                      {/* 1-hour early reminder chips */}
                      {showEarlyReminders &&
                        blocks.map((block) => {
                          if (!block.reminderEnabled || !block.remindTime) return null;
                          const remindMins = ((block.startMinutes - leadMinutes) % 1440 + 1440) % 1440;
                          const topPx = (remindMins / 60) * HOUR_HEIGHT;

                          return (
                            <div
                              key={`rem-${block.id}`}
                              className="absolute inset-x-1 z-10 pointer-events-none rounded-lg px-1.5 py-0.5 text-[10px] font-medium truncate border border-dashed border-[#E8A574]/70 bg-[#E8A574]/12 text-[#B86E37] dark:text-[#F0B486]"
                              style={{ top: `${topPx}px` }}
                              title={`Nhắc trước 1 tiếng (${block.remindTime}) cho ${block.title}`}
                            >
                              <span className="inline-flex items-center gap-1 truncate">
                                <Bell className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">
                                  {block.remindTime} · {block.title}
                                </span>
                              </span>
                            </div>
                          );
                        })}

                      {/* Scheduled Habit & Todo Blocks */}
                      {blocks.map((block) => {
                        const topPx = (block.startMinutes / 60) * HOUR_HEIGHT;
                        const heightPx = Math.max(36, (block.durationMinutes / 60) * HOUR_HEIGHT);
                        return (
                          <button
                            key={block.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (block.habit) onEditHabitClick(block.habit);
                              else if (block.todo) onEditTodoClick(block.todo);
                            }}
                            className="absolute inset-x-1 z-10 rounded-xl px-2 py-1 text-left overflow-hidden shadow-xs hover:brightness-95 transition cursor-pointer flex flex-col justify-center"
                            style={{
                              top: `${topPx}px`,
                              height: `${heightPx}px`,
                              backgroundColor: hexToRgba(block.color, 0.22),
                              borderLeft: `3px solid ${block.color}`,
                            }}
                            title={`${block.title} (${block.targetTime}, ${block.durationMinutes} phút)`}
                          >
                            <div
                              className="text-[11px] font-semibold leading-tight truncate"
                              style={{ color: block.color }}
                            >
                              {block.title}
                            </div>
                            <div className="text-[10px] leading-tight text-[var(--text-secondary)] tabular-nums truncate mt-0.5">
                              {block.targetTime} · {block.durationMinutes}p
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
