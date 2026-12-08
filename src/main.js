import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ensureFonts, drawLabelFront, drawLabelBack, drawHolo } from './label.js';
import { PSA_GRADES, SAMPLE } from './data.js';
import { SLAB, LABEL, CARD, MOLD, FRAME, WINDOW, FRONT_LAYOUT } from './spec.js';

// Derived positions (y is up, slab centred on origin).
const LABEL_CY = SLAB.h / 2 - LABEL.top - LABEL.h / 2;
const CARD_CY = -SLAB.h / 2 + CARD.bottom + CARD.h / 2;

// ---- Renderer / scene ----
const viewport = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const PERSPECTIVE = { fov: 30, z: 330 };
const camera = new THREE.PerspectiveCamera(PERSPECTIVE.fov, 1, 1, 10000);
camera.position.set(0, 0, PERSPECTIVE.z);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 120;
controls.maxDistance = 4000;

const key = new THREE.DirectionalLight(0xffffff, 1.2);
key.position.set(120, 160, 220);
scene.add(key);

const BACKGROUNDS = { dark: 0x1b1d22, light: 0xf2f2f0, transparent: null };
function setBackground(name) {
  const c = BACKGROUNDS[name];
  scene.background = c == null ? null : new THREE.Color(c);
}

// ---- Geometry helpers ----
function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Flat rounded rectangle with 0..1 UVs (ShapeGeometry's UVs are in shape units).
function roundedRectGeo(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 8);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  return g;
}

// Procedural grain: tiled normal + roughness maps from blurred noise.
function grainTextures(size = 512) {
  const h = new Float32Array(size * size).map(() => Math.random());
  const blur = (src) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) s += src[((y + dy + size) % size) * size + ((x + dx + size) % size)];
        out[y * size + x] = s / 9;
      }
    return out;
  };
  const hm = blur(blur(h));
  const at = (x, y) => hm[((y + size) % size) * size + ((x + size) % size)];
  const nCanvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const rCanvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const nImg = nCanvas.getContext('2d').createImageData(size, size);
  const rImg = rCanvas.getContext('2d').createImageData(size, size);
  const k = 6;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k;
      const dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      nImg.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      nImg.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255;
      nImg.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      nImg.data[i + 3] = 255;
      const r = 200 + (at(x, y) - 0.5) * 220;
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = r;
      rImg.data[i + 3] = 255;
    }
  nCanvas.getContext('2d').putImageData(nImg, 0, 0);
  rCanvas.getContext('2d').putImageData(rImg, 0, 0);
  return [nCanvas, rCanvas].map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / FRAME.grainTile, 1 / FRAME.grainTile); // ExtrudeGeometry UVs are in mm
    t.anisotropy = 8;
    return t;
  });
}

function textTexture(text, px, font) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `700 ${px}px ${font}`;
  c.width = Math.ceil(ctx.measureText(text).width) + 8;
  c.height = Math.ceil(px * 1.2);
  ctx.font = `700 ${px}px ${font}`;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 4, c.height / 2);
  return { tex: new THREE.CanvasTexture(c), aspect: c.width / c.height };
}

// ---- Slab ----
const slab = new THREE.Group();
scene.add(slab);

// Window openings (clear areas) over the label and card.
const WIN = {
  label: {
    w: LABEL.w + FRAME.windowMargin.label * 2,
    h: LABEL.h + FRAME.windowMargin.label * 2,
    cy: LABEL_CY,
    pocket: {
      w: LABEL.w + FRAME.pocketClearance.label * 2,
      h: LABEL.h + FRAME.pocketClearance.label * 2,
      r: 0.2,
      cy: LABEL_CY,
    },
  },
  card: {
    w: CARD.w + FRAME.windowMargin.card.side * 2,
    h: CARD.h + FRAME.windowMargin.card.top + FRAME.windowMargin.card.bottom,
    cy: CARD_CY + (FRAME.windowMargin.card.top - FRAME.windowMargin.card.bottom) / 2,
    pocket: {
      w: CARD.w + FRAME.pocketClearance.card * 2,
      h: CARD.h + FRAME.pocketClearance.card * 2,
      r: CARD.r + FRAME.pocketClearance.card,
      cy: CARD_CY,
    },
  },
};

// Frosted frame: the slab outline with the two windows cut out, extruded to full
// thickness with a small chamfer. Its inner walls double as the well walls.
const [grainNormal, grainRough] = grainTextures();
const frameMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(FRAME.color),
  transparent: true,
  opacity: FRAME.opacity,
  depthWrite: false,
  roughness: FRAME.roughness,
  roughnessMap: grainRough,
  normalMap: grainNormal,
  normalScale: new THREE.Vector2(FRAME.grainStrength, FRAME.grainStrength),
  clearcoat: FRAME.clearcoat,
  clearcoatRoughness: FRAME.clearcoatRoughness,
});
{
  const b = FRAME.bevel;
  const outline = roundedRectShape(SLAB.w - 2 * b, SLAB.h - 2 * b, SLAB.r - b);
  for (const win of [WIN.label, WIN.card]) {
    outline.holes.push(roundedRectShape(win.w + 2 * b, win.h + 2 * b, 0.3 + b, 0, win.cy));
  }
  const g = new THREE.ExtrudeGeometry(outline, {
    depth: SLAB.d - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -(SLAB.d - 2 * b) / 2);
  const frame = new THREE.Mesh(g, frameMat);
  frame.renderOrder = 2;
  slab.add(frame, edgeLines(g));
}

function edgeLines(geometry) {
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 30),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(FRAME.edgeColor),
      transparent: true,
      opacity: FRAME.edgeOpacity,
      depthWrite: false,
    }),
  );
  lines.renderOrder = 4;
  return lines;
}

// Recessed ledge inside each window: fills the space between the window edge and
// the card/label pocket, sitting `stepDepth` below the top surface on both sides.
const stepMat = frameMat.clone();
stepMat.opacity = FRAME.stepOpacity;
for (const win of [WIN.label, WIN.card]) {
  const ring = roundedRectShape(win.w, win.h, 0.3, 0, win.cy);
  ring.holes.push(roundedRectShape(win.pocket.w, win.pocket.h, win.pocket.r, 0, win.pocket.cy));
  const t = SLAB.d - 2 * FRAME.stepDepth;
  const g = new THREE.ExtrudeGeometry(ring, { depth: t, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -t / 2);
  const ledge = new THREE.Mesh(g, stepMat);
  ledge.renderOrder = 1;
  slab.add(ledge, edgeLines(g));
}

// Clear glossy window panes, front and back.
const windowMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: WINDOW.opacity,
  depthWrite: false,
  roughness: WINDOW.roughness,
  clearcoat: 1,
  clearcoatRoughness: 0.02,
  envMapIntensity: 1.4,
  side: THREE.DoubleSide,
});
for (const win of [WIN.label, WIN.card]) {
  const g = new THREE.ShapeGeometry(roundedRectShape(win.w, win.h, 0.3, 0, win.cy), 4);
  for (const z of [SLAB.d / 2 - 0.05, -SLAB.d / 2 + 0.05]) {
    const pane = new THREE.Mesh(g, windowMat);
    pane.position.z = z;
    pane.renderOrder = 3;
    slab.add(pane);
  }
}

// Molded details on the front face: raised "PSA" bottom-right, mold dot bottom-centre.
const moldMat = (map) =>
  new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, transparent: true, opacity: 0.35, roughness: 0.3, depthWrite: false });
{
  const { tex, aspect } = textTexture('PSA', 96, 'system-ui, sans-serif');
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(MOLD.logo.size * aspect, MOLD.logo.size), moldMat(tex));
  logo.position.set(MOLD.logo.x - (MOLD.logo.size * aspect) / 2, MOLD.logo.y, SLAB.d / 2 + 0.02);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(MOLD.dot.r, 24), moldMat(null));
  dot.position.set(MOLD.dot.x, MOLD.dot.y, SLAB.d / 2 + 0.02);
  slab.add(logo, dot);
}

// Label: two planes back to back. Square corners (modern labels).
const LABEL_PX = 2400;
const frontCanvas = Object.assign(document.createElement('canvas'), {
  width: LABEL_PX,
  height: Math.round((LABEL_PX * LABEL.h) / LABEL.w),
});
const backCanvas = Object.assign(document.createElement('canvas'), { width: frontCanvas.width, height: frontCanvas.height });
const frontTex = new THREE.CanvasTexture(frontCanvas);
const backTex = new THREE.CanvasTexture(backCanvas);
for (const t of [frontTex, backTex]) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
}
const labelGeo = new THREE.PlaneGeometry(LABEL.w, LABEL.h);
const labelFront = new THREE.Mesh(labelGeo, new THREE.MeshPhysicalMaterial({ map: frontTex, roughness: 0.55 }));
labelFront.position.set(0, LABEL_CY, 0.15);
const labelBack = new THREE.Mesh(
  labelGeo,
  new THREE.MeshPhysicalMaterial({ map: backTex, roughness: 0.4, iridescence: 0.2, iridescenceIOR: 1.6 }),
);
labelBack.position.set(0, LABEL_CY, -0.15);
labelBack.rotation.y = Math.PI;
slab.add(labelFront, labelBack);

// Holographic "PSA" sticker on the label front (bottom centre, over the red band).
{
  const h = FRONT_LAYOUT.holo;
  const w = LABEL.w * h.w;
  const ht = LABEL.h * h.h;
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: Math.round((512 * ht) / w) });
  const holoTex = new THREE.CanvasTexture(c);
  holoTex.colorSpace = THREE.SRGBColorSpace;
  document.fonts.ready.then(() => {
    drawHolo(c);
    holoTex.needsUpdate = true;
  });
  const holo = new THREE.Mesh(
    new THREE.PlaneGeometry(w, ht),
    new THREE.MeshPhysicalMaterial({
      map: holoTex,
      metalness: 0.55,
      roughness: 0.22,
      iridescence: 1,
      iridescenceIOR: 1.8,
      iridescenceThicknessRange: [200, 900],
      clearcoat: 1,
    }),
  );
  holo.position.set(
    LABEL.w * (h.cx - 0.5),
    LABEL_CY + LABEL.h / 2 - LABEL.h * (h.y + h.h / 2),
    0.2,
  );
  slab.add(holo);
}

// Card: front image + plain back.
const cardGeo = roundedRectGeo(CARD.w, CARD.h, CARD.r);
const cardFrontMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 });
const cardFront = new THREE.Mesh(cardGeo, cardFrontMat);
cardFront.position.set(0, CARD_CY, 0.15);
const cardBack = new THREE.Mesh(cardGeo, new THREE.MeshPhysicalMaterial({ color: 0x1d4f9c, roughness: 0.45 }));
cardBack.position.set(0, CARD_CY, -0.15);
cardBack.rotation.y = Math.PI;
slab.add(cardFront, cardBack);

function placeholderCardTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 630, height: 880 });
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2d34';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#9aa0ab';
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('No card image', c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let cardTex = placeholderCardTexture();
cardFrontMat.map = cardTex;

// Hosts that send CORS headers load directly; anything else goes via server.py's /proxy.
const CORS_HOSTS = new Set(['images.pokemontcg.io', 'assets.tcgdex.net']);
function textureUrl(url) {
  if (url.startsWith('blob:') || url.startsWith('data:') || !/^https?:/.test(url)) return url;
  return CORS_HOSTS.has(new URL(url).hostname) ? url : `/proxy?url=${encodeURIComponent(url)}`;
}

const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');
function loadTexture(url) {
  return new Promise((resolve, reject) => {
    texLoader.load(
      textureUrl(url),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        resolve(t);
      },
      undefined,
      () => reject(new Error(`could not load ${url}`)),
    );
  });
}
async function setCardImage(url) {
  const t = await loadTexture(url);
  cardTex.dispose();
  cardTex = t;
  cardFrontMat.map = t;
  cardFrontMat.needsUpdate = true;
}

// ---- Calibration overlay: a reference photo laid over the slab face ----
// Crop the photo exactly to the slab's outer edges; it is stretched to SLAB.w x SLAB.h.
const overlayMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthTest: false, depthWrite: false });
const overlay = new THREE.Mesh(new THREE.PlaneGeometry(SLAB.w, SLAB.h), overlayMat);
overlay.renderOrder = 999;
overlay.visible = false;
slab.add(overlay);
let showingBack = false;
function placeOverlay() {
  overlay.position.z = showingBack ? -SLAB.d / 2 - 0.05 : SLAB.d / 2 + 0.05;
  overlay.rotation.y = showingBack ? Math.PI : 0;
}
placeOverlay();

// ---- Views ----
function frontView() {
  // Near-orthographic: tiny FOV from far away, so a flat photo lines up.
  const fov = 3;
  camera.fov = fov;
  camera.position.set(0, 0, (SLAB.h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2))) * 1.08);
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.autoRotate = false;
  form.elements.autoRotate.checked = false;
}
function perspectiveView() {
  camera.fov = PERSPECTIVE.fov;
  camera.position.set(0, 0, PERSPECTIVE.z);
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
}

// ---- Form <-> state ----
const state = { ...SAMPLE };
const form = document.getElementById('form');
const status = document.getElementById('status');
const recordOut = document.getElementById('record');

for (const g of PSA_GRADES) {
  const o = document.createElement('option');
  o.value = g.grade;
  o.textContent = g.grade ? `${g.grade} — ${g.descriptor}` : g.descriptor;
  form.elements.grade.appendChild(o);
}

function fillForm() {
  for (const [k, v] of Object.entries(state)) {
    const el = form.elements[k];
    if (el && el.type !== 'file') el.value = v;
  }
}

function redrawLabel() {
  drawLabelFront(frontCanvas, state);
  drawLabelBack(backCanvas, state);
  frontTex.needsUpdate = true;
  backTex.needsUpdate = true;
  recordOut.textContent = JSON.stringify(state, null, 2);
}

async function applyImage(url, label = url) {
  status.textContent = 'Loading image…';
  try {
    await setCardImage(url);
    status.textContent = `Image: ${label}`;
  } catch (err) {
    status.textContent = `Image failed: ${err.message}`;
  }
}

form.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.name || el.type === 'file' || !(el.name in state)) return;
  state[el.name] = el.value;
  if (el.name === 'grade') {
    state.descriptor = PSA_GRADES.find((x) => x.grade === el.value)?.descriptor ?? '';
    form.elements.descriptor.value = state.descriptor;
  }
  redrawLabel();
});

form.elements.imageFile.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  state.imageUrl = `(uploaded) ${file.name}`;
  form.elements.imageUrl.value = state.imageUrl;
  await applyImage(URL.createObjectURL(file), file.name);
  redrawLabel();
});

document.getElementById('loadUrl').addEventListener('click', () => {
  const url = form.elements.imageUrl.value.trim();
  if (url) applyImage(url);
});

// Card lookup via TCGdex (free, no key, CORS-enabled). pokemontcg.io is deprecated
// (keys end 2027-03-01; successor Scrydex is paid).
async function tcgdex(path, lang) {
  const res = await fetch(`https://api.tcgdex.net/v2/${lang}/${path}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'card not found on TCGdex' : `HTTP ${res.status}`);
  return res.json();
}
// Fallback for cards TCGdex has no image for. pokemontcg.io is deprecated and its
// image CDN may go away; this is best-effort.
async function pokemontcgImage(number, setName) {
  try {
    // Match on set + number only: the two databases spell names differently ("Mewtwo GX" vs "Mewtwo-GX").
    const q = `number:${number} set.name:"${setName}"`;
    const res = await fetch(`https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(q)}&select=images`);
    if (!res.ok) return null;
    const { data } = await res.json();
    return data?.[0]?.images?.large ?? null;
  } catch {
    return null;
  }
}

document.getElementById('loadTcg').addEventListener('click', async () => {
  const id = form.elements.cardId.value.trim();
  const lang = form.elements.cardLang.value;
  if (!id) return;
  status.textContent = `Looking up ${id}…`;
  try {
    const card = await tcgdex(`cards/${encodeURIComponent(id)}`, lang);
    const set = await tcgdex(`sets/${encodeURIComponent(card.set.id)}`, lang).catch(() => null);
    // Pre-fill label lines as a starting point; PSA's exact wording usually differs.
    Object.assign(state, {
      cardId: id,
      year: set?.releaseDate?.slice(0, 4) ?? state.year,
      setLine: `POKEMON ${lang === 'ja' ? 'JAPANESE ' : ''}${card.set.name.toUpperCase()}`,
      cardName: card.name.toUpperCase(),
      cardNumber: card.localId,
      variety: '', // PSA variety wording isn't in TCGdex; enter it from the slab
    });
    const imageUrl = card.image
      ? `${card.image}/high.png`
      : lang === 'en'
        ? await pokemontcgImage(card.localId, card.set.name)
        : null;
    state.imageUrl = imageUrl ?? '';
    fillForm();
    redrawLabel();
    const label = `${card.name} (${card.set.name} #${card.localId}) — edit label lines to match the slab`;
    if (imageUrl) await applyImage(imageUrl, card.image ? label : `${label} [image via pokemontcg.io fallback]`);
    else status.textContent = `Filled label from TCGdex, but no image found — paste an image URL or upload one.`;
  } catch (err) {
    status.textContent = `Lookup failed: ${err.message}`;
  }
});

// Case material sliders (live tuning; copy final values into FRAME in spec.js).
form.elements.frameOpacity.value = FRAME.opacity;
form.elements.grainStrength.value = FRAME.grainStrength;
form.elements.grainSize.value = FRAME.grainTile;
form.elements.frameOpacity.addEventListener('input', (e) => {
  frameMat.opacity = Number(e.target.value);
  stepMat.opacity = frameMat.opacity * (FRAME.stepOpacity / FRAME.opacity);
});
form.elements.grainStrength.addEventListener('input', (e) => {
  frameMat.normalScale.setScalar(Number(e.target.value));
  stepMat.normalScale.setScalar(Number(e.target.value));
});
form.elements.grainSize.addEventListener('input', (e) => {
  const s = 1 / Number(e.target.value);
  grainNormal.repeat.set(s, s);
  grainRough.repeat.set(s, s);
});

form.elements.background.addEventListener('change', (e) => setBackground(e.target.value));
form.elements.autoRotate.addEventListener('change', (e) => (controls.autoRotate = e.target.checked));

document.getElementById('resetView').addEventListener('click', () => {
  slab.rotation.set(0, 0, 0);
  showingBack = false;
  placeOverlay();
  perspectiveView();
});
document.getElementById('frontView').addEventListener('click', frontView);
document.getElementById('flip').addEventListener('click', () => {
  showingBack = !showingBack;
  slab.rotation.y = showingBack ? Math.PI : 0;
  placeOverlay();
});

form.elements.refFile.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const t = await loadTexture(URL.createObjectURL(file));
  overlayMat.map?.dispose();
  overlayMat.map = t;
  overlayMat.needsUpdate = true;
  overlay.visible = true;
  frontView();
});
form.elements.refOpacity.addEventListener('input', (e) => {
  overlayMat.opacity = Number(e.target.value);
  overlay.visible = !!overlayMat.map && overlayMat.opacity > 0;
});

document.getElementById('exportPng').addEventListener('click', () => {
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const prevRatio = renderer.getPixelRatio();
  const overlayWas = overlay.visible;
  overlay.visible = false;
  renderer.setPixelRatio(3);
  renderer.setSize(size.x, size.y, false);
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.download = `psa-${state.cert || 'slab'}.png`;
  a.href = renderer.domElement.toDataURL('image/png');
  a.click();
  renderer.setPixelRatio(prevRatio);
  renderer.setSize(size.x, size.y, false);
  overlay.visible = overlayWas;
});

// ---- Loop ----
function resize() {
  const { clientWidth: w, clientHeight: h } = viewport;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

// ---- Start-up ----
// Any record field can be passed in the URL (?cardName=...&cert=...), so a
// spreadsheet row can become a render link. Extras: bg, yaw, view=front, side=back.
const params = new URLSearchParams(location.search);
for (const k of Object.keys(SAMPLE)) if (params.has(k)) state[k] = params.get(k);
if (params.has('grade') && !params.has('descriptor')) {
  state.descriptor = PSA_GRADES.find((x) => x.grade === state.grade)?.descriptor ?? '';
}

await ensureFonts();
const bg = params.get('bg') || 'dark';
setBackground(bg);
form.elements.background.value = bg;
fillForm();
redrawLabel();
if (params.get('lookup') === '1' && state.cardId) {
  if (params.get('lang')) form.elements.cardLang.value = params.get('lang');
  document.getElementById('loadTcg').click();
} else if (state.imageUrl && !state.imageUrl.startsWith('(uploaded)')) applyImage(state.imageUrl);
if (params.get('side') === 'back') document.getElementById('flip').click();
if (params.get('view') === 'front') frontView();
if (params.get('yaw')) slab.rotation.y += Number(params.get('yaw'));
if (params.get('pitch')) slab.rotation.x += Number(params.get('pitch'));
if (params.get('dist')) camera.position.setLength(Number(params.get('dist')));
