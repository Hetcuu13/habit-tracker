import { useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import type { TodoItem } from '../types/habit';
import { subtractMinutesFromTime } from '../utils/date';
import { EASE_BACKDROP, MODAL_PANEL_VARIANTS, SPRING_GENTLE } from '../utils/motion';

interface TodoModalProps {
  initialTodo?: TodoItem | null;
  defaultDate: string;
  defaultTime?: string;
  onClose: () => void;
  onSave: (todoData: {
    id?: string;
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    reminderEnabled: boolean;
  }) => void;
}

export function TodoModal({
  initialTodo,
  defaultDate,
  defaultTime = '09:00',
  onClose,
  onSave,
}: TodoModalProps) {
  const [title, setTitle] = useState(initialTodo?.title ?? '');
  const [date, setDate] = useState(initialTodo?.date ?? defaultDate);
  const [time, setTime] = useState(initialTodo?.time ?? defaultTime);
  const [durationMinutes, setDurationMinutes] = useState(initialTodo?.durationMinutes ?? 30);
  const [reminderEnabled, setReminderEnabled] = useState(initialTodo?.reminderEnabled ?? true);

  const remindPreview = reminderEnabled && time ? subtractMinutesFromTime(time, 60) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: initialTodo?.id,
      title: title.trim(),
      date,
      time: time.trim(),
      durationMinutes: Math.max(10, durationMinutes),
      reminderEnabled: Boolean(reminderEnabled && time.trim()),
    });
    onClose();
  };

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
        aria-label={initialTodo ? 'Chỉnh sửa việc cần làm' : 'Thêm việc cần làm'}
        variants={MODAL_PANEL_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={SPRING_GENTLE}
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl surface-panel p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold leading-[1.35]">
            {initialTodo ? 'Chỉnh sửa việc cần làm' : 'Thêm việc cần làm'}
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
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nội dung công việc
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Gửi báo cáo tuần, Mua đồ..."
              className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Ngày thực hiện
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Giờ mục tiêu
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Thời lượng trên lịch (phút)
            </label>
            <input
              type="number"
              min={10}
              max={240}
              step={5}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
              className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] tabular-nums focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <span className="text-xs text-[var(--text-secondary)] leading-[1.45]">
              Nhắc trước 1 tiếng
              {remindPreview && (
                <strong className="ml-1 font-medium text-[var(--text-primary)] tabular-nums">
                  ({remindPreview})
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
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              {initialTodo ? 'Lưu thay đổi' : 'Thêm việc'}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
