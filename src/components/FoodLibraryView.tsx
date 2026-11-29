import React, { useMemo, useState } from 'react';
import { LayoutGrid, Plus, Search, Table2 } from 'lucide-react';
import {
  EnergyUnit,
  FoodCategory,
  FoodItem,
  MealType,
} from '../types/nutrition';
import { convertEnergy } from '../utils/nutritionEngine';

interface FoodLibraryViewProps {
  foods: FoodItem[];
  unit: EnergyUnit;
  onQuickLogFood: (food: FoodItem, servings: number, meal: MealType) => void;
  onOpenCustomModal: () => void;
}

type PrimaryMacro = 'Protein' | 'Carbs' | 'Fat';

const CATEGORIES: (FoodCategory | 'All')[] = [
  'All',
  'Protein',
  'Dairy & Alternatives',
  'Grains & Bakery',
  'Fruit & Vegetables',
  'Fats & Nuts',
  'Prepared Meals',
  'Beverages',
];

function getPrimaryMacro(food: FoodItem): PrimaryMacro {
  // Compare energy contribution: Protein ~16.7 kJ/g, Carbs ~16.7 kJ/g, Fat ~37.7 kJ/g
  const proteinKj = food.protein * 16.736;
  const carbsKj = food.carbs * 16.736;
  const fatKj = food.fat * 37.656;

  if (proteinKj >= carbsKj && proteinKj >= fatKj) return 'Protein';
  if (fatKj >= carbsKj && fatKj >= proteinKj) return 'Fat';
  return 'Carbs';
}

const MACRO_BADGE_STYLES: Record<PrimaryMacro, string> = {
  Protein:
    'bg-[#10B981]/10 text-emerald-700 dark:text-emerald-300 border-[#10B981]/30',
  Carbs:
    'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-indigo-300 border-[#4F46E5]/30',
  Fat:
    'bg-[#F59E0B]/10 text-amber-700 dark:text-amber-300 border-[#F59E0B]/30',
};

export function FoodLibraryView({
  foods,
  unit,
  onQuickLogFood,
  onOpenCustomModal,
}: FoodLibraryViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<'name' | 'proteinDensity' | 'energy'>(
    'proteinDensity'
  );
  const [targetMeal, setTargetMeal] = useState<MealType>('lunch');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = foods.filter((f) => {
      const matchCat = category === 'All' || f.category === category;
      const matchQ =
        q === '' ||
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'energy') return a.kj - b.kj;
      const densA = a.kj > 0 ? a.protein / (a.kj / 1000) : 0;
      const densB = b.kj > 0 ? b.protein / (b.kj / 1000) : 0;
      return densB - densA;
    });
  }, [foods, query, category, sortBy]);

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search food database by name or category..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'cards'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'table'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Sort by</span>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'name' | 'proteinDensity' | 'energy')
                }
                className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                <option value="proteinDensity">Protein Density (g / 1,000 kJ)</option>
                <option value="energy">Energy (Lowest First)</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Quick-log meal</span>
              <select
                value={targetMeal}
                onChange={(e) => setTargetMeal(e.target.value as MealType)}
                className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snacks">Snacks</option>
              </select>
            </label>

            <button
              type="button"
              onClick={onOpenCustomModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Custom Food</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#0F172A] dark:bg-[#4F46E5] text-[#FFFFFF]'
                  : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredFoods.length === 0 ? (
        <div className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No foods match your search or category filter.
        </div>
      ) : viewMode === 'cards' ? (
        <section
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          aria-label="Food library cards"
        >
          {filteredFoods.map((food) => {
            const primaryMacro = getPrimaryMacro(food);
            const proteinDensity =
              food.kj > 0
                ? Math.round((food.protein / (food.kj / 1000)) * 10) / 10
                : 0;
            return (
              <article
                key={food.id}
                className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                        {food.name}
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {food.category} · {food.servingLabel}
                        {food.isCustom ? ' · Custom' : ''}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-md whitespace-nowrap shrink-0 ${MACRO_BADGE_STYLES[primaryMacro]}`}
                    >
                      {primaryMacro}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between font-mono tabular-nums">
                    <span className="text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {convertEnergy(food.kj, unit).toLocaleString()} {unit}
                    </span>
                    <span className="text-xs text-[#10B981] font-medium">
                      {proteinDensity} g P / 1,000 kJ
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    <div>
                      <div className="font-sans text-[11px] text-slate-400 dark:text-slate-500">
                        Protein
                      </div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {food.protein} g
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-slate-400 dark:text-slate-500">
                        Carbs
                      </div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {food.carbs} g
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-slate-400 dark:text-slate-500">
                        Fat
                      </div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {food.fat} g
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-slate-400 dark:text-slate-500">
                        Fiber
                      </div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {food.fiber} g
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onQuickLogFood(food, 1, targetMeal)}
                  className="w-full py-2 px-3 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-lg transition-colors"
                >
                  + Add to {targetMeal.charAt(0).toUpperCase() + targetMeal.slice(1)}
                </button>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Food Item</th>
                  <th className="py-3 px-4">Primary Macro</th>
                  <th className="py-3 px-4">Serving</th>
                  <th className="py-3 px-4 text-right">Energy ({unit})</th>
                  <th className="py-3 px-4 text-right">Protein</th>
                  <th className="py-3 px-4 text-right">P / 1,000 kJ</th>
                  <th className="py-3 px-4 text-right">Carbs</th>
                  <th className="py-3 px-4 text-right">Fat</th>
                  <th className="py-3 px-4 text-right">Fiber</th>
                  <th className="py-3 px-6 text-right">Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {filteredFoods.map((food) => {
                  const primaryMacro = getPrimaryMacro(food);
                  const proteinDensity =
                    food.kj > 0
                      ? Math.round((food.protein / (food.kj / 1000)) * 10) / 10
                      : 0;
                  return (
                    <tr
                      key={food.id}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                          {food.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {food.category}
                          {food.isCustom ? ' · Custom' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-md whitespace-nowrap ${MACRO_BADGE_STYLES[primaryMacro]}`}
                        >
                          {primaryMacro}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {food.servingLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {convertEnergy(food.kj, unit).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {food.protein} g
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#10B981] font-medium">
                        {proteinDensity} g
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {food.carbs} g
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {food.fat} g
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {food.fiber} g
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onQuickLogFood(food, 1, targetMeal)}
                          className="px-2.5 py-1 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-md transition-colors whitespace-nowrap"
                        >
                          + Add
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
