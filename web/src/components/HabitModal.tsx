import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { Habit, HabitType } from '../types/habit';
import { WEEKDAY_LABELS_SUN_FIRST, subtractMinutesFromTime } from '../utils/date';
import { PASTEL_PALETTE, getHabitTargetTimes } from '../utils/habits';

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
  const [color, setColor] = useState(initialHabit?.color ?? PASTEL_PALETTE[0].hex);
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
      color,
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl surface-card p-5 sm:p-6 max-h-[90dvh] overflow-y-auto animate-soft-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">
            {initialHabit ? 'Chỉnh sửa thói quen' : 'Thêm thói quen mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl surface-muted text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div>
            <label htmlFor="habit-name-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Tên thói quen
            </label>
            <input
              id="habit-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Uống 2L nước, Đọc sách, Ngừng thức khuya..."
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm surface-muted border border-transparent focus:border-[#5FB49C] focus:outline-none"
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
                  { id: 'quit', label: 'Từ bỏ xấu', desc: 'Đếm thời gian thực' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={`p-2.5 rounded-2xl text-left border transition cursor-pointer ${
                    type === opt.id
                      ? 'border-[#5FB49C] bg-[var(--accent-sage-soft)]'
                      : 'border-[var(--border-subtle)] surface-muted/60'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Counter fields */}
          {type === 'counter' && (
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Mục tiêu
                </label>
                <input
                  type="number"
                  min={1}
                  value={target}
                  onChange={(e) => setTarget(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Bước cộng (+)
                </label>
                <input
                  type="number"
                  min={1}
                  value={step}
                  onChange={(e) => setStep(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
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
                  placeholder="phút, ly..."
                  className="w-full px-3 py-2 rounded-xl text-sm surface-muted focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Pastel Color Swatches */}
          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Màu pastel đại diện
            </span>
            <div className="flex flex-wrap gap-2">
              {PASTEL_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  onClick={() => setColor(swatch.hex)}
                  className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                    color === swatch.hex
                      ? 'scale-110 ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface)]'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>

          {/* Days of Week */}
          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Lặp lại các ngày trong tuần
            </span>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_LABELS_SUN_FIRST.map((label, idx) => {
                const selected = daysOfWeek.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? 'bg-[#5FB49C] text-white'
                        : 'surface-muted text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Short hint (optional) */}
          <div>
            <label htmlFor="habit-hint-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Mô tả / gợi ý ngắn (tùy chọn)
            </label>
            <input
              id="habit-hint-input"
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Ví dụ: Ngủ trước 01:00, dậy trước 09:00"
              className="w-full px-3.5 py-2 rounded-2xl text-xs surface-muted border border-transparent focus:border-[#5FB49C] focus:outline-none"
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
                className="w-full px-2.5 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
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
                className="w-full px-2.5 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Thời lượng (phút)
              </label>
              <input
                type="number"
                min={10}
                max={240}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                className="w-full px-2.5 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl surface-muted/70 cursor-pointer">
            <span className="flex items-center gap-2 text-xs">
              <Bell className="w-4 h-4 text-[#E8A574]" />
              <span>
                Tự động cảnh báo trước 1 tiếng
                {remindPreviews.length > 0 && (
                  <strong className="ml-1 text-[var(--text-primary)] tabular-nums">
                    ({remindPreviews.join(', ')})
                  </strong>
                )}
              </span>
            </span>
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#5FB49C]"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium surface-muted text-[var(--text-secondary)] cursor-pointer"
            >
              Hủy
            </button>
            <button
              id="btn-save-habit"
              type="submit"
              className="px-5 py-2.5 rounded-2xl text-sm font-semibold bg-[#5FB49C] text-white hover:opacity-95 transition cursor-pointer"
            >
              {initialHabit ? 'Lưu thay đổi' : 'Tạo thói quen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
