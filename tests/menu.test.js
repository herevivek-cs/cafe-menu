import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, MENU_ITEMS, MILK_OPTIONS } from '../src/menu-data.js';
import { calculateOrderTotals, filterAndSortItems, resolveDish } from '../src/menu-logic.js';
import { SCROLL_STAGES } from '../src/scroll-stages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

test('every dish has valid category, non-empty ingredients with amounts and kcal, and positive calories', () => {
  const categoryIds = new Set(CATEGORIES.map((c) => c.id));
  assert.ok(MENU_ITEMS.length >= 20, 'Expected at least 20 cafe menu items');

  for (const item of MENU_ITEMS) {
    assert.ok(categoryIds.has(item.category), `Invalid category on ${item.id}`);
    assert.ok(item.name && item.name.trim().length > 0, `Missing name on ${item.id}`);
    assert.ok(item.price > 0, `Invalid price on ${item.id}`);
    assert.ok(Array.isArray(item.ingredients) && item.ingredients.length > 0, `Missing ingredients on ${item.id}`);

    for (const ing of item.ingredients) {
      assert.ok(ing.name && ing.name.trim().length > 0, `Missing ingredient name on ${item.id}`);
      assert.ok(ing.amount && ing.amount.trim().length > 0, `Missing ingredient amount on ${item.id}`);
      assert.equal(typeof ing.kcal, 'number', `kcal must be number on ${item.id}`);
      assert.ok(ing.kcal >= 0, `Negative kcal on ${item.id}`);
    }

    const resolved = resolveDish(item, item.defaultMilk);
    const summed = resolved.ingredients.reduce((acc, ing) => acc + ing.kcal, 0);
    assert.equal(resolved.totalKcal, summed, `Calorie sum mismatch on ${item.id}`);
    assert.ok(resolved.totalKcal > 0, `Total kcal must be > 0 on ${item.id}`);
  }
});

test('all scroll stages reference valid dishes, existing asset SVGs, and matching kcal totals', () => {
  assert.equal(SCROLL_STAGES.length, 4);

  for (const stage of SCROLL_STAGES) {
    const item = MENU_ITEMS.find((m) => m.id === stage.dishId);
    assert.ok(item, `Unknown dishId in stage: ${stage.dishId}`);
    const resolved = resolveDish(item, item.defaultMilk);

    let layerSum = 0;
    for (const layer of stage.layers) {
      const assetPath = path.resolve(projectRoot, layer.src);
      assert.ok(fs.existsSync(assetPath), `Missing layer asset: ${layer.src}`);
      layerSum += layer.kcal;
    }

    assert.equal(layerSum, resolved.totalKcal, `Stage layer kcal mismatch on ${stage.dishId}`);
  }
});

test('milk selection dynamically updates ingredients, calories, price, and dietary flags', () => {
  const latte = MENU_ITEMS.find((i) => i.id === 'vanilla-oat-latte');
  assert.ok(latte);

  const whole = resolveDish(latte, 'whole');
  const oat = resolveDish(latte, 'oat');
  const almond = resolveDish(latte, 'almond');

  assert.ok(whole.totalKcal > oat.totalKcal);
  assert.ok(oat.totalKcal > almond.totalKcal);
  assert.equal(oat.price, Number((latte.price + 0.75).toFixed(2)));
  assert.equal(whole.price, latte.price);

  assert.ok(oat.dietary.includes('VG'));
  assert.ok(oat.dietary.includes('DF'));
  assert.ok(!whole.dietary.includes('VG'));
  assert.ok(!whole.dietary.includes('DF'));

  assert.ok(almond.ingredients.some((i) => i.name.toLowerCase().includes('almond milk')));
  assert.ok(MILK_OPTIONS.length >= 4);
});

test('filtering searches inside ingredients and respects calorie & dietary filters', () => {
  const defaultMilks = Object.fromEntries(
    MENU_ITEMS.filter((i) => i.supportsMilk).map((i) => [i.id, i.defaultMilk])
  );

  const dukkahMatches = filterAndSortItems(MENU_ITEMS, defaultMilks, { search: 'dukkah' });
  assert.equal(dukkahMatches.length, 1);
  assert.equal(dukkahMatches[0].item.id, 'avocado-dukkah-tartine');

  const lightDishes = filterAndSortItems(MENU_ITEMS, defaultMilks, { calorieRange: 'under-250' });
  assert.ok(lightDishes.length > 0);
  for (const entry of lightDishes) {
    assert.ok(entry.resolved.totalKcal < 250);
  }

  const sortedAsc = filterAndSortItems(MENU_ITEMS, defaultMilks, { sortBy: 'kcal-asc' });
  for (let i = 1; i < sortedAsc.length; i += 1) {
    assert.ok(sortedAsc[i].resolved.totalKcal >= sortedAsc[i - 1].resolved.totalKcal);
  }
});

test('calculateOrderTotals computes accurate subtotal, tax, total, and meal calories', () => {
  const totals = calculateOrderTotals([
    { unitPrice: 5.0, unitKcal: 150, qty: 2 },
    { unitPrice: 14.0, unitKcal: 500, qty: 1 },
  ]);

  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 24.0);
  assert.equal(totals.tax, 2.04);
  assert.equal(totals.total, 26.04);
  assert.equal(totals.totalKcal, 800);
  assert.equal(totals.dailyPct, 40);
});
