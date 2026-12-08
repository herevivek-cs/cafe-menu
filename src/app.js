import { CATEGORIES, MENU_ITEMS, MILK_OPTIONS } from './menu-data.js';
import {
  calculateOrderTotals,
  DAILY_CALORIE_REF,
  filterAndSortItems,
  formatMoney,
  resolveDish,
} from './menu-logic.js';
import {
  initHeroParallax,
  initScrollChoreography,
  observeRevealElements,
  renderScrollStages,
} from './scroll-stages.js';

const DISH_THUMB_MAP = {
  espresso: './assets/layer-espresso.svg',
  tea: './assets/layer-matcha.svg',
  bakery: './assets/layer-croissant-base.svg',
  brunch: './assets/layer-avocado.svg',
  bowls: './assets/layer-quinoa-bowl.svg',
  patisserie: './assets/layer-cheesecake.svg',
  'avocado-dukkah-tartine': './assets/layer-egg.svg',
  'vanilla-oat-latte': './assets/layer-foam.svg',
  'pistachio-twice-baked': './assets/layer-pistachio.svg',
  'harvest-quinoa-bowl': './assets/layer-chickpeas.svg',
};

const state = {
  category: 'all',
  search: '',
  dietary: [],
  calorieRange: 'all',
  sortBy: 'menu',
  theme: 'obsidian',
  expandAllBreakdowns: false,
  expandedBreakdowns: new Set(),
  manualExplodedStages: new Set(),
  milkSelections: Object.fromEntries(
    MENU_ITEMS.filter((i) => i.supportsMilk).map((i) => [i.id, i.defaultMilk])
  ),
  order: [],
  mobileCheckOpen: false,
};

let scrollController = null;

const els = {
  mastheadStats: document.getElementById('masthead-stats'),
  scrollStagesRoot: document.getElementById('scroll-stages-root'),
  categoryTabs: document.getElementById('category-tabs'),
  menuSections: document.getElementById('menu-sections'),
  emptyState: document.getElementById('empty-state'),
  searchInput: document.getElementById('menu-search'),
  clearSearch: document.getElementById('clear-search'),
  calorieFilter: document.getElementById('calorie-filter'),
  sortSelect: document.getElementById('sort-select'),
  dietaryPills: document.getElementById('dietary-pills'),
  resetFilters: document.getElementById('reset-filters'),
  emptyResetBtn: document.getElementById('empty-reset-btn'),
  themeToggle: document.getElementById('theme-toggle'),
  themeLabel: document.getElementById('theme-label'),
  expandAllBtn: document.getElementById('expand-all-kcal'),
  expandLabel: document.getElementById('expand-label'),
  navCheckBtn: document.getElementById('nav-check-btn'),
  navCheckCount: document.getElementById('nav-check-count'),
  navCheckKcal: document.getElementById('nav-check-kcal'),
  checkLines: document.getElementById('check-lines'),
  checkItemCount: document.getElementById('check-item-count'),
  checkTotalKcal: document.getElementById('check-total-kcal'),
  calorieProgressbar: document.getElementById('calorie-progressbar'),
  calorieMeterFill: document.getElementById('calorie-meter-fill'),
  calorieMeterCaption: document.getElementById('calorie-meter-caption'),
  checkSubtotal: document.getElementById('check-subtotal'),
  checkTax: document.getElementById('check-tax'),
  checkTotal: document.getElementById('check-total'),
  placeOrderBtn: document.getElementById('place-order-btn'),
  clearOrderBtn: document.getElementById('clear-order-btn'),
  guestCheckPanel: document.getElementById('guest-check-aside'),
  mobileCheckFab: document.getElementById('mobile-check-fab'),
  fabCount: document.getElementById('fab-count'),
  fabKcal: document.getElementById('fab-kcal'),
  fabTotal: document.getElementById('fab-total'),
  orderModal: document.getElementById('order-modal'),
  modalSummary: document.getElementById('modal-summary'),
  modalItems: document.getElementById('modal-items'),
  closeModalBtn: document.getElementById('close-modal-btn'),
};

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function highlightMatch(text, query) {
  const safe = escapeHtml(text);
  const trimmed = query.trim();
  if (!trimmed) return safe;
  const escapedQuery = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, 'ig');
  return safe.replace(regex, '<mark class="search-hit">$1</mark>');
}

function renderMastheadStats() {
  const totalDishes = MENU_ITEMS.length;
  const minKcal = Math.min(
    ...MENU_ITEMS.map((item) => resolveDish(item, state.milkSelections[item.id]).totalKcal)
  );
  const maxKcal = Math.max(
    ...MENU_ITEMS.map((item) => resolveDish(item, state.milkSelections[item.id]).totalKcal)
  );
  const veganCount = MENU_ITEMS.filter((item) =>
    resolveDish(item, state.milkSelections[item.id]).dietary.includes('VG')
  ).length;

  els.mastheadStats.innerHTML = `
    <span>${totalDishes} Dishes</span>
    <span>&bull;</span>
    <span>100% Ingredients &amp; Kcal Listed</span>
    <span>&bull;</span>
    <span>${minKcal}–${maxKcal} kcal</span>
    <span>&bull;</span>
    <span>${veganCount} Vegan</span>
  `;
}

function renderCategoryTabs() {
  const allTab = `<button type="button" class="cat-tab ${
    state.category === 'all' ? 'active' : ''
  }" data-cat="all">Full Menu (${MENU_ITEMS.length})</button>`;

  const catTabs = CATEGORIES.map((cat) => {
    const count = MENU_ITEMS.filter((item) => item.category === cat.id).length;
    const isActive = state.category === cat.id;
    return `<button type="button" class="cat-tab ${isActive ? 'active' : ''}" data-cat="${
      cat.id
    }">${cat.roman}. ${escapeHtml(cat.title.split('&')[0].trim())} (${count})</button>`;
  }).join('');

  els.categoryTabs.innerHTML = allTab + catTabs;
}

function getOrderQtyForCurrentVariant(item, resolved) {
  const key = resolved.milkOption ? `${item.id}::${resolved.milkOption.id}` : item.id;
  const line = state.order.find((entry) => entry.key === key);
  return line ? line.qty : 0;
}

function renderDishCard(item, resolved) {
  const isBreakdownOpen = state.expandAllBreakdowns || state.expandedBreakdowns.has(item.id);
  const qtyInCheck = getOrderQtyForCurrentVariant(item, resolved);
  const query = state.search;
  const thumbSrc = DISH_THUMB_MAP[item.id] || DISH_THUMB_MAP[item.category] || './assets/layer-beans.svg';

  const ingredientsInline = resolved.ingredients
    .map(
      (ing) =>
        `<span>${highlightMatch(ing.name, query)} <span class="ing-amt">(${escapeHtml(
          ing.amount
        )})</span></span>`
    )
    .join('<span class="ing-sep">&middot;</span>');

  const breakdownRows = resolved.ingredients
    .map((ing) => {
      const pct = resolved.totalKcal > 0 ? Math.round((ing.kcal / resolved.totalKcal) * 100) : 0;
      return `
        <div class="breakdown-row">
          <span class="breakdown-name" title="${escapeHtml(ing.name)}">${escapeHtml(ing.name)} (${escapeHtml(
            ing.amount
          )})</span>
          <div class="breakdown-bar-wrap" aria-hidden="true">
            <div class="breakdown-bar" style="width: ${pct}%"></div>
          </div>
          <span class="breakdown-kcal">${ing.kcal} kcal</span>
        </div>
      `;
    })
    .join('');

  const milkSelectorHtml = item.supportsMilk
    ? `
      <div class="milk-selector" role="group" aria-label="Select milk for ${escapeHtml(item.name)}">
        <span class="milk-label">Milk:</span>
        ${MILK_OPTIONS.map((milk) => {
          const selected = (state.milkSelections[item.id] || item.defaultMilk) === milk.id;
          const extra = milk.extraPrice > 0 ? ` +${formatMoney(milk.extraPrice)}` : '';
          return `<button type="button" class="milk-btn ${
            selected ? 'active' : ''
          }" data-action="select-milk" data-item-id="${item.id}" data-milk-id="${milk.id}">${escapeHtml(
            milk.label.replace('Organic ', '').replace('Barista ', '').replace('Roasted ', '')
          )}${extra}</button>`;
        }).join('')}
      </div>
    `
    : '';

  const dietTagsHtml = resolved.dietary
    .map((tag) => `<span class="diet-tag">${escapeHtml(tag)}</span>`)
    .join('');

  return `
    <article class="dish-card is-visible" data-dish-id="${item.id}">
      <div class="dish-top-flex">
        <div class="dish-thumb-wrap" aria-hidden="true">
          <img src="${thumbSrc}" alt="" class="dish-thumb" />
        </div>
        <div class="dish-headline">
          <div class="dish-title-row">
            <h3 class="dish-name">${highlightMatch(item.name, query)}</h3>
            <div class="dish-metrics">
              <span class="kcal-badge">${resolved.totalKcal} kcal</span>
              <span class="dish-price">${formatMoney(resolved.price)}</span>
            </div>
          </div>
          <p class="dish-desc">${highlightMatch(item.description, query)}</p>
        </div>
      </div>

      <div class="dish-meta-row">
        <div class="diet-badges">
          ${item.featured ? '<span class="badge-featured">Signature</span>' : ''}
          ${dietTagsHtml}
        </div>
        <button
          type="button"
          class="add-btn ${qtyInCheck > 0 ? 'in-check' : ''}"
          data-action="add-to-check"
          data-item-id="${item.id}"
        >
          ${qtyInCheck > 0 ? `✓ Added (${qtyInCheck})` : '+ Add'}
        </button>
      </div>

      <div class="ingredients-block">
        <div class="ingredients-header">
          <span class="ingredients-label">Ingredients</span>
          <button
            type="button"
            class="breakdown-toggle"
            data-action="toggle-breakdown"
            data-item-id="${item.id}"
            aria-expanded="${isBreakdownOpen}"
          >
            ${isBreakdownOpen ? 'Hide kcal breakdown ▴' : 'Kcal per ingredient ▾'}
          </button>
        </div>
        <p class="ingredients-inline">${ingredientsInline}</p>
        ${
          isBreakdownOpen
            ? `
          <div class="kcal-breakdown">
            ${breakdownRows}
            <div class="breakdown-total-row">
              <span>Verified Dish Total</span>
              <span>${resolved.totalKcal} kcal</span>
            </div>
          </div>
        `
            : ''
        }
      </div>

      ${milkSelectorHtml}
    </article>
  `;
}

function renderMenuSections() {
  const filtered = filterAndSortItems(MENU_ITEMS, state.milkSelections, {
    category: state.category,
    search: state.search,
    dietary: state.dietary,
    calorieRange: state.calorieRange,
    sortBy: state.sortBy,
  });

  const hasActiveFilters =
    state.category !== 'all' ||
    state.search.trim() !== '' ||
    state.dietary.length > 0 ||
    state.calorieRange !== 'all' ||
    state.sortBy !== 'menu';

  els.resetFilters.classList.toggle('hidden', !hasActiveFilters);
  els.clearSearch.classList.toggle('hidden', state.search.trim() === '');

  if (filtered.length === 0) {
    els.menuSections.innerHTML = '';
    els.emptyState.classList.remove('hidden');
    return;
  }

  els.emptyState.classList.add('hidden');

  if (state.sortBy !== 'menu' && state.category === 'all') {
    const sortLabels = {
      'kcal-asc': 'Lowest to Highest Calories',
      'kcal-desc': 'Highest to Lowest Calories',
      'price-asc': 'Lowest to Highest Price',
    };
    els.menuSections.innerHTML = `
      <section class="menu-section">
        <div class="section-header">
          <div>
            <div class="section-kicker">ALL SECTIONS &bull; ${filtered.length} DISHES</div>
            <h2 class="section-title">Sorted Menu — ${sortLabels[state.sortBy]}</h2>
          </div>
        </div>
        <div class="dishes-grid">
          ${filtered.map(({ item, resolved }) => renderDishCard(item, resolved)).join('')}
        </div>
      </section>
    `;
    return;
  }

  const sectionsHtml = CATEGORIES.map((cat) => {
    const catEntries = filtered.filter(({ item }) => item.category === cat.id);
    if (catEntries.length === 0) return '';

    return `
      <section class="menu-section" id="section-${cat.id}">
        <div class="section-header">
          <div>
            <div class="section-kicker">${cat.roman} &bull; ${escapeHtml(cat.hours)}</div>
            <h2 class="section-title">${escapeHtml(cat.title)}</h2>
          </div>
          <p class="section-subtitle">${escapeHtml(cat.subtitle)}</p>
        </div>
        <div class="dishes-grid">
          ${catEntries.map(({ item, resolved }) => renderDishCard(item, resolved)).join('')}
        </div>
      </section>
    `;
  }).join('');

  els.menuSections.innerHTML = sectionsHtml;
}

function renderGuestCheck() {
  const totals = calculateOrderTotals(state.order);

  els.checkItemCount.textContent = `${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'}`;
  els.checkTotalKcal.textContent = String(totals.totalKcal);
  els.navCheckCount.textContent = String(totals.itemCount);
  els.navCheckKcal.textContent = String(totals.totalKcal);

  const clampedPct = Math.min(100, totals.dailyPct);
  els.calorieMeterFill.style.width = `${clampedPct}%`;
  els.calorieProgressbar.setAttribute('aria-valuenow', String(totals.totalKcal));
  els.calorieMeterCaption.textContent = `${totals.dailyPct}% of ${DAILY_CALORIE_REF.toLocaleString()} kcal daily reference`;

  els.checkSubtotal.textContent = formatMoney(totals.subtotal);
  els.checkTax.textContent = formatMoney(totals.tax);
  els.checkTotal.textContent = formatMoney(totals.total);

  els.fabCount.textContent = String(totals.itemCount);
  els.fabKcal.textContent = String(totals.totalKcal);
  els.fabTotal.textContent = formatMoney(totals.total);

  els.placeOrderBtn.disabled = state.order.length === 0;
  els.clearOrderBtn.classList.toggle('hidden', state.order.length === 0);

  if (state.order.length === 0) {
    els.checkLines.innerHTML = `
      <div class="check-empty">
        <p>Your table check is empty.</p>
        <span>Click <strong>+ Add</strong> beside any dish on the menu or scroll stage to tally calories &amp; price.</span>
      </div>
    `;
    return;
  }

  els.checkLines.innerHTML = state.order
    .map(
      (line) => `
      <div class="check-line">
        <div class="check-line-top">
          <div>
            <div class="check-line-name">${escapeHtml(line.name)}</div>
            ${line.variantLabel ? `<div class="check-line-variant">${escapeHtml(line.variantLabel)}</div>` : ''}
          </div>
          <span class="check-line-price">${formatMoney(line.unitPrice * line.qty)}</span>
        </div>
        <div class="check-line-bottom">
          <span class="check-line-kcal">${line.unitKcal * line.qty} kcal (${line.unitKcal} ea)</span>
          <div class="qty-stepper">
            <button type="button" class="qty-btn" data-action="dec-qty" data-key="${escapeHtml(line.key)}" aria-label="Decrease quantity">&minus;</button>
            <span class="qty-val">${line.qty}</span>
            <button type="button" class="qty-btn" data-action="inc-qty" data-key="${escapeHtml(line.key)}" aria-label="Increase quantity">+</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function refreshStagesAndMenu() {
  renderMastheadStats();
  renderScrollStages(els.scrollStagesRoot, state);
  renderMenuSections();
  if (scrollController) scrollController.updateStages();
}

function addToCheck(itemId) {
  const item = MENU_ITEMS.find((i) => i.id === itemId);
  if (!item) return;

  const milkId = state.milkSelections[item.id] || item.defaultMilk;
  const resolved = resolveDish(item, milkId);
  const key = resolved.milkOption ? `${item.id}::${resolved.milkOption.id}` : item.id;
  const existing = state.order.find((line) => line.key === key);

  if (existing) {
    existing.qty += 1;
  } else {
    state.order.push({
      key,
      itemId: item.id,
      name: item.name,
      variantLabel: resolved.milkOption ? resolved.milkOption.label : '',
      unitPrice: resolved.price,
      unitKcal: resolved.totalKcal,
      qty: 1,
    });
  }

  renderMenuSections();
  renderGuestCheck();
}

function updateOrderQty(key, delta) {
  const idx = state.order.findIndex((line) => line.key === key);
  if (idx === -1) return;
  state.order[idx].qty += delta;
  if (state.order[idx].qty <= 0) {
    state.order.splice(idx, 1);
  }
  renderMenuSections();
  renderGuestCheck();
}

function resetAllFilters() {
  state.category = 'all';
  state.search = '';
  state.dietary = [];
  state.calorieRange = 'all';
  state.sortBy = 'menu';

  els.searchInput.value = '';
  els.calorieFilter.value = 'all';
  els.sortSelect.value = 'menu';
  document.querySelectorAll('.diet-pill').forEach((btn) => btn.classList.remove('active'));

  renderCategoryTabs();
  renderMenuSections();
}

function bindEvents() {
  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderMenuSections();
  });

  els.clearSearch.addEventListener('click', () => {
    state.search = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    renderMenuSections();
  });

  els.calorieFilter.addEventListener('change', (e) => {
    state.calorieRange = e.target.value;
    renderMenuSections();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderMenuSections();
  });

  els.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderCategoryTabs();
    renderMenuSections();
  });

  els.dietaryPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.diet-pill');
    if (!btn) return;
    const tag = btn.dataset.diet;
    if (state.dietary.includes(tag)) {
      state.dietary = state.dietary.filter((t) => t !== tag);
      btn.classList.remove('active');
    } else {
      state.dietary.push(tag);
      btn.classList.add('active');
    }
    renderMenuSections();
  });

  els.resetFilters.addEventListener('click', resetAllFilters);
  els.emptyResetBtn.addEventListener('click', resetAllFilters);

  // Scroll Stages Interactions (Milk switch, Explode toggle, Add to check)
  els.scrollStagesRoot.addEventListener('click', (e) => {
    const milkPill = e.target.closest('[data-stage-milk]');
    if (milkPill) {
      state.milkSelections[milkPill.dataset.itemId] = milkPill.dataset.stageMilk;
      refreshStagesAndMenu();
      return;
    }

    const toggleBtn = e.target.closest('[data-stage-toggle]');
    if (toggleBtn) {
      const id = toggleBtn.dataset.stageToggle;
      if (state.manualExplodedStages.has(id)) {
        state.manualExplodedStages.delete(id);
      } else {
        state.manualExplodedStages.add(id);
      }
      renderScrollStages(els.scrollStagesRoot, state);
      if (scrollController) scrollController.updateStages();
      return;
    }

    const addBtn = e.target.closest('[data-action="add-to-check"]');
    if (addBtn) {
      addToCheck(addBtn.dataset.itemId);
    }
  });

  // Full Menu Grid Interactions
  els.menuSections.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const { action, itemId, milkId } = target.dataset;

    if (action === 'select-milk') {
      state.milkSelections[itemId] = milkId;
      refreshStagesAndMenu();
    } else if (action === 'toggle-breakdown') {
      if (state.expandedBreakdowns.has(itemId)) {
        state.expandedBreakdowns.delete(itemId);
      } else {
        state.expandedBreakdowns.add(itemId);
      }
      renderMenuSections();
    } else if (action === 'add-to-check') {
      addToCheck(itemId);
    }
  });

  els.checkLines.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const { action, key } = target.dataset;
    if (action === 'inc-qty') updateOrderQty(key, 1);
    if (action === 'dec-qty') updateOrderQty(key, -1);
  });

  els.clearOrderBtn.addEventListener('click', () => {
    state.order = [];
    renderMenuSections();
    renderGuestCheck();
  });

  els.navCheckBtn.addEventListener('click', () => {
    document.getElementById('guest-check-aside')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (window.innerWidth <= 1120) {
      state.mobileCheckOpen = !state.mobileCheckOpen;
      els.guestCheckPanel.classList.toggle('mobile-open', state.mobileCheckOpen);
    }
  });

  els.placeOrderBtn.addEventListener('click', () => {
    const totals = calculateOrderTotals(state.order);
    els.modalSummary.textContent = `${totals.itemCount} items · ${totals.totalKcal} total kcal (${totals.dailyPct}% of 2,000 kcal daily ref) · Total ${formatMoney(totals.total)}`;
    els.modalItems.innerHTML = state.order
      .map(
        (line) => `
        <div class="modal-item-row">
          <span>${line.qty}× ${escapeHtml(line.name)}${
            line.variantLabel ? ` (${escapeHtml(line.variantLabel)})` : ''
          }</span>
          <span>${line.unitKcal * line.qty} kcal · ${formatMoney(line.unitPrice * line.qty)}</span>
        </div>
      `
      )
      .join('');
    els.orderModal.classList.remove('hidden');
  });

  els.closeModalBtn.addEventListener('click', () => {
    els.orderModal.classList.add('hidden');
  });

  els.orderModal.addEventListener('click', (e) => {
    if (e.target === els.orderModal) {
      els.orderModal.classList.add('hidden');
    }
  });

  els.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'obsidian' ? 'paper' : 'obsidian';
    document.documentElement.setAttribute('data-theme', state.theme);
    const isObsidian = state.theme === 'obsidian';
    els.themeToggle.setAttribute('aria-pressed', String(isObsidian));
    els.themeLabel.textContent = isObsidian ? 'Warm Paper' : 'Obsidian Keynote';
  });

  els.expandAllBtn.addEventListener('click', () => {
    state.expandAllBreakdowns = !state.expandAllBreakdowns;
    els.expandAllBtn.setAttribute('aria-pressed', String(state.expandAllBreakdowns));
    els.expandLabel.textContent = state.expandAllBreakdowns ? 'Collapse Kcal' : 'All Kcal Bars';
    renderMenuSections();
  });

  els.mobileCheckFab.addEventListener('click', () => {
    state.mobileCheckOpen = !state.mobileCheckOpen;
    els.guestCheckPanel.classList.toggle('mobile-open', state.mobileCheckOpen);
  });
}

function init() {
  renderMastheadStats();
  renderScrollStages(els.scrollStagesRoot, state);
  renderCategoryTabs();
  renderMenuSections();
  renderGuestCheck();
  bindEvents();
  initHeroParallax();
  scrollController = initScrollChoreography(state);
  observeRevealElements();
}

init();
