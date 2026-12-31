import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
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

function QuitLiveClock({ startedAt }: { startedAt: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const startMs = Date.parse(startedAt);
  const diffSec = Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const { days, hours, minutes, seconds } = formatElapsedParts(diffSec);

  return (
    <div className="flex items-baseline gap-2.5 mt-1.5 tabular-nums">
      <span className="text-[17px] font-semibold tracking-tight text-[var(--accent-text)] leading-[1.3]">
        {days} ngày
      </span>
      <span className="text-sm font-medium text-[var(--text-primary)] leading-[1.3]">
        {pad2(hours)}:{pad2(minutes)}:{pad2(seconds)}
      </span>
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

  const buildHabits = useMemo(
    () => activeHabits.filter((h) => h.type !== 'quit'),
    [activeHabits]
  );

  const quitHabits = useMemo(
    () => activeHabits.filter((h) => h.type === 'quit'),
    [activeHabits]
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
    <div className="space-y-8">
      {/* Date header & CN-T7 strip */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] leading-[1.3]">
              {selectedDate === todayStr ? 'Hôm nay' : formatShortDate(selectedDate)}
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
              {formatVietnameseHeaderDate(selectedDate)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {selectedDate !== todayStr && (
              <button
                id="btn-jump-today"
                type="button"
                onClick={() => onSelectDate(todayStr)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] hover:opacity-85 transition-opacity cursor-pointer"
              >
                Về hôm nay
              </button>
            )}
            <button
              id="btn-prev-week"
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
              aria-label="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              id="btn-next-week"
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
              aria-label="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Flat CN - T7 calendar bar */}
        <div className="surface-panel rounded-xl p-1.5">
          <div className="grid grid-cols-7 gap-1">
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
                  className={`flex flex-col items-center py-2 px-1 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : isToday
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'hover:bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium leading-[1.3] ${
                      isSelected ? 'opacity-85' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {WEEKDAY_LABELS_SUN_FIRST[idx]}
                  </span>
                  <span className="text-sm font-semibold tabular-nums mt-0.5 leading-[1.3]">
                    {dayNum}
                  </span>
                  <span
                    className={`w-1 h-1 rounded-full mt-1 ${
                      allDone
                        ? isSelected
                          ? 'bg-[var(--accent-fg)]'
                          : 'bg-[var(--accent)]'
                        : hasActivity
                          ? isSelected
                            ? 'bg-[var(--accent-fg)]/60'
                            : 'bg-[var(--text-tertiary)]'
                          : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Plain typographic summary line (no badges, no decorative icons) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] px-0.5 tabular-nums">
          <span>
            Hoàn thành{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {completedHabitCount}/{activeHabits.length}
            </strong>{' '}
            thói quen
          </span>
          <span
            title={`Tuần tính từ Thứ Hai ${formatShortDate(skipQuota.weekStart)}. Tự động reset về ${skipQuota.limit} vào 00:00 Thứ Hai.`}
          >
            Skip tuần này:{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              còn {skipQuota.remaining}/{skipQuota.limit}
            </strong>{' '}
            <span className="hidden sm:inline text-[var(--text-tertiary)]">
              · reset 00:00 T2
            </span>
          </span>
        </div>
      </section>

      {/* To-do section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)] leading-[1.35]">
            Việc cần làm
          </h2>
          <button
            id="btn-add-todo-modal"
            type="button"
            onClick={() => onAddTodoClick(selectedDate)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Thêm có giờ nhắc</span>
          </button>
        </div>

        <div className="surface-panel rounded-xl overflow-hidden">
          <form
            onSubmit={handleQuickAddSubmit}
            className="flex items-center gap-2 px-3.5 py-2.5 border-b border-[var(--border-subtle)]"
          >
            <input
              id="input-quick-todo"
              type="text"
              value={quickTodoTitle}
              onChange={(e) => setQuickTodoTitle(e.target.value)}
              placeholder={`Thêm nhanh việc cho ngày ${formatShortDate(selectedDate)}...`}
              className="flex-1 bg-transparent text-[13.5px] leading-[1.5] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
            <button
              id="btn-quick-todo-submit"
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer shrink-0"
            >
              Thêm
            </button>
          </form>

          {dayTodos.length === 0 ? (
            <p className="text-xs text-[var(--text-tertiary)] py-4 px-4">
              Chưa có việc lẻ nào cho ngày này.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {dayTodos.map((todo) => {
                const remindAt =
                  todo.reminderEnabled && todo.time
                    ? subtractMinutesFromTime(todo.time, leadMinutes)
                    : null;
                return (
                  <li
                    key={todo.id}
                    className="group flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-surface-muted)]/50 transition-colors"
                  >
                    <button
                      id={`todo-toggle-${todo.id}`}
                      type="button"
                      onClick={() => onToggleTodo(todo.id)}
                      aria-label={todo.completed ? 'Bỏ hoàn thành' : 'Đánh dấu hoàn thành'}
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer border ${
                        todo.completed
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                          : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {todo.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-[14px] font-medium leading-[1.45] ${
                          todo.completed ? 'line-through text-[var(--text-tertiary)]' : ''
                        }`}
                      >
                        {todo.title}
                      </div>
                      {todo.time && (
                        <div className="text-xs text-[var(--text-secondary)] tabular-nums mt-0.5 leading-[1.4]">
                          {todo.time}
                          {remindAt && (
                            <span className="text-[var(--text-tertiary)]">
                              {' '}· nhắc trước 1h ({remindAt})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onEditTodoClick(todo)}
                        className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                        aria-label="Sửa việc cần làm"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTodo(todo.id)}
                        className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors cursor-pointer"
                        aria-label="Xóa việc cần làm"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Daily Habits Header */}
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)] leading-[1.35]">
            Thói quen hằng ngày
          </h2>
          <button
            id="btn-add-habit"
            type="button"
            onClick={onAddHabitClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Thêm thói quen</span>
          </button>
        </div>

        {activeHabits.length === 0 ? (
          <div className="surface-panel rounded-xl p-8 text-center">
            <p className="text-sm font-medium leading-[1.4]">Chưa có thói quen nào cho ngày này</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-[1.5]">
              Nhấn &ldquo;Thêm thói quen&rdquo; để bắt đầu theo dõi.
            </p>
          </div>
        ) : (
          <>
            {/* Group 1: Build Habits (Boolean & Counter) */}
            {buildHabits.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-tertiary)] px-0.5">
                  Xây dựng ({buildHabits.length})
                </div>

                <div className="surface-panel rounded-xl divide-y divide-[var(--border-subtle)]">
                  {buildHabits.map((habit) => {
                    const log = store.logs[selectedDate]?.[habit.id];
                    const completed = isHabitCompletedOnDate(habit, store.logs, selectedDate);
                    const skipped = Boolean(log?.skipped);
                    const streak = calculateHabitStreak(habit, store.logs, selectedDate);
                    const ratio = getHabitProgressRatio(habit, store.logs, selectedDate);
                    const targetTimes = getHabitTargetTimes(habit);

                    return (
                      <article
                        key={habit.id}
                        className={`group px-4 py-3.5 transition-colors ${
                          completed ? 'bg-[var(--accent-soft)]/45' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {/* Boolean checkbox or clean counter indicator */}
                          {habit.type === 'boolean' ? (
                            <button
                              id={`habit-bool-${habit.id}`}
                              type="button"
                              onClick={() => onToggleBooleanHabit(habit.id, selectedDate)}
                              className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer border ${
                                completed
                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                                  : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                              }`}
                              aria-label={`Đánh dấu ${habit.name}`}
                            >
                              {completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                            </button>
                          ) : (
                            <div
                              className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 border text-[10px] font-semibold tabular-nums ${
                                completed
                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                              }`}
                              aria-hidden="true"
                            >
                              {completed ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : Math.round(ratio * 100)}
                            </div>
                          )}

                          {/* Main content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3
                                  className={`text-[14.5px] font-medium leading-[1.4] ${
                                    completed && habit.type === 'boolean'
                                      ? 'text-[var(--text-secondary)]'
                                      : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  {habit.name}
                                  {skipped && (
                                    <span className="ml-2 text-xs font-normal text-[var(--text-tertiary)]">
                                      (Đã Skip)
                                    </span>
                                  )}
                                </h3>

                                {habit.hint && (
                                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
                                    {habit.hint}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[var(--text-tertiary)] tabular-nums leading-[1.4]">
                                  <span
                                    className={
                                      streak > 0
                                        ? 'text-[var(--accent-text)] font-medium'
                                        : 'text-[var(--text-secondary)]'
                                    }
                                  >
                                    Chuỗi {streak} ngày
                                  </span>

                                  {targetTimes.length > 0 && (
                                    <span>
                                      {targetTimes.map((tStr, idx) => {
                                        const remindAt = habit.schedule.reminderEnabled
                                          ? subtractMinutesFromTime(tStr, leadMinutes)
                                          : null;
                                        return (
                                          <span key={tStr}>
                                            {idx > 0 && ', '}
                                            {tStr}
                                            {remindAt && ` (nhắc ${remindAt})`}
                                          </span>
                                        );
                                      })}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Row actions */}
                              <div className="flex items-center gap-1 shrink-0">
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
                                  className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                    skipped
                                      ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {skipped ? 'Hủy Skip' : 'Skip'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onEditHabitClick(habit)}
                                  className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
                                  aria-label="Chỉnh sửa thói quen"
                                >
                                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onDeleteHabit(habit.id)}
                                  className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors cursor-pointer"
                                  aria-label="Xóa thói quen"
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              </div>
                            </div>

                            {/* Counter bar + controls */}
                            {habit.type === 'counter' && (
                              <div className="mt-3 flex flex-wrap items-center gap-3">
                                <div className="flex-1 min-w-[140px]">
                                  <div className="flex items-baseline justify-between text-xs mb-1.5 tabular-nums">
                                    <span className="font-medium text-[var(--text-primary)]">
                                      {log?.value ?? 0} / {habit.target ?? 1} {habit.unit || 'lần'}
                                    </span>
                                    <span className="text-[var(--text-tertiary)]">
                                      {Math.round(ratio * 100)}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                                      style={{ width: `${Math.round(ratio * 100)}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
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
                                    className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] disabled:opacity-35 transition-colors cursor-pointer"
                                    aria-label="Giảm tiến độ"
                                  >
                                    <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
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
                                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer tabular-nums"
                                  >
                                    <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                                    <span>
                                      {habit.step || 1} {habit.unit || ''}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Group 2: Quit Habits */}
            {quitHabits.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-tertiary)] px-0.5">
                  Từ bỏ ({quitHabits.length})
                </div>

                <div className="surface-panel rounded-xl divide-y divide-[var(--border-subtle)]">
                  {quitHabits.map((habit) => (
                    <article key={habit.id} className="px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[14.5px] font-medium leading-[1.4] text-[var(--text-primary)]">
                            {habit.name}
                          </h3>
                          {habit.hint && (
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
                              {habit.hint}
                            </p>
                          )}
                          <QuitLiveClock startedAt={habit.startedAt || habit.createdAt} />
                          <div className="text-xs text-[var(--text-tertiary)] mt-1 tabular-nums">
                            Số lần reset: {habit.resetHistory?.length ?? 0}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {confirmResetId === habit.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                id={`habit-reset-confirm-${habit.id}`}
                                type="button"
                                onClick={() => {
                                  onResetQuitHabit(habit.id);
                                  setConfirmResetId(null);
                                }}
                                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--danger)] text-white cursor-pointer"
                              >
                                Xác nhận reset
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmResetId(null)}
                                className="px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                id={`habit-reset-${habit.id}`}
                                type="button"
                                onClick={() => setConfirmResetId(habit.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>Reset</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditHabitClick(habit)}
                                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
                                aria-label="Chỉnh sửa thói quen"
                              >
                                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteHabit(habit.id)}
                                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors cursor-pointer"
                                aria-label="Xóa thói quen"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
