import * as THREE from 'three';
import { grassTex, asphaltTex, paverTex, facadeTex, roofTex, concreteTex, signTex, srnd, textCanvas, pillCanvas } from './textures.js';
import { mat } from './avatar.js';

// Campus layout. x = east, z = south. 1 unit = 1 metre.
export const BUILDINGS = [
  { id: 'auditorium', loc: 'chapel', n: 'University Auditorium', sub: 'Chapel services and assemblies', x: 0, z: -60, w: 46, d: 28, floors: 3, fh: 5, wall: '#f4efe4', glass: '#9cc4dc', band: '#c9a227', roof: 'gable', rc: '#2f6f8f', door: 'S', grand: true },
  { id: 'senate', loc: 'admin', n: 'Senate Building', sub: 'Admin, Bursary and Records', x: 54, z: -54, w: 32, d: 18, floors: 4, wall: '#efe7d6', glass: '#7fa8c4', band: '#8b6b4a', roof: 'flat', door: 'S' },
  { id: 'library', loc: 'library', n: 'University Library', sub: 'Quiet zone', x: -54, z: -54, w: 30, d: 18, floors: 3, wall: '#e9dcc0', glass: '#88b3cf', band: '#3f6e5a', roof: 'gable', rc: '#356a55', door: 'S' },
  { id: 'fcas', loc: 'lecture', fac: 'FCAS', n: 'Faculty of Computing & Applied Sciences', sub: 'FCAS lecture theatres and labs', x: 60, z: 0, w: 20, d: 38, floors: 3, wall: '#f6f4ef', glass: '#7db3e0', band: '#2f6fde', roof: 'flat', door: 'W' },
  { id: 'ict', loc: 'ict', n: 'ICT Centre', sub: 'Computer labs and Cisco academy', x: 60, z: 42, w: 20, d: 18, floors: 2, wall: '#e3ecf7', glass: '#6fa7d8', band: '#1d4e89', roof: 'flat', door: 'W' },
  { id: 'fasms', loc: 'lecture', fac: 'FASMS', n: 'Faculty of Arts, Social & Management Sciences', sub: 'FASMS lecture theatres', x: -60, z: 0, w: 20, d: 38, floors: 3, wall: '#f5ece0', glass: '#8fb9d6', band: '#b23b2c', roof: 'flat', door: 'E' },
  { id: 'fahs', loc: 'lecture', fac: 'FAHS', n: 'Faculty of Allied Health Sciences', sub: 'Nursing, Med Lab Science, Public Health', x: -60, z: 42, w: 20, d: 18, floors: 2, wall: '#f0f6f2', glass: '#8fcfc0', band: '#2e8a6e', roof: 'flat', door: 'E' },
  { id: 'caf', loc: 'caf', n: 'University Cafeteria', sub: 'Meals for every student', x: 30, z: 72, w: 26, d: 16, floors: 1, fh: 5, wall: '#ffe2a8', glass: '#9fc8e6', band: '#d2552d', roof: 'gable', rc: '#d2552d', door: 'W' },
  { id: 'clinic', loc: 'clinic', n: 'Health Centre', sub: 'Open day and night', x: -28, z: 58, w: 18, d: 12, floors: 1, fh: 4.5, wall: '#f3fbff', glass: '#9fc8e6', band: '#c8371e', roof: 'gable', rc: '#3f9b52', door: 'E' },
  { id: 'dome', loc: 'dome', n: 'The Dome', sub: 'Cheapest food on campus', x: 30, z: 90, w: 16, d: 12, floors: 1, fh: 4.5, wall: '#fff1d6', glass: '#9fc8e6', band: '#e0a800', roof: 'dome', rc: '#e9edf0', door: 'W' },
  { id: 'nbs', loc: 'nbs', n: 'New Breed Supermarket', sub: 'Everything you need', x: 62, z: 96, w: 20, d: 14, floors: 1, fh: 5, wall: '#eaf4ff', glass: '#7fb6e6', band: '#1f78c9', roof: 'flat', door: 'W' },
  { id: 'onisasun', loc: 'onisasun', n: 'Onisasun', sub: 'Rice, beans, swallow, chicken', x: -62, z: 60, w: 16, d: 10, floors: 1, fh: 4.2, wall: '#ffe6cf', glass: '#9fc8e6', band: '#c2410c', roof: 'gable', rc: '#c2410c', door: 'E' },
  { id: 'rehoboth', loc: 'rehoboth', n: 'Rehoboth Restaurant', sub: 'Fine dining on campus', x: 86, z: -50, w: 14, d: 10, floors: 1, fh: 4.8, wall: '#2b2d3a', glass: '#c9a227', band: '#c9a227', roof: 'flat', door: 'S' },
  { id: 'hRH', loc: 'lobby', hall: 'RH', x: 102, z: -20, w: 16, d: 40, floors: 3, wall: '#f4dcb8', glass: '#8fb0c8', band: '#56698f', roof: 'gable', rc: '#56698f', door: 'W', hostel: true },
  { id: 'hGH', loc: 'lobby', hall: 'GH', x: 102, z: 34, w: 16, d: 40, floors: 3, wall: '#f1d3ae', glass: '#8fb0c8', band: '#2f6f8f', roof: 'gable', rc: '#2f6f8f', door: 'W', hostel: true },
  { id: 'hFH', loc: 'lobby', hall: 'FH', x: -102, z: -72, w: 16, d: 34, floors: 3, wall: '#f8e0e6', glass: '#9cbad0', band: '#b2456e', roof: 'gable', rc: '#9a3b5e', door: 'E', hostel: true },
  { id: 'hBH', loc: 'lobby', hall: 'BH', x: -102, z: -28, w: 16, d: 34, floors: 3, wall: '#f6e6d2', glass: '#9cbad0', band: '#7b4fd6', roof: 'gable', rc: '#6a44b8', door: 'E', hostel: true },
  { id: 'hLH', loc: 'lobby', hall: 'LH', x: -102, z: 16, w: 16, d: 34, floors: 3, wall: '#eef3e6', glass: '#9cbad0', band: '#2e8a6e', roof: 'gable', rc: '#2e7a5e', door: 'E', hostel: true },
  { id: 'hVH', loc: 'lobby', hall: 'VH', x: -102, z: 60, w: 16, d: 34, floors: 3, wall: '#fbe9d6', glass: '#9cbad0', band: '#c9731e', roof: 'gable', rc: '#b5541c', door: 'E', hostel: true }
];
export const ZONES = [
  { id: 'court', loc: 'court', n: 'Basketball Court', x: -14, z: 96, w: 16, d: 28 },
  { id: 'sports', loc: 'sports', n: 'Sports Field', x: -52, z: 92, w: 52, d: 34 },
  { id: 'market', loc: 'market', n: 'Gate Shops', x: 30, z: 104, w: 30, d: 12 }
];
export const BOUNDS = { minX: -122, maxX: 122, minZ: -100, maxZ: 122 };
export const ROADS = [[168, 8, 0, -30], [80, 8, 0, 44], [8, 82, -40, 7], [8, 82, 40, 7], [9, 74, 0, 85], [48, 7, 64, 26], [48, 7, -64, 26], [8, 72, 80, 2], [8, 152, -80, -5], [12, 7, 86, -20], [12, 7, 86, 34], [12, 7, -86, -72], [12, 7, -86, -28], [12, 7, -86, 16], [12, 7, -86, 60]];
// Walking graph along roads and paths (used for auto-walk and NPCs)
export const NODES = { pN: [0, -12], pS: [0, 26], pE: [19, 7], pW: [-19, 7], rN: [0, -30], rNE: [40, -30], rNW: [-40, -30], rFE: [80, -30], rFW: [-80, -30], rE: [40, 7], rW: [-40, 7], rE2: [40, 26], rW2: [-40, 26], rSE: [40, 44], rSW: [-40, 44], rS: [0, 44], e1: [80, -20], e2: [80, 26], e3: [80, 34], wA: [-80, -72], w16: [-80, 16], w26: [-80, 26], w60: [-80, 60], b1: [0, 72], b2: [0, 92], b3: [0, 112], sp: [-24, 92], mk: [24, 112], cl: [-10, 58] };
export const EDGES = 'pN-pE pE-pS pS-pW pW-pN pN-rN pS-rS pE-rE pW-rW rN-rNE rN-rNW rNE-rE rE-rE2 rE2-rSE rNW-rW rW-rW2 rW2-rSW rSE-rS rSW-rS rNE-rFE rNW-rFW rFE-e1 e1-e2 e2-e3 rE2-e2 rFW-wA rFW-w16 w16-w26 w26-w60 rW2-w26 rS-b1 b1-b2 b2-b3 b2-sp b3-mk b1-cl rS-cl'.split(' ').map(e => e.split('-'));

function plane(w, d, m, x, z, y = 0.02, ry = 0) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  o.rotation.x = -Math.PI / 2; o.rotation.z = ry; o.position.set(x, y, z); o.receiveShadow = true; return o;
}
function bx(w, h, d, m, x, y, z, cast = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o;
}
function rep(t, x, y) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(x, y); return c; }

function prismRoof(w, d, h, ov, m) {
  const along = w >= d; const W = along ? w : d, D = along ? d : w;
  const hx = W / 2 + ov, hz = D / 2 + ov;
  const A = [-hx, 0, hz], B = [hx, 0, hz], C = [hx, 0, -hz], Dd = [-hx, 0, -hz], R1 = [-hx, h, 0], R2 = [hx, h, 0];
  const tri = [A, B, R2, A, R2, R1, C, Dd, R1, C, R1, R2, Dd, A, R1, B, C, R2];
  const pos = new Float32Array(tri.flat());
  const sl = Math.hypot(hz, h) / 4, u = W / 4;
  const uv = new Float32Array([0, 0, u, 0, u, sl, 0, 0, u, sl, 0, sl, u, 0, 0, 0, 0, sl, u, 0, 0, sl, u, sl, 0, 0, 1, 0, .5, .5, 0, 0, 1, 0, .5, .5]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; if (!along) o.rotation.y = Math.PI / 2; return o;
}

const DIRS = { S: [0, 1, 0], N: [0, -1, Math.PI], E: [1, 0, Math.PI / 2], W: [-1, 0, -Math.PI / 2] };

const LICON = { dome: '🍚', nbs: '🛒', onisasun: '🍗', rehoboth: '🍽️', auditorium: '⛪', senate: '🏛️', library: '📚', fcas: '💻', ict: '🖥️', fasms: '📊', fahs: '🩺', caf: '🍛', clinic: '🏥', hostel: '🏠', sports: '⚽', court: '🏀', market: '🛍️' };
export function labelSprite(name, sub, color = '#173a2b', icon = '') {
  const t = new THREE.CanvasTexture(pillCanvas(icon, name, sub, color));
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false }));
  s.scale.set(0.2, 0.043, 1); s.renderOrder = 10; return s;
}

export function buildCampus(halls) {
  const root = new THREE.Group();
  const colliders = [], doors = [], nightMats = [], glows = [], labels = [], movers = [];
  const hallName = id => (halls.find(h => h.id === id) || {}).n || id;

  // ground
  const grass = grassTex(); const gm = new THREE.MeshStandardMaterial({ map: rep(grass, 90, 90), roughness: 1 });
  root.add(plane(900, 900, gm, 0, 0, 0));
  const lawn = new THREE.MeshStandardMaterial({ map: rep(grass, 40, 36), color: '#d8f0c6', roughness: 1 });
  root.add(plane(244, 222, lawn, 0, 11, 0.01));

  // roads
  const asph = asphaltTex();
  const road = (w, d, x, z) => root.add(plane(w, d, new THREE.MeshStandardMaterial({ map: rep(asph, Math.max(1, w / 8), Math.max(1, d / 8)), roughness: 0.95 }), x, z, 0.03));
  for (const [w, d, x, z] of ROADS) road(w, d, x, z);
  road(600, 18, 0, 140);
  const dash = new THREE.MeshBasicMaterial({ color: '#f3f0e6' });
  const dashG = new THREE.PlaneGeometry(0.3, 3);
  const dashes = new THREE.InstancedMesh(dashG, dash, 400); let di = 0; const dm = new THREE.Object3D();
  const addDash = (x, z, rot) => { if (di >= 400) return; dm.position.set(x, 0.04, z); dm.rotation.set(-Math.PI / 2, 0, rot); dm.updateMatrix(); dashes.setMatrixAt(di++, dm.matrix); };
  for (let z = 50; z < 120; z += 6) addDash(0, z, 0);
  for (let x = -80; x <= 80; x += 6) addDash(x, -30, Math.PI / 2);
  for (let x = -36; x <= 36; x += 6) addDash(x, 44, Math.PI / 2);
  for (let x = 44; x <= 86; x += 6) { addDash(x, 26, Math.PI / 2); addDash(-x, 26, Math.PI / 2); }
  for (let z = -26; z <= 36; z += 6) { addDash(80, z, 0); addDash(-80, z, 0); }
  for (let z = -26; z <= 40; z += 6) { addDash(-40, z, 0); addDash(40, z, 0); }
  for (let x = -290; x < 290; x += 8) { addDash(x, 136, Math.PI / 2); addDash(x, 144, Math.PI / 2); }
  dashes.count = di; root.add(dashes);
  root.add(bx(600, 0.8, 0.6, mat('#d6d2c8'), 0, 0.4, 140, false));

  // walkways and plaza
  const pav = paverTex('#d9c7a3');
  const walk = (w, d, x, z) => root.add(plane(w, d, new THREE.MeshStandardMaterial({ map: rep(pav, w / 3, d / 3), roughness: 0.9 }), x, z, 0.035));
  walk(4, 18, 0, -40); walk(4, 22, 0, -19); walk(4, 20, 0, 31); walk(22, 4, -25, 7); walk(22, 4, 25, 7);
  walk(4, 13, 54, -39); walk(4, 13, -54, -39); walk(5, 6, -46, 42); walk(5, 6, 46, 42); walk(8, 4, 46, 0); walk(8, 4, -46, 0); walk(4, 10, 54, -39.5); walk(4, 10, -54, -39.5);
  walk(14, 4, 11, 72); walk(12, 4, -12, 58);
  const plz = new THREE.Mesh(new THREE.CircleGeometry(17, 48), new THREE.MeshStandardMaterial({ map: rep(pav, 10, 10), roughness: 0.9 }));
  plz.rotation.x = -Math.PI / 2; plz.position.set(0, 0.04, 7); plz.receiveShadow = true; root.add(plz);
  const ring = new THREE.Mesh(new THREE.RingGeometry(17, 17.6, 64), mat('#b9a47c')); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.045, 7); root.add(ring);
  // fountain
  const fnt = new THREE.Group(); fnt.position.set(0, 0, 7);
  const stone = mat('#e3dccb');
  fnt.add(bx(0.1, 0.1, 0.1, stone, 0, -1, 0));
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.3, 0.9, 40, 1, true), stone); basin.position.y = 0.45; basin.castShadow = true; fnt.add(basin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.1, 0.25, 8, 48), stone); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; fnt.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshStandardMaterial({ color: '#4fb3e0', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.7; fnt.add(water);
  fnt.add(bx(0.1, 0.1, 0.1, stone, 0, -1, 0));
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 3.2, 16), stone); col.position.y = 1.6; col.castShadow = true; fnt.add(col);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2, 1.2, 0.5, 24), stone); bowl.position.y = 3.2; bowl.castShadow = true; fnt.add(bowl);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.6, 10), new THREE.MeshStandardMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.6, roughness: 0.1 }));
  jet.position.y = 4.2; fnt.add(jet);
  const NDROP = 72, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#9fdcff', emissiveIntensity: 0.25, transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false }), NDROP);
  fnt.add(drops); const dO = new THREE.Object3D();
  root.add(fnt); colliders.push({ minX: -6.6, maxX: 6.6, minZ: 0.4, maxZ: 13.6 });
  movers.push(t => {
    jet.scale.y = 1 + Math.sin(t * 6) * 0.08; water.rotation.z = t * 0.05;
    for (let i = 0; i < NDROP; i++) { const a = (i % 24) / 24 * Math.PI * 2, u = ((t * 0.55 + Math.floor(i / 24) / 3 + (i % 5) * 0.013) % 1); const r = 1.1 + 4.2 * u, y = 4.6 + 1.0 * u - 3.9 * u * u; dO.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dO.updateMatrix(); drops.setMatrixAt(i, dO.matrix); }
    drops.instanceMatrix.needsUpdate = true;
  });
  // flags
  for (const [i, x] of [[0, -6], [1, 0], [2, 6]]) {
    const p = bx(0.16, 11, 0.16, mat('#d8d8d8', { metalness: 0.6, roughness: 0.3 }), x, 5.5, -9.5); root.add(p);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8, 8, 1), new THREE.MeshStandardMaterial({ map: flagTex(i), side: THREE.DoubleSide }));
    fl.position.set(x + 1.6, 9.8, -9.5); root.add(fl);
    const pos = fl.geometry.attributes.position, base = pos.array.slice();
    movers.push(t => { for (let k = 0; k < pos.count; k++) { const bx0 = base[k * 3]; pos.array[k * 3 + 2] = Math.sin(t * 4 + bx0 * 2 + i) * 0.12 * (bx0 + 1.5); } pos.needsUpdate = true; });
  }

  // buildings
  for (const b of BUILDINGS) {
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); root.add(g);
    const fh = b.fh || 3.6, H = b.floors * fh + 0.4;
    const fac = facadeTex({ wall: b.wall, glass: b.glass, band: b.band, frame: '#ffffff', style: b.hostel ? 'louvre' : 'win', lit: b.hostel ? 0.6 : 0.35 });
    const bay = b.grand ? 5 : 3.2;
    const fm = (len) => { const m = new THREE.MeshStandardMaterial({ map: rep(fac.map, len / (8 * bay), b.floors / 4), emissiveMap: rep(fac.em, len / (8 * bay), b.floors / 4), emissive: '#000000', roughness: 0.85 }); nightMats.push(m); return m; };
    const topM = mat('#bdb6a8');
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, H, b.d), [fm(b.d), fm(b.d), topM, topM, fm(b.w), fm(b.w)]);
    body.position.y = H / 2 + 0.3; body.castShadow = true; body.receiveShadow = true; g.add(body);
    g.add(bx(b.w + 0.8, 0.6, b.d + 0.8, mat('#9c9588'), 0, 0.3, 0, false));
    // corner pilasters in band colour
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.7, H, 0.7, mat(b.band), sx * (b.w / 2), H / 2 + 0.3, sz * (b.d / 2)));
    // roof
    if (b.roof === 'dome') { const r = Math.max(b.w, b.d) / 2; const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: b.rc, roughness: 0.35, metalness: 0.3 })); dm.scale.set(b.w / (2 * r) * 1.05, 0.55, b.d / (2 * r) * 1.05); dm.position.y = H + 0.3; dm.castShadow = true; g.add(dm); }
    else if (b.roof === 'gable') { const r = prismRoof(b.w, b.d, Math.min(b.w, b.d) * 0.28, 0.9, new THREE.MeshStandardMaterial({ map: roofTex(b.rc), roughness: 0.55, metalness: 0.25 })); r.position.y = H + 0.3; g.add(r); }
    else {
      const pm = mat(b.band); const pt = 1.0;
      g.add(bx(b.w + 0.3, pt, 0.3, pm, 0, H + 0.3 + pt / 2, b.d / 2)); g.add(bx(b.w + 0.3, pt, 0.3, pm, 0, H + 0.3 + pt / 2, -b.d / 2));
      g.add(bx(0.3, pt, b.d, pm, b.w / 2, H + 0.3 + pt / 2, 0)); g.add(bx(0.3, pt, b.d, pm, -b.w / 2, H + 0.3 + pt / 2, 0));
      const tk = mat('#222222', { roughness: 0.6 });
      for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 14), tk); t.position.set(-b.w / 4 + i * 2.2, H + 1.2, -b.d / 4); t.castShadow = true; g.add(t); }
      g.add(bx(1.4, 0.8, 1, mat('#e8e8e8'), b.w / 4, H + 0.7, b.d / 5));
    }
    // hostel balconies
    if (b.hostel) {
      const [nx, nz] = DIRS[b.door];
      for (let f = 1; f < b.floors; f++) {
        const y = 0.3 + f * fh;
        if (nx) { g.add(bx(1.4, 0.18, b.d - 2, mat('#d9d2c4'), nx * (b.w / 2 + 0.7), y, 0)); g.add(bx(0.08, 1, b.d - 2, mat(b.band), nx * (b.w / 2 + 1.36), y + 0.55, 0)); }
      }
    }
    // entrance
    const [nx, nz, ry] = DIRS[b.door];
    const fx = nx * (nx ? b.w / 2 : 0), fz = nz * (nz ? b.d / 2 : 0);
    const ent = new THREE.Group(); ent.position.set(fx, 0, fz); ent.rotation.y = ry; g.add(ent);
    const cw = b.grand ? 16 : 7, cd = b.grand ? 6 : 3.4, chh = b.grand ? 7.5 : 3.8;
    ent.add(bx(cw + 1, 0.25, cd + 0.6, mat('#e6e0d2'), 0, chh + 0.12, cd / 2));
    const colM = mat('#ffffff');
    const ncol = b.grand ? 6 : 2;
    for (let i = 0; i < ncol; i++) { const x = -cw / 2 + 0.5 + i * ((cw - 1) / (ncol - 1)); const c = new THREE.Mesh(new THREE.CylinderGeometry(b.grand ? 0.45 : 0.22, b.grand ? 0.5 : 0.25, chh, 14), colM); c.position.set(x, chh / 2, cd - 0.3); c.castShadow = true; ent.add(c); }
    if (b.grand) { const ped = prismRoof(cw + 1.4, cd + 0.6, 2.6, 0, mat('#f8f4ea')); ped.position.set(0, chh + 0.25, cd / 2); ent.add(ped); }
    for (let s = 0; s < 3; s++) ent.add(bx(cw - 1 - s * 0.6, 0.18, 1.1, mat('#d6d0c2'), 0, 0.09 + s * 0.18 * 0, cd + 0.9 - s * 0.35, false));
    const doorM = new THREE.MeshStandardMaterial({ color: '#2a3f52', roughness: 0.2, metalness: 0.4, emissive: '#000000' }); nightMats.push(doorM);
    ent.add(bx(b.grand ? 6 : 2.6, b.grand ? 4.5 : 2.8, 0.12, doorM, 0, (b.grand ? 4.5 : 2.8) / 2 + 0.3, 0.05));
    const signName = b.hostel ? hallName(b.hall) : b.n;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(b.grand ? 14 : 7, b.grand ? 2.2 : 1.4), new THREE.MeshStandardMaterial({ map: signTex(b.hostel ? [signName, 'Hall of Residence'] : [b.n.replace('Faculty of ', 'Faculty of ')], { bg: b.band, fg: '#ffffff', size: 92, sub: 54 }), roughness: 0.6 }));
    sg.position.set(0, chh + (b.grand ? 1.6 : 1.1), cd + 0.08); ent.add(sg);
    // collider and door trigger
    colliders.push({ minX: b.x - b.w / 2 - 0.6, maxX: b.x + b.w / 2 + 0.6, minZ: b.z - b.d / 2 - 0.6, maxZ: b.z + b.d / 2 + 0.6 });
    const dx = b.x + fx + nx * (cd + 2.2), dz = b.z + fz + nz * (cd + 2.2);
    doors.push({ id: b.id, b, loc: b.loc, n: b.hostel ? hallName(b.hall) : b.n, x: dx, z: dz, ry: ry, hall: b.hall, fac: b.fac });
    const lab = labelSprite(b.hostel ? hallName(b.hall) : b.n.replace('Faculty of ', ''), b.hostel ? (halls.find(x => x.id === b.hall)?.g === 'M' ? "Men's hall" : "Women's hall") : null, '#173a2b', b.hostel ? LICON.hostel : LICON[b.id] || '');
    lab.position.set(b.x, H + (b.roof === 'gable' || b.roof === 'dome' ? 9 : 5), b.z); root.add(lab); labels.push(lab);
  }

  // sports complex
  const sp = ZONES.find(z => z.id === 'sports');
  const field = plane(sp.w, sp.d, new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 1 }), sp.x, sp.z, 0.04); root.add(field);
  const lm = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const line = (w, d, x, z) => root.add(plane(w, d, lm, x, z, 0.05));
  line(sp.w - 4, 0.25, sp.x, sp.z - sp.d / 2 + 2); line(sp.w - 4, 0.25, sp.x, sp.z + sp.d / 2 - 2); line(0.25, sp.d - 4, sp.x - sp.w / 2 + 2, sp.z); line(0.25, sp.d - 4, sp.x + sp.w / 2 - 2, sp.z); line(0.25, sp.d - 4, sp.x, sp.z);
  const cc = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.85, 48), lm); cc.rotation.x = -Math.PI / 2; cc.position.set(sp.x, 0.05, sp.z); root.add(cc);
  for (const s of [-1, 1]) {
    const gx = sp.x + s * (sp.w / 2 - 2), pm = mat('#ffffff');
    root.add(bx(0.15, 2.4, 0.15, pm, gx, 1.2, sp.z - 3.6)); root.add(bx(0.15, 2.4, 0.15, pm, gx, 1.2, sp.z + 3.6)); root.add(bx(0.15, 0.15, 7.3, pm, gx, 2.4, sp.z));
  }
  for (let r = 0; r < 4; r++) root.add(bx(sp.w - 6, 0.5, 1.3, mat(['#2f6fde', '#ffc22e', '#2f6fde', '#ffc22e'][r]), sp.x, 0.25 + r * 0.55, sp.z - sp.d / 2 - 2 - r * 1.2));
  const roofS = bx(sp.w - 4, 0.3, 6, mat('#e9e9e9'), sp.x, 5, sp.z - sp.d / 2 - 4); root.add(roofS);
  colliders.push({ minX: sp.x - sp.w / 2 + 3, maxX: sp.x + sp.w / 2 - 3, minZ: sp.z - sp.d / 2 - 7, maxZ: sp.z - sp.d / 2 - 1 });
  // basketball court
  root.add(plane(16, 28, mat('#c8553d'), -14, 96, 0.04));
  root.add(plane(14, 26, mat('#2f6f8f'), -14, 96, 0.045));
  for (const s of [-1, 1]) { root.add(bx(0.2, 3.2, 0.2, mat('#666'), -14, 1.6, 96 + s * 12.6)); root.add(bx(1.8, 1.1, 0.1, mat('#ffffff'), -14, 3.3, 96 + s * 12.4)); }
  doors.push({ id: 'sports', loc: 'sports', n: 'Sports Field', x: sp.x + sp.w / 2 - 4, z: sp.z + 2, zone: true });
  doors.push({ id: 'court', loc: 'court', n: 'Basketball Court', x: -14, z: 96, zone: true });
  { const l = labelSprite('Sports Field', null, '#173a2b', LICON.sports); l.position.set(sp.x, 9, sp.z); root.add(l); labels.push(l); }
  { const l = labelSprite('Basketball Court', null, '#173a2b', LICON.court); l.position.set(-14, 7, 96); root.add(l); labels.push(l); }
  // floodlights
  for (const [fx, fz] of [[sp.x - sp.w / 2 - 1, sp.z - sp.d / 2], [sp.x + sp.w / 2 + 1, sp.z - sp.d / 2], [sp.x - sp.w / 2 - 1, sp.z + sp.d / 2], [sp.x + sp.w / 2 + 1, sp.z + sp.d / 2]]) {
    root.add(bx(0.4, 16, 0.4, mat('#8a9199', { metalness: 0.6, roughness: 0.4 }), fx, 8, fz));
    const fm = new THREE.MeshStandardMaterial({ color: '#f4f4f4', emissive: '#fff6d6', emissiveIntensity: 0 }); nightMats.push(fm);
    root.add(bx(2.4, 1.2, 0.4, fm, fx, 16, fz));
    const gsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#fff3d0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); gsp.position.set(fx, 16, fz); gsp.scale.set(10, 10, 1); root.add(gsp); glows.push(gsp);
  }
  // court lines and fence
  const cl = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  root.add(plane(14, 0.18, cl, -14, 96, 0.05)); { const cc2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.9, 40), cl); cc2.rotation.x = -Math.PI / 2; cc2.position.set(-14, 0.05, 96); root.add(cc2); }
  for (const s of [-1, 1]) { const arc = new THREE.Mesh(new THREE.RingGeometry(6, 6.18, 40, 1, s > 0 ? Math.PI : 0, Math.PI), cl); arc.rotation.x = -Math.PI / 2; arc.position.set(-14, 0.05, 96 + s * 13); root.add(arc); root.add(plane(4.8, 5.6, new THREE.MeshStandardMaterial({ color: '#b8452f' }), -14, 96 + s * 10.2, 0.048)); }
  // chain-link fence: see-through, so it never blocks the view of the court or the field
  { const fm = new THREE.MeshStandardMaterial({ color: '#2b2d3a', metalness: 0.5, transparent: true, opacity: 0.28, depthWrite: false }); for (const s of [-1, 1]) root.add(bx(0.08, 2.4, 28, fm, -14 + s * 8.4, 1.2, 96, false)); }
  // a bench by the court for spectators
  root.add(bx(0.5, 0.08, 3.2, mat('#8a5a33'), -4.6, 0.5, 96)); for (const zz of [-1.4, 1.4]) root.add(bx(0.5, 0.5, 0.08, mat('#3b3f46'), -4.6, 0.25, 96 + zz));
  root.add(bx(0.08, 0.5, 3.2, mat('#8a5a33'), -4.35, 0.8, 96));

  // gate shops
  const mk = ZONES.find(z => z.id === 'market'); const sc = ['#d2552d', '#2f6fde', '#3f9b52', '#ef5d8c', '#ffc22e'];
  for (let i = 0; i < 5; i++) {
    const x = mk.x - mk.w / 2 + 3 + i * 6;
    root.add(bx(5, 3, 4, mat('#f4e4c4'), x, 1.5, mk.z));
    const aw = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.15, 2.2), mat(sc[i])); aw.position.set(x, 2.9, mk.z + 2.8); aw.rotation.x = 0.25; aw.castShadow = true; root.add(aw);
    root.add(bx(4.6, 1, 0.6, mat('#8a5a33'), x, 0.5, mk.z + 2.4));
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.8), new THREE.MeshStandardMaterial({ map: signTex(['Mama Put', 'Provisions', 'Barbing Salon', 'Pharmacy', 'Snacks & Drinks'][i], { bg: sc[i], size: 120 }) }));
    sgn.position.set(x, 3.4, mk.z + 2.05); root.add(sgn);
  }
  colliders.push({ minX: mk.x - mk.w / 2, maxX: mk.x + mk.w / 2, minZ: mk.z - 2.4, maxZ: mk.z + 2.8 });
  doors.push({ id: 'market', loc: 'market', n: 'Gate Shops', x: mk.x, z: mk.z + 6, zone: true });
  { const l = labelSprite('Gate Shops', null, '#173a2b', LICON.market); l.position.set(mk.x, 7, mk.z); root.add(l); labels.push(l); }

  // perimeter wall and gate
  const wm = new THREE.MeshStandardMaterial({ map: rep(concreteTex('#efe6d2'), 40, 1), roughness: 0.9 });
  const B = BOUNDS;
  root.add(bx(B.maxX - B.minX, 2.4, 0.5, wm, 0, 1.2, B.minZ - 1));
  root.add(bx(0.5, 2.4, B.maxZ - B.minZ + 2, wm, B.minX - 1, 1.2, (B.minZ + B.maxZ) / 2));
  root.add(bx(0.5, 2.4, B.maxZ - B.minZ + 2, wm, B.maxX + 1, 1.2, (B.minZ + B.maxZ) / 2));
  root.add(bx(B.maxX - 7, 2.4, 0.5, wm, (B.minX + -7) / 2 + 1, 1.2, B.maxZ + 2.5));
  root.add(bx(B.maxX - 7, 2.4, 0.5, wm, (7 + B.maxX) / 2 - 1, 1.2, B.maxZ + 2.5));
  const pil = mat('#173a2b');
  root.add(bx(1.6, 8, 1.6, pil, -7, 4, B.maxZ + 2.5)); root.add(bx(1.6, 8, 1.6, pil, 7, 4, B.maxZ + 2.5));
  root.add(bx(16, 2.2, 1.2, pil, 0, 8.6, B.maxZ + 2.5));
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.9), new THREE.MeshStandardMaterial({ map: signTex(['DOMINION UNIVERSITY', 'City of Faith · Ibadan'], { bg: '#173a2b', fg: '#ffc22e', size: 96, sub: 52 }) }));
  gs.position.set(0, 8.6, B.maxZ + 3.15); root.add(gs);
  const gs2 = gs.clone(); gs2.rotation.y = Math.PI; gs2.position.z = B.maxZ + 1.85; root.add(gs2);
  root.add(bx(5, 3.2, 4, mat('#f6f1e4'), 12, 1.6, B.maxZ - 3)); root.add(bx(5.6, 0.3, 4.6, mat('#173a2b'), 12, 3.3, B.maxZ - 3));
  colliders.push({ minX: 9.2, maxX: 14.8, minZ: B.maxZ - 5.2, maxZ: B.maxZ - 0.8 });

  // staff quarters and extras
  for (let i = 0; i < 4; i++) {
    const x = 70 + i * 13, z = -86; root.add(bx(9, 3.4, 8, mat('#f4ead8'), x, 1.7, z));
    const r = prismRoof(9, 8, 2.4, 0.6, new THREE.MeshStandardMaterial({ map: roofTex('#8a3324'), roughness: 0.6, metalness: 0.2 })); r.position.set(x, 3.4, z); root.add(r);
    colliders.push({ minX: x - 5, maxX: x + 5, minZ: z - 4.5, maxZ: z + 4.5 });
  }
  // parking with cars by the Senate
  const carCols = ['#c8371e', '#f4f4f4', '#1d1a16', '#2f6fde', '#9aa3ad', '#ffc22e', '#3f9b52'];
  const carMesh = (c) => { const g = new THREE.Group(); g.add(bx(4.2, 0.8, 1.9, mat(c, { metalness: 0.4, roughness: 0.35 }), 0, 0.7, 0)); g.add(bx(2.4, 0.7, 1.7, mat('#22313d', { metalness: 0.5, roughness: 0.2 }), -0.2, 1.4, 0)); for (const a of [-1.3, 1.3]) for (const b2 of [-0.95, 0.95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12), mat('#111')); w.rotation.x = Math.PI / 2; w.position.set(a, 0.35, b2); g.add(w); } return g; };
  for (let i = 0; i < 8; i++) { const c = carMesh(carCols[i % 7]); c.position.set(30 + i * 3.2, 0, -34); c.rotation.y = Math.PI / 2; root.add(c); }
  colliders.push({ minX: 28, maxX: 54.6, minZ: -36.5, maxZ: -31.5 });
  const traffic = [];
  for (let i = 0; i < 16; i++) { const c = carMesh(carCols[i % 7]); const lane = i % 2; c.position.set(-300 + i * 38, 0, lane ? 136 : 144); c.rotation.y = lane ? Math.PI : 0; root.add(c); traffic.push({ c, v: (lane ? -1 : 1) * (14 + (i % 5) * 3) }); }
  movers.push((t, dt) => { for (const o of traffic) { o.c.position.x += o.v * dt; if (o.c.position.x > 300) o.c.position.x = -300; if (o.c.position.x < -300) o.c.position.x = 300; } });

  // lamps
  const lampPos = [];
  for (let z = 52; z < 120; z += 14) { lampPos.push([5.5, z], [-5.5, z]); }
  for (let x = -32; x <= 32; x += 16) { lampPos.push([x, -35], [x, 49]); }
  for (let z = -22; z <= 36; z += 14) { lampPos.push([-45, z], [45, z], [85, z]); }
  for (let z = -76; z <= 66; z += 14) lampPos.push([-85, z]);
  for (let x = 50; x <= 80; x += 15) { lampPos.push([x, -35], [-x, -35]); }
  for (let a = 0; a < 6; a++) lampPos.push([Math.cos(a / 6 * Math.PI * 2) * 15, 7 + Math.sin(a / 6 * Math.PI * 2) * 15]);
  const poleG = new THREE.CylinderGeometry(0.09, 0.12, 5, 8), headG = new THREE.SphereGeometry(0.32, 12, 8);
  const poleI = new THREE.InstancedMesh(poleG, mat('#2b2d3a', { metalness: 0.5, roughness: 0.4 }), lampPos.length);
  const headM = new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffd27a', emissiveIntensity: 0 });
  const headI = new THREE.InstancedMesh(headG, headM, lampPos.length);
  const glowT = glowTex();
  lampPos.forEach(([x, z], i) => {
    dm.position.set(x, 2.5, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); poleI.setMatrixAt(i, dm.matrix);
    dm.position.set(x, 5.1, z); dm.updateMatrix(); headI.setMatrixAt(i, dm.matrix);
    const gsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: '#ffcf7a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    gsp.position.set(x, 5.1, z); gsp.scale.set(5, 5, 1); root.add(gsp); glows.push(gsp);
  });
  poleI.castShadow = true; root.add(poleI); root.add(headI);
  const plazaLights = [];
  for (let a = 0; a < 3; a++) { const l = new THREE.PointLight('#ffcf8a', 0, 34, 1.6); l.position.set(Math.cos(a * 2.1) * 12, 5, 7 + Math.sin(a * 2.1) * 12); root.add(l); plazaLights.push(l); }

  // benches
  for (let a = 0; a < 8; a++) {
    const ang = a / 8 * Math.PI * 2 + 0.2, x = Math.cos(ang) * 12.5, z = 7 + Math.sin(ang) * 12.5;
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = -ang + Math.PI / 2;
    b.add(bx(2.2, 0.12, 0.6, mat('#9a6a3c'), 0, 0.5, 0)); b.add(bx(2.2, 0.5, 0.1, mat('#9a6a3c'), 0, 0.85, -0.28)); b.add(bx(0.1, 0.5, 0.5, mat('#333'), -0.9, 0.25, 0)); b.add(bx(0.1, 0.5, 0.5, mat('#333'), 0.9, 0.25, 0));
    root.add(b);
  }

  // trees
  const occ = [...colliders.map(c => [c.minX - 2, c.maxX + 2, c.minZ - 2, c.maxZ + 2]),
    [-44, 44, -34, 48], [-5, 5, 40, 125], [-300, 300, 128, 152], [sp.x - sp.w / 2 - 2, sp.x + sp.w / 2 + 2, sp.z - sp.d / 2 - 8, sp.z + sp.d / 2 + 2], [-23, -5, 81, 111],
    ...ROADS.map(([w, d, x, z]) => [x - w / 2 - 2.5, x + w / 2 + 2.5, z - d / 2 - 2.5, z + d / 2 + 2.5])];
  const free = (x, z) => !occ.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
  const palms = [], trees = [];
  for (let z = 52; z < 118; z += 10) { palms.push([7.5, z], [-7.5, z]); }
  for (let x = -36; x <= 36; x += 12) { palms.push([x, -36.5]); }
  let tries = 0;
  while (trees.length + palms.length < 260 && tries++ < 5000) {
    const x = -118 + srnd() * 236, z = -96 + srnd() * 214;
    if (!free(x, z)) continue;
    (srnd() < 0.3 ? palms : trees).push([x, z]);
  }
  for (let i = 0; i < 90; i++) { const a = srnd() * Math.PI * 2, r = 170 + srnd() * 120; trees.push([Math.cos(a) * r, Math.sin(a) * r * 0.9 - 20]); }
  const trunkM = mat('#7a5a3a'), palmTrunkM = mat('#8d7350');
  const tI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.38, 3, 7), trunkM, trees.length);
  const cI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), trees.length * 3);
  const col3 = new THREE.Color();
  trees.forEach(([x, z], i) => {
    const s = 0.8 + srnd() * 0.8;
    dm.position.set(x, 1.5 * s, z); dm.rotation.set(0, srnd() * 6, 0); dm.scale.set(s, s, s); dm.updateMatrix(); tI.setMatrixAt(i, dm.matrix);
    for (let k = 0; k < 3; k++) {
      const cs = s * (1.9 + srnd() * 1.1);
      dm.position.set(x + (srnd() - 0.5) * 2 * s, (3.6 + srnd() * 1.6) * s, z + (srnd() - 0.5) * 2 * s); dm.scale.set(cs, cs * 0.82, cs); dm.updateMatrix(); cI.setMatrixAt(i * 3 + k, dm.matrix);
      col3.setHSL(0.27 + srnd() * 0.07, 0.45 + srnd() * 0.2, 0.28 + srnd() * 0.12); cI.setColorAt(i * 3 + k, col3);
    }
  });
  tI.castShadow = cI.castShadow = true; cI.receiveShadow = true; root.add(tI, cI);
  const pT = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1, 7), palmTrunkM, palms.length * 4);
  const fG = new THREE.BoxGeometry(0.5, 0.05, 3); fG.translate(0, 0, 1.5);
  const fI = new THREE.InstancedMesh(fG, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), palms.length * 9);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  palms.forEach(([x, z], i) => {
    const h = 6 + srnd() * 3, lean = (srnd() - 0.5) * 0.25, la = srnd() * 6; let px = x, pz = z, py = 0;
    for (let k = 0; k < 4; k++) {
      const seg = h / 4; const ang = lean * (k + 1) * 0.6;
      dm.position.set(px + Math.cos(la) * Math.sin(ang) * seg / 2, py + seg / 2, pz + Math.sin(la) * Math.sin(ang) * seg / 2);
      dm.rotation.set(Math.sin(la) * ang, 0, -Math.cos(la) * ang); dm.scale.set(1 - k * 0.08, seg, 1 - k * 0.08); dm.updateMatrix(); pT.setMatrixAt(i * 4 + k, dm.matrix);
      px += Math.cos(la) * Math.sin(ang) * seg; pz += Math.sin(la) * Math.sin(ang) * seg; py += seg * Math.cos(ang);
    }
    for (let k = 0; k < 9; k++) {
      dm.position.set(px, py, pz); dm.rotation.set(0.45 + srnd() * 0.35, k / 9 * Math.PI * 2 + srnd() * 0.3, 0, 'YXZ'); dm.scale.set(1, 1, 0.8 + srnd() * 0.4); dm.updateMatrix(); fI.setMatrixAt(i * 9 + k, dm.matrix);
      col3.setHSL(0.28 + srnd() * 0.05, 0.55, 0.3 + srnd() * 0.1); fI.setColorAt(i * 9 + k, col3);
    }
  });
  pT.castShadow = fI.castShadow = true; root.add(pT, fI);
  // hedges and flowers near entrances and plaza
  const hedge = [], flowers = [];
  for (let a = 0; a < 40; a++) { const ang = a / 40 * Math.PI * 2; if (Math.abs(Math.sin(ang)) > 0.92 || Math.abs(Math.cos(ang)) > 0.97) continue; hedge.push([Math.cos(ang) * 18.6, 7 + Math.sin(ang) * 18.6]); }
  for (const d of doors) if (!d.zone) for (let k = -2; k <= 2; k++) { if (Math.abs(k) < 1) continue; const px = d.x + (d.ry === 0 || d.ry === Math.PI ? k * 2.4 : 0), pz = d.z + (d.ry === 0 || d.ry === Math.PI ? 0 : k * 2.4); flowers.push([px, pz]); }
  const hI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshStandardMaterial({ color: '#3d8a3a', roughness: 0.95, flatShading: true }), hedge.length);
  hedge.forEach(([x, z], i) => { dm.position.set(x, 0.55, z); dm.rotation.set(0, i, 0); dm.scale.set(1.3, 0.8, 1.3); dm.updateMatrix(); hI.setMatrixAt(i, dm.matrix); });
  hI.castShadow = true; root.add(hI);
  const flI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshStandardMaterial({ roughness: 0.6 }), flowers.length * 12);
  let fi = 0; for (const [x, z] of flowers) for (let k = 0; k < 12; k++) { dm.position.set(x + (srnd() - 0.5) * 1.6, 0.3 + srnd() * 0.25, z + (srnd() - 0.5) * 1.6); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); flI.setMatrixAt(fi, dm.matrix); flI.setColorAt(fi++, col3.set(['#ef5d8c', '#ffc22e', '#ffffff', '#e4572e', '#b04ad1'][Math.floor(srnd() * 5)])); }
  flI.count = fi; root.add(flI);
  const bushI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshStandardMaterial({ color: '#4e9a3f', roughness: 0.95, flatShading: true }), flowers.length);
  flowers.forEach(([x, z], i) => { dm.position.set(x, 0.4, z); dm.scale.set(1.1, 0.7, 1.1); dm.updateMatrix(); bushI.setMatrixAt(i, dm.matrix); }); root.add(bushI);

  // distant hills
  const hm = new THREE.MeshStandardMaterial({ color: '#6f9b6a', roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 380 + srnd() * 90; const hgt = 30 + srnd() * 55; const c = new THREE.Mesh(new THREE.ConeGeometry(60 + srnd() * 60, hgt, 6), hm); c.position.set(Math.cos(a) * r, hgt / 2 - 2, Math.sin(a) * r); c.rotation.y = srnd() * 3; root.add(c); }

  return {
    root, colliders, doors, labels,
    setNight(n) {
      for (const m of nightMats) { m.emissive.setRGB(n, n * 0.95, n * 0.85); m.emissiveIntensity = 1.1; }
      headM.emissiveIntensity = n * 2.2; for (const g of glows) g.material.opacity = n * 0.85;
      for (const l of plazaLights) l.intensity = n * 60;
    },
    update(t, dt) { for (const m of movers) m(t, dt); }
  };
}

function stripeTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4aa64a' : '#58b556'; g.fillRect(i * 64, 0, 64, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flagTex(i) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 120; const g = c.getContext('2d');
  if (i === 1) { g.fillStyle = '#008751'; g.fillRect(0, 0, 64, 120); g.fillStyle = '#fff'; g.fillRect(64, 0, 64, 120); g.fillStyle = '#008751'; g.fillRect(128, 0, 64, 120); }
  else if (i === 0) { g.fillStyle = '#173a2b'; g.fillRect(0, 0, 192, 120); g.fillStyle = '#ffc22e'; g.font = '800 64px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DU', 96, 64); }
  else { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 192, 120); g.fillStyle = '#008751'; g.fillRect(0, 0, 192, 40); g.fillRect(0, 80, 192, 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,230,170,.5)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export function drawMinimap(canvas, doors) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const sx = W / (BOUNDS.maxX - BOUNDS.minX + 20), sz = H / (BOUNDS.maxZ - BOUNDS.minZ + 20);
  const P = (x, z) => [(x - BOUNDS.minX + 10) * sx, (z - BOUNDS.minZ + 10) * sz];
  g.fillStyle = '#6fb257'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#4b5157';
  const R = (x, z, w, d) => { const [a, b] = P(x - w / 2, z - d / 2); g.fillRect(a, b, w * sx, d * sz); };
  for (const [w, d, x, z] of ROADS) R(x, z, w, d);
  g.fillStyle = '#e3d3b0'; const [cx, cz] = P(0, 7); g.beginPath(); g.arc(cx, cz, 17 * sx, 0, 7); g.fill();
  { const Z = id => ZONES.find(z => z.id === id); const sp = Z('sports'), ct = Z('court'); g.fillStyle = '#4aa64a'; R(sp.x, sp.z, sp.w, sp.d); g.fillStyle = '#2f6f8f'; R(ct.x, ct.z, ct.w, ct.d); }
  for (const b of BUILDINGS) { g.fillStyle = b.hostel ? '#f4dcb8' : '#ffffff'; R(b.x, b.z, b.w, b.d); g.strokeStyle = b.band; g.lineWidth = 2; const [a, c] = P(b.x - b.w / 2, b.z - b.d / 2); g.strokeRect(a, c, b.w * sx, b.d * sz); }
  { const mk = ZONES.find(z => z.id === 'market'); g.fillStyle = '#f4e4c4'; R(mk.x, mk.z, mk.w, mk.d); }
  return P;
}
