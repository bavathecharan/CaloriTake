import {
  ActivityLevel,
  DaySummary,
  EnergyUnit,
  FoodItem,
  HealthGoal,
  LoggedEntry,
  MealType,
  MetabolicTargets,
  NutritionInsight,
  SmartFoodMatch,
  UserProfile,
} from '../types/nutrition';

export const KJ_PER_KCAL = 4.184;

export function kcalToKj(kcal: number): number {
  return Math.round(kcal * KJ_PER_KCAL);
}

export function kjToKcal(kj: number): number {
  return Math.round(kj / KJ_PER_KCAL);
}

export function convertEnergy(kj: number, unit: EnergyUnit): number {
  return unit === 'kj' ? Math.round(kj) : kjToKcal(kj);
}

export function formatEnergyValue(kj: number, unit: EnergyUnit): string {
  const value = convertEnergy(kj, unit);
  return value.toLocaleString('en-US');
}

export function formatEnergyWithUnit(kj: number, unit: EnergyUnit): string {
  return `${formatEnergyValue(kj, unit)} ${unit}`;
}

export function formatEnergyDual(kj: number, primaryUnit: EnergyUnit): string {
  if (primaryUnit === 'kj') {
    return `${Math.round(kj).toLocaleString('en-US')} kJ (${kjToKcal(kj).toLocaleString('en-US')} kcal)`;
  }
  return `${kjToKcal(kj).toLocaleString('en-US')} kcal (${Math.round(kj).toLocaleString('en-US')} kJ)`;
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary (Desk work, minimal exercise)',
  light: 'Lightly Active (1–3 sessions / week)',
  moderate: 'Moderately Active (3–5 sessions / week)',
  very_active: 'Very Active (6–7 sessions / week)',
  athlete: 'Athlete (Twice-daily or high-volume training)',
};

export const GOAL_LABELS: Record<HealthGoal, string> = {
  fat_loss: 'Steady Fat Loss',
  aggressive_cut: 'Focused Cut',
  maintenance: 'Weight Maintenance',
  lean_gain: 'Lean Muscle Gain',
  endurance: 'Endurance & Performance',
};

export const GOAL_DESCRIPTIONS: Record<HealthGoal, string> = {
  fat_loss: '20% energy deficit with elevated protein to preserve lean tissue and satiety.',
  aggressive_cut: '25% energy deficit with a 2.2 g/kg protein floor for short-term cutting phases.',
  maintenance: 'Energy-balanced intake matched to TDEE with emphasis on fiber and micronutrient stability.',
  lean_gain: '12% controlled surplus designed to support hypertrophy while minimizing fat gain.',
  endurance: '7% energy buffer with higher carbohydrate allocation for sustained glycogen recovery.',
};

export function calculateTargets(profile: UserProfile): MetabolicTargets {
  // Mifflin-St Jeor equation (kcal/day)
  const sexOffset = profile.sex === 'male' ? 5 : -161;
  const bmrKcal =
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    sexOffset;
  const bmrKj = Math.max(4200, kcalToKj(bmrKcal));
  const tdeeKj = Math.round(bmrKj * ACTIVITY_MULTIPLIERS[profile.activityLevel]);

  let defaultTargetKj = tdeeKj;
  switch (profile.goal) {
    case 'fat_loss':
      defaultTargetKj = Math.round(tdeeKj * 0.8);
      break;
    case 'aggressive_cut':
      defaultTargetKj = Math.round(tdeeKj * 0.75);
      break;
    case 'maintenance':
      defaultTargetKj = tdeeKj;
      break;
    case 'lean_gain':
      defaultTargetKj = Math.round(tdeeKj * 1.12);
      break;
    case 'endurance':
      defaultTargetKj = Math.round(tdeeKj * 1.07);
      break;
  }

  // Enforce safe floor above ~5,000 kJ (~1,200 kcal)
  const targetKj =
    profile.customTargetKj && profile.customTargetKj >= 4500
      ? Math.round(profile.customTargetKj)
      : Math.max(5020, defaultTargetKj);

  const energyDeltaKj = targetKj - tdeeKj;
  // ~32,200 kJ (7,700 kcal) per 1 kg tissue change
  const projectedWeeklyKg = Math.round(((energyDeltaKj * 7) / 32200) * 100) / 100;

  // Protein g/kg based on goal and diet preference
  let proteinPerKg = 1.6;
  if (profile.goal === 'aggressive_cut') proteinPerKg = 2.2;
  else if (profile.goal === 'fat_loss') proteinPerKg = 1.9;
  else if (profile.goal === 'lean_gain') proteinPerKg = 1.9;
  else if (profile.goal === 'endurance') proteinPerKg = 1.6;
  else proteinPerKg = 1.5;

  if (profile.dietPreference === 'high_protein') {
    proteinPerKg = Math.min(2.4, proteinPerKg + 0.2);
  } else if (profile.dietPreference === 'plant_forward') {
    proteinPerKg = Math.max(1.4, proteinPerKg - 0.1);
  }

  const proteinG = Math.round(profile.weightKg * proteinPerKg);
  const proteinKj = proteinG * 16.7; // 4 kcal/g * 4.184 = 16.736 kJ/g

  // Fat allocation (% of target energy)
  let fatRatio = 0.28;
  if (profile.dietPreference === 'lower_carb') fatRatio = 0.36;
  else if (profile.goal === 'endurance') fatRatio = 0.23;
  else if (profile.goal === 'aggressive_cut') fatRatio = 0.25;

  const minFatG = Math.round(profile.weightKg * 0.65);
  const fatG = Math.max(minFatG, Math.round((targetKj * fatRatio) / 37.7)); // 9 kcal/g * 4.184 = 37.656 kJ/g
  const fatKj = fatG * 37.7;

  // Remaining energy to carbohydrates
  const remainingCarbsKj = Math.max(targetKj * 0.15, targetKj - proteinKj - fatKj);
  const carbsG = Math.round(remainingCarbsKj / 16.7);

  // Fiber: ~14 g per 1,000 kcal (4,184 kJ)
  const fiberG = Math.max(25, Math.round((targetKj / 4184) * 14));

  // Sodium upper guidance
  const sodiumMaxMg = profile.goal === 'endurance' ? 2600 : 2300;

  // Water: 35 mL per kg
  const waterMl = Math.round((profile.weightKg * 35) / 50) * 50;

  return {
    bmrKj,
    tdeeKj,
    targetKj,
    energyDeltaKj,
    projectedWeeklyKg,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    sodiumMaxMg,
    waterMl,
  };
}

export function summarizeDay(
  date: string,
  entries: LoggedEntry[],
  hydrationByDate: Record<string, number>
): DaySummary {
  const dayEntries = entries.filter((e) => e.date === date);
  const mealKj: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snacks: 0,
  };
  const mealProtein: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snacks: 0,
  };

  let totalKj = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;
  let totalSodiumMg = 0;

  for (const e of dayEntries) {
    totalKj += e.kj;
    totalProtein += e.protein;
    totalCarbs += e.carbs;
    totalFat += e.fat;
    totalFiber += e.fiber;
    totalSodiumMg += e.sodiumMg;
    mealKj[e.meal] += e.kj;
    mealProtein[e.meal] += e.protein;
  }

  return {
    date,
    totalKj: Math.round(totalKj),
    totalProtein: Math.round(totalProtein * 10) / 10,
    totalCarbs: Math.round(totalCarbs * 10) / 10,
    totalFat: Math.round(totalFat * 10) / 10,
    totalFiber: Math.round(totalFiber * 10) / 10,
    totalSodiumMg: Math.round(totalSodiumMg),
    waterMl: hydrationByDate[date] ?? 0,
    entryCount: dayEntries.length,
    mealKj,
    mealProtein,
  };
}

export function generatePersonalizedInsights(
  day: DaySummary,
  weekSummaries: DaySummary[],
  profile: UserProfile,
  targets: MetabolicTargets,
  unit: EnergyUnit
): NutritionInsight[] {
  const insights: NutritionInsight[] = [];
  const loggedDays = weekSummaries.filter((d) => d.entryCount > 0);
  const avgWeekKj =
    loggedDays.length > 0
      ? Math.round(loggedDays.reduce((acc, d) => acc + d.totalKj, 0) / loggedDays.length)
      : 0;
  const avgWeekProtein =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((acc, d) => acc + d.totalProtein, 0) / loggedDays.length) * 10
        ) / 10
      : 0;
  const avgWeekFiber =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((acc, d) => acc + d.totalFiber, 0) / loggedDays.length) * 10
        ) / 10
      : 0;

  const remainingKj = targets.targetKj - day.totalKj;
  const pctTarget = targets.targetKj > 0 ? Math.round((day.totalKj / targets.targetKj) * 100) : 0;

  // 1. Energy Budget & Goal Alignment
  if (day.entryCount === 0) {
    insights.push({
      id: 'empty-day',
      severity: 'action',
      category: 'Daily Energy',
      title: 'No meals logged for this date yet',
      summary: `Your ${GOAL_LABELS[profile.goal]} budget is ${formatEnergyDual(targets.targetKj, unit)}.`,
      evidence: `7-day baseline: ${loggedDays.length} logged days averaging ${formatEnergyWithUnit(avgWeekKj, unit)}/day.`,
      recommendation:
        'Start by logging breakfast with at least 25–30 g protein to stabilize morning appetite and hit your daily protein floor.',
    });
  } else if (day.totalKj > targets.targetKj * 1.08) {
    const overKj = day.totalKj - targets.targetKj;
    insights.push({
      id: 'energy-over',
      severity: 'action',
      category: 'Energy Budget',
      title: `Intake is ${formatEnergyWithUnit(overKj, unit)} above your ${GOAL_LABELS[profile.goal]} target`,
      summary: `Today's logged intake (${formatEnergyWithUnit(day.totalKj, unit)}) puts you ${pctTarget - 100}% over your daily target, reducing your intended ${profile.goal.includes('gain') ? 'controlled surplus margin' : 'energy deficit'}.`,
      evidence: `Target: ${formatEnergyWithUnit(targets.targetKj, unit)} · TDEE: ${formatEnergyWithUnit(targets.tdeeKj, unit)}`,
      recommendation:
        'Keep any remaining hydration calorie-free and aim for a lighter, high-fiber meal tomorrow rather than skipping meals.',
    });
  } else if (day.totalKj >= targets.targetKj * 0.85 && day.totalKj <= targets.targetKj * 1.05) {
    insights.push({
      id: 'energy-on-track',
      severity: 'on_track',
      category: 'Energy Budget',
      title: `Energy intake is calibrated for ${GOAL_LABELS[profile.goal]}`,
      summary: `At ${pctTarget}% of your daily allowance, you are tracking squarely within your optimal metabolic corridor.`,
      evidence: `${formatEnergyWithUnit(day.totalKj, unit)} logged of ${formatEnergyWithUnit(targets.targetKj, unit)} (${formatEnergyWithUnit(Math.max(0, remainingKj), unit)} remaining).`,
      recommendation:
        remainingKj > 400
          ? `Use your remaining ${formatEnergyWithUnit(remainingKj, unit)} on lean protein and fibrous vegetables.`
          : 'Your daily energy target is nearly complete—prioritize water or herbal tea for the evening.',
    });
  } else if (day.totalKj < targets.bmrKj && day.mealKj.dinner > 0) {
    insights.push({
      id: 'energy-below-bmr',
      severity: 'action',
      category: 'Metabolic Floor',
      title: 'Full-day intake is trailing below estimated BMR',
      summary: `Consuming below your resting metabolic floor (${formatEnergyWithUnit(targets.bmrKj, unit)}) across consecutive days can elevate fatigue and lean mass loss.`,
      evidence: `Logged: ${formatEnergyWithUnit(day.totalKj, unit)} vs BMR floor ${formatEnergyWithUnit(targets.bmrKj, unit)}.`,
      recommendation: `Add a nutrient-dense balanced snack (~${formatEnergyWithUnit(Math.min(1400, Math.max(600, remainingKj)), unit)}) such as Greek yogurt with berries or oats.`,
    });
  } else {
    insights.push({
      id: 'energy-room-remaining',
      severity: 'optimization',
      category: 'Energy Budget',
      title: `${formatEnergyWithUnit(remainingKj, unit)} remaining for today`,
      summary: `You have logged ${pctTarget}% of your ${GOAL_LABELS[profile.goal]} energy target across ${day.entryCount} items.`,
      evidence: `Target: ${formatEnergyWithUnit(targets.targetKj, unit)} · Remaining: ${formatEnergyWithUnit(remainingKj, unit)}`,
      recommendation: `Plan your next meal around ${Math.max(0, Math.round(targets.proteinG - day.totalProtein))} g protein to close out your macro budget cleanly.`,
    });
  }

  // 2. Protein Adequacy relative to Goal & Bodyweight
  const proteinGap = Math.round((targets.proteinG - day.totalProtein) * 10) / 10;
  const proteinPerKg = Math.round((day.totalProtein / profile.weightKg) * 100) / 100;
  const targetProteinPerKg = Math.round((targets.proteinG / profile.weightKg) * 100) / 100;

  if (day.entryCount > 0) {
    if (proteinGap <= 10) {
      insights.push({
        id: 'protein-hit',
        severity: 'on_track',
        category: 'Protein Synthesis',
        title: `Protein target met (${day.totalProtein} g · ${proteinPerKg} g/kg)`,
        summary: `Strong protein density supports ${profile.goal === 'lean_gain' ? 'muscle protein synthesis' : 'lean mass retention during your deficit'}.`,
        evidence: `Consumed ${day.totalProtein} g of ${targets.proteinG} g target (${targetProteinPerKg} g/kg goal).`,
        recommendation:
          'Maintain a 25–40 g protein anchor at breakfast and lunch to keep daily adherence effortless.',
      });
    } else if (remainingKj < 1800 && proteinGap > 35) {
      insights.push({
        id: 'protein-tight-budget',
        severity: 'action',
        category: 'Protein Efficiency',
        title: `Need ${Math.round(proteinGap)} g protein within ${formatEnergyWithUnit(Math.max(0, remainingKj), unit)}`,
        summary: `With limited energy left today, high-fat or carb-heavy foods will overshoot your ${unit} ceiling before closing your protein target.`,
        evidence: `Current: ${day.totalProtein} g (${proteinPerKg} g/kg) · 7-day avg: ${avgWeekProtein} g/day.`,
        recommendation:
          'Choose ultra-lean protein sources (>18 g protein per 500 kJ): Whey Isolate, Springwater Tuna, 0% Greek Yogurt, or Grilled Chicken Breast.',
      });
    } else if (proteinGap > 20) {
      insights.push({
        id: 'protein-gap',
        severity: 'optimization',
        category: 'Protein Distribution',
        title: `${Math.round(proteinGap)} g protein remaining to reach ${targetProteinPerKg} g/kg`,
        summary:
          day.mealProtein.breakfast < 22 && day.mealKj.breakfast > 0
            ? `Breakfast contributed only ${Math.round(day.mealProtein.breakfast)} g protein, shifting most of the protein load to later meals.`
            : `You are at ${Math.round((day.totalProtein / targets.proteinG) * 100)}% of your daily protein target.`,
        evidence: `Current: ${day.totalProtein} g / ${targets.proteinG} g · Breakfast protein: ${Math.round(day.mealProtein.breakfast)} g.`,
        recommendation:
          'Include 150 g chicken breast, salmon, or firm tofu in your next meal, or pair Greek yogurt with lunch/snacks.',
      });
    }
  }

  // 3. Goal-Specific Macro & Fiber Satiety Check
  if (day.entryCount > 0) {
    if (profile.goal === 'endurance' && day.totalCarbs < targets.carbsG * 0.6 && day.totalKj > targets.targetKj * 0.65) {
      insights.push({
        id: 'endurance-carbs',
        severity: 'action',
        category: 'Glycogen Fueling',
        title: 'Carbohydrate intake is trailing your Endurance goal ratio',
        summary: 'Training performance and recovery rely on adequate glycogen replenishment relative to energy intake.',
        evidence: `Carbs: ${day.totalCarbs} g of ${targets.carbsG} g target (${Math.round((day.totalCarbs / targets.carbsG) * 100)}%).`,
        recommendation:
          'Pair your remaining meals with complex carbohydrates like steamed jasmine rice, quinoa, oats, or sweet potato.',
      });
    } else if (day.totalFiber < targets.fiberG * 0.55 && day.totalKj > targets.targetKj * 0.65) {
      insights.push({
        id: 'fiber-satiety',
        severity: 'optimization',
        category: 'Satiety & Gut Health',
        title: `Dietary fiber is low (${day.totalFiber} g vs ${targets.fiberG} g target)`,
        summary:
          profile.goal.includes('loss') || profile.goal === 'aggressive_cut'
            ? 'In an energy deficit, higher dietary fiber slows gastric emptying and improves fullness per kilojoule.'
            : 'Meeting daily fiber targets improves glycemic stability and digestive regularity.',
        evidence: `Today: ${day.totalFiber} g · 7-day avg: ${avgWeekFiber} g/day (target ${targets.fiberG} g).`,
        recommendation:
          'Add 150 g broccoli, 1/2 avocado, chia seeds, or roasted chickpeas to boost fiber by 5–11 g for minimal energy.',
      });
    } else if (day.totalFiber >= targets.fiberG * 0.8) {
      insights.push({
        id: 'fiber-strong',
        severity: 'on_track',
        category: 'Satiety & Fiber',
        title: `Strong fiber density (${day.totalFiber} g logged)`,
        summary: 'High fiber-to-energy density helps stabilize post-meal blood glucose and keeps hunger controlled.',
        evidence: `${day.totalFiber} g / ${targets.fiberG} g daily target (${Math.round((day.totalFiber / targets.fiberG) * 100)}%).`,
        recommendation: 'Keep pairing high-fiber vegetables or legumes with lean protein.',
      });
    }
  }

  // 4. Weekly Trend Pace Insight
  if (loggedDays.length >= 3) {
    const weeklyDeltaKj = avgWeekKj - targets.tdeeKj;
    const actualWeeklyKg = Math.round(((weeklyDeltaKj * 7) / 32200) * 100) / 100;
    const adherenceDelta = avgWeekKj - targets.targetKj;

    if (Math.abs(adherenceDelta) <= 450) {
      insights.push({
        id: 'weekly-adherence',
        severity: 'on_track',
        category: '7-Day Trajectory',
        title: `7-day average aligns within ${formatEnergyWithUnit(Math.abs(adherenceDelta), unit)} of target`,
        summary: `Across ${loggedDays.length} active days, your rolling average is ${formatEnergyWithUnit(avgWeekKj, unit)}/day.`,
        evidence: `Estimated pace: ${actualWeeklyKg > 0 ? '+' : ''}${actualWeeklyKg} kg/week (Target: ${targets.projectedWeeklyKg > 0 ? '+' : ''}${targets.projectedWeeklyKg} kg/week).`,
        recommendation:
          'Consistent 7-day averages matter more than single-day fluctuations—keep logging full days including snacks and oils.',
      });
    } else if (profile.goal.includes('loss') || profile.goal === 'aggressive_cut') {
      if (adherenceDelta > 500) {
        insights.push({
          id: 'weekly-drift-up',
          severity: 'optimization',
          category: '7-Day Trajectory',
          title: `Weekly average is ${formatEnergyWithUnit(adherenceDelta, unit)}/day above fat-loss target`,
          summary: `Your 7-day intake averages ${formatEnergyWithUnit(avgWeekKj, unit)}/day, narrowing your expected deficit.`,
          evidence: `Actual pace: ${actualWeeklyKg > 0 ? '+' : ''}${actualWeeklyKg} kg/week vs target ${targets.projectedWeeklyKg} kg/week.`,
          recommendation:
            'Audit cooking oils, liquid coffees, and evening snacks—those small items typically account for 500–900 kJ/day.',
        });
      }
    } else if (profile.goal === 'lean_gain' && adherenceDelta < -500) {
      insights.push({
        id: 'weekly-under-surplus',
        severity: 'optimization',
        category: '7-Day Trajectory',
        title: `Weekly intake trails Lean Gain target by ${formatEnergyWithUnit(Math.abs(adherenceDelta), unit)}/day`,
        summary: 'Averaging below your target surplus can stall strength progression and hypertrophy.',
        evidence: `7-day avg: ${formatEnergyWithUnit(avgWeekKj, unit)}/day vs target ${formatEnergyWithUnit(targets.targetKj, unit)}/day.`,
        recommendation:
          'Add an easy 900–1,200 kJ calorie-dense boost such as peanut butter on oats or an extra serving of rice at dinner.',
      });
    }
  }

  // 5. Sodium & Hydration Check
  if (day.totalSodiumMg > targets.sodiumMaxMg) {
    insights.push({
      id: 'sodium-high',
      severity: 'action',
      category: 'Micronutrients',
      title: `Sodium intake (${day.totalSodiumMg.toLocaleString()} mg) exceeds daily guidance`,
      summary: 'Elevated sodium can trigger transient water retention that masks true fat-loss scale trends.',
      evidence: `Logged: ${day.totalSodiumMg.toLocaleString()} mg vs ${targets.sodiumMaxMg.toLocaleString()} mg ceiling.`,
      recommendation:
        'Increase water intake by 500 mL today and choose fresh whole proteins over cured or restaurant meals tonight.',
    });
  } else if (day.waterMl < targets.waterMl * 0.6 && day.entryCount > 0) {
    insights.push({
      id: 'hydration-gap',
      severity: 'optimization',
      category: 'Hydration',
      title: `${(targets.waterMl - day.waterMl).toLocaleString()} mL water remaining today`,
      summary: 'Mild dehydration is often misread as mid-afternoon hunger, especially during an energy deficit.',
      evidence: `Logged: ${day.waterMl.toLocaleString()} mL / ${targets.waterMl.toLocaleString()} mL (${Math.round((day.waterMl / targets.waterMl) * 100)}%).`,
      recommendation: 'Log two 250 mL glasses over the next couple of hours.',
    });
  }

  return insights;
}

export function getSmartFoodMatches(
  foods: FoodItem[],
  day: DaySummary,
  targets: MetabolicTargets,
  unit: EnergyUnit
): SmartFoodMatch[] {
  const remainingKj = Math.max(0, targets.targetKj - day.totalKj);
  const remainingProtein = Math.max(0, targets.proteinG - day.totalProtein);
  const remainingFiber = Math.max(0, targets.fiberG - day.totalFiber);

  if (remainingKj < 150) return [];

  const scored = foods
    .filter((f) => f.kj >= 180 && f.kj <= Math.max(1200, remainingKj * 1.1))
    .map((food) => {
      const servings = food.kj > remainingKj ? 0.5 : 1;
      const effKj = Math.round(food.kj * servings);
      const effProtein = Math.round(food.protein * servings * 10) / 10;
      const effFiber = Math.round(food.fiber * servings * 10) / 10;

      if (effKj > remainingKj * 1.08) return null;

      let score = 0;
      const reasons: string[] = [];

      const proteinDensity = food.protein / (food.kj / 1000); // g per 1000 kJ
      if (remainingProtein > 15) {
        score += proteinDensity * 2.2;
        if (effProtein >= 15) reasons.push(`+${effProtein} g protein`);
      }

      if (remainingFiber > 6 && effFiber >= 3) {
        score += effFiber * 3;
        reasons.push(`+${effFiber} g fiber`);
      }

      // Bonus for fitting nicely inside remaining budget (40%–95%)
      const budgetFit = effKj / remainingKj;
      if (budgetFit >= 0.35 && budgetFit <= 0.95) {
        score += 18;
      }

      if (reasons.length === 0) {
        reasons.push(`Fits within ${formatEnergyWithUnit(remainingKj, unit)} left`);
      }

      return {
        food,
        recommendedServings: servings,
        matchReason: reasons.join(' · '),
        kj: effKj,
        protein: effProtein,
        score,
      };
    })
    .filter((item): item is SmartFoodMatch & { score: number } => item !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return scored.map(({ score: _score, ...rest }) => rest);
}
