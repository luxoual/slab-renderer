// Every physical measurement for the PSA slab + label lives here (millimetres).
// "measured" = from a published caliper measurement; "estimate" = needs calibration
// against a straight-on reference photo using the calibration overlay.

export const SLAB = {
  w: 80.3, // measured (slabium.ca)
  h: 135.8, // measured
  d: 6.3, // measured, standard holder (thick holder: 10.3)
  r: 2.5, // outer corner radius — estimate
};

// Label window (the recess the flip sits in) and the flip itself.
export const LABEL = {
  // From photo of real slabs, using the card (63.5 x 88.9 mm) as the ruler.
  w: 68,
  h: 20,
  top: 6.5, // gap from slab top edge to label top
};

// Card well. Inner recess corners are sharp right angles on USA holders.
export const CARD = {
  w: 63.5, // standard card 2.5in
  h: 88.9, // 3.5in
  r: 3.2, // card corner radius
  bottom: 9.4, // gap from slab bottom edge to card bottom (from photo)
};

// Case material. The frame is frosted/grainy; only the windows over the card and
// label are clear. All values are visual estimates to tune against a photo.
export const FRAME = {
  bevel: 0.4, // small chamfer on the outer edges
  // Window opening, measured from the card/label edge to the frame's top edge (from photo).
  // The card's recessed ledge is much taller above the card: it starts just under the label.
  windowMargin: { label: 1.4, card: { side: 4.0, top: 7.0, bottom: 3.5 } },
  // Recessed ledge ("divot") inside each window: a step down from the top
  // surface that runs from the window edge to the pocket the card/label sits in.
  stepDepth: 0.9, // how far the ledge sits below the top surface — estimate
  pocketClearance: { label: 0.15, card: 0.35 }, // gap between card/label edge and ledge — estimate
  stepOpacity: 0.5, // ledge milkiness (frame uses `opacity`)
  color: '#eef1f3',
  opacity: 0.62, // higher = milkier / less see-through
  roughness: 0.5,
  // Glossy clear skin over the grainy plastic: sharp reflections on top of the texture.
  clearcoat: 1,
  clearcoatRoughness: 0.06,
  // Thin lines along every step/edge: real plastic edges refract light and read
  // as crisp light/dark lines (outer rim, label lip, ledge outline).
  edgeColor: '#8d969e',
  edgeOpacity: 0.55,
  grainTile: 22, // mm covered by one tile of the grain texture (bigger = coarser grain)
  grainStrength: 1.0, // normal-map strength of the grain
};

export const WINDOW = {
  opacity: 0.07,
  roughness: 0.02,
};

// Molded case details (front face).
export const MOLD = {
  logo: { x: 33.5, y: -63.2, size: 3.2 }, // raised "PSA" bottom-right — estimate
  dot: { x: 0, y: -65.6, r: 0.9 }, // circular mold mark bottom-centre — estimate
};

// Label artwork layout, as fractions of label width (x) / height (y).
// Measured from a photo of a real 2017 Mewtwo GX slab (cert 85752728) and
// cross-checked against a 2021 Cramorant slab.
export const FRONT_LAYOUT = {
  // Regular-weight grotesque sans. Arimo is metric-compatible with Arial.
  font: 'Arimo, Arial, "Helvetica Neue", Helvetica, sans-serif',
  weight: 400,
  textColor: '#1c1c1c',
  paper: '#f8f8f6',
  red: '#cc2226', // from photo (phone white balance); refine from a flat scan
  stroke: 0.006, // extra stroke (fraction of label height): real print is slightly heavier than Arial Regular
  // Single thick red band (fractions of label height).
  border: { top: 0.1, bottom: 0.115, side: 0.09 },
  size: 0.165, // font size (fraction of label height); cap height ≈ 0.118 in photo; all lines same size
  left: { x: 0.051, maxW: 0.68, baselines: [0.34, 0.525, 0.67] },
  right: { x: 0.957, maxW: 0.23, baselines: [0.31, 0.47, 0.625, 0.785] }, // #, descriptor, grade, cert
  barcode: { x: 0.051, y: 0.71, w: 0.26, h: 0.165 },
  // Silver holographic "PSA" sticker, bottom centre, overlapping the red band.
  holo: { cx: 0.5, y: 0.69, w: 0.14, h: 0.295 },
  fugitiveInk: { color: '#e9b9bd', alpha: 0.15, lines: 9 },
};

export const BACK_LAYOUT = {
  blue: '#1d4c9a', // "PSA trademark blue" — estimate until sampled
  blueBandH: 0.68, // top portion is blue, bottom band is fugitive ink
  wordmark: { x: 0.06, w: 0.26 },
  logo: { cx: 0.5, size: 0.52 },
  qr: { x: 0.79, size: 0.5 },
  barcode: { x: 0.25, y: 0.74, w: 0.36, h: 0.13 },
  cert: { x: 0.68, y: 0.84, size: 0.1 },
};
