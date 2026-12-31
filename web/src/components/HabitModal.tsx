import { useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit, HabitType } from '../types/habit';
import { WEEKDAY_LABELS_SUN_FIRST, subtractMinutesFromTime } from '../utils/date';
import { getHabitTargetTimes } from '../utils/habits';
import { EASE_BACKDROP, EASE_QUIET, MODAL_PANEL_VARIANTS, SPRING_GENTLE } from '../utils/motion';

interface HabitModalProps {
  initialHabit?: Habit | null;
  onClose: () => void;
  onSave: (habitData: {
    id?: string;
    name: string;
    hint?: string;
    type: HabitType;
    color: string;
    target?: number;
    step?: number;
    unit?: string;
    schedule: {
      daysOfWeek: number[];
      targetTime: string;
      targetTimes?: string[];
      durationMinutes: number;
      reminderEnabled: boolean;
    };
  }) => void;
}

export function HabitModal({ initialHabit, onClose, onSave }: HabitModalProps) {
  const existingTimes = initialHabit ? getHabitTargetTimes(initialHabit) : [];
  const [name, setName] = useState(initialHabit?.name ?? '');
  const [hint, setHint] = useState(initialHabit?.hint ?? '');
  const [type, setType] = useState<HabitType>(initialHabit?.type ?? 'boolean');
  const [target, setTarget] = useState(initialHabit?.target ?? 30);
  const [step, setStep] = useState(initialHabit?.step ?? 5);
  const [unit, setUnit] = useState(initialHabit?.unit ?? 'phút');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    initialHabit?.schedule.daysOfWeek ?? [0, 1, 2, 3, 4, 5, 6]
  );
  const [targetTime, setTargetTime] = useState(existingTimes[0] ?? (initialHabit ? '' : '20:00'));
  const [secondTime, setSecondTime] = useState(existingTimes[1] ?? '');
  const [durationMinutes, setDurationMinutes] = useState(
    initialHabit?.schedule.durationMinutes ?? 30
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    initialHabit?.schedule.reminderEnabled ?? true
  );

  const toggleDay = (dayIdx: number) => {
    setDaysOfWeek((prev) => {
      if (prev.includes(dayIdx)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIdx) : prev;
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const allTimes = Array.from(
      new Set([targetTime.trim(), secondTime.trim()].filter(Boolean))
    );
    onSave({
      id: initialHabit?.id,
      name: name.trim(),
      hint: hint.trim() || undefined,
      type,
      color: initialHabit?.color ?? '#2F6F5E',
      target: type === 'counter' ? Math.max(1, target) : undefined,
      step: type === 'counter' ? Math.max(1, step) : undefined,
      unit: type === 'counter' ? unit.trim() || 'lần' : undefined,
      schedule: {
        daysOfWeek,
        targetTime: allTimes[0] ?? '',
        targetTimes: allTimes.length > 0 ? allTimes : undefined,
        durationMinutes: Math.max(10, durationMinutes),
        reminderEnabled: Boolean(reminderEnabled && allTimes.length > 0),
      },
    });
    onClose();
  };

  const activeTimes = Array.from(new Set([targetTime.trim(), secondTime.trim()].filter(Boolean)));
  const remindPreviews =
    reminderEnabled && activeTimes.length > 0
      ? activeTimes.map((t) => subtractMinutesFromTime(t, 60)).filter(Boolean)
      : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={EASE_BACKDROP}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={initialHabit ? 'Chỉnh sửa thói quen' : 'Thêm thói quen mới'}
        variants={MODAL_PANEL_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={SPRING_GENTLE}
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl surface-panel p-5 sm:p-6 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold leading-[1.35]">
            {initialHabit ? 'Chỉnh sửa thói quen' : 'Thêm thói quen mới'}
          </h2>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </motion.button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div>
            <label
              htmlFor="habit-name-input"
              className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Tên thói quen
            </label>
            <input
              id="habit-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Uống nước, Ngủ đúng giờ..."
              className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {/* Type */}
          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Loại theo dõi
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'boolean', label: 'Tích 1/1', desc: 'Hoàn thành ngày' },
                  { id: 'counter', label: 'Số lượng', desc: 'Đếm phút / lần' },
                  { id: 'quit', label: 'Từ bỏ', desc: 'Đếm thời gian thực' },
                ] as const
              ).map((opt) => (
                <motion.button
                  key={opt.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setType(opt.id)}
                  className={`p-2.5 rounded-lg text-left border transition-colors cursor-pointer ${
                    type === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]'
                  }`}
                >
                  <div className="text-xs font-semibold leading-[1.35]">{opt.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-[1.35]">
                    {opt.desc}
                  </div>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Counter fields */}
          <AnimatePresence initial={false}>
            {type === 'counter' && (
              <motion.div
                key="counter-fields"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={EASE_QUIET}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-3 gap-2.5 pt-0.5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Mục tiêu
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={target}
                      onChange={(e) => setTarget(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Bước cộng
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={step}
                      onChange={(e) => setStep(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Đơn vị
                    </label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="cốc, phút..."
                      className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Days of Week */}
          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Lặp lại các ngày trong tuần
            </span>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_LABELS_SUN_FIRST.map((label, idx) => {
                const selected = daysOfWeek.includes(idx);
                return (
                  <motion.button
                    key={label}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => toggleDay(idx)}
                    className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]'
                    }`}
                  >
                    {label}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Short hint */}
          <div>
            <label
              htmlFor="habit-hint-input"
              className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Gợi ý ngắn (tùy chọn)
            </label>
            <input
              id="habit-hint-input"
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Ví dụ: Ngủ trước 01:00, dậy trước 09:00"
              className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {/* Schedule & 1-hour Reminder */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Giờ mục tiêu 1
              </label>
              <input
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Giờ mục tiêu 2
              </label>
              <input
                type="time"
                value={secondTime}
                onChange={(e) => setSecondTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Thời lượng (p)
              </label>
              <input
                type="number"
                min={10}
                max={240}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                className="w-full px-2.5 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <span className="text-xs text-[var(--text-secondary)] leading-[1.45]">
              Tự động cảnh báo trước 1 tiếng
              {remindPreviews.length > 0 && (
                <strong className="ml-1 font-medium text-[var(--text-primary)] tabular-nums">
                  ({remindPreviews.join(', ')})
                </strong>
              )}
            </span>
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Hủy
            </button>
            <motion.button
              id="btn-save-habit"
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              {initialHabit ? 'Lưu thay đổi' : 'Tạo thói quen'}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
