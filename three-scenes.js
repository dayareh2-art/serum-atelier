/**
 * SÉRUM ATELIER — Unified Darkroom Studio Three.js PBR 3D Engine
 * Single shared offscreen WebGLRenderer blitted to 2D <canvas> targets:
 *   - 1 WebGL context across Chrome, Firefox, Safari (macOS + iOS), Edge
 *   - Preserves CSS border-radius clipping & GPU compositing
 *   - Custom Darkroom Chiaroscuro Studio PMREM (zero washed-out RoomEnvironment)
 *   - Real Sculta .glb PBR assemblies with deterministic cylindrical label UVs
 *   - Single unified 3D Journey World (no alpha slideshow cross-fading)
 */

import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const u = clamp((x - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

const MODEL_URLS = {
  'serum-01': 'assets/models/serum-01.glb',
  'essence-02': 'assets/models/essence-02.glb',
  'cream-03': 'assets/models/cream-03.glb',
  plinth: 'assets/models/plinth.glb',
};

const PRODUCT_META = {
  'serum-01': {
    num: '01',
    title: 'Сыворотка',
    subtitle: 'Ниацинамид 5% · Сквалан',
    volume: '30 мл / 1.0 FL. OZ.',
    ph: '5.4',
    accent: '#c99652',
    liquidNode: 'serum_liquid',
  },
  'essence-02': {
    num: '02',
    title: 'Эссенция',
    subtitle: 'Биофермент шалфея · B5',
    volume: '50 мл / 1.7 FL. OZ.',
    ph: '5.2',
    accent: '#7b9276',
    liquidNode: 'essence_liquid',
  },
  'cream-03': {
    num: '03',
    title: 'Крем',
    subtitle: 'Церамиды NP/AP · Липиды',
    volume: '50 мл / 1.7 FL. OZ.',
    ph: '5.5',
    accent: '#c99652',
    liquidNode: 'cream_mass',
  },
};

const CALLOUT_SPECS = {
  'serum-01': [
    { id: 'rubber_bulb', label: 'Эластомерный колпачок', spec: 'Дозирование 0.05 мл' },
    { id: 'collar_knurled', label: 'Анодированный воротник', spec: 'Накатка 6061-T6' },
    { id: 'neck_threads', label: 'Резьба горлышка', spec: 'DIN 18 · 3.5 оборота' },
    { id: 'pipette_stem', label: 'Боросиликатная пипетка', spec: 'Стенка 1.1 мм · IOR 1.47' },
    { id: 'serum_liquid', label: 'Матрица № 01', spec: 'Ниацинамид 5% · pH 5.4' },
    { id: 'glass_body', label: 'Дымчатый янтарь', spec: 'UV-фильтр 380 нм · 2.4 мм' },
  ],
  'essence-02': [
    { id: 'pump_head', label: 'Диспенсер-помпа', spec: 'Микродозатор без воздуха' },
    { id: 'collar_knurled', label: 'Анодированный воротник', spec: 'Алюминий · сатин' },
    { id: 'brass_ring', label: 'Латунное кольцо', spec: 'Античная латунь' },
    { id: 'dip_tube', label: 'Погружная трубка', spec: 'Боросиликат · 0 остатка' },
    { id: 'essence_liquid', label: 'Биофермент № 02', spec: 'Шалфей · Пантенол · pH 5.2' },
    { id: 'glass_body', label: 'Матовый шалфей', spec: 'Сатинированное стекло' },
  ],
  'cream-03': [
    { id: 'lid_outer', label: 'Крышка-обсидиан', spec: 'Анодированный алюминий' },
    { id: 'brass_ring', label: 'Латунная фаска', spec: 'Герметизация барьера' },
    { id: 'inner_liner', label: 'Термо-мембрана', spec: 'Изоляция UV / O₂' },
    { id: 'neck_threads', label: 'Резьба банки', spec: 'Многозаходный шаг' },
    { id: 'cream_mass', label: 'Липидный крем № 03', spec: 'Церамиды NP/AP · Сквалан' },
    { id: 'glass_body', label: 'Толстостенный флинт', spec: 'Дымчатое стекло 3.2 мм' },
  ],
};

/* =====================================================================
   1. DARKROOM CHIAROSCURO STUDIO PMREM + PROCEDURAL TEXTURES
   ===================================================================== */
function buildDarkroomEnvironment(pmrem) {
  const envScene = new THREE.Scene();

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(30, 22, 30),
    new THREE.MeshBasicMaterial({ color: 0x0c0a08, side: THREE.BackSide })
  );
  envScene.add(shell);

  const addPanel = (w, h, colorRgb, pos, target = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorRgb[0], colorRgb[1], colorRgb[2]),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(target[0], target[1], target[2]);
    envScene.add(m);
  };

  // Two tall vertical warm softbox strips for razor-sharp bottle edge highlights
  addPanel(1.7, 13.0, [7.6, 6.2, 4.5], [-6.2, 1.0, 2.9]);
  addPanel(1.5, 13.0, [6.4, 4.9, 3.1], [6.0, 1.2, -3.6]);

  // Subtle overhead softbox strip
  addPanel(5.8, 1.3, [3.2, 2.7, 2.1], [0.0, 8.2, 1.0]);

  // Subtle sage bounce panel & warm amber floor bounce
  addPanel(5.0, 3.8, [0.52, 0.72, 0.50], [4.8, -3.2, 3.4]);
  addPanel(8.5, 8.5, [0.82, 0.50, 0.22], [0.0, -6.2, 0.0]);

  return pmrem.fromScene(envScene, 0.035);
}

function makeBasaltTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cg = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bg = bumpCanvas.getContext('2d');

  const base = cg.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#25201c');
  base.addColorStop(0.5, '#201c18');
  base.addColorStop(1, '#1a1613');
  cg.fillStyle = base;
  cg.fillRect(0, 0, size, size);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Subtle basalt-travertine mineral veins & honed stone pores
  for (let i = 0; i < 80; i++) {
    const y = (i * 43.3) % size;
    const h = 1.5 + (i % 4);
    cg.fillStyle = i % 3 === 0 ? 'rgba(68, 57, 46, 0.16)' : 'rgba(14, 12, 10, 0.18)';
    cg.fillRect(0, y, size, h);
    bg.fillStyle = i % 3 === 0 ? 'rgba(155, 155, 155, 0.18)' : 'rgba(95, 95, 95, 0.2)';
    bg.fillRect(0, y, size, h);
  }
  for (let i = 0; i < 650; i++) {
    const x = (i * 173.7) % size;
    const y = (i * 293.1) % size;
    const w = 2 + (i % 9);
    cg.fillStyle = i % 2 === 0 ? 'rgba(10, 8, 7, 0.28)' : 'rgba(72, 60, 48, 0.14)';
    cg.fillRect(x, y, w, 1.5);
    bg.fillStyle = i % 2 === 0 ? 'rgba(60, 60, 60, 0.32)' : 'rgba(170, 170, 170, 0.16)';
    bg.fillRect(x, y, w, 1.5);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

function makeCausticTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');

  g.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  const glow = g.createRadialGradient(cx, cy, 12, cx, cy, 240);
  glow.addColorStop(0, 'rgba(235, 174, 82, 0.55)');
  glow.addColorStop(0.38, 'rgba(201, 140, 56, 0.24)');
  glow.addColorStop(0.75, 'rgba(170, 108, 34, 0.06)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);

  // Refractive amber caustic arcs & filaments
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 72 + (i % 3) * 34;
    const x = cx + Math.cos(a) * r * 0.42;
    const y = cy + Math.sin(a) * r * 0.42;
    const arc = g.createRadialGradient(x, y, 4, x, y, 78);
    arc.addColorStop(0, 'rgba(255, 214, 132, 0.16)');
    arc.addColorStop(0.55, 'rgba(209, 146, 62, 0.07)');
    arc.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = arc;
    g.beginPath();
    g.arc(x, y, 78, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = 'rgba(255, 224, 158, 0.28)';
  g.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.ellipse(cx + (i - 2) * 8, cy, 88 + i * 24, 64 + i * 20, i * 0.45, 0.2, Math.PI * 1.45);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =====================================================================
   2. LE LABO COTTON PAPER LABEL TEXTURES + DETERMINISTIC CYLINDER UVs
   ===================================================================== */
function createLabelManager() {
  const custom = {
    recipient: 'ДЛЯ ВАС',
    date: '15.12 · Алматы',
  };

  const entries = {};
  for (const [id, meta] of Object.entries(PRODUCT_META)) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    entries[id] = { canvas, ctx, texture, meta };
  }

  function drawWideCreamLabel(ctx, texture, meta, cleanRec, cleanDate) {
    // Cream-03 label_wrap has ~4.0:1 physical arc-to-height ratio.
    // Draw in a virtual 1024x280 horizontal apothecary band scaled into 1024x1024
    // so lettering renders crisp and 1:1 proportional in 3D.
    const VW = 1024;
    const VH = 280;
    ctx.save();
    ctx.scale(1, 1024 / VH);

    ctx.fillStyle = '#ece3d2';
    ctx.fillRect(0, 0, VW, VH);

    for (let i = 0; i < 900; i++) {
      const x = (i * 397.3) % VW;
      const y = (i * 173.7) % VH;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 96, 78, 0.045)' : 'rgba(255, 252, 244, 0.065)';
      ctx.fillRect(x, y, 2.2, 1.5);
    }

    ctx.strokeStyle = 'rgba(27, 25, 22, 0.82)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 20, VW - 52, VH - 40);

    ctx.strokeStyle = 'rgba(27, 25, 22, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(38, 30, VW - 76, VH - 60);

    // Left zone: Brand + Formula
    ctx.fillStyle = '#1b1916';
    ctx.textAlign = 'left';
    ctx.font = '500 66px "Cormorant Garamond", "Noto Serif", Georgia, serif';
    ctx.fillText('SÉRUM', 64, 114);

    ctx.fillStyle = '#4e463d';
    ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`ФОРМУЛА № ${meta.num} · ${meta.title.toUpperCase()}`, 64, 162);

    ctx.fillStyle = '#6f6559';
    ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`ПАРТИЯ 042 · pH ${meta.ph} · ${meta.volume}`, 64, 212);

    // Vertical divider
    ctx.strokeStyle = meta.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(526, 48);
    ctx.lineTo(526, VH - 48);
    ctx.stroke();

    // Right zone: Le Labo stamp
    ctx.fillStyle = '#6f6559';
    ctx.font = '500 19px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('ДЛЯ:', 566, 98);

    ctx.fillStyle = '#1b1916';
    ctx.font = '600 42px "Cormorant Garamond", "Noto Serif", Georgia, serif';
    ctx.fillText(cleanRec, 646, 100);

    ctx.fillStyle = '#6f6559';
    ctx.font = '500 19px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('ДАТА:', 566, 162);

    ctx.fillStyle = '#2d2822';
    ctx.font = '500 23px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(cleanDate, 646, 162);

    ctx.fillStyle = '#6f6559';
    ctx.font = '500 17px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('АЛМАТЫ · СВЕЖАЯ СБОРКА', 566, 212);

    ctx.restore();
    texture.needsUpdate = true;
  }

  function drawOne(entry, id) {
    const { ctx, texture, meta } = entry;
    const cleanRec = (custom.recipient || '').trim().slice(0, 22) || 'ДЛЯ ВАС';
    const cleanDate = (custom.date || '').trim().slice(0, 26) || '15.12 · Алматы';

    if (id === 'cream-03') {
      drawWideCreamLabel(ctx, texture, meta, cleanRec, cleanDate);
      return;
    }

    // Compensate gentle cylindrical arc aspect (~1.38 for serum-01, ~1.12 for essence-02)
    const arcScale = id === 'serum-01' ? 1.32 : 1.12;
    const W = 1024;
    const H = Math.round(1024 / arcScale);

    ctx.save();
    ctx.scale(1, 1024 / H);

    // Warm cotton paper base
    ctx.fillStyle = '#ece3d2';
    ctx.fillRect(0, 0, W, H);

    // Subtle paper fiber & cotton grain
    for (let i = 0; i < 2200; i++) {
      const x = (i * 397.3) % W;
      const y = (i * 613.7) % H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 96, 78, 0.04)' : 'rgba(255, 252, 244, 0.065)';
      ctx.fillRect(x, y, 2.5, 2.0);
    }

    // Subtle warm paper edge vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.24, W * 0.5, H * 0.5, W * 0.68);
    vig.addColorStop(0, 'rgba(236, 227, 210, 0)');
    vig.addColorStop(1, 'rgba(176, 158, 130, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Outer & inner editorial ink frames
    ctx.strokeStyle = 'rgba(27, 25, 22, 0.82)';
    ctx.lineWidth = 4;
    ctx.strokeRect(44, 36, W - 88, H - 72);

    ctx.strokeStyle = 'rgba(27, 25, 22, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 52, W - 124, H - 104);

    // Top batch metadata bar
    ctx.fillStyle = '#4e463d';
    ctx.textAlign = 'left';
    ctx.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('ПАРТИЯ 042', 96, 108);

    ctx.textAlign = 'right';
    ctx.fillText(`pH ${meta.ph}`, W - 96, 108);

    ctx.strokeStyle = 'rgba(27, 25, 22, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, 132);
    ctx.lineTo(W - 96, 132);
    ctx.stroke();

    // Brand serif wordmark
    ctx.fillStyle = '#1b1916';
    ctx.textAlign = 'center';
    ctx.font = '500 104px "Cormorant Garamond", "Noto Serif", Georgia, serif';
    ctx.fillText('SÉRUM', W * 0.5, Math.round(H * 0.31));

    // Formula index & title
    ctx.fillStyle = '#1b1916';
    ctx.font = '600 36px "Cormorant Garamond", "Noto Serif", Georgia, serif';
    ctx.fillText(`ФОРМУЛА № ${meta.num}  ·  ${meta.title.toUpperCase()}`, W * 0.5, Math.round(H * 0.40));

    // Accent divider
    ctx.strokeStyle = meta.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 120, Math.round(H * 0.45));
    ctx.lineTo(W * 0.5 + 120, Math.round(H * 0.45));
    ctx.stroke();

    // Actives subtitle
    ctx.fillStyle = '#3d362e';
    ctx.font = '500 26px "Manrope", "Inter", system-ui, sans-serif';
    ctx.fillText(meta.subtitle.toUpperCase(), W * 0.5, Math.round(H * 0.52));

    // Middle divider
    const divY = Math.round(H * 0.58);
    ctx.strokeStyle = 'rgba(27, 25, 22, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, divY);
    ctx.lineTo(W - 96, divY);
    ctx.stroke();

    // Le Labo personalized apothecary stamp block
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6f6559';
    ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('ДЛЯ:', 96, Math.round(H * 0.67));

    ctx.fillStyle = '#1b1916';
    ctx.font = '600 44px "Cormorant Garamond", "Noto Serif", Georgia, serif';
    ctx.fillText(cleanRec, 204, Math.round(H * 0.675));

    ctx.fillStyle = '#6f6559';
    ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('ДАТА:', 96, Math.round(H * 0.76));

    ctx.fillStyle = '#2d2822';
    ctx.font = '500 27px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(cleanDate, 204, Math.round(H * 0.76));

    // Bottom apothecary ledger line
    const footDivY = Math.round(H * 0.83);
    ctx.strokeStyle = 'rgba(27, 25, 22, 0.22)';
    ctx.beginPath();
    ctx.moveTo(96, footDivY);
    ctx.lineTo(W - 96, footDivY);
    ctx.stroke();

    ctx.fillStyle = '#4e463d';
    ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(meta.volume, 96, Math.round(H * 0.90));

    ctx.textAlign = 'right';
    ctx.fillText('АТELIER · АЛМАТЫ', W - 96, Math.round(H * 0.90));

    ctx.restore();
    texture.needsUpdate = true;
  }

  function redrawAll() {
    for (const [id, entry] of Object.entries(entries)) {
      drawOne(entry, id);
    }
  }

  redrawAll();

  return {
    getTexture: (id) => entries[id]?.texture || entries['serum-01'].texture,
    update({ recipient, date } = {}) {
      if (typeof recipient === 'string') custom.recipient = recipient;
      if (typeof date === 'string') custom.date = date;
      redrawAll();
    },
    getState: () => ({ ...custom }),
  };
}

/**
 * Compute clean, deterministic, right-side-up, non-mirrored cylindrical UVs
 * on `label_wrap` geometry facing +Z, regardless of Sculta's native unwrap.
 */
function applyDeterministicLabelUVs(geometry) {
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  if (!pos) return;

  let minY = Infinity;
  let maxY = -Infinity;
  let avgX = 0;
  let avgZ = 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    avgX += x;
    avgZ += z;
  }
  avgX /= Math.max(1, pos.count);
  avgZ /= Math.max(1, pos.count);

  const centerAngle = Math.atan2(avgX, avgZ);
  let minDelta = Infinity;
  let maxDelta = -Infinity;
  const deltas = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const theta = Math.atan2(x, z);
    // Unwrap relative to front-facing centerAngle into [-PI, PI]
    let d = theta - centerAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    deltas[i] = d;
    if (d < minDelta) minDelta = d;
    if (d > maxDelta) maxDelta = d;
  }

  const spanTheta = Math.max(1e-4, maxDelta - minDelta);
  const spanY = Math.max(1e-5, maxY - minY);
  const isFullWrap = spanTheta > Math.PI * 1.75;

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Check if vertex belongs to the inner/back face of the solid label shell
    let isOutward = true;
    if (norm) {
      const nx = norm.getX(i);
      const nz = norm.getZ(i);
      if (nx * x + nz * z <= 0) {
        isOutward = false;
      }
    }

    if (!isOutward) {
      // Pure warm cotton paper margin (no mirrored ink on inner/back side)
      uvs[i * 2] = 0.02;
      uvs[i * 2 + 1] = 0.02;
      continue;
    }

    let u;
    if (isFullWrap) {
      // Map front +-80 deg arc to [0..1] clamped so cotton paper covers the back
      const theta = Math.atan2(x, z);
      u = clamp(0.5 + theta / (Math.PI * 0.88), 0.01, 0.99);
    } else {
      u = (deltas[i] - minDelta) / spanTheta;
    }
    const v = (y - minY) / spanY;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/* =====================================================================
   3. STUDIO PBR MATERIAL PIPELINE FOR SCULTA .GLB MESHES
   ===================================================================== */
function createMaterialSet(productId, labelManager, basaltTextures) {
  const labelTex = labelManager.getTexture(productId);

  const glassConfigs = {
    'serum-01': {
      color: 0x6e3d18,
      transmission: 0.78,
      thickness: 0.45,
      attenuationColor: new THREE.Color(0xb96c22),
      attenuationDistance: 0.85,
      ior: 1.52,
      roughness: 0.09,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.8,
    },
    'essence-02': {
      color: 0x5c7258,
      transmission: 0.68,
      thickness: 0.42,
      attenuationColor: new THREE.Color(0x7b9276),
      attenuationDistance: 0.9,
      ior: 1.5,
      roughness: 0.24,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.65,
    },
    'cream-03': {
      color: 0x453b31,
      transmission: 0.65,
      thickness: 0.44,
      attenuationColor: new THREE.Color(0x6e5945),
      attenuationDistance: 0.85,
      ior: 1.52,
      roughness: 0.14,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.75,
    },
  };

  const gCfg = glassConfigs[productId] || glassConfigs['serum-01'];

  const glassNormal = new THREE.MeshPhysicalMaterial({
    ...gCfg,
    metalness: 0.0,
  });

  const glassXRay = new THREE.MeshPhysicalMaterial({
    color: gCfg.color,
    roughness: 0.16,
    metalness: 0.0,
    transparent: true,
    opacity: 0.16,
    clearcoat: 0.9,
    depthWrite: false,
    envMapIntensity: 1.35,
  });

  const labelNormal = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const labelXRay = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.86,
    metalness: 0.0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const amberLiquid = new THREE.MeshPhysicalMaterial({
    color: 0xd99b3c,
    emissive: new THREE.Color(0x4a2906),
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  });

  const sageLiquid = new THREE.MeshPhysicalMaterial({
    color: 0x7b9276,
    emissive: new THREE.Color(0x1f301c),
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });

  const creamMass = new THREE.MeshPhysicalMaterial({
    color: 0xefe5d4,
    roughness: 0.45,
    metalness: 0.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.9,
  });

  const anodizedObsidian = new THREE.MeshStandardMaterial({
    color: 0x1c1a18,
    metalness: 0.62,
    roughness: 0.34,
    envMapIntensity: 1.35,
  });

  const brassRing = new THREE.MeshStandardMaterial({
    color: 0xc89e56,
    metalness: 0.92,
    roughness: 0.24,
    envMapIntensity: 1.55,
  });

  const rubberBulb = new THREE.MeshStandardMaterial({
    color: 0x151413,
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.85,
  });

  const borosilicate = new THREE.MeshPhysicalMaterial({
    color: 0xfefaf2,
    transmission: 0.88,
    roughness: 0.06,
    ior: 1.47,
    opacity: 0.55,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.5,
  });

  const basalt = new THREE.MeshStandardMaterial({
    color: 0x221e1a,
    map: basaltTextures.map,
    bumpMap: basaltTextures.bumpMap,
    bumpScale: 0.015,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.85,
  });

  return {
    glassNormal,
    glassXRay,
    labelNormal,
    labelXRay,
    amberLiquid,
    sageLiquid,
    creamMass,
    anodizedObsidian,
    brassRing,
    rubberBulb,
    borosilicate,
    basalt,
  };
}

function assignMeshMaterials(root, productId, mats) {
  const parts = {};
  const glassMeshes = [];
  const labelMeshes = [];

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = obj.name || '';
    parts[name] = obj;
    obj.castShadow = true;
    obj.receiveShadow = true;

    if (name === 'glass_body' || name === 'neck_threads') {
      obj.material = mats.glassNormal;
      obj.renderOrder = 3;
      glassMeshes.push(obj);
    } else if (name === 'label_wrap') {
      applyDeterministicLabelUVs(obj.geometry);
      obj.material = mats.labelNormal;
      obj.renderOrder = 4;
      labelMeshes.push(obj);
    } else if (name === 'serum_liquid' || name === 'pipette_liquid' || name === 'hanging_drop') {
      obj.material = mats.amberLiquid;
      obj.renderOrder = 1;
    } else if (name === 'essence_liquid') {
      obj.material = mats.sageLiquid;
      obj.renderOrder = 1;
    } else if (name === 'cream_mass') {
      obj.material = mats.creamMass;
      obj.renderOrder = 1;
    } else if (
      name === 'collar_knurled' ||
      name === 'lid_outer' ||
      name === 'pump_head' ||
      name === 'pump_nozzle' ||
      name === 'pump_actuator' ||
      name === 'inner_liner'
    ) {
      obj.material = mats.anodizedObsidian;
    } else if (name === 'brass_ring') {
      obj.material = mats.brassRing;
    } else if (name === 'rubber_bulb') {
      obj.material = mats.rubberBulb;
    } else if (name === 'pipette_stem' || name === 'dip_tube') {
      obj.material = mats.borosilicate;
      obj.renderOrder = 2;
    } else if (name === 'plinth_stone' || name === 'plinth_well') {
      obj.material = mats.basalt;
      obj.receiveShadow = true;
      obj.castShadow = true;
    } else {
      obj.material = mats.anodizedObsidian;
    }
  });

  return { parts, glassMeshes, labelMeshes };
}

/* =====================================================================
   4. NORMALIZATION, EXPLODE & STUDIO LIGHTING RIGS
   ===================================================================== */
function normalizeModelRoot(gltfScene, scaleFactor = 26.0, alignTopToZero = false) {
  const wrapper = new THREE.Group();
  const inner = gltfScene.clone(true);
  inner.scale.setScalar(scaleFactor);
  inner.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());

  inner.position.x -= center.x;
  inner.position.z -= center.z;
  inner.position.y -= alignTopToZero ? box.max.y : box.min.y;
  inner.updateMatrixWorld(true);

  wrapper.add(inner);

  const normBox = new THREE.Box3().setFromObject(wrapper);
  return { wrapper, inner, box: normBox };
}

function getExplodeOffsets(productId) {
  // Coordinates are inside `inner` (meter space before 26.0x root scale)
  if (productId === 'serum-01') {
    return {
      rubber_bulb: { y: 0.044, twist: 3.0 },
      collar_knurled: { y: 0.028, twist: 3.0 },
      brass_ring: { y: 0.020, twist: 2.0 },
      pipette_stem: { y: 0.014, twist: 3.0 },
      pipette_liquid: { y: 0.014, twist: 3.0 },
      hanging_drop: { y: 0.012, twist: 3.0 },
      neck_threads: { y: 0.006, twist: 0 },
      label_wrap: { y: 0.0, z: 0.011, twist: 0 },
      serum_liquid: { y: -0.008, twist: 0 },
      glass_body: { y: -0.016, twist: 0 },
    };
  }
  if (productId === 'essence-02') {
    return {
      pump_head: { y: 0.044, twist: 0 },
      pump_nozzle: { y: 0.044, twist: 0 },
      pump_actuator: { y: 0.044, twist: 0 },
      collar_knurled: { y: 0.028, twist: 2.5 },
      brass_ring: { y: 0.018, twist: 2.0 },
      dip_tube: { y: 0.012, twist: 0 },
      neck_threads: { y: 0.006, twist: 0 },
      label_wrap: { y: 0.0, z: 0.011, twist: 0 },
      essence_liquid: { y: -0.008, twist: 0 },
      glass_body: { y: -0.016, twist: 0 },
    };
  }
  return {
    lid_outer: { y: 0.036, twist: 2.5 },
    brass_ring: { y: 0.024, twist: 2.0 },
    inner_liner: { y: 0.015, twist: 0 },
    neck_threads: { y: 0.007, twist: 0 },
    label_wrap: { y: 0.0, z: 0.012, twist: 0 },
    cream_mass: { y: -0.005, twist: 0 },
    glass_body: { y: -0.014, twist: 0 },
  };
}

function createStudioLights(scene, { shadow = false } = {}) {
  const hemi = new THREE.HemisphereLight(0xf6ead6, 0x16120f, 0.75);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff1dc, 2.55);
  key.position.set(-3.8, 5.4, 4.2);
  if (shadow) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1.0;
    key.shadow.camera.far = 16.0;
    key.shadow.camera.left = -3.2;
    key.shadow.camera.right = 3.2;
    key.shadow.camera.top = 4.2;
    key.shadow.camera.bottom = -2.2;
    key.shadow.bias = -0.0005;
  }
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xd9b37c, 1.55);
  rim.position.set(4.4, 3.2, -3.6);
  scene.add(rim);

  const sageFill = new THREE.DirectionalLight(0x7b9276, 0.55);
  sageFill.position.set(3.2, -1.5, 3.4);
  scene.add(sageFill);

  const underGlow = new THREE.PointLight(0xc99652, 0.9, 10.0, 1.5);
  underGlow.position.set(0.0, 0.8, 2.6);
  scene.add(underGlow);

  return { hemi, key, rim, sageFill, underGlow };
}

/* =====================================================================
   5. 3D HEXAGONAL CORNEOCYTE LIPID MATRIX BUILDER (JOURNEY + LAB)
   ===================================================================== */
function buildHexagonalBarrierMatrix(centerY = -4.2) {
  const group = new THREE.Group();
  group.position.y = centerY;

  const hexShape = new THREE.Shape();
  const radius = 0.42;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) hexShape.moveTo(x, y);
    else hexShape.lineTo(x, y);
  }
  hexShape.closePath();

  const hexGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.036,
    bevelThickness: 0.036,
  });
  hexGeo.center();

  const cells = [];
  const layers = 3;
  const cols = 6;
  const rows = 4;
  const dx = 0.98;
  const dz = 0.86;
  const dy = 0.68;

  for (let l = 0; l < layers; l++) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = l * rows * cols + r * cols + c;
        const mat = new THREE.MeshPhysicalMaterial({
          color: l === 0 ? 0x5c4631 : l === 1 ? 0x453526 : 0x33271d,
          emissive: new THREE.Color(0x6b4316),
          emissiveIntensity: 0.16,
          roughness: 0.24,
          metalness: 0.06,
          clearcoat: 0.86,
          clearcoatRoughness: 0.16,
          transparent: true,
          opacity: 0.88,
          envMapIntensity: 1.45,
        });
        const mesh = new THREE.Mesh(hexGeo, mat);
        const staggerX = (r % 2) * (dx * 0.5) + (l % 2) * (dx * 0.25);
        const bx = (c - (cols - 1) * 0.5) * dx + staggerX;
        const by = (1 - l) * dy + Math.sin(idx * 1.4) * 0.04;
        const bz = (r - (rows - 1) * 0.5) * dz;

        mesh.position.set(bx, by, bz);
        mesh.rotation.x = Math.PI / 2 + Math.sin(idx * 0.7) * 0.04;
        mesh.rotation.z = Math.cos(idx * 0.9) * 0.05;
        group.add(mesh);

        cells.push({
          mesh,
          mat,
          bx,
          by,
          bz,
          distFromCenter: Math.hypot(bx, bz),
          phase: idx * 0.45,
        });
      }
    }
  }

  // Rising golden niacinamide / squalane micro-spheres
  const sphereGeo = new THREE.SphereGeometry(0.055, 16, 12);
  const sphereMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4c87a,
    emissive: new THREE.Color(0xc98228),
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.6,
  });

  const spheres = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(sphereGeo, sphereMat);
    const s = 0.55 + (i % 5) * 0.26;
    m.scale.setScalar(s);
    const bx = (((i * 1.73) % 5.2) - 2.6);
    const by = (((i * 2.17) % 2.4) - 1.2);
    const bz = (((i * 1.41) % 3.4) - 1.7);
    m.position.set(bx, by, bz);
    group.add(m);
    spheres.push({
      mesh: m,
      bx,
      by,
      bz,
      speed: 0.34 + (i % 4) * 0.11,
      phase: i * 0.85,
      index: i,
    });
  }

  // Warm amber ceramide wave light
  const waveLight = new THREE.PointLight(0xe5a446, 7.5, 9.5, 1.5);
  waveLight.position.set(0, 0.8, 1.8);
  group.add(waveLight);

  return { group, cells, spheres, sphereMat, waveLight };
}

/* =====================================================================
   6. SHARED ENGINE FACTORY
   ===================================================================== */
export function createSerum3DEngine({ onReady, onError } = {}) {
  let renderer = null;
  let pmrem = null;
  let envRT = null;
  let contextLost = false;
  let ready = false;

  try {
    const offscreen = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({
      canvas: offscreen,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = buildDarkroomEnvironment(pmrem);

    offscreen.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      document.documentElement.classList.add('no-webgl');
    });
    offscreen.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      document.documentElement.classList.remove('no-webgl');
    });
  } catch (err) {
    document.documentElement.classList.add('no-webgl');
    if (typeof onError === 'function') onError(err);
    return {
      available: false,
      readyPromise: Promise.reject(err),
      isReady: () => false,
    };
  }

  const labelManager = createLabelManager();
  const basaltTextures = makeBasaltTextures();
  const causticTexture = makeCausticTexture();

  // Shared adaptive quality state
  const isLowCore = (navigator.hardwareConcurrency || 8) <= 4;
  let adaptiveScale = isLowCore ? 0.85 : 1.0;
  let avgFrameMs = 16;

  // Shared lighting state
  const lightState = {
    preset: 'morning',
    angleDeg: -38,
  };

  // Explode & X-Ray state
  const explodeState = {
    'serum-01': 0,
    'essence-02': 0,
    'cream-03': 0,
    study: 0,
  };
  const xrayState = {
    'serum-01': false,
    'essence-02': false,
    'cream-03': false,
    study: false,
  };

  // Interactive Lab state
  const labParams = {
    depth: 0.4, // 0.0..2.8 mm
    niacinamide: 5.0, // 0..10 %
    squalane: 65, // 0..100 %
    ceramides: 72, // 0..100 %
  };
  let dropImpulseStart = -1;
  let activeStudyProduct = 'serum-01';

  // Loaded model containers
  const gltfAssets = {};
  const productRigs = {};
  const studyRigs = {};
  let journeyWorld = null;
  let labWorld = null;

  const allLightRigs = [];

  function applyLightingToRig(rig) {
    const presets = {
      morning: {
        keyColor: 0xfff2dc,
        keyInt: 2.65,
        rimColor: 0xcfe0cc,
        rimInt: 1.45,
        hemiInt: 0.78,
        exposure: 1.08,
        underInt: 0.9,
      },
      noon: {
        keyColor: 0xfff8ef,
        keyInt: 3.05,
        rimColor: 0xe8dfd0,
        rimInt: 1.32,
        hemiInt: 0.92,
        exposure: 1.14,
        underInt: 0.8,
      },
      dusk: {
        keyColor: 0xffce8a,
        keyInt: 2.45,
        rimColor: 0xc99652,
        rimInt: 1.75,
        hemiInt: 0.62,
        exposure: 1.04,
        underInt: 1.35,
      },
    };
    const p = presets[lightState.preset] || presets.morning;
    const rad = (lightState.angleDeg * Math.PI) / 180;
    const keyR = 5.6;
    const rimR = 5.4;

    rig.key.color.setHex(p.keyColor);
    rig.key.intensity = p.keyInt;
    rig.key.position.set(Math.sin(rad) * keyR, lightState.preset === 'noon' ? 6.8 : 5.2, Math.cos(rad) * keyR);

    rig.rim.color.setHex(p.rimColor);
    rig.rim.intensity = p.rimInt;
    rig.rim.position.set(-Math.sin(rad) * rimR, 3.2, -Math.cos(rad) * rimR);

    rig.hemi.intensity = p.hemiInt;
    rig.underGlow.intensity = p.underInt;
    renderer.toneMappingExposure = p.exposure;
  }

  function refreshAllLights() {
    for (const rig of allLightRigs) {
      applyLightingToRig(rig);
    }
  }

  function applyExplodeAndXRay(rig, explodeAmt, xrayOn) {
    const offsets = getExplodeOffsets(rig.id);
    for (const [name, obj] of Object.entries(rig.parts)) {
      const base = rig.basePositions[name];
      if (!base) continue;
      const spec = offsets[name] || { y: 0, z: 0, twist: 0 };
      obj.position.set(
        base.x,
        base.y + (spec.y || 0) * explodeAmt,
        base.z + (spec.z || 0) * explodeAmt
      );
      obj.rotation.y = (spec.twist || 0) * explodeAmt * Math.PI * 2;
    }

    for (const gm of rig.glassMeshes) {
      gm.material = xrayOn ? rig.mats.glassXRay : rig.mats.glassNormal;
    }
    for (const lm of rig.labelMeshes) {
      lm.material = xrayOn ? rig.mats.labelXRay : rig.mats.labelNormal;
    }
  }

  function createProductRig(id, gltfScene) {
    const scene = new THREE.Scene();
    scene.environment = envRT.texture;
    const lights = createStudioLights(scene, { shadow: false });
    allLightRigs.push(lights);

    const { wrapper, inner, box } = normalizeModelRoot(gltfScene, 26.0, false);
    const mats = createMaterialSet(id, labelManager, basaltTextures);
    const { parts, glassMeshes, labelMeshes } = assignMeshMaterials(inner, id, mats);

    const basePositions = {};
    for (const [name, obj] of Object.entries(parts)) {
      basePositions[name] = obj.position.clone();
    }

    // Center vertically around 0 for crisp camera framing
    const size = box.getSize(new THREE.Vector3());
    const pivot = new THREE.Group();
    wrapper.position.y = -size.y * 0.48;
    pivot.add(wrapper);
    scene.add(pivot);

    // Subtle darkroom floor reflection disc
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 48),
      new THREE.MeshStandardMaterial({
        color: 0x161310,
        roughness: 0.72,
        metalness: 0.08,
        transparent: true,
        opacity: 0.55,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -size.y * 0.48 - 0.01;
    scene.add(floor);

    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
    const baseDist = id === 'cream-03' ? 4.35 : id === 'essence-02' ? 7.6 : 6.3;
    cam.position.set(0, 0.22, baseDist);
    cam.lookAt(0, 0.04, 0);

    return {
      id,
      scene,
      cam,
      pivot,
      wrapper,
      inner,
      parts,
      basePositions,
      glassMeshes,
      labelMeshes,
      mats,
      baseDist,
      height: size.y,
    };
  }

  function buildJourneyWorld() {
    const scene = new THREE.Scene();
    scene.environment = envRT.texture;
    const lights = createStudioLights(scene, { shadow: true });
    allLightRigs.push(lights);

    // Plinth (top aligned to y = 0)
    const plinthNorm = normalizeModelRoot(gltfAssets.plinth, 26.0, true);
    const plinthMats = createMaterialSet('serum-01', labelManager, basaltTextures);
    const plinthInfo = assignMeshMaterials(plinthNorm.inner, 'plinth', plinthMats);
    scene.add(plinthNorm.wrapper);

    // Place bottle cleanly into the recessed Ø40 mm seat (x=-24mm, y=19.8mm)
    // and align pool/ripples into the concave plinth_well basin (x=+32mm, y=18.02mm)
    let wellCenter = new THREE.Vector3(0.832, -0.068, 0.0);
    let bottlePos = new THREE.Vector3(-0.624, -0.0572, 0.0);
    if (plinthInfo.parts.plinth_well) {
      const wb = new THREE.Box3().setFromObject(plinthInfo.parts.plinth_well);
      const wc = wb.getCenter(new THREE.Vector3());
      wellCenter.set(wc.x, wb.min.y + 0.036, wc.z);
    }

    // Serum-01 bottle seated on plinth
    const bottleNorm = normalizeModelRoot(gltfAssets['serum-01'], 26.0, false);
    const bottleMats = createMaterialSet('serum-01', labelManager, basaltTextures);
    const bottleInfo = assignMeshMaterials(bottleNorm.inner, 'serum-01', bottleMats);
    bottleNorm.wrapper.position.copy(bottlePos);
    scene.add(bottleNorm.wrapper);

    // Cap & Pipette assembly extracted into a transformable sub-group inside bottle inner
    const capGroup = new THREE.Group();
    const capPartNames = ['collar_knurled', 'brass_ring', 'rubber_bulb', 'pipette_stem', 'pipette_liquid', 'hanging_drop'];
    const capBaseWorld = {};
    for (const name of capPartNames) {
      const m = bottleInfo.parts[name];
      if (m) {
        capBaseWorld[name] = m.position.clone();
        capGroup.add(m);
      }
    }
    bottleNorm.inner.add(capGroup);

    // Animated golden caustic disc on plinth surface
    const causticMat = new THREE.MeshBasicMaterial({
      map: causticTexture,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const causticDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), causticMat);
    causticDisc.rotation.x = -Math.PI / 2;
    causticDisc.position.set(bottlePos.x + 0.32, 0.006, bottlePos.z + 0.16);
    scene.add(causticDisc);

    // Serum pool & concentric ripples inside plinth_well (radius ~0.44)
    const pool = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 36, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0xd99b3c,
        emissive: new THREE.Color(0x4a2906),
        emissiveIntensity: 0.42,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.92,
        envMapIntensity: 1.6,
      })
    );
    pool.scale.set(1.0, 0.22, 1.0);
    pool.position.set(wellCenter.x, wellCenter.y + 0.012, wellCenter.z);
    scene.add(pool);

    const ripples = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xf4c271,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.007, 10, 48), rMat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.set(wellCenter.x, wellCenter.y + 0.036, wellCenter.z);
      scene.add(rMesh);
      ripples.push({ mesh: rMesh, mat: rMat, offset: i / 3 });
    }

    // Separate free-falling golden droplet for the well plunge
    const fallingDrop = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 24, 18),
      bottleMats.amberLiquid
    );
    fallingDrop.visible = false;
    scene.add(fallingDrop);

    // Subterranean 3D Hexagonal Corneocyte Lipid Matrix directly under well
    const barrier = buildHexagonalBarrierMatrix(-4.2);
    barrier.group.position.x = wellCenter.x;
    barrier.group.position.z = wellCenter.z;
    scene.add(barrier.group);

    // Golden transitional liquid tunnel particles linking plinth_well (y~0) to barrier (y~-4.2)
    const tunnelSpheres = [];
    const tGeo = new THREE.SphereGeometry(0.042, 12, 10);
    const tMat = bottleMats.amberLiquid;
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(tGeo, tMat);
      const a = i * 1.1;
      const rad = 0.14 + (i % 4) * 0.12;
      m.position.set(
        wellCenter.x + Math.cos(a) * rad,
        -0.45 - (i / 18) * 3.0,
        wellCenter.z + Math.sin(a) * rad
      );
      scene.add(m);
      tunnelSpheres.push({ mesh: m, baseY: m.position.y, phase: i * 0.7 });
    }

    const cam = new THREE.PerspectiveCamera(32, 1, 0.08, 50);
    cam.position.set(0, 1.4, 6.2);
    cam.lookAt(0, 0.85, 0);

    return {
      scene,
      cam,
      lights,
      plinthNorm,
      bottleNorm,
      bottleInfo,
      bottlePos,
      wellCenter,
      capGroup,
      causticDisc,
      causticMat,
      pool,
      ripples,
      fallingDrop,
      barrier,
      tunnelSpheres,
    };
  }

  function buildLabWorld() {
    const scene = new THREE.Scene();
    scene.environment = envRT.texture;
    const lights = createStudioLights(scene, { shadow: true });
    allLightRigs.push(lights);

    const plinthNorm = normalizeModelRoot(gltfAssets.plinth, 26.0, true);
    const plinthMats = createMaterialSet('serum-01', labelManager, basaltTextures);
    const plinthInfo = assignMeshMaterials(plinthNorm.inner, 'plinth', plinthMats);
    scene.add(plinthNorm.wrapper);

    let wellCenter = new THREE.Vector3(0.0, -0.068, 0.0);
    if (plinthInfo.parts.plinth_well) {
      const wb = new THREE.Box3().setFromObject(plinthInfo.parts.plinth_well);
      const wc = wb.getCenter(new THREE.Vector3());
      plinthNorm.wrapper.position.set(-wc.x, 0, -wc.z);
      wellCenter.set(0, wb.min.y + 0.036, 0);
    }

    // Hovering Sculta pipette assembly above well (preserve inner transform/scale)
    const pipClone = gltfAssets['serum-01'].clone(true);
    const pipNorm = normalizeModelRoot(pipClone, 26.0, false);
    const pipMats = createMaterialSet('serum-01', labelManager, basaltTextures);
    const pipInfo = assignMeshMaterials(pipNorm.inner, 'serum-01', pipMats);

    const keepSet = new Set(['collar_knurled', 'brass_ring', 'rubber_bulb', 'pipette_stem', 'pipette_liquid', 'hanging_drop']);
    for (const [name, obj] of Object.entries(pipInfo.parts)) {
      if (!keepSet.has(name)) {
        obj.visible = false;
      }
    }
    const dropperGroup = new THREE.Group();
    dropperGroup.add(pipNorm.wrapper);
    // Pipette tip sits at y ~ 0.30 in bottle coords; lift so tip hovers at y ~ 0.90 above well
    dropperGroup.position.set(0, 0.60, 0);
    scene.add(dropperGroup);

    const pool = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 36, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0xd99b3c,
        emissive: new THREE.Color(0x4a2906),
        emissiveIntensity: 0.45,
        roughness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.94,
        envMapIntensity: 1.65,
      })
    );
    pool.scale.set(1.0, 0.22, 1.0);
    pool.position.set(0, wellCenter.y + 0.012, 0);
    scene.add(pool);

    const ripples = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xf6ca7a,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.008, 10, 48), rMat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.set(0, wellCenter.y + 0.036, 0);
      scene.add(rMesh);
      ripples.push({ mesh: rMesh, mat: rMat, offset: i / 3 });
    }

    const dropMesh = new THREE.Mesh(new THREE.SphereGeometry(0.072, 24, 18), pipMats.amberLiquid);
    scene.add(dropMesh);

    const barrier = buildHexagonalBarrierMatrix(-3.2);
    scene.add(barrier.group);

    const cam = new THREE.PerspectiveCamera(34, 1, 0.08, 45);
    cam.position.set(0, 1.15, 4.1);
    cam.lookAt(0, 0.25, 0);

    return {
      scene,
      cam,
      lights,
      dropperGroup,
      pool,
      ripples,
      dropMesh,
      barrier,
      pipMats,
    };
  }

  /* =====================================================================
     7. ASYNC .GLB LOAD + GPU WARMUP
     ===================================================================== */
  const loader = new GLTFLoader();

  function loadGLB(url) {
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => reject(new Error(`Failed to load ${url}: ${err?.message || err}`))
      );
    });
  }

  const readyPromise = Promise.all([
    loadGLB(MODEL_URLS['serum-01']),
    loadGLB(MODEL_URLS['essence-02']),
    loadGLB(MODEL_URLS['cream-03']),
    loadGLB(MODEL_URLS.plinth),
  ])
    .then(([serum, essence, cream, plinth]) => {
      gltfAssets['serum-01'] = serum;
      gltfAssets['essence-02'] = essence;
      gltfAssets['cream-03'] = cream;
      gltfAssets.plinth = plinth;

      for (const id of ['serum-01', 'essence-02', 'cream-03']) {
        productRigs[id] = createProductRig(id, gltfAssets[id]);
        studyRigs[id] = createProductRig(id, gltfAssets[id]);
      }

      journeyWorld = buildJourneyWorld();
      labWorld = buildLabWorld();
      refreshAllLights();

      // Pre-compile shaders cleanly to avoid first-scroll stutter
      renderer.setSize(64, 64, false);
      renderer.compile(journeyWorld.scene, journeyWorld.cam);
      renderer.compile(labWorld.scene, labWorld.cam);
      for (const id of ['serum-01', 'essence-02', 'cream-03']) {
        renderer.compile(productRigs[id].scene, productRigs[id].cam);
      }

      ready = true;
      if (typeof onReady === 'function') onReady();
      return true;
    })
    .catch((err) => {
      console.error('[serum-3d] Engine initialization failed:', err);
      if (typeof onError === 'function') onError(err);
      throw err;
    });

  /* =====================================================================
     8. OFFSCREEN WEBGL -> TARGET 2D CANVAS BLIT + ADAPTIVE QUALITY
     ===================================================================== */
  function getTargetCtx(canvas, baseMaxDim) {
    if (!canvas) return null;
    const cw = canvas.clientWidth || canvas.width || 1;
    const ch = canvas.clientHeight || canvas.height || 1;
    const maxDim = Math.round(baseMaxDim * adaptiveScale);
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const scale = Math.min(dpr, maxDim / Math.max(cw, ch));
    const tw = Math.max(2, Math.round(cw * scale));
    const th = Math.max(2, Math.round(ch * scale));
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    return { ctx: canvas.getContext('2d', { alpha: true }), tw, th };
  }

  const _sizeVec = new THREE.Vector2();
  const _dropWorldPos = new THREE.Vector3();
  function renderToTarget(scene, cam, targetCanvas, baseMaxDim = 1080) {
    if (!renderer || contextLost || !ready) return;
    const target = getTargetCtx(targetCanvas, baseMaxDim);
    if (!target) return;
    const { ctx, tw, th } = target;

    const t0 = performance.now();
    renderer.getSize(_sizeVec);
    if (_sizeVec.x !== tw || _sizeVec.y !== th) {
      renderer.setPixelRatio(1);
      renderer.setSize(tw, th, false);
    }

    const aspect = tw / Math.max(1, th);
    if (Math.abs(cam.aspect - aspect) > 1e-4) {
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }

    renderer.render(scene, cam);
    ctx.clearRect(0, 0, tw, th);
    ctx.drawImage(renderer.domElement, 0, 0, tw, th);

    // Gentle adaptive scaling if device consistently drops below ~35 fps
    const dt = performance.now() - t0;
    avgFrameMs = avgFrameMs * 0.9 + dt * 0.1;
    if (avgFrameMs > 28 && adaptiveScale > 0.72) {
      adaptiveScale = Math.max(0.72, adaptiveScale - 0.03);
    } else if (avgFrameMs < 14 && adaptiveScale < 1.0) {
      adaptiveScale = Math.min(1.0, adaptiveScale + 0.01);
    }
  }

  /* =====================================================================
     9. PUBLIC API METHODS
     ===================================================================== */
  function renderJourney(canvas, t = 0, progress = 0, ptrX = 0.5, ptrY = 0.5) {
    if (!ready || !journeyWorld || !canvas || contextLost) return;

    const j = journeyWorld;
    const p = clamp(progress, 0, 1);
    const isDesktop = (canvas.clientWidth || canvas.width || 1) / Math.max(1, canvas.clientHeight || canvas.height || 1) > 1.05;

    // 0.00..0.28: Orbit bottle on plinth; caustics shimmer
    // 0.28..0.58: Unscrew cap (3.5 * 2PI), lift & move over plinth_well, drop falls & ripples
    // 0.58..0.82: Camera plunges down through golden pool into 3D Hexagonal Corneocyte Matrix
    // 0.82..1.00: Warm amber ceramide wave sweeps through hexagonal barrier

    const orbitU = smoothstep(0.0, 0.26, p);
    const unscrewU = smoothstep(0.24, 0.36, p);
    const moveOverU = smoothstep(0.32, 0.41, p);
    const dropU = smoothstep(0.40, 0.57, p);
    const plungeU = smoothstep(0.58, 0.82, p);
    const waveU = smoothstep(0.80, 1.0, p);

    // Subtle idle turntable + user pointer parallax
    const bottleIdleRot = -0.22 + orbitU * 0.45 + (ptrX - 0.5) * 0.22 + Math.sin(t * 0.00045) * 0.04;
    j.bottleNorm.wrapper.rotation.y = bottleIdleRot;

    // Physical cap unscrew (3.5 rotations) + lift clear of neck + move over plinth_well
    const capTwist = unscrewU * 3.5 * Math.PI * 2;
    const liftY = unscrewU * 0.082 - moveOverU * 0.050; // peaks at +82mm to clear neck, settles at +32mm over well
    const invScale = 1 / 26.0;
    const targetOffsetLocal = new THREE.Vector3(
      (j.wellCenter.x - j.bottlePos.x) * invScale,
      0,
      (j.wellCenter.z - j.bottlePos.z) * invScale
    );
    // Counter-rotate offset into bottle local space
    targetOffsetLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), -bottleIdleRot);

    j.capGroup.position.set(
      targetOffsetLocal.x * moveOverU,
      liftY,
      targetOffsetLocal.z * moveOverU
    );
    j.capGroup.rotation.y = capTwist;

    // Hanging drop swells then detaches into fallingDrop
    const hangingDrop = j.bottleInfo.parts.hanging_drop;
    let dropStartY = 1.08;
    if (hangingDrop) {
      const swell = 1.0 + smoothstep(0.36, 0.42, p) * 0.65;
      hangingDrop.scale.setScalar(swell);
      j.scene.updateMatrixWorld(true);
      hangingDrop.getWorldPosition(_dropWorldPos);
      dropStartY = _dropWorldPos.y + (0.0095 * 26.0);
      hangingDrop.visible = dropU < 0.14;
    }

    if (dropU > 0.12 && dropU < 0.96) {
      const fallT = clamp((dropU - 0.12) / 0.78, 0, 1);
      j.fallingDrop.visible = true;
      j.fallingDrop.position.set(
        j.wellCenter.x,
        lerp(dropStartY, j.wellCenter.y + 0.015, fallT * fallT),
        j.wellCenter.z
      );
      j.fallingDrop.scale.set(1 - fallT * 0.16, 1 + fallT * 0.35, 1 - fallT * 0.16);
    } else {
      j.fallingDrop.visible = false;
    }

    // Well ripples & pool wobble
    const impactFlash = dropU > 0.82 ? Math.sin((dropU - 0.82) * 32) * Math.exp(-(dropU - 0.82) * 8) * 0.08 : 0;
    const poolScale = 1 + moveOverU * 0.14 + impactFlash;
    j.pool.scale.set(poolScale, 0.24 - impactFlash * 0.2, poolScale);

    for (const r of j.ripples) {
      const rw = (t * 0.00035 + r.offset) % 1;
      const sc = 0.7 + rw * 1.55;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = Math.sin(rw * Math.PI) * (0.22 + moveOverU * 0.48);
    }

    // Caustic disc reacts to lightAngle + time
    const rad = (lightState.angleDeg * Math.PI) / 180;
    j.causticDisc.position.x = j.bottlePos.x - Math.sin(rad) * 0.45;
    j.causticDisc.position.z = j.bottlePos.z - Math.cos(rad) * 0.35;
    j.causticDisc.rotation.z = t * 0.00018 + rad;
    j.causticMat.opacity = (0.58 + Math.sin(t * 0.0012) * 0.12) * (1 - plungeU * 0.85);

    // 3D Hexagonal Corneocyte Matrix animation & ceramide sweep
    const waveR = waveU * 4.5 + Math.sin(t * 0.0005) * 0.6;
    const wavePos = Math.sin(t * 0.00055) * 2.8;
    j.barrier.waveLight.position.set(wavePos * (1 - waveU * 0.4), 1.0, 1.8);
    j.barrier.waveLight.intensity = 4.5 + waveU * 8.5;

    for (const c of j.barrier.cells) {
      c.mesh.position.y = c.by + Math.sin(t * 0.0007 + c.phase) * 0.035;
      const dist = waveU > 0.02 ? Math.abs(c.distFromCenter - waveR * 0.75) : Math.abs(c.bx - wavePos);
      const glow = clamp(1 - dist * 0.55, 0, 1) * (0.28 + waveU * 0.95);
      c.mat.emissiveIntensity = 0.14 + glow * 0.72;
    }

    for (const s of j.barrier.spheres) {
      const y = (((s.by + 1.2 + t * 0.0009 * s.speed) % 2.4) - 1.2);
      s.mesh.position.y = y;
      s.mesh.position.x = s.bx + Math.sin(t * 0.0008 + s.phase) * 0.09;
    }

    // Unified single-world camera path (no crossfade cuts!)
    // Desktop Chapter 01 copy is on left -> frame bottle+plinth right with generous top/bottom margin
    // Mobile Chapter 01 card sits at bottom -> frame bottle+plinth cleanly in upper half
    const camPosHero = isDesktop
      ? new THREE.Vector3(-0.62, 1.62 + (ptrY - 0.5) * 0.22, 7.45 - orbitU * 0.75)
      : new THREE.Vector3(-0.18, 1.35 + (ptrY - 0.5) * 0.18, 10.6 - orbitU * 1.1);
    const camLookHero = isDesktop
      ? new THREE.Vector3(-0.74, 1.24, 0.0)
      : new THREE.Vector3(-0.18, 0.35, 0.0);

    // Chapter 02 copy is on right -> frame bottle neck + lifted pipette + falling droplet + well on left
    const camPosWell = isDesktop
      ? new THREE.Vector3(1.12, 2.15, 7.55)
      : new THREE.Vector3(0.18, 1.95, 9.8);
    const camLookWell = isDesktop
      ? new THREE.Vector3(0.95, 1.52, 0.0)
      : new THREE.Vector3(0.18, 0.78, 0.0);

    const camPosBarrier = new THREE.Vector3(
      j.wellCenter.x + (ptrX - 0.5) * 0.55,
      -2.45 + (ptrY - 0.5) * 0.35,
      j.wellCenter.z + (isDesktop ? 3.8 : 5.2) - waveU * 0.75
    );
    const camLookBarrier = new THREE.Vector3(j.wellCenter.x, -4.15, j.wellCenter.z);

    const midWeight = smoothstep(0.22, 0.38, p);
    const camPos = camPosHero.clone().lerp(camPosWell, midWeight).lerp(camPosBarrier, plungeU);
    const camLook = camLookHero.clone().lerp(camLookWell, midWeight).lerp(camLookBarrier, plungeU);

    j.cam.position.copy(camPos);
    j.cam.lookAt(camLook);

    renderToTarget(j.scene, j.cam, canvas, 1180);
  }

  function renderProduct(id, canvas, t = 0, dragRotY = 0, dragRotX = 0, ptrX = 0.5, ptrY = 0.5) {
    if (!ready || !canvas || contextLost) return;
    const rig = productRigs[id];
    if (!rig) return;

    const exp = explodeState[id] || 0;
    const xry = !!xrayState[id];
    applyExplodeAndXRay(rig, exp, xry);

    const zoomSlope = id === 'essence-02' ? 4.4 : id === 'cream-03' ? 3.0 : 4.0;
    const lookLift = id === 'cream-03' ? 0.32 : 0.46;
    rig.cam.position.z = rig.baseDist + exp * zoomSlope;
    rig.cam.lookAt(0, 0.04 + exp * lookLift, 0);
    rig.pivot.rotation.y = t * 0.00032 + dragRotY + (ptrX - 0.5) * 0.22;
    rig.pivot.rotation.x = clamp(dragRotX + (ptrY - 0.5) * 0.12 + 0.05, -0.48, 0.48);

    renderToTarget(rig.scene, rig.cam, canvas, 780);
  }

  function renderLab(canvas, t = 0, dragRotY = 0, dragRotX = 0, ptrX = 0.5, ptrY = 0.5) {
    if (!ready || !labWorld || !canvas || contextLost) return;
    const lw = labWorld;

    // Dropper cycle (either triggered impulse or gentle continuous drip)
    let cycle = (t * 0.00045) % 1;
    if (dropImpulseStart >= 0) {
      const elapsed = (performance.now() - dropImpulseStart) * 0.00075;
      if (elapsed < 1.0) {
        cycle = elapsed;
      } else {
        dropImpulseStart = -1;
      }
    }

    const fallU = clamp((cycle - 0.28) / 0.36, 0, 1);
    const swell = smoothstep(0.0, 0.28, cycle);
    lw.dropMesh.visible = fallU < 0.98;
    lw.dropMesh.position.set(0, lerp(0.86, -0.05, fallU * fallU), 0);
    lw.dropMesh.scale.set(
      (0.55 + swell * 0.45) * (1 - fallU * 0.15),
      (0.55 + swell * 0.45) * (1 + fallU * 0.35),
      (0.55 + swell * 0.45) * (1 - fallU * 0.15)
    );

    const impact = clamp((cycle - 0.64) / 0.36, 0, 1);
    const wobble = impact > 0 ? Math.sin(impact * 18) * Math.exp(-impact * 4.5) * 0.09 : 0;
    const sqBoost = labParams.squalane / 100;
    lw.pool.material.clearcoat = 0.4 + sqBoost * 0.6;
    lw.pool.material.roughness = 0.22 - sqBoost * 0.16;
    lw.pool.scale.set(1.05 + wobble, 0.25 - wobble * 0.25, 1.05 + wobble);

    for (const r of lw.ripples) {
      const rw = (t * 0.00038 + r.offset) % 1;
      const sc = 0.65 + rw * 1.5;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = Math.sin(rw * Math.PI) * (0.28 + impact * 0.42);
    }

    lw.dropperGroup.position.y = 0.60 + Math.sin(t * 0.0014) * 0.03;

    // Lab barrier modulation by niacinamide (0..10), squalane (0..100), ceramides (0..100)
    const niaRatio = clamp(labParams.niacinamide / 10, 0, 1);
    const cerRatio = clamp(labParams.ceramides / 100, 0, 1);
    const depthRatio = clamp(labParams.depth / 2.8, 0, 1);

    const waveX = Math.sin(t * 0.0006) * 2.8;
    lw.barrier.waveLight.position.set(waveX, 0.9, 1.8);
    lw.barrier.waveLight.intensity = 3.2 + cerRatio * 9.5;
    lw.barrier.sphereMat.emissiveIntensity = 0.25 + niaRatio * 0.85;

    for (const c of lw.barrier.cells) {
      c.mesh.position.y = c.by + Math.sin(t * 0.00075 + c.phase) * 0.04;
      c.mat.roughness = 0.38 - sqBoost * 0.22;
      const dist = Math.abs(c.bx - waveX);
      const glow = clamp(1 - dist * 0.5, 0, 1) * (0.2 + cerRatio * 0.95);
      c.mat.emissiveIntensity = 0.1 + glow * 0.72;
    }

    const activeSpheres = Math.max(4, Math.round(lw.barrier.spheres.length * (0.15 + niaRatio * 0.85)));
    for (const s of lw.barrier.spheres) {
      s.mesh.visible = s.index < activeSpheres;
      if (s.mesh.visible) {
        const y = (((s.by + 1.2 + t * 0.00095 * s.speed) % 2.4) - 1.2);
        s.mesh.position.y = y;
        s.mesh.position.x = s.bx + Math.sin(t * 0.0008 + s.phase) * 0.09;
      }
    }

    const orbitAngle = dragRotY + (ptrX - 0.5) * 0.35;
    const camY = lerp(1.18, -1.75, depthRatio) + (ptrY - 0.5) * 0.3 + dragRotX * 0.5;
    const camDist = lerp(3.9, 4.4, depthRatio);
    lw.cam.position.set(Math.sin(orbitAngle) * camDist, camY, Math.cos(orbitAngle) * camDist);
    lw.cam.lookAt(0, lerp(0.18, -3.15, depthRatio), 0);

    renderToTarget(lw.scene, lw.cam, canvas, 860);
  }

  function renderStudy(modeOrTab, productId = 'serum-01', canvas, t = 0, dragRotY = 0, dragRotX = 0, ptrX = 0.5, ptrY = 0.5) {
    if (!ready || !canvas || contextLost) return;

    // Support both string tab names ('explode' | 'label' | 'lab') and legacy numeric indices
    if (modeOrTab === 'lab' || modeOrTab === 2) {
      renderLab(canvas, t, dragRotY, dragRotX, ptrX, ptrY);
      return;
    }

    const pid = studyRigs[productId] ? productId : 'serum-01';
    activeStudyProduct = pid;
    const rig = studyRigs[pid];
    const exp = modeOrTab === 'label' ? 0 : explodeState.study || 0;
    const xry = modeOrTab === 'label' ? false : !!xrayState.study;

    applyExplodeAndXRay(rig, exp, xry);

    const zoomSlope = pid === 'essence-02' ? 4.4 : pid === 'cream-03' ? 3.0 : 4.0;
    const lookLift = pid === 'cream-03' ? 0.32 : 0.46;
    rig.cam.position.z = rig.baseDist + exp * zoomSlope;
    rig.cam.lookAt(0, 0.04 + exp * lookLift, 0);
    const baseRot = modeOrTab === 'label' ? 0.05 : 0.18;
    rig.pivot.rotation.y = (modeOrTab === 'label' ? Math.sin(t * 0.0004) * 0.14 : t * 0.00024) + dragRotY + (ptrX - 0.5) * 0.22 - baseRot;
    rig.pivot.rotation.x = clamp(dragRotX + (ptrY - 0.5) * 0.12 + 0.05, -0.45, 0.45);

    renderToTarget(rig.scene, rig.cam, canvas, 860);
  }

  function getCalloutAnchors(key = 'study', canvas = null) {
    if (!ready) return [];
    const rig = key === 'study' ? studyRigs[activeStudyProduct] : productRigs[key];
    if (!rig) return [];

    rig.scene.updateMatrixWorld(true);
    rig.cam.updateMatrixWorld(true);
    if (canvas) {
      const cw = canvas.clientWidth || canvas.width || 1;
      const ch = canvas.clientHeight || canvas.height || 1;
      rig.cam.aspect = cw / Math.max(1, ch);
      rig.cam.updateProjectionMatrix();
    }

    const defs = CALLOUT_SPECS[rig.id] || [];
    const results = [];
    const box = new THREE.Box3();
    const vec = new THREE.Vector3();

    for (const def of defs) {
      const mesh = rig.parts[def.id];
      if (!mesh) continue;
      box.setFromObject(mesh);
      box.getCenter(vec);
      vec.project(rig.cam);

      if (vec.z > 1) continue;
      const x = clamp(vec.x * 0.5 + 0.5, 0.06, 0.94);
      const y = clamp(-vec.y * 0.5 + 0.5, 0.06, 0.94);
      results.push({
        id: def.id,
        label: def.label,
        spec: def.spec,
        x,
        y,
      });
    }
    return results;
  }

  function bakeProductDataURL(id, w = 520, h = 650) {
    if (!ready || !renderer || contextLost) return null;
    const rig = productRigs[id];
    if (!rig) return null;

    const savedRot = rig.pivot.rotation.clone();
    const savedZ = rig.cam.position.z;
    const savedAspect = rig.cam.aspect;

    applyExplodeAndXRay(rig, 0, false);
    rig.pivot.rotation.set(0.06, -0.24, 0);
    rig.cam.position.z = rig.baseDist * 0.96;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Darkroom studio radial backdrop (#211c17 -> #181512 -> #110f0d)
    const bg = ctx.createRadialGradient(w * 0.45, h * 0.38, 18, w * 0.5, h * 0.5, h * 0.74);
    bg.addColorStop(0, '#251f19');
    bg.addColorStop(0.52, '#181512');
    bg.addColorStop(1, '#110f0d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    rig.cam.aspect = w / h;
    rig.cam.updateProjectionMatrix();
    renderer.render(rig.scene, rig.cam);
    ctx.drawImage(renderer.domElement, 0, 0, w, h);

    // Restore live rig transform
    rig.pivot.rotation.copy(savedRot);
    rig.cam.position.z = savedZ;
    rig.cam.aspect = savedAspect;
    rig.cam.updateProjectionMatrix();

    return c.toDataURL('image/png');
  }

  return {
    available: true,
    readyPromise,
    isReady: () => ready,

    renderJourney,
    renderProduct,
    renderStudy,

    setLightPreset(preset) {
      if (preset === 'morning' || preset === 'noon' || preset === 'dusk') {
        lightState.preset = preset;
        refreshAllLights();
      }
    },

    setLightAngle(deg) {
      if (Number.isFinite(Number(deg))) {
        lightState.angleDeg = Number(deg);
        refreshAllLights();
      }
    },

    setExplode(key, amount) {
      const amt = clamp(Number(amount) || 0, 0, 1);
      if (key in explodeState) {
        explodeState[key] = amt;
      }
    },

    setXRay(key, enabled) {
      if (key in xrayState) {
        xrayState[key] = Boolean(enabled);
      }
    },

    getCalloutAnchors,

    setCustomLabel({ recipient, date } = {}) {
      labelManager.update({ recipient, date });
    },

    triggerDrop() {
      dropImpulseStart = performance.now();
    },

    setLabParams({ depth, niacinamide, squalane, ceramides } = {}) {
      if (Number.isFinite(Number(depth))) labParams.depth = clamp(Number(depth), 0, 2.8);
      if (Number.isFinite(Number(niacinamide))) labParams.niacinamide = clamp(Number(niacinamide), 0, 10);
      if (Number.isFinite(Number(squalane))) labParams.squalane = clamp(Number(squalane), 0, 100);
      if (Number.isFinite(Number(ceramides))) labParams.ceramides = clamp(Number(ceramides), 0, 100);
    },

    bakeProductDataURL,
  };
}
