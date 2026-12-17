/* =====================================================================
   SÉRUM — Minimalist Dark Luxury Controller (redesign/editorial-luxury)
   ===================================================================== */

import { createSerum3DEngine } from './three-scenes.js';

const CATALOG = {
  'serum-01': {
    id: 'serum-01',
    num: '01',
    name: 'Сыворотка № 01',
    titleFull: 'Сыворотка № 01 — Эссенция',
    price: 14500,
    size: '30 мл',
    ph: '5.4',
    glass: '2.4 мм',
    img: 'assets/hero.jpg',
  },
  'essence-02': {
    id: 'essence-02',
    num: '02',
    name: 'Эссенция № 02',
    titleFull: 'Эссенция № 02 — Прикосновение',
    price: 12900,
    size: '50 мл',
    ph: '5.2',
    glass: '2.2 мм',
    img: 'assets/essence-02.jpg',
  },
  'cream-03': {
    id: 'cream-03',
    num: '03',
    name: 'Крем № 03',
    titleFull: 'Крем № 03 — Внешний барьер',
    price: 16200,
    size: '50 мл',
    ph: '5.5',
    glass: '3.2 мм',
    img: 'assets/cream-03.jpg',
  },
};

const PRODUCT_IDS = ['serum-01', 'essence-02', 'cream-03'];
const formatKZT = (n) => `${n.toLocaleString('ru-RU')} ₸`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const labelState = { recipient: 'Айгерим', date: '15.12 · Алматы' };
const bakedDarkThumbs = {};
let bakeTimer = null;

function rebakeDarkThumbs() {
  if (!engine.available || (typeof engine.isReady === 'function' && !engine.isReady())) return;
  let updated = false;
  for (const id of PRODUCT_IDS) {
    const url = engine.bakeProductDataURL?.(id, 420, 520);
    if (url) {
      bakedDarkThumbs[id] = url;
      updated = true;
    }
  }
  if (updated) renderCart();
}

function scheduleRebake() {
  clearTimeout(bakeTimer);
  bakeTimer = setTimeout(rebakeDarkThumbs, 180);
}

const engine = createSerum3DEngine({
  onReady: () => {
    engine.setCustomLabel?.({ ...labelState });
    engine.setLightPreset?.('noon');
    engine.setLightAngle?.(28);
    rebakeDarkThumbs();
  },
  onError: () => {
    document.documentElement.classList.add('no-webgl');
  },
});

if (engine.available && engine.readyPromise) {
  engine.readyPromise
    .then(() => {
      engine.setCustomLabel?.({ ...labelState });
      rebakeDarkThumbs();
    })
    .catch(() => document.documentElement.classList.add('no-webgl'));
} else if (!engine.available) {
  document.documentElement.classList.add('no-webgl');
}

const topbar = document.getElementById('topbar');
const studyCanvas = document.getElementById('studyCanvas');
const calloutOverlay = document.getElementById('calloutOverlay');
const atelierEl = document.getElementById('atelier');

let vw = window.innerWidth;
let vh = window.innerHeight;
window.addEventListener('resize', () => {
  vw = window.innerWidth;
  vh = window.innerHeight;
}, { passive: true });

let studyVisible = false;
if (atelierEl) {
  const visObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target.id === 'atelier') studyVisible = e.isIntersecting;
      }
    },
    { rootMargin: '220px 0px' }
  );
  visObserver.observe(atelierEl);
}

let tabHidden = document.hidden;
document.addEventListener('visibilitychange', () => { tabHidden = document.hidden; });

let ptrX = 0.5;
let ptrY = 0.5;
let smoothPtrX = 0.5;
let smoothPtrY = 0.5;
if (window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('pointermove', (e) => {
    ptrX = e.clientX / Math.max(1, vw);
    ptrY = e.clientY / Math.max(1, vh);
  }, { passive: true });
}

let lastScrolled = null;
window.addEventListener('scroll', () => {
  const scrolled = window.scrollY > 36;
  if (scrolled !== lastScrolled) {
    lastScrolled = scrolled;
    topbar?.classList.toggle('is-scrolled', scrolled);
  }
}, { passive: true });

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// 360° Drag Physics
const dragState = { rotY: 0, rotX: 0, targetY: 0, targetX: 0 };
let studyDragDistance = 0;

if (studyCanvas) {
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  studyCanvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    studyDragDistance = 0;
    studyCanvas.classList.add('is-dragging');
    try { studyCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  studyCanvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    studyDragDistance += Math.abs(dx) + Math.abs(dy);
    dragState.targetY += dx * 0.011;
    dragState.targetX = clamp(dragState.targetX + dy * 0.006, -0.38, 0.38);
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    studyCanvas.classList.remove('is-dragging');
    try { studyCanvas.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  studyCanvas.addEventListener('pointerup', endDrag);
  studyCanvas.addEventListener('pointercancel', endDrag);
}

// SVG Callouts (shown cleanly only when user explodes model > 8%)
const SVG_NS = 'http://www.w3.org/2000/svg';
const CALLOUT_W = 600;
const CALLOUT_H = 690;
const MAX_CALLOUTS = 6;
const calloutPool = [];

if (calloutOverlay) {
  for (let i = 0; i < MAX_CALLOUTS; i++) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.style.display = 'none';
    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('class', 'callout-line');
    const dotEl = document.createElementNS(SVG_NS, 'circle');
    dotEl.setAttribute('class', 'callout-dot');
    dotEl.setAttribute('r', '3.5');
    const box = document.createElementNS(SVG_NS, 'rect');
    box.setAttribute('class', 'callout-box');
    box.setAttribute('rx', '4');
    box.setAttribute('height', '34');
    const title = document.createElementNS(SVG_NS, 'text');
    title.setAttribute('class', 'callout-title');
    const spec = document.createElementNS(SVG_NS, 'text');
    spec.setAttribute('class', 'callout-spec');
    g.append(line, dotEl, box, title, spec);
    calloutOverlay.appendChild(g);
    calloutPool.push({ g, line, dotEl, box, title, spec });
  }
}

function distributeSideY(items, minY, maxY, minGap) {
  if (!items.length) return;
  items.sort((a, b) => a.labelY - b.labelY);
  for (let i = 0; i < items.length; i++) {
    items[i].labelY = clamp(items[i].labelY, minY, maxY);
    if (i > 0 && items[i].labelY - items[i - 1].labelY < minGap) {
      items[i].labelY = items[i - 1].labelY + minGap;
    }
  }
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].labelY > maxY) items[i].labelY = maxY;
    if (i < items.length - 1 && items[i + 1].labelY - items[i].labelY < minGap) {
      items[i].labelY = items[i + 1].labelY - minGap;
    }
    items[i].labelY = clamp(items[i].labelY, minY, maxY);
  }
}

let activeAtelierTab = 'explode';
let activeStudyProduct = 'serum-01';
let explodeAmount = 0;
let xrayEnabled = false;

function updateCalloutSVG(anchors) {
  if (!calloutOverlay) return;
  if (!anchors || !anchors.length || activeAtelierTab !== 'explode' || explodeAmount <= 0.08) {
    for (const node of calloutPool) node.g.style.display = 'none';
    return;
  }

  const leftItems = [];
  const rightItems = [];
  const list = anchors.slice(0, MAX_CALLOUTS);

  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    const ax = clamp(a.x, 0.08, 0.92) * CALLOUT_W;
    const ay = clamp(a.y, 0.12, 0.88) * CALLOUT_H;
    const isRight = ax >= CALLOUT_W * 0.5 || (Math.abs(ax - CALLOUT_W * 0.5) < 18 && i % 2 === 1);
    const entry = { ax, ay, labelY: ay, isRight, label: a.label || a.id, spec: a.spec || '' };
    if (isRight) rightItems.push(entry);
    else leftItems.push(entry);
  }

  distributeSideY(leftItems, 56, CALLOUT_H - 64, 44);
  distributeSideY(rightItems, 56, CALLOUT_H - 64, 44);

  const ordered = [...leftItems, ...rightItems];
  for (let i = 0; i < MAX_CALLOUTS; i++) {
    const node = calloutPool[i];
    if (i >= ordered.length) {
      node.g.style.display = 'none';
      continue;
    }
    const item = ordered[i];
    node.g.style.display = 'block';
    const estWidth = clamp(Math.max(item.label.length * 6.8, item.spec.length * 6.2) + 22, 132, 188);
    const boxX = item.isRight ? CALLOUT_W - estWidth - 14 : 14;
    const boxY = item.labelY - 17;
    const elbowX = item.isRight ? boxX - 16 : boxX + estWidth + 16;
    const edgeX = item.isRight ? boxX : boxX + estWidth;

    node.dotEl.setAttribute('cx', item.ax.toFixed(1));
    node.dotEl.setAttribute('cy', item.ay.toFixed(1));
    node.line.setAttribute(
      'points',
      `${item.ax.toFixed(1)},${item.ay.toFixed(1)} ${elbowX.toFixed(1)},${item.labelY.toFixed(1)} ${edgeX.toFixed(1)},${item.labelY.toFixed(1)}`
    );
    node.box.setAttribute('x', boxX.toFixed(1));
    node.box.setAttribute('y', boxY.toFixed(1));
    node.box.setAttribute('width', estWidth.toFixed(1));

    const textX = (boxX + 10).toFixed(1);
    node.title.setAttribute('x', textX);
    node.title.setAttribute('y', (boxY + 14).toFixed(1));
    node.title.textContent = item.label;
    node.spec.setAttribute('x', textX);
    node.spec.setAttribute('y', (boxY + 27).toFixed(1));
    node.spec.textContent = item.spec;
  }
}

function tick(t) {
  if (!tabHidden && studyVisible && engine.available && studyCanvas) {
    smoothPtrX = lerp(smoothPtrX, ptrX, 0.08);
    smoothPtrY = lerp(smoothPtrY, ptrY, 0.08);
    dragState.rotY = lerp(dragState.rotY, dragState.targetY, 0.14);
    dragState.rotX = lerp(dragState.rotX, dragState.targetX, 0.14);

    engine.renderStudy?.(
      activeAtelierTab,
      activeStudyProduct,
      studyCanvas,
      t,
      dragState.rotY,
      dragState.rotX,
      smoothPtrX,
      smoothPtrY
    );
    if (activeAtelierTab === 'explode' && explodeAmount > 0.08) {
      updateCalloutSVG(engine.getCalloutAnchors?.('study', studyCanvas));
    } else {
      updateCalloutSVG(null);
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// Atelier Controls
const consoleTabs = Array.from(document.querySelectorAll('[data-tab]'));
const consolePanels = Array.from(document.querySelectorAll('[data-panel-tab]'));
const studyProductBtns = Array.from(document.querySelectorAll('[data-study-product]'));

const explodeSlider = document.getElementById('explodeSlider');
const explodeValue = document.getElementById('explodeValue');
const xrayToggle = document.getElementById('xrayToggle');
const xrayStateText = document.getElementById('xrayStateText');

const dossierPh = document.getElementById('dossierPh');
const dossierVol = document.getElementById('dossierVol');
const dossierGlass = document.getElementById('dossierGlass');
const buyProductTitle = document.getElementById('buyProductTitle');
const buyProductPrice = document.getElementById('buyProductPrice');
const atelierAddCartBtn = document.getElementById('atelierAddCartBtn');

function selectStudyProduct(id) {
  if (!CATALOG[id]) return;
  activeStudyProduct = id;
  const prod = CATALOG[id];

  studyProductBtns.forEach((b) => {
    const active = b.dataset.studyProduct === id;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });

  if (dossierPh) dossierPh.textContent = prod.ph;
  if (dossierVol) dossierVol.textContent = prod.size;
  if (dossierGlass) dossierGlass.textContent = prod.glass;
  if (buyProductTitle) buyProductTitle.textContent = prod.titleFull;
  if (buyProductPrice) buyProductPrice.textContent = formatKZT(prod.price);
  if (atelierAddCartBtn) atelierAddCartBtn.dataset.id = prod.id;

  engine.setExplode?.('study', explodeAmount);
  engine.setXRay?.('study', xrayEnabled);
}

studyProductBtns.forEach((btn) => btn.addEventListener('click', () => selectStudyProduct(btn.dataset.studyProduct)));

document.querySelectorAll('.inspect-3d-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectStudyProduct(btn.dataset.inspectId);
    setAtelierTab('explode');
    atelierEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

function setAtelierTab(tab) {
  activeAtelierTab = tab;
  consoleTabs.forEach((btn) => {
    const isMatch = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });
  consolePanels.forEach((panel) => {
    panel.classList.toggle('is-active', panel.dataset.panelTab === tab);
  });

  if (tab === 'label') {
    dragState.targetY = 0;
    dragState.targetX = 0;
  }
  if (tab !== 'explode') updateCalloutSVG(null);
}

consoleTabs.forEach((btn) => btn.addEventListener('click', () => setAtelierTab(btn.dataset.tab)));

explodeSlider?.addEventListener('input', () => {
  const pct = Number(explodeSlider.value);
  explodeAmount = pct / 100;
  if (explodeValue) explodeValue.textContent = `${pct}%`;
  engine.setExplode?.('study', explodeAmount);
});

xrayToggle?.addEventListener('click', () => {
  xrayEnabled = !xrayEnabled;
  xrayToggle.setAttribute('aria-pressed', String(xrayEnabled));
  if (xrayStateText) xrayStateText.textContent = xrayEnabled ? 'Вкл' : 'Выкл';
  engine.setXRay?.('study', xrayEnabled);
});

// Le Labo Label Customizer
const labelRecipientInput = document.getElementById('labelRecipient');
const labelDateInput = document.getElementById('labelDate');
const cartLabelPreview = document.getElementById('cartLabelPreview');

function applyCustomLabel() {
  labelState.recipient = (labelRecipientInput?.value || '').slice(0, 22);
  labelState.date = (labelDateInput?.value || '').slice(0, 24);
  if (cartLabelPreview) {
    cartLabelPreview.textContent = `${labelState.recipient || 'Стандарт'} · ${labelState.date || '15.12 · Алматы'}`;
  }
  engine.setCustomLabel?.({ recipient: labelState.recipient, date: labelState.date });
  scheduleRebake();
  renderCart();
}

labelRecipientInput?.addEventListener('input', applyCustomLabel);
labelDateInput?.addEventListener('input', applyCustomLabel);

// Studio Light + Droplet & Barrier Simulator
const lightPresetBtns = Array.from(document.querySelectorAll('[data-light-preset]'));
lightPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.lightPreset;
    lightPresetBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lightPreset === preset));
    engine.setLightPreset?.(preset);
  });
});

const labDepthInput = document.getElementById('labDepth');
const labDepthVal = document.getElementById('labDepthVal');
const metricBarrier = document.getElementById('metricBarrier');
const metricHydration = document.getElementById('metricHydration');

function updateLabDepth() {
  const depth = Number(labDepthInput?.value ?? 1.4);
  if (labDepthVal) labDepthVal.textContent = `${depth.toFixed(1)} мм`;

  const depthScore = 1 - Math.abs(depth - 1.8) / 2.8;
  const barrierIdx = Math.round(clamp(74 + depthScore * 20, 62, 96));
  const hydrationHrs = clamp(9.4 + depth * 1.1, 8.0, 13.0);

  if (metricBarrier) metricBarrier.textContent = `${barrierIdx}%`;
  if (metricHydration) metricHydration.textContent = `${hydrationHrs.toFixed(1)} ч`;

  engine.setLabParams?.({ depth, niacinamide: 5, squalane: 64, ceramides: 72 });
}

labDepthInput?.addEventListener('input', updateLabDepth);
document.getElementById('triggerDropBtn')?.addEventListener('click', () => {
  if (activeAtelierTab !== 'lab') setAtelierTab('lab');
  engine.triggerDrop?.();
});
studyCanvas?.addEventListener('click', () => {
  if (activeAtelierTab === 'lab' && studyDragDistance < 6) engine.triggerDrop?.();
});

selectStudyProduct('serum-01');
updateLabDepth();
setAtelierTab('explode');

// Warm Beige Routine Builder
const routineState = { skin: 'Сухая', goal: 'Увлажнение', time: 'Полный день' };
const kitSummary = document.getElementById('kitSummary');
const kitDesc = document.getElementById('kitDesc');
const kitVisuals = document.getElementById('kitVisuals');
const kitOldPrice = document.getElementById('kitOldPrice');
const kitNewPrice = document.getElementById('kitNewPrice');

function getMatchedKitIds() {
  if (routineState.time === 'Полный день') return ['serum-01', 'essence-02', 'cream-03'];
  if (routineState.goal === 'Барьер' || routineState.skin === 'Сухая') return ['serum-01', 'cream-03'];
  return ['serum-01', 'essence-02'];
}

function updateKit() {
  if (!kitSummary) return;
  const ids = getMatchedKitIds();
  const items = ids.map((id) => CATALOG[id]);
  const oldP = items.reduce((s, it) => s + it.price, 0);
  const newP = Math.round(oldP * 0.9);

  kitSummary.textContent = `${routineState.skin} кожа · ${routineState.goal} · ${routineState.time}`;
  kitDesc.textContent = items.map((it) => it.name).join(' + ');
  kitOldPrice.textContent = formatKZT(oldP);
  kitNewPrice.textContent = formatKZT(newP);

  if (kitVisuals) {
    kitVisuals.innerHTML = items
      .map(
        (it) => `
          <div class="kit-thumb">
            <div class="kit-thumb__media">
              <img src="${it.img}" alt="${it.name}" loading="lazy" />
            </div>
            <div class="kit-thumb__name">${it.name}</div>
            <div class="kit-thumb__size">${it.size}</div>
          </div>
        `
      )
      .join('');
  }
}

document.querySelectorAll('.routine-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    routineState[btn.dataset.key] = btn.dataset.val;
    btn
      .closest('.chip-row')
      ?.querySelectorAll('.routine-chip')
      .forEach((c) => c.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    updateKit();
  });
});
updateKit();

// Cart Drawer & WhatsApp Checkout
const cart = new Map();
const cartDrawer = document.getElementById('cartDrawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const cartCount = document.getElementById('cartCount');
const cartItemsEl = document.getElementById('cartItems');
const cartTotalEl = document.getElementById('cartTotal');
const cartWhatsappBtn = document.getElementById('cartWhatsappBtn');
const footerWaBtn = document.getElementById('whatsappBtn');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2400);
}

function openCart() {
  cartDrawer?.classList.add('is-open');
  drawerBackdrop?.classList.add('is-open');
  cartDrawer?.setAttribute('aria-hidden', 'false');
}

function closeCart() {
  cartDrawer?.classList.remove('is-open');
  drawerBackdrop?.classList.remove('is-open');
  cartDrawer?.setAttribute('aria-hidden', 'true');
}

document.getElementById('openCartBtn')?.addEventListener('click', openCart);
document.getElementById('openCartBtn2')?.addEventListener('click', openCart);
document.getElementById('closeCartBtn')?.addEventListener('click', closeCart);
drawerBackdrop?.addEventListener('click', closeCart);

function renderCart() {
  let count = 0;
  let total = 0;
  const lines = [];

  cart.forEach((qty, id) => {
    const item = CATALOG[id];
    if (!item) return;
    count += qty;
    total += item.price * qty;
    lines.push(`${item.name} × ${qty}`);
  });

  if (cartCount) cartCount.textContent = String(count).padStart(2, '0');
  if (cartTotalEl) cartTotalEl.textContent = formatKZT(total);

  const labelStamp = `${labelState.recipient || 'Стандарт'} · ${labelState.date || '15.12 · Алматы'}`;

  if (cartItemsEl) {
    if (count === 0) {
      cartItemsEl.innerHTML = '<p class="cart-empty">Пока пусто. Выберите формулу в коллекции или набор.</p>';
    } else {
      cartItemsEl.innerHTML = Array.from(cart.entries())
        .map(([id, qty]) => {
          const item = CATALOG[id];
          const src = bakedDarkThumbs[id] || item.img;
          return `
            <div class="cart-item">
              <img src="${src}" alt="${item.name}" class="cart-item__thumb" />
              <div>
                <div class="cart-item__title">${item.name}</div>
                <div class="cart-item__meta">${item.size} · ${formatKZT(item.price)}</div>
                <div class="cart-item__stamp">Этикетка: ${labelStamp}</div>
              </div>
              <div class="cart-item__qty">
                <button type="button" data-dec="${id}" aria-label="Уменьшить">−</button>
                <span>${qty}</span>
                <button type="button" data-inc="${id}" aria-label="Увеличить">+</button>
              </div>
            </div>
          `;
        })
        .join('');

      cartItemsEl.querySelectorAll('[data-dec]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = b.dataset.dec;
          const next = (cart.get(id) || 0) - 1;
          if (next <= 0) cart.delete(id);
          else cart.set(id, next);
          renderCart();
        })
      );
      cartItemsEl.querySelectorAll('[data-inc]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = b.dataset.inc;
          cart.set(id, (cart.get(id) || 0) + 1);
          renderCart();
        })
      );
    }
  }

  const labelMsg = labelState.recipient
    ? ` Персональная этикетка: «${labelState.recipient}» (${labelState.date}).`
    : ` Дата/город: ${labelState.date}.`;

  const msg =
    count > 0
      ? `Здравствуйте. Хочу заказать в SÉRUM: ${lines.join(', ')}.${labelMsg} Итого: ${formatKZT(total)}`
      : `Здравствуйте. Хочу заказать набор SÉRUM.${labelMsg}`;

  const waHref = `https://wa.me/77000000000?text=${encodeURIComponent(msg)}`;
  if (cartWhatsappBtn) cartWhatsappBtn.href = waHref;
  if (footerWaBtn) footerWaBtn.href = waHref;
}

document.querySelectorAll('.add-to-cart').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    if (!CATALOG[id]) return;
    cart.set(id, (cart.get(id) || 0) + 1);
    renderCart();
    showToast(`${CATALOG[id].name} — в корзине`);
  });
});

atelierAddCartBtn?.addEventListener('click', () => {
  const id = atelierAddCartBtn.dataset.id || activeStudyProduct;
  if (!CATALOG[id]) return;
  cart.set(id, (cart.get(id) || 0) + 1);
  renderCart();
  showToast(`${CATALOG[id].name} — в корзине`);
});

document.getElementById('addKitBtn')?.addEventListener('click', () => {
  getMatchedKitIds().forEach((id) => cart.set(id, (cart.get(id) || 0) + 1));
  renderCart();
  openCart();
  showToast('Набор добавлен в корзину');
});

document.getElementById('newsletterForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('newsletterEmail');
  if (input && input.value.trim()) {
    input.value = '';
    showToast('Приглашение на следующую партию оформлено');
  }
});

renderCart();
