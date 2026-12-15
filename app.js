/* =====================================================================
   SÉRUM — Dark Luxury Editorial Controller (redesign/editorial-luxury)
   - Sculta 3D Spotlight Arch (renderStudy, Explode/X-Ray, SVG Callouts)
   - Synced Studio Light Controls & Vertical Stage Indicator Dots
   - Live Le Labo Cotton Label Customizer (3D Texture + Cart + WhatsApp)
   - Droplet & 3D Hexagonal Barrier Lab Simulator
   - Warm Beige Collection + Instant Routine Builder + CELESTIA Footer
   ===================================================================== */

import { createSerum3DEngine } from './three-scenes.js';

const CATALOG = {
  'serum-01': {
    id: 'serum-01',
    num: '01',
    name: 'Сыворотка № 01',
    titleFull: 'Сыворотка № 01 — Эссенция',
    desc: 'Ниацинамид 5%, D-пантенол и оливковый сквалан. 30 мл.',
    price: 14500,
    size: '30 мл · Охра',
    vol: '30 ml · pH 5.4',
    ph: '5.4',
    visc: '420 мПа·с',
    glass: '2.4 мм',
    actives: 'B3 5% · Сквалан',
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
    titleFull: 'Эссенция № 02 — Прикосновение',
    desc: 'Гидролат шалфея и три молекулы гиалуроновой кислоты. 50 мл.',
    price: 12900,
    size: '50 мл · Шалфей',
    vol: '50 ml · pH 5.2',
    ph: '5.2',
    visc: '65 мПа·с',
    glass: '2.2 мм',
    actives: 'Шалфей · 3× HA',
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
    titleFull: 'Крем № 03 — Внешний барьер',
    desc: 'Ламеллярная эмульсия с церамидами NP и маслом ши. 50 мл.',
    price: 16200,
    size: '50 мл · Барьер',
    vol: '50 ml · pH 5.5',
    ph: '5.5',
    visc: '18 400 мПа·с',
    glass: '3.2 мм',
    actives: 'Церамиды NP · Ши',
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
    .catch(() => {
      document.documentElement.classList.add('no-webgl');
    });
} else if (!engine.available) {
  document.documentElement.classList.add('no-webgl');
}

/* =====================================================================
   2. CACHED SCROLL & VISIBILITY (ZERO rAF REFLOW)
   ===================================================================== */
const topbar = document.getElementById('topbar');
const scrollBar = document.getElementById('scrollBar');
const studyCanvas = document.getElementById('studyCanvas');
const calloutOverlay = document.getElementById('calloutOverlay');

const metrics = {
  vh: window.innerHeight,
  vw: window.innerWidth,
  docMax: 1,
};

function measureLayout() {
  metrics.vh = window.innerHeight;
  metrics.vw = window.innerWidth;
  metrics.docMax = Math.max(1, document.documentElement.scrollHeight - metrics.vh);
}
window.addEventListener('resize', measureLayout, { passive: true });
measureLayout();

let studyVisible = false;
const atelierEl = document.getElementById('atelier');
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
document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
});

let ptrX = 0.5;
let ptrY = 0.5;
let smoothPtrX = 0.5;
let smoothPtrY = 0.5;
if (window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener(
    'pointermove',
    (e) => {
      ptrX = e.clientX / Math.max(1, metrics.vw);
      ptrY = e.clientY / Math.max(1, metrics.vh);
    },
    { passive: true }
  );
}

let lastScrolled = null;
function onScroll() {
  const sy = window.scrollY;
  const ratio = clamp(sy / metrics.docMax, 0, 1);
  if (scrollBar) scrollBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  const scrolled = sy > 36;
  if (scrolled !== lastScrolled) {
    lastScrolled = scrolled;
    topbar?.classList.toggle('is-scrolled', scrolled);
  }
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

/* =====================================================================
   3. 360° DRAG ROTATION + SVG CALLOUT OVERLAY
   ===================================================================== */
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
    try {
      studyCanvas.setPointerCapture(e.pointerId);
    } catch (_) {}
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
    try {
      studyCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  };
  studyCanvas.addEventListener('pointerup', endDrag);
  studyCanvas.addEventListener('pointercancel', endDrag);
}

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
    const ay = clamp(a.y, 0.12, 0.88) * CALLOUT_H;
    const isRight = ax >= CALLOUT_W * 0.5 || (Math.abs(ax - CALLOUT_W * 0.5) < 18 && i % 2 === 1);
    const entry = { ax, ay, labelY: ay, isRight, label: a.label || a.id, spec: a.spec || '' };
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
    if (activeAtelierTab === 'explode') {
      const anchors = engine.getCalloutAnchors?.('study', studyCanvas);
      updateCalloutSVG(anchors);
    } else {
      updateCalloutSVG(null);
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* =====================================================================
   4. ATELIER SPOTLIGHT, STUDIO LIGHT, LABEL, LAB & STEPPER CONTROLS
   ===================================================================== */
const consoleTabs = Array.from(document.querySelectorAll('[data-tab]'));
const consolePanels = Array.from(document.querySelectorAll('[data-panel-tab]'));
const studyBadge = document.getElementById('studyBadge');
const studyMetric = document.getElementById('studyMetric');
const studyHint = document.getElementById('studyHint');
const studyWatermark = document.getElementById('studyWatermark');
const stageDropTrigger = document.getElementById('stageDropTrigger');

const studyProductBtns = Array.from(document.querySelectorAll('[data-study-product]'));
const stageDots = Array.from(document.querySelectorAll('[data-study-dot]'));
const ledgerRows = Array.from(document.querySelectorAll('[data-ledger-id]'));

const explodeSlider = document.getElementById('explodeSlider');
const explodeValue = document.getElementById('explodeValue');
const xrayToggle = document.getElementById('xrayToggle');
const xrayStateText = document.getElementById('xrayStateText');
const partsLedger = document.getElementById('partsLedger');

const dossierPh = document.getElementById('dossierPh');
const dossierVisc = document.getElementById('dossierVisc');
const dossierGlass = document.getElementById('dossierGlass');
const dossierActives = document.getElementById('dossierActives');

const buyProductTitle = document.getElementById('buyProductTitle');
const buyProductDesc = document.getElementById('buyProductDesc');
const buyProductPrice = document.getElementById('buyProductPrice');
const atelierAddCartBtn = document.getElementById('atelierAddCartBtn');

let atelierQty = 1;
const atelierQtyVal = document.getElementById('atelierQtyVal');
document.getElementById('atelierQtyDec')?.addEventListener('click', () => {
  atelierQty = Math.max(1, atelierQty - 1);
  if (atelierQtyVal) atelierQtyVal.textContent = String(atelierQty);
});
document.getElementById('atelierQtyInc')?.addEventListener('click', () => {
  atelierQty = Math.min(10, atelierQty + 1);
  if (atelierQtyVal) atelierQtyVal.textContent = String(atelierQty);
});

const lightPresetBtns = Array.from(document.querySelectorAll('[data-light-preset]'));
const lightAngleSlider = document.getElementById('lightAngleSlider');
const lightAngleValue = document.getElementById('lightAngleValue');

lightPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.lightPreset;
    lightPresetBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lightPreset === preset));
    engine.setLightPreset?.(preset);
  });
});

lightAngleSlider?.addEventListener('input', () => {
  const deg = Number(lightAngleSlider.value);
  if (lightAngleValue) lightAngleValue.textContent = `${deg}°`;
  engine.setLightAngle?.(deg);
});

function updateStudyStageChrome() {
  const product = CATALOG[activeStudyProduct];
  if (activeAtelierTab === 'explode') {
    if (studyBadge) studyBadge.textContent = `Конструкция · ${product.name}`;
    if (studyMetric) {
      studyMetric.textContent = `Разбор ${Math.round(explodeAmount * 100)}%${xrayEnabled ? ' · X-Ray' : ' · 360°'}`;
    }
    if (studyHint) studyHint.textContent = 'Потяните 3D-флакон для вращения на 360°';
    stageDropTrigger?.classList.add('is-hidden');
  } else if (activeAtelierTab === 'label') {
    if (studyBadge) studyBadge.textContent = `Этикетка · ${product.name}`;
    if (studyMetric) studyMetric.textContent = `${labelState.recipient || 'Стандарт'} · ${labelState.date}`;
    if (studyHint) studyHint.textContent = 'Поверните флакон, чтобы рассмотреть бумагу в свете';
    stageDropTrigger?.classList.add('is-hidden');
  } else {
    if (studyBadge) studyBadge.textContent = 'Лаборатория капли и барьера';
    if (studyMetric) studyMetric.textContent = `${labState.depth.toFixed(1)} мм · B3 ${labState.niacinamide}%`;
    if (studyHint) studyHint.textContent = 'Кликните по 3D-сцене для сброса капли';
    stageDropTrigger?.classList.remove('is-hidden');
  }
}

function selectStudyProduct(id) {
  if (!CATALOG[id]) return;
  activeStudyProduct = id;
  const prod = CATALOG[id];

  studyProductBtns.forEach((b) => {
    const active = b.dataset.studyProduct === id;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  stageDots.forEach((d) => d.classList.toggle('is-active', d.dataset.studyDot === id));
  ledgerRows.forEach((r) => r.classList.toggle('is-active', r.dataset.ledgerId === id));

  if (studyWatermark) {
    studyWatermark.textContent = id === 'serum-01' ? 'SÉRUM' : `№ ${prod.num}`;
  }
  if (partsLedger) {
    partsLedger.innerHTML = prod.parts
      .map(([name, spec]) => `<li><span>${name}</span><span>${spec}</span></li>`)
      .join('');
  }
  if (dossierPh) dossierPh.textContent = prod.ph;
  if (dossierVisc) dossierVisc.textContent = prod.visc;
  if (dossierGlass) dossierGlass.textContent = prod.glass;
  if (dossierActives) dossierActives.textContent = prod.actives;

  if (buyProductTitle) buyProductTitle.textContent = prod.titleFull;
  if (buyProductDesc) buyProductDesc.textContent = prod.desc;
  if (buyProductPrice) buyProductPrice.textContent = formatKZT(prod.price);
  if (atelierAddCartBtn) atelierAddCartBtn.dataset.id = prod.id;

  engine.setExplode?.('study', explodeAmount);
  engine.setXRay?.('study', xrayEnabled);
  updateLabelPreviewUI();
  updateStudyStageChrome();
}

studyProductBtns.forEach((btn) => btn.addEventListener('click', () => selectStudyProduct(btn.dataset.studyProduct)));
stageDots.forEach((dot) => dot.addEventListener('click', () => selectStudyProduct(dot.dataset.studyDot)));
ledgerRows.forEach((row) => row.addEventListener('click', () => selectStudyProduct(row.dataset.ledgerId)));

// Collection card "Осмотреть в 3D →" link
document.querySelectorAll('.inspect-3d-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.inspectId;
    selectStudyProduct(id);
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
  if (tab !== 'explode') {
    updateCalloutSVG(null);
  }
  updateStudyStageChrome();
}

consoleTabs.forEach((btn) => btn.addEventListener('click', () => setAtelierTab(btn.dataset.tab)));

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

// Le Labo Customizer
const labelRecipientInput = document.getElementById('labelRecipient');
const labelDateInput = document.getElementById('labelDate');
const presetChips = Array.from(document.querySelectorAll('[data-recipient-preset]'));
const previewFormula = document.getElementById('previewFormula');
const previewVolume = document.getElementById('previewVolume');
const previewRecipient = document.getElementById('previewRecipient');
const previewDate = document.getElementById('previewDate');
const cartLabelPreview = document.getElementById('cartLabelPreview');
const routineLabelBadge = document.getElementById('routineLabelBadge');

function updateLabelPreviewUI() {
  const prod = CATALOG[activeStudyProduct];
  const stampText = `${labelState.recipient || 'Стандарт'} · ${labelState.date || '15.12 · Алматы'}`;
  if (previewFormula) previewFormula.textContent = prod.name;
  if (previewVolume) previewVolume.textContent = prod.vol;
  if (previewRecipient) previewRecipient.textContent = labelState.recipient || 'Без подписи';
  if (previewDate) previewDate.textContent = labelState.date || '15.12 · Алматы';
  if (cartLabelPreview) cartLabelPreview.textContent = stampText;
  if (routineLabelBadge) routineLabelBadge.textContent = stampText;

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

// Droplet & Barrier Simulator
const labState = { depth: 1.4, niacinamide: 5.0, squalane: 64, ceramides: 72 };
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
    clamp(32 + labState.ceramides * 0.34 + labState.squalane * 0.18 + labState.niacinamide * 1.4 + depthScore * 12, 38, 98)
  );
  const hydrationHrs = clamp(
    4.8 + labState.ceramides * 0.044 + labState.squalane * 0.022 + labState.depth * 0.45 + labState.niacinamide * 0.08,
    5.0,
    14.0
  );
  const absorptionSec = Math.round(
    clamp(12 + labState.squalane * 0.14 + labState.ceramides * 0.07 - labState.niacinamide * 0.35 + labState.depth * 1.6, 10, 42)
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

selectStudyProduct('serum-01');
updateLabMetrics();
setAtelierTab('explode');

/* =====================================================================
   5. WARM BEIGE ROUTINE BUILDER (NATURAL STUDIO PHOTOGRAPHY ON BEIGE)
   ===================================================================== */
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
  kitDesc.textContent = `${items.map((it) => it.name).join(' + ')} в подарочной крафтовой коробке.`;
  kitOldPrice.textContent = formatKZT(oldP);
  kitNewPrice.textContent = formatKZT(newP);

  if (kitVisuals) {
    kitVisuals.innerHTML = items
      .map(
        (it) => `
          <div class="kit-thumb">
            <div class="kit-thumb__media">
              <img src="${it.img}" alt="${it.name}" loading="lazy" />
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

/* =====================================================================
   6. AMBIENT AUDIO, CART DRAWER, NEWSLETTER & WHATSAPP CHECKOUT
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
const footerWaLink = document.getElementById('footerWaLink');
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
document.getElementById('footerCartBtn')?.addEventListener('click', openCart);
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
      cartItemsEl.innerHTML = '<p class="cart-empty">Пока пусто. Выберите формулу в коллекции или 3D-лаборатории.</p>';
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
  if (footerWaLink) footerWaLink.href = waHref;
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
  cart.set(id, (cart.get(id) || 0) + atelierQty);
  renderCart();
  showToast(`${CATALOG[id].name} × ${atelierQty} — в корзине`);
});

document.getElementById('addKitBtn')?.addEventListener('click', () => {
  const ids = getMatchedKitIds();
  ids.forEach((id) => cart.set(id, (cart.get(id) || 0) + 1));
  renderCart();
  openCart();
  showToast('Готовый набор добавлен в корзину');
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
