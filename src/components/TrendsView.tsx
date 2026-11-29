import React, { useState } from 'react';
import {
  DaySummary,
  EnergyUnit,
  LoggedEntry,
  MetabolicTargets,
  ProgressCheckIn,
  UserProfile,
} from '../types/nutrition';
import {
  convertEnergy,
  formatEnergyWithUnit,
  GOAL_LABELS,
} from '../utils/nutritionEngine';
import { GoalProgressChart, StreakChart } from './MotivatorCharts';

interface TrendsViewProps {
  weekSummaries: DaySummary[];
  entries: LoggedEntry[];
  progressLogs: ProgressCheckIn[];
  startWeightKg: number;
  todayISO: string;
  targets: MetabolicTargets;
  profile: UserProfile;
  unit: EnergyUnit;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

function formatShortDay(dateISO: string): { weekday: string; label: string } {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { weekday, label };
}

export function TrendsView({
  weekSummaries,
  entries,
  progressLogs,
  startWeightKg,
  todayISO,
  targets,
  profile,
  unit,
  selectedDate,
  onSelectDate,
}: TrendsViewProps) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const loggedDays = weekSummaries.filter((d) => d.entryCount > 0);
  const adherentDays = loggedDays.filter(
    (d) =>
      d.totalKj >= targets.targetKj * 0.85 &&
      d.totalKj <= targets.targetKj * 1.12
  );
  const adherencePct =
    loggedDays.length > 0
      ? Math.round((adherentDays.length / loggedDays.length) * 100)
      : 0;
  const avgKj =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((s, d) => s + d.totalKj, 0) / loggedDays.length
        )
      : 0;
  const avgProtein =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((s, d) => s + d.totalProtein, 0) / loggedDays.length) *
            10
        ) / 10
      : 0;
  const avgFiber =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((s, d) => s + d.totalFiber, 0) / loggedDays.length) *
            10
        ) / 10
      : 0;

  const avgDeltaFromTdee = avgKj - targets.tdeeKj;
  const estWeeklyKg =
    loggedDays.length > 0
      ? Math.round(((avgDeltaFromTdee * 7) / 32200) * 100) / 100
      : 0;

  // Chart dimensions
  const chartW = 760;
  const chartH = 260;
  const padL = 58;
  const padR = 24;
  const padT = 24;
  const padB = 42;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxDayKj = Math.max(
    targets.tdeeKj * 1.15,
    targets.targetKj * 1.15,
    ...weekSummaries.map((d) => d.totalKj * 1.1),
    1000
  );

  const yForKj = (kj: number) =>
    padT + plotH - Math.min(1, Math.max(0, kj / maxDayKj)) * plotH;

  const targetY = yForKj(targets.targetKj);
  const tdeeY = yForKj(targets.tdeeKj);

  const activeHoverDay =
    weekSummaries.find((d) => d.date === hoveredDate) ??
    weekSummaries.find((d) => d.date === selectedDate) ??
    weekSummaries[weekSummaries.length - 1];

  return (
    <div className="space-y-6">
      {/* Weekly KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            7-Day Average Energy
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {formatEnergyWithUnit(avgKj, unit)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Target {formatEnergyWithUnit(targets.targetKj, unit)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            7-Day Average Protein
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {avgProtein} g
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Target {targets.proteinG} g ({(avgProtein / profile.weightKg).toFixed(2)} g/kg)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            7-Day Average Fiber
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {avgFiber} g
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Target {targets.fiberG} g/day
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Observed Weekly Pace
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {estWeeklyKg > 0 ? '+' : ''}
            {estWeeklyKg} kg / wk
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {GOAL_LABELS[profile.goal]}
          </div>
        </div>
      </div>

      {/* 7-Day Energy Intake SVG Chart */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              7-Day Energy Intake vs Target & TDEE
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any day bar to inspect or edit that day&apos;s entries
            </p>
          </div>
          {activeHoverDay && (
            <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatShortDay(activeHoverDay.date).label}:{' '}
              <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                {formatEnergyWithUnit(activeHoverDay.totalKj, unit)}
              </span>{' '}
              · {activeHoverDay.totalProtein}g P
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[540px] h-auto select-none"
            role="img"
            aria-label="7-day energy intake bar chart"
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const valKj = maxDayKj * ratio;
              const y = padT + plotH - ratio * plotH;
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
                  >
                    {convertEnergy(valKj, unit).toLocaleString()}
                  </text>
                </g>
              );
            })}

            {/* TDEE Reference Line */}
            <line
              x1={padL}
              y1={tdeeY}
              x2={chartW - padR}
              y2={tdeeY}
              className="stroke-slate-400 dark:stroke-slate-600"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text
              x={chartW - padR}
              y={tdeeY - 5}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
            >
              TDEE {convertEnergy(targets.tdeeKj, unit).toLocaleString()} {unit}
            </text>

            {/* Target Reference Line */}
            <line
              x1={padL}
              y1={targetY}
              x2={chartW - padR}
              y2={targetY}
              stroke="#10B981"
              strokeWidth="1.75"
              strokeDasharray="6 3"
            />
            <text
              x={padL + 6}
              y={targetY - 6}
              textAnchor="start"
              className="fill-[#10B981] text-[10px] font-mono font-medium"
            >
              Target {convertEnergy(targets.targetKj, unit).toLocaleString()} {unit}
            </text>

            {/* Day Bars */}
            {weekSummaries.map((day, idx) => {
              const slotW = plotW / weekSummaries.length;
              const barW = Math.min(46, slotW * 0.56);
              const x = padL + idx * slotW + (slotW - barW) / 2;
              const barTop = yForKj(day.totalKj);
              const barH = Math.max(2, padT + plotH - barTop);
              const isSelected = day.date === selectedDate;
              const isOver = day.totalKj > targets.targetKj * 1.08;
              const { weekday, label } = formatShortDay(day.date);

              const barFillClass =
                day.entryCount === 0
                  ? 'fill-slate-200 dark:fill-slate-800'
                  : isOver
                  ? 'fill-[#F59E0B]'
                  : isSelected
                  ? 'fill-[#4F46E5]'
                  : 'fill-[#4F46E5]/75 dark:fill-indigo-400';

              return (
                <g
                  key={day.date}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredDate(day.date)}
                  onMouseLeave={() => setHoveredDate(null)}
                  onClick={() => onSelectDate(day.date)}
                >
                  <rect
                    x={x}
                    y={barTop}
                    width={barW}
                    height={barH}
                    rx="4"
                    className={barFillClass}
                    opacity={isSelected || hoveredDate === day.date ? 1 : 0.85}
                  />
                  <text
                    x={x + barW / 2}
                    y={padT + plotH + 16}
                    textAnchor="middle"
                    className={`text-[11px] font-medium ${
                      isSelected
                        ? 'fill-[#0F172A] dark:fill-[#FFFFFF] font-semibold'
                        : 'fill-slate-600 dark:fill-slate-400'
                    }`}
                  >
                    {weekday}
                  </text>
                  <text
                    x={x + barW / 2}
                    y={padT + plotH + 30}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Motivator Charts: Goal Progress & 14-Day Streak */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <GoalProgressChart
          profile={profile}
          targets={targets}
          progressLogs={progressLogs}
          startWeightKg={startWeightKg}
          unit={unit}
          adherencePct={adherencePct}
        />
        <StreakChart
          entries={entries}
          targets={targets}
          todayISO={todayISO}
          unit={unit}
          days={14}
        />
      </div>

      {/* 7-Day Adherence Table */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            7-Day Nutrient Ledger
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Date</th>
                <th className="py-3 px-4 text-right">Energy ({unit})</th>
                <th className="py-3 px-4 text-right">vs Target</th>
                <th className="py-3 px-4 text-right">Protein</th>
                <th className="py-3 px-4 text-right">Carbs</th>
                <th className="py-3 px-4 text-right">Fat</th>
                <th className="py-3 px-4 text-right">Fiber</th>
                <th className="py-3 px-6 text-right">Hydration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm font-mono tabular-nums">
              {weekSummaries.map((d) => {
                const { weekday, label } = formatShortDay(d.date);
                const diffKj = d.totalKj - targets.targetKj;
                const isSelected = d.date === selectedDate;
                return (
                  <tr
                    key={d.date}
                    onClick={() => onSelectDate(d.date)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#4F46E5]/5 dark:bg-[#4F46E5]/15'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-6 font-sans">
                      <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {weekday}, {label}
                      </span>
                      {isSelected && (
                        <span className="ml-2 text-xs font-medium text-[#4F46E5] dark:text-indigo-400">
                          Selected
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {convertEnergy(d.totalKj, unit).toLocaleString()}
                    </td>
                    <td
                      className={`py-3 px-4 text-right ${
                        d.entryCount === 0
                          ? 'text-slate-400 dark:text-slate-600'
                          : diffKj > targets.targetKj * 0.08
                          ? 'text-[#F59E0B]'
                          : Math.abs(diffKj) <= targets.targetKj * 0.08
                          ? 'text-[#10B981]'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {d.entryCount === 0
                        ? '—'
                        : `${diffKj > 0 ? '+' : ''}${convertEnergy(
                            diffKj,
                            unit
                          ).toLocaleString()}`}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">
                      {d.totalProtein} g
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">
                      {d.totalCarbs} g
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">
                      {d.totalFat} g
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-400">
                      {d.totalFiber} g
                    </td>
                    <td className="py-3 px-6 text-right text-slate-600 dark:text-slate-400">
                      {d.waterMl.toLocaleString()} mL
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
