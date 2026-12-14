/**
 * SÉRUM ATELIER — Unified Shared Three.js PBR 3D Engine
 * Single shared offscreen WebGLRenderer blitted to 2D <canvas> targets:
 *   - Guarantees 1 WebGL context across Chrome, Firefox, Safari (macOS + iOS), Edge
 *   - Preserves CSS border-radius clipping & GPU compositing
 *   - Built-in webglcontextlost recovery + fallback snapshot baking
 */

import * as THREE from './vendor/three.module.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (e0, e1, x) => {
  const u = clamp((x - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

/* =====================================================================
   1. PROCEDURAL HIGH-DPI TEXTURES (Labels, Travertine Stone, Shadow)
   ===================================================================== */
function makeLabelTexture(num, subtitle) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Warm cream cotton paper base
  g.fillStyle = '#efe7d8';
  g.fillRect(0, 0, 512, 512);

  // Subtle paper fiber noise
  for (let i = 0; i < 1600; i++) {
    const x = (i * 197.3) % 512;
    const y = (i * 313.7) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(130, 118, 102, 0.035)' : 'rgba(255, 253, 248, 0.06)';
    g.fillRect(x, y, 2, 2);
  }

  // Hairline border
  g.strokeStyle = 'rgba(38, 36, 33, 0.12)';
  g.lineWidth = 2;
  g.strokeRect(26, 26, 460, 460);

  // Brand Serif Wordmark
  g.fillStyle = '#22201d';
  g.textAlign = 'center';
  g.font = '400 56px "Noto Serif", Georgia, serif';
  g.fillText('SÉRUM', 256, 232);

  // Subtle hairline
  g.strokeStyle = 'rgba(181, 146, 104, 0.72)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(206, 268);
  g.lineTo(306, 268);
  g.stroke();

  // Formula index & micro description
  g.fillStyle = '#3f3932';
  g.font = '500 24px "Noto Sans", system-ui, sans-serif';
  g.fillText(`№ ${num}`, 256, 314);

  g.fillStyle = '#62584d';
  g.font = '400 19px "Noto Sans", system-ui, sans-serif';
  g.fillText(subtitle.toUpperCase(), 256, 358);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTravertineTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  const base = g.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, '#dfd3c0');
  base.addColorStop(0.5, '#d4c4ac');
  base.addColorStop(1, '#c4b197');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);

  // Horizontal travertine mineral veining & natural pores
  for (let i = 0; i < 75; i++) {
    const y = (i * 41.7) % 512;
    const h = 2 + (i % 5);
    g.fillStyle = i % 2 === 0 ? 'rgba(176, 158, 134, 0.14)' : 'rgba(252, 248, 240, 0.18)';
    g.fillRect(0, y, 512, h);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 173.1) % 512;
    const y = (i * 289.3) % 512;
    const w = 3 + (i % 10);
    g.fillStyle = 'rgba(128, 112, 92, 0.12)';
    g.fillRect(x, y, w, 1.8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(38, 32, 24, 0.44)');
  grad.addColorStop(0.45, 'rgba(38, 32, 24, 0.18)');
  grad.addColorStop(1, 'rgba(38, 32, 24, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =====================================================================
   2. 3D VESSEL & SCENE BUILDERS
   ===================================================================== */
function addStudioLighting(scene, warmBias = 1.0) {
  const hemi = new THREE.HemisphereLight(0xfff9ef, 0xb8aa96, 1.05 * warmBias);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff4e0, 2.35 * warmBias);
  key.position.set(-4.2, 5.2, 4.6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xdfe8dc, 1.25);
  rim.position.set(4.5, 3.0, -3.5);
  scene.add(rim);

  const bounce = new THREE.PointLight(0xe7cfa8, 0.9, 14);
  bounce.position.set(1.8, -1.6, 3.2);
  scene.add(bounce);
}

function buildSerumBottle({ withPlinth = false } = {}, textures) {
  const root = new THREE.Group();

  // Outer frosted glass apothecary bottle silhouette via LatheGeometry
  const glassPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.76, 0.0),
    new THREE.Vector2(0.84, 0.08),
    new THREE.Vector2(0.84, 1.38),
    new THREE.Vector2(0.80, 1.54),
    new THREE.Vector2(0.56, 1.72),
    new THREE.Vector2(0.32, 1.84),
    new THREE.Vector2(0.32, 2.06),
  ];
  const glassGeo = new THREE.LatheGeometry(glassPts, 48);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f0e4,
    roughness: 0.24,
    metalness: 0.02,
    transparent: true,
    opacity: 0.48,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    ior: 1.5,
    envMapIntensity: 1.35,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  root.add(glassMesh);

  // Inner warm golden-ochre serum liquid
  const liqPts = [
    new THREE.Vector2(0.0, 0.10),
    new THREE.Vector2(0.74, 0.10),
    new THREE.Vector2(0.75, 1.28),
    new THREE.Vector2(0.70, 1.34),
    new THREE.Vector2(0.0, 1.34),
  ];
  const liqGeo = new THREE.LatheGeometry(liqPts, 40);
  const liqMat = new THREE.MeshPhysicalMaterial({
    color: 0xb98642,
    roughness: 0.22,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
    clearcoat: 0.55,
    envMapIntensity: 0.95,
  });
  const liqMesh = new THREE.Mesh(liqGeo, liqMat);
  liqMesh.renderOrder = 1;
  root.add(liqMesh);

  // Inner glass pipette stem visible through serum
  const stemGeo = new THREE.CylinderGeometry(0.065, 0.045, 1.45, 18);
  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.1,
    transparent: true,
    opacity: 0.42,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.position.y = 1.05;
  stemMesh.renderOrder = 2;
  root.add(stemMesh);

  // Curved front cream paper label
  const lblGeo = new THREE.CylinderGeometry(0.848, 0.848, 0.94, 40, 1, true, -0.78, 1.56);
  const lblMat = new THREE.MeshStandardMaterial({
    map: textures.label01,
    roughness: 0.86,
    metalness: 0.0,
  });
  const lblMesh = new THREE.Mesh(lblGeo, lblMat);
  lblMesh.position.y = 0.78;
  lblMesh.renderOrder = 4;
  root.add(lblMesh);

  // Matte charcoal screw collar + dropper bulb
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e1c19,
    roughness: 0.48,
    metalness: 0.08,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x171614,
    roughness: 0.78,
    metalness: 0.02,
  });

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.40, 0.34, 36), darkMat);
  collar.position.y = 2.02;
  root.add(collar);

  const ringLip = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.024, 14, 36), darkMat);
  ringLip.rotation.x = Math.PI / 2;
  ringLip.position.y = 2.18;
  root.add(ringLip);

  const bulbPts = [
    new THREE.Vector2(0.0, 2.18),
    new THREE.Vector2(0.24, 2.18),
    new THREE.Vector2(0.23, 2.48),
    new THREE.Vector2(0.20, 2.74),
    new THREE.Vector2(0.11, 2.86),
    new THREE.Vector2(0.0, 2.88),
  ];
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, 32), rubberMat);
  root.add(bulb);

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false, opacity: 0.75 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  root.add(shadow);

  if (withPlinth) {
    const plinth = new THREE.Mesh(
      new RoundedBoxGeometry(3.2, 0.52, 2.5, 4, 0.06),
      new THREE.MeshStandardMaterial({
        map: textures.travertine,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    plinth.position.y = -0.265;
    root.add(plinth);
  }

  root.position.y = -1.25;
  return root;
}

function buildEssenceBottle(textures) {
  const root = new THREE.Group();

  // Tall slender sage frosted glass bottle
  const glassPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.74, 0.08),
    new THREE.Vector2(0.74, 1.88),
    new THREE.Vector2(0.66, 2.02),
    new THREE.Vector2(0.36, 2.12),
    new THREE.Vector2(0.36, 2.26),
  ];
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(glassPts, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xdbe6d7,
      roughness: 0.26,
      metalness: 0.02,
      transparent: true,
      opacity: 0.54,
      clearcoat: 0.65,
      ior: 1.5,
      envMapIntensity: 1.3,
      depthWrite: false,
    })
  );
  glass.renderOrder = 3;
  root.add(glass);

  // Inner sage botanical essence liquid
  const liqPts = [
    new THREE.Vector2(0.0, 0.10),
    new THREE.Vector2(0.65, 0.10),
    new THREE.Vector2(0.66, 1.72),
    new THREE.Vector2(0.0, 1.72),
  ];
  const liq = new THREE.Mesh(
    new THREE.LatheGeometry(liqPts, 40),
    new THREE.MeshPhysicalMaterial({
      color: 0x7c9277,
      roughness: 0.20,
      transparent: true,
      opacity: 0.86,
      clearcoat: 0.45,
    })
  );
  liq.renderOrder = 1;
  root.add(liq);

  // Curved label 02
  const lbl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.748, 0.748, 1.02, 40, 1, true, -0.78, 1.56),
    new THREE.MeshStandardMaterial({ map: textures.label02, roughness: 0.86 })
  );
  lbl.position.y = 1.02;
  lbl.renderOrder = 4;
  root.add(lbl);

  // Matte charcoal pump collar & actuator nozzle
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1c19, roughness: 0.46, metalness: 0.08 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.39, 0.34, 36), darkMat);
  collar.position.y = 2.34;
  root.add(collar);

  const pumpHead = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.32, 0.56, 4, 0.08), darkMat);
  pumpHead.position.y = 2.66;
  root.add(pumpHead);

  const nozzle = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.11, 0.44, 3, 0.03), darkMat);
  nozzle.position.set(0, 2.70, 0.34);
  root.add(nozzle);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  root.add(shadow);

  root.position.y = -1.3;
  return root;
}

function buildCreamJar(textures) {
  const root = new THREE.Group();

  // Heavy wide clear-frosted glass jar
  const glassPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.98, 0.0),
    new THREE.Vector2(1.08, 0.14),
    new THREE.Vector2(1.08, 1.18),
    new THREE.Vector2(1.04, 1.24),
  ];
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(glassPts, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xf7f3eb,
      roughness: 0.24,
      transparent: true,
      opacity: 0.46,
      clearcoat: 0.72,
      ior: 1.5,
      envMapIntensity: 1.35,
      depthWrite: false,
    })
  );
  glass.renderOrder = 3;
  root.add(glass);

  // Rich warm ivory cream mass inside
  const creamPts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.95, 0.14),
    new THREE.Vector2(0.96, 1.06),
    new THREE.Vector2(0.0, 1.06),
  ];
  const cream = new THREE.Mesh(
    new THREE.LatheGeometry(creamPts, 40),
    new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.56, metalness: 0.0 })
  );
  cream.renderOrder = 1;
  root.add(cream);

  // Curved label 03
  const lbl = new THREE.Mesh(
    new THREE.CylinderGeometry(1.088, 1.088, 0.72, 40, 1, true, -0.72, 1.44),
    new THREE.MeshStandardMaterial({ map: textures.label03, roughness: 0.86 })
  );
  lbl.position.y = 0.62;
  lbl.renderOrder = 4;
  root.add(lbl);

  // Beveled matte charcoal screw lid
  const lidPts = [
    new THREE.Vector2(0.0, 1.20),
    new THREE.Vector2(1.07, 1.20),
    new THREE.Vector2(1.07, 1.58),
    new THREE.Vector2(1.01, 1.64),
    new THREE.Vector2(0.0, 1.64),
  ];
  const lid = new THREE.Mesh(
    new THREE.LatheGeometry(lidPts, 48),
    new THREE.MeshStandardMaterial({ color: 0x1d1b18, roughness: 0.46, metalness: 0.08 })
  );
  root.add(lid);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 3.0),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false, opacity: 0.75 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  root.add(shadow);

  root.position.y = -0.82;
  return root;
}

function buildMacroPipetteScene(textures) {
  const scene = new THREE.Scene();
  addStudioLighting(scene, 1.05);

  const group = new THREE.Group();
  scene.add(group);

  // Warm honed stone dish surface
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.0, 0.24, 64),
    new THREE.MeshStandardMaterial({ map: textures.travertine, roughness: 0.84, metalness: 0.02 })
  );
  dish.position.y = -1.18;
  group.add(dish);

  // Ground contact shadow under serum pool
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.2),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.08, -1.05, 0.08);
  group.add(shadow);

  // Glossy 3D golden serum pool
  const poolGeo = new THREE.SphereGeometry(0.95, 48, 32);
  const poolMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4a664,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.90,
    ior: 1.46,
    envMapIntensity: 1.5,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.scale.set(1.14, 0.34, 1.02);
  pool.position.y = -0.92;
  group.add(pool);

  // 3 refractive 3D ripple toruses expanding over the stone dish
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const ripMat = new THREE.MeshBasicMaterial({
      color: 0xfff8eb,
      transparent: true,
      opacity: 0.45,
    });
    const rip = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.012, 12, 64), ripMat);
    rip.rotation.x = Math.PI / 2;
    rip.position.y = -1.03;
    group.add(rip);
    ripples.push({ mesh: rip, mat: ripMat, offset: i / 3 });
  }

  // Descending 3D glass pipette cone + golden inner serum column
  const pipGroup = new THREE.Group();
  const pipPts = [
    new THREE.Vector2(0.06, 0.0),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.28, 2.8),
  ];
  const pipGlass = new THREE.Mesh(
    new THREE.LatheGeometry(pipPts, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      transparent: true,
      opacity: 0.46,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
      depthWrite: false,
    })
  );
  pipGroup.add(pipGlass);

  const pipCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 2.1, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xc99c5d, roughness: 0.12, transparent: true, opacity: 0.85 })
  );
  pipCore.rotation.x = Math.PI;
  pipCore.position.y = 1.25;
  pipGroup.add(pipCore);

  pipGroup.position.y = 0.55;
  group.add(pipGroup);

  // Falling 3D teardrop sphere
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xdcb06d,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.94,
      envMapIntensity: 1.6,
    })
  );
  group.add(drop);

  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  cam.position.set(0.3, 0.35, 5.4);
  cam.lookAt(0, -0.35, 0);

  return { scene, cam, group, pipGroup, drop, pool, ripples };
}

function buildCellularBarrierScene() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xedd8b4, 0x23241c, 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xf6dfb8, 1.55);
  key.position.set(-4, 5, 5);
  scene.add(key);

  // Traveling absorption wave PointLight
  const waveLight = new THREE.PointLight(0xebbf7e, 6.5, 9.5, 1.6);
  waveLight.position.set(0, 0.2, 2.6);
  scene.add(waveLight);

  const group = new THREE.Group();
  scene.add(group);

  const cellGeo = new THREE.CapsuleGeometry(0.32, 1.08, 12, 24);
  const cells = [];

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const idx = r * 5 + c;
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x9b8a72,
        emissive: 0x5d4424,
        emissiveIntensity: 0.18,
        roughness: 0.26,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        transparent: true,
        opacity: 0.84,
      });
      const mesh = new THREE.Mesh(cellGeo, mat);
      const stagger = (r % 2) * 0.78;
      const bx = (c - 2) * 1.55 + stagger - 0.35;
      const by = (r - 2) * 0.95 + Math.sin(idx * 1.9) * 0.12;
      const bz = ((idx % 3) - 1) * 0.65;
      mesh.position.set(bx, by, bz);
      mesh.rotation.z = Math.PI / 2 + Math.sin(idx * 1.3) * 0.14;
      mesh.rotation.y = Math.cos(idx * 0.9) * 0.22;
      group.add(mesh);
      cells.push({ mesh, mat, bx, by, bz, phase: idx * 0.65 });
    }
  }

  // Rising 3D micro-bubbles
  const bubGeo = new THREE.SphereGeometry(0.08, 18, 14);
  const bubMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff3de,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const bubbles = [];
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(bubGeo, bubMat);
    const s = 0.55 + (i % 5) * 0.32;
    m.scale.setScalar(s);
    const bx = ((i * 1.73) % 7.2) - 3.6;
    const by = ((i * 2.11) % 5.4) - 2.7;
    const bz = ((i * 1.37) % 3.2) - 1.2;
    m.position.set(bx, by, bz);
    group.add(m);
    bubbles.push({ mesh: m, bx, by, bz, speed: 0.28 + (i % 4) * 0.10, phase: i * 0.9 });
  }

  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
  cam.position.set(0, 0, 6.2);

  return { scene, cam, group, waveLight, cells, bubbles };
}

/* =====================================================================
   3. SHARED ENGINE FACTORY
   ===================================================================== */
export function createSerum3DEngine() {
  let renderer = null;
  let pmrem = null;
  let envRT = null;
  let contextLost = false;

  try {
    const testCanvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({
      canvas: testCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);

    testCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      document.documentElement.classList.add('no-webgl');
    });
    testCanvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      document.documentElement.classList.remove('no-webgl');
    });
  } catch (err) {
    document.documentElement.classList.add('no-webgl');
    return { available: false };
  }

  const textures = {
    label01: makeLabelTexture('01', 'Сыворотка'),
    label02: makeLabelTexture('02', 'Эссенция'),
    label03: makeLabelTexture('03', 'Крем'),
    travertine: makeTravertineTexture(),
    shadow: makeContactShadowTexture(),
  };

  // --- Scene 1: Hero 3D Bottle + Plinth ---
  const heroScene = new THREE.Scene();
  heroScene.environment = envRT.texture;
  addStudioLighting(heroScene, 1.05);
  const heroBottle = buildSerumBottle({ withPlinth: true }, textures);
  heroScene.add(heroBottle);
  const heroCam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  heroCam.position.set(0, 0.32, 7.35);
  heroCam.lookAt(0, 0.06, 0);

  // --- Scene 2: Macro Pipette + Droplet ---
  const macro = buildMacroPipetteScene(textures);
  macro.scene.environment = envRT.texture;

  // --- Scene 3: 3D Cellular Barrier ---
  const cellular = buildCellularBarrierScene();
  cellular.scene.environment = envRT.texture;

  // --- Dedicated Product Showcase Scenes (for Accordion & Study) ---
  function makeProductRig(id) {
    const s = new THREE.Scene();
    s.environment = envRT.texture;
    addStudioLighting(s, 1.08);
    let vessel;
    if (id === 'serum-01') vessel = buildSerumBottle({ withPlinth: false }, textures);
    else if (id === 'essence-02') vessel = buildEssenceBottle(textures);
    else vessel = buildCreamJar(textures);
    s.add(vessel);
    const c = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    c.position.set(0, 0.25, id === 'cream-03' ? 5.2 : 5.6);
    c.lookAt(0, 0.0, 0);
    return { scene: s, cam: c, vessel };
  }

  const products = {
    'serum-01': makeProductRig('serum-01'),
    'essence-02': makeProductRig('essence-02'),
    'cream-03': makeProductRig('cream-03'),
  };

  function getTargetCtx(canvas, maxDim) {
    if (!canvas) return null;
    const cw = canvas.clientWidth || canvas.width || 1;
    const ch = canvas.clientHeight || canvas.height || 1;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const scale = Math.min(dpr, maxDim / Math.max(cw, ch));
    const tw = Math.max(1, Math.round(cw * scale));
    const th = Math.max(1, Math.round(ch * scale));
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    return { ctx: canvas.getContext('2d', { alpha: true }), tw, th };
  }

  function renderToTarget(scene, cam, targetCanvas, maxDim, clearFirst = true, alpha = 1) {
    if (!renderer || contextLost) return;
    const target = getTargetCtx(targetCanvas, maxDim);
    if (!target) return;
    const { ctx, tw, th } = target;

    const rSize = renderer.getSize(new THREE.Vector2());
    if (rSize.x !== tw || rSize.y !== th) {
      renderer.setPixelRatio(1);
      renderer.setSize(tw, th, false);
    }
    cam.aspect = tw / Math.max(1, th);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);

    if (clearFirst) ctx.clearRect(0, 0, tw, th);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(renderer.domElement, 0, 0, tw, th);
    ctx.restore();
  }

  function updateMacroAnimation(t, progress = 0.5) {
    const cycle = (t * 0.00042) % 1;
    // Droplet swells (0..0.35), falls with gravity (0.35..0.62), impacts & pool ripples (0.62..1.0)
    const fallU = clamp((cycle - 0.35) / 0.27, 0, 1);
    const fallY = 0.44 - fallU * fallU * 1.24;
    const swell = smoothstep(0.0, 0.35, cycle);
    macro.drop.visible = fallU < 1;
    macro.drop.position.y = fallY;
    macro.drop.scale.set(
      (0.45 + swell * 0.55) / (1 + fallU * 0.2),
      (0.45 + swell * 0.55) * (1 + fallU * 0.35),
      (0.45 + swell * 0.55) / (1 + fallU * 0.2)
    );

    const impact = clamp((cycle - 0.62) / 0.38, 0, 1);
    const wobble = impact > 0 ? Math.sin(impact * 16) * Math.exp(-impact * 4) * 0.08 : 0;
    const baseS = 1 + smoothstep(0.18, 0.48, progress) * 0.14;
    macro.pool.scale.set(baseS * (1.14 + wobble), 0.34 - wobble * 0.3, baseS * (1.02 + wobble));

    for (const r of macro.ripples) {
      const rw = (t * 0.00028 + r.offset) % 1;
      const sc = 0.9 + rw * 1.45;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = Math.sin(rw * Math.PI) * 0.48;
    }
    macro.pipGroup.position.y = 0.52 + Math.sin(t * 0.0014) * 0.05;
  }

  function updateCellularAnimation(t, ptrX, ptrY, glowBoost) {
    const waveX = Math.sin(t * 0.00055) * 3.8;
    cellular.waveLight.position.set(waveX, Math.cos(t * 0.0004) * 1.1, 2.4);
    cellular.waveLight.intensity = 5.5 + glowBoost * 5.2;

    for (const c of cellular.cells) {
      c.mesh.position.y = c.by + Math.sin(t * 0.00065 + c.phase) * 0.06;
      const dist = Math.abs(c.bx - waveX);
      const boost = clamp(1 - dist * 0.38, 0, 1) * (0.35 + glowBoost * 0.65);
      c.mat.emissiveIntensity = 0.14 + boost * 0.58;
    }

    for (const b of cellular.bubbles) {
      const y = (((b.by + 2.7 + t * 0.001 * b.speed) % 5.4) - 2.7);
      b.mesh.position.y = y;
      b.mesh.position.x = b.bx + Math.sin(t * 0.0008 + b.phase) * 0.14;
    }

    cellular.group.rotation.y = (ptrX - 0.5) * 0.22 + Math.sin(t * 0.00022) * 0.08;
    cellular.group.rotation.x = (ptrY - 0.5) * 0.14;
  }

  return {
    available: true,

    /**
     * Render Chapters 01–04 onto the main #journeyCanvas
     */
    renderJourney(canvas, t, progress, ptrX, ptrY) {
      if (!canvas || contextLost) return;
      const aHero = 1 - smoothstep(0.15, 0.30, progress);
      const aMacro = smoothstep(0.16, 0.30, progress) * (1 - smoothstep(0.43, 0.57, progress));
      const aCells = smoothstep(0.42, 0.58, progress);

      const target = getTargetCtx(canvas, 960);
      if (!target) return;
      target.ctx.clearRect(0, 0, target.tw, target.th);

      // Chapter 01: 3D Frosted Bottle on Travertine Plinth
      if (aHero > 0.01) {
        const isDesktop = target.tw / target.th > 1.05;
        heroBottle.position.x = isDesktop ? 0.65 : 0.0;
        heroBottle.rotation.y = -0.24 + smoothstep(0, 0.30, progress) * 0.85 + (ptrX - 0.5) * 0.34 + Math.sin(t * 0.0005) * 0.08;
        heroBottle.rotation.x = (ptrY - 0.5) * 0.12 + 0.04;
        heroCam.position.z = 7.35 - smoothstep(0, 0.30, progress) * 1.55;
        renderToTarget(heroScene, heroCam, canvas, 960, false, aHero);
      }

      // Chapter 02: 3D Macro Pipette + Volumetric Serum Drop
      if (aMacro > 0.01) {
        updateMacroAnimation(t, progress);
        macro.group.position.x = target.tw / target.th > 1.05 ? -0.65 : 0.0;
        macro.group.rotation.y = (ptrX - 0.5) * 0.22 + Math.sin(t * 0.0004) * 0.08;
        macro.group.rotation.x = (ptrY - 0.5) * 0.12;
        renderToTarget(macro.scene, macro.cam, canvas, 960, false, aMacro);
      }

      // Chapters 03–04: 3D Cellular Barrier Matrix
      if (aCells > 0.01) {
        const glowBoost = smoothstep(0.66, 0.92, progress);
        updateCellularAnimation(t, ptrX, ptrY, glowBoost);
        cellular.cam.position.z = 6.4 - smoothstep(0.55, 0.95, progress) * 1.1;
        renderToTarget(cellular.scene, cellular.cam, canvas, 960, false, aCells);
      }
    },

    /**
     * Render any of the 3 lineup 3D models with 360° user drag rotation
     */
    renderProduct(id, canvas, t, dragRotY = 0, dragRotX = 0, ptrX = 0.5, ptrY = 0.5) {
      const rig = products[id];
      if (!rig || !canvas || contextLost) return;
      rig.vessel.rotation.y = t * 0.00038 + dragRotY + (ptrX - 0.5) * 0.25;
      rig.vessel.rotation.x = clamp(dragRotX + (ptrY - 0.5) * 0.14 + 0.05, -0.45, 0.45);
      renderToTarget(rig.scene, rig.cam, canvas, 760, true, 1.0);
    },

    /**
     * Render Atelier Study Viewport (3D Bottle / 3D Macro Pipette / 3D Barrier)
     */
    renderStudy(studyIdx, canvas, t, dragRotY = 0, dragRotX = 0, ptrX = 0.5, ptrY = 0.5) {
      if (!canvas || contextLost) return;
      if (studyIdx === 0) {
        const rig = products['serum-01'];
        rig.vessel.rotation.y = t * 0.00032 + dragRotY + (ptrX - 0.5) * 0.25;
        rig.vessel.rotation.x = clamp(dragRotX + (ptrY - 0.5) * 0.12 + 0.05, -0.45, 0.45);
        renderToTarget(rig.scene, rig.cam, canvas, 760, true, 1.0);
      } else if (studyIdx === 1) {
        updateMacroAnimation(t, 0.5);
        macro.group.position.x = 0;
        macro.group.rotation.y = dragRotY + (ptrX - 0.5) * 0.28;
        macro.group.rotation.x = clamp(dragRotX + (ptrY - 0.5) * 0.14, -0.4, 0.4);
        renderToTarget(macro.scene, macro.cam, canvas, 760, true, 1.0);
      } else {
        updateCellularAnimation(t, ptrX, ptrY, 0.88);
        cellular.cam.position.z = 5.4;
        cellular.group.rotation.y += dragRotY;
        renderToTarget(cellular.scene, cellular.cam, canvas, 760, true, 1.0);
      }
    },

    /**
     * Bake crisp studio 3D PNG Data URLs on warm ivory background (used if image-gen quota hits)
     */
    bakeProductDataURL(id, w = 520, h = 640) {
      const rig = products[id];
      if (!rig || !renderer || contextLost) return null;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      const bg = ctx.createRadialGradient(w * 0.45, h * 0.38, 20, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#f8f4ec');
      bg.addColorStop(0.6, '#ebe2d2');
      bg.addColorStop(1, '#ddd2bf');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      rig.vessel.rotation.set(0.06, -0.28, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      rig.cam.aspect = w / h;
      rig.cam.updateProjectionMatrix();
      renderer.render(rig.scene, rig.cam);
      ctx.drawImage(renderer.domElement, 0, 0, w, h);
      return c.toDataURL('image/png');
    },
  };
}
