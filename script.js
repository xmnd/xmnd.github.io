// fraction of half-viewport
const PUPIL_MIN_RATIO               = 0.17;
const PUPIL_MAX_RATIO               = 0.46;
const SCLERA_RADIUS_RATIO_X         = 1.26;   // horizontal stretch
const SCLERA_RADIUS_RATIO_Y         = 0.67;  // vertical flatten
const SCLERA_OUTLINE_RATIO          = 0.02;
const SPHINCTER_THICKNESS_MIN_RATIO = 0.06;
const SPHINCTER_THICKNESS_MAX_RATIO = 0.17;
const SPHINCTER_RING_COUNT          = 6;
const SPHINCTER_COLORS = [
  '#FF6B6B',
  '#FF8E72',
  '#FD7F69'
];
const DILATOR_OUTER_RADIUS_RATIO    = 0.5*1.4;
const DILATOR_COLOR                 = '#ff6b6b9f';
const DILATOR_SPOKE_COUNT           = 72;     // number of radial lines
const DILATOR_SPOKE_MIN_WIDTH_RATIO = 0.01*1.4;  // at dT = 0
const DILATOR_SPOKE_MAX_WIDTH_RATIO = 0.03*1.4;   // at dT = 1
const DILATOR_SPOKE_COLORS = [
  '#FF6B6B',
  '#FF8E72',
  '#FD7F69'
];
const DILATOR_FADE_RATIO = 0.015;

// grab DOM elements
const canvas          = document.getElementById('irisCanvas');
const stressColorToggle = document.getElementById('stressColorToggle');
const ctx             = canvas.getContext('2d');
const sphincterSlider = document.getElementById('sphincterRange');
const dilatorSlider   = document.getElementById('dilatorRange');

// keep sliders inverse
sphincterSlider.addEventListener('input', () => {
  dilatorSlider.value = (1 - sphincterSlider.value).toFixed(2);
  draw();
});
dilatorSlider.addEventListener('input', () => {
  sphincterSlider.value = (1 - dilatorSlider.value).toFixed(2);
  draw();
});
stressColorToggle.addEventListener('change', draw);

function getStressColor(t) {
  const hue = (1 - t) * 120; // t=0→green(120), t=0.5→yellow(60), t=1→red(0)
  return `hsl(${hue},100%,50%)`;
}

// resize + initial draw
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function resizeCanvas() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  draw();
}

function draw() {
  // dynamic background
  const sT       = parseFloat(sphincterSlider.value);
  const gray     = Math.round(255 * sT);
  document.body.style.backgroundColor = `rgb(${gray},${gray},${gray})`;

  // dims and center
  const w        = canvas.width;
  const h        = canvas.height;
  const cx       = w / 2;
  const cy       = h / 2;
  const halfMin  = Math.min(w, h) / 2;

  // sclera ellipse radii + outline (both from halfMin)
  const sclRX     = halfMin * SCLERA_RADIUS_RATIO_X;
  const sclRY     = halfMin * SCLERA_RADIUS_RATIO_Y;
  const sclOutline= halfMin * SCLERA_OUTLINE_RATIO;

  // pupil radius by dilator tension
  const dT      = parseFloat(dilatorSlider.value);
  const pMin    = PUPIL_MIN_RATIO * halfMin;
  const pMax    = PUPIL_MAX_RATIO * halfMin;
  const pRadius = pMin + (pMax - pMin) * dT;

  // sphincter thickness & center
  const sphRatio = SPHINCTER_THICKNESS_MIN_RATIO +
                   (SPHINCTER_THICKNESS_MAX_RATIO - SPHINCTER_THICKNESS_MIN_RATIO) * sT;
  const sphW     = halfMin * sphRatio;
  const sphR     = pRadius + sphW / 2;

  // dilator inner/outer
  const dilOuterR    = DILATOR_OUTER_RADIUS_RATIO * halfMin;
  const dilInnerR    = sphR + sphW / 2;
  const dilThickness = dilOuterR - dilInnerR;
  const dilCenterR   = dilInnerR + dilThickness / 2;

  // stress color coding
  const useStressColors = stressColorToggle.checked;

  ctx.clearRect(0, 0, w, h);

  // sclera ellipse
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, sclRX, sclRY, 0, 0, Math.PI * 2);
  ctx.fill();

  // clip to sclera shape
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, sclRX, sclRY, 0, 0, Math.PI * 2);
  ctx.clip();

  // pupil
  const pupilGrad = ctx.createRadialGradient(
    cx - pRadius * 0.2, cy - pRadius * 0.2, pRadius * 0.1,
    cx,                  cy,                  pRadius
  );
  pupilGrad.addColorStop(0,   '#444');
  pupilGrad.addColorStop(0.7, '#000');
  pupilGrad.addColorStop(1,   '#000');

  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, pRadius, 0, Math.PI * 2);
  ctx.fill();

  // subtle catch-light on the pupil
  ctx.save();
  ctx.fillStyle   = 'rgba(255,255,255,0.6)';
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur  = pRadius * 0.15;
  ctx.beginPath();
  // position offset to upper-left inside pupil, size relative to pRadius
  ctx.ellipse(
    cx - pRadius * 0.35,      // x-offset
    cy - pRadius * 0.35,      // y-offset
    pRadius * 0.3,            // horizontal radius
    pRadius * 0.15,           // vertical radius
    -Math.PI / 3.4,           // rotation angle
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // sphincter rings
  const ringThickness   = sphW / SPHINCTER_RING_COUNT;
  const innerMostRadius = sphR - sphW / 2;

  for (let i = 0; i < SPHINCTER_RING_COUNT; i++) {
    const radius        = innerMostRadius + ringThickness * (i + 0.5);
    ctx.strokeStyle = useStressColors ? getStressColor(sT) : SPHINCTER_COLORS[i % SPHINCTER_COLORS.length];
    ctx.lineWidth       = ringThickness + 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }


  // dilator ring
  ctx.strokeStyle = DILATOR_COLOR;
  ctx.lineWidth   = dilThickness;
  ctx.beginPath();
  ctx.arc(cx, cy, dilCenterR, 0, Math.PI * 2);
  ctx.stroke();
  
  // dilator spokes
  // drive thickness by dT directly so high dilator tension → thick spokes
  const minSpokeW = halfMin * DILATOR_SPOKE_MIN_WIDTH_RATIO;
  const maxSpokeW = halfMin * DILATOR_SPOKE_MAX_WIDTH_RATIO;
  const spokeW    = minSpokeW + (maxSpokeW - minSpokeW) * dT;
  ctx.lineWidth   = spokeW;


  for (let i = 0; i < DILATOR_SPOKE_COUNT; i++) {
    ctx.strokeStyle = useStressColors ? getStressColor(dT) : DILATOR_SPOKE_COLORS[i % DILATOR_SPOKE_COLORS.length];
    const angle = (i / DILATOR_SPOKE_COUNT) * Math.PI * 2;
    const x1    = cx + dilInnerR * Math.cos(angle);
    const y1    = cy + dilInnerR * Math.sin(angle);
    const x2    = cx + dilOuterR * Math.cos(angle);
    const y2    = cy + dilOuterR * Math.sin(angle);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // fade‐out mask
  const fadeW = halfMin * DILATOR_FADE_RATIO;
  const innerF = dilOuterR - fadeW;
  const outerF = dilOuterR + fadeW;

  // build the gradient
  const fadeGrad = ctx.createRadialGradient(
    cx, cy, innerF,
    cx, cy, outerF
  );
  // transparent up to the very edge…
  fadeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  // …ramping to solid white just beyond the edge
  fadeGrad.addColorStop(0.55, 'rgba(255,255,255,1)');

  ctx.fillStyle = fadeGrad;
  // cover the whole clipped area
  ctx.fillRect(cx - sclRX, cy - sclRY, sclRX*2, sclRY*2);



  // remove clip
  ctx.restore();

  // sclera outline
  ctx.strokeStyle = '#000';
  ctx.lineWidth   = sclOutline;
  ctx.beginPath();
  ctx.ellipse(cx, cy, sclRX, sclRY, 0, 0, Math.PI * 2);
  ctx.stroke();
}

