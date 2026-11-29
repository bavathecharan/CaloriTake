import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, Trash2 } from 'lucide-react';
import {
  DaySummary,
  EnergyUnit,
  LoggedEntry,
  MealType,
  MetabolicTargets,
} from '../types/nutrition';
import {
  convertEnergy,
  formatEnergyWithUnit,
} from '../utils/nutritionEngine';

interface FoodLogViewProps {
  entriesForDay: LoggedEntry[];
  daySummary: DaySummary;
  targets: MetabolicTargets;
  unit: EnergyUnit;
  onOpenLogModal: (meal?: MealType) => void;
  onUpdateServings: (id: string, servings: number) => void;
  onDeleteEntry: (id: string) => void;
}

const MEAL_FILTERS: { id: MealType | 'all'; label: string }[] = [
  { id: 'all', label: 'All Meals' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const MEAL_NAMES: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
};

export function FoodLogView({
  entriesForDay,
  daySummary,
  targets,
  unit,
  onOpenLogModal,
  onUpdateServings,
  onDeleteEntry,
}: FoodLogViewProps) {
  const [mealFilter, setMealFilter] = useState<MealType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entriesForDay.filter((e) => {
      const matchMeal = mealFilter === 'all' || e.meal === mealFilter;
      const matchSearch =
        q === '' ||
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q);
      return matchMeal && matchSearch;
    });
  }, [entriesForDay, mealFilter, searchQuery]);

  const filteredTotals = useMemo(() => {
    return filteredEntries.reduce(
      (acc, e) => ({
        kj: acc.kj + e.kj,
        protein: Math.round((acc.protein + e.protein) * 10) / 10,
        carbs: Math.round((acc.carbs + e.carbs) * 10) / 10,
        fat: Math.round((acc.fat + e.fat) * 10) / 10,
        fiber: Math.round((acc.fiber + e.fiber) * 10) / 10,
        sodiumMg: acc.sodiumMg + e.sodiumMg,
      }),
      { kj: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodiumMg: 0 }
    );
  }, [filteredEntries]);

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
          {MEAL_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setMealFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mealFilter === f.id
                  ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter logged items..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenLogModal(mealFilter === 'all' ? 'breakfast' : mealFilter)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {entriesForDay.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              No food entries logged for {daySummary.date}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Log your first meal to track kilojoules, calories, macronutrients, and receive personalized insights against your {formatEnergyWithUnit(targets.targetKj, unit)} budget.
            </p>
            <button
              type="button"
              onClick={() => onOpenLogModal('breakfast')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Log First Entry</span>
            </button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No entries match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Food Item</th>
                  <th className="py-3 px-4">Meal</th>
                  <th className="py-3 px-4 text-center">Servings</th>
                  <th className="py-3 px-4 text-right">
                    Energy ({unit})
                  </th>
                  <th className="py-3 px-4 text-right">Protein</th>
                  <th className="py-3 px-4 text-right">Carbs</th>
                  <th className="py-3 px-4 text-right">Fat</th>
                  <th className="py-3 px-4 text-right">Fiber</th>
                  <th className="py-3 px-4 text-right">Sodium</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-6">
                      <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {entry.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {entry.category} · {entry.servingLabel} · {entry.loggedAt}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {MEAL_NAMES[entry.meal]}
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center justify-center gap-1.5 font-mono tabular-nums">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateServings(
                              entry.id,
                              Math.max(0.25, Math.round((entry.servings - 0.25) * 100) / 100)
                            )
                          }
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded hover:bg-[#F8FAFC] dark:hover:bg-slate-800"
                          aria-label={`Decrease servings of ${entry.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-10 text-center text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                          {entry.servings}×
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateServings(
                              entry.id,
                              Math.round((entry.servings + 0.25) * 100) / 100
                            )
                          }
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded hover:bg-[#F8FAFC] dark:hover:bg-slate-800"
                          aria-label={`Increase servings of ${entry.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {convertEnergy(entry.kj, unit).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.protein} g
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.carbs} g
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.fat} g
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {entry.fiber} g
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {entry.sodiumMg} mg
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors"
                        aria-label={`Delete ${entry.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
                  <td className="py-3.5 px-6 font-sans">
                    Subtotal ({filteredEntries.length} items)
                  </td>
                  <td className="py-3.5 px-4" />
                  <td className="py-3.5 px-4" />
                  <td className="py-3.5 px-4 text-right">
                    {convertEnergy(filteredTotals.kj, unit).toLocaleString()} {unit}
                  </td>
                  <td className="py-3.5 px-4 text-right">{filteredTotals.protein} g</td>
                  <td className="py-3.5 px-4 text-right">{filteredTotals.carbs} g</td>
                  <td className="py-3.5 px-4 text-right">{filteredTotals.fat} g</td>
                  <td className="py-3.5 px-4 text-right">{filteredTotals.fiber} g</td>
                  <td className="py-3.5 px-4 text-right">
                    {filteredTotals.sodiumMg.toLocaleString()} mg
                  </td>
                  <td className="py-3.5 px-6" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
