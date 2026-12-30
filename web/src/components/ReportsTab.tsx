import { useMemo, useState } from 'react';
import { Award, CheckCircle2, FastForward, Flame } from 'lucide-react';
import type { Habit, HabitStore, ReportRange } from '../types/habit';
import { formatShortDate, parseLocalDate, toLocalDateStr } from '../utils/date';
import {
  calculateHabitStreak,
  computeHabitRangeCompletion,
  computeRangeStats,
  getHabitProgressRatio,
  hexToRgba,
} from '../utils/habits';

interface ReportsTabProps {
  store: HabitStore;
}

const RANGE_OPTIONS: { id: ReportRange; label: string }[] = [
  { id: 'week', label: 'Tuần' },
  { id: 'month', label: 'Tháng' },
  { id: 'year', label: 'Năm' },
];

function HabitHeatmapGrid({
  dates,
  color,
  range,
  getIntensity,
  getTooltip,
}: {
  dates: string[];
  color: string;
  range: ReportRange;
  getIntensity: (dateStr: string) => { level: number; skipped?: boolean };
  getTooltip: (dateStr: string) => string;
}) {
  if (range === 'year') {
    // Arrange into GitHub-style vertical columns (7 rows Sun..Sat x 52 weeks)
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
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex gap-1">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {week.map((dateStr, dIdx) => {
                if (!dateStr) {
                  return <div key={`empty-${wIdx}-${dIdx}`} className="w-3 h-3 rounded-[4px]" />;
                }
                const { level, skipped } = getIntensity(dateStr);
                const bg = skipped
                  ? 'rgba(232, 165, 116, 0.45)'
                  : level <= 0
                    ? 'var(--bg-surface-muted)'
                    : hexToRgba(color, 0.25 + Math.min(1, level) * 0.75);
                return (
                  <div
                    key={dateStr}
                    title={getTooltip(dateStr)}
                    className="w-3 h-3 rounded-[4px] transition-transform hover:scale-125"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Week (7 larger cells) or Month (30 cells in crisp grid)
  const gridCols = range === 'week' ? 'grid-cols-7 gap-2' : 'grid-cols-10 sm:grid-cols-15 gap-1.5';

  return (
    <div className={`grid ${gridCols}`}>
      {dates.map((dateStr) => {
        const { level, skipped } = getIntensity(dateStr);
        const bg = skipped
          ? 'rgba(232, 165, 116, 0.45)'
          : level <= 0
            ? 'var(--bg-surface-muted)'
            : hexToRgba(color, 0.25 + Math.min(1, level) * 0.75);

        return (
          <div
            key={dateStr}
            title={getTooltip(dateStr)}
            className={`rounded-xl flex flex-col items-center justify-center transition-transform hover:scale-105 ${
              range === 'week' ? 'h-12 sm:h-14' : 'aspect-square'
            }`}
            style={{ backgroundColor: bg }}
          >
            {range === 'week' && (
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  level >= 0.7 ? 'text-white' : 'text-[var(--text-secondary)]'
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

  const rangeLabel = range === 'week' ? '7 ngày qua' : range === 'month' ? '30 ngày qua' : '364 ngày qua';

  return (
    <div className="space-y-6 animate-soft-in">
      {/* Header + Range switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Báo cáo</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Biểu đồ nhiệt theo màu từng thói quen · {rangeLabel}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl surface-card" role="tablist" aria-label="Bộ lọc thời gian">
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
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#5FB49C] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary metric row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card rounded-3xl p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <Award className="w-4 h-4 text-[#5FB49C]" />
            <span>Tỷ lệ hoàn thành</span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums mt-2 text-[#3C8D76] dark:text-[#7CD3B9]">
            {overview.completionRate}%
          </div>
        </div>

        <div className="surface-card rounded-3xl p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <CheckCircle2 className="w-4 h-4 text-[#6BA7D6]" />
            <span>Lượt hoàn thành</span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums mt-2">
            {overview.totalCompleted}
          </div>
        </div>

        <div className="surface-card rounded-3xl p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <FastForward className="w-4 h-4 text-[#E8A574]" />
            <span>Ngày Skip</span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums mt-2">
            {overview.totalSkipped}
          </div>
        </div>
      </div>

      {/* Aggregate Heatmap */}
      <section className="surface-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-sm sm:text-base font-semibold">Tổng quan tất cả thói quen</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Độ đậm thể hiện tỷ lệ hoàn thành trong mỗi ngày
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <span>Ít</span>
            {[0, 0.35, 0.65, 1].map((lvl) => (
              <span
                key={lvl}
                className="w-3 h-3 rounded-[4px]"
                style={{
                  backgroundColor:
                    lvl === 0 ? 'var(--bg-surface-muted)' : hexToRgba('#5FB49C', 0.25 + lvl * 0.75),
                }}
              />
            ))}
            <span>Nhiều</span>
          </div>
        </div>

        <HabitHeatmapGrid
          dates={overview.dates}
          color="#5FB49C"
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

      {/* Per-habit individual colored heatmaps */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold px-1">Chi tiết từng thói quen</h2>
        {activeHabits.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center text-sm text-[var(--text-secondary)]">
            Chưa có thói quen nào để hiển thị báo cáo.
          </div>
        ) : (
          activeHabits.map((habit: Habit) => {
            const stat = computeHabitRangeCompletion(habit, store.logs, overview.dates);
            const streak = calculateHabitStreak(habit, store.logs, todayStr);

            return (
              <article key={habit.id} className="surface-card rounded-3xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: habit.color }}
                    />
                    <h3 className="font-semibold text-sm sm:text-base">{habit.name}</h3>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] tabular-nums">
                      <Flame className="w-3.5 h-3.5 text-[#E88B5A]" />
                      {streak} ngày
                    </span>
                    <span
                      className="font-semibold px-2.5 py-0.5 rounded-full tabular-nums"
                      style={{
                        backgroundColor: hexToRgba(habit.color, 0.16),
                        color: habit.color,
                      }}
                    >
                      {stat.rate}% ({stat.completed}/{stat.scheduled})
                    </span>
                  </div>
                </div>

                <HabitHeatmapGrid
                  dates={overview.dates}
                  color={habit.color}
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
          })
        )}
      </section>
    </div>
  );
}
