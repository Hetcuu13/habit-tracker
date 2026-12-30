import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Link2, Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react';
import type { Habit, HabitStore } from '../types/habit';
import { formatClockMMSS, toLocalDateStr } from '../utils/date';
import { hexToRgba } from '../utils/habits';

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

  // Keep linkedHabitId valid if habits change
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

  // Auto-log when Countdown naturally reaches 0
  useEffect(() => {
    if (mode === 'countdown' && secondsValue === 0 && !isRunning && !completionHandledRef.current) {
      completionHandledRef.current = true;
      if (linkedHabitId && countdownMinutes > 0) {
        onLogMinutesToHabit(linkedHabitId, countdownMinutes, toLocalDateStr());
      }
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('Hoàn thành phiên tập trung!', {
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

  // SVG ring geometry
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const progress =
    mode === 'countdown'
      ? countdownMinutes > 0
        ? (countdownMinutes * 60 - secondsValue) / (countdownMinutes * 60)
        : 0
      : (secondsValue % 3600) / 3600;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));
  const ringColor = linkedHabit?.color || '#5FB49C';

  const todayStr = toLocalDateStr();
  const linkedTodayValue = linkedHabit ? store.logs[todayStr]?.[linkedHabit.id]?.value ?? 0 : 0;

  return (
    <div className="space-y-6 animate-soft-in max-w-xl mx-auto">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Hẹn giờ tập trung</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Tự động cộng phút vào thói quen số lượng sau khi hoàn thành
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl surface-card" role="tablist">
          <button
            id="timer-mode-countdown"
            type="button"
            role="tab"
            aria-selected={mode === 'countdown'}
            onClick={() => switchMode('countdown')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
              mode === 'countdown'
                ? 'bg-[#5FB49C] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Đếm ngược
          </button>
          <button
            id="timer-mode-stopwatch"
            type="button"
            role="tab"
            aria-selected={mode === 'stopwatch'}
            onClick={() => switchMode('stopwatch')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
              mode === 'stopwatch'
                ? 'bg-[#5FB49C] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Bấm giờ
          </button>
        </div>
      </div>

      {/* Main Circular Timer Card */}
      <section className="surface-card rounded-3xl p-6 sm:p-8 flex flex-col items-center">
        <div className="relative w-60 h-60 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke="var(--bg-surface-muted)"
              strokeWidth="12"
            />
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xs font-medium text-[var(--text-secondary)] mb-1 inline-flex items-center gap-1">
              <TimerIcon className="w-3.5 h-3.5" style={{ color: ringColor }} />
              {mode === 'countdown' ? 'Đếm ngược' : 'Bấm giờ'}
            </span>
            <div
              id="timer-display"
              className="text-4xl sm:text-5xl font-bold tabular-nums tracking-tight"
            >
              {formatClockMMSS(secondsValue)}
            </div>
            {linkedHabit && (
              <span
                className="mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-medium max-w-[170px] truncate"
                style={{
                  backgroundColor: hexToRgba(linkedHabit.color, 0.15),
                  color: linkedHabit.color,
                }}
              >
                {linkedHabit.name}
              </span>
            )}
          </div>
        </div>

        {/* Presets for Countdown */}
        {mode === 'countdown' && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => applyPreset(mins)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium tabular-nums transition cursor-pointer ${
                  countdownMinutes === mins
                    ? 'text-white shadow-xs'
                    : 'surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={countdownMinutes === mins ? { backgroundColor: ringColor } : undefined}
              >
                {mins} phút
              </button>
            ))}

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl surface-muted text-xs text-[var(--text-secondary)]">
              <span>Tùy chỉnh:</span>
              <input
                type="number"
                min={1}
                max={240}
                value={countdownMinutes}
                onChange={(e) => applyPreset(Number(e.target.value) || 1)}
                className="w-12 bg-transparent text-center font-semibold text-[var(--text-primary)] tabular-nums focus:outline-none"
              />
              <span>p</span>
            </label>
          </div>
        )}

        {/* Playback Controls */}
        <div className="flex items-center gap-3 mt-7">
          <button
            id="btn-timer-reset"
            type="button"
            onClick={handleReset}
            className="w-12 h-12 rounded-2xl surface-muted flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
            aria-label="Đặt lại đồng hồ"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            id="btn-timer-toggle"
            type="button"
            onClick={handleToggleRun}
            className="h-12 px-8 rounded-2xl text-white font-semibold text-sm inline-flex items-center gap-2 shadow-sm hover:opacity-95 transition cursor-pointer"
            style={{ backgroundColor: ringColor }}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                <span>Bắt đầu</span>
              </>
            )}
          </button>

          <button
            id="btn-timer-save-progress"
            type="button"
            onClick={handleSaveElapsedToHabit}
            disabled={!linkedHabitId || elapsedSeconds < 10}
            title={
              !linkedHabitId
                ? 'Chọn một thói quen dạng số lượng bên dưới để lưu'
                : elapsedSeconds < 10
                  ? 'Chạy ít nhất 10 giây để lưu vào thói quen'
                  : `Cộng +${loggableMinutes} phút vào hôm nay`
            }
            className="h-12 px-4 rounded-2xl surface-muted text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition cursor-pointer"
          >
            <Check className="w-4 h-4 text-[#5FB49C]" />
            <span>Lưu +{loggableMinutes}p</span>
          </button>
        </div>
      </section>

      {/* Link to Counter Habit Card */}
      <section className="surface-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Link2 className="w-4 h-4 text-[#5FB49C]" />
          <h2 className="text-sm sm:text-base font-semibold">Liên kết với thói quen số lượng</h2>
        </div>

        {counterHabits.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Chưa có thói quen dạng <strong>Đếm số lượng</strong> nào. Hãy tạo một thói quen (ví dụ đơn vị &ldquo;phút&rdquo;) ở tab Hôm nay để tự động cộng tiến độ.
          </p>
        ) : (
          <div className="space-y-3">
            <select
              id="select-timer-habit"
              value={linkedHabitId}
              onChange={(e) => setLinkedHabitId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm surface-muted border border-transparent focus:border-[#5FB49C] focus:outline-none"
            >
              <option value="">Không liên kết thói quen</option>
              {counterHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} (mục tiêu {h.target ?? 1} {h.unit || 'lần'})
                </option>
              ))}
            </select>

            {linkedHabit && (
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] px-1">
                <span>
                  Hôm nay đã đạt:{' '}
                  <strong className="text-[var(--text-primary)] tabular-nums">
                    {linkedTodayValue} / {linkedHabit.target ?? 1} {linkedHabit.unit || 'phút'}
                  </strong>
                </span>
                <span>Tự động cộng khi đếm ngược về 00:00</span>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
