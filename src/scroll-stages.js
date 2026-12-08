import { MENU_ITEMS, MILK_OPTIONS } from './menu-data.js';
import { formatMoney, resolveDish } from './menu-logic.js';

/**
 * Configuration of the 4 Apple-style scroll-animated exploded-layer showcases.
 * Each stage ties directly to a dish in MENU_ITEMS so calories, ingredients,
 * prices, and milk customizations stay 100% synchronized.
 */
export const SCROLL_STAGES = [
  {
    dishId: 'avocado-dukkah-tartine',
    kicker: '01 · LAYERED SIGNATURE TARTINE',
    headline: 'Built on 36-hour fermentation.',
    accent: 'amber',
    layers: [
      {
        src: './assets/layer-egg.svg',
        alt: 'Soft-poached pasture-raised egg & microgreens',
        label: 'Pasture Egg & Microgreens',
        detail: '55g soft-poached + crisp greens',
        kcal: 74,
        side: 'left',
        stackedY: -44,
        explodedY: -158,
        zIndex: 4,
      },
      {
        src: './assets/layer-avocado.svg',
        alt: 'Lemon-crushed Hass avocado with toasted hazelnut dukkah',
        label: 'Hass Avocado, Dukkah & EVOO',
        detail: '95g avocado + 12g dukkah + 15g oil',
        kcal: 261,
        side: 'right',
        stackedY: -4,
        explodedY: -12,
        zIndex: 3,
      },
      {
        src: './assets/layer-sourdough.svg',
        alt: 'Thick-cut country sourdough toast',
        label: '36-Hr Country Sourdough',
        detail: '75g stone-milled blistered loaf',
        kcal: 185,
        side: 'left',
        stackedY: 42,
        explodedY: 142,
        zIndex: 2,
      },
    ],
  },
  {
    dishId: 'vanilla-oat-latte',
    kicker: '02 · LIVE-MORPH ESPRESSO STACK',
    headline: 'Choose your milk. Watch the calories shift.',
    accent: 'emerald',
    layers: [
      {
        src: './assets/layer-foam.svg',
        alt: 'Silky micro-foam rosette crown',
        label: 'Micro-Foam Crown',
        detail: 'Velvety poured latte art',
        kcalSource: 'foam',
        kcal: 24,
        side: 'right',
        stackedY: -56,
        explodedY: -156,
        zIndex: 4,
      },
      {
        src: './assets/layer-espresso.svg',
        alt: 'Double-shot Ethiopian espresso crema',
        label: 'Double-Shot Espresso',
        detail: '60ml single-origin extraction',
        kcal: 6,
        side: 'left',
        stackedY: -12,
        explodedY: -16,
        zIndex: 3,
      },
      {
        src: './assets/layer-vanilla-milk.svg',
        alt: 'Steamed milk and Madagascar vanilla bean syrup in fluted glass',
        label: 'Steamed Milk & Vanilla Bean',
        detail: '180ml milk + 15ml whole-pod syrup',
        kcalSource: 'milkAndSyrup',
        kcal: 122,
        side: 'right',
        stackedY: 46,
        explodedY: 132,
        zIndex: 2,
      },
    ],
  },
  {
    dishId: 'pistachio-twice-baked',
    kicker: '03 · LAMINATED VIENNOISERIE',
    headline: 'Twenty-seven butter layers. Sicilian pistachio heart.',
    accent: 'pistachio',
    layers: [
      {
        src: './assets/layer-pistachio.svg',
        alt: 'Bronte pistachio frangipane & crushed nuts',
        label: 'Pistachio Frangipane & Glaze',
        detail: '32g cream + 10g pistachios + 12ml syrup',
        kcal: 235,
        side: 'left',
        stackedY: -30,
        explodedY: -108,
        zIndex: 4,
      },
      {
        src: './assets/layer-croissant-base.svg',
        alt: 'Normandy cultured butter croissant base',
        label: 'Cultured Butter Croissant',
        detail: '75g 84%-butterfat laminated shell',
        kcal: 295,
        side: 'right',
        stackedY: 28,
        explodedY: 98,
        zIndex: 3,
      },
    ],
  },
  {
    dishId: 'harvest-quinoa-bowl',
    kicker: '04 · BALANCED WARM BOWL',
    headline: 'Four textures. Complete plant energy.',
    accent: 'gold',
    layers: [
      {
        src: './assets/layer-tahini.svg',
        alt: 'Lemon-garlic roasted tahini drizzle',
        label: 'Lemon-Garlic Tahini Drizzle',
        detail: '30g stone-ground sesame emulsion',
        kcal: 114,
        side: 'right',
        stackedY: -56,
        explodedY: -158,
        zIndex: 4,
      },
      {
        src: './assets/layer-chickpeas.svg',
        alt: 'Crispy chickpeas, roasted delicata squash, kale and pomegranate',
        label: 'Squash, Kale & Crispy Chickpeas',
        detail: '110g delicata + 65g chickpeas + 65g kale',
        kcal: 228,
        side: 'left',
        stackedY: -12,
        explodedY: -12,
        zIndex: 3,
      },
      {
        src: './assets/layer-quinoa-bowl.svg',
        alt: 'Steamed tri-color organic quinoa stoneware bowl',
        label: 'Tri-Color Organic Quinoa',
        detail: '140g warm protein-rich grain bed',
        kcal: 168,
        side: 'right',
        stackedY: 42,
        explodedY: 138,
        zIndex: 2,
      },
    ],
  },
];

function lerp(start, end, t) {
  return start + (end - start) * t;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Render the 4 sticky Apple-style scroll stages into #scroll-stages-root.
 */
export function renderScrollStages(rootEl, state) {
  if (!rootEl) return;

  rootEl.innerHTML = SCROLL_STAGES.map((stage, idx) => {
    const item = MENU_ITEMS.find((m) => m.id === stage.dishId);
    if (!item) return '';
    const milkId = state.milkSelections[item.id] || item.defaultMilk;
    const resolved = resolveDish(item, milkId);
    const isManualExploded = state.manualExplodedStages.has(item.id);

    const milkPills = item.supportsMilk
      ? `
        <div class="stage-milk-bar" role="group" aria-label="Customize milk on ${item.name}">
          ${MILK_OPTIONS.map((milk) => {
            const active = milkId === milk.id;
            const shortName = milk.label.replace('Organic ', '').replace('Barista ', '').replace('Roasted ', '');
            return `<button type="button" class="stage-milk-pill ${
              active ? 'active' : ''
            }" data-stage-milk="${milk.id}" data-item-id="${item.id}">${shortName}</button>`;
          }).join('')}
        </div>
      `
      : '';

    return `
      <article
        class="scroll-stage-track accent-${stage.accent}"
        id="stage-${item.id}"
        data-stage-index="${idx}"
        data-dish-id="${item.id}"
      >
        <div class="scroll-stage-sticky">
          <div class="stage-grid">
            <!-- Left Editorial Spec Panel -->
            <div class="stage-info">
              <div class="stage-kicker">${stage.kicker}</div>
              <h2 class="stage-title">${item.name}</h2>
              <p class="stage-headline">${stage.headline}</p>
              <p class="stage-desc">${item.description}</p>

              <div class="stage-kpi-row">
                <div class="stage-kpi">
                  <span class="kpi-label">VERIFIED ENERGY</span>
                  <span class="kpi-value" data-stage-kcal>${resolved.totalKcal} <small>kcal</small></span>
                </div>
                <div class="stage-kpi">
                  <span class="kpi-label">CAFÉ PRICE</span>
                  <span class="kpi-value" data-stage-price>${formatMoney(resolved.price)}</span>
                </div>
                <div class="stage-kpi">
                  <span class="kpi-label">INGREDIENTS</span>
                  <span class="kpi-value">${resolved.ingredients.length} <small>items</small></span>
                </div>
              </div>

              ${milkPills}

              <div class="stage-ingredients-chips">
                ${resolved.ingredients
                  .map(
                    (ing) =>
                      `<span class="stage-ing-chip">${ing.name} · <strong>${ing.amount}</strong> (${ing.kcal} kcal)</span>`
                  )
                  .join('')}
              </div>

              <div class="stage-actions">
                <button
                  type="button"
                  class="stage-add-btn"
                  data-action="add-to-check"
                  data-item-id="${item.id}"
                >
                  + Add to Guest Check · ${formatMoney(resolved.price)}
                </button>
                <button
                  type="button"
                  class="stage-explode-btn"
                  data-stage-toggle="${item.id}"
                  aria-pressed="${isManualExploded}"
                >
                  ${isManualExploded ? 'Stack Layers' : 'Explode Layers'}
                </button>
              </div>

              <div class="stage-progress-track" aria-hidden="true">
                <div class="stage-progress-bar" data-stage-bar></div>
              </div>
            </div>

            <!-- Right 3D Exploding Layers Viewport -->
            <div class="stage-canvas" aria-label="Animated ingredient layers for ${item.name}">
              <div class="stage-halo" aria-hidden="true"></div>
              <div class="layers-stack" data-layers-stack>
                ${stage.layers
                  .map((layer, layerIdx) => {
                    let displayKcal = layer.kcal;
                    let displayLabel = layer.label;
                    if (item.supportsMilk && resolved.milkOption) {
                      const foamPart = Math.round(resolved.milkOption.kcal * 0.22);
                      const milkBasePart = resolved.milkOption.kcal - foamPart;
                      if (layer.kcalSource === 'foam') {
                        displayKcal = foamPart;
                        displayLabel = `${resolved.milkOption.label.replace('Organic ', '')} Foam`;
                      } else if (layer.kcalSource === 'milkAndSyrup') {
                        displayKcal = milkBasePart + 48;
                        displayLabel = `${resolved.milkOption.label.replace('Organic ', '')} + Vanilla`;
                      }
                    }

                    return `
                      <div
                        class="food-layer side-${layer.side}"
                        data-layer-index="${layerIdx}"
                        data-stacked-y="${layer.stackedY}"
                        data-exploded-y="${layer.explodedY}"
                        style="z-index: ${layer.zIndex}"
                      >
                        <img src="${layer.src}" alt="${layer.alt}" class="layer-artwork" />
                        <div class="layer-callout">
                          <span class="callout-stem" aria-hidden="true"></span>
                          <div class="callout-card">
                            <div class="callout-title">${displayLabel}</div>
                            <div class="callout-meta">${layer.detail} · <strong>${displayKcal} kcal</strong></div>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

/**
 * Compute scroll progress and update CSS transforms for every exploded stage.
 */
export function initScrollChoreography(state) {
  let ticking = false;

  function updateStages() {
    ticking = false;
    const vh = window.innerHeight || 900;
    const tracks = document.querySelectorAll('.scroll-stage-track');

    tracks.forEach((track) => {
      const dishId = track.dataset.dishId;
      const rect = track.getBoundingClientRect();
      const scrollableDistance = Math.max(1, rect.height - vh);
      const rawProgress = clamp(-rect.top / scrollableDistance, 0, 1);

      // Map scroll progress so layers stay stacked briefly, explode smoothly mid-scroll, and hold cleanly
      const explodeProgress = state.manualExplodedStages.has(dishId)
        ? 1
        : easeOutCubic(clamp((rawProgress - 0.12) / 0.56, 0, 1));

      const bar = track.querySelector('[data-stage-bar]');
      if (bar) {
        bar.style.width = `${Math.round((state.manualExplodedStages.has(dishId) ? 1 : rawProgress) * 100)}%`;
      }

      const stack = track.querySelector('[data-layers-stack]');
      if (stack) {
        const tilt = lerp(4, 14, explodeProgress);
        const scale = lerp(1.04, 0.96, explodeProgress);
        stack.style.transform = `perspective(1200px) rotateX(${tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }

      const layers = track.querySelectorAll('.food-layer');
      layers.forEach((layerEl) => {
        const stackedY = parseFloat(layerEl.dataset.stackedY || '0');
        const explodedY = parseFloat(layerEl.dataset.explodedY || '0');
        const currentY = lerp(stackedY, explodedY, explodeProgress);
        layerEl.style.transform = `translate3d(0, ${currentY.toFixed(1)}px, 0)`;

        const callout = layerEl.querySelector('.layer-callout');
        if (callout) {
          const calloutOpacity = clamp((explodeProgress - 0.25) / 0.5, 0, 1);
          const slideOffset = lerp(16, 0, calloutOpacity);
          const dir = layerEl.classList.contains('side-left') ? 1 : -1;
          callout.style.opacity = calloutOpacity.toFixed(2);
          callout.style.transform = `translateX(${(slideOffset * dir).toFixed(1)}px)`;
        }
      });
    });
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateStages);
    }
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });
  updateStages();

  return { updateStages };
}

/**
 * Subtle Apple-like 3D mouse parallax for the Hero floating dish layers.
 */
export function initHeroParallax() {
  const stage = document.getElementById('hero-parallax-stage');
  if (!stage) return;

  const layers = stage.querySelectorAll('.hero-float');

  window.addEventListener(
    'mousemove',
    (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      layers.forEach((el) => {
        const depth = parseFloat(el.dataset.depth || '20');
        const tx = (-nx * depth).toFixed(1);
        const ty = (-ny * depth * 0.75).toFixed(1);
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      });
    },
    { passive: true }
  );
}

/**
 * Reveal cards and sections smoothly as they enter the viewport.
 */
export function observeRevealElements() {
  const targets = document.querySelectorAll('.reveal-on-scroll, .dish-card');
  if (!('IntersectionObserver' in window)) {
    targets.forEach((t) => t.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
}
