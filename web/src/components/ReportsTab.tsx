import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit, HabitStore, ReportRange } from '../types/habit';
import { formatShortDate, parseLocalDate, toLocalDateStr } from '../utils/date';
import {
  calculateHabitStreak,
  computeHabitRangeCompletion,
  computeRangeStats,
  getHabitProgressRatio,
} from '../utils/habits';
import { EASE_QUIET, SPRING_SNAPPY } from '../utils/motion';

interface ReportsTabProps {
  store: HabitStore;
}

const RANGE_OPTIONS: { id: ReportRange; label: string }[] = [
  { id: 'week', label: 'Tuần' },
  { id: 'month', label: 'Tháng' },
  { id: 'year', label: 'Năm' },
];

function cellBackgroundStyle(level: number, skipped?: boolean): React.CSSProperties {
  if (skipped) {
    return {
      backgroundColor: 'var(--bg-surface-muted)',
      backgroundImage:
        'repeating-linear-gradient(-45deg, transparent, transparent 2px, var(--border-strong) 2px, var(--border-strong) 3px)',
    };
  }
  if (level <= 0) {
    return { backgroundColor: 'var(--bg-surface-muted)' };
  }
  const opacity = level >= 0.99 ? 1 : level >= 0.65 ? 0.72 : level >= 0.35 ? 0.48 : 0.28;
  return {
    backgroundColor: 'var(--accent)',
    opacity,
  };
}

function ContributionHeatmap({
  dates,
  range,
  getIntensity,
  getTooltip,
}: {
  dates: string[];
  range: ReportRange;
  getIntensity: (dateStr: string) => { level: number; skipped?: boolean };
  getTooltip: (dateStr: string) => string;
}) {
  if (range === 'year') {
    const firstDayOfWeek = parseLocalDate(dates[0]).getDay();
    const padded: (string | null)[] = [
      ...Array.from({ length: firstDayOfWeek }, () => null),
      ...dates,
    ];
    const weeks: (string | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      weeks.push(padded.slice(i, i + 7));
    }

    return (
      <div className="overflow-x-auto pb-1.5">
        <div className="inline-flex gap-1">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {week.map((dateStr, dIdx) => {
                if (!dateStr) {
                  return <div key={`empty-${wIdx}-${dIdx}`} className="w-3 h-3 rounded-[3px]" />;
                }
                const { level, skipped } = getIntensity(dateStr);
                return (
                  <div
                    key={dateStr}
                    title={getTooltip(dateStr)}
                    className="w-3 h-3 rounded-[3px]"
                    style={cellBackgroundStyle(level, skipped)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const gridCols = range === 'week' ? 'grid-cols-7 gap-1.5' : 'grid-cols-10 sm:grid-cols-15 gap-1.5';

  return (
    <div className={`grid ${gridCols}`}>
      {dates.map((dateStr) => {
        const { level, skipped } = getIntensity(dateStr);
        return (
          <div
            key={dateStr}
            title={getTooltip(dateStr)}
            className={`rounded-md flex items-center justify-center ${
              range === 'week' ? 'h-11' : 'aspect-square'
            }`}
            style={cellBackgroundStyle(level, skipped)}
          >
            {range === 'week' && (
              <span
                className={`text-[11px] font-medium tabular-nums ${
                  level >= 0.65 && !skipped
                    ? 'text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {formatShortDate(dateStr)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ReportsTab({ store }: ReportsTabProps) {
  const [range, setRange] = useState<ReportRange>('month');
  const todayStr = toLocalDateStr();
  const activeHabits = useMemo(() => store.habits.filter((h) => !h.archived), [store.habits]);

  const overview = useMemo(
    () => computeRangeStats(activeHabits, store.logs, range, todayStr),
    [activeHabits, store.logs, range, todayStr]
  );

  const rangeLabel =
    range === 'week' ? '7 ngày qua' : range === 'month' ? '30 ngày qua' : '364 ngày qua';

  return (
    <div className="space-y-7">
      {/* Header + Motion Segmented Range Filter */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] leading-[1.3]">Báo cáo</h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 leading-[1.45]">
            Tiến độ hoàn thành · {rangeLabel}
          </p>
        </div>

        <div
          className="inline-flex p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          role="tablist"
          aria-label="Bộ lọc thời gian"
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                id={`report-range-${opt.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRange(opt.id)}
                className={`relative px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="report-range-active"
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

      {/* Animated range content */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={range}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={EASE_QUIET}
          className="space-y-7"
        >
          {/* Single flat 3-column summary bar */}
          <section className="surface-panel rounded-xl grid grid-cols-3 divide-x divide-[var(--border-subtle)]">
            <div className="p-4">
              <div className="text-xs text-[var(--text-secondary)] leading-[1.4]">Tỷ lệ hoàn thành</div>
              <div className="text-2xl font-semibold tabular-nums mt-1.5 text-[var(--accent-text)] leading-[1.2]">
                {overview.completionRate}%
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-[var(--text-secondary)] leading-[1.4]">Lượt hoàn thành</div>
              <div className="text-2xl font-semibold tabular-nums mt-1.5 leading-[1.2]">
                {overview.totalCompleted}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-[var(--text-secondary)] leading-[1.4]">Ngày Skip</div>
              <div className="text-2xl font-semibold tabular-nums mt-1.5 leading-[1.2]">
                {overview.totalSkipped}
              </div>
            </div>
          </section>

          {/* Aggregate Heatmap */}
          <section className="surface-panel rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold leading-[1.35]">Tổng quan tất cả thói quen</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-[1.4]">
                  Độ đậm thể hiện tỷ lệ hoàn thành mỗi ngày
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-tertiary)]">
                <span>Ít</span>
                {[0, 0.35, 0.65, 1].map((lvl) => (
                  <span
                    key={lvl}
                    className="w-2.5 h-2.5 rounded-[2px]"
                    style={cellBackgroundStyle(lvl)}
                  />
                ))}
                <span>Nhiều</span>
              </div>
            </div>

            <ContributionHeatmap
              dates={overview.dates}
              range={range}
              getIntensity={(dateStr) => {
                if (activeHabits.length === 0) return { level: 0 };
                const total = activeHabits.reduce(
                  (acc, h) => acc + getHabitProgressRatio(h, store.logs, dateStr),
                  0
                );
                return { level: total / activeHabits.length };
              }}
              getTooltip={(dateStr) => {
                if (activeHabits.length === 0) return `${dateStr}: Chưa có dữ liệu`;
                const pct = Math.round(
                  (activeHabits.reduce(
                    (acc, h) => acc + getHabitProgressRatio(h, store.logs, dateStr),
                    0
                  ) /
                    activeHabits.length) *
                    100
                );
                return `${formatShortDate(dateStr)} (${dateStr}): ${pct}% hoàn thành`;
              }}
            />
          </section>

          {/* Per-habit heatmaps */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold leading-[1.35]">Chi tiết từng thói quen</h2>
            {activeHabits.length === 0 ? (
              <div className="surface-panel rounded-xl p-8 text-center text-xs text-[var(--text-secondary)]">
                Chưa có thói quen nào để hiển thị báo cáo.
              </div>
            ) : (
              <div className="surface-panel rounded-xl divide-y divide-[var(--border-subtle)]">
                {activeHabits.map((habit: Habit) => {
                  const stat = computeHabitRangeCompletion(habit, store.logs, overview.dates);
                  const streak = calculateHabitStreak(habit, store.logs, todayStr);

                  return (
                    <article key={habit.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-medium text-[14.5px] leading-[1.4]">{habit.name}</h3>
                        <div className="flex items-center gap-3 text-xs tabular-nums">
                          <span className="text-[var(--text-secondary)]">Chuỗi {streak} ngày</span>
                          <span className="font-semibold text-[var(--accent-text)]">
                            {stat.rate}% ({stat.completed}/{stat.scheduled})
                          </span>
                        </div>
                      </div>

                      <ContributionHeatmap
                        dates={overview.dates}
                        range={range}
                        getIntensity={(dateStr) => {
                          const entry = store.logs[dateStr]?.[habit.id];
                          if (entry?.skipped) return { level: 0, skipped: true };
                          return { level: getHabitProgressRatio(habit, store.logs, dateStr) };
                        }}
                        getTooltip={(dateStr) => {
                          const entry = store.logs[dateStr]?.[habit.id];
                          if (entry?.skipped) return `${formatShortDate(dateStr)}: Đã Skip (bảo toàn chuỗi)`;
                          if (habit.type === 'counter') {
                            return `${formatShortDate(dateStr)}: ${entry?.value ?? 0}/${habit.target ?? 1} ${habit.unit || ''}`;
                          }
                          const pct = Math.round(getHabitProgressRatio(habit, store.logs, dateStr) * 100);
                          return `${formatShortDate(dateStr)}: ${pct >= 100 ? 'Hoàn thành' : 'Chưa hoàn thành'}`;
                        }}
                      />
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
