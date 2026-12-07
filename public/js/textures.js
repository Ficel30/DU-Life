import * as THREE from 'three';

let sd = 11;
export const srnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const cache = new Map();

function cv(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function mk(c, rx = 1, ry = 1, color = true) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
function once(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
const shadeHex = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
export { shadeHex };

export const grassTex = () => once('grass', () => mk(cv(512, 512, (g, w, h) => {
  g.fillStyle = '#5ea547'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const x = srnd() * w, y = srnd() * h, s = 1 + srnd() * 3;
    g.fillStyle = ['#6bb552', '#559a40', '#4d9139', '#78c05c', '#629f45'][Math.floor(srnd() * 5)];
    g.fillRect(x, y, s, s * 2.2);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(40,80,30,.08)';
    g.beginPath(); g.arc(srnd() * w, srnd() * h, 20 + srnd() * 60, 0, 7); g.fill();
  }
})));

export const asphaltTex = () => once('asph', () => mk(cv(256, 256, (g, w, h) => {
  g.fillStyle = '#3d4247'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6000; i++) { const v = 50 + srnd() * 40; g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(srnd() * w, srnd() * h, 1.5, 1.5); }
})));

export const paverTex = (c = '#d8c6a2') => once('pav' + c, () => mk(cv(256, 256, (g, w, h) => {
  g.fillStyle = shadeHex(c, 0.78); g.fillRect(0, 0, w, h);
  const bw = 64, bh = 32;
  for (let y = 0; y < h; y += bh) for (let x = -bw; x < w + bw; x += bw) {
    const ox = (y / bh) % 2 ? bw / 2 : 0;
    g.fillStyle = shadeHex(c, 0.92 + srnd() * 0.14);
    g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4);
  }
})));

export const facadeTex = (o) => {
  const key = 'fac' + JSON.stringify(o);
  return once(key, () => {
    const { wall = '#f2efe6', glass = '#8fb9d6', frame = '#ffffff', band = null, cols = 8, rows = 4, style = 'win', lit = 0.45 } = o;
    const cw = 64, ch = 64, W = cols * cw, H = rows * ch;
    const litMask = [];
    const map = cv(W, H, (g) => {
      g.fillStyle = wall; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${srnd() * 0.04})`; g.fillRect(srnd() * W, srnd() * H, 3, 3); }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cw, y = r * ch;
        if (band) { g.fillStyle = band; g.fillRect(x, y + ch - 7, cw, 7); }
        if (style === 'louvre') {
          g.fillStyle = frame; g.fillRect(x + 12, y + 12, 40, 38);
          for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? glass : shadeHex(glass, 0.8); g.fillRect(x + 15, y + 15 + k * 5.6, 34, 4.6); }
        } else {
          g.fillStyle = frame; g.fillRect(x + 11, y + 10, 42, 40);
          const gr = g.createLinearGradient(x, y + 12, x + 40, y + 50);
          gr.addColorStop(0, shadeHex(glass, 1.25)); gr.addColorStop(0.55, glass); gr.addColorStop(1, shadeHex(glass, 0.7));
          g.fillStyle = gr; g.fillRect(x + 14, y + 13, 36, 34);
          g.fillStyle = frame; g.fillRect(x + 31, y + 13, 2, 34);
          g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 16, y + 44); g.lineTo(x + 26, y + 15); g.lineTo(x + 30, y + 15); g.lineTo(x + 20, y + 44); g.fill();
        }
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 10, y + 51, 44, 3);
        litMask.push(srnd() < lit);
      }
    });
    const em = cv(W, H, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      let i = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (litMask[i++]) { g.fillStyle = ['#ffd27a', '#ffe3a3', '#fff1c9'][Math.floor(srnd() * 3)]; g.fillRect(c * cw + 14, r * ch + 13, 36, 34); }
      }
    });
    return { map: mk(map), em: mk(em) };
  });
};

export const roofTex = (c) => once('roof' + c, () => mk(cv(128, 128, (g, w, h) => {
  for (let x = 0; x < w; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, shadeHex(c, 0.78)); gr.addColorStop(0.5, shadeHex(c, 1.12)); gr.addColorStop(1, shadeHex(c, 0.78));
    g.fillStyle = gr; g.fillRect(x, 0, 16, h);
  }
})));

export const concreteTex = (c = '#cfcac0') => once('con' + c, () => mk(cv(128, 128, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${srnd() * 0.06})`; g.fillRect(srnd() * w, srnd() * h, 2, 2); }
})));

export const tilesTex = (a = '#e9e4da', b = '#d9d2c4', n = 4) => once('til' + a + b + n, () => mk(cv(256, 256, (g, w, h) => {
  const s = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s, y * s, s, s); g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeRect(x * s, y * s, s, s); }
})));

export const woodTex = (c = '#9a6a3c') => once('wood' + c, () => mk(cv(256, 256, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = shadeHex(c, 0.88 + srnd() * 0.2); g.fillRect(0, y, w, 30);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 30, w, 2);
    for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(60,30,10,${0.08 + srnd() * 0.1})`; g.beginPath(); const yy = y + srnd() * 30; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy); g.stroke(); }
  }
})));

export const carpetTex = (c = '#8c2f39') => once('car' + c, () => mk(cv(128, 128, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${srnd() * 0.05})`; g.fillRect(srnd() * w, srnd() * h, 1, 1); }
})));

export const ankaraTex = (seed = 1) => once('ank' + seed, () => mk(cv(256, 256, (g, w, h) => {
  const pal = [['#e4572e', '#ffc914', '#17bebb', '#2e282a'], ['#7b2cbf', '#ff9e00', '#2ec4b6', '#1b1b1e'], ['#0b6e4f', '#f4d35e', '#ee964b', '#f95738'], ['#1d4e89', '#f6ae2d', '#f26419', '#33658a']][seed % 4];
  g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
    g.fillStyle = pal[1]; g.beginPath(); g.arc(x + 32, y + 32, 24, 0, 7); g.fill();
    g.fillStyle = pal[2]; g.beginPath(); g.arc(x + 32, y + 32, 14, 0, 7); g.fill();
    g.fillStyle = pal[3]; g.beginPath(); g.arc(x + 32, y + 32, 6, 0, 7); g.fill();
    g.fillStyle = pal[3]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y); g.lineTo(x, y + 10); g.fill();
    g.fillStyle = pal[1]; g.fillRect(x + 60, y + 28, 8, 8);
  }
})));

export function textCanvas(lines, o = {}) {
  const { w = 1024, h = 256, bg = '#173a2b', fg = '#ffffff', font = 'Baloo 2', size = 96, sub = 46, radius = 0, border = null } = o;
  return cv(w, h, (g) => {
    if (bg) {
      g.fillStyle = bg;
      if (radius) { g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill(); } else g.fillRect(0, 0, w, h);
    }
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const [a, b] = Array.isArray(lines) ? lines : [lines];
    let s = size; g.font = `800 ${s}px "${font}", sans-serif`;
    while (g.measureText(a).width > w * 0.9 && s > 20) { s -= 4; g.font = `800 ${s}px "${font}", sans-serif`; }
    g.fillText(a, w / 2, b ? h * 0.4 : h / 2);
    if (b) { let t = sub; g.font = `700 ${t}px "${font}", sans-serif`; while (g.measureText(b).width > w * 0.9 && t > 14) { t -= 2; g.font = `700 ${t}px "${font}", sans-serif`; } g.globalAlpha = 0.85; g.fillText(b, w / 2, h * 0.76); }
  });
}
export const signTex = (lines, o) => { const t = new THREE.CanvasTexture(textCanvas(lines, o)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export const boardTex = (lines) => signTex(lines, { bg: '#f7f7f2', fg: '#1d3557', size: 70, sub: 40, border: '#9aa3ad' });
export const posterTex = (i) => once('pos' + i, () => {
  const sets = [['WIZKID', 'LIVE'], ['JESUS', 'IS LORD'], ['REAL', 'MADRID'], ['FOCUS', 'FIRST CLASS'], ['BURNA', 'BOY'], ['STAY', 'BLESSED']];
  const bgs = ['#1d1a16', '#7b2cbf', '#f4f1ea', '#d2552d', '#0b6e4f', '#2f6fde'];
  const fgs = ['#ffc22e', '#fff', '#1d3557', '#fff', '#f4d35e', '#fff'];
  const t = new THREE.CanvasTexture(textCanvas(sets[i % 6], { w: 256, h: 360, size: 64, sub: 44, bg: bgs[i % 6], fg: fgs[i % 6] }));
  t.colorSpace = THREE.SRGBColorSpace; return t;
});

// A clean white place label with an icon, like the place pills in Lagos Life: [icon] Name / small subtitle.
export function pillCanvas(icon, name, sub, color = '#173a2b') {
  return cv(1024, 220, (g, w, h) => {
    g.font = '800 78px "Baloo 2", sans-serif'; const nw = g.measureText(name).width;
    g.font = '700 40px "Nunito", sans-serif'; const sw = sub ? g.measureText(sub).width : 0;
    const iw = icon ? 120 : 0, tw = Math.min(1000, Math.max(nw, sw) + iw + 70), x = (w - tw) / 2, ph = sub ? 176 : 124, y = (h - ph) / 2;
    g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
    g.fillStyle = 'rgba(255,255,255,.97)'; g.beginPath(); g.roundRect(x, y, tw, ph, ph / 2); g.fill();
    g.shadowColor = 'transparent';
    if (icon) { g.fillStyle = '#eef4ee'; g.beginPath(); g.arc(x + 70, h / 2, 46, 0, 7); g.fill(); g.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, x + 70, h / 2 + 4); }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = '800 78px "Baloo 2", sans-serif';
    g.fillText(name, x + iw + 32, sub ? h / 2 - 22 : h / 2 + 4);
    if (sub) { g.font = '700 40px "Nunito", sans-serif'; g.fillStyle = '#6b7268'; g.fillText(sub, x + iw + 34, h / 2 + 40); }
  });
}
export function tagCanvas(name, sub, accent = '#ffc22e') {
  return cv(512, 128, (g, w, h) => {
    g.font = '700 32px "Nunito", sans-serif'; const sw = sub ? g.measureText(sub).width : 0;
    g.font = '800 54px "Baloo 2", sans-serif';
    const tw = Math.min(500, Math.max(g.measureText(name).width, sw) + 56);
    const x = (w - tw) / 2;
    g.fillStyle = 'rgba(15,30,24,.82)'; g.beginPath(); g.roundRect(x, 8, tw, sub ? 108 : 72, 24); g.fill();
    g.fillStyle = accent; g.beginPath(); g.roundRect(x, 8, 10, sub ? 108 : 72, [24, 0, 0, 24]); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2 + 4, 46);
    if (sub) { g.font = '700 32px "Nunito", sans-serif'; g.fillStyle = '#cfe3d6'; g.fillText(sub, w / 2 + 4, 92); }
  });
}
export function bubbleCanvas(text) {
  return cv(512, 160, (g, w) => {
    g.font = '700 36px "Nunito", sans-serif';
    const words = text.split(' '); const lines = []; let cur = '';
    for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (g.measureText(t).width > 440) { lines.push(cur); cur = wd; } else cur = t; }
    if (cur) lines.push(cur);
    const L = lines.slice(0, 3); if (lines.length > 3) L[2] += '…';
    const bw = Math.max(...L.map(l => g.measureText(l).width)) + 44, bh = L.length * 40 + 26;
    const x = (w - bw) / 2, y = 150 - bh - 14;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, bw, bh, 22); g.fill();
    g.beginPath(); g.moveTo(w / 2 - 12, y + bh); g.lineTo(w / 2, y + bh + 14); g.lineTo(w / 2 + 12, y + bh); g.fill();
    g.fillStyle = '#1d1a16'; g.textAlign = 'center'; g.textBaseline = 'middle';
    L.forEach((l, i) => g.fillText(l, w / 2, y + 33 + i * 40));
  });
}
