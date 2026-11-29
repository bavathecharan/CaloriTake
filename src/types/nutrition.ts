export type EnergyUnit = 'kj' | 'kcal';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export type HealthGoal =
  | 'fat_loss'
  | 'aggressive_cut'
  | 'maintenance'
  | 'lean_gain'
  | 'endurance';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'very_active'
  | 'athlete';

export type DietPreference =
  | 'balanced'
  | 'high_protein'
  | 'plant_forward'
  | 'lower_carb';

export type BiologicalSex = 'female' | 'male';

export type NavTab =
  | 'overview'
  | 'log'
  | 'insights'
  | 'trends'
  | 'library'
  | 'account'
  | 'profile';

export type FoodCategory =
  | 'Protein'
  | 'Grains & Bakery'
  | 'Dairy & Alternatives'
  | 'Fruit & Vegetables'
  | 'Fats & Nuts'
  | 'Prepared Meals'
  | 'Beverages';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  servingLabel: string;
  servingGrams: number;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  isCustom?: boolean;
}

export interface LoggedEntry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  foodId: string;
  name: string;
  category: FoodCategory;
  servingLabel: string;
  servings: number;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  loggedAt: string; // HH:mm
}

export interface UserProfile {
  name: string;
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goal: HealthGoal;
  dietPreference: DietPreference;
  preferredUnit: EnergyUnit;
  customTargetKj: number | null;
}

export interface MetabolicTargets {
  bmrKj: number;
  tdeeKj: number;
  targetKj: number;
  energyDeltaKj: number; // positive = surplus, negative = deficit
  projectedWeeklyKg: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sodiumMaxMg: number;
  waterMl: number;
}

export interface DaySummary {
  date: string;
  totalKj: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  totalSodiumMg: number;
  waterMl: number;
  entryCount: number;
  mealKj: Record<MealType, number>;
  mealProtein: Record<MealType, number>;
}

export type InsightSeverity = 'action' | 'optimization' | 'on_track';

export interface NutritionInsight {
  id: string;
  severity: InsightSeverity;
  category: string;
  title: string;
  summary: string;
  evidence: string;
  recommendation: string;
}

export interface SmartFoodMatch {
  food: FoodItem;
  recommendedServings: number;
  matchReason: string;
  kj: number;
  protein: number;
}

export interface ProgressCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note: string;
}

