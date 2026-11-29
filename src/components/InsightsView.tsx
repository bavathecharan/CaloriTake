import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import {
  DaySummary,
  EnergyUnit,
  FoodItem,
  MealType,
  MetabolicTargets,
  NavTab,
  NutritionInsight,
  SmartFoodMatch,
  UserProfile,
} from '../types/nutrition';
import {
  formatEnergyDual,
  formatEnergyWithUnit,
  GOAL_DESCRIPTIONS,
  GOAL_LABELS,
} from '../utils/nutritionEngine';

interface InsightsViewProps {
  profile: UserProfile;
  targets: MetabolicTargets;
  daySummary: DaySummary;
  insights: NutritionInsight[];
  smartMatches: SmartFoodMatch[];
  unit: EnergyUnit;
  onQuickLogFood: (food: FoodItem, servings: number, meal: MealType) => void;
  onNavigate: (tab: NavTab) => void;
}

const SEVERITY_META: Record<
  NutritionInsight['severity'],
  { label: string; colorClass: string }
> = {
  action: {
    label: 'Action Required',
    colorClass: 'text-[#F59E0B] dark:text-amber-400',
  },
  optimization: {
    label: 'Optimization',
    colorClass: 'text-[#4F46E5] dark:text-indigo-400',
  },
  on_track: {
    label: 'On Track',
    colorClass: 'text-[#10B981] dark:text-emerald-400',
  },
};

export function InsightsView({
  profile,
  targets,
  daySummary,
  insights,
  smartMatches,
  unit,
  onQuickLogFood,
  onNavigate,
}: InsightsViewProps) {
  const remainingKj = Math.max(0, targets.targetKj - daySummary.totalKj);

  const actionCount = insights.filter((i) => i.severity === 'action').length;
  const optCount = insights.filter((i) => i.severity === 'optimization').length;
  const onTrackCount = insights.filter((i) => i.severity === 'on_track').length;

  return (
    <div className="space-y-6">
      {/* Goal Context Header */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Health Strategy · {profile.name}
          </div>
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {GOAL_LABELS[profile.goal]}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {GOAL_DESCRIPTIONS[profile.goal]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 shrink-0">
          <div className="font-mono tabular-nums">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Daily Target
            </div>
            <div className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {formatEnergyDual(targets.targetKj, unit)}
            </div>
          </div>
          <div className="font-mono tabular-nums">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Projected Pace
            </div>
            <div className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {targets.projectedWeeklyKg > 0 ? '+' : ''}
              {targets.projectedWeeklyKg} kg / week
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" />
            <span>Adjust Goal</span>
          </button>
        </div>
      </section>

      {/* Diagnostic Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs font-medium text-[#F59E0B]">Action Required</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {actionCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Immediate intake or nutrient adjustments
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400">
            Optimizations
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {optCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Opportunities to improve satiety & timing
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#10B981]">On Track</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {onTrackCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Metrics aligned with your health goal
          </div>
        </div>
      </div>

      {/* Detailed Insights List */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        <div className="px-6 py-4">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Personalized Nutrition Analysis
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Computed from today&apos;s intake, 7-day rolling averages, and your {profile.weightKg} kg biometric targets
          </p>
        </div>

        {insights.map((ins) => {
          const meta = SEVERITY_META[ins.severity];
          return (
            <div key={ins.id} className="p-6 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`font-semibold ${meta.colorClass}`}>
                  {meta.label}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  {ins.category}
                </span>
              </div>

              <h4 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {ins.title}
              </h4>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                {ins.summary}
              </p>

              <div className="pt-1 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span className="font-sans font-medium text-slate-700 dark:text-slate-200">
                    Evidence:{' '}
                  </span>
                  {ins.evidence}
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                    Next Step:{' '}
                  </span>
                  {ins.recommendation}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Remaining Budget Smart Food Suggestions */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Suggested Foods for Remaining Allowance
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {remainingKj > 0
              ? `${formatEnergyWithUnit(remainingKj, unit)} and ${Math.max(
                  0,
                  Math.round(targets.proteinG - daySummary.totalProtein)
                )} g protein remaining today`
              : 'Daily energy allowance has been reached for this date.'}
          </p>
        </div>

        {smartMatches.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Your daily energy budget is complete or nearly full—stick to zero-energy hydration for the remainder of the day.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {smartMatches.map((m) => (
              <div
                key={m.food.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {m.food.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {m.recommendedServings !== 1 ? `${m.recommendedServings}× ` : ''}
                    {m.food.servingLabel} · {formatEnergyWithUnit(m.kj, unit)} · {m.matchReason}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onQuickLogFood(m.food, m.recommendedServings, 'dinner')}
                    className="px-3 py-1.5 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-lg transition-colors whitespace-nowrap"
                  >
                    + Log to Dinner
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickLogFood(m.food, m.recommendedServings, 'snacks')}
                    className="px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    + Log to Snacks
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
