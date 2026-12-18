import * as THREE from 'three';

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

export function makeStitchedLeatherTextures() {
  const S = 512;
  const rnd = makeRng(1001);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#232730'; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#323744', '#1a1d24', '#3d4352'], 600, [4, 14], [3, 9], [0.06, 0.14]);
  ctx.strokeStyle = '#9aa8bd'; ctx.lineWidth = 3; ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(S, 42); ctx.stroke();
  ctx.setLineDash([]);
  return toTex(c, 2, 1, true);
}

export function makeWovenFabricTexture(base = '#3a424f', accent = '#515c6e') {
  const S = 256;
  const rnd = makeRng(1022);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = accent;
  for (let y = 0; y < S; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < S; x += 8) {
      ctx.globalAlpha = 0.25 + rnd() * 0.15;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.globalAlpha = 1.0;
  return toTex(c, 4, 4, true);
}

export function makeRoadTextures(repeatX = 1, repeatY = 6) {
  const S = 512;
  const rnd = makeRng(2001);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0.0, '#232730'); grad.addColorStop(0.5, '#343a46'); grad.addColorStop(1.0, '#232730');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#3e4552', '#262a33', '#49505e', '#1e2128'], 700, [8, 28], [4, 12], [0.05, 0.13]);
  ctx.fillStyle = '#e8b642';
  for (let y = 12; y < S; y += 86) {
    ctx.fillRect(S * 0.5 - 6, y, 12, 48);
  }
  ctx.fillStyle = 'rgba(235, 240, 245, 0.68)';
  ctx.fillRect(18, 0, 8, S);
  ctx.fillRect(S - 26, 0, 8, S);

  const cr = document.createElement('canvas'); cr.width = cr.height = S;
  const rctx = cr.getContext('2d');
  rctx.fillStyle = 'rgb(205,205,205)'; rctx.fillRect(0, 0, S, S);
  for (const [px, py, rx, ry] of [[120, 180, 65, 36], [380, 340, 72, 40], [240, 80, 45, 26]]) {
    rctx.fillStyle = 'rgb(24,24,24)';
    rctx.beginPath(); rctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); rctx.fill();
  }
  return {
    map: toTex(c, repeatX, repeatY, true),
    roughnessMap: toTex(cr, repeatX, repeatY, false),
  };
}

export function makeCarPaintTexture(baseHex, hiHex, darkHex, seed = 4001) {
  const S = 256;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, [hiHex, darkHex], 120, [14, 42], [6, 14], [0.04, 0.08]);
  return toTex(c, 1, 1, true);
}

export function makeFacadeBrickTexture(palette, mortar = '#4e4139', repeatX = 2, repeatY = 3, seed = 3001) {
  const S = 256;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortar; ctx.fillRect(0, 0, S, S);
  const rows = 8, cols = 4, bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  return toTex(c, repeatX, repeatY, true);
}

export function makeWoodTexture(base = '#6d4428', grain = '#432713', hi = '#9a6840', seed = 5001) {
  const S = 256;
  const rnd = makeRng(seed);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let p = 0; p < 4; p++) {
    ctx.fillStyle = 'rgba(28, 16, 8, 0.35)';
    ctx.fillRect(0, p * (S / 4), S, 2);
  }
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = i % 3 === 0 ? hi : grain;
    ctx.globalAlpha = 0.16 + rnd() * 0.18;
    ctx.lineWidth = 1.5 + rnd() * 2;
    const y0 = rnd() * S;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(S, y0 + (rnd() - 0.5) * 10); ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
  return toTex(c, 1, 1, true);
}

export function makeGrassTexture(rx = 8, ry = 8) {
  const S = 256;
  const rnd = makeRng(8088);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#486b3a'; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#5a8248', '#39572d', '#689152'], 380, [6, 22], [4, 12], [0.12, 0.28]);
  return toTex(c, rx, ry, true);
}

export function makeRiverTexture() {
  const S = 256;
  const rnd = makeRng(8123);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, S, 0);
  g.addColorStop(0, '#1e6e85'); g.addColorStop(0.5, '#339bb5'); g.addColorStop(1, '#1e6e85');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  addDabs(ctx, S, S, rnd, ['#7ce0f5', '#175469'], 180, [4, 10], [18, 42], [0.12, 0.24]);
  return toTex(c, 1, 6, true);
}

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

export function makeSignTexture(topText, subText = '', bgHex = '#155c38', fgHex = '#ffffff', borderHex = '#eef5ef') {
  const W = 768, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 18); ctx.fill();
  ctx.strokeStyle = borderHex; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 12); ctx.stroke();
  ctx.fillStyle = fgHex; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (subText) {
    ctx.font = '900 58px "Segoe UI", sans-serif';
    ctx.fillText(topText, W / 2, H * 0.36);
    ctx.fillStyle = '#ffe169';
    ctx.font = 'bold 46px "Segoe UI", sans-serif';
    ctx.fillText(subText, W / 2, H * 0.72);
  } else {
    ctx.font = '900 72px "Segoe UI", sans-serif';
    ctx.fillText(topText, W / 2, H * 0.52);
  }
  return toTex(c, 1, 1, true);
}

export function makeGpsScreenTexture(minsText = '65 MIN', subText = '+20 DELAY') {
  const W = 512, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1829'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#335275'; ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  // Jammed red route map
  ctx.strokeStyle = '#284566'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(40, 260); ctx.quadraticCurveTo(160, 80, 470, 90); ctx.stroke();
  ctx.strokeStyle = '#ff3d33'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(110, 195); ctx.lineTo(360, 115); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '900 66px "Segoe UI", sans-serif';
  ctx.fillText(minsText, W * 0.52, 225);
  ctx.fillStyle = '#ff725e';
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.fillText(subText, W * 0.52, 280);
  return toTex(c, 1, 1, true);
}

export function makeWarRoomChalkboardTexture() {
  const W = 768, H = 480;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, W * 0.65);
  g.addColorStop(0, '#213a30'); g.addColorStop(1, '#12221b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#edf7ef'; ctx.font = '900 44px "Segoe UI", sans-serif';
  ctx.fillText("BRAESS' PARADOX:", W * 0.5, 76);
  ctx.fillStyle = '#ffe58f'; ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.fillText('LESS ROADS = FASTER FLOW', W * 0.5, 128);
  // Diamond network diagram
  ctx.strokeStyle = '#74e8a8'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(150, 290); ctx.lineTo(384, 185); ctx.lineTo(618, 290);
  ctx.moveTo(150, 290); ctx.lineTo(384, 395); ctx.lineTo(618, 290);
  ctx.stroke();
  // Crossed-out shortcut link in middle
  ctx.strokeStyle = '#ff5c4d'; ctx.lineWidth = 7; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(384, 195); ctx.lineTo(384, 385); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff6b5c'; ctx.font = '900 28px "Segoe UI", sans-serif';
  ctx.fillText('SHORTCUT CLOSED', W * 0.5, 444);
  return toTex(c, 1, 1, true);
}

export function makeStudyRugTexture() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6e2324'; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#d4a857'; ctx.lineWidth = 18; ctx.strokeRect(24, 24, S - 48, S - 48);
  ctx.strokeStyle = '#20364c'; ctx.lineWidth = 10; ctx.strokeRect(48, 48, S - 96, S - 96);
  ctx.fillStyle = '#20364c';
  ctx.beginPath(); ctx.moveTo(S / 2, 110); ctx.lineTo(S - 110, S / 2); ctx.lineTo(S / 2, S - 110); ctx.lineTo(110, S / 2); ctx.closePath(); ctx.fill();
  return toTex(c, 1, 1, true);
}
