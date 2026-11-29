import React, { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  ActivityLevel,
  BiologicalSex,
  DietPreference,
  EnergyUnit,
  HealthGoal,
  MetabolicTargets,
  UserProfile,
} from '../types/nutrition';
import {
  ACTIVITY_LABELS,
  convertEnergy,
  formatEnergyDual,
  GOAL_DESCRIPTIONS,
  GOAL_LABELS,
  kcalToKj,
} from '../utils/nutritionEngine';

interface GoalProfileViewProps {
  profile: UserProfile;
  targets: MetabolicTargets;
  unit: EnergyUnit;
  onUpdateProfile: (next: UserProfile) => void;
  onExportData: () => void;
  onResetDemoData: () => void;
}

const GOALS: HealthGoal[] = [
  'fat_loss',
  'aggressive_cut',
  'maintenance',
  'lean_gain',
  'endurance',
];

const ACTIVITIES: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'very_active',
  'athlete',
];

const DIET_PREFS: { id: DietPreference; label: string }[] = [
  { id: 'balanced', label: 'Balanced Macros' },
  { id: 'high_protein', label: 'High Protein Focus' },
  { id: 'plant_forward', label: 'Plant-Forward' },
  { id: 'lower_carb', label: 'Lower Carbohydrate' },
];

export function GoalProfileView({
  profile,
  targets,
  unit,
  onUpdateProfile,
  onExportData,
  onResetDemoData,
}: GoalProfileViewProps) {
  const [customInput, setCustomInput] = useState(
    profile.customTargetKj
      ? String(convertEnergy(profile.customTargetKj, unit))
      : ''
  );

  function updateField<K extends keyof UserProfile>(
    key: K,
    value: UserProfile[K]
  ) {
    onUpdateProfile({ ...profile, [key]: value });
  }

  function applyCustomTarget() {
    const num = Number.parseFloat(customInput);
    if (Number.isNaN(num) || num <= 0) {
      updateField('customTargetKj', null);
      setCustomInput('');
      return;
    }
    const kj = unit === 'kj' ? Math.round(num) : kcalToKj(num);
    updateField('customTargetKj', Math.max(4500, kj));
  }

  function clearCustomTarget() {
    setCustomInput('');
    updateField('customTargetKj', null);
  }

  return (
    <div className="space-y-6">
      {/* Live Metabolic Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Basal Metabolic Rate (BMR)
          </div>
          <div className="mt-1 text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {formatEnergyDual(targets.bmrKj, unit)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Mifflin-St Jeor baseline
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Maintenance (TDEE)
          </div>
          <div className="mt-1 text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {formatEnergyDual(targets.tdeeKj, unit)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Activity-adjusted output
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Daily Energy Target
          </div>
          <div className="mt-1 text-lg font-bold text-[#4F46E5] dark:text-indigo-400 font-mono tabular-nums">
            {formatEnergyDual(targets.targetKj, unit)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {targets.projectedWeeklyKg > 0 ? '+' : ''}
            {targets.projectedWeeklyKg} kg/wk projected
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Daily Macro Split
          </div>
          <div className="mt-1 text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {targets.proteinG}P · {targets.carbsG}C · {targets.fatG}F
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Fiber {targets.fiberG} g · Water {targets.waterMl} mL
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Health Goal & Dietary Strategy */}
        <section className="xl:col-span-7 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Health Goal Strategy
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Selecting a goal recalibrates your energy budget, protein floor, and nutrition insights
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {GOALS.map((g) => {
              const selected = profile.goal === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => updateField('goal', g)}
                  className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-4 ${
                    selected
                      ? 'bg-[#4F46E5]/8 dark:bg-[#4F46E5]/20'
                      : 'bg-[#FFFFFF] dark:bg-[#0F172A] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      {GOAL_LABELS[g]}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {GOAL_DESCRIPTIONS[g]}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      selected
                        ? 'text-[#4F46E5] dark:text-indigo-300'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {selected ? 'Active' : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Dietary Pattern
              </label>
              <select
                value={profile.dietPreference}
                onChange={(e) =>
                  updateField('dietPreference', e.target.value as DietPreference)
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                {DIET_PREFS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Default Energy Unit
              </label>
              <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                <button
                  type="button"
                  onClick={() => updateField('preferredUnit', 'kj')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    profile.preferredUnit === 'kj'
                      ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Kilojoules (kJ)
                </button>
                <button
                  type="button"
                  onClick={() => updateField('preferredUnit', 'kcal')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    profile.preferredUnit === 'kcal'
                      ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Calories (kcal)
                </button>
              </div>
            </div>
          </div>

          {/* Custom Energy Override */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Optional Manual Daily Target Override ({unit})
              </label>
              {profile.customTargetKj !== null && (
                <button
                  type="button"
                  onClick={clearCustomTarget}
                  className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline"
                >
                  Revert to Calculated Target
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min="1000"
                step="50"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder={`Auto (${convertEnergy(targets.targetKj, unit)} ${unit})`}
                className="flex-1 px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              <button
                type="button"
                onClick={applyCustomTarget}
                className="px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Apply Override
              </button>
            </div>
          </div>
        </section>

        {/* Right: Biometrics & Data Management */}
        <div className="xl:col-span-5 space-y-6">
          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Biometrics & Activity Level
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Profile Name
                </label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Biological Sex (for BMR)
                </label>
                <select
                  value={profile.sex}
                  onChange={(e) =>
                    updateField('sex', e.target.value as BiologicalSex)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Age (years)
                </label>
                <input
                  type="number"
                  min="15"
                  max="100"
                  value={profile.age}
                  onChange={(e) =>
                    updateField('age', Math.max(15, Number(e.target.value) || 25))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Height (cm)
                </label>
                <input
                  type="number"
                  min="120"
                  max="230"
                  value={profile.heightCm}
                  onChange={(e) =>
                    updateField(
                      'heightCm',
                      Math.max(120, Number(e.target.value) || 170)
                    )
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Current Weight (kg)
                </label>
                <input
                  type="number"
                  min="35"
                  max="250"
                  step="0.5"
                  value={profile.weightKg}
                  onChange={(e) =>
                    updateField(
                      'weightKg',
                      Math.max(35, Number(e.target.value) || 70)
                    )
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Weight (kg)
                </label>
                <input
                  type="number"
                  min="35"
                  max="250"
                  step="0.5"
                  value={profile.targetWeightKg}
                  onChange={(e) =>
                    updateField(
                      'targetWeightKg',
                      Math.max(35, Number(e.target.value) || 70)
                    )
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Weekly Activity Level
                </label>
                <select
                  value={profile.activityLevel}
                  onChange={(e) =>
                    updateField('activityLevel', e.target.value as ActivityLevel)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {ACTIVITIES.map((a) => (
                    <option key={a} value={a}>
                      {ACTIVITY_LABELS[a]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Ledger Data Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your food logs, custom items, and goal configuration persist automatically in your browser.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onExportData}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON Ledger</span>
              </button>
              <button
                type="button"
                onClick={onResetDemoData}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F59E0B] bg-[#F59E0B]/10 hover:bg-[#F59E0B]/15 border border-[#F59E0B]/25 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset 7-Day Sample Data</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
