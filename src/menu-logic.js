import { MILK_OPTIONS } from './menu-data.js';

export const DAILY_CALORIE_REF = 2000;
export const TAX_RATE = 0.085;

/**
 * Resolve a milk option by id, falling back to the first option.
 */
export function getMilkOption(milkId) {
  return MILK_OPTIONS.find((m) => m.id === milkId) || MILK_OPTIONS[0];
}

/**
 * Scale an amount string like "180ml" by a numeric factor, rounded cleanly.
 */
function scaleAmount(amountStr, factor) {
  const match = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(amountStr.trim());
  if (!match) return amountStr;
  const val = Math.round(parseFloat(match[1]) * factor);
  return `${val}${match[2]}`;
}

/**
 * Return the effective ingredients list, total kcal, price, and dietary tags
 * for a dish given an optional selected milk id.
 */
export function resolveDish(item, selectedMilkId) {
  const baseIngredients = item.ingredients.map((ing) => ({ ...ing }));

  if (!item.supportsMilk) {
    const totalKcal = baseIngredients.reduce((sum, ing) => sum + ing.kcal, 0);
    return {
      ingredients: baseIngredients,
      totalKcal,
      price: item.price,
      dietary: [...item.dietary],
      milkOption: null,
    };
  }

  const milk = getMilkOption(selectedMilkId || item.defaultMilk);
  const scale = typeof item.milkScale === 'number' ? item.milkScale : 1;
  const milkKcal = Math.round(milk.kcal * scale);
  const milkAmount = scale === 1 ? milk.amount : scaleAmount(milk.amount, scale);

  const ingredients = [
    ...baseIngredients,
    {
      name: milk.name,
      amount: milkAmount,
      kcal: milkKcal,
      isMilk: true,
    },
  ];

  const totalKcal = ingredients.reduce((sum, ing) => sum + ing.kcal, 0);
  const price = Number((item.price + milk.extraPrice).toFixed(2));

  const dietarySet = new Set(item.dietary);
  if (milk.dairyFree) {
    if (item.dairyFreeBase) dietarySet.add('DF');
    if (item.veganBase) dietarySet.add('VG');
  } else {
    dietarySet.delete('DF');
    dietarySet.delete('VG');
  }

  return {
    ingredients,
    totalKcal,
    price,
    dietary: Array.from(dietarySet),
    milkOption: milk,
  };
}

/**
 * Filter and sort menu items based on active UI controls.
 */
export function filterAndSortItems(items, milkSelections, filters) {
  const {
    category = 'all',
    search = '',
    dietary = [],
    calorieRange = 'all',
    sortBy = 'menu',
  } = filters;

  const query = search.trim().toLowerCase();

  const resolvedList = items
    .map((item) => {
      const milkId = milkSelections[item.id] || item.defaultMilk;
      const resolved = resolveDish(item, milkId);
      return { item, resolved };
    })
    .filter(({ item, resolved }) => {
      if (category !== 'all' && item.category !== category) {
        return false;
      }

      if (dietary.length > 0) {
        const hasAll = dietary.every((tag) => resolved.dietary.includes(tag));
        if (!hasAll) return false;
      }

      if (calorieRange === 'under-250' && resolved.totalKcal >= 250) return false;
      if (calorieRange === 'under-450' && resolved.totalKcal >= 450) return false;
      if (calorieRange === 'hearty' && resolved.totalKcal < 450) return false;

      if (query) {
        const inName = item.name.toLowerCase().includes(query);
        const inDesc = item.description.toLowerCase().includes(query);
        const inIngredients = resolved.ingredients.some((ing) =>
          ing.name.toLowerCase().includes(query)
        );
        if (!inName && !inDesc && !inIngredients) return false;
      }

      return true;
    });

  if (sortBy === 'kcal-asc') {
    resolvedList.sort((a, b) => a.resolved.totalKcal - b.resolved.totalKcal);
  } else if (sortBy === 'kcal-desc') {
    resolvedList.sort((a, b) => b.resolved.totalKcal - a.resolved.totalKcal);
  } else if (sortBy === 'price-asc') {
    resolvedList.sort((a, b) => a.resolved.price - b.resolved.price);
  }

  return resolvedList;
}

/**
 * Calculate guest check summary totals.
 */
export function calculateOrderTotals(orderLines) {
  const itemCount = orderLines.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = orderLines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;
  const totalKcal = orderLines.reduce((sum, line) => sum + line.unitKcal * line.qty, 0);
  const dailyPct = Math.round((totalKcal / DAILY_CALORIE_REF) * 100);

  return {
    itemCount,
    subtotal: Number(subtotal.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    total: Number(total.toFixed(2)),
    totalKcal,
    dailyPct,
  };
}

export function formatMoney(amount) {
  return `$${amount.toFixed(2)}`;
}
