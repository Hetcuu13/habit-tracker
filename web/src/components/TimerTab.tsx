import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit, HabitStore } from '../types/habit';
import { formatClockMMSS, toLocalDateStr } from '../utils/date';
import { EASE_QUIET, SPRING_GENTLE, SPRING_SNAPPY } from '../utils/motion';

interface TimerTabProps {
  store: HabitStore;
  onLogMinutesToHabit: (habitId: string, minutes: number, dateStr: string) => void;
}

type TimerMode = 'countdown' | 'stopwatch';

const PRESET_MINUTES = [15, 25, 45, 60];

export function TimerTab({ store, onLogMinutesToHabit }: TimerTabProps) {
  const counterHabits = useMemo(
    () => store.habits.filter((h) => !h.archived && h.type === 'counter'),
    [store.habits]
  );

  const [mode, setMode] = useState<TimerMode>('countdown');
  const [countdownMinutes, setCountdownMinutes] = useState<number>(25);
  const [secondsValue, setSecondsValue] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [linkedHabitId, setLinkedHabitId] = useState<string>(() => {
    const minuteHabit = counterHabits.find((h) =>
      (h.unit || '').toLowerCase().includes('phút')
    );
    return minuteHabit?.id ?? counterHabits[0]?.id ?? '';
  });

  useEffect(() => {
    if (linkedHabitId && !counterHabits.some((h) => h.id === linkedHabitId)) {
      setLinkedHabitId(counterHabits[0]?.id ?? '');
    } else if (!linkedHabitId && counterHabits.length > 0) {
      setLinkedHabitId(counterHabits[0].id);
    }
  }, [counterHabits, linkedHabitId]);

  const linkedHabit: Habit | undefined = useMemo(
    () => counterHabits.find((h) => h.id === linkedHabitId),
    [counterHabits, linkedHabitId]
  );

  const completionHandledRef = useRef(false);

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setSecondsValue((prev) => {
        if (mode === 'stopwatch') {
          return prev + 1;
        }
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning, mode]);

  useEffect(() => {
    if (mode === 'countdown' && secondsValue === 0 && !isRunning && !completionHandledRef.current) {
      completionHandledRef.current = true;
      if (linkedHabitId && countdownMinutes > 0) {
        onLogMinutesToHabit(linkedHabitId, countdownMinutes, toLocalDateStr());
      }
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('Hoàn thành phiên tập trung', {
            body: linkedHabit
              ? `Đã tự động cộng +${countdownMinutes} phút vào "${linkedHabit.name}".`
              : `Bạn đã hoàn thành ${countdownMinutes} phút tập trung.`,
            icon: './icon-192.png',
          });
        } catch {
          // Ignore
        }
      }
    }
  }, [mode, secondsValue, isRunning, linkedHabitId, linkedHabit, countdownMinutes, onLogMinutesToHabit]);

  const switchMode = (nextMode: TimerMode) => {
    setIsRunning(false);
    completionHandledRef.current = false;
    setMode(nextMode);
    setSecondsValue(nextMode === 'countdown' ? countdownMinutes * 60 : 0);
  };

  const applyPreset = (mins: number) => {
    const safe = Math.max(1, Math.min(240, mins));
    setIsRunning(false);
    completionHandledRef.current = false;
    setCountdownMinutes(safe);
    if (mode === 'countdown') {
      setSecondsValue(safe * 60);
    }
  };

  const handleToggleRun = () => {
    if (mode === 'countdown' && secondsValue === 0) {
      completionHandledRef.current = false;
      setSecondsValue(countdownMinutes * 60);
    }
    completionHandledRef.current = false;
    setIsRunning((v) => !v);
  };

  const handleReset = () => {
    setIsRunning(false);
    completionHandledRef.current = false;
    setSecondsValue(mode === 'countdown' ? countdownMinutes * 60 : 0);
  };

  const elapsedSeconds =
    mode === 'stopwatch' ? secondsValue : Math.max(0, countdownMinutes * 60 - secondsValue);
  const loggableMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

  const handleSaveElapsedToHabit = () => {
    if (!linkedHabitId || elapsedSeconds < 10) return;
    setIsRunning(false);
    onLogMinutesToHabit(linkedHabitId, loggableMinutes, toLocalDateStr());
    handleReset();
  };

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const progress =
    mode === 'countdown'
      ? countdownMinutes > 0
        ? (countdownMinutes * 60 - secondsValue) / (countdownMinutes * 60)
        : 0
      : (secondsValue % 3600) / 3600;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  const todayStr = toLocalDateStr();
  const linkedTodayValue = linkedHabit ? store.logs[todayStr]?.[linkedHabit.id]?.value ?? 0 : 0;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      {/* Header & Motion Segmented Mode Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] leading-[1.3]">Hẹn giờ</h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
            Tự động cộng phút vào thói quen số lượng khi hoàn thành
          </p>
        </div>

        <div
          className="inline-flex p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          role="tablist"
        >
          {(
            [
              { id: 'countdown', label: 'Đếm ngược' },
              { id: 'stopwatch', label: 'Bấm giờ' },
            ] as const
          ).map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                id={`timer-mode-${opt.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(opt.id)}
                className={`relative px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="timer-mode-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-md bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Timer & Habit Link Panel */}
      <section className="surface-panel rounded-xl divide-y divide-[var(--border-subtle)]">
        <div className="p-6 sm:p-8 flex flex-col items-center">
          <div className="relative w-56 h-56 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="6"
              />
              <motion.circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={false}
                animate={{ strokeDashoffset: dashOffset }}
                transition={SPRING_GENTLE}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                {mode === 'countdown' ? 'Đếm ngược' : 'Bấm giờ'}
              </span>
              <div
                id="timer-display"
                className="text-4xl font-semibold tabular-nums tracking-[-0.02em] mt-1 leading-[1.2]"
              >
                {formatClockMMSS(secondsValue)}
              </div>
              {linkedHabit && (
                <span className="mt-2 text-xs text-[var(--text-secondary)] max-w-[165px] truncate leading-[1.4]">
                  {linkedHabit.name}
                </span>
              )}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {mode === 'countdown' && (
              <motion.div
                key="countdown-presets"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={EASE_QUIET}
                className="flex flex-wrap items-center justify-center gap-1.5 mt-6"
              >
                {PRESET_MINUTES.map((mins) => (
                  <motion.button
                    key={mins}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => applyPreset(mins)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                      countdownMinutes === mins
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {mins} phút
                  </motion.button>
                ))}

                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <span>Tùy chỉnh</span>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={countdownMinutes}
                    onChange={(e) => applyPreset(Number(e.target.value) || 1)}
                    className="w-11 bg-transparent text-center font-medium text-[var(--text-primary)] tabular-nums focus:outline-none"
                  />
                  <span>p</span>
                </label>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Playback Controls */}
          <div className="flex items-center gap-2.5 mt-7">
            <motion.button
              id="btn-timer-reset"
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleReset}
              className="w-10 h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer"
              aria-label="Đặt lại đồng hồ"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
            </motion.button>

            <motion.button
              id="btn-timer-toggle"
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleToggleRun}
              className="h-10 px-6 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] font-medium text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" strokeWidth={1.75} />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" strokeWidth={1.75} />
                  <span>Bắt đầu</span>
                </>
              )}
            </motion.button>

            <motion.button
              id="btn-timer-save-progress"
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleSaveElapsedToHabit}
              disabled={!linkedHabitId || elapsedSeconds < 10}
              title={
                !linkedHabitId
                  ? 'Chọn một thói quen dạng số lượng bên dưới để lưu'
                  : elapsedSeconds < 10
                    ? 'Chạy ít nhất 10 giây để lưu vào thói quen'
                    : `Cộng +${loggableMinutes} phút vào hôm nay`
              }
              className="h-10 px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium inline-flex items-center gap-1.5 text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer tabular-nums"
            >
              <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={2} />
              <span>Lưu +{loggableMinutes}p</span>
            </motion.button>
          </div>
        </div>

        {/* Linked Counter Habit selector */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <label
            htmlFor="select-timer-habit"
            className="block text-xs font-semibold text-[var(--text-primary)] leading-[1.4]"
          >
            Liên kết với thói quen số lượng
          </label>

          {counterHabits.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] leading-[1.5]">
              Chưa có thói quen dạng số lượng nào. Hãy tạo ở tab Hôm nay để tự động cộng tiến độ.
            </p>
          ) : (
            <>
              <select
                id="select-timer-habit"
                value={linkedHabitId}
                onChange={(e) => setLinkedHabitId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Không liên kết thói quen</option>
                {counterHabits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (mục tiêu {h.target ?? 1} {h.unit || 'lần'})
                  </option>
                ))}
              </select>

              {linkedHabit && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] tabular-nums leading-[1.4]">
                  <span>
                    Hôm nay:{' '}
                    <strong className="font-medium text-[var(--text-primary)]">
                      {linkedTodayValue} / {linkedHabit.target ?? 1} {linkedHabit.unit || 'phút'}
                    </strong>
                  </span>
                  <span className="text-[var(--text-tertiary)]">
                    Tự động cộng khi đếm ngược về 00:00
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
