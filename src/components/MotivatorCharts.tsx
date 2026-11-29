import React, { useMemo, useState } from 'react';
import { Flame, Target } from 'lucide-react';
import { addDaysISO } from '../data/foodDatabase';
import {
  EnergyUnit,
  LoggedEntry,
  MetabolicTargets,
  ProgressCheckIn,
  UserProfile,
} from '../types/nutrition';
import { formatEnergyWithUnit, GOAL_LABELS } from '../utils/nutritionEngine';

interface GoalProgressChartProps {
  profile: UserProfile;
  targets: MetabolicTargets;
  progressLogs: ProgressCheckIn[];
  startWeightKg: number;
  unit: EnergyUnit;
  adherencePct: number;
}

export function GoalProgressChart({
  profile,
  targets,
  progressLogs,
  startWeightKg,
  unit,
  adherencePct,
}: GoalProgressChartProps) {
  const sortedLogs = useMemo(
    () => [...progressLogs].sort((a, b) => a.date.localeCompare(b.date)),
    [progressLogs]
  );

  const currentWeight =
    sortedLogs.length > 0
      ? sortedLogs[sortedLogs.length - 1].weightKg
      : profile.weightKg;

  const plannedDelta = profile.targetWeightKg - startWeightKg;
  const achievedDelta = currentWeight - startWeightKg;
  let weightGoalPct = 0;
  if (Math.abs(plannedDelta) < 0.2) {
    weightGoalPct =
      Math.abs(currentWeight - profile.targetWeightKg) <= 0.5 ? 100 : 60;
  } else {
    weightGoalPct = Math.max(
      0,
      Math.min(100, Math.round((achievedDelta / plannedDelta) * 100))
    );
  }

  const remainingKg =
    Math.round(Math.abs(profile.targetWeightKg - currentWeight) * 10) / 10;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (weightGoalPct / 100) * circumference;

  const milestones = [
    { label: '25%', threshold: 25 },
    { label: '50%', threshold: 50 },
    { label: '75%', threshold: 75 },
    { label: 'Goal', threshold: 100 },
  ];

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Goal Progress Chart
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {GOAL_LABELS[profile.goal]} · Target {formatEnergyWithUnit(targets.targetKj, unit)}/day
          </p>
        </div>
        <Target className="h-4 w-4 text-[#4F46E5] dark:text-indigo-400 shrink-0 mt-0.5" />
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 128 128"
            className="h-32 w-32 -rotate-90"
            role="img"
            aria-label={`Goal completion ${weightGoalPct}%`}
          >
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="10"
            />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={weightGoalPct >= 100 ? '#10B981' : '#4F46E5'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
              {weightGoalPct}%
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              to goal
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-4">
          <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="font-sans text-slate-500 dark:text-slate-400">
                Start
              </div>
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                {startWeightKg.toFixed(1)} kg
              </div>
            </div>
            <div>
              <div className="font-sans text-slate-500 dark:text-slate-400">
                Current
              </div>
              <div className="text-sm font-semibold text-[#4F46E5] dark:text-indigo-400 mt-0.5">
                {currentWeight.toFixed(1)} kg
              </div>
            </div>
            <div>
              <div className="font-sans text-slate-500 dark:text-slate-400">
                Target
              </div>
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                {profile.targetWeightKg.toFixed(1)} kg
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                {remainingKg === 0
                  ? 'Target weight reached'
                  : `${remainingKg.toFixed(1)} kg remaining to target`}
              </span>
              <span className="font-mono tabular-nums text-[#10B981]">
                {adherencePct}% 7-day adherence
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {milestones.map((m) => {
                const reached = weightGoalPct >= m.threshold;
                return (
                  <div key={m.label} className="space-y-1">
                    <div
                      className={`h-2 rounded-sm transition-colors ${
                        reached
                          ? 'bg-[#10B981]'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                      }`}
                    />
                    <div
                      className={`text-[11px] font-mono tabular-nums text-center ${
                        reached
                          ? 'text-[#10B981] font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {m.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface StreakChartProps {
  entries: LoggedEntry[];
  targets: MetabolicTargets;
  todayISO: string;
  unit: EnergyUnit;
  days?: number;
}

export function StreakChart({
  entries,
  targets,
  todayISO,
  unit,
  days = 21,
}: StreakChartProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const dailyTotals = useMemo(() => {
    const map: Record<string, { kj: number; protein: number; count: number }> = {};
    for (const e of entries) {
      if (!map[e.date]) {
        map[e.date] = { kj: 0, protein: 0, count: 0 };
      }
      map[e.date].kj += e.kj;
      map[e.date].protein += e.protein;
      map[e.date].count += 1;
    }
    return map;
  }, [entries]);

  const calendarWindow = useMemo(() => {
    return Array.from({ length: days }, (_, idx) => {
      const date = addDaysISO(todayISO, idx - (days - 1));
      const stat = dailyTotals[date] ?? { kj: 0, protein: 0, count: 0 };
      const onTarget =
        stat.count > 0 &&
        stat.kj >= targets.targetKj * 0.8 &&
        stat.kj <= targets.targetKj * 1.12;
      return {
        date,
        kj: Math.round(stat.kj),
        protein: Math.round(stat.protein * 10) / 10,
        count: stat.count,
        onTarget,
      };
    });
  }, [days, todayISO, dailyTotals, targets.targetKj]);

  const { currentStreak, bestStreak, activeCount } = useMemo(() => {
    let current = 0;
    for (let i = 0; i < 90; i++) {
      const d = addDaysISO(todayISO, -i);
      const hasLog = (dailyTotals[d]?.count ?? 0) > 0;
      if (hasLog) {
        current++;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }

    let best = 0;
    let run = 0;
    let active = 0;
    for (const day of calendarWindow) {
      if (day.count > 0) {
        active++;
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    best = Math.max(best, current);

    return { currentStreak: current, bestStreak: best, activeCount: active };
  }, [calendarWindow, dailyTotals, todayISO]);

  const nextMilestone =
    currentStreak < 3 ? 3 : currentStreak < 7 ? 7 : currentStreak < 14 ? 14 : 30;
  const milestonePct = Math.min(
    100,
    Math.round((currentStreak / nextMilestone) * 100)
  );

  const activeHover =
    calendarWindow.find((d) => d.date === hoveredDay) ??
    calendarWindow[calendarWindow.length - 1];

  const maxKj = Math.max(
    targets.targetKj * 1.15,
    ...calendarWindow.map((d) => d.kj),
    1000
  );

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#F59E0B]" />
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {days}-Day Consistency & Streak Chart
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daily logging streak and target adherence across the last {days} days
          </p>
        </div>

        <div className="flex items-center gap-5 font-mono tabular-nums text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 font-sans">
              Current Streak:{' '}
            </span>
            <span className="font-bold text-[#4F46E5] dark:text-indigo-400">
              {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 font-sans">
              Best:{' '}
            </span>
            <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              {bestStreak}d
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Bar Streak Timeline */}
      <div className="space-y-2">
        <div className="flex items-end gap-1.5 h-28 pt-2">
          {calendarWindow.map((day) => {
            const heightPct =
              day.count === 0
                ? 8
                : Math.max(18, Math.min(100, Math.round((day.kj / maxKj) * 100)));
            const isHovered = hoveredDay === day.date;
            const isToday = day.date === todayISO;
            return (
              <button
                key={day.date}
                type="button"
                onMouseEnter={() => setHoveredDay(day.date)}
                onFocus={() => setHoveredDay(day.date)}
                onMouseLeave={() => setHoveredDay(null)}
                aria-label={`${day.date}: ${
                  day.count > 0
                    ? `${formatEnergyWithUnit(day.kj, unit)}, ${day.protein} g protein`
                    : 'No entries'
                }`}
                className="flex-1 h-full flex flex-col justify-end items-center group focus-visible:outline-none"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t transition-all duration-150 ${
                    day.count === 0
                      ? 'bg-slate-200 dark:bg-slate-800 group-hover:bg-slate-300 dark:group-hover:bg-slate-700'
                      : day.onTarget
                      ? 'bg-[#10B981] group-hover:bg-emerald-600'
                      : 'bg-[#4F46E5] group-hover:bg-indigo-700'
                  } ${
                    isHovered || isToday
                      ? 'ring-2 ring-[#0F172A]/25 dark:ring-[#F8FAFC]/40'
                      : ''
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
          <span>{calendarWindow[0]?.date.slice(5)}</span>
          <span className="truncate px-2">
            {activeHover
              ? `${activeHover.date}: ${
                  activeHover.count > 0
                    ? `${formatEnergyWithUnit(activeHover.kj, unit)} · ${
                        activeHover.protein
                      }g P${activeHover.onTarget ? ' · On target' : ''}`
                    : 'No entries logged'
                }`
              : ''}
          </span>
          <span>Today</span>
        </div>
      </div>

      {/* Streak Milestone Motivator Bar */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-300">
            Next streak milestone:{' '}
            <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              {nextMilestone}-day streak
            </span>
          </span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {activeCount}/{days} active days ({milestonePct}% to {nextMilestone}d)
          </span>
        </div>
        <div className="h-2 w-full bg-[#F8FAFC] dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#F59E0B] transition-all duration-300"
            style={{ width: `${milestonePct}%` }}
          />
        </div>
      </div>
    </section>
  );
}
