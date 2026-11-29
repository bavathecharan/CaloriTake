import React from 'react';
import { ArrowRight, Droplets, Plus, Trash2 } from 'lucide-react';
import {
  DaySummary,
  EnergyUnit,
  FoodItem,
  LoggedEntry,
  MealType,
  MetabolicTargets,
  NavTab,
  NutritionInsight,
  SmartFoodMatch,
  UserProfile,
} from '../types/nutrition';
import {
  convertEnergy,
  formatEnergyDual,
  formatEnergyValue,
  formatEnergyWithUnit,
  GOAL_LABELS,
} from '../utils/nutritionEngine';

interface OverviewViewProps {
  profile: UserProfile;
  targets: MetabolicTargets;
  daySummary: DaySummary;
  weekSummaries: DaySummary[];
  entriesForDay: LoggedEntry[];
  insights: NutritionInsight[];
  smartMatches: SmartFoodMatch[];
  unit: EnergyUnit;
  onOpenLogModal: (meal?: MealType) => void;
  onDeleteEntry: (id: string) => void;
  onQuickLogFood: (food: FoodItem, servings: number, meal: MealType) => void;
  onAdjustWater: (deltaMl: number) => void;
  onNavigate: (tab: NavTab) => void;
}

const MEAL_ORDER: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const SEVERITY_LABEL: Record<
  NutritionInsight['severity'],
  { text: string; colorClass: string }
> = {
  action: {
    text: 'Action Required',
    colorClass: 'text-[#F59E0B] dark:text-amber-400',
  },
  optimization: {
    text: 'Optimization',
    colorClass: 'text-[#4F46E5] dark:text-indigo-400',
  },
  on_track: {
    text: 'On Track',
    colorClass: 'text-[#10B981] dark:text-emerald-400',
  },
};

export function OverviewView({
  profile,
  targets,
  daySummary,
  weekSummaries,
  entriesForDay,
  insights,
  smartMatches,
  unit,
  onOpenLogModal,
  onDeleteEntry,
  onQuickLogFood,
  onAdjustWater,
  onNavigate,
}: OverviewViewProps) {
  const remainingKj = targets.targetKj - daySummary.totalKj;
  const isOver = remainingKj < 0;
  const consumedPct =
    targets.targetKj > 0
      ? Math.min(100, Math.round((daySummary.totalKj / targets.targetKj) * 100))
      : 0;

  const loggedDays = weekSummaries.filter((d) => d.entryCount > 0);
  const avgWeekKj =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((sum, d) => sum + d.totalKj, 0) / loggedDays.length
        )
      : 0;

  const waterPct =
    targets.waterMl > 0
      ? Math.min(100, Math.round((daySummary.waterMl / targets.waterMl) * 100))
      : 0;

  const macros = [
    {
      label: 'Protein',
      current: daySummary.totalProtein,
      target: targets.proteinG,
      barColor: 'bg-[#10B981]',
      note: `${(daySummary.totalProtein / profile.weightKg).toFixed(2)} g/kg`,
    },
    {
      label: 'Carbohydrates',
      current: daySummary.totalCarbs,
      target: targets.carbsG,
      barColor: 'bg-[#4F46E5]',
      note: `${Math.round(((daySummary.totalCarbs * 16.7) / Math.max(1, daySummary.totalKj)) * 100) || 0}% of energy`,
    },
    {
      label: 'Fat',
      current: daySummary.totalFat,
      target: targets.fatG,
      barColor: 'bg-[#F59E0B]',
      note: `${Math.round(((daySummary.totalFat * 37.7) / Math.max(1, daySummary.totalKj)) * 100) || 0}% of energy`,
    },
    {
      label: 'Dietary Fiber',
      current: daySummary.totalFiber,
      target: targets.fiberG,
      barColor: 'bg-[#0F172A] dark:bg-[#F8FAFC]',
      note: `Target ${targets.fiberG} g/day`,
    },
  ];

  // Meal distribution bar segments
  const denom = Math.max(targets.targetKj, daySummary.totalKj, 1);
  const mealSegments = [
    { id: 'breakfast' as const, label: 'Breakfast', color: 'bg-[#4F46E5]' },
    { id: 'lunch' as const, label: 'Lunch', color: 'bg-[#10B981]' },
    { id: 'dinner' as const, label: 'Dinner', color: 'bg-[#0F172A] dark:bg-slate-400' },
    { id: 'snacks' as const, label: 'Snacks', color: 'bg-[#F59E0B]' },
  ];

  return (
    <div className="space-y-6">
      {/* Focal Anchor: Daily Energy Budget Card + 4-Column KPI Strip */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {GOAL_LABELS[profile.goal]} · TDEE {formatEnergyWithUnit(targets.tdeeKj, unit)}
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
                {formatEnergyValue(daySummary.totalKj, unit)}
              </span>
              <span className="text-lg font-medium text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                / {formatEnergyWithUnit(targets.targetKj, unit)}
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {formatEnergyDual(daySummary.totalKj, unit)} logged ·{' '}
              {isOver
                ? `${formatEnergyWithUnit(Math.abs(remainingKj), unit)} over daily budget`
                : `${formatEnergyWithUnit(remainingKj, unit)} remaining`}
            </div>
          </div>

          <div className="w-full lg:max-w-md space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Energy Allocation by Meal
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isOver
                    ? 'text-[#F59E0B]'
                    : 'text-[#4F46E5] dark:text-indigo-400'
                }`}
              >
                {consumedPct}%
              </span>
            </div>

            <div className="h-3 w-full bg-[#F8FAFC] dark:bg-slate-800 rounded-full overflow-hidden flex">
              {mealSegments.map((seg) => {
                const widthPct = (daySummary.mealKj[seg.id] / denom) * 100;
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={seg.id}
                    className={`${seg.color} h-full transition-all duration-200`}
                    style={{ width: `${widthPct}%` }}
                    title={`${seg.label}: ${formatEnergyWithUnit(daySummary.mealKj[seg.id], unit)}`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              {mealSegments.map((seg) => (
                <span key={seg.id}>
                  {seg.label}: {formatEnergyValue(daySummary.mealKj[seg.id], unit)} {unit}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 4-column summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800 bg-[#F8FAFC] dark:bg-slate-900/60">
          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Consumed Today
            </div>
            <div className="mt-1 text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
              {formatEnergyWithUnit(daySummary.totalKj, unit)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {daySummary.entryCount} logged items
            </div>
          </div>

          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isOver ? 'Budget Exceeded' : 'Energy Remaining'}
            </div>
            <div
              className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
                isOver
                  ? 'text-[#F59E0B]'
                  : 'text-[#4F46E5] dark:text-indigo-400'
              }`}
            >
              {isOver ? '+' : ''}
              {formatEnergyWithUnit(Math.abs(remainingKj), unit)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {targets.energyDeltaKj < 0
                ? `${formatEnergyWithUnit(Math.abs(targets.energyDeltaKj), unit)} planned deficit`
                : targets.energyDeltaKj > 0
                ? `+${formatEnergyWithUnit(targets.energyDeltaKj, unit)} planned surplus`
                : 'Maintenance parity'}
            </div>
          </div>

          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Protein Progress
            </div>
            <div className="mt-1 text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
              {daySummary.totalProtein} / {targets.proteinG} g
            </div>
            <div className="text-xs text-[#10B981] font-mono tabular-nums">
              {Math.round((daySummary.totalProtein / Math.max(1, targets.proteinG)) * 100)}% of daily target
            </div>
          </div>

          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              7-Day Average
            </div>
            <div className="mt-1 text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
              {formatEnergyWithUnit(avgWeekKj, unit)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {loggedDays.length} active days tracked
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Macro Targets + Meal Ledger */}
        <div className="xl:col-span-8 space-y-6">
          {/* Macronutrient Targets */}
          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Macronutrient & Fiber Targets
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Calibrated for {profile.weightKg} kg body weight · {GOAL_LABELS[profile.goal]}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Sodium: {daySummary.totalSodiumMg.toLocaleString()} /{' '}
                {targets.sodiumMaxMg.toLocaleString()} mg
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {macros.map((m) => {
                const pct = Math.min(
                  100,
                  Math.round((m.current / Math.max(1, m.target)) * 100)
                );
                return (
                  <div key={m.label} className="space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {m.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
                      {m.current}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        / {m.target} g
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#F8FAFC] dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${m.barColor} transition-all duration-200`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {m.note}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Meal-by-Meal Ledger */}
          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Daily Meal Ledger
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Log meals across the day or adjust entries directly
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('log')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Full Table View</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {MEAL_ORDER.map((mealGroup) => {
                const mealEntries = entriesForDay.filter(
                  (e) => e.meal === mealGroup.id
                );
                const mealKj = daySummary.mealKj[mealGroup.id];
                const mealProtein =
                  Math.round(daySummary.mealProtein[mealGroup.id] * 10) / 10;

                return (
                  <div key={mealGroup.id}>
                    <div className="px-6 py-3 bg-[#F8FAFC] dark:bg-slate-900/70 flex items-center justify-between gap-4">
                      <div className="flex items-baseline gap-3 min-w-0">
                        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                          {mealGroup.label}
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {formatEnergyWithUnit(mealKj, unit)} · {mealProtein} g protein
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLogModal(mealGroup.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 hover:bg-[#4F46E5]/10 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    {mealEntries.length === 0 ? (
                      <div className="px-6 py-3.5 text-xs text-slate-400 dark:text-slate-500">
                        No entries logged for {mealGroup.label.toLowerCase()}.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {mealEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="px-6 py-2.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                                {entry.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {entry.servings !== 1 ? `${entry.servings}× ` : ''}
                                {entry.servingLabel} · {entry.loggedAt}
                              </div>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <div className="text-right font-mono tabular-nums">
                                <div className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                                  {convertEnergy(entry.kj, unit).toLocaleString()} {unit}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {entry.protein}g P · {entry.carbs}g C · {entry.fat}g F
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id)}
                                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors"
                                aria-label={`Remove ${entry.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Personalized Insights + Smart Remaining Budget + Hydration */}
        <div className="xl:col-span-4 space-y-6">
          {/* Personalized Nutrition Insights */}
          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Goal-Tailored Insights
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
              >
                All Insights
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {insights.slice(0, 3).map((ins) => {
                const sev = SEVERITY_LABEL[ins.severity];
                return (
                  <div key={ins.id} className="p-5 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${sev.colorClass}`}>
                        {sev.text}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {ins.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                      {ins.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ins.recommendation}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Smart Remaining Budget Matches */}
          {smartMatches.length > 0 && (
            <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Fits Your Remaining Budget
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  Ranked for {formatEnergyWithUnit(Math.max(0, remainingKj), unit)} left
                </p>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {smartMatches.map((match) => (
                  <div
                    key={match.food.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {match.food.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {match.recommendedServings !== 1
                          ? `${match.recommendedServings}× `
                          : ''}
                        {match.food.servingLabel} · {formatEnergyWithUnit(match.kj, unit)} ·{' '}
                        {match.matchReason}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickLogFood(
                          match.food,
                          match.recommendedServings,
                          daySummary.mealKj.dinner === 0 ? 'dinner' : 'snacks'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      + Log
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Hydration Tracker */}
          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Hydration
                </h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {waterPct}%
              </span>
            </div>

            <div className="flex items-baseline justify-between font-mono tabular-nums">
              <span className="text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {daySummary.waterMl.toLocaleString()} mL
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Target {targets.waterMl.toLocaleString()} mL
              </span>
            </div>

            <div className="h-2 w-full bg-[#F8FAFC] dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4F46E5] transition-all duration-200"
                style={{ width: `${waterPct}%` }}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onAdjustWater(250)}
                className="flex-1 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors font-mono tabular-nums"
              >
                +250 mL
              </button>
              <button
                type="button"
                onClick={() => onAdjustWater(500)}
                className="flex-1 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors font-mono tabular-nums"
              >
                +500 mL
              </button>
              <button
                type="button"
                onClick={() => onAdjustWater(-250)}
                disabled={daySummary.waterMl <= 0}
                className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC] disabled:opacity-40 rounded-lg transition-colors font-mono tabular-nums"
              >
                -250
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
