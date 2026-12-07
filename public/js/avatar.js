import * as THREE from 'three';
import { SKINS } from './config.js';
import { ankaraTex, tagCanvas, bubbleCanvas } from './textures.js';

const mats = new Map();
export function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0, ...o }));
  return mats.get(k);
}
const geos = new Map();
const G = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
const cap = (r, l) => G('cap' + r + l, () => new THREE.CapsuleGeometry(r, l, 4, 10));
const sph = (r, w = 14, h = 10) => G('sph' + r + w, () => new THREE.SphereGeometry(r, w, h));
const box = (x, y, z) => G('box' + x + y + z, () => new THREE.BoxGeometry(x, y, z));
const cyl = (a, b, h, s = 12) => G('cyl' + a + b + h + s, () => new THREE.CylinderGeometry(a, b, h, s));

function M(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = false; return o;
}

export function createAvatar(look = {}) {
  const L = { g: 'M', skin: 2, hair: 0, hc: '#1b130e', top: '#2f6fde', outfit: 'casual', gl: 0, ank: 0, ...look };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = mat(SKINS[L.skin] || SKINS[2]);
  const hairM = mat(L.hc, { roughness: 0.9 });
  const F = L.g === 'F';
  const H = F ? 0.96 : 1;

  let topM, legM, sleeveLong = false, skirt = null, gown = false;
  const navy = mat('#25304a'), dark = mat('#2b2d3a');
  if (L.outfit === 'corporate') { topM = mat('#f6f6f2'); legM = F ? skin : dark; sleeveLong = true; skirt = F ? navy : null; }
  else if (L.outfit === 'native') { const t = ankaraTex(L.ank); topM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); legM = F ? skin : mat('#3b2b20'); sleeveLong = true; gown = true; }
  else { topM = mat(L.top); legM = mat(F ? '#3b5b8a' : '#34507a'); }

  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.1 * s, 0.92 * H, 0);
    g.add(M(cap(0.07, 0.7 * H), legM, 0, -0.43 * H, 0));
    g.add(M(box(0.13, 0.08, 0.26), mat(L.outfit === 'corporate' ? '#141414' : '#f2f2f2'), 0, -0.86 * H, 0.04));
    body.add(g); legs.push(g);
  }
  // hips
  body.add(M(cap(0.17, 0.08), F && skirt ? skirt : (gown && F ? topM : legM), 0, 0.95 * H, 0)).scale.set(1.05, 1, 0.75);
  if (skirt) { const sk = M(cyl(0.2, 0.28, 0.5, 14), skirt, 0, 0.72 * H, 0); body.add(sk); }
  if (gown) {
    const gw = M(cyl(0.21, F ? 0.33 : 0.27, F ? 0.82 : 0.55, 16), topM, 0, F ? 0.52 : 0.72, 0); body.add(gw);
  }
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.95 * H; body.add(torso);
  const ch = M(cap(0.19, 0.32), topM, 0, 0.3, 0); ch.scale.set(1.08, 1, 0.72); torso.add(ch);
  if (L.outfit === 'corporate' && !F) torso.add(M(box(0.05, 0.3, 0.02), mat('#8a1c2b'), 0, 0.32, 0.15));
  if (L.outfit === 'corporate') torso.add(M(box(0.16, 0.05, 0.05), mat('#f6f6f2'), 0, 0.55, 0.06));
  // neck + head
  torso.add(M(cyl(0.055, 0.06, 0.12), skin, 0, 0.62, 0));
  const head = new THREE.Group(); head.position.y = 0.79; torso.add(head);
  const hd = M(sph(0.135, 20, 16), skin, 0, 0, 0); hd.scale.set(1, 1.1, 1); head.add(hd);
  head.add(M(sph(0.04, 8, 6), skin, 0, -0.01, 0.13)); // nose
  for (const s of [-1, 1]) {
    head.add(M(sph(0.022, 8, 6), mat('#ffffff'), 0.048 * s, 0.025, 0.115));
    head.add(M(sph(0.013, 8, 6), mat('#1b130e'), 0.048 * s, 0.025, 0.132));
    head.add(M(box(0.05, 0.012, 0.01), hairM, 0.05 * s, 0.07, 0.125));
    head.add(M(sph(0.03, 8, 6), skin, 0.135 * s, 0, 0)); // ears
  }
  const mouth = M(G('mouth', () => new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI)), mat('#5b2a22'), 0, -0.06, 0.122);
  mouth.rotation.z = Math.PI; head.add(mouth);
  if (L.gl) {
    for (const s of [-1, 1]) { const r = M(G('lens', () => new THREE.TorusGeometry(0.032, 0.006, 6, 16)), mat('#111'), 0.05 * s, 0.025, 0.14); head.add(r); }
    head.add(M(box(0.03, 0.006, 0.006), mat('#111'), 0, 0.03, 0.142));
  }
  // hair
  const capHair = (sc = 1) => { const m = M(G('hcap', () => new THREE.SphereGeometry(0.142, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)), hairM, 0, 0.012, -0.004); m.scale.set(sc, 1.1 * sc, sc); head.add(m); };
  if (!F) {
    if (L.hair === 0 || L.hair === 2) capHair(L.hair === 2 ? 1.03 : 1);
    if (L.hair === 1) { capHair(); head.add(M(sph(0.2, 16, 12), hairM, 0, 0.08, -0.02)); }
    if (L.hair === 3) { capHair(1.02); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 1.4 - Math.PI * 0.2; const d = M(cyl(0.018, 0.016, 0.26, 6), hairM, Math.sin(a + Math.PI / 2) * 0.13, -0.06, -Math.cos(a + Math.PI / 2) * 0.13 - 0.02); head.add(d); } }
  } else {
    capHair(1.03);
    if (L.hair === 0) for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.032; head.add(M(cyl(0.014, 0.012, 0.5, 6), hairM, x, -0.18, -0.12 - Math.abs(x) * 0.2)); }
    if (L.hair === 1) head.add(M(sph(0.11, 14, 10), hairM, 0, 0.13, -0.08));
    if (L.hair === 2) head.add(M(sph(0.075, 12, 8), hairM, 0, 0.17, -0.03));
    if (L.hair === 3) { const w = M(box(0.3, 0.42, 0.08), hairM, 0, -0.14, -0.1); head.add(w); for (const s of [-1, 1]) head.add(M(box(0.06, 0.34, 0.12), hairM, 0.13 * s, -0.1, 0.0)); }
    if (L.hair === 4) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; head.add(M(sph(0.045, 8, 6), hairM, Math.cos(a) * 0.12, 0.08 + Math.sin(i) * 0.03, Math.sin(a) * 0.12 - 0.01)); }
  }
  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.25 * s, 0.5, 0); torso.add(g);
    g.add(M(cap(0.05, 0.46), sleeveLong ? topM : skin, 0, -0.27, 0));
    if (!sleeveLong) g.add(M(cap(0.064, 0.12), topM, 0, -0.08, 0));
    g.add(M(sph(0.05, 10, 8), skin, 0, -0.55, 0));
    arms.push(g);
  }
  if (L.outfit === 'casual' || L.outfit === 'corporate') torso.add(M(box(0.24, 0.3, 0.1), mat(L.outfit === 'corporate' ? '#3b2b20' : '#7a5230'), 0, 0.32, -0.17)); // backpack/bag

  let anim = 'idle', ph = Math.random() * 6, tag = null, bub = null, bubT = 0;
  // a ball for football / basketball moves, hidden otherwise
  const ball = new THREE.Mesh(sph(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.6 })); ball.castShadow = true; ball.visible = false; root.add(ball);
  // a small cup used when bathing (bucket bath: pour water over yourself)
  const cupM = new THREE.Mesh(cyl(0.06, 0.05, 0.1, 10), mat('#ffc22e')); cupM.visible = false; arms[1].add(cupM); cupM.position.set(0, -0.62, 0.04);
  const SPORT = { kick: '#f4f4f4', dribble: '#e8762b', shoot: '#e8762b' };
  const A = {
    root, look: L,
    setAnim(a) {
      if (a === anim) return; anim = a; body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); torso.rotation.set(0, 0, 0);
      ball.visible = !!SPORT[a]; if (SPORT[a]) ball.material.color.set(SPORT[a]);
      cupM.visible = a === 'bath';
    },
    get anim() { return anim; },
    update(dt, speed = 0) {
      ph += dt * (anim === 'walk' || anim === 'run' ? 3 + speed * 1.25 : anim === 'kick' || anim === 'dribble' ? 9 : anim === 'bath' || anim === 'wash' ? 5 : 2);
      const s = Math.sin(ph);
      if (anim === 'walk' || anim === 'run') {
        const a = anim === 'run' ? 0.85 : 0.55;
        legs[0].rotation.x = s * a; legs[1].rotation.x = -s * a;
        arms[0].rotation.x = -s * a * 0.8; arms[1].rotation.x = s * a * 0.8;
        arms[0].rotation.z = -0.06; arms[1].rotation.z = 0.06;
        body.position.y = Math.abs(Math.cos(ph)) * (anim === 'run' ? 0.07 : 0.035);
        torso.rotation.x = anim === 'run' ? 0.12 : 0.03; torso.rotation.y = s * 0.06;
      } else if (anim === 'sit') {
        legs[0].rotation.x = legs[1].rotation.x = -1.45;
        arms[0].rotation.x = arms[1].rotation.x = -0.6; arms[0].rotation.z = arms[1].rotation.z = 0;
        body.position.y = -0.46 * H; torso.rotation.set(-0.05 + s * 0.01, 0, 0);
      } else if (anim === 'sleep') {
        body.rotation.x = -Math.PI / 2; body.position.set(0, 0.62, 0.85);
        legs[0].rotation.x = legs[1].rotation.x = 0; arms[0].rotation.x = arms[1].rotation.x = 0; torso.rotation.set(0, 0, 0);
        torso.scale.y = 1 + s * 0.008;
      } else if (anim === 'wave') {
        arms[1].rotation.z = 2.6 + s * 0.35; arms[1].rotation.x = 0; arms[0].rotation.set(0, 0, -0.08);
        legs[0].rotation.x = legs[1].rotation.x = 0; body.position.y = 0; torso.rotation.set(0, 0, 0);
      } else if (anim === 'dance') {
        legs[0].rotation.x = Math.max(0, s) * 0.5; legs[1].rotation.x = Math.max(0, -s) * 0.5;
        arms[0].rotation.z = -1.2 - s * 0.6; arms[1].rotation.z = 1.2 - s * 0.6; arms[0].rotation.x = arms[1].rotation.x = 0;
        body.position.y = Math.abs(s) * 0.08; torso.rotation.set(0, s * 0.3, 0);
      } else if (anim === 'study') {
        legs[0].rotation.x = legs[1].rotation.x = -1.45; body.position.y = -0.46 * H;
        arms[0].rotation.set(-1.1, 0, 0.2); arms[1].rotation.set(-1.1 + s * 0.05, 0, -0.2); torso.rotation.set(0.25, 0, 0);
      } else if (anim === 'bath') {
        // scrub with the left hand in circles; every few seconds lift the cup and pour water over the head
        const pour = (ph % 12) > 9;
        legs[0].rotation.x = legs[1].rotation.x = 0; body.position.y = 0;
        torso.rotation.set(pour ? -0.05 : 0.18, Math.sin(ph * 0.5) * 0.15, 0);
        arms[0].rotation.set(-1.2 + Math.cos(ph) * 0.35, 0, 0.5 + Math.sin(ph) * 0.35);
        arms[1].rotation.set(pour ? -2.9 : -0.5 + s * 0.1, 0, pour ? 0.2 : -0.3);
      } else if (anim === 'wash') {
        // crouched over the basin, both hands rubbing clothes back and forth
        legs[0].rotation.x = legs[1].rotation.x = -1.25; body.position.y = -0.42 * H;
        torso.rotation.set(0.55, 0, 0);
        arms[0].rotation.set(-1.0 + s * 0.35, 0, 0.25); arms[1].rotation.set(-1.0 - s * 0.35, 0, -0.25);
      } else if (anim === 'kick') {
        // jog with the ball at your feet; a strong kick every stride cycle
        const k = Math.max(0, Math.sin(ph * 0.5)), kick = k > 0.92;
        legs[0].rotation.x = kick ? -1.3 : s * 0.8; legs[1].rotation.x = -s * 0.8;
        arms[0].rotation.set(-s * 0.7, 0, -0.25); arms[1].rotation.set(s * 0.7, 0, 0.25);
        body.position.y = Math.abs(Math.cos(ph)) * 0.06; torso.rotation.set(0.15, s * 0.08, 0);
        ball.position.set(0.12, 0.12 + Math.abs(Math.sin(ph)) * 0.05, 0.42 + (kick ? 0.9 : k * 0.25));
        ball.rotation.x += dt * 12;
      } else if (anim === 'dribble') {
        // run while bouncing the ball with the right hand
        legs[0].rotation.x = s * 0.75; legs[1].rotation.x = -s * 0.75;
        arms[0].rotation.set(-s * 0.6, 0, -0.2); const b = Math.abs(Math.sin(ph * 0.6));
        arms[1].rotation.set(-0.7 + b * 0.5, 0, -0.35);
        body.position.y = Math.abs(Math.cos(ph)) * 0.06; torso.rotation.set(0.12, 0, 0);
        ball.position.set(0.34, 0.13 + b * 0.75, 0.22);
      } else if (anim === 'shoot') {
        // crouch, jump with arms up, release the ball in an arc, then reset
        const t = (ph % (Math.PI * 2)) / (Math.PI * 2);
        const crouch = t < 0.3, air = t >= 0.3 && t < 0.55;
        legs[0].rotation.x = legs[1].rotation.x = crouch ? -0.7 : 0;
        body.position.y = crouch ? -0.18 : air ? Math.sin((t - 0.3) / 0.25 * Math.PI) * 0.35 : 0;
        const up = crouch ? -1.4 : -2.9;
        arms[0].rotation.set(up, 0, 0.1); arms[1].rotation.set(up, 0, -0.1); torso.rotation.set(0, 0, 0);
        if (t < 0.5) ball.position.set(0, crouch ? 1.15 : 1.55 + body.position.y + 0.55, 0.25);
        else { const f = (t - 0.5) / 0.5; ball.position.set(0, 2.2 + Math.sin(f * Math.PI) * 1.4, 0.25 + f * 4.5); }
      } else {
        legs[0].rotation.x = legs[1].rotation.x = 0; arms[0].rotation.set(0, 0, -0.07 - s * 0.01); arms[1].rotation.set(0, 0, 0.07 + s * 0.01);
        body.position.y = 0; torso.rotation.set(0, 0, 0); torso.scale.y = 1 + s * 0.006;
      }
      if (bub) { bubT -= dt; if (bubT < 0.6) bub.material.opacity = Math.max(0, bubT / 0.6); if (bubT <= 0) { root.remove(bub); bub.material.map.dispose(); bub.material.dispose(); bub = null; } }
    },
    setTag(name, sub, accent) {
      if (tag) { root.remove(tag); tag.material.map.dispose(); tag.material.dispose(); }
      const t = new THREE.CanvasTexture(tagCanvas(name, sub, accent)); t.colorSpace = THREE.SRGBColorSpace;
      tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
      tag.scale.set(2.2, 0.55, 1); tag.position.y = 2.25; tag.renderOrder = 5; root.add(tag);
    },
    showTag(v) { if (tag) tag.visible = v; },
    say(text) {
      if (bub) { root.remove(bub); bub.material.map.dispose(); bub.material.dispose(); }
      const t = new THREE.CanvasTexture(bubbleCanvas(text)); t.colorSpace = THREE.SRGBColorSpace;
      bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
      bub.scale.set(3.2, 1, 1); bub.position.y = 2.95; bub.renderOrder = 6; root.add(bub); bubT = 6;
    },
    dispose() { root.traverse(o => { if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } }); }
  };
  return A;
}
