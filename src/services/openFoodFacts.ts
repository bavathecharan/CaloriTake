import { FoodCategory } from '../types/nutrition';
import { kcalToKj } from '../utils/nutritionEngine';

export interface ScannedNutrientBasis {
  label: string;
  grams: number;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
}

export interface ScannedFoodProduct {
  barcode: string;
  name: string;
  brand: string;
  quantity: string;
  category: FoodCategory;
  per100g: ScannedNutrientBasis;
  perServing: ScannedNutrientBasis | null;
}

interface OffNutriments {
  'energy-kj_100g'?: number;
  'energy-kcal_100g'?: number;
  energy_100g?: number;
  'energy-kj_serving'?: number;
  'energy-kcal_serving'?: number;
  energy_serving?: number;
  proteins_100g?: number;
  proteins_serving?: number;
  carbohydrates_100g?: number;
  carbohydrates_serving?: number;
  fat_100g?: number;
  fat_serving?: number;
  fiber_100g?: number;
  fiber_serving?: number;
  sodium_100g?: number;
  sodium_serving?: number;
  salt_100g?: number;
  salt_serving?: number;
}

interface OffApiResponse {
  status: number;
  code?: string;
  product?: {
    code?: string;
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    quantity?: string;
    serving_size?: string;
    serving_quantity?: number | string;
    categories_tags?: string[];
    nutriments?: OffNutriments;
  };
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function inferCategory(tags: string[] = []): FoodCategory {
  const joined = tags.join(' ').toLowerCase();
  if (
    joined.includes('meat') ||
    joined.includes('poultry') ||
    joined.includes('fish') ||
    joined.includes('seafood') ||
    joined.includes('egg') ||
    joined.includes('tofu') ||
    joined.includes('protein')
  ) {
    return 'Protein';
  }
  if (
    joined.includes('dairy') ||
    joined.includes('milk') ||
    joined.includes('yogurt') ||
    joined.includes('yoghurt') ||
    joined.includes('cheese') ||
    joined.includes('plant-based-milk')
  ) {
    return 'Dairy & Alternatives';
  }
  if (
    joined.includes('bread') ||
    joined.includes('cereal') ||
    joined.includes('oat') ||
    joined.includes('rice') ||
    joined.includes('pasta') ||
    joined.includes('grain') ||
    joined.includes('bakery')
  ) {
    return 'Grains & Bakery';
  }
  if (
    joined.includes('fruit') ||
    joined.includes('vegetable') ||
    joined.includes('legume') ||
    joined.includes('salad')
  ) {
    return 'Fruit & Vegetables';
  }
  if (
    joined.includes('nut') ||
    joined.includes('seed') ||
    joined.includes('oil') ||
    joined.includes('butter') ||
    joined.includes('spread')
  ) {
    return 'Fats & Nuts';
  }
  if (
    joined.includes('beverage') ||
    joined.includes('drink') ||
    joined.includes('coffee') ||
    joined.includes('tea') ||
    joined.includes('juice') ||
    joined.includes('soda')
  ) {
    return 'Beverages';
  }
  return 'Prepared Meals';
}

function resolveEnergyKj(
  kjVal: number | null,
  kcalVal: number | null,
  rawEnergyVal: number | null
): number {
  if (kjVal !== null && kjVal >= 0) return Math.round(kjVal);
  if (kcalVal !== null && kcalVal >= 0) return kcalToKj(kcalVal);
  if (rawEnergyVal !== null && rawEnergyVal >= 0) return Math.round(rawEnergyVal);
  return 0;
}

function resolveSodiumMg(
  sodiumG: number | null,
  saltG: number | null
): number {
  if (sodiumG !== null && sodiumG >= 0) return Math.round(sodiumG * 1000);
  if (saltG !== null && saltG >= 0) return Math.round(saltG * 400);
  return 0;
}

export async function fetchFoodByBarcode(
  rawBarcode: string
): Promise<ScannedFoodProduct> {
  const barcode = rawBarcode.replace(/\s+/g, '').trim();
  if (!/^\d{6,14}$/.test(barcode)) {
    throw new Error('Enter a valid 6 to 14 digit product barcode (EAN/UPC).');
  }

  const fields = [
    'code',
    'product_name',
    'product_name_en',
    'brands',
    'quantity',
    'serving_size',
    'serving_quantity',
    'categories_tags',
    'nutriments',
  ].join(',');

  const response = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      barcode
    )}.json?fields=${fields}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    }
  );

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`No product found in Open Food Facts for barcode ${barcode}.`);
    }
    throw new Error(`Food database request failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as OffApiResponse;
  if (data.status !== 1 || !data.product) {
    throw new Error(`No product found in Open Food Facts for barcode ${barcode}.`);
  }

  const p = data.product;
  const n = p.nutriments ?? {};

  const baseName =
    p.product_name_en?.trim() ||
    p.product_name?.trim() ||
    `Product ${barcode}`;
  const brand = p.brands?.split(',')[0]?.trim() || '';
  const displayName =
    brand && !baseName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} — ${baseName}`
      : baseName;

  const per100g: ScannedNutrientBasis = {
    label: '100 g',
    grams: 100,
    kj: resolveEnergyKj(
      toNumber(n['energy-kj_100g']),
      toNumber(n['energy-kcal_100g']),
      toNumber(n.energy_100g)
    ),
    protein: round1(Math.max(0, toNumber(n.proteins_100g) ?? 0)),
    carbs: round1(Math.max(0, toNumber(n.carbohydrates_100g) ?? 0)),
    fat: round1(Math.max(0, toNumber(n.fat_100g) ?? 0)),
    fiber: round1(Math.max(0, toNumber(n.fiber_100g) ?? 0)),
    sodiumMg: resolveSodiumMg(toNumber(n.sodium_100g), toNumber(n.salt_100g)),
  };

  const servingGrams = toNumber(p.serving_quantity);
  const hasServingNutriments =
    toNumber(n['energy-kj_serving']) !== null ||
    toNumber(n['energy-kcal_serving']) !== null ||
    toNumber(n.energy_serving) !== null;

  let perServing: ScannedNutrientBasis | null = null;
  if (hasServingNutriments) {
    perServing = {
      label: p.serving_size?.trim() || (servingGrams ? `${servingGrams} g serving` : '1 serving'),
      grams: servingGrams && servingGrams > 0 ? servingGrams : 100,
      kj: resolveEnergyKj(
        toNumber(n['energy-kj_serving']),
        toNumber(n['energy-kcal_serving']),
        toNumber(n.energy_serving)
      ),
      protein: round1(Math.max(0, toNumber(n.proteins_serving) ?? 0)),
      carbs: round1(Math.max(0, toNumber(n.carbohydrates_serving) ?? 0)),
      fat: round1(Math.max(0, toNumber(n.fat_serving) ?? 0)),
      fiber: round1(Math.max(0, toNumber(n.fiber_serving) ?? 0)),
      sodiumMg: resolveSodiumMg(toNumber(n.sodium_serving), toNumber(n.salt_serving)),
    };
  } else if (servingGrams && servingGrams > 0 && servingGrams !== 100) {
    const ratio = servingGrams / 100;
    perServing = {
      label: p.serving_size?.trim() || `${servingGrams} g serving`,
      grams: servingGrams,
      kj: Math.round(per100g.kj * ratio),
      protein: round1(per100g.protein * ratio),
      carbs: round1(per100g.carbs * ratio),
      fat: round1(per100g.fat * ratio),
      fiber: round1(per100g.fiber * ratio),
      sodiumMg: Math.round(per100g.sodiumMg * ratio),
    };
  }

  return {
    barcode: p.code || barcode,
    name: displayName,
    brand,
    quantity: p.quantity?.trim() || '',
    category: inferCategory(p.categories_tags),
    per100g,
    perServing,
  };
}
