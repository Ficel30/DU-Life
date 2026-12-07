import * as THREE from 'three';
import { mat } from './avatar.js';
import { woodTex, tilesTex, carpetTex, posterTex, boardTex, signTex, concreteTex } from './textures.js';

function bx(w, h, d, m, x, y, z, p) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (p || null)?.add(o); return o; }
function rp(t, x, y) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(x, y); return c; }

// A room shell: floor, four walls with a door gap in the front (+z) wall. Walls facing the camera get hidden by main.js.
function shell(w, d, o = {}) {
  const g = new THREE.Group(), walls = [], h = o.h || 3.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: rp(o.floor || tilesTex(), w / 2, d / 2), roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const wm = new THREE.MeshStandardMaterial({ color: o.wall || '#efe8da', roughness: 0.9 });
  const skirt = mat(o.skirt || '#8a6a4a');
  const addWall = (len, x, z, ry, n) => {
    const wg = new THREE.Group(); wg.position.set(x, 0, z); wg.rotation.y = ry; g.add(wg);
    bx(len, h, 0.2, wm, 0, h / 2, 0, wg); bx(len, 0.18, 0.24, skirt, 0, 0.09, 0, wg);
    walls.push({ g: wg, n }); return wg;
  };
  addWall(w, 0, -d / 2, 0, [0, -1]);
  addWall(d, -w / 2, 0, Math.PI / 2, [-1, 0]);
  addWall(d, w / 2, 0, Math.PI / 2, [1, 0]);
  const gap = o.gap || 1.8, side = (w - gap) / 2;
  const fw = new THREE.Group(); g.add(fw); walls.push({ g: fw, n: [0, 1] });
  bx(side, h, 0.2, wm, -w / 2 + side / 2, h / 2, d / 2, fw); bx(side, h, 0.2, wm, w / 2 - side / 2, h / 2, d / 2, fw); bx(gap, h - 2.4, 0.2, wm, 0, 2.4 + (h - 2.4) / 2, d / 2, fw);
  const doorFrame = mat('#5a3d24'); bx(0.12, 2.4, 0.26, doorFrame, -gap / 2, 1.2, d / 2, g); bx(0.12, 2.4, 0.26, doorFrame, gap / 2, 1.2, d / 2, g);
  const mat2 = new THREE.Mesh(new THREE.PlaneGeometry(gap, 1), mat('#7a2e2e')); mat2.rotation.x = -Math.PI / 2; mat2.position.set(0, 0.01, d / 2 - 0.7); g.add(mat2);
  return { g, walls, h, bounds: { minX: -w / 2 + 0.45, maxX: w / 2 - 0.45, minZ: -d / 2 + 0.45, maxZ: d / 2 - 0.3 }, exit: { x: 0, z: d / 2 - 0.5 }, spawn: { x: 0, z: d / 2 - 1.6, ry: Math.PI } };
}
function windowOn(g, x, y, z, ry, w = 1.6, h = 1.2, louvre = true) {
  const win = new THREE.Group(); win.position.set(x, y, z); win.rotation.y = ry; g.add(win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#bfe6ff' })); sky.position.z = 0.115; win.add(sky);
  const fr = mat('#ffffff');
  bx(w + 0.16, 0.08, 0.08, fr, 0, h / 2, 0.13, win); bx(w + 0.16, 0.08, 0.08, fr, 0, -h / 2, 0.13, win); bx(0.08, h, 0.08, fr, -w / 2, 0, 0.13, win); bx(0.08, h, 0.08, fr, w / 2, 0, 0.13, win);
  if (louvre) for (let i = 0; i < 7; i++) { const l = bx(w - 0.1, 0.02, 0.14, new THREE.MeshStandardMaterial({ color: '#cfe8f7', transparent: true, opacity: 0.55 }), 0, -h / 2 + 0.1 + i * (h / 7), 0.16, win); l.rotation.x = 0.5; l.castShadow = false; }
  return sky;
}
function ceilingLight(g, x, z, y, lights, intensity = 18) {
  const l = new THREE.PointLight('#fff1d6', intensity, 12, 1.8); l.position.set(x, y - 0.4, z); g.add(l); lights.push(l);
}
function fan(g, x, z, y, movers) {
  const f = new THREE.Group(); f.position.set(x, y - 0.4, z); g.add(f);
  bx(0.04, 0.4, 0.04, mat('#ddd'), 0, 0.2, 0, f);
  const hub = new THREE.Group(); f.add(hub); bx(0.22, 0.1, 0.22, mat('#eee'), 0, 0, 0, hub);
  for (let i = 0; i < 3; i++) { const b = bx(0.9, 0.02, 0.16, mat('#f4f4f4'), 0.5, 0, 0); const p = new THREE.Group(); p.rotation.y = i * 2.094; p.add(b); hub.add(p); }
  movers.push((t, dt) => hub.rotation.y += dt * 9);
}
function chair(g, x, z, ry, c = '#5a3d24') { const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = ry; g.add(ch); const m = mat(c); bx(0.45, 0.06, 0.45, m, 0, 0.46, 0, ch); bx(0.45, 0.5, 0.05, m, 0, 0.72, -0.2, ch); for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) bx(0.04, 0.46, 0.04, mat('#333'), a, 0.23, b, ch); return ch; }
function table(g, x, z, w, d, h = 0.76, c = '#9a6a3c') { const t = new THREE.Group(); t.position.set(x, 0, z); g.add(t); bx(w, 0.06, d, new THREE.MeshStandardMaterial({ map: woodTex(c), roughness: 0.7 }), 0, h, 0, t); for (const a of [-1, 1]) for (const b of [-1, 1]) bx(0.06, h, 0.06, mat('#3b2b20'), a * (w / 2 - 0.08), h / 2, b * (d / 2 - 0.08), t); return t; }
function books(g, x, y, z, n, ry = 0) { const cs = ['#c8371e', '#2f6fde', '#3f9b52', '#ffc22e', '#7b4fd6', '#1d1a16', '#ef5d8c']; for (let i = 0; i < n; i++) { const b = bx(0.24, 0.05, 0.18, mat(cs[(i * 3) % 7]), x, y + 0.025 + i * 0.05, z); b.rotation.y = ry + (i % 3) * 0.2; g.add(b); } }
function shelf(g, x, z, ry, len = 3) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  const wd = new THREE.MeshStandardMaterial({ map: woodTex('#7a5232') });
  bx(len, 2.2, 0.08, wd, 0, 1.1, -0.2, s); for (const a of [-1, 1]) bx(0.06, 2.2, 0.45, wd, a * len / 2, 1.1, 0, s);
  const cs = ['#c8371e', '#2f6fde', '#3f9b52', '#ffc22e', '#7b4fd6', '#1d1a16', '#ef5d8c', '#e9e2d0'];
  const bk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.34, 0.3), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 4 * Math.floor(len / 0.085));
  const dm = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
  for (let r = 0; r < 4; r++) { bx(len, 0.04, 0.42, wd, 0, 0.1 + r * 0.55, 0, s); for (let x2 = -len / 2 + 0.08; x2 < len / 2 - 0.08; x2 += 0.085) { if (Math.random() < 0.08) continue; const hh = 0.26 + Math.random() * 0.1; dm.position.set(x2, 0.12 + r * 0.55 + hh / 2, 0); dm.scale.set(1, hh / 0.34, 1); dm.rotation.z = Math.random() < 0.05 ? 0.2 : 0; dm.updateMatrix(); bk.setMatrixAt(k, dm.matrix); bk.setColorAt(k++, c.set(cs[Math.floor(Math.random() * 8)])); } }
  bk.count = k; s.add(bk);
}
function bunk(g, x, z, ry, sheets) {
  const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; g.add(b);
  const metal = mat('#3f5b74', { metalness: 0.5, roughness: 0.4 });
  for (const a of [-0.48, 0.48]) for (const c of [-1, 1]) bx(0.05, 1.9, 0.05, metal, a, 0.95, c * 0.98, b);
  [0.38, 1.45].forEach((y, i) => {
    bx(1.0, 0.06, 2.0, metal, 0, y, 0, b);
    bx(0.92, 0.16, 1.92, mat('#f2efe6'), 0, y + 0.11, 0, b);
    bx(0.94, 0.04, 1.3, mat(sheets[i]), 0, y + 0.2, 0.3, b);
    bx(0.5, 0.1, 0.32, mat('#ffffff'), 0, y + 0.25, -0.75, b);
  });
  bx(0.04, 0.6, 0.04, metal, 0.48, 1.75, 0.98, b);
  const net = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.7, 2.02), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false })); net.position.set(0, 0.85, 0); b.add(net);
  return b;
}
function sofa(g, x, z, ry, c = '#7b4fd6', len = 2) { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s); const m = mat(c); bx(len, 0.42, 0.8, m, 0, 0.3, 0, s); bx(len, 0.6, 0.2, m, 0, 0.7, -0.33, s); bx(0.2, 0.55, 0.8, m, -len / 2, 0.45, 0, s); bx(0.2, 0.55, 0.8, m, len / 2, 0.45, 0, s); }
function screenOn(g, x, y, z, ry, w, h, color = '#1f6fd6') { const m = new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: 0.9 }); const o = bx(w, h, 0.05, m, x, y, z, g); o.rotation.y = ry; return o; }
function poster(g, x, y, z, ry, i) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.78), new THREE.MeshStandardMaterial({ map: posterTex(i) })); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); }
function plant(g, x, z) { bx(0.4, 0.45, 0.4, mat('#b8643a'), x, 0.22, z, g); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: '#3f9b52', flatShading: true })); l.position.set(x, 0.85, z); l.castShadow = true; g.add(l); }
// A partitioned bathroom down the left side of the hostel room: toilet, a bath bucket under a tap, and a wash basin.
function bathroom(g, add, hot, movers) {
  const white = mat('#f4f7f8'), tileM = new THREE.MeshStandardMaterial({ map: tilesTex('#cfe3ea', '#b7d3dd'), roughness: 0.5 }), part = mat('#e9e2d0');
  const px = -1.45; // partition x
  // tiled floor of the wet area
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 6.6), tileM); fl.rotation.x = -Math.PI / 2; fl.position.set(-2.6, 0.02, 0); g.add(fl);
  // partition wall with a doorway gap (z 0.2..1.5)
  bx(0.14, 2.6, 3.6, part, px, 1.3, -1.6, g); add(px, -1.6, 0.3, 3.6);
  bx(0.14, 2.6, 1.8, part, px, 1.3, 2.5, g); add(px, 2.5, 0.3, 1.8);
  bx(0.14, 0.9, 1.3, part, px, 2.15, 0.85, g); // lintel over the doorway
  { const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), new THREE.MeshStandardMaterial({ map: signTex('BATHROOM', { bg: '#2f6f8f', size: 90 }) })); sign.position.set(px + 0.09, 2.0, 0.85); sign.rotation.y = Math.PI / 2; g.add(sign); }
  // toilet (WC) in the back-left corner, facing into the room
  const wc = new THREE.Group(); wc.position.set(-3.2, 0, -2.5); g.add(wc);
  bx(0.5, 0.35, 0.6, white, 0, 0.18, 0, wc); // pedestal
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.18, 18), white); bowl.position.set(0, 0.42, 0.04); wc.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), white); seat.rotation.x = Math.PI / 2; seat.position.set(0, 0.5, 0.04); wc.add(seat);
  bx(0.5, 0.55, 0.18, white, 0, 0.55, -0.32, wc); // cistern
  bx(0.1, 0.05, 0.1, mat('#cfd6d9'), 0.18, 0.84, -0.32, wc); // flush
  add(-3.2, -2.5, 0.6, 0.7);
  // bath corner: a tap high on the wall and a big bucket + a small cup below
  const tap = new THREE.Group(); tap.position.set(-3.72, 0, 0.1); g.add(tap);
  bx(0.06, 0.5, 0.06, mat('#c7ccce', { metalness: 0.6, roughness: 0.3 }), 0, 1.6, 0, tap);
  bx(0.22, 0.06, 0.06, mat('#c7ccce', { metalness: 0.6, roughness: 0.3 }), 0.12, 1.82, 0, tap);
  const bigB = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.5, 18), mat('#2f6fde')); bigB.position.set(-3.35, 0.25, 0.1); g.add(bigB);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 18), new THREE.MeshStandardMaterial({ color: '#8fd0f2', transparent: true, opacity: 0.8 })); water.position.set(-3.35, 0.48, 0.1); g.add(water);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 12), mat('#ffc22e')); cup.position.set(-3.0, 0.07, 0.1); g.add(cup);
  add(-3.4, 0.1, 0.7, 0.7);
  // wash basin on a low stand, near the doorway, with a bucket of clothes
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.2, 18), mat('#e4e9ea')); basin.position.set(-2.4, 0.62, 2.3); g.add(basin);
  bx(0.5, 0.6, 0.5, mat('#9aa7ab'), -2.4, 0.3, 2.3, g); add(-2.4, 2.3, 0.6, 0.6);
  const clothes = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.3, 14), mat('#d2552d')); clothes.position.set(-3.1, 0.15, 2.3); g.add(clothes);
  for (let i = 0; i < 3; i++) bx(0.26, 0.02, 0.2, mat(['#2f6fde', '#f4f1ea', '#3f9b52'][i]), -3.1, 0.28 + i * 0.03, 2.3, g); // folded clothes
  // a hanging line with clothes across the top
  for (let i = 0; i < 4; i++) { const sh = bx(0.02, 0.4, 0.3, mat(['#ef5d8c', '#2f6fde', '#ffc22e', '#3f9b52'][i]), -3.2 + i * 0.5, 2.2, -0.9, g); sh.castShadow = false; }
}

export function buildInterior(kind, o = {}) {
  const lights = [], movers = [], hot = [], cols = [];
  let S, inner = null;
  const add = (x, z, w, d) => cols.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const spot = (id, x, z, pose, ry, y = 0) => hot.push({ id, x, z, pose, ry, y });

  if (kind === 'room') {
    S = shell(7.6, 6.8, { floor: tilesTex('#e8e2d4', '#d6cdbb'), wall: o.wall || '#f3e6cf' });
    const g = S.g;
    bunk(g, 2.7, -2.0, 0, ['#2f6fde', '#ef5d8c']); bunk(g, 0.5, -2.0, 0, ['#3f9b52', '#ffc22e']);
    add(2.7, -2.0, 1.1, 2.1); add(0.5, -2.0, 1.1, 2.1);
    windowOn(g, 2, 1.7, -3.4, 0);
    table(g, 1.6, 0.0, 1.6, 0.7); chair(g, 1.2, 0.65, Math.PI); chair(g, 2.0, 0.65, Math.PI); books(g, 1.2, 0.79, 0, 4); books(g, 2.1, 0.79, -0.1, 2);
    add(1.6, 0.0, 1.7, 0.8);
    const wd = new THREE.MeshStandardMaterial({ map: woodTex('#7a5232') });
    for (const [x, z] of [[3.35, 0.9], [3.35, 1.9]]) { bx(0.6, 1.9, 0.9, wd, x, 0.95, z, g); bx(0.02, 0.06, 0.12, mat('#ffc22e'), x - 0.31, 1, z + 0.2, g); add(x, z, 0.7, 1); }
    bathroom(g, add, hot, movers);
    for (const [x, z, c] of [[0.1, 2.5, '#2f6fde'], [-0.35, 2.6, '#d2552d']]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.36, 14), mat(c)); b.position.set(x, 0.18, z); b.castShadow = true; g.add(b); }
    poster(g, 0.6, 1.8, -3.28, 0, o.seed || 0); poster(g, 2.6, 1.8, -3.28, 0, (o.seed || 0) + 2);
    fan(g, 1, 0.5, S.h, movers); ceilingLight(g, 1, 1.6, S.h, lights, 14);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.4), new THREE.MeshStandardMaterial({ map: carpetTex('#7a2e5a') })); rug.rotation.x = -Math.PI / 2; rug.position.set(1, 0.012, 1.4); g.add(rug);
    // bed spots: [lower-right, lower-mid, upper-right, upper-mid]
    spot('bed0', 2.7, -2.0, 'sleep', 0, 0.12); spot('bed1', 0.5, -2.0, 'sleep', 0, 0.12); spot('bed2', 2.7, -2.0, 'sleep', 0, 1.2); spot('bed3', 0.5, -2.0, 'sleep', 0, 1.2);
    spot('desk', 1.2, 0.6, 'study', Math.PI); spot('desk2', 2.0, 0.6, 'study', Math.PI);
    spot('wardrobe', 2.7, 0.9, 'idle', -Math.PI / 2); spot('mates', 0.6, 1.3, 'idle', 0);
    spot('bath', -2.85, 0.1, 'bath', -Math.PI / 2); // at the bucket, facing the tap
    spot('wc', -3.2, -2.42, 'sit', 0, 0.04); hot[hot.length - 1].out = { x: -2.6, z: -1.5 }; // sitting on the toilet; stand up in front of it
    spot('basin', -2.4, 1.72, 'wash', 0);             // crouched at the wash basin
    inner = { line: -1.45, out: { x: -0.9, z: 0.9 }, in: { x: -1.95, z: 0.9 } }; // the bathroom doorway
  } else if (kind === 'lobby') {
    S = shell(16, 12, { floor: tilesTex('#d9d2c4', '#c4bba9'), wall: '#f1e4cc', gap: 2.4 });
    const g = S.g;
    bx(3.2, 1.1, 0.8, new THREE.MeshStandardMaterial({ map: woodTex('#6b4426') }), 5.2, 0.55, 3.6, g); add(5.2, 3.6, 3.4, 1);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshStandardMaterial({ map: signTex("Porter's Lodge", { bg: '#173a2b', size: 110 }) }));
    if (o.hall) { const hs = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.9), new THREE.MeshStandardMaterial({ map: signTex([o.hall, 'Welcome home'], { bg: '#173a2b', fg: '#ffc22e', size: 96, sub: 50 }) })); hs.position.set(-3, 2.7, -5.88); g.add(hs); } sg.position.set(5.2, 2.4, 3.95); sg.rotation.y = Math.PI; g.add(sg);
    sofa(g, -4.5, 1.4, 0, '#2f6f8f', 2.6); sofa(g, -6.6, -0.6, Math.PI / 2, '#2f6f8f', 2.2); add(-4.5, 1.4, 2.8, 0.9); add(-6.6, -0.6, 0.9, 2.4);
    bx(2.2, 0.5, 0.5, new THREE.MeshStandardMaterial({ map: woodTex('#5a3d24') }), -4.5, 0.25, -2.6, g); screenOn(g, -4.5, 1.3, -2.6, 0, 1.9, 1.05, '#4fa3ff'); add(-4.5, -2.6, 2.3, 0.7);
    table(g, -4.5, -0.6, 1.4, 0.7, 0.45); add(-4.5, -0.6, 1.5, 0.8);
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshStandardMaterial({ map: boardTex(['NOTICE BOARD', 'No cooking in the hall. Lights out 11pm']) })); nb.position.set(1.5, 1.7, -5.88); g.add(nb);
    for (let i = 0; i < 4; i++) { const dx = 4 + i * 1.0; bx(0.9, 2.2, 0.08, mat('#7a5232'), -7 + i * 1.6 + 10, 1.1, -5.86, g); }
    const corr = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.6), new THREE.MeshStandardMaterial({ map: signTex([o.rooms || 'To the rooms'], { bg: '#7a5232', size: 110 }) })); corr.position.set(5.4, 2.6, -5.86); g.add(corr);
    plant(g, 7.2, 5); plant(g, -7.2, 5); fan(g, -4.5, 0, S.h, movers); ceilingLight(g, 0, 0, S.h, lights, 24); ceilingLight(g, -5, 2, S.h, lights, 14);
    spot('rooms', 5.4, -5, 'idle', Math.PI); spot('tv', -4.5, 1.2, 'sit', Math.PI); spot('sell', 0, 1, 'idle', 0); spot('porter', 5.2, 2.6, 'idle', 0);
  } else if (kind === 'lecture') {
    S = shell(18, 14, { floor: tilesTex('#cfc6b4', '#bfb5a0'), wall: '#f4efe4', gap: 2.4 });
    const g = S.g;
    bx(18, 0.4, 3.4, mat('#a9885f'), 0, 0.2, -5.2, g);
    const wb = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshStandardMaterial({ map: boardTex(o.board || ['WELCOME', 'Lectures start at 8am']) })); wb.position.set(-2, 2.2, -6.88); g.add(wb);
    screenOn(g, 4.5, 2.3, -6.85, 0, 3.6, 2.1, '#e8eef6');
    bx(0.9, 1.15, 0.6, new THREE.MeshStandardMaterial({ map: woodTex('#5a3d24') }), 2, 0.95, -4.6, g); add(2, -4.6, 1, 0.7);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const z = -1.6 + r * 1.55, y = r * 0.22;
      if (r) bx(16, y, 1.55, mat('#b9a17d'), 0, y / 2, z, g);
      for (const side of [-1, 1]) { bx(6.6, 0.06, 0.45, new THREE.MeshStandardMaterial({ map: woodTex('#8a5a33') }), side * 4.2, y + 0.76, z - 0.35, g); bx(6.6, 0.06, 0.4, mat('#5a3d24'), side * 4.2, y + 0.46, z + 0.15, g); bx(6.6, 0.45, 0.05, mat('#5a3d24'), side * 4.2, y + 0.7, z + 0.36, g); add(side * 4.2, z, 6.8, 0.6); }
    }
    for (let i = 0; i < 4; i++) ceilingLight(g, -6 + i * 4, 0, S.h, lights, 16);
    windowOn(g, -8.88, 1.9, 0, Math.PI / 2, 3, 1.4, false); windowOn(g, 8.88, 1.9, 0, -Math.PI / 2, 3, 1.4, false);
    spot('front', -4.2, -1.25, 'sit', Math.PI); spot('seat', 4.2, 1.85, 'sit', Math.PI, 0.44); spot('exam', -2.2, 3.4, 'study', Math.PI, 0.66); spot('ada', 0, -3.2, 'idle', 0);
  } else if (kind === 'library') {
    S = shell(20, 14, { floor: carpetTex('#2f5f50'), wall: '#efe6d2', gap: 2.4 });
    const g = S.g;
    for (let i = 0; i < 4; i++) { shelf(g, -8, -5 + i * 2.6, Math.PI / 2, 3); add(-8, -5 + i * 2.6, 0.6, 3.1); }
    for (let i = 0; i < 3; i++) { shelf(g, -3 + i * 4, -6.4, 0, 3.6); add(-3 + i * 4, -6.4, 3.7, 0.6); }
    for (const [x, z] of [[1, -1.5], [5.5, -1.5], [1, 2.5], [5.5, 2.5]]) { table(g, x, z, 2.6, 1.3); for (const s of [-1, 1]) for (const k of [-0.7, 0.7]) chair(g, x + k, z + s * 0.95, s > 0 ? Math.PI : 0); books(g, x - 0.5, 0.79, z, 3); add(x, z, 2.7, 1.4); }
    bx(1.1, 1.0, 0.8, mat('#e4e4e4'), 7.8, 0.5, -5.6, g); add(7.8, -5.6, 1.2, 0.9);
    bx(3.2, 1.0, 0.8, new THREE.MeshStandardMaterial({ map: woodTex('#5a3d24') }), 5.5, 0.5, 5.4, g); screenOn(g, 5.2, 1.25, 5.3, Math.PI, 0.5, 0.35, '#5fb0ff'); add(5.5, 5.4, 3.3, 0.9);
    for (let i = 0; i < 4; i++) ceilingLight(g, -6 + i * 4.5, 0, S.h, lights, 14);
    spot('study', 1, -0.55, 'study', Math.PI); spot('group', 5.5, 1.55, 'study', 0); spot('copy', 7.8, -4.8, 'idle', Math.PI); spot('fyp', 1, 3.45, 'study', Math.PI); spot('tutor', 5.5, -0.55, 'study', Math.PI);
  } else if (kind === 'caf') {
    S = shell(20, 14, { floor: tilesTex('#f1ece0', '#e1d6c0'), wall: '#ffe9bd', gap: 2.4 });
    const g = S.g;
    bx(10, 1.1, 1, mat('#d2552d'), -2, 0.55, -5.6, g); bx(10, 0.08, 1.2, mat('#e9e9e9', { metalness: 0.6, roughness: 0.3 }), -2, 1.14, -5.6, g); add(-2, -5.6, 10.2, 1.2);
    const foods = ['#d9480f', '#f2c14e', '#6b8f23', '#8a3b12', '#f4e7c5', '#b33a1e'];
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.14, 20), mat('#c9ccd1', { metalness: 0.6, roughness: 0.3 })); p.position.set(-6 + i * 1.6, 1.25, -5.7); g.add(p); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20), mat(foods[i])); f.position.set(-6 + i * 1.6, 1.33, -5.7); g.add(f); }
    const mn = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshStandardMaterial({ map: boardTex(['TODAY’S MENU', 'Jollof · Amala & ewedu · Rice & stew · Indomie']) })); mn.position.set(-2, 2.5, -6.88); g.add(mn);
    for (const [x, z] of [[-6, -1], [-1.5, -1], [3, -1], [-6, 3], [-1.5, 3], [3, 3], [7, 1]]) { table(g, x, z, 1.8, 1.1, 0.74, '#c9a46b'); for (const s of [-1, 1]) chair(g, x, z + s * 0.85, s > 0 ? Math.PI : 0, '#2f6fde'); add(x, z, 1.9, 1.2); }
    plant(g, 8.6, -6); plant(g, -8.6, 6); for (let i = 0; i < 4; i++) ceilingLight(g, -6 + i * 4.5, 0, S.h, lights, 16); fan(g, -1.5, 1, S.h, movers); fan(g, 3, 1, S.h, movers);
    spot('counter', -2, -4.6, 'idle', Math.PI); spot('table', -1.5, -0.15, 'sit', Math.PI); spot('friends', 3, 3.85, 'sit', 0);
  } else if (kind === 'chapel') {
    S = shell(28, 22, { floor: carpetTex('#8c2f39'), wall: '#f6f0e2', gap: 3, h: 6 });
    const g = S.g;
    bx(28, 0.8, 5, new THREE.MeshStandardMaterial({ map: woodTex('#6b4426') }), 0, 0.4, -8.5, g); add(0, -8.5, 28, 5);
    bx(1.4, 1.3, 0.9, new THREE.MeshStandardMaterial({ map: woodTex('#3b2b20') }), 0, 1.45, -7.5, g);
    bx(0.4, 3.4, 0.2, mat('#c9a227', { metalness: 0.7, roughness: 0.3 }), 0, 3.9, -10.85, g); bx(2, 0.4, 0.2, mat('#c9a227', { metalness: 0.7, roughness: 0.3 }), 0, 4.5, -10.85, g);
    const bn = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshStandardMaterial({ map: signTex(['RAISING LEADERS OF TOMORROW'], { bg: '#173a2b', fg: '#ffc22e', size: 88 }) })); bn.position.set(0, 5.4, -10.88); g.add(bn);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 12), mat('#1d1a16')); s.position.set(-11 + i * 4.4, 1.4, -10); g.add(s); }
    const cm = new THREE.MeshStandardMaterial({ color: '#2f4f8f', roughness: 0.7 });
    const seatG = new THREE.BoxGeometry(0.54, 0.12, 0.5), backG = new THREE.BoxGeometry(0.54, 0.62, 0.08), legG = new THREE.BoxGeometry(0.08, 0.42, 0.4);
    const seats = new THREE.InstancedMesh(seatG, cm, 220), backs = new THREE.InstancedMesh(backG, cm, 220), legs = new THREE.InstancedMesh(legG, mat('#2b2d3a', { metalness: 0.5, roughness: 0.4 }), 440);
    const dm = new THREE.Object3D(); let k = 0, kl = 0;
    for (let r = 0; r < 9; r++) for (let c = 0; c < 24; c++) { if (c === 11 || c === 12) continue; const x = -11.5 + c * 1.0, z = -3.5 + r * 1.3;
      dm.position.set(x, 0.46, z); dm.updateMatrix(); seats.setMatrixAt(k, dm.matrix); dm.position.set(x, 0.8, z + 0.24); dm.updateMatrix(); backs.setMatrixAt(k++, dm.matrix);
      for (const s of [-0.22, 0.22]) { dm.position.set(x + s, 0.21, z); dm.updateMatrix(); legs.setMatrixAt(kl++, dm.matrix); } }
    seats.count = backs.count = k; legs.count = kl; seats.castShadow = backs.castShadow = true; g.add(seats, backs, legs);
    for (let r = 0; r < 9; r++) { add(-6.5, -3.5 + r * 1.3, 11, 0.6); add(6.5, -3.5 + r * 1.3, 11, 0.6); }
    for (let i = 0; i < 5; i++) ceilingLight(g, -10 + i * 5, -2, S.h, lights, 30);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) windowOn(g, s * 13.88, 3, -6 + i * 6, -s * Math.PI / 2, 2, 2.6, false);
    spot('service', 1.0, 1.7, 'sit', Math.PI); spot('choir', -8, -7.2, 'idle', 0, 0.8); spot('pray', -1.0, 5.6, 'sit', Math.PI); spot('chaplain', 4, -5.4, 'idle', Math.PI);
  } else if (kind === 'ict') {
    S = shell(18, 14, { floor: tilesTex('#dfe5ec', '#cdd5df'), wall: '#eef3f8', gap: 2.4 });
    const g = S.g;
    for (let r = 0; r < 3; r++) for (const side of [-1, 1]) { const z = -4 + r * 3.2, x = side * 4.2; table(g, x, z, 6, 0.9, 0.76, '#e0e0e0'); for (let k = -2; k <= 2; k++) { screenOn(g, x + k * 1.15, 1.08, z - 0.2, 0, 0.62, 0.4, ['#2f6fde', '#3f9b52', '#1d4e89'][(k + 5 + r) % 3]); bx(0.5, 0.03, 0.18, mat('#222'), x + k * 1.15, 0.8, z + 0.15, g); chair(g, x + k * 1.15, z + 0.7, Math.PI, '#1d4e89'); } add(x, z, 6.1, 1); }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(5, 1), new THREE.MeshStandardMaterial({ map: signTex(['CISCO NETWORKING ACADEMY LAB'], { bg: '#1d4e89', size: 80 }) })); sg.position.set(0, 2.7, -6.88); g.add(sg);
    bx(1.2, 2, 0.8, mat('#1d1a16'), 7.6, 1, -6.2, g); for (let i = 0; i < 8; i++) bx(0.9, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: '#111', emissive: i % 2 ? '#3f9b52' : '#2f6fde', emissiveIntensity: 1 }), 7.6, 0.4 + i * 0.2, -5.79, g); add(7.6, -6.2, 1.3, 0.9);
    for (let i = 0; i < 4; i++) ceilingLight(g, -6 + i * 4, 0, S.h, lights, 16);
    spot('code', -4.2, -3.3, 'study', Math.PI); spot('gig', 4.2, -0.1, 'study', Math.PI); spot('siwes', 4.2, 3.1, 'study', Math.PI); spot('movies', -4.2, 3.1, 'study', Math.PI);
  } else if (kind === 'admin') {
    S = shell(18, 12, { floor: tilesTex('#e8e2d4', '#d6cdbb'), wall: '#f2ead8', gap: 2.4 });
    const g = S.g;
    const desks = [['BURSARY', -5], ['RECORDS', 0], ["DEAN OF STUDENTS", 5]];
    for (const [t, x] of desks) { bx(4, 1.15, 0.9, new THREE.MeshStandardMaterial({ map: woodTex('#5a3d24') }), x, 0.58, -4.2, g); const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 1.1, 0.04), new THREE.MeshStandardMaterial({ color: '#cfe8f7', transparent: true, opacity: 0.35 })); glass.position.set(x, 1.7, -4.2); g.add(glass); const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.6), new THREE.MeshStandardMaterial({ map: signTex(t, { bg: '#173a2b', fg: '#ffc22e', size: 100 }) })); s.position.set(x, 2.65, -5.88); g.add(s); add(x, -4.2, 4.1, 1); }
    for (let i = 0; i < 3; i++) { bx(3, 0.1, 0.5, mat('#9a6a3c'), -5 + i * 5, 0.45, 2.6, g); add(-5 + i * 5, 2.6, 3, 0.6); }
    plant(g, 8, 4.8); plant(g, -8, 4.8); for (let i = 0; i < 3; i++) ceilingLight(g, -5 + i * 5, -1, S.h, lights, 16);
    spot('bursary', -5, -3.1, 'idle', Math.PI); spot('records', 0, -3.1, 'idle', Math.PI); spot('dean', 5, -3.1, 'idle', Math.PI); spot('bench', -5, 2.7, 'sit', 0);
  } else if (kind === 'clinic') {
    S = shell(14, 10, { floor: tilesTex('#f2f6f8', '#e2eaee'), wall: '#f4fbff', gap: 2.2 });
    const g = S.g;
    for (let i = 0; i < 3; i++) { const x = -4.5 + i * 3; bx(1, 0.5, 2, mat('#ffffff'), x, 0.5, -3.2, g); bx(0.9, 0.12, 0.4, mat('#cfe8f7'), x, 0.8, -3.95, g); bx(0.06, 2, 2.2, new THREE.MeshStandardMaterial({ color: '#8fcfc0', transparent: true, opacity: 0.6 }), x + 1.3, 1.2, -3.2, g); add(x, -3.2, 1.1, 2.1); }
    bx(2.6, 1.0, 0.8, mat('#ffffff'), 4.5, 0.5, 1, g); add(4.5, 1, 2.7, 0.9);
    const cr = mat('#c8371e'); bx(0.25, 0.9, 0.05, cr, 4.5, 2.4, -4.88, g); bx(0.9, 0.25, 0.05, cr, 4.5, 2.4, -4.88, g);
    for (let i = 0; i < 2; i++) ceilingLight(g, -3 + i * 6, -1, S.h, lights, 16);
    spot('nurse', 4.5, 2, 'idle', Math.PI); spot('rest', -4.5, -3.2, 'sleep', 0, 0.3); spot('night', -1.5, -3.2, 'sleep', 0, 0.3);
  }
  // put the walls' colliders in
  const b = S.bounds;
  return { group: S.g, walls: S.walls, bounds: b, colliders: cols, spawn: S.spawn, exit: S.exit, hot, lights, movers, h: S.h, inner };
}
