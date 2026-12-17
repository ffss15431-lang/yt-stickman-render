import * as THREE from 'three';

/** Deterministic PRNG so painted textures never shift across renders. */
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addDabs(ctx, w, h, rnd, colors, count, rxRange, ryRange, alphaRange) {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.globalAlpha = alphaRange[0] + rnd() * (alphaRange[1] - alphaRange[0]);
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    ctx.translate(rnd() * w, rnd() * h);
    ctx.rotate(rnd() * Math.PI);
    const rx = rxRange[0] + rnd() * (rxRange[1] - rxRange[0]);
    const ry = ryRange[0] + rnd() * (ryRange[1] - ryRange[0]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1.0;
}

function toTex(canvas, rx = 1, ry = 1, isColor = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Stitched leather dashboard texture + subtle pebble bump map. */
export function makeStitchedLeatherTextures() {
  const S = 512;
  const rnd = makeRng(1001);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#323744', '#1a1d24', '#3d4352'], 650, [4, 16], [3, 9], [0.06, 0.14]);

  // Subtle double contrast stitch seam near top edge
  ctx.strokeStyle = '#9aa8bd';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(S, 42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(S, 54); ctx.stroke();
  ctx.setLineDash([]);

  const cb = document.createElement('canvas'); cb.width = cb.height = S;
  const bctx = cb.getContext('2d');
  bctx.fillStyle = 'rgb(128,128,128)'; bctx.fillRect(0, 0, S, S);
  addDabs(bctx, S, S, rnd, ['rgb(156,156,156)', 'rgb(104,104,104)'], 900, [2, 5], [2, 5], [0.18, 0.35]);

  return {
    map: toTex(c, 2, 1, true),
    bumpMap: toTex(cb, 3, 2, false),
  };
}

/** Woven car-seat fabric texture. */
export function makeWovenFabricTexture(base = '#3a424f', accent = '#515c6e') {
  const S = 256;
  const rnd = makeRng(1022);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = accent;
  for (let y = 0; y < S; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < S; x += 8) {
      ctx.globalAlpha = 0.28 + rnd() * 0.16;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.globalAlpha = 1.0;
  return toTex(c, 4, 4, true);
}

/** High-resolution glowing digital car instrument cluster (speedometer, tach, gear, clock). */
export function makeDigitalClusterTexture(mph = 28, rpmNorm = 0.38, gear = 'D', warnSpike = false, isNight = false) {
  const W = 768, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  // Deep OLED bezel glass
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#09101c');
  bg.addColorStop(1, '#101d30');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 22); ctx.fill();
  ctx.strokeStyle = '#334b6b'; ctx.lineWidth = 6; ctx.stroke();

  // Left Tachometer arc
  const drawGauge = (cx, cy, r, frac, label, color, redStart = 0.78) => {
    ctx.strokeStyle = 'rgba(130, 175, 220, 0.22)';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();

    // Redline zone
    ctx.strokeStyle = 'rgba(255, 72, 58, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * (0.78 + 1.44 * redStart), Math.PI * 2.22);
    ctx.stroke();

    // Active arc
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * Math.min(1, frac)));
    ctx.stroke();

    // Tick marks
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.78 + 1.44 * (i / 10));
      ctx.strokeStyle = i >= 8 ? '#ff6a55' : '#b7d7f5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
      ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
      ctx.stroke();
    }

    // Glowing needle
    const na = Math.PI * (0.78 + 1.44 * Math.min(1, frac));
    ctx.strokeStyle = '#ff543d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
    ctx.stroke();
    ctx.fillStyle = '#d6e5f5';
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#7ea8cf';
    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 48);
  };

  drawGauge(155, 134, 82, rpmNorm, 'RPM x1000', '#38d3ff', 0.78);
  drawGauge(613, 134, 82, Math.min(1, mph / 120), 'SPEED', mph > 65 ? '#ff7c3b' : '#4be8ff', 0.75);

  // Center digital readout
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Segoe UI", sans-serif';
  ctx.fillText(String(Math.round(mph)).padStart(2, '0'), W / 2, 128);
  ctx.fillStyle = '#6fd3ff';
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.fillText('MPH', W / 2, 158);

  // Gear pill + clock + odometer
  ctx.fillStyle = '#182b44';
  ctx.beginPath(); ctx.roundRect(W / 2 - 90, 178, 180, 42, 10); ctx.fill();
  ctx.fillStyle = '#7effb2';
  ctx.font = 'bold 22px "Segoe UI", sans-serif';
  ctx.fillText(`GEAR  ${gear}`, W / 2 - 22, 206);
  ctx.fillStyle = '#cfe2f5';
  ctx.font = '600 18px "Segoe UI", sans-serif';
  ctx.fillText(isNight ? '11:42 PM' : '5:48 PM', W / 2 + 52, 206);

  if (warnSpike) {
    ctx.fillStyle = '#ff3d33';
    ctx.beginPath();
    ctx.moveTo(W / 2, 24); ctx.lineTo(W / 2 - 20, 56); ctx.lineTo(W / 2 + 20, 56); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px sans-serif';
    ctx.fillText('!', W / 2, 52);
  }

  return toTex(c, 1, 1, true);
}

/** Rich painted asphalt road with clean lane dashes, curb shoulder tint, and grain bump map. */
export function makeRoadTextures(repeatX = 1, repeatY = 5) {
  const S = 1024;
  const rnd = makeRng(2001);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');

  // Subtle crown gradient across road width
  const grad = ctx.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0.0, '#22262e');
  grad.addColorStop(0.22, '#2d323c');
  grad.addColorStop(0.5, '#333944');
  grad.addColorStop(0.78, '#2d323c');
  grad.addColorStop(1.0, '#22262e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle tire-wear tracks in each lane
  ctx.fillStyle = 'rgba(18, 20, 24, 0.24)';
  for (const tx of [200, 340, 684, 824]) {
    ctx.fillRect(tx - 24, 0, 48, S);
  }

  // Painted asphalt brush dabs & fine aggregate
  addDabs(ctx, S, S, rnd, ['#3e4552', '#262a33', '#49505e', '#1e2128'], 1100, [14, 48], [6, 18], [0.05, 0.13]);
  addDabs(ctx, S, S, rnd, ['#565e6d', '#191b20'], 900, [2, 5], [2, 5], [0.08, 0.20]);

  // Crisp double-amber center line or crisp dashed lane divider + subtle white edge lines
  ctx.fillStyle = '#e6b23e';
  for (let y = 24; y < S; y += 170) {
    ctx.beginPath(); ctx.roundRect(S * 0.5 - 12, y, 24, 96, 4); ctx.fill();
  }
  ctx.fillStyle = 'rgba(232, 236, 242, 0.65)';
  ctx.fillRect(36, 0, 14, S);
  ctx.fillRect(S - 50, 0, 14, S);

  // Roughness map with realistic rain puddles along shoulders & intersection
  const cr = document.createElement('canvas'); cr.width = cr.height = S;
  const rctx = cr.getContext('2d');
  rctx.fillStyle = 'rgb(208, 208, 208)'; rctx.fillRect(0, 0, S, S);
  const puddles = [
    [220, 320, 130, 74, 0.18],
    [760, 680, 145, 80, -0.25],
    [480, 160, 90, 50, 0.08],
    [160, 820, 105, 60, -0.14],
    [820, 250, 95, 52, 0.30],
  ];
  for (const [px, py, rx, ry, rot] of puddles) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
    ctx.fillStyle = 'rgba(12, 15, 20, 0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    rctx.save(); rctx.translate(px, py); rctx.rotate(rot);
    const rg = rctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx);
    rg.addColorStop(0, 'rgb(14,14,14)');
    rg.addColorStop(0.78, 'rgb(26,26,26)');
    rg.addColorStop(1, 'rgb(208,208,208)');
    rctx.fillStyle = rg;
    rctx.beginPath(); rctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); rctx.fill();
    rctx.restore();
  }

  const cb = document.createElement('canvas'); cb.width = cb.height = S;
  const bctx = cb.getContext('2d');
  bctx.fillStyle = 'rgb(128,128,128)'; bctx.fillRect(0, 0, S, S);
  addDabs(bctx, S, S, rnd, ['rgb(155,155,155)', 'rgb(100,100,100)'], 1100, [2, 6], [2, 6], [0.16, 0.32]);

  return {
    map: toTex(c, repeatX, repeatY, true),
    roughnessMap: toTex(cr, repeatX, repeatY, false),
    bumpMap: toTex(cb, repeatX, repeatY, false),
  };
}

/** Sidewalk stone tiles with subtle mortar seams and painted variation. */
export function makeSidewalkTextures(repeatX = 2, repeatY = 8) {
  const S = 512;
  const rnd = makeRng(2022);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7e756c'; ctx.fillRect(0, 0, S, S);

  const n = 4, step = S / n;
  const tones = ['#948a7f', '#897f75', '#9c9287', '#82786f'];
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
      // Soft top highlight bevel inside slab
      ctx.fillStyle = 'rgba(255, 245, 232, 0.10)';
      ctx.fillRect(col * step + 5, r * step + 4, step - 10, 8);
    }
  }
  addDabs(ctx, S, S, rnd, ['#696057', '#aba093'], 420, [10, 32], [4, 14], [0.05, 0.12]);
  return toTex(c, repeatX, repeatY, true);
}

/** Lineless painted architectural brick / facade texture + bump map. */
export function makeFacadeBrickTexture(palette, mortar = '#4e4139', repeatX = 2, repeatY = 3, seed = 3001) {
  const S = 512;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortar; ctx.fillRect(0, 0, S, S);

  const cb = document.createElement('canvas'); cb.width = cb.height = S;
  const bctx = cb.getContext('2d');
  bctx.fillStyle = 'rgb(75,75,75)'; bctx.fillRect(0, 0, S, S);

  const rows = 10, cols = 5;
  const bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + off + 3, y = r * bh + 3, w = bw - 6, h = bh - 6;
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,235,210,0.10)';
      ctx.fillRect(x + 3, y + 2, w - 6, h * 0.25);

      const bv = 175 + Math.floor(rnd() * 45);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.beginPath(); bctx.roundRect(x, y, w, h, 4); bctx.fill();
    }
  }
  addDabs(ctx, S, S, rnd, ['#ffffff', '#221712'], 380, [14, 38], [6, 14], [0.04, 0.10]);
  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(cb, repeatX, repeatY, false),
  };
}

/** Smooth metallic car paint with subtle painted brush sheen (zero harsh UV gradient seams). */
export function makeCarPaintTexture(baseHex, highlightHex, darkHex, seed = 4001) {
  const S = 512;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, [highlightHex, darkHex], 160, [24, 70], [8, 20], [0.03, 0.06]);
  return toTex(c, 1, 1, true);
}

/** Rich warm wood planks texture + bump map for workbenches and study desks. */
export function makeWoodTexture(base = '#6d4428', grain = '#432713', hi = '#9a6840', repeatX = 1, repeatY = 1, seed = 5001) {
  const S = 512;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);

  const cb = document.createElement('canvas'); cb.width = cb.height = S;
  const bctx = cb.getContext('2d');
  bctx.fillStyle = 'rgb(135,135,135)'; bctx.fillRect(0, 0, S, S);

  const planks = 4, ph = S / planks;
  for (let p = 0; p < planks; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(20,10,4,0.07)';
    ctx.fillRect(0, p * ph, S, ph);
    ctx.fillStyle = 'rgba(28, 16, 8, 0.35)';
    ctx.fillRect(0, p * ph, S, 3);
    bctx.fillStyle = 'rgb(75,75,75)';
    bctx.fillRect(0, p * ph, S, 4);
  }
  for (let i = 0; i < 110; i++) {
    const y0 = rnd() * S, amp = 3 + rnd() * 9, freq = 0.008 + rnd() * 0.01, ph0 = rnd() * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? hi : grain;
    ctx.globalAlpha = 0.14 + rnd() * 0.20;
    ctx.lineWidth = 1.5 + rnd() * 3.0;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 24) {
      const y = y0 + Math.sin(x * freq + ph0) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(cb, repeatX, repeatY, false),
  };
}

/** Quilted / paneled steel wall texture for Safety Engineering Lab. */
export function makeLabPanelTexture(repeatX = 4, repeatY = 2) {
  const S = 512;
  const rnd = makeRng(6001);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#33404f'; ctx.fillRect(0, 0, S, S);

  const g = 4, step = S / g;
  for (let r = 0; r < g; r++) {
    for (let col = 0; col < g; col++) {
      const x = col * step + 4, y = r * step + 4, w = step - 8, h = step - 8;
      ctx.fillStyle = (r + col) % 2 === 0 ? '#3b495b' : '#364354';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(200, 224, 248, 0.10)'; ctx.lineWidth = 2; ctx.stroke();
      // Subtle metallic corner rivets
      ctx.fillStyle = '#6f8299';
      for (const [rx, ry] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  addDabs(ctx, S, S, rnd, ['#4c5d73', '#242e3a'], 260, [14, 40], [8, 22], [0.04, 0.09]);
  return toTex(c, repeatX, repeatY, true);
}

/** Safety Engineering Lab floor with epoxy concrete + yellow/black hazard perimeter stripe. */
export function makeLabFloorTexture() {
  const S = 1024;
  const rnd = makeRng(6022);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a636e'; ctx.fillRect(0, 0, S, S);

  const n = 8, step = S / n;
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#656f7a' : '#58616c';
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
    }
  }
  addDabs(ctx, S, S, rnd, ['#7a8491', '#454c54'], 500, [18, 55], [10, 28], [0.05, 0.11]);

  // Painted yellow crash-test zone border
  ctx.strokeStyle = '#ebb834';
  ctx.lineWidth = 22;
  ctx.strokeRect(180, 180, S - 360, S - 360);
  return toTex(c, 1, 1, true);
}

/** Glowing Crash-Test Safety Blueprint Monitor Texture (Shot 3 background detail). */
export function makeBlueprintScreenTexture() {
  const W = 512, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1f38'; ctx.fillRect(0, 0, W, H);

  // Blueprint grid
  ctx.strokeStyle = 'rgba(85, 195, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Car side wireframe
  ctx.strokeStyle = '#6fe2ff'; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(85, 200); ctx.lineTo(95, 155); ctx.lineTo(175, 145); ctx.lineTo(225, 100);
  ctx.lineTo(345, 100); ctx.lineTo(405, 145); ctx.lineTo(430, 165); ctx.lineTo(430, 205);
  ctx.closePath(); ctx.stroke();
  for (const wx of [150, 365]) {
    ctx.beginPath(); ctx.arc(wx, 208, 28, 0, Math.PI * 2); ctx.stroke();
  }
  // Airbag + seatbelt highlights
  ctx.fillStyle = 'rgba(130, 240, 255, 0.25)';
  ctx.beginPath(); ctx.arc(240, 145, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffcf56'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(295, 118); ctx.lineTo(260, 180); ctx.stroke();

  ctx.fillStyle = '#b6efff';
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.fillText('SAFETY PROTOCOL v4.2 // AIRBAG + CRUMPLE ZONE', 24, 38);
  ctx.fillStyle = '#6dffb3';
  ctx.font = 'bold 17px "Segoe UI", sans-serif';
  ctx.fillText('IMPACT ABSORPTION: +92%', 24, 285);
  return toTex(c, 1, 1, true);
}

/** Professor Tullock's Chalkboard Texture with handwritten chalk effect + diagram. */
export function makeChalkboardTexture() {
  const W = 768, H = 480;
  const rnd = makeRng(7001);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, W * 0.65);
  g.addColorStop(0, '#213a30');
  g.addColorStop(1, '#12221b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle chalk smudge dust
  addDabs(ctx, W, H, rnd, ['rgba(235,245,235,0.08)', 'rgba(180,210,195,0.05)'], 180, [20, 65], [10, 35], [0.15, 0.35]);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#edf7ef';
  ctx.font = '900 54px "Segoe UI", sans-serif';
  ctx.fillText('SAFETY  ↑', W * 0.5, 118);

  ctx.fillStyle = '#ff9d8f';
  ctx.font = '900 54px "Segoe UI", sans-serif';
  ctx.fillText('CAUTION  ↓', W * 0.5, 206);

  // Chalk arrow & mini spike vs cushion sketch
  ctx.strokeStyle = '#85ebff';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(110, 260); ctx.lineTo(W - 110, 260); ctx.stroke();

  ctx.fillStyle = '#ffe58f';
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.fillText('PELTZMAN  EFFECT  //  RISK  COMPENSATION', W * 0.5, 330);

  // Mini chalk triangle spike icon
  ctx.strokeStyle = '#ff8c7a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(220, 415); ctx.lineTo(275, 375); ctx.lineTo(275, 430); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#c8e4d4';
  ctx.font = 'bold 24px "Segoe UI", sans-serif';
  ctx.fillText('=  0  SPEEDING', 430, 412);

  return toTex(c, 1, 1, true);
}

/** Dual-dial glowing Speedometer + Tachometer textures for Macro Footwell Shot 6a. */
export function makeSpeedoDialTexture(redline = false) {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;

  ctx.fillStyle = '#0c111a';
  ctx.beginPath(); ctx.arc(cx, cy, 246, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c8a9e'; ctx.lineWidth = 14; ctx.stroke();

  // Redline arc
  ctx.strokeStyle = '#ff382b'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(cx, cy, 186, -0.35, 0.85); ctx.stroke();

  // Scale ticks & numbers
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 10; i++) {
    const a = -2.4 + (i / 10) * 3.25;
    ctx.strokeStyle = i >= 8 ? '#ff5c4d' : '#d8e6f7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
    ctx.lineTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
    ctx.stroke();

    ctx.fillStyle = i >= 8 ? '#ff8478' : '#e6f0fa';
    ctx.font = 'bold 28px "Segoe UI", sans-serif';
    ctx.fillText(String(i * 12), cx + Math.cos(a) * 130, cy + Math.sin(a) * 130);
  }
  ctx.fillStyle = redline ? '#ff5544' : '#73d6ff';
  ctx.font = '900 36px "Segoe UI", sans-serif';
  ctx.fillText('MPH', cx, cy + 110);
  return toTex(c, 1, 1, true);
}

/** Yellow & black hazard chevron stripe texture for speed bump & safety barriers. */
export function makeHazardStripeTexture() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2228'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#f0ba2b';
  for (let i = -S; i < S * 2; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 + S, S); ctx.lineTo(i + S, S);
    ctx.closePath(); ctx.fill();
  }
  return toTex(c, 4, 1, true);
}

/** Perforated workshop pegboard texture with wood frame & hole grid. */
export function makePegboardTexture() {
  const W = 512, H = 384;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c7146'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#5c3c1e'; ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.fillStyle = '#2d1c0d';
  for (let y = 28; y < H - 20; y += 22) {
    for (let x = 28; x < W - 20; x += 22) {
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  return toTex(c, 1, 1, true);
}

/** Storefront sign texture (CAFE, AUTO, 24H MART, etc.). */
export function makeStoreSignTexture(label = 'CAFE', bgHex = '#1a2736', fgHex = '#ffcf66', borderHex = '#ff7b4a') {
  const W = 512, H = 160;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 18); ctx.fill();
  ctx.strokeStyle = borderHex; ctx.lineWidth = 10; ctx.stroke();
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Segoe UI", sans-serif';
  ctx.fillText(label, W / 2, H / 2 + 4);
  return toTex(c, 1, 1, true);
}

/** Green reflective Interstate Highway Gantry Sign texture. */
export function makeHighwaySignTexture(topText = 'EXIT 42  DOWNTOWN', subText = '2 MILES  ↗') {
  const W = 768, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#155c38';
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 18); ctx.fill();
  ctx.strokeStyle = '#eef5ef'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 12); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 60px "Segoe UI", sans-serif';
  ctx.fillText(topText, W / 2, H * 0.38);
  ctx.fillStyle = '#ffe169';
  ctx.font = 'bold 46px "Segoe UI", sans-serif';
  ctx.fillText(subText, W / 2, H * 0.72);
  return toTex(c, 1, 1, true);
}

/** Yellow diamond traffic sign ("BUMP" or "35 MPH"). */
export function makeRoadSignTexture(line1 = 'BUMP', line2 = '') {
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5c32c'; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#181818'; ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, S - 28, S - 28);
  ctx.fillStyle = '#181818';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = '900 54px "Segoe UI", sans-serif';
    ctx.fillText(line1, S / 2, S * 0.36);
    ctx.font = '900 62px "Segoe UI", sans-serif';
    ctx.fillText(line2, S / 2, S * 0.68);
  } else {
    ctx.font = '900 64px "Segoe UI", sans-serif';
    ctx.fillText(line1, S / 2, S * 0.52);
  }
  return toTex(c, 1, 1, true);
}

/** Crash-test yellow/black quadrant calibration target decal. */
export function makeCrashTargetTexture() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5c72c';
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16181c';
  ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI / 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.arc(S / 2, S / 2, S / 2 - 4, Math.PI, Math.PI * 1.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#16181c'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); ctx.stroke();
  return toTex(c, 1, 1, true);
}

/** Patterned Persian study rug texture for Gordon Tullock's study. */
export function makeStudyRugTexture() {
  const W = 512, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6e2324'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d4a857'; ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = '#20364c'; ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = '#c49645'; ctx.lineWidth = 4;
  ctx.strokeRect(66, 66, W - 132, H - 132);
  // Center medallion
  ctx.fillStyle = '#20364c';
  ctx.beginPath();
  ctx.moveTo(W / 2, 110); ctx.lineTo(W - 110, H / 2);
  ctx.lineTo(W / 2, H - 110); ctx.lineTo(110, H / 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e0b865'; ctx.lineWidth = 6; ctx.stroke();
  return toTex(c, 1, 1, true);
}

/** Framed academic wall chart / diploma texture for Study. */
export function makeStudyChartTexture() {
  const W = 384, H = 280;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe5cf'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#7c623d'; ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.fillStyle = '#2e241b';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('RISK COMPENSATION CURVE', W / 2, 52);
  ctx.strokeStyle = '#9c342a'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(58, 220); ctx.lineTo(58, 86);
  ctx.moveTo(58, 220); ctx.lineTo(330, 220);
  ctx.stroke();
  ctx.strokeStyle = '#235982'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(72, 102); ctx.quadraticCurveTo(180, 155, 315, 206);
  ctx.stroke();
  return toTex(c, 1, 1, true);
}

/** Tachometer dial texture to pair with Speedometer in Macro Footwell Shot 6a. */
export function makeTachDialTexture() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  ctx.fillStyle = '#0c111a';
  ctx.beginPath(); ctx.arc(cx, cy, 246, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c8a9e'; ctx.lineWidth = 14; ctx.stroke();
  ctx.strokeStyle = '#ff382b'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(cx, cy, 186, -0.35, 0.85); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 8; i++) {
    const a = -2.4 + (i / 8) * 3.25;
    ctx.strokeStyle = i >= 6 ? '#ff5c4d' : '#d8e6f7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
    ctx.lineTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
    ctx.stroke();
    ctx.fillStyle = i >= 6 ? '#ff8478' : '#e6f0fa';
    ctx.font = 'bold 34px "Segoe UI", sans-serif';
    ctx.fillText(String(i), cx + Math.cos(a) * 130, cy + Math.sin(a) * 130);
  }
  ctx.fillStyle = '#6fe2ff';
  ctx.font = '900 30px "Segoe UI", sans-serif';
  ctx.fillText('RPM x1000', cx, cy + 110);
  return toTex(c, 1, 1, true);
}

/** Grassy roadside terrain texture with subtle brush variation. */
export function makeGrassTexture(repeatX = 12, repeatY = 12) {
  const S = 256;
  const rnd = makeRng(8088);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3d5234'; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#4c6640', '#2e3f27', '#5a7548', '#4b4632'], 450, [8, 28], [4, 14], [0.12, 0.28]);
  return toTex(c, repeatX, repeatY, true);
}
