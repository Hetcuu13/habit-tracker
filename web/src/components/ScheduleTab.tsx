import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
import { getHabitTargetTimes, isHabitScheduledOnDate } from '../utils/habits';
import { EASE_QUIET } from '../utils/motion';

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
  startMinutes: number;
  durationMinutes: number;
  targetTime: string;
  remindTime: string | null;
  reminderEnabled: boolean;
  habit?: Habit;
  todo?: TodoItem;
}

const HOUR_HEIGHT = 76;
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
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] leading-[1.3]">Lịch biểu tuần</h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 tabular-nums leading-[1.45]">
            00:00 – 23:00 · Tuần {formatShortDate(weekDates[0])} – {formatShortDate(weekDates[6])}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            id="btn-toggle-early-reminders"
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowEarlyReminders((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showEarlyReminders
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Nhắc trước 1h: {showEarlyReminders ? 'Bật' : 'Ẩn'}
          </motion.button>

          <div className="flex items-center gap-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectDate(todayStr)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              Tuần này
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </motion.button>
          </div>
        </div>
      </div>

      {unscheduledCount > 0 && (
        <p className="text-xs text-[var(--text-secondary)] leading-[1.5]">
          Có {unscheduledCount} thói quen chưa đặt giờ mục tiêu. Chỉnh sửa thói quen và thêm giờ nếu muốn hiển thị trên lịch.
        </p>
      )}

      {/* Weekly Grid */}
      <div className="surface-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Sticky Day Header */}
            <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 z-20">
              <div className="p-2 text-[11px] font-medium text-[var(--text-tertiary)] flex items-end justify-center">
                Giờ
              </div>
              {weekDates.map((dStr, idx) => {
                const isToday = dStr === todayStr;
                const dayNum = Number(dStr.split('-')[2]);
                return (
                  <div
                    key={dStr}
                    className={`py-2.5 px-1 text-center border-l border-[var(--border-subtle)] ${
                      isToday ? 'bg-[var(--accent-soft)]/70' : ''
                    }`}
                  >
                    <div className="text-[11px] font-medium text-[var(--text-secondary)] leading-[1.3]">
                      {WEEKDAY_LABELS_SUN_FIRST[idx]}
                    </div>
                    <div
                      className={`text-sm font-semibold tabular-nums mt-0.5 leading-[1.3] ${
                        isToday ? 'text-[var(--accent-text)]' : ''
                      }`}
                    >
                      {dayNum}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 00:00 - 23:00 Canvas */}
            <div className="max-h-[66vh] overflow-y-auto relative">
              <div
                className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] relative"
                style={{ height: `${24 * HOUR_HEIGHT}px` }}
              >
                {/* Time gutter */}
                <div className="relative">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="text-[11px] text-[var(--text-tertiary)] tabular-nums text-right pr-2.5"
                      style={{ position: 'absolute', top: `${h * HOUR_HEIGHT + 4}px`, right: 0 }}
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
                        isToday ? 'bg-[var(--accent-soft)]/25' : ''
                      }`}
                    >
                      {/* Clickable hour slots */}
                      {HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => onCreateTodoAtSlot(dStr, `${pad2(h)}:00`)}
                          title={`Thêm việc lúc ${pad2(h)}:00 ngày ${formatShortDate(dStr)}`}
                          className="group absolute inset-x-0 border-t border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)]/60 transition-colors text-left cursor-pointer"
                          style={{ top: `${h * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                        >
                          <span className="opacity-0 group-hover:opacity-75 inline-flex items-center gap-0.5 text-[10px] text-[var(--text-secondary)] px-1.5 py-0.5 tabular-nums">
                            <Plus className="w-2.5 h-2.5" strokeWidth={1.75} />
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
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] -ml-[3px]" />
                          <span className="h-px flex-1 bg-[var(--accent)]" />
                        </div>
                      )}

                      {/* 1-hour early reminder markers (cross-midnight preserved) */}
                      <AnimatePresence initial={false}>
                        {showEarlyReminders &&
                          blocks.map((block) => {
                            if (!block.reminderEnabled || !block.remindTime) return null;
                            const remindMins = (((block.startMinutes - leadMinutes) % 1440) + 1440) % 1440;
                            const topPx = (remindMins / 60) * HOUR_HEIGHT;

                            return (
                              <motion.div
                                key={`rem-${block.id}`}
                                initial={{ opacity: 0, y: -3 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -3 }}
                                transition={EASE_QUIET}
                                className="absolute inset-x-1 z-10 pointer-events-none rounded-md px-1.5 py-0.5 text-[10px] leading-[1.35] truncate border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] tabular-nums"
                                style={{ top: `${topPx}px` }}
                                title={`Nhắc trước 1 tiếng (${block.remindTime}) cho ${block.title}`}
                              >
                                Nhắc {block.remindTime} · {block.title}
                              </motion.div>
                            );
                          })}
                      </AnimatePresence>

                      {/* Scheduled Habit & Todo Blocks */}
                      {blocks.map((block) => {
                        const topPx = (block.startMinutes / 60) * HOUR_HEIGHT + 1;
                        const heightPx = Math.max(24, (block.durationMinutes / 60) * HOUR_HEIGHT - 2);
                        const isHabit = block.kind === 'habit';

                        return (
                          <motion.button
                            key={block.id}
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (block.habit) onEditHabitClick(block.habit);
                              else if (block.todo) onEditTodoClick(block.todo);
                            }}
                            className={`absolute inset-x-1 z-10 rounded-md px-2 py-1 text-left overflow-hidden transition-colors cursor-pointer flex flex-col justify-center border ${
                              isHabit
                                ? 'bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--accent-text)] hover:border-[var(--accent)]/60'
                                : 'bg-[var(--bg-surface-muted)] border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                            }`}
                            style={{
                              top: `${topPx}px`,
                              height: `${heightPx}px`,
                            }}
                            title={`${block.title} (${block.targetTime}, ${block.durationMinutes} phút)`}
                          >
                            <div className="text-[11px] font-semibold leading-[1.3] truncate">
                              {block.title}
                            </div>
                            <div className="text-[10px] leading-[1.3] text-[var(--text-secondary)] tabular-nums truncate mt-0.5">
                              {block.targetTime} · {block.durationMinutes}p
                            </div>
                          </motion.button>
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
