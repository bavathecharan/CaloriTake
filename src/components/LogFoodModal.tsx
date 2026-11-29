import React, { useMemo, useState } from 'react';
import { ScanBarcode, Search, X } from 'lucide-react';
import {
  EnergyUnit,
  FoodCategory,
  FoodItem,
  LoggedEntry,
  MealType,
} from '../types/nutrition';
import {
  convertEnergy,
  formatEnergyValue,
  kcalToKj,
  kjToKcal,
} from '../utils/nutritionEngine';
import { BarcodeScannerPanel } from './BarcodeScannerPanel';

export type LogModalMode = 'library' | 'barcode' | 'custom';

interface LogFoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  foods: FoodItem[];
  defaultMeal: MealType;
  initialMode?: LogModalMode;
  selectedDate: string;
  unit: EnergyUnit;
  onAddEntry: (entry: Omit<LoggedEntry, 'id'>) => void;
  onSaveCustomFood: (food: Omit<FoodItem, 'id' | 'isCustom'>) => FoodItem;
}

const MEALS: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const CATEGORIES: FoodCategory[] = [
  'Protein',
  'Grains & Bakery',
  'Dairy & Alternatives',
  'Fruit & Vegetables',
  'Fats & Nuts',
  'Prepared Meals',
  'Beverages',
];

export function LogFoodModal({
  isOpen,
  onClose,
  foods,
  defaultMeal,
  initialMode = 'library',
  selectedDate,
  unit,
  onAddEntry,
  onSaveCustomFood,
}: LogFoodModalProps) {
  const [mode, setMode] = useState<LogModalMode>(initialMode);
  const [meal, setMeal] = useState<MealType>(defaultMeal);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FoodCategory | 'All'>('All');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(foods[0] ?? null);
  const [servings, setServings] = useState<string>('1');

  const [customName, setCustomName] = useState('');
  const [customServingLabel, setCustomServingLabel] = useState('1 serving');
  const [customCategory, setCustomCategory] = useState<FoodCategory>('Prepared Meals');
  const [customEnergyInput, setCustomEnergyInput] = useState('');
  const [customEnergyUnit, setCustomEnergyUnit] = useState<EnergyUnit>(unit);
  const [customProtein, setCustomProtein] = useState('20');
  const [customCarbs, setCustomCarbs] = useState('30');
  const [customFat, setCustomFat] = useState('10');
  const [customFiber, setCustomFiber] = useState('4');
  const [customSodium, setCustomSodium] = useState('250');
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [customError, setCustomError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setMeal(defaultMeal);
      setCustomEnergyUnit(unit);
      setCustomError('');
    }
  }, [isOpen, initialMode, defaultMeal, unit]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((f) => {
      const matchesCategory = categoryFilter === 'All' || f.category === categoryFilter;
      const matchesQuery =
        q === '' ||
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [foods, query, categoryFilter]);

  if (!isOpen) return null;

  const numericServings = Math.max(0.1, Number.parseFloat(servings) || 1);

  const now = new Date();
  const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  function handleLogSelected() {
    if (!selectedFood) return;
    onAddEntry({
      date: selectedDate,
      meal,
      foodId: selectedFood.id,
      name: selectedFood.name,
      category: selectedFood.category,
      servingLabel: selectedFood.servingLabel,
      servings: numericServings,
      kj: Math.round(selectedFood.kj * numericServings),
      protein: Math.round(selectedFood.protein * numericServings * 10) / 10,
      carbs: Math.round(selectedFood.carbs * numericServings * 10) / 10,
      fat: Math.round(selectedFood.fat * numericServings * 10) / 10,
      fiber: Math.round(selectedFood.fiber * numericServings * 10) / 10,
      sodiumMg: Math.round(selectedFood.sodiumMg * numericServings),
      loggedAt,
    });
    onClose();
  }

  function handleLogCustom(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = customName.trim();
    const energyNum = Number.parseFloat(customEnergyInput);
    if (!trimmedName) {
      setCustomError('Enter a food or meal name.');
      return;
    }
    if (Number.isNaN(energyNum) || energyNum < 0) {
      setCustomError('Enter a valid non-negative energy value.');
      return;
    }

    const canonicalKj =
      customEnergyUnit === 'kj' ? Math.round(energyNum) : kcalToKj(energyNum);
    const p = Math.max(0, Number.parseFloat(customProtein) || 0);
    const c = Math.max(0, Number.parseFloat(customCarbs) || 0);
    const f = Math.max(0, Number.parseFloat(customFat) || 0);
    const fib = Math.max(0, Number.parseFloat(customFiber) || 0);
    const sod = Math.max(0, Number.parseFloat(customSodium) || 0);

    let foodId = `custom-${Date.now()}`;
    if (saveToLibrary) {
      const saved = onSaveCustomFood({
        name: trimmedName,
        category: customCategory,
        servingLabel: customServingLabel.trim() || '1 serving',
        servingGrams: 100,
        kj: canonicalKj,
        protein: p,
        carbs: c,
        fat: f,
        fiber: fib,
        sodiumMg: sod,
      });
      foodId = saved.id;
    }

    onAddEntry({
      date: selectedDate,
      meal,
      foodId,
      name: trimmedName,
      category: customCategory,
      servingLabel: customServingLabel.trim() || '1 serving',
      servings: 1,
      kj: canonicalKj,
      protein: Math.round(p * 10) / 10,
      carbs: Math.round(c * 10) / 10,
      fat: Math.round(f * 10) / 10,
      fiber: Math.round(fib * 10) / 10,
      sodiumMg: Math.round(sod),
      loggedAt,
    });
    setCustomName('');
    setCustomEnergyInput('');
    onClose();
  }

  const previewEnergyNum = Number.parseFloat(customEnergyInput);
  const convertedPreview =
    !Number.isNaN(previewEnergyNum) && previewEnergyNum >= 0
      ? customEnergyUnit === 'kj'
        ? `${kjToKcal(previewEnergyNum).toLocaleString()} kcal`
        : `${kcalToKj(previewEnergyNum).toLocaleString()} kJ`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 dark:bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-food-title"
    >
      <div className="w-full max-w-2xl bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="log-food-title"
              className="text-lg font-semibold text-[#0F172A] dark:text-[#FFFFFF]"
            >
              Log Food Entry
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              Date: {selectedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-[#F8FAFC] dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('library')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'library'
                  ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              Food Library
            </button>
            <button
              type="button"
              onClick={() => setMode('barcode')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'barcode'
                  ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#4F46E5] dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <ScanBarcode className="h-3.5 w-3.5" />
              <span>Scan Barcode</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'custom'
                  ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              Custom Entry
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {MEALS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMeal(m.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  meal === m.id
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#4F46E5] dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'library' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search chicken, oats, yogurt, salmon..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as FoodCategory | 'All')
                }
                aria-label="Filter food category"
                className="px-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 max-h-60 overflow-y-auto">
              {filteredFoods.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching foods found. Switch to Custom Entry to log your item.
                </div>
              ) : (
                filteredFoods.map((food) => {
                  const isSelected = selectedFood?.id === food.id;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => setSelectedFood(food)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-4 transition-colors ${
                        isSelected
                          ? 'bg-[#4F46E5]/8 dark:bg-[#4F46E5]/20'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {food.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {food.category} · {food.servingLabel}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                          {formatEnergyValue(food.kj, unit)} {unit}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          P {food.protein}g · C {food.carbs}g · F {food.fat}g
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {selectedFood && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {selectedFood.name}
                  </div>
                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="servings-input"
                      className="text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Servings ({selectedFood.servingLabel})
                    </label>
                    <input
                      id="servings-input"
                      type="number"
                      min="0.25"
                      max="10"
                      step="0.25"
                      value={servings}
                      onChange={(e) => setServings(e.target.value)}
                      className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                    />
                    <div className="flex items-center gap-1">
                      {[0.5, 1, 1.5, 2].map((mult) => (
                        <button
                          key={mult}
                          type="button"
                          onClick={() => setServings(String(mult))}
                          className="px-2 py-1 text-xs font-mono text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                        >
                          {mult}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {convertEnergy(
                        selectedFood.kj * numericServings,
                        unit
                      ).toLocaleString()}{' '}
                      {unit}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {(selectedFood.protein * numericServings).toFixed(1)}g P ·{' '}
                      {(selectedFood.carbs * numericServings).toFixed(1)}g C ·{' '}
                      {(selectedFood.fat * numericServings).toFixed(1)}g F
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogSelected}
                    className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Add to {MEALS.find((m) => m.id === meal)?.label}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : mode === 'barcode' ? (
          <BarcodeScannerPanel
            meal={meal}
            mealLabel={MEALS.find((m) => m.id === meal)?.label ?? 'Meal'}
            selectedDate={selectedDate}
            unit={unit}
            onAddEntry={onAddEntry}
            onSaveCustomFood={onSaveCustomFood}
            onDone={onClose}
          />
        ) : (
          <form onSubmit={handleLogCustom} className="flex-1 overflow-y-auto p-6 space-y-4">
            {customError && (
              <div className="p-3 text-xs font-medium text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg">
                {customError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Food or Meal Name
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Homemade Tuna Rice Bowl"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Serving Description
                </label>
                <input
                  type="text"
                  value={customServingLabel}
                  onChange={(e) => setCustomServingLabel(e.target.value)}
                  placeholder="e.g., 1 bowl (350 g)"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Energy ({customEnergyUnit})
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCustomEnergyUnit('kj')}
                      className={`px-2 py-0.5 text-xs font-mono rounded ${
                        customEnergyUnit === 'kj'
                          ? 'bg-[#0F172A] dark:bg-[#4F46E5] text-[#FFFFFF]'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      kJ
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomEnergyUnit('kcal')}
                      className={`px-2 py-0.5 text-xs font-mono rounded ${
                        customEnergyUnit === 'kcal'
                          ? 'bg-[#0F172A] dark:bg-[#4F46E5] text-[#FFFFFF]'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      kcal
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={customEnergyInput}
                  onChange={(e) => setCustomEnergyInput(e.target.value)}
                  placeholder={customEnergyUnit === 'kj' ? 'e.g., 1650' : 'e.g., 395'}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                {convertedPreview && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    Equivalent to {convertedPreview}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as FoodCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={customProtein}
                  onChange={(e) => setCustomProtein(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Fat (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={customFat}
                  onChange={(e) => setCustomFat(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Fiber (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={customFiber}
                  onChange={(e) => setCustomFiber(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sodium (mg)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={customSodium}
                  onChange={(e) => setCustomSodium(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={(e) => setSaveToLibrary(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-[#4F46E5] focus:ring-[#4F46E5]"
                />
                <span>Save to my Food Library for quick re-logging</span>
              </label>

              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Save & Log Entry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
