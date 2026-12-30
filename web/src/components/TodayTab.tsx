import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FastForward,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { Habit, HabitStore, TodoItem } from '../types/habit';
import {
  WEEKDAY_LABELS_SUN_FIRST,
  formatElapsedParts,
  formatShortDate,
  formatVietnameseHeaderDate,
  getWeekDatesSunToSat,
  pad2,
  shiftDate,
  subtractMinutesFromTime,
  toLocalDateStr,
} from '../utils/date';
import {
  calculateHabitStreak,
  getHabitProgressRatio,
  getHabitTargetTimes,
  getWeeklySkipQuota,
  hexToRgba,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../utils/habits';

interface TodayTabProps {
  store: HabitStore;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onToggleBooleanHabit: (habitId: string, dateStr: string) => void;
  onIncrementCounterHabit: (habitId: string, dateStr: string, delta: number) => void;
  onResetQuitHabit: (habitId: string) => void;
  onToggleSkipHabit: (habitId: string, dateStr: string) => void;
  onAddHabitClick: () => void;
  onEditHabitClick: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onAddTodoClick: (defaultDate: string) => void;
  onQuickAddTodo: (title: string, dateStr: string) => void;
  onToggleTodo: (todoId: string) => void;
  onEditTodoClick: (todo: TodoItem) => void;
  onDeleteTodo: (todoId: string) => void;
}

function QuitLiveCounter({ startedAt, color }: { startedAt: string; color: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const startMs = Date.parse(startedAt);
  const diffSec = Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const { days, hours, minutes, seconds } = formatElapsedParts(diffSec);

  const units = [
    { label: 'Ngày', value: String(days) },
    { label: 'Giờ', value: pad2(hours) },
    { label: 'Phút', value: pad2(minutes) },
    { label: 'Giây', value: pad2(seconds) },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 mt-3">
      {units.map((u) => (
        <div
          key={u.label}
          className="rounded-xl py-2 px-2 text-center"
          style={{ backgroundColor: hexToRgba(color, 0.12) }}
        >
          <div className="text-lg sm:text-xl font-bold tabular-nums leading-tight" style={{ color }}>
            {u.value}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{u.label}</div>
        </div>
      ))}
    </div>
  );
}

export function TodayTab({
  store,
  selectedDate,
  onSelectDate,
  onToggleBooleanHabit,
  onIncrementCounterHabit,
  onResetQuitHabit,
  onToggleSkipHabit,
  onAddHabitClick,
  onEditHabitClick,
  onDeleteHabit,
  onAddTodoClick,
  onQuickAddTodo,
  onToggleTodo,
  onEditTodoClick,
  onDeleteTodo,
}: TodayTabProps) {
  const todayStr = toLocalDateStr();
  const weekDates = useMemo(() => getWeekDatesSunToSat(selectedDate), [selectedDate]);
  const skipQuota = useMemo(() => getWeeklySkipQuota(store, selectedDate), [store, selectedDate]);
  const leadMinutes = store.settings.notifications.leadMinutes || 60;

  const [quickTodoTitle, setQuickTodoTitle] = useState('');
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);

  const activeHabits = useMemo(
    () => store.habits.filter((h) => !h.archived && isHabitScheduledOnDate(h, selectedDate)),
    [store.habits, selectedDate]
  );

  const dayTodos = useMemo(
    () =>
      store.todos
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return (a.time || '99:99').localeCompare(b.time || '99:99');
        }),
    [store.todos, selectedDate]
  );

  const completedHabitCount = activeHabits.filter((h) =>
    isHabitCompletedOnDate(h, store.logs, selectedDate)
  ).length;

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTodoTitle.trim();
    if (!trimmed) return;
    onQuickAddTodo(trimmed, selectedDate);
    setQuickTodoTitle('');
  };

  return (
    <div className="space-y-6 animate-soft-in">
      {/* Top date header & weekly CN - T7 strip */}
      <section className="surface-card rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {selectedDate === todayStr ? 'Hôm nay' : formatShortDate(selectedDate)}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
              {formatVietnameseHeaderDate(selectedDate)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {selectedDate !== todayStr && (
              <button
                id="btn-jump-today"
                type="button"
                onClick={() => onSelectDate(todayStr)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--accent-sage-soft)] text-[#3C8D76] dark:text-[#7CD3B9] hover:opacity-90 transition cursor-pointer"
              >
                Về hôm nay
              </button>
            )}
            <button
              id="btn-prev-week"
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
              className="p-2 rounded-xl surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
              aria-label="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              id="btn-next-week"
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
              className="p-2 rounded-xl surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
              aria-label="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CN - T7 weekday strip */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDates.map((dStr, idx) => {
            const isSelected = dStr === selectedDate;
            const isToday = dStr === todayStr;
            const dayNum = Number(dStr.split('-')[2]);

            const scheduledForDay = store.habits.filter(
              (h) => !h.archived && isHabitScheduledOnDate(h, dStr)
            );
            const doneForDay = scheduledForDay.filter((h) =>
              isHabitCompletedOnDate(h, store.logs, dStr)
            ).length;
            const hasActivity = doneForDay > 0;
            const allDone = scheduledForDay.length > 0 && doneForDay === scheduledForDay.length;

            return (
              <button
                key={dStr}
                id={`day-pill-${dStr}`}
                type="button"
                onClick={() => onSelectDate(dStr)}
                className={`flex flex-col items-center py-2.5 px-1 rounded-2xl transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#5FB49C] text-white shadow-sm'
                    : isToday
                      ? 'bg-[var(--accent-sage-soft)] text-[#3C8D76] dark:text-[#7CD3B9]'
                      : 'hover:bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                }`}
              >
                <span
                  className={`text-[11px] font-medium ${
                    isSelected ? 'text-white/85' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {WEEKDAY_LABELS_SUN_FIRST[idx]}
                </span>
                <span className="text-sm sm:text-base font-semibold tabular-nums mt-1">
                  {dayNum}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1.5 transition ${
                    allDone
                      ? isSelected
                        ? 'bg-white'
                        : 'bg-[#5FB49C]'
                      : hasActivity
                        ? isSelected
                          ? 'bg-white/70'
                          : 'bg-[#E8A574]'
                        : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Weekly Skip quota & daily summary strip */}
        <div className="mt-4 pt-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Sparkles className="w-4 h-4 text-[#5FB49C]" />
            <span>
              Hoàn thành{' '}
              <strong className="text-[var(--text-primary)] tabular-nums">
                {completedHabitCount}/{activeHabits.length}
              </strong>{' '}
              thói quen
            </span>
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full surface-muted text-[var(--text-secondary)]"
            title={`Tuần tính từ Thứ Hai ${formatShortDate(skipQuota.weekStart)}. Tự động reset về ${skipQuota.limit} vào 00:00 Thứ Hai.`}
          >
            <FastForward className="w-3.5 h-3.5 text-[#E8A574]" />
            <span>
              Skip còn lại:{' '}
              <strong className="text-[var(--text-primary)] tabular-nums">
                {skipQuota.remaining}/{skipQuota.limit}
              </strong>{' '}
              <span className="hidden sm:inline">(reset 00:00 T2)</span>
            </span>
          </div>
        </div>
      </section>

      {/* To-do section */}
      <section className="surface-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Việc cần làm</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Các đầu việc lẻ cho ngày {formatShortDate(selectedDate)}
            </p>
          </div>
          <button
            id="btn-add-todo-modal"
            type="button"
            onClick={() => onAddTodoClick(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium surface-muted hover:opacity-85 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm giờ nhắc</span>
          </button>
        </div>

        <form onSubmit={handleQuickAddSubmit} className="flex gap-2 mb-3">
          <input
            id="input-quick-todo"
            type="text"
            value={quickTodoTitle}
            onChange={(e) => setQuickTodoTitle(e.target.value)}
            placeholder="Thêm nhanh việc cần làm..."
            className="flex-1 px-3.5 py-2.5 rounded-2xl text-sm surface-muted border border-transparent focus:border-[#5FB49C] focus:outline-none transition"
          />
          <button
            id="btn-quick-todo-submit"
            type="submit"
            className="px-4 py-2.5 rounded-2xl text-sm font-medium bg-[#5FB49C] text-white hover:opacity-95 transition cursor-pointer shrink-0"
          >
            Thêm
          </button>
        </form>

        {dayTodos.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-3 text-center">
            Chưa có việc lẻ nào trong ngày này.
          </p>
        ) : (
          <ul className="space-y-2">
            {dayTodos.map((todo) => {
              const remindAt =
                todo.reminderEnabled && todo.time
                  ? subtractMinutesFromTime(todo.time, leadMinutes)
                  : null;
              return (
                <li
                  key={todo.id}
                  className="group flex items-center gap-3 p-3 rounded-2xl surface-muted/60 hover:bg-[var(--bg-surface-muted)] transition"
                >
                  <button
                    id={`todo-toggle-${todo.id}`}
                    type="button"
                    onClick={() => onToggleTodo(todo.id)}
                    aria-label={todo.completed ? 'Bỏ hoàn thành' : 'Đánh dấu hoàn thành'}
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer border ${
                      todo.completed
                        ? 'bg-[#5FB49C] border-[#5FB49C] text-white'
                        : 'border-[var(--text-secondary)]/40 hover:border-[#5FB49C]'
                    }`}
                  >
                    {todo.completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        todo.completed ? 'line-through text-[var(--text-secondary)]' : ''
                      }`}
                    >
                      {todo.title}
                    </div>
                    {todo.time && (
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        <span className="tabular-nums font-medium">{todo.time}</span>
                        {remindAt && (
                          <span className="inline-flex items-center gap-1 text-[#D18B54] dark:text-[#E8A574]">
                            <Bell className="w-3 h-3" />
                            Nhắc trước 1h ({remindAt})
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      onClick={() => onEditTodoClick(todo)}
                      className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition cursor-pointer"
                      aria-label="Sửa việc cần làm"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTodo(todo.id)}
                      className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[#D96B68] hover:bg-[var(--bg-surface)] transition cursor-pointer"
                      aria-label="Xóa việc cần làm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Daily Habits section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Thói quen hằng ngày</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Hỗ trợ tích hoàn thành (1/1), đếm số lượng và từ bỏ thói quen xấu
            </p>
          </div>
          <button
            id="btn-add-habit"
            type="button"
            onClick={onAddHabitClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-medium bg-[#5FB49C] text-white hover:opacity-95 transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm thói quen</span>
          </button>
        </div>

        {activeHabits.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center">
            <p className="text-sm font-medium">Chưa có thói quen nào cho ngày này</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Nhấn &ldquo;Thêm thói quen&rdquo; hoặc nhờ AI Antigravity thêm trực tiếp qua MCP.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {activeHabits.map((habit) => {
              const log = store.logs[selectedDate]?.[habit.id];
              const completed = isHabitCompletedOnDate(habit, store.logs, selectedDate);
              const skipped = Boolean(log?.skipped);
              const streak = calculateHabitStreak(habit, store.logs, selectedDate);
              const ratio = getHabitProgressRatio(habit, store.logs, selectedDate);
              const targetTimes = getHabitTargetTimes(habit);

              const typeBadge =
                habit.type === 'boolean'
                  ? 'Tích 1/1'
                  : habit.type === 'counter'
                    ? 'Đếm số lượng'
                    : 'Từ bỏ thói quen xấu';

              return (
                <article
                  key={habit.id}
                  className="surface-card rounded-3xl p-4 sm:p-5 transition-all"
                  style={{
                    backgroundColor: completed
                      ? hexToRgba(habit.color, 0.08)
                      : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Leading color dot / boolean quick check */}
                      {habit.type === 'boolean' ? (
                        <button
                          id={`habit-bool-${habit.id}`}
                          type="button"
                          onClick={() => onToggleBooleanHabit(habit.id, selectedDate)}
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all cursor-pointer mt-0.5"
                          style={{
                            backgroundColor: completed
                              ? habit.color
                              : hexToRgba(habit.color, 0.16),
                            color: completed ? '#FFFFFF' : habit.color,
                          }}
                          aria-label={`Đánh dấu ${habit.name}`}
                        >
                          <Check className="w-5 h-5" strokeWidth={2.7} />
                        </button>
                      ) : (
                        <div
                          className="w-3.5 h-11 rounded-full shrink-0 mt-0.5"
                          style={{ backgroundColor: habit.color }}
                        />
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-[15px] sm:text-base leading-snug">
                            {habit.name}
                          </h3>
                          <span
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: hexToRgba(habit.color, 0.15),
                              color: habit.color,
                            }}
                          >
                            {typeBadge}
                          </span>
                          {skipped && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E8A574]/20 text-[#C97B42] dark:text-[#F0B486]">
                              Đã Skip
                            </span>
                          )}
                        </div>

                        {habit.hint && (
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {habit.hint}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] tabular-nums">
                            <Flame
                              className="w-3.5 h-3.5"
                              style={{ color: streak > 0 ? '#E88B5A' : undefined }}
                            />
                            {streak} ngày liên tiếp
                          </span>

                          {targetTimes.length > 0 && (
                            <span className="inline-flex flex-wrap items-center gap-1.5 tabular-nums">
                              <Bell className="w-3.5 h-3.5 opacity-75 shrink-0" />
                              {targetTimes.map((tStr, idx) => {
                                const remindAt = habit.schedule.reminderEnabled
                                  ? subtractMinutesFromTime(tStr, leadMinutes)
                                  : null;
                                return (
                                  <span key={tStr}>
                                    {idx > 0 && ' · '}
                                    {tStr}
                                    {remindAt && (
                                      <span className="opacity-75"> (nhắc {remindAt})</span>
                                    )}
                                  </span>
                                );
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card actions: Skip + Edit + Delete */}
                    <div className="flex items-center gap-1 shrink-0">
                      {habit.type !== 'quit' && (
                        <button
                          id={`habit-skip-${habit.id}`}
                          type="button"
                          onClick={() => onToggleSkipHabit(habit.id, selectedDate)}
                          disabled={!skipped && skipQuota.remaining <= 0}
                          title={
                            skipped
                              ? 'Hoàn tác lượt Skip này'
                              : skipQuota.remaining > 0
                                ? `Dùng 1 lượt Skip bảo toàn chuỗi (còn ${skipQuota.remaining}/${skipQuota.limit})`
                                : 'Đã hết 3 lượt Skip trong tuần này'
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            skipped
                              ? 'bg-[#E8A574]/20 text-[#C97B42] dark:text-[#F0B486]'
                              : 'surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {skipped ? (
                            <>
                              <Undo2 className="w-3.5 h-3.5" />
                              <span>Hủy Skip</span>
                            </>
                          ) : (
                            <>
                              <FastForward className="w-3.5 h-3.5" />
                              <span>Skip</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onEditHabitClick(habit)}
                        className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
                        aria-label="Chỉnh sửa thói quen"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteHabit(habit.id)}
                        className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[#D96B68] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
                        aria-label="Xóa thói quen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Counter progress bar & +/- buttons */}
                  {habit.type === 'counter' && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <span className="font-semibold tabular-nums">
                          {log?.value ?? 0} / {habit.target ?? 1} {habit.unit || 'lần'}
                        </span>
                        <span className="text-[var(--text-secondary)] tabular-nums">
                          {Math.round(ratio * 100)}%
                        </span>
                      </div>

                      <div className="h-2.5 w-full rounded-full surface-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.round(ratio * 100)}%`,
                            backgroundColor: habit.color,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 mt-3">
                        <button
                          id={`habit-dec-${habit.id}`}
                          type="button"
                          onClick={() =>
                            onIncrementCounterHabit(
                              habit.id,
                              selectedDate,
                              -(habit.step || 1)
                            )
                          }
                          disabled={(log?.value ?? 0) <= 0}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-xl surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 transition cursor-pointer"
                          aria-label="Giảm tiến độ"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          id={`habit-inc-${habit.id}`}
                          type="button"
                          onClick={() =>
                            onIncrementCounterHabit(
                              habit.id,
                              selectedDate,
                              habit.step || 1
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold text-white hover:opacity-95 transition cursor-pointer shadow-xs"
                          style={{ backgroundColor: habit.color }}
                        >
                          <Plus className="w-4 h-4" />
                          <span className="tabular-nums">
                            +{habit.step || 1} {habit.unit || ''}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quit real-time clock & Reset button */}
                  {habit.type === 'quit' && (
                    <div>
                      <QuitLiveCounter
                        startedAt={habit.startedAt || habit.createdAt}
                        color={habit.color}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
                        <span className="text-[var(--text-secondary)]">
                          Đã reset: <strong className="tabular-nums">{habit.resetHistory?.length ?? 0}</strong> lần
                        </span>

                        {confirmResetId === habit.id ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[#D96B68] inline-flex items-center gap-1 font-medium">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Xác nhận reset?
                            </span>
                            <button
                              id={`habit-reset-confirm-${habit.id}`}
                              type="button"
                              onClick={() => {
                                onResetQuitHabit(habit.id);
                                setConfirmResetId(null);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-[#D96B68] text-white font-medium cursor-pointer"
                            >
                              Reset ngay
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResetId(null)}
                              className="px-2.5 py-1 rounded-xl surface-muted text-[var(--text-secondary)] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            id={`habit-reset-${habit.id}`}
                            type="button"
                            onClick={() => setConfirmResetId(habit.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl surface-muted text-[var(--text-secondary)] hover:text-[#D96B68] transition font-medium cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset bộ đếm</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
