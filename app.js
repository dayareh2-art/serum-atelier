/* =====================================================================
   SÉRUM ATELIER — Unified Three.js 3D App Controller
   - Shared WebGL renderer across Journey + 360° Accordion + Atelier Study
   - Smooth 360° pointer/touch drag rotation with inertial damping
   - Dynamic visual product kit cards + cart thumbnails
   - Cross-browser optimizations (Chrome, Firefox, Safari, Edge)
   ===================================================================== */

import { createSerum3DEngine } from './three-scenes.js';

const CATALOG = {
  'serum-01': {
    id: 'serum-01',
    num: '01',
    name: 'Сыворотка №01',
    price: 14500,
    size: '30 мл · Охра',
    img: 'assets/hero.jpg',
  },
  'essence-02': {
    id: 'essence-02',
    num: '02',
    name: 'Эссенция №02',
    price: 12900,
    size: '50 мл · Шалфей',
    img: 'assets/essence-02.jpg',
  },
  'cream-03': {
    id: 'cream-03',
    num: '03',
    name: 'Крем №03',
    price: 16200,
    size: '50 мл · Барьер',
    img: 'assets/cream-03.jpg',
  },
};

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const formatKZT = (n) => `${n.toLocaleString('ru-RU')} ₸`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const u = clamp((x - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

/* =====================================================================
   1. INITIALIZE SHARED THREE.JS 3D ENGINE + PRODUCT SNAPSHOT FALLBACK
   ===================================================================== */
const engine = createSerum3DEngine();
const bakedFallbacks = {};

// If cream-03.jpg or essence-02.jpg isn't present on disk, bake a crisp 3D PNG automatically
function resolveProductImage(id) {
  return bakedFallbacks[id] || CATALOG[id].img;
}

if (engine.available) {
  ['serum-01', 'essence-02', 'cream-03'].forEach((id) => {
    const probe = new Image();
    probe.onerror = () => {
      const url = engine.bakeProductDataURL(id, 520, 650);
      if (url) {
        bakedFallbacks[id] = url;
        updateKit();
        renderCart();
      }
    };
    probe.src = CATALOG[id].img;
  });
}

/* =====================================================================
   2. CACHED GEOMETRY & VIEWPORT VISIBILITY (ZERO rAF REFLOW)
   ===================================================================== */
const journeyEl = document.getElementById('journey');
const stickyEl = journeyEl?.querySelector('.journey__sticky');
const darkVeil = document.getElementById('darkVeil');
const heroGlow = document.getElementById('heroGlow');
const journeyCanvas = document.getElementById('journeyCanvas');
const chapters = Array.from(document.querySelectorAll('.chapter'));
const segItems = Array.from(document.querySelectorAll('.seg-bar__item'));
const journeyCode = document.getElementById('journeyCode');
const depthReadout = document.getElementById('depthReadout');
const centerWhisper = document.getElementById('centerWhisper');
const topbar = document.getElementById('topbar');
const scrollBar = document.getElementById('scrollBar');
const closingEl = document.getElementById('closing');
const ring = document.getElementById('cursorRing');
const dot = document.getElementById('cursorDot');

const accCanvases = [
  document.getElementById('accCanvas0'),
  document.getElementById('accCanvas1'),
  document.getElementById('accCanvas2'),
];
const studyCanvas = document.getElementById('studyCanvas');

const DEPTH_LABELS = [
  '01 / ЭССЕНЦИЯ · 3D · 0.0 MM',
  '02 / ПРИКОСНОВЕНИЕ · 3D · 0.2 MM',
  '03 / РОГОВОЙ СЛОЙ · 3D · 1.4 MM',
  '04 / ЛИПИДНЫЙ БАРЬЕР · 3D · 2.8 MM',
];

const metrics = {
  vh: window.innerHeight,
  vw: window.innerWidth,
  docMax: 1,
  journeyTop: 0,
  journeyBottom: 1,
  journeyTravel: 1,
  closingTop: 99999,
};

function measureLayout() {
  metrics.vh = window.innerHeight;
  metrics.vw = window.innerWidth;
  metrics.docMax = Math.max(1, document.documentElement.scrollHeight - metrics.vh);
  if (journeyEl) {
    metrics.journeyTop = journeyEl.offsetTop;
    metrics.journeyTravel = Math.max(1, journeyEl.offsetHeight - metrics.vh);
    metrics.journeyBottom = metrics.journeyTop + journeyEl.offsetHeight;
  }
  if (closingEl) metrics.closingTop = closingEl.offsetTop;
}

window.addEventListener('resize', measureLayout, { passive: true });
measureLayout();

const visible = { journey: true, acc: false, study: false };
const visObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.target.id === 'journey') visible.journey = e.isIntersecting;
      if (e.target.id === 'perspectives') visible.acc = e.isIntersecting;
      if (e.target.id === 'atelier') visible.study = e.isIntersecting;
    }
  },
  { rootMargin: '140px 0px' }
);
['journey', 'perspectives', 'atelier'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) visObserver.observe(el);
});

let tabHidden = document.hidden;
document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
});

/* =====================================================================
   3. POINTER PARALLAX, MAGNETIC CURSOR & 360° DRAG-TO-ROTATE PHYSICS
   ===================================================================== */
let ptrX = 0.5;
let ptrY = 0.5;
let smoothPtrX = 0.5;
let smoothPtrY = 0.5;
let cx = metrics.vw * 0.5;
let cy = metrics.vh * 0.5;
let rx = cx;
let ry = cy;
const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

if (hasFinePointer) {
  window.addEventListener('pointermove', (e) => {
    if (!document.body.classList.contains('has-pointer')) {
      document.body.classList.add('has-pointer');
    }
    cx = e.clientX;
    cy = e.clientY;
    ptrX = cx / Math.max(1, metrics.vw);
    ptrY = cy / Math.max(1, metrics.vh);
    if (dot) dot.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  }, { passive: true });

  document.querySelectorAll('[data-magnetic], a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => ring?.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => ring?.classList.remove('is-hover'));
  });
}

// Per-model 360° drag rotation state (inertial lerp)
const dragState = {
  'serum-01': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  'essence-02': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  'cream-03': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  study: { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
};

document.querySelectorAll('[data-drag-key]').forEach((el) => {
  const key = el.dataset.dragKey;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    el.classList.add('is-dragging');
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  });

  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragState[key].targetY += dx * 0.011;
    dragState[key].targetX = clamp(dragState[key].targetX + dy * 0.006, -0.35, 0.35);
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove('is-dragging');
    try { el.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
});

/* =====================================================================
   4. NATIVE SCROLL STATE & UNIFIED 60FPS ANIMATION LOOP
   ===================================================================== */
let currentScrollY = window.scrollY;
let targetJourneyProgress = 0;
let displayJourneyProgress = 0;
let lastActiveChapter = -1;
let lastJourneyDark = null;
let lastClosingDark = null;
let lastScrolled = null;
let currentSlide = 0;
let activeStudy = 0;

function onScroll() {
  currentScrollY = window.scrollY;
  const ratio = clamp(currentScrollY / metrics.docMax, 0, 1);
  if (scrollBar) scrollBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  targetJourneyProgress = clamp((currentScrollY - metrics.journeyTop) / metrics.journeyTravel, 0, 1);
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
displayJourneyProgress = targetJourneyProgress;

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    stopCruise();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

segItems.forEach((btn) => {
  btn.addEventListener('click', () => {
    stopCruise();
    const idx = Number(btn.dataset.jump);
    const targets = [0.02, 0.34, 0.62, 0.88];
    window.scrollTo({ top: metrics.journeyTop + metrics.journeyTravel * targets[idx], behavior: 'smooth' });
  });
});

let cruising = false;
const cruiseToggle = document.getElementById('cruiseToggle');
const cruiseIcon = document.getElementById('cruiseIcon');

function stopCruise() {
  if (!cruising) return;
  cruising = false;
  if (cruiseIcon) cruiseIcon.textContent = '▶';
}

cruiseToggle?.addEventListener('click', () => {
  cruising = !cruising;
  if (cruiseIcon) cruiseIcon.textContent = cruising ? '||' : '▶';
  if (cruising && window.scrollY > metrics.journeyBottom - metrics.vh * 1.1) {
    window.scrollTo({ top: 0 });
  }
});
window.addEventListener('wheel', stopCruise, { passive: true });
window.addEventListener('touchstart', stopCruise, { passive: true });

function tick(t) {
  if (tabHidden) {
    requestAnimationFrame(tick);
    return;
  }

  if (cruising) {
    const endY = metrics.journeyTop + metrics.journeyTravel;
    if (currentScrollY < endY) window.scrollBy(0, 2.5);
    else stopCruise();
  }

  if (hasFinePointer && ring) {
    const dx = cx - rx;
    const dy = cy - ry;
    if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
      rx += dx * 0.38;
      ry += dy * 0.38;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    }
  }

  smoothPtrX = lerp(smoothPtrX, ptrX, 0.08);
  smoothPtrY = lerp(smoothPtrY, ptrY, 0.08);
  displayJourneyProgress = REDUCED_MOTION
    ? targetJourneyProgress
    : lerp(displayJourneyProgress, targetJourneyProgress, 0.14);

  // Smooth inertial 360° drag interpolation
  for (const key of Object.keys(dragState)) {
    const ds = dragState[key];
    ds.rotY = lerp(ds.rotY, ds.targetY, 0.14);
    ds.rotX = lerp(ds.rotX, ds.targetX, 0.14);
  }

  // Sync chrome theme purely from cached geometry
  const inJourneyView = currentScrollY < metrics.journeyBottom - metrics.vh * 0.35;
  const inJourneyDark = inJourneyView && displayJourneyProgress >= 0.44;
  const inClosing = currentScrollY + 90 >= metrics.closingTop;
  const scrolled = currentScrollY > 36;

  if (inJourneyDark !== lastJourneyDark) {
    lastJourneyDark = inJourneyDark;
    stickyEl?.classList.toggle('is-dark', inJourneyDark);
  }
  const darkNow = inJourneyDark || inClosing;
  if (darkNow !== lastClosingDark || scrolled !== lastScrolled) {
    lastClosingDark = darkNow;
    lastScrolled = scrolled;
    topbar?.classList.toggle('is-scrolled', scrolled && !darkNow);
    topbar?.classList.toggle('is-dark', darkNow);
    ring?.classList.toggle('is-light', darkNow);
  }

  let activeIdx = 0;
  if (displayJourneyProgress >= 0.75) activeIdx = 3;
  else if (displayJourneyProgress >= 0.49) activeIdx = 2;
  else if (displayJourneyProgress >= 0.23) activeIdx = 1;

  if (activeIdx !== lastActiveChapter) {
    lastActiveChapter = activeIdx;
    chapters.forEach((ch, idx) => ch.classList.toggle('is-active', idx === activeIdx));
    segItems.forEach((btn, idx) => btn.classList.toggle('is-active', idx === activeIdx));
    if (journeyCode) journeyCode.textContent = `S / 0${activeIdx + 1}`;
    if (depthReadout) depthReadout.textContent = DEPTH_LABELS[activeIdx];
  }

  if (centerWhisper) {
    centerWhisper.classList.toggle(
      'is-visible',
      displayJourneyProgress > 0.25 && displayJourneyProgress < 0.46
    );
  }

  // Render active 3D viewports via single shared WebGL engine
  if (engine.available) {
    if (visible.journey && journeyCanvas) {
      if (heroGlow) heroGlow.style.opacity = (1 - smoothstep(0.14, 0.32, displayJourneyProgress)).toFixed(3);
      if (darkVeil) darkVeil.style.opacity = smoothstep(0.40, 0.58, displayJourneyProgress).toFixed(3);
      engine.renderJourney(journeyCanvas, t, displayJourneyProgress, smoothPtrX, smoothPtrY);
    }

    if (visible.acc) {
      const id = ['serum-01', 'essence-02', 'cream-03'][currentSlide];
      const canvas = accCanvases[currentSlide];
      const ds = dragState[id];
      if (canvas) {
        engine.renderProduct(id, canvas, t, ds.rotY, ds.rotX, smoothPtrX, smoothPtrY);
      }
    }

    if (visible.study && studyCanvas) {
      const ds = dragState.study;
      engine.renderStudy(activeStudy, studyCanvas, t, ds.rotY, ds.rotX, smoothPtrX, smoothPtrY);
    }
  }

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* =====================================================================
   5. ACCORDION & SCRUBBER + ATELIER STUDY SWITCHER
   ===================================================================== */
const accCards = Array.from(document.querySelectorAll('.acc-card'));
const scrubberCount = document.getElementById('scrubberCount');
const scrubberFill = document.getElementById('scrubberFill');
const scrubberDot = document.getElementById('scrubberDot');
const scrubberTrack = document.getElementById('scrubberTrack');

function setSlide(idx) {
  currentSlide = ((idx % accCards.length) + accCards.length) % accCards.length;
  accCards.forEach((c, i) => c.classList.toggle('is-active', i === currentSlide));
  if (scrubberCount) scrubberCount.textContent = `0${currentSlide + 1} / 0${accCards.length}`;
  const pct = (currentSlide / (accCards.length - 1)) * 100;
  if (scrubberFill) scrubberFill.style.width = `${pct}%`;
  if (scrubberDot) scrubberDot.style.left = `${pct}%`;
  scrubberTrack?.setAttribute('aria-valuenow', String(currentSlide + 1));
}

accCards.forEach((card, i) => {
  card.addEventListener('click', (e) => {
    if (e.target.closest('button') || card.classList.contains('is-active')) return;
    setSlide(i);
  });
});

document.getElementById('prevSlide')?.addEventListener('click', () => setSlide(currentSlide - 1));
document.getElementById('nextSlide')?.addEventListener('click', () => setSlide(currentSlide + 1));
scrubberTrack?.addEventListener('click', (e) => {
  const r = scrubberTrack.getBoundingClientRect();
  const ratio = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
  setSlide(Math.round(ratio * (accCards.length - 1)));
});
setSlide(0);

const studyItems = Array.from(document.querySelectorAll('.chapter-list__item'));
const studyBadge = document.getElementById('studyBadge');
const studyMetric = document.getElementById('studyMetric');
const STUDY_META = [
  { badge: 'ГЛАВА 01 · 3D ЭССЕНЦИЯ', metric: 'pH 5.4 · Потяните 360°' },
  { badge: 'ГЛАВА 02 · 3D ПРИКОСНОВЕНИЕ', metric: 'Ниацинамид 5% · Сквалан' },
  { badge: 'ГЛАВА 03 · 3D БАРЬЕР', metric: 'Церамиды NP · Шалфей' },
];

function setStudy(idx) {
  activeStudy = idx;
  studyItems.forEach((li, i) => li.classList.toggle('is-active', i === idx));
  if (studyBadge) studyBadge.textContent = STUDY_META[idx].badge;
  if (studyMetric) studyMetric.textContent = STUDY_META[idx].metric;
}

studyItems.forEach((li, idx) => {
  li.addEventListener('click', () => setStudy(idx));
  li.addEventListener('pointerenter', () => setStudy(idx));
});

/* =====================================================================
   6. 3-STEP ROUTINE BUILDER WITH REAL PRODUCT KIT IMAGERY
   ===================================================================== */
const routineState = { skin: 'Сухая', goal: 'Увлажнение', time: 'Полный день' };
const rTabs = Array.from(document.querySelectorAll('.builder__tab'));
const rPanels = Array.from(document.querySelectorAll('.builder__panel'));
const kitSummary = document.getElementById('kitSummary');
const kitDesc = document.getElementById('kitDesc');
const kitVisuals = document.getElementById('kitVisuals');
const kitOldPrice = document.getElementById('kitOldPrice');
const kitNewPrice = document.getElementById('kitNewPrice');

function getMatchedKitIds() {
  if (routineState.time === 'Полный день') {
    return ['serum-01', 'essence-02', 'cream-03'];
  }
  if (routineState.goal === 'Барьер' || routineState.skin === 'Сухая') {
    return ['serum-01', 'cream-03'];
  }
  return ['serum-01', 'essence-02'];
}

function goStep(n) {
  rTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.step === String(n)));
  rPanels.forEach((p) => p.classList.toggle('is-active', p.dataset.panel === String(n)));
}

function updateKit() {
  if (!kitSummary) return;
  const ids = getMatchedKitIds();
  const items = ids.map((id) => CATALOG[id]);
  const oldP = items.reduce((s, it) => s + it.price, 0);
  const newP = Math.round(oldP * 0.9);

  kitSummary.textContent = `${routineState.skin} кожа · ${routineState.goal} · ${routineState.time}`;
  kitDesc.textContent = `${items.map((it) => it.name).join(' + ')} в тёплой бумажной коробке.`;
  kitOldPrice.textContent = formatKZT(oldP);
  kitNewPrice.textContent = formatKZT(newP);

  if (kitVisuals) {
    kitVisuals.innerHTML = items
      .map(
        (it) => `
          <div class="kit-thumb">
            <div class="kit-thumb__media">
              <img src="${resolveProductImage(it.id)}" alt="${it.name}" loading="lazy" />
              <span class="kit-thumb__badge">№ ${it.num}</span>
            </div>
            <div class="kit-thumb__meta">
              <strong>${it.name}</strong>
              <span>${it.size}</span>
            </div>
          </div>
        `
      )
      .join('');
  }
}

rTabs.forEach((t) => t.addEventListener('click', () => goStep(t.dataset.step)));
document.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', () => goStep(b.dataset.next)));
document.querySelectorAll('.choice').forEach((btn) => {
  btn.addEventListener('click', () => {
    routineState[btn.dataset.key] = btn.dataset.val;
    btn.closest('.choices').querySelectorAll('.choice').forEach((c) => c.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    updateKit();
  });
});
document.getElementById('focusKitBtn')?.addEventListener('click', () => {
  updateKit();
  document.getElementById('kitBar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
updateKit();

/* =====================================================================
   7. WEB AUDIO AMBIENT SOUND + CART DRAWER WITH THUMBNAILS
   ===================================================================== */
const audioToggle = document.getElementById('audioToggle');
let audioCtx = null;
let masterGain = null;
let audioPlaying = false;

audioToggle?.addEventListener('click', () => {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.0001;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    masterGain.connect(filter);
    filter.connect(audioCtx.destination);

    [130.81, 196.0, 246.94, 293.66].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      g.gain.value = 0.032 / (i + 1);
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
    });
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  audioPlaying = !audioPlaying;
  audioToggle.classList.toggle('is-playing', audioPlaying);
  const now = audioCtx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.linearRampToValueAtTime(audioPlaying ? 0.5 : 0.0001, now + 0.8);
});

const cart = new Map();
const cartDrawer = document.getElementById('cartDrawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const cartCount = document.getElementById('cartCount');
const cartItemsEl = document.getElementById('cartItems');
const cartTotalEl = document.getElementById('cartTotal');
const cartWhatsappBtn = document.getElementById('cartWhatsappBtn');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2200);
}

function openCart() {
  cartDrawer.classList.add('is-open');
  drawerBackdrop.classList.add('is-open');
  cartDrawer.setAttribute('aria-hidden', 'false');
}

function closeCart() {
  cartDrawer.classList.remove('is-open');
  drawerBackdrop.classList.remove('is-open');
  cartDrawer.setAttribute('aria-hidden', 'true');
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

  if (count === 0) {
    cartItemsEl.innerHTML = `<p class="cart-empty">Пока пусто. Выберите формулу из перспективы или готовый набор.</p>`;
  } else {
    cartItemsEl.innerHTML = Array.from(cart.entries())
      .map(([id, qty]) => {
        const item = CATALOG[id];
        return `
          <div class="cart-item">
            <img src="${resolveProductImage(id)}" alt="${item.name}" class="cart-item__thumb" />
            <div>
              <div class="cart-item__title">${item.name}</div>
              <div class="cart-item__meta">${item.size} · ${formatKZT(item.price)}</div>
            </div>
            <div class="cart-item__qty">
              <button type="button" data-dec="${id}">−</button>
              <span>${qty}</span>
              <button type="button" data-inc="${id}">+</button>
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

  const msg = count > 0
    ? `Здравствуйте! Хочу заказать в SÉRUM: ${lines.join(', ')}. Итого: ${formatKZT(total)}`
    : 'Здравствуйте! Хочу заказать набор SÉRUM.';
  if (cartWhatsappBtn) cartWhatsappBtn.href = `https://wa.me/77000000000?text=${encodeURIComponent(msg)}`;
}

document.querySelectorAll('.add-to-cart').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    cart.set(id, (cart.get(id) || 0) + 1);
    renderCart();
    showToast(`${CATALOG[id].name} — в корзине`);
  });
});

document.getElementById('addKitBtn')?.addEventListener('click', () => {
  const ids = getMatchedKitIds();
  ids.forEach((id) => cart.set(id, (cart.get(id) || 0) + 1));
  renderCart();
  openCart();
  showToast('Готовый набор добавлен в корзину');
});

renderCart();
