// Draws the PSA label (front and back) onto 2D canvases used as textures.
// All positions come from FRONT_LAYOUT / BACK_LAYOUT in spec.js.
import { FRONT_LAYOUT as F, BACK_LAYOUT as B } from './spec.js';

export async function ensureFonts() {
  await Promise.all([document.fonts.load(`700 64px ${F.font}`), document.fonts.load(`400 64px ${F.font}`)]);
}

function setFont(ctx, weight, size) {
  ctx.font = `${weight} ${size}px ${F.font}`;
}

// Shrinks the font until `text` fits in `maxW`.
function fitText(ctx, text, weight, size, maxW) {
  let s = size;
  setFont(ctx, weight, s);
  while (s > 8 && ctx.measureText(text).width > maxW) {
    s -= 1;
    setFont(ctx, weight, s);
  }
  return s;
}

// Red band around the label; returns the inner (paper) rectangle.
function redBorder(ctx, W, H) {
  const b = F.border;
  ctx.fillStyle = F.red;
  ctx.fillRect(0, 0, W, H);
  const inner = { x: H * b.side, y: H * b.top, w: W - 2 * H * b.side, h: H - H * b.top - H * b.bottom };
  ctx.fillStyle = F.paper;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  return inner;
}

// Silver holographic "PSA" sticker artwork (the 3D mesh adds iridescence on top).
export function drawHolo(canvas) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  ['#d9dde3', '#f4f6f8', '#b9c0c9', '#eef1f4', '#c6ccd4'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2b3f8f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(W / 2, H * 0.47);
  ctx.transform(1, 0, -0.12, 1, 0, 0);
  ctx.font = `900 ${H * 0.62}px Arimo, Arial, sans-serif`;
  ctx.fillText('PSA', 0, 0);
  ctx.restore();
}

// Faint wavy security ("fugitive ink") pattern.
function fugitiveInk(ctx, x, y, w, h, color, alpha, lines) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, h * 0.006);
  for (let i = 0; i < lines; i++) {
    const baseY = y + (h * (i + 0.5)) / lines;
    ctx.beginPath();
    for (let px = x; px <= x + w; px += 4) {
      const t = (px - x) / w;
      const py = baseY + Math.sin(t * Math.PI * 6 + i * 0.9) * h * 0.035 + Math.sin(t * Math.PI * 17 + i) * h * 0.008;
      px === x ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function barcode(ctx, value, x, y, w, h) {
  if (!value || !window.JsBarcode) return;
  const c = document.createElement('canvas');
  try {
    window.JsBarcode(c, value, { format: 'CODE128', displayValue: false, margin: 0, height: 120, width: 4 });
  } catch {
    return;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, x, y, w, h);
  ctx.imageSmoothingEnabled = true;
}

function qrCode(ctx, text, x, y, size) {
  if (!window.qrcode) return;
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 1;
  const cell = size / (n + quiet * 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) ctx.fillRect(x + (c + quiet) * cell, y + (r + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
}

export function drawLabelFront(canvas, d) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const inner = redBorder(ctx, W, H);
  fugitiveInk(ctx, inner.x, inner.y, inner.w, inner.h, F.fugitiveInk.color, F.fugitiveInk.alpha, F.fugitiveInk.lines);

  const size = H * F.size;
  ctx.fillStyle = F.textColor;
  ctx.strokeStyle = F.textColor;
  ctx.lineWidth = H * F.stroke;
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'alphabetic';
  const draw = (t, x, y) => {
    ctx.fillText(t, x, y);
    if (F.stroke) ctx.strokeText(t, x, y);
  };

  // Left: "YEAR POKEMON SERIES", card name, set/variety.
  ctx.textAlign = 'left';
  const left = [`${d.year} ${d.setLine}`.trim(), d.cardName, d.variety];
  left.forEach((line, i) => {
    if (!line) return;
    const t = line.toUpperCase();
    fitText(ctx, t, F.weight, size, W * F.left.maxW);
    draw(t, W * F.left.x, H * F.left.baselines[i]);
  });

  // Right: #number, descriptor, grade, cert — all the same size.
  ctx.textAlign = 'right';
  const right = [d.cardNumber && `#${d.cardNumber}`, d.descriptor?.toUpperCase(), d.grade, d.cert];
  right.forEach((t, i) => {
    if (!t) return;
    fitText(ctx, t, F.weight, size, W * F.right.maxW);
    draw(t, W * F.right.x, H * F.right.baselines[i]);
  });

  barcode(ctx, d.cert, W * F.barcode.x, H * F.barcode.y, W * F.barcode.w, H * F.barcode.h);
}

// Stand-in for the Lighthouse logo; drop a real asset at assets/back-logo.png to replace it.
let backLogo = null;
const logoImg = new Image();
logoImg.onload = () => (backLogo = logoImg);
logoImg.src = './assets/back-logo.png';

function placeholderLighthouse(ctx, cx, cy, s) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); // tower
  ctx.moveTo(cx - s * 0.12, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.07, cy - s * 0.18);
  ctx.lineTo(cx + s * 0.07, cy - s * 0.18);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - s * 0.09, cy - s * 0.3, s * 0.18, s * 0.1); // lamp room
  ctx.beginPath(); // roof
  ctx.moveTo(cx - s * 0.11, cy - s * 0.3);
  ctx.lineTo(cx, cy - s * 0.42);
  ctx.lineTo(cx + s * 0.11, cy - s * 0.3);
  ctx.fill();
  ctx.globalAlpha = 0.5; // beams
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.25);
    ctx.lineTo(cx + dir * s * 0.5, cy - s * 0.38);
    ctx.lineTo(cx + dir * s * 0.5, cy - s * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawLabelBack(canvas, d) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const bandH = H * B.blueBandH;
  ctx.textBaseline = 'alphabetic';

  // Blue field + fugitive ink band below it.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = B.blue;
  ctx.fillRect(0, 0, W, bandH);
  fugitiveInk(ctx, 0, bandH, W, H - bandH, F.fugitiveInk.color, F.fugitiveInk.alpha, 4);

  // Stylised "PSA" wordmark (left).
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(W * B.wordmark.x, bandH / 2);
  ctx.transform(1, 0, -0.18, 1, 0, 0); // italic slant
  fitText(ctx, 'PSA', 700, bandH * 0.62, W * B.wordmark.w);
  ctx.fillText('PSA', 0, bandH * 0.04);
  ctx.restore();

  // Logo (centre).
  const ls = bandH * B.logo.size * 1.6;
  if (backLogo) ctx.drawImage(backLogo, W * B.logo.cx - ls / 2, bandH / 2 - ls / 2, ls, ls);
  else placeholderLighthouse(ctx, W * B.logo.cx, bandH / 2, ls);

  // QR code (right) -> cert verification page.
  const qs = bandH * B.qr.size * 1.4;
  if (d.cert) qrCode(ctx, `https://www.psacard.com/cert/${d.cert}`, W * B.qr.x, bandH / 2 - qs / 2, qs);

  // Barcode + cert in the lower band.
  barcode(ctx, d.cert, W * B.barcode.x, H * B.barcode.y, W * B.barcode.w, H * B.barcode.h);
  if (d.cert) {
    ctx.fillStyle = F.textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, F.weight, H * B.cert.size);
    ctx.fillText(d.cert, W * B.cert.x, H * B.cert.y);
  }
}
