import { useCallback, useEffect, useRef, useState } from 'react';
import type { HabitStore } from '../types/habit';
import { subtractMinutesFromTime, timeToMinutes, toLocalDateStr } from '../utils/date';
import { isHabitCompletedOnDate, isHabitScheduledOnDate } from '../utils/habits';

const NOTIFIED_KEY_PREFIX = 'nhipsong_notified_';

function loadNotifiedSet(dateStr: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${NOTIFIED_KEY_PREFIX}${dateStr}`);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

function saveNotifiedSet(dateStr: string, set: Set<string>): void {
  try {
    localStorage.setItem(`${NOTIFIED_KEY_PREFIX}${dateStr}`, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore
  }
}

export function useReminders(
  store: HabitStore,
  onInAppNotify: (message: string) => void
) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const notifyCallbackRef = useRef(onInAppNotify);
  notifyCallbackRef.current = onInAppNotify;

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported' as const;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const fireNotification = useCallback((title: string, body: string) => {
    notifyCallbackRef.current(`${title} — ${body}`);
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
        });
      } catch {
        // Fallback already shown via toast
      }
    }
  }, []);

  const sendTestNotification = useCallback(() => {
    fireNotification(
      'Nhịp Sống — Nhắc trước 1 tiếng',
      'Thông báo cục bộ hoạt động tốt! Bạn sẽ được nhắc trước 60 phút so với giờ mục tiêu.'
    );
  }, [fireNotification]);

  useEffect(() => {
    if (!store.settings.notifications.enabled) return;

    const leadMinutes = store.settings.notifications.leadMinutes || 60;

    const checkReminders = () => {
      const now = new Date();
      const todayStr = toLocalDateStr(now);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const notified = loadNotifiedSet(todayStr);
      let changed = false;

      // Check habits
      for (const habit of store.habits) {
        if (habit.archived || !habit.schedule.reminderEnabled || !habit.schedule.targetTime) continue;
        if (!isHabitScheduledOnDate(habit, todayStr)) continue;
        if (habit.type !== 'quit' && isHabitCompletedOnDate(habit, store.logs, todayStr)) continue;

        const targetMins = timeToMinutes(habit.schedule.targetTime);
        if (targetMins === null) continue;
        const remindMins = targetMins - leadMinutes;
        const key = `habit:${habit.id}:${habit.schedule.targetTime}`;

        if (remindMins >= 0 && nowMins >= remindMins && nowMins < targetMins && !notified.has(key)) {
          notified.add(key);
          changed = true;
          const remindTime = subtractMinutesFromTime(habit.schedule.targetTime, leadMinutes);
          fireNotification(
            `Sắp đến giờ: ${habit.name}`,
            `Còn khoảng 1 tiếng nữa (${habit.schedule.targetTime}, nhắc lúc ${remindTime}).`
          );
        }
      }

      // Check todos for today
      for (const todo of store.todos) {
        if (todo.completed || todo.date !== todayStr || !todo.reminderEnabled || !todo.time) continue;
        const targetMins = timeToMinutes(todo.time);
        if (targetMins === null) continue;
        const remindMins = targetMins - leadMinutes;
        const key = `todo:${todo.id}:${todo.time}`;

        if (remindMins >= 0 && nowMins >= remindMins && nowMins < targetMins && !notified.has(key)) {
          notified.add(key);
          changed = true;
          fireNotification(
            `Nhắc việc cần làm: ${todo.title}`,
            `Lịch lúc ${todo.time} (cảnh báo trước ${leadMinutes} phút).`
          );
        }
      }

      if (changed) {
        saveNotifiedSet(todayStr, notified);
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(interval);
  }, [store, fireNotification]);

  return {
    permission,
    requestPermission,
    sendTestNotification,
  };
}
