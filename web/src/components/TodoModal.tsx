import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { TodoItem } from '../types/habit';
import { subtractMinutesFromTime } from '../utils/date';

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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl surface-card p-5 sm:p-6 animate-soft-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">
            {initialTodo ? 'Chỉnh sửa việc cần làm' : 'Thêm việc cần làm'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl surface-muted text-[var(--text-secondary)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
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
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm surface-muted border border-transparent focus:border-[#5FB49C] focus:outline-none"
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
                className="w-full px-3 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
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
                className="w-full px-3 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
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
              className="w-full px-3 py-2 rounded-xl text-sm surface-muted tabular-nums focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl surface-muted/70 cursor-pointer">
            <span className="flex items-center gap-2 text-xs">
              <Bell className="w-4 h-4 text-[#E8A574]" />
              <span>
                Nhắc trước 1 tiếng
                {remindPreview && (
                  <strong className="ml-1 text-[var(--text-primary)] tabular-nums">
                    ({remindPreview})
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
              type="submit"
              className="px-5 py-2.5 rounded-2xl text-sm font-semibold bg-[#5FB49C] text-white hover:opacity-95 transition cursor-pointer"
            >
              {initialTodo ? 'Lưu thay đổi' : 'Thêm việc'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
