/* =====================================================================
   SÉRUM — Darkroom Studio Controller
   - Shared WebGL 3D engine lifecycle & zero-reflow rAF loop
   - Journey scroll + Studio Light Bar (preset & angle)
   - 360° Collection with per-card Explode toggle
   - 4-Interactive Atelier: Explode/X-Ray + SVG Callouts, Le Labo Label,
     Droplet & Barrier Lab
   - Routine Builder + Baked Darkroom Thumbnails + Cart & WhatsApp
   ===================================================================== */

import { createSerum3DEngine } from './three-scenes.js';

const CATALOG = {
  'serum-01': {
    id: 'serum-01',
    num: '01',
    name: 'Сыворотка № 01',
    short: 'Сыворотка № 01',
    price: 14500,
    size: '30 мл · Охра',
    vol: '30 ml · pH 5.4',
    img: 'assets/hero.jpg',
    parts: [
      ['Эластомерный колпачок', 'Дозирование 0.05 мл'],
      ['Анодированный воротник', 'Накатка 6061-T6'],
      ['Резьба горлышка', 'DIN 18 · 3.5 оборота'],
      ['Боросиликатная пипетка', 'Стенка 1.1 мм · IOR 1.47'],
      ['Матрица № 01', 'Ниацинамид 5% · pH 5.4'],
      ['Дымчатый янтарь', 'UV-фильтр 380 нм · 2.4 мм'],
    ],
  },
  'essence-02': {
    id: 'essence-02',
    num: '02',
    name: 'Эссенция № 02',
    short: 'Эссенция № 02',
    price: 12900,
    size: '50 мл · Шалфей',
    vol: '50 ml · pH 5.2',
    img: 'assets/essence-02.jpg',
    parts: [
      ['Диспенсер-помпа', 'Микродозатор без воздуха'],
      ['Анодированный воротник', 'Алюминий · сатин'],
      ['Латунное кольцо', 'Античная латунь'],
      ['Погружная трубка', 'Боросиликат · 0 остатка'],
      ['Биофермент № 02', 'Шалфей · Пантенол · pH 5.2'],
      ['Матовый шалфей', 'Сатинированное стекло'],
    ],
  },
  'cream-03': {
    id: 'cream-03',
    num: '03',
    name: 'Крем № 03',
    short: 'Крем № 03',
    price: 16200,
    size: '50 мл · Барьер',
    vol: '50 ml · pH 5.5',
    img: 'assets/cream-03.jpg',
    parts: [
      ['Крышка-обсидиан', 'Анодированный алюминий'],
      ['Латунная фаска', 'Герметизация барьера'],
      ['Резьба банки', 'Многозаходный шаг'],
      ['Липидный крем № 03', 'Церамиды NP/AP · Сквалан'],
      ['Толстостенный флинт', 'Дымчатое стекло 3.2 мм'],
    ],
  },
};

const PRODUCT_IDS = ['serum-01', 'essence-02', 'cream-03'];
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const formatKZT = (n) => `${n.toLocaleString('ru-RU')} ₸`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* =====================================================================
   1. SHARED STATE & 3D ENGINE INITIALIZATION
   ===================================================================== */
const labelState = {
  recipient: 'Айгерим',
  date: '15.12 · Алматы',
};

const bakedThumbnails = {};
let bakeTimer = null;

function resolveProductImage(id) {
  if (bakedThumbnails[id]) return bakedThumbnails[id];
  if (document.documentElement.classList.contains('no-webgl')) {
    return CATALOG[id].img;
  }
  return '';
}

function rebakeAllThumbnails() {
  if (!engine.available || (typeof engine.isReady === 'function' && !engine.isReady())) return;
  let updated = false;
  for (const id of PRODUCT_IDS) {
    const url = engine.bakeProductDataURL?.(id, 520, 650);
    if (url) {
      bakedThumbnails[id] = url;
      updated = true;
    }
  }
  if (updated) {
    updateKit();
    renderCart();
  }
}

function scheduleRebake() {
  clearTimeout(bakeTimer);
  bakeTimer = setTimeout(rebakeAllThumbnails, 180);
}

const engine = createSerum3DEngine({
  onReady: () => {
    engine.setCustomLabel?.({ ...labelState });
    engine.setLightPreset?.('noon');
    engine.setLightAngle?.(28);
    rebakeAllThumbnails();
  },
  onError: () => {
    document.documentElement.classList.add('no-webgl');
    updateKit();
    renderCart();
  },
});

if (engine.available && engine.readyPromise) {
  engine.readyPromise
    .then(() => {
      engine.setCustomLabel?.({ ...labelState });
      rebakeAllThumbnails();
    })
    .catch(() => {
      document.documentElement.classList.add('no-webgl');
      updateKit();
      renderCart();
    });
} else if (!engine.available) {
  document.documentElement.classList.add('no-webgl');
}

/* =====================================================================
   2. CACHED LAYOUT METRICS & INTERSECTION VISIBILITY (ZERO rAF REFLOW)
   ===================================================================== */
const journeyEl = document.getElementById('journey');
const journeyCanvas = document.getElementById('journeyCanvas');
const chapters = Array.from(document.querySelectorAll('.chapter'));
const segItems = Array.from(document.querySelectorAll('.seg-bar__item'));
const journeyCode = document.getElementById('journeyCode');
const depthReadout = document.getElementById('depthReadout');
const journeyDepthNum = document.getElementById('journeyDepthNum');
const topbar = document.getElementById('topbar');
const scrollBar = document.getElementById('scrollBar');
const ring = document.getElementById('cursorRing');
const dot = document.getElementById('cursorDot');

const accCanvases = [
  document.getElementById('accCanvas0'),
  document.getElementById('accCanvas1'),
  document.getElementById('accCanvas2'),
];
const studyCanvas = document.getElementById('studyCanvas');
const calloutOverlay = document.getElementById('calloutOverlay');

const CHAPTER_NAMES = [
  '01 / Эссенция',
  '02 / Прикосновение',
  '03 / Глубина',
  '04 / Внешний барьер',
];

const metrics = {
  vh: window.innerHeight,
  vw: window.innerWidth,
  docMax: 1,
  journeyTop: 0,
  journeyTravel: 1,
  journeyBottom: 1,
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
  { rootMargin: '160px 0px' }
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
   3. POINTER PARALLAX, PRECISION CURSOR & 360° DRAG PHYSICS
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
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!document.body.classList.contains('has-pointer')) {
        document.body.classList.add('has-pointer');
      }
      cx = e.clientX;
      cy = e.clientY;
      ptrX = cx / Math.max(1, metrics.vw);
      ptrY = cy / Math.max(1, metrics.vh);
      if (dot) dot.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    },
    { passive: true }
  );

  document.querySelectorAll('a, button, input').forEach((el) => {
    el.addEventListener('pointerenter', () => ring?.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => ring?.classList.remove('is-hover'));
  });
}

const dragState = {
  'serum-01': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  'essence-02': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  'cream-03': { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
  study: { rotY: 0, rotX: 0, targetY: 0, targetX: 0 },
};

let studyDragDistance = 0;

document.querySelectorAll('[data-drag-key]').forEach((el) => {
  const key = el.dataset.dragKey;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    if (key === 'study') studyDragDistance = 0;
    el.classList.add('is-dragging');
    try {
      el.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (key === 'study') studyDragDistance += Math.abs(dx) + Math.abs(dy);
    dragState[key].targetY += dx * 0.011;
    dragState[key].targetX = clamp(dragState[key].targetX + dy * 0.006, -0.38, 0.38);
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove('is-dragging');
    try {
      el.releasePointerCapture(e.pointerId);
    } catch (_) {}
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
});

/* =====================================================================
   4. SVG ENGINEERING CALLOUT OVERLAY (ZERO REFLOW + DE-OVERLAPPING)
   ===================================================================== */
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
    if (items[i].labelY > maxY) {
      items[i].labelY = maxY;
    }
    if (i < items.length - 1 && items[i + 1].labelY - items[i].labelY < minGap) {
      items[i].labelY = items[i + 1].labelY - minGap;
    }
    items[i].labelY = clamp(items[i].labelY, minY, maxY);
  }
}

function updateCalloutSVG(anchors) {
  if (!calloutOverlay) return;
  if (!anchors || !anchors.length || activeAtelierTab !== 'explode') {
    for (const node of calloutPool) node.g.style.display = 'none';
    return;
  }

  const leftItems = [];
  const rightItems = [];
  const list = anchors.slice(0, MAX_CALLOUTS);

  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    const ax = clamp(a.x, 0.08, 0.92) * CALLOUT_W;
    const ay = clamp(a.y, 0.10, 0.88) * CALLOUT_H;
    const isRight = ax >= CALLOUT_W * 0.5 || (Math.abs(ax - CALLOUT_W * 0.5) < 18 && i % 2 === 1);
    const entry = {
      ax,
      ay,
      labelY: ay,
      isRight,
      label: a.label || a.id,
      spec: a.spec || '',
    };
    if (isRight) rightItems.push(entry);
    else leftItems.push(entry);
  }

  distributeSideY(leftItems, 74, CALLOUT_H - 96, 44);
  distributeSideY(rightItems, 74, CALLOUT_H - 96, 44);

  const ordered = [...leftItems, ...rightItems];
  for (let i = 0; i < MAX_CALLOUTS; i++) {
    const node = calloutPool[i];
    if (i >= ordered.length) {
      node.g.style.display = 'none';
      continue;
    }

    const item = ordered[i];
    node.g.style.display = 'block';

    const labelStr = item.label;
    const specStr = item.spec;
    const estWidth = clamp(Math.max(labelStr.length * 6.8, specStr.length * 6.2) + 22, 132, 188);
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
    node.title.textContent = labelStr;

    node.spec.setAttribute('x', textX);
    node.spec.setAttribute('y', (boxY + 27).toFixed(1));
    node.spec.textContent = specStr;
  }
}

/* =====================================================================
   5. JOURNEY SCROLL, STUDIO LIGHT BAR & MAIN 60FPS LOOP
   ===================================================================== */
let currentScrollY = window.scrollY;
let targetJourneyProgress = 0;
let displayJourneyProgress = 0;
let lastActiveChapter = -1;
let lastDepthText = '';
let lastScrolled = null;
let currentSlide = 0;

let activeAtelierTab = 'explode';
let activeStudyProduct = 'serum-01';
let explodeAmount = 0;
let xrayEnabled = false;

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
    window.scrollTo({
      top: metrics.journeyTop + metrics.journeyTravel * targets[idx],
      behavior: 'smooth',
    });
  });
});

// Auto-cruise
let cruising = false;
const cruiseToggle = document.getElementById('cruiseToggle');
const cruisePlayIcon = document.getElementById('cruisePlayIcon');
const cruisePauseIcon = document.getElementById('cruisePauseIcon');

function setCruiseUI(active) {
  cruiseToggle?.setAttribute('aria-pressed', String(active));
  cruisePlayIcon?.classList.toggle('is-hidden', active);
  cruisePauseIcon?.classList.toggle('is-hidden', !active);
}

function stopCruise() {
  if (!cruising) return;
  cruising = false;
  setCruiseUI(false);
}

cruiseToggle?.addEventListener('click', () => {
  cruising = !cruising;
  setCruiseUI(cruising);
  if (cruising && window.scrollY > metrics.journeyBottom - metrics.vh * 1.1) {
    window.scrollTo({ top: 0 });
  }
});
window.addEventListener('wheel', stopCruise, { passive: true });
window.addEventListener('touchstart', stopCruise, { passive: true });

// Interactive Studio Light Bar (Hero)
const lightPresetBtns = Array.from(document.querySelectorAll('[data-light-preset]'));
const lightAngleSlider = document.getElementById('lightAngleSlider');
const lightAngleValue = document.getElementById('lightAngleValue');

lightPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.lightPreset;
    lightPresetBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    engine.setLightPreset?.(preset);
  });
});

lightAngleSlider?.addEventListener('input', () => {
  const deg = Number(lightAngleSlider.value);
  if (lightAngleValue) lightAngleValue.textContent = `${deg}°`;
  engine.setLightAngle?.(deg);
});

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

  for (const key of Object.keys(dragState)) {
    const ds = dragState[key];
    ds.rotY = lerp(ds.rotY, ds.targetY, 0.14);
    ds.rotX = lerp(ds.rotX, ds.targetX, 0.14);
  }

  const scrolled = currentScrollY > 24;
  if (scrolled !== lastScrolled) {
    lastScrolled = scrolled;
    topbar?.classList.toggle('is-scrolled', scrolled);
  }

  let activeIdx = 0;
  if (displayJourneyProgress >= 0.75) activeIdx = 3;
  else if (displayJourneyProgress >= 0.50) activeIdx = 2;
  else if (displayJourneyProgress >= 0.24) activeIdx = 1;

  if (activeIdx !== lastActiveChapter) {
    lastActiveChapter = activeIdx;
    chapters.forEach((ch, idx) => ch.classList.toggle('is-active', idx === activeIdx));
    segItems.forEach((btn, idx) => btn.classList.toggle('is-active', idx === activeIdx));
    if (journeyCode) journeyCode.textContent = `S / 0${activeIdx + 1}`;
  }

  const depthMm = (displayJourneyProgress * 2.8).toFixed(1);
  const nextDepthText = `${CHAPTER_NAMES[activeIdx]} · ${depthMm} mm`;
  if (nextDepthText !== lastDepthText) {
    lastDepthText = nextDepthText;
    if (depthReadout) depthReadout.textContent = nextDepthText;
    if (journeyDepthNum) journeyDepthNum.textContent = `${depthMm} mm`;
  }

  if (engine.available) {
    if (visible.journey && journeyCanvas) {
      engine.renderJourney?.(journeyCanvas, t, displayJourneyProgress, smoothPtrX, smoothPtrY);
    }

    if (visible.acc) {
      const id = PRODUCT_IDS[currentSlide];
      const canvas = accCanvases[currentSlide];
      const ds = dragState[id];
      if (canvas) {
        engine.renderProduct?.(id, canvas, t, ds.rotY, ds.rotX, smoothPtrX, smoothPtrY);
      }
    }

    if (visible.study && studyCanvas) {
      const ds = dragState.study;
      engine.renderStudy?.(
        activeAtelierTab,
        activeStudyProduct,
        studyCanvas,
        t,
        ds.rotY,
        ds.rotX,
        smoothPtrX,
        smoothPtrY
      );
      if (activeAtelierTab === 'explode') {
        const anchors = engine.getCalloutAnchors?.('study', studyCanvas);
        updateCalloutSVG(anchors);
      } else {
        updateCalloutSVG(null);
      }
    }
  }

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* =====================================================================
   6. COLLECTION 360° ACCORDION & PER-CARD EXPLODE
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
scrubberTrack?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') setSlide(currentSlide + 1);
  if (e.key === 'ArrowLeft') setSlide(currentSlide - 1);
});
setSlide(0);

const cardExplodeState = { 'serum-01': false, 'essence-02': false, 'cream-03': false };
document.querySelectorAll('[data-explode-card]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = btn.dataset.explodeCard;
    cardExplodeState[id] = !cardExplodeState[id];
    const active = cardExplodeState[id];
    btn.setAttribute('aria-pressed', String(active));
    engine.setExplode?.(id, active ? 0.9 : 0);
  });
});

/* =====================================================================
   7. INTERACTIVE ATELIER (3 TABS: EXPLODE, LABEL, DROPLET & BARRIER LAB)
   ===================================================================== */
const consoleTabs = Array.from(document.querySelectorAll('[data-tab]'));
const consolePanels = Array.from(document.querySelectorAll('[data-panel-tab]'));
const studyBadge = document.getElementById('studyBadge');
const studyMetric = document.getElementById('studyMetric');
const studyHint = document.getElementById('studyHint');
const stageDropTrigger = document.getElementById('stageDropTrigger');

const studyProductBtns = Array.from(document.querySelectorAll('[data-study-product]'));
const explodeSlider = document.getElementById('explodeSlider');
const explodeValue = document.getElementById('explodeValue');
const xrayToggle = document.getElementById('xrayToggle');
const xrayStateText = document.getElementById('xrayStateText');
const partsLedger = document.getElementById('partsLedger');

function updateStudyStageChrome() {
  const product = CATALOG[activeStudyProduct];
  if (activeAtelierTab === 'explode') {
    if (studyBadge) studyBadge.textContent = `Конструкция · ${product.name}`;
    if (studyMetric) {
      studyMetric.textContent = `Разбор ${Math.round(explodeAmount * 100)}%${xrayEnabled ? ' · X-Ray' : ''}`;
    }
    if (studyHint) studyHint.textContent = 'Потяните сцену для осмотра со всех сторон';
    stageDropTrigger?.classList.add('is-hidden');
  } else if (activeAtelierTab === 'label') {
    if (studyBadge) studyBadge.textContent = `Этикетка · ${product.name}`;
    if (studyMetric) studyMetric.textContent = `${labelState.recipient || 'Персонально'} · ${labelState.date}`;
    if (studyHint) studyHint.textContent = 'Поверните флакон, чтобы рассмотреть бумагу в свете';
    stageDropTrigger?.classList.add('is-hidden');
  } else {
    if (studyBadge) studyBadge.textContent = 'Лаборатория капли и барьера';
    if (studyMetric) studyMetric.textContent = `${labState.depth.toFixed(1)} мм · B3 ${labState.niacinamide}%`;
    if (studyHint) studyHint.textContent = 'Кликните по сцене для капли';
    stageDropTrigger?.classList.remove('is-hidden');
  }
}

function updatePartsLedger() {
  if (!partsLedger) return;
  const rows = CATALOG[activeStudyProduct].parts;
  partsLedger.innerHTML = rows.map(([name, spec]) => `<li><span>${name}</span><span>${spec}</span></li>`).join('');
}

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
    dragState.study.targetY = 0;
    dragState.study.targetX = 0;
  }
  if (tab !== 'explode') {
    updateCalloutSVG(null);
  }
  updateStudyStageChrome();
}

consoleTabs.forEach((btn) => {
  btn.addEventListener('click', () => setAtelierTab(btn.dataset.tab));
});

// Tab 1: Explode & X-Ray
studyProductBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeStudyProduct = btn.dataset.studyProduct;
    studyProductBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    engine.setExplode?.('study', explodeAmount);
    engine.setXRay?.('study', xrayEnabled);
    updatePartsLedger();
    updateLabelPreviewUI();
    updateStudyStageChrome();
  });
});

explodeSlider?.addEventListener('input', () => {
  const pct = Number(explodeSlider.value);
  explodeAmount = pct / 100;
  if (explodeValue) explodeValue.textContent = `${pct}%`;
  engine.setExplode?.('study', explodeAmount);
  updateStudyStageChrome();
});

xrayToggle?.addEventListener('click', () => {
  xrayEnabled = !xrayEnabled;
  xrayToggle.setAttribute('aria-pressed', String(xrayEnabled));
  if (xrayStateText) xrayStateText.textContent = xrayEnabled ? 'Вкл' : 'Выкл';
  engine.setXRay?.('study', xrayEnabled);
  updateStudyStageChrome();
});

updatePartsLedger();

// Tab 2: Le Labo Customizer
const labelRecipientInput = document.getElementById('labelRecipient');
const labelDateInput = document.getElementById('labelDate');
const presetChips = Array.from(document.querySelectorAll('[data-recipient-preset]'));
const previewFormula = document.getElementById('previewFormula');
const previewVolume = document.getElementById('previewVolume');
const previewRecipient = document.getElementById('previewRecipient');
const previewDate = document.getElementById('previewDate');
const cartLabelPreview = document.getElementById('cartLabelPreview');

function updateLabelPreviewUI() {
  const prod = CATALOG[activeStudyProduct];
  if (previewFormula) previewFormula.textContent = prod.name;
  if (previewVolume) previewVolume.textContent = prod.vol;
  if (previewRecipient) previewRecipient.textContent = labelState.recipient || 'Без подписи';
  if (previewDate) previewDate.textContent = labelState.date || '15.12 · Алматы';
  if (cartLabelPreview) {
    cartLabelPreview.textContent = `${labelState.recipient || 'Стандарт'} · ${labelState.date || '15.12 · Алматы'}`;
  }
  presetChips.forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.recipientPreset === labelState.recipient);
  });
}

function applyCustomLabel() {
  labelState.recipient = (labelRecipientInput?.value || '').slice(0, 22);
  labelState.date = (labelDateInput?.value || '').slice(0, 24);
  updateLabelPreviewUI();
  updateStudyStageChrome();
  engine.setCustomLabel?.({
    recipient: labelState.recipient,
    date: labelState.date,
  });
  scheduleRebake();
  renderCart();
}

labelRecipientInput?.addEventListener('input', applyCustomLabel);
labelDateInput?.addEventListener('input', applyCustomLabel);
presetChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    if (labelRecipientInput) labelRecipientInput.value = chip.dataset.recipientPreset;
    applyCustomLabel();
  });
});
updateLabelPreviewUI();

// Tab 3: Droplet & Barrier Lab
const labState = {
  depth: 1.4,
  niacinamide: 5.0,
  squalane: 64,
  ceramides: 72,
};

const labDepthInput = document.getElementById('labDepth');
const labNiacinamideInput = document.getElementById('labNiacinamide');
const labSqualaneInput = document.getElementById('labSqualane');
const labCeramidesInput = document.getElementById('labCeramides');

const labDepthVal = document.getElementById('labDepthVal');
const labNiacinamideVal = document.getElementById('labNiacinamideVal');
const labSqualaneVal = document.getElementById('labSqualaneVal');
const labCeramidesVal = document.getElementById('labCeramidesVal');

const metricBarrier = document.getElementById('metricBarrier');
const metricHydration = document.getElementById('metricHydration');
const metricAbsorption = document.getElementById('metricAbsorption');

function updateLabMetrics() {
  labState.depth = Number(labDepthInput?.value ?? 1.4);
  labState.niacinamide = Number(labNiacinamideInput?.value ?? 5);
  labState.squalane = Number(labSqualaneInput?.value ?? 64);
  labState.ceramides = Number(labCeramidesInput?.value ?? 72);

  if (labDepthVal) labDepthVal.textContent = `${labState.depth.toFixed(1)} мм`;
  if (labNiacinamideVal) labNiacinamideVal.textContent = `${labState.niacinamide.toFixed(1)}%`;
  if (labSqualaneVal) labSqualaneVal.textContent = `${labState.squalane}%`;
  if (labCeramidesVal) labCeramidesVal.textContent = `${labState.ceramides}%`;

  const depthScore = 1 - Math.abs(labState.depth - 1.8) / 2.8;
  const barrierIdx = Math.round(
    clamp(
      32 +
        labState.ceramides * 0.34 +
        labState.squalane * 0.18 +
        labState.niacinamide * 1.4 +
        depthScore * 12,
      38,
      98
    )
  );
  const hydrationHrs = clamp(
    4.8 +
      labState.ceramides * 0.044 +
      labState.squalane * 0.022 +
      labState.depth * 0.45 +
      labState.niacinamide * 0.08,
    5.0,
    14.0
  );
  const absorptionSec = Math.round(
    clamp(
      12 +
        labState.squalane * 0.14 +
        labState.ceramides * 0.07 -
        labState.niacinamide * 0.35 +
        labState.depth * 1.6,
      10,
      42
    )
  );

  if (metricBarrier) metricBarrier.textContent = `${barrierIdx}%`;
  if (metricHydration) metricHydration.textContent = `${hydrationHrs.toFixed(1)} ч`;
  if (metricAbsorption) metricAbsorption.textContent = `${absorptionSec} с`;

  engine.setLabParams?.({ ...labState });
  updateStudyStageChrome();
}

[labDepthInput, labNiacinamideInput, labSqualaneInput, labCeramidesInput].forEach((input) => {
  input?.addEventListener('input', updateLabMetrics);
});

function fireDroplet() {
  if (activeAtelierTab !== 'lab') setAtelierTab('lab');
  engine.triggerDrop?.();
}

document.getElementById('triggerDropBtn')?.addEventListener('click', fireDroplet);
stageDropTrigger?.addEventListener('click', fireDroplet);
studyCanvas?.addEventListener('click', () => {
  if (activeAtelierTab === 'lab' && studyDragDistance < 6) {
    engine.triggerDrop?.();
  }
});

updateLabMetrics();
setAtelierTab('explode');

/* =====================================================================
   8. 3-STEP ROUTINE BUILDER (BAKED DARKROOM THUMBNAILS)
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
  kitDesc.textContent = `${items.map((it) => it.name).join(' + ')} в тёмной крафтовой коробке.`;
  kitOldPrice.textContent = formatKZT(oldP);
  kitNewPrice.textContent = formatKZT(newP);

  if (kitVisuals) {
    kitVisuals.innerHTML = items
      .map((it) => {
        const src = resolveProductImage(it.id);
        const mediaInner = src
          ? `<img src="${src}" alt="${it.name}" loading="lazy" />`
          : `<span class="kit-thumb__placeholder">№ ${it.num}</span>`;
        return `
          <div class="kit-thumb">
            <div class="kit-thumb__media">
              ${mediaInner}
              <span class="kit-thumb__badge">№ ${it.num}</span>
            </div>
            <div class="kit-thumb__meta">
              <strong>${it.name}</strong>
              <span>${it.size}</span>
            </div>
          </div>
        `;
      })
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
   9. AMBIENT AUDIO, CART DRAWER & WHATSAPP CHECKOUT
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
    filter.frequency.value = 460;
    masterGain.connect(filter);
    filter.connect(audioCtx.destination);

    [130.81, 196.0, 246.94, 293.66].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      g.gain.value = 0.03 / (i + 1);
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
    });
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  audioPlaying = !audioPlaying;
  audioToggle.classList.toggle('is-playing', audioPlaying);
  audioToggle.setAttribute('aria-pressed', String(audioPlaying));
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
const closingWhatsappBtn = document.getElementById('whatsappBtn');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2200);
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
      cartItemsEl.innerHTML = '<p class="cart-empty">Пока пусто. Выберите формулу из коллекции или готовый набор.</p>';
    } else {
      cartItemsEl.innerHTML = Array.from(cart.entries())
        .map(([id, qty]) => {
          const item = CATALOG[id];
          const src = resolveProductImage(id);
          const thumbHtml = src
            ? `<img src="${src}" alt="${item.name}" class="cart-item__thumb" />`
            : `<div class="cart-item__thumb cart-item__thumb--empty">№ ${item.num}</div>`;
          return `
            <div class="cart-item">
              ${thumbHtml}
              <div>
                <div class="cart-item__title">${item.name}</div>
                <div class="cart-item__meta">${item.size} · ${formatKZT(item.price)}</div>
                <div class="cart-item__stamp">Этикетка: ${labelStamp}</div>
              </div>
              <div class="cart-item__qty">
                <button type="button" data-dec="${id}" aria-label="Уменьшить количество">−</button>
                <span>${qty}</span>
                <button type="button" data-inc="${id}" aria-label="Увеличить количество">+</button>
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
    : ` Дата/город на этикетке: ${labelState.date}.`;

  const msg =
    count > 0
      ? `Здравствуйте. Хочу заказать в SÉRUM: ${lines.join(', ')}.${labelMsg} Итого: ${formatKZT(total)}`
      : `Здравствуйте. Хочу заказать набор SÉRUM.${labelMsg}`;

  const waHref = `https://wa.me/77000000000?text=${encodeURIComponent(msg)}`;
  if (cartWhatsappBtn) cartWhatsappBtn.href = waHref;
  if (closingWhatsappBtn) closingWhatsappBtn.href = waHref;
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
