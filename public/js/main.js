import * as THREE from 'three';
import { inject } from '@vercel/analytics';
import { HALLS, DEPTS, FACULTIES, SKINS, HAIR_M, HAIR_F, TOPS, LEVELS, ROOMS, ROOM_BLOCKS, ROOM_CAP, ageFrom } from './config.js';
import { buildCampus, BUILDINGS, ZONES, BOUNDS, NODES, EDGES, drawMinimap } from './world.js';
import { buildInterior } from './interiors.js';
import { createAvatar } from './avatar.js';
import { createSim, freshState, STARTS, PALS, naira, DAYS, SEMS, clock, cls, clamp } from './sim.js';
import { createNet } from './net.js';
import { createPad } from './pad.js';
import { match } from './matches.js';
import { MENUS, plevel, xpFor, mins } from './sim.js';

// Vercel Web Analytics only exists on the Vercel site; elsewhere (Render, localhost) its script would 404.
if (/\.vercel\.app$/.test(location.hostname)) inject();

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LKEY = 'dulife3_local', QKEY = 'dulife3_quality';
const WALLET_STIPEND = 10000; // must match the server's weekly wallet credit (display only)
const touch = matchMedia('(pointer:coarse)').matches;
const loadStep = (p, t) => { $('#loadB').style.width = p + '%'; if (t) $('#loadT').textContent = t; };

/* ================= renderer, sky, lights ================= */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let quality = 'high'; try { quality = localStorage.getItem(QKEY) || (touch ? 'fast' : 'high'); } catch { }
function applyQuality() { renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.75 : 1)); renderer.shadowMap.enabled = quality === 'high'; sunL.castShadow = quality === 'high'; }
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const fogObj = new THREE.Fog('#bfe3f2', 160, 560); scene.fog = fogObj;
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2000);
const hemi = new THREE.HemisphereLight('#d6ecff', '#55703f', 1.0); scene.add(hemi);
const sunL = new THREE.DirectionalLight('#fff1d6', 2.6); sunL.shadow.mapSize.set(2048, 2048);
Object.assign(sunL.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 420 }); sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.05;
scene.add(sunL, sunL.target);
const skyU = { top: { value: new THREE.Color('#3b8fd9') }, hor: { value: new THREE.Color('#bfe3f2') }, bot: { value: new THREE.Color('#6f9b6a') }, c: { value: new THREE.Vector3() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: 'uniform vec3 top;uniform vec3 hor;uniform vec3 bot;uniform vec3 c;varying vec3 vW;void main(){float h=normalize(vW-c).y;vec3 col=h>0.?mix(hor,top,pow(clamp(h,0.,1.),.55)):mix(hor,bot,clamp(-h*5.,0.,1.));gl_FragColor=vec4(col,1.);}' }));
sky.renderOrder = -1; scene.add(sky);
const starG = new THREE.BufferGeometry(); { const a = new Float32Array(1800 * 3); for (let i = 0; i < 1800; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, r = 1300, s = Math.sqrt(1 - u * u); a.set([Math.cos(t) * s * r, Math.abs(u) * r * 0.9 + 60, Math.sin(t) * s * r], i * 3); } starG.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(26, 20, 12), new THREE.MeshBasicMaterial({ color: '#fff3c0', fog: false })); scene.add(sunDisc);
applyQuality();

/* ================= world ================= */
const outdoor = new THREE.Group(); scene.add(outdoor);
let campus;
const nodeIds = Object.keys(NODES), adj = Object.fromEntries(nodeIds.map(k => [k, []]));
for (const [a, b] of EDGES) { adj[a].push(b); adj[b].push(a); }
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nearestNode = p => nodeIds.reduce((best, k) => dist2(NODES[k], p) < dist2(NODES[best], p) ? k : best, nodeIds[0]);
function route(from, to) {
  const s = nearestNode(from), t = nearestNode(to); const d = { [s]: 0 }, prev = {}, Q = new Set(nodeIds);
  while (Q.size) { let u = null; for (const k of Q) if (d[k] != null && (u == null || d[k] < d[u])) u = k; if (u == null) break; Q.delete(u); if (u === t) break; for (const v of adj[u]) { const nd = d[u] + dist2(NODES[u], NODES[v]); if (d[v] == null || nd < d[v]) { d[v] = nd; prev[v] = u; } } }
  const path = []; let k = t; while (k) { path.unshift(NODES[k]); k = prev[k]; }
  if (path.length > 1 && dist2(from, path[1]) < dist2(path[0], path[1])) path.shift();
  path.push(to); return path.map(([x, z]) => ({ x, z }));
}

/* ================= state ================= */
const net = createNet();
let acct = null, sim = null, S = null, offline = true;
let player = null, playerPos = new THREE.Vector3(0, 0, 30), playerRy = Math.PI, curAnim = 'idle';
let sceneId = 'campus', inter = null, colliders = [], bounds = BOUNDS, zoneNow = null, curBld = null;
const remotes = new Map(); let npcs = [], roomNpcs = [];
const cam = { yaw: 0.7, pitch: 0.5, dist: 13, tYaw: 0.7, tPitch: 0.5, tDist: 13 };
let path = null, busy = false, playing = false, social = null;
const keys = {}; const joy = { x: 0, y: 0, on: false };
let miniP = null, miniBase = null;

/* ================= UI helpers ================= */
/* ---- little sounds (made in the browser, no files): a pop for gains, coins for money, a fanfare for levels ---- */
let actx = null, sfxOn = true; try { sfxOn = localStorage.getItem('dulife_sfx') !== '0'; } catch { }
function sfx(kind) {
  if (!sfxOn) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } if (actx.state === 'suspended') actx.resume();
  const N = { pop: [[660, 0.05]], coin: [[988, 0.06], [1319, 0.1]], level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.22]], done: [[784, 0.08], [1047, 0.16]], warn: [[440, 0.12], [330, 0.16]], bad: [[220, 0.18]] }[kind] || [[600, 0.05]];
  let t = actx.currentTime; for (const [f, d] of N) { const o = actx.createOscillator(), g = actx.createGain(); o.type = kind === 'bad' || kind === 'warn' ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.9; }
}
function toast(t, k = '') { const d = document.createElement('div'); d.className = 'toast ' + k; d.textContent = t; if (k === 'warn') sfx('warn'); else if (k === 'ach') sfx('done'); const b = $('#toasts'); b.appendChild(d); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => d.remove(), 3700); }
const mq = [];
function modal(o) { mq.push(o); if (mq.length === 1) showM(); }
function showM() {
  const o = mq[0]; if (!o) { $('#modal').hidden = true; return; }
  o._ch = o.ch || [{ l: o.ok || 'Continue' }];
  $('#mcard').innerHTML = `${o.k ? `<span class="kick">${esc(o.k)}</span>` : ''}<h2>${esc(o.t)}</h2>${o.x ? `<p>${esc(o.x)}</p>` : ''}${o.h || ''}<div class="choices">${o._ch.map((c, i) => `<button class="btn${c.cls ? ' ' + c.cls : i ? ' alt' : ''}" type="button" data-c="${i}">${esc(c.l)}</button>`).join('')}</div>`;
  $('#modal').hidden = false; o.after && o.after();
}
$('#mcard').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const o = mq.shift(); const c = o._ch[+b.dataset.c]; $('#modal').hidden = true; let keep = false; try { keep = !!c.f && c.f() === false; } finally { if (keep) mq.unshift(o); if (sim) { sim.tidy(); refresh(); save(); } showM(); } });
function screen(h, side = false) { const s = $('#screen'); s.innerHTML = h; s.hidden = false; s.classList.toggle('side', side); s.scrollTop = 0; }
function hideScreen() { $('#screen').hidden = true; }
const fade = (on) => new Promise(r => { $('#fade').classList.toggle('on', on); setTimeout(r, 260); });
function pops(d) {
  if (!d) return; const L = { know: 'Knowledge', energy: 'Energy', food: 'Food', vibes: 'Vibes', spirit: 'Spirit', hygiene: 'Hygiene', clothes: 'Clean clothes', rep: 'Rep', code: 'Tech', hustle: 'Hustle', disc: 'Discipline', fyp: 'Project', dance: 'Dancing', charm: 'Charisma', sport: 'Sports', lead: 'Leadership' };
  const ch = Object.entries(d).map(([k, v]) => `<i class="${v > 0 ? 'p' : 'm'}">${k === 'money' ? (v > 0 ? '+' : '−') + naira(Math.abs(v)) : (v > 0 ? '+' : '−') + Math.round(Math.abs(v)) + ' ' + L[k]}</i>`);
  if (!ch.length) return; const p = document.createElement('div'); p.className = 'pop'; p.innerHTML = ch.join(''); const b = $('#pops'); b.appendChild(p); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => p.remove(), 2900);
}
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const avChip = (look, name, on) => `<span class="av${on ? ' on' : ''}" style="background:${SKINS[look?.skin ?? 2]}">${esc(initials(name))}</span>`;

/* ================= avatars ================= */
function lookOf(a, st) { return { ...(a.look || {}), g: a.gender, outfit: st?.outfit || a.look?.outfit || 'casual' }; }
function makePlayer() {
  if (player) { outdoor.parent.remove(player.root); player.dispose(); }
  player = createAvatar(lookOf(acct, S)); scene.add(player.root);
  player.root.position.copy(playerPos); player.root.rotation.y = playerRy;
}
function tagFor(p) {
  const fr = social?.friends?.some(f => f.id === p.id), partner = social?.partner?.id === p.id;
  return [p.name, partner ? '♥ Your partner' : p.title ? '★ ' + p.title : `${p.level || ''}L · ${DEPTS[p.dept]?.n || ''}`, partner ? '#ff7aa8' : p.title ? '#ffd45a' : fr ? '#8fe3a0' : '#ffc22e'];
}
function addRemote(p) {
  removeRemote(p.id);
  const av = createAvatar({ ...p.look, g: p.look?.g || 'M' }); av.setTag(...tagFor(p));
  av.root.position.set(p.x, 0, p.z); av.root.rotation.y = p.ry; scene.add(av.root);
  av.root.traverse(o => o.userData.pid = p.id);
  remotes.set(p.id, { av, d: p, x: p.x, z: p.z, ry: p.ry, a: p.a || 'idle', lx: p.x, lz: p.z });
}
function removeRemote(id) { const r = remotes.get(id); if (!r) return; scene.remove(r.av.root); r.av.dispose(); remotes.delete(id); }
function clearRemotes() { for (const id of [...remotes.keys()]) removeRemote(id); }
function spawnNpcs() {
  const names = ['Tolu', 'Ife', 'Dami', 'Kene', 'Bola', 'Seyi', 'Tunde', 'Amaka', 'Chidi', 'Ronke', 'Femi', 'Zara', 'Ola', 'Kemi'];
  for (let i = 0; i < 14; i++) {
    const g = i % 2 ? 'F' : 'M';
    const av = createAvatar({ g, skin: i % 5, hair: (i * 3) % 5, top: TOPS[i % 8], outfit: i % 4 === 0 ? 'native' : i % 3 === 0 ? 'casual' : 'corporate', ank: i, gl: i % 5 === 0 });
    const k = nodeIds[(i * 7) % nodeIds.length]; const [x, z] = NODES[k];
    av.root.position.set(x + Math.random() * 4, 0, z + Math.random() * 4); outdoor.add(av.root);
    npcs.push({ av, name: names[i], path: [], wait: Math.random() * 3, speed: 1.5 + Math.random() * 0.8 });
  }
}
function updateNpcs(dt) {
  for (const n of npcs) {
    const p = n.av.root.position;
    if (!n.path.length) { n.wait -= dt; n.av.setAnim('idle'); if (n.wait <= 0) { const k = nodeIds[Math.floor(Math.random() * nodeIds.length)]; n.path = route([p.x, p.z], NODES[k]).map(q => ({ x: q.x + (Math.random() - 0.5) * 3, z: q.z + (Math.random() - 0.5) * 3 })); n.wait = 2 + Math.random() * 6; } }
    else { const t = n.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (d < 0.5) n.path.shift(); else { p.x += dx / d * n.speed * dt; p.z += dz / d * n.speed * dt; n.av.root.rotation.y = Math.atan2(dx, dz); n.av.setAnim('walk'); } }
    n.av.update(dt, n.path.length ? n.speed : 0);
  }
}

/* ================= scenes ================= */
const KIND = { auditorium: 'chapel', senate: 'admin', library: 'library', fcas: 'lecture', fasms: 'lecture', fahs: 'lecture', ict: 'ict', caf: 'caf', clinic: 'clinic', dome: 'eatery', onisasun: 'eatery', rehoboth: 'eatery', nbs: 'shop' };
const LOCOF = { chapel: 'chapel', admin: 'admin', library: 'library', lecture: 'lecture', ict: 'ict', caf: 'caf', clinic: 'clinic', lobby: 'lobby', room: 'room' };
function disposeInterior() { if (!inter) return; scene.remove(inter.group); inter.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); inter = null; for (const n of roomNpcs) n.av.dispose(); roomNpcs = []; }
async function goScene(id, opt = {}) {
  if (!opt.instant) await fade(true);
  if (tog) { net.send({ t: 'sessLeave' }); endTog({ why: 'you left the area', full: false }); }
  clearRemotes(); disposeInterior(); path = null;
  sceneId = id; const parts = id.split(':');
  if (id === 'campus') {
    outdoor.visible = true; sky.visible = stars.visible = sunDisc.visible = true; scene.fog = fogObj;
    colliders = campus.colliders; bounds = BOUNDS; curBld = null;
    const d = opt.door; if (d) { playerPos.set(d.x, 0, d.z); playerRy = d.ry ?? 0; cam.tYaw = cam.yaw = playerRy + 0.9; } else if (opt.pos) playerPos.set(opt.pos.x, 0, opt.pos.z);
    cam.tDist = 13; cam.tPitch = 0.5; S.loc = 'campus'; S.bld = null;
  } else {
    outdoor.visible = false; sky.visible = stars.visible = sunDisc.visible = false; scene.background = new THREE.Color('#14231c'); scene.fog = null;
    let kind, o = {};
    if (parts[0] === 'lobby') { kind = 'lobby'; curBld = BUILDINGS.find(b => b.hall === parts[1]); o.hall = HALLS.find(h => h.id === parts[1])?.n; o.rooms = `Rooms ${ROOMS[0]} to ${ROOMS[ROOMS.length - 1]}`; }
    else if (parts[0] === 'room') { kind = 'room'; curBld = BUILDINGS.find(b => b.hall === parts[1]); o.seed = [...parts[2]].reduce((a, c) => a + c.charCodeAt(0), 0); o.wall = curBld.wall; }
    else { curBld = BUILDINGS.find(b => b.id === parts[1]); kind = KIND[curBld.id]; if (kind === 'lecture') o.board = boardFor(curBld); if (kind === 'eatery') { o.style = curBld.id; const M = MENUS[curBld.id]; o.menu = ['MENU', M.items.slice(0, 6).map(([n, pr]) => `${n} ${naira(pr)}`).join(' · ')]; } }
    inter = buildInterior(kind, o); scene.add(inter.group);
    colliders = inter.colliders; bounds = inter.bounds;
    const sp = inter.spawn; playerPos.set(opt.at?.x ?? sp.x, 0, opt.at?.z ?? sp.z); playerRy = opt.at?.ry ?? sp.ry;
    cam.tDist = kind === 'chapel' ? 15 : kind === 'room' ? 12 : 11.5; cam.tPitch = 0.82; cam.tYaw = 0;
    S.loc = kind === 'eatery' || kind === 'shop' ? curBld.loc : LOCOF[kind]; S.bld = curBld?.id || null;
    if (kind === 'room' && offline) spawnRoomNpcs(); else spawnExtras(kind);
  }
  if (!inter) scene.background = null;
  player.root.position.copy(playerPos); player.root.position.y = 0; player.root.rotation.y = playerRy; setAnim('idle');
  net.send({ t: 'join', scene: id, x: playerPos.x, z: playerPos.z, ry: playerRy });
  refresh(); save();
  if (!opt.instant) await fade(false);
}
function boardFor(b) {
  if (b.fac !== sim.fac) return [FACULTIES[b.fac].s.toUpperCase(), 'Lecture theatre'];
  const cs = sim.courses(); if (!cs.length) return ['FINAL YEAR PROJECT', 'Defence coming soon'];
  if (S.day >= 22 && S.day <= 25) return [`EXAM: ${cs[S.day - 22]?.c || ''}`, 'No phones. No talking.'];
  const c = cs[(S.day + Math.floor(S.hour / 4)) % cs.length]; return [c.c, c.t];
}
function spawnRoomNpcs() {
  const names = acct.gender === 'F' ? ['Kemi', 'Zara'] : ['Tobi', 'Femi'];
  names.forEach((n, i) => {
    const av = createAvatar({ g: acct.gender, skin: (i * 2 + 1) % 5, hair: i + 1, top: TOPS[i + 2], outfit: 'casual' });
    const spot = inter.hot.find(h => h.id === 'bed' + (i + 1));
    const night = S.hour >= 21 || S.hour < 6.5;
    if (night) { av.root.position.set(spot.x, spot.y, spot.z); av.setAnim('sleep'); } else { av.root.position.set(i ? 2.2 : -0.9, 0, 1.6); av.root.rotation.y = i ? -2.2 : 2.2; av.setAnim(i ? 'idle' : 'dance'); }
    av.setTag(n, 'Roommate', '#8fe3a0'); inter.group.add(av.root); roomNpcs.push({ av });
  });
}
const EXTRAS = {
  lecture: () => [[2, -4.1, 0, 'idle', 0.4, 'Lecturer', 'corporate'], [-6, -1.45, Math.PI, 'study', 0], [-2.8, 0.1, Math.PI, 'study', 0.22], [5.8, -1.45, Math.PI, 'study', 0], [6.6, 1.65, Math.PI, 'study', 0.44], [2.6, 3.2, Math.PI, 'study', 0.66], [-6.4, 3.2, Math.PI, 'study', 0.66], [-1.2, 4.75, Math.PI, 'study', 0.88], [3.4, 0.1, Math.PI, 'study', 0.22]],
  library: () => [[5.5, 3.95, Math.PI, 'idle', 0, 'Librarian', 'corporate'], [5.5, -2.45, 0, 'study', 0], [1.7, 1.55, 0, 'study', 0], [5.0, 3.45, Math.PI, 'study', 0], [0.3, -2.45, 0, 'study', 0]],
  eatery: () => [[-2, -5.6, 0, 'idle', 0, 'Server', 'casual'], [-5, 0.2, Math.PI, 'sit', 0], [2.6, -1.4, 0, 'sit', 0], [-5, 3.6, Math.PI, 'sit', 0], [6, 0.3, 0, 'sit', 0], [-1.2, 2.0, 0, 'sit', 0]],
  shop: () => [[5.6, 2.4, 0, 'idle', 0, 'Cashier', 'casual'], [-3.6, -2, Math.PI / 2, 'idle', 0], [3.7, 0.5, -Math.PI / 2, 'idle', 0]],
  caf: () => [[-2, -6.45, 0, 'idle', 0, 'Cafeteria staff', 'casual'], [-6, -0.15, Math.PI, 'sit', 0], [3, -1.85, 0, 'sit', 0], [-6, 3.85, Math.PI, 'sit', 0], [7, 1.85, Math.PI, 'sit', 0], [-1.5, 2.15, 0, 'sit', 0], [3.0, 2.15, 0, 'sit', 0]],
  chapel: () => [[0, -6.9, 0, 'wave', 0.8, 'Chaplain', 'corporate'], ...[[-9.5, -3.5], [-7.5, -3.5], [-4.5, -2.2], [-2.5, -2.2], [3.5, -3.5], [5.5, -2.2], [8.5, -3.5], [-8.5, -0.9], [4.5, -0.9], [7.5, 0.4], [-5.5, 0.4], [2.5, 1.7]].map(([x, z]) => [x, z, Math.PI, 'sit', 0])],
  ict: () => [[-3.05, -3.3, Math.PI, 'study', 0], [1.9, -0.1, Math.PI, 'study', 0], [6.5, 3.1, Math.PI, 'study', 0], [-5.35, -0.1, Math.PI, 'study', 0]],
  admin: () => [[-5, -4.95, 0, 'idle', 0, 'Bursary', 'corporate'], [0, -4.95, 0, 'idle', 0, 'Records', 'corporate'], [5, -4.95, 0, 'idle', 0, 'Dean of Students', 'corporate'], [0, 2.7, Math.PI, 'sit', 0]],
  clinic: () => [[4.5, 0.25, 0, 'idle', 0, 'Nurse', 'corporate']],
  lobby: () => [[5.2, 4.35, Math.PI, 'idle', 0, 'Porter', 'corporate'], [-4.9, 1.4, Math.PI, 'sit', 0], [-3.9, 1.4, Math.PI, 'sit', 0]]
};
function spawnExtras(kind) {
  const list = EXTRAS[kind]?.() || []; let i = 0;
  for (const [x, z, ry, anim, y, tag, out] of list) {
    i++; const g = kind === 'lobby' ? acct.gender : i % 2 ? 'M' : 'F';
    const av = createAvatar({ g, skin: (i * 3) % 5, hair: (i * 2) % 5, top: TOPS[(i * 3) % 8], outfit: out || (kind === 'lecture' || kind === 'ict' || kind === 'library' ? 'corporate' : i % 3 === 0 ? 'native' : 'casual'), ank: i, gl: i % 4 === 0 });
    av.root.position.set(x, y || 0, z); av.root.rotation.y = ry; av.setAnim(anim); if (tag) av.setTag(tag, 'DU staff', '#9fb4ff');
    inter.group.add(av.root); roomNpcs.push({ av });
  }
}
async function enterDoor(d) {
  if (d.zone) return;
  if (d.b.hostel) {
    if (!offline && d.hall !== acct.hall) {
      const h = HALLS.find(x => x.id === d.hall);
      toast(h && h.g !== acct.gender ? `${h.n} is a ${h.g === 'M' ? "men's" : "women's"} hall. You can't go in.` : 'You can only enter your own hall of residence.', 'bad');
      return;
    }
    if (S.hour >= 22 && !S.curfewHit && d.hall === acct.hall) {
      await goScene('lobby:' + d.hall);
      modal({ k: "Porter's lodge", t: 'The porter is waiting', x: `"Where are you coming from by this time? Curfew was 10pm." The late book is open on his desk.`, ch: [
        { l: 'Apologise and write your name', f: () => { sim.lateEntry('sorry'); refresh(); } },
        { l: 'Slip him ₦1,000', f: () => { if (S.money < 1000) { toast('You do not have ₦1,000.'); sim.lateEntry('sorry'); } else sim.lateEntry('tip'); refresh(); } },
        { l: `Sweet-talk him (Charisma ${Math.min(10, Math.floor(S.charm / 10))})`, f: () => { sim.lateEntry('talk'); refresh(); } }] });
      return;
    }
    return goScene('lobby:' + d.hall);
  }
  return goScene('b:' + d.id);
}
async function exitInterior() {
  if (sceneId.startsWith('room:')) { const hall = sceneId.split(':')[1]; return goScene('lobby:' + hall, { at: { x: 5.4, z: -3.8, ry: 0 } }); }
  const id = curBld?.id; const d = campus.doors.find(x => x.id === id);
  return goScene('campus', { door: d });
}
function myBedSpot() {
  const mates = [{ id: acct.id }, ...(social?.roommates || [])].sort((a, b) => (a.id || 0) - (b.id || 0));
  const i = Math.max(0, mates.findIndex(m => m.id === acct.id)); return 'bed' + (i % 4);
}

/* ================= actions ================= */
function setAnim(a) { curAnim = a; player.setAnim(a); }
function walkTo(x, z, ghost) { path = [{ x, z, ghost }]; }
// Spots outdoors (no interior): the pitch, running track, stands, basketball court, hoop and bench.
const ZSPOTS = (() => { const sp = ZONES.find(z => z.id === 'sports'), ct = ZONES.find(z => z.id === 'court'); return {
  pitch: { id: 'pitch', x: sp.x, z: sp.z, ry: 0 }, track: { id: 'track', x: sp.x, z: sp.z, ry: 0, chipAt: { x: sp.x - 14, z: sp.z + 9 } },
  stands: { id: 'stands', x: sp.x + 4, z: sp.z - sp.d / 2 - 3.2, y: 0.6, ry: 0, pose: 'sit', camFront: true, out: { x: sp.x + 4, z: sp.z - sp.d / 2 + 1.5 } },
  court: { id: 'court', x: ct.x, z: ct.z, ry: 0 }, hoop: { id: 'hoop', x: ct.x, z: ct.z + 8, ry: 0 },
  bench: { id: 'bench', x: ct.x + 9.4, z: ct.z, y: 0.04, ry: -Math.PI / 2, pose: 'sit', out: { x: ct.x + 8.4, z: ct.z + 2 } }
}; })();
/* ---- live inter-department matches: players, ball and a scoreboard at each venue ---- */
// the hour on screen: while an action plays, the clock moves smoothly from its start to its end
const dispHour = () => hudAnim ? hudAnim.from.hour + (hudAnim.to.hour - hudAnim.from.hour) * Math.min(1, (performance.now() - hudAnim.t0) / hudAnim.dur) : S.hour;
const gm = k => match(k, S.day, dispHour(), S.level * 10 + S.sem);
const KIT = ['#2f6fde', '#d2552d', '#3f9b52', '#7b4fd6', '#e0a800', '#ef5d8c', '#1fa2a8', '#a85f00', '#222a35', '#c9c9c9'];
const kitOf = code => KIT[[...code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % KIT.length];
const VENUE = (() => { const sp = ZONES.find(z => z.id === 'sports'), ct = ZONES.find(z => z.id === 'court'); return {
  football: { cx: sp.x, cz: sp.z, hw: sp.w / 2 - 3, hd: sp.d / 2 - 3, n: 4, ax: 'x', board: [sp.x - 12, 8.2, sp.z - sp.d / 2 - 6.5, 0, 9, 2.25] },
  basketball: { cx: ct.x, cz: ct.z, hw: 5.5, hd: 11.5, n: 3, ax: 'z', board: [ct.x, 5.6, ct.z - 15.2, 0, 6.4, 1.6] } }; })();
const MV = {};
function scoreBoard(k) {
  if (MV[k]?.board) return MV[k];
  const v = VENUE[k], cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const [x, y, z, ry, w, h] = v.board, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = ry; outdoor.add(m);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, y - h / 2, 0.25), new THREE.MeshStandardMaterial({ color: '#3b3f46' })); post.position.set(x, (y - h / 2) / 2, z); outdoor.add(post);
  MV[k] = { board: m, cv, tex, key: '', men: [], ball: null, last: null };
  return MV[k];
}
function drawBoard(st, m) {
  const key = m.live ? `${m.a}${m.score}${m.clock}` : `${m.a}${m.b}${m.soon}`; if (key === st.key) return; st.key = key;
  const g = st.cv.getContext('2d'); g.fillStyle = '#10261c'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#ffc22e'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
  g.textAlign = 'center'; g.fillStyle = m.live ? '#ff5a4e' : '#9fd4b0'; g.font = '800 26px Nunito, sans-serif'; g.fillText(m.live ? `LIVE · ${m.clock}` : `NEXT · ${m.when.toUpperCase()}`, 256, 38);
  g.font = '900 52px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(m.live ? `${m.a}  ${m.score[0]} – ${m.score[1]}  ${m.b}` : `${m.a}  vs  ${m.b}`, 256, 104);
  st.tex.needsUpdate = true;
}
function matchMen(k, st, m) {
  const v = VENUE[k];
  for (let t = 0; t < 2; t++) for (let i = 0; i < v.n; i++) {
    const av = createAvatar({ g: k === 'basketball' && i === 1 ? 'F' : 'M', skin: (i * 2 + t) % 5, hair: (i + t * 2) % 5, top: kitOf(t ? m.b : m.a), outfit: 'casual' });
    const d = [0.7, 0.4, 0.12, 0.25][i] ?? 0.3, lat = (i - (v.n - 1) / 2) * (v.ax === 'x' ? v.hd : v.hw) * 0.55;
    const home = v.ax === 'x' ? { x: v.cx + (t ? 1 : -1) * v.hw * d, z: v.cz + lat } : { x: v.cx + lat, z: v.cz + (t ? 1 : -1) * v.hd * d };
    av.root.position.set(home.x, 0, home.z); outdoor.add(av.root); st.men.push({ av, t, home });
  }
  st.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshStandardMaterial({ color: k === 'football' ? '#f4f4f4' : '#e8762b' })); st.ball.position.set(v.cx, 0.16, v.cz); outdoor.add(st.ball);
  st.btx = v.cx; st.btz = v.cz; st.bt = 0;
}
function clearMen(st) { for (const x of st.men) { outdoor.remove(x.av.root); x.av.dispose(); } st.men = []; if (st.ball) { outdoor.remove(st.ball); st.ball = null; } }
let matchT = 0;
function updateMatches(dt, now) {
  for (const k of ['football', 'basketball']) {
    const v = VENUE[k], st = scoreBoard(k), near = Math.hypot(playerPos.x - v.cx, playerPos.z - v.cz) < 110;
    if (now - matchT > 400) { const m = gm(k); st.m = m; drawBoard(st, m);
      const sc = m.live ? m.score.join('-') : null;
      if (m.live && near && st.last != null && sc !== st.last) { if (k === 'football') { const tm = m.score[0] > +st.last.split('-')[0] ? m.a : m.b; toast(`GOAL for ${tm}! ${m.a} ${m.score[0]} – ${m.score[1]} ${m.b}`, 'good'); st.btx = v.cx + (tm === m.a ? 1 : -1) * (v.hw + 1); st.btz = v.cz; st.bt = now + 1800; } }
      if (!m.live && st.last != null && st.m0?.live && near) toast(`Full time: ${st.m0.a} ${st.m0.score[0]} – ${st.m0.score[1]} ${st.m0.b}`);
      if (st.m0 && st.m0.live !== m.live && near) refresh(); // the Watch action appears or goes away
      st.last = sc; st.m0 = m;
    }
    const m = st.m; if (!m) continue;
    if (m.live && near && !st.men.length) matchMen(k, st, m);
    if ((!m.live || !near) && st.men.length) clearMen(st);
    if (!st.men.length) continue;
    // the ball goes somewhere new every couple of seconds; the nearest player on each side chases it
    if (now > st.bt) { st.bt = now + 1500 + Math.random() * 1400; st.btx = v.cx + (Math.random() * 2 - 1) * v.hw * 0.9; st.btz = v.cz + (Math.random() * 2 - 1) * v.hd * 0.9; }
    const b = st.ball.position, bs = Math.min(1, dt * 1.6); b.x += (st.btx - b.x) * bs; b.z += (st.btz - b.z) * bs; b.y = k === 'basketball' ? 0.16 + Math.abs(Math.sin(now / 160)) * 0.7 : 0.16;
    const chase = [0, 1].map(t => { let best = null, bd = 1e9; for (const x of st.men) if (x.t === t) { const d = Math.hypot(x.av.root.position.x - b.x, x.av.root.position.z - b.z); if (d < bd) { bd = d; best = x; } } return best; });
    for (const x of st.men) {
      const p = x.av.root.position, tx = chase.includes(x) ? b.x - (x.t ? -0.5 : 0.5) : x.home.x * 0.65 + b.x * 0.35, tz = chase.includes(x) ? b.z : x.home.z * 0.65 + b.z * 0.35;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = d > 0.3 ? Math.min(5.5, d * 3) : 0;
      if (sp) { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; x.av.root.rotation.y = Math.atan2(dx, dz); } else x.av.root.rotation.y = Math.atan2(b.x - p.x, b.z - p.z);
      x.av.setAnim(sp > 2.5 ? 'run' : sp ? 'walk' : 'idle'); x.av.update(dt, sp);
    }
  }
  if (now - matchT > 400) matchT = now;
}
let actSpeed = 0; // leg speed for animations while an action moves you around (running, dribbling)
let idleAcc = 0;
function hotFor(a) {
  if (!a.spot) return null;
  if (!inter) return sceneId === 'campus' ? ZSPOTS[a.spot] || null : null;
  const id = a.spot === 'bed' ? myBedSpot() : a.spot;
  return inter.hot.find(h => h.id === id) || inter.hot.find(h => h.id.startsWith(a.spot));
}
function waitArrive() { return new Promise(r => { const t0 = performance.now(); const chk = () => { if (!path || performance.now() - t0 > 15000) { path = null; r(); } else requestAnimationFrame(chk); }; chk(); }); }
function orderMenu(a) {
  const M = MENUS[a.order], q = M.items.map(() => 0);
  const total = () => M.items.reduce((t, it, i) => t + it[1] * q[i], 0), food = () => M.items.reduce((t, it, i) => t + (it[2].food || 0) * q[i], 0);
  const body = () => `<div class="order">${M.items.map((it, i) => `<div class="oi"><div><b>${esc(it[0])}</b><span>${naira(it[1])}${it[2].food ? ` · +${it[2].food} food` : ''}${it[2].vibes ? ` · +${it[2].vibes} vibes` : ''}</span></div><div class="qty"><button class="btn sm alt" type="button" data-m="${i}" aria-label="One less">−</button><em>${q[i]}</em><button class="btn sm" type="button" data-p="${i}" aria-label="One more">+</button></div></div>`).join('')}</div><p class="otot">Total <b>${naira(total())}</b> · You have ${naira(S.money)}${!M.shop && food() + S.food > 125 ? ' · <span class="warnt">That is more than you can finish</span>' : ''}</p>`;
  modal({ k: M.n, t: M.shop ? 'Fill your basket' : 'What will you eat?', h: `<div id="ordB">${body()}</div>`, ch: [{ l: M.shop ? 'Pay at the till' : 'Order and eat', keep: true, f: () => {
      const n = q.reduce((x, y) => x + y, 0); if (!n) { toast('Pick something first.'); return false; } if (total() > S.money) { toast('Not enough money.'); return false; }
      const go = sim.orderAct(a.order, q.map((v, i) => [i, v])); let tries = 0;
      const run = () => { if ((!$('#modal').hidden || busy) && tries++ < 100) return setTimeout(run, 200); runAction(go); }; setTimeout(run, 60);
    } }, { l: 'Cancel' }],
    after: () => { const b = $('#ordB'); b.innerHTML = body(); b.onclick = e => { const p = e.target.closest('[data-p]'), m = e.target.closest('[data-m]'); if (p) q[+p.dataset.p] = Math.min(9, q[+p.dataset.p] + 1); else if (m) q[+m.dataset.m] = Math.max(0, q[+m.dataset.m] - 1); else return; sfx('pop'); b.innerHTML = body(); }; } });
}
async function runAction(a) {
  if (busy || !$('#modal').hidden) return;
  const why = sim.reqOf(a); if (why) { toast(why); return; }
  if (a.order) { orderMenu(a); return; }
  busy = true;
  try {
    const h = hotFor(a);
    if (h && a.id !== 'myroom') {
      // inside a room with a bathroom, go through its doorway instead of through the wall
      const gx = h.x, gz = h.z + (h.pose === 'sleep' ? 1.3 : 0);
      walkPath(gx, gz, true); path.push({ x: gx, z: gz, ghost: true }); // last short step onto the bed, chair or seat
      await waitArrive(); playerPos.set(h.x, h.y || 0, h.z); playerRy = h.ry;
      if (h.camFront) { cam.tYaw = playerRy; cam.tPitch = 0.32; } // e.g. the stands: look at the player from the pitch, not through the roof
    }
    if (a.id === 'sleep') {
      setAnim('sleep'); await new Promise(r => setTimeout(r, 700)); await fade(true);
      const d = sim.doAct(a); await new Promise(r => setTimeout(r, 500)); setAnim('idle'); playerPos.y = 0; await fade(false); pops(d);
    } else if (a.id === 'myroom' || a.id === 'outfit') {
      sim.doAct(a);
    } else {
      setAnim(a.pose || 'idle');
      // moving actions (football, jogging, basketball) last longer so you can watch yourself play.
      // The result is worked out now, and the bars and clock move smoothly towards it while you do it.
      const dur = (a.move ? 6.5 : a.live ? clamp(2.5 + a.h * 2.5, 3, 6) : clamp(1.4 + a.h * 1.4, 1.4, 4.5)) * 1000; $('#progT').textContent = a.l + '…'; $('#prog').hidden = false; const pb = $('#progB');
      const from = hudSnap(), h0 = S.hour; const d = sim.doAct(a); hudAnim = { from, to: hudSnap(), t0: performance.now(), dur };
      const c = { x: playerPos.x, z: playerPos.z }, Rm = a.move || 0, w = Rm ? 5.5 / Rm : 0;
      if (Rm) actSpeed = 6;
      await new Promise(r => { const t0 = performance.now(); const step = () => {
        const el = (performance.now() - t0) / 1000, p = Math.min(1, el * 1000 / dur); pb.style.width = p * 100 + '%'; updateNeeds();
        if (a.live) { const m = match(a.live, S.day, h0 + (S.hour - h0) * p, S.level * 10 + S.sem); if (m.live) $('#progT').textContent = `${m.a} ${m.score[0]} – ${m.score[1]} ${m.b} · ${m.clock}`; }
        if (Rm) { // run a loop: spiral out from the centre, then go round
          const rad = Rm * Math.min(1, el / 0.8), th = el * w;
          playerPos.x = c.x + rad * Math.sin(th); playerPos.z = c.z + rad * Math.cos(th);
          playerRy = Math.atan2(Math.cos(th), -Math.sin(th)) + (el < 0.8 ? 0 : 0);
        }
        if (p < 1) requestAnimationFrame(step); else r(); }; step(); });
      actSpeed = 0;
      $('#prog').hidden = true; hudAnim = null; pops(d); if (d && Object.values(d).some(v => v > 0)) sfx(d.money > 0 ? 'coin' : 'pop');
      if (h?.out) { playerPos.set(h.out.x, 0, h.out.z); }
      else if (a.pose === 'sleep' || (playerPos.y > 0.2)) { playerPos.y = 0; playerPos.z += 1.2; }
      setAnim('idle');
    }
  } finally { busy = false; refresh(); save(); }
}

/* ================= HUD and panels ================= */
function refresh() {
  if (!sim || !playing) return;
  const n = [['energy', 'Energy', '#ffc22e'], ['food', 'Food', '#ff8a3d'], ['vibes', 'Vibes', '#ef5d8c'], ['spirit', 'Spirit', '#8fd0f2'], ['hygiene', 'Hygiene', '#2fbfa8']];
  const key = acct.id + acct.name;
  if ($('#hudL').dataset.k !== key) {
    $('#hudL').dataset.k = key;
    $('#hudL').innerHTML = `<div class="me">${avChip(acct.look, acct.name)}<div><b>${esc(acct.name)}</b><span id="hudSub"></span></div><button class="lvchip" id="lvChip" type="button" aria-label="Open your profile"><b id="lvN"></b><i><u id="lvB"></u></i></button></div>
    <div class="needs">${n.map(([k, l, c]) => `<div class="need" data-k="${k}"><span>${l}</span><div class="bar"><i style="background:${c}"></i></div><em></em></div>`).join('')}</div>`;
    $('#lvChip').onclick = () => pad.open('me');
  }
  const L = plevel(S.xp); $('#hudSub').textContent = `${S.level}L · ${DEPTS[acct.dept].n}`; $('#lvN').textContent = 'Lv ' + L; $('#lvB').style.width = Math.round(100 * (S.xp - xpFor(L)) / (xpFor(L + 1) - xpFor(L))) + '%';
  updateNeeds();
  $('#figs').innerHTML = `<div><span>Money</span><b>${naira(S.money)}</b></div><div><span>CGPA</span><b>${sim.cg()}</b></div><div class="${S.disc < 50 ? 'warn' : ''}"><span>${innerWidth < 560 ? 'Disc.' : 'Discipline'}</span><b>${Math.round(S.disc)}</b></div>`;
  const h = sim.hint(); const hb = $('#hint'); hb.hidden = !h; hb.textContent = h;
  renderPlace(); renderPrompt();
}
// The five need bars and the clock. While an action runs they move smoothly from the old values to the new ones.
let hudAnim = null;
const hudSnap = () => ({ energy: S.energy, food: S.food, vibes: S.vibes, spirit: S.spirit, hygiene: S.hygiene, hour: S.hour });
function updateNeeds() {
  if (!sim || !playing) return;
  let v = S;
  if (hudAnim) { const p = Math.min(1, (performance.now() - hudAnim.t0) / hudAnim.dur), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; v = {}; for (const k in hudAnim.to) v[k] = hudAnim.from[k] + (hudAnim.to[k] - hudAnim.from[k]) * e; }
  $('#hudL').classList.toggle('anim', !!hudAnim);
  for (const el of document.querySelectorAll('#hudL .need')) { const k = el.dataset.k, x = Math.round(v[k]); el.classList.toggle('low', x < 25); el.querySelector('i').style.width = Math.max(0, Math.min(100, v[k])) + '%'; el.querySelector('em').textContent = x; }
  const h = hudAnim ? v.hour : S.hour; const day = h >= 24 ? (sim.dow() + 1) % 7 : sim.dow();
  $('#time').innerHTML = `<b>${SEMS[S.sem]} semester · Week ${sim.week()} · ${DAYS[hudAnim ? day : sim.dow()]} ${clock(h)}</b><span>${sim.phase()} · ${placeName()}</span>`;
}
function placeName() {
  if (sceneId === 'campus') return zoneNow ? zoneNow.n : 'On campus';
  if (sceneId.startsWith('room:')) return `Your room · Room ${acct.room}`;
  if (sceneId.startsWith('lobby:')) return HALLS.find(h => h.id === sceneId.split(':')[1])?.n + ' common room';
  return curBld?.n || '';
}
// ---- activity list: clean, grouped, with icons (what you can do here) ----
const PICON = { dome: '🍚', onisasun: '🍗', rehoboth: '🍽️', nbs: '🛒', room: '🛏️', lobby: '🏠', lecture: '🎓', library: '📚', caf: '🍛', chapel: '⛪', ict: '💻', admin: '🏛️', clinic: '🏥', sports: '⚽', court: '🏀', market: '🛍️' };
const AICON = [[/dance|rehearse|talent/i, '💃'], [/order food|eat at/i, '🍽️'], [/basket and shop|shop at|browse/i, '🛒'], [/garri|cornflakes|biscuits/i, '🥣'], [/lounge|ac\b/i, '🛋️'], [/^take your bath/i, '🚿'], [/toilet/i, '🚽'], [/wash .*clothes|dry cleaner|plates/i, '🧺'], [/sleep|stay the night/i, '🛏️'], [/nap|sick bay|rest in/i, '😴'],
  [/football/i, '⚽'], [/jog|track/i, '🏃'], [/basketball|shooting/i, '🏀'], [/stands|bench|watch/i, '🍿'], [/exercise|gym/i, '💪'],
  [/exam|test/i, '📝'], [/lecture|questions/i, '🎓'], [/tutor|assignments/i, '🧑‍🏫'], [/read|study|handouts|photocopy/i, '📖'], [/project/i, '📐'],
  [/code|freelance|gig|siwes|movies|wi-fi/i, '💻'], [/chapel|service|prayer|chaplain/i, '🙏'], [/choir/i, '🎵'], [/call home/i, '☎️'], [/bursary|undertaking|transcript/i, '🗂️'],
  [/nurse/i, '🩺'], [/barb|braid|hair|cut/i, '💈'], [/data and airtime/i, '📶'], [/snack|sell|beg/i, '🛒'], [/outfit/i, '👔'], [/cook|noodle|indomie/i, '🍜'],
  [/phone/i, '📱'], [/amala|rice|jollof|provisions/i, '🍛'], [/gist|hang out|friends/i, '💬'], [/tv/i, '📺'], [/your room/i, '🚪']];
const iconOf = a => a.i || (AICON.find(([r]) => r.test(a.l)) || [0, '✨'])[1];
const metaOf = a => `${a.h ? `<span>${a.h < 1 ? Math.round(a.h * 60) + 'm' : a.h + 'h'}</span>` : ''}${a.cost ? `<span class="c">−${naira(a.cost)}</span>` : ''}${a.earn ? `<span class="gg">+${typeof a.earn === 'number' ? naira(a.earn) : '₦' + a.earn}</span>` : ''}`;
const actRow = (a, i, why) => `<button class="act${a.hot && !why ? ' hot' : ''}${why ? ' off' : ''}" type="button" data-a="${i}"${why ? ' aria-disabled="true"' : ''}><span class="ai">${iconOf(a)}</span><span class="at"><b>${esc(a.l)}</b><small>${esc(why || a.tag || '')}</small></span><span class="tm">${metaOf(a)}</span></button>`;
let moreOpen = false, placeKey = '', placeDown = false, placeLate = false;
function renderPlace() {
  const el = $('#place');
  const loc = S.loc; const acts = loc && loc !== 'campus' ? sim.ACTS[loc]() : [];
  document.body.classList.toggle('placeon', !!acts.length);
  if (!acts.length) { el.hidden = true; el._html = ''; return; }
  el._acts = acts;
  const key = sceneId + '|' + loc; if (key !== placeKey) { placeKey = key; moreOpen = false; }
  const title = placeName(), desc = sceneId.startsWith('room:') ? 'Bunks, desk, wardrobe and your own bathroom.' : sceneId.startsWith('lobby:') ? "Common room. Only residents go past the porter's lodge." : zoneNow ? (zoneNow.id === 'sports' ? 'Pitch, running track, floodlights and stands.' : zoneNow.id === 'court' ? 'Full court with floodlights. Games every evening.' : 'Food, provisions, the barber, the POS stand and more.') : curBld?.sub || '';
  const on = [], off = []; acts.forEach((a, i) => { const why = sim.reqOf(a); (why ? off : on).push([a, i, why]); });
  let body = '';
  const hot = on.filter(([a]) => a.hot);
  if (hot.length) body += '<h3 class="grp">Suggested now</h3>' + hot.map(([a, i]) => actRow(a, i)).join('');
  const groups = new Map(); for (const x of on) { if (x[0].hot) continue; const g = x[0].g || 'Things to do'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); }
  for (const [g, xs] of groups) body += `<h3 class="grp">${esc(g)}</h3>` + xs.map(([a, i]) => actRow(a, i)).join('');
  if (!on.length) body += '<p class="none">Nothing you can do here right now.</p>';
  if (off.length) body += `<button class="more" type="button" id="bMore" aria-expanded="${moreOpen}">${moreOpen ? 'Hide' : 'Show'} what is not available now (${off.length})</button>` + (moreOpen ? off.map(([a, i, why]) => actRow(a, i, why)).join('') : '');
  const html = `<div class="ph"><span class="pi">${PICON[loc] || '📍'}</span><div><h2>${esc(title)}</h2><p>${esc(desc)}</p></div>${inter ? '<button class="x" type="button" id="bLeave" title="Leave" aria-label="Leave">✕</button>' : ''}</div><div class="acts">${body}</div>`;
  el.hidden = false; if (el._html === html) return;
  if (placeDown) { placeLate = true; return; } // finish the tap first, redraw right after
  const sc = el.querySelector('.acts')?.scrollTop || 0; el.innerHTML = html; el._html = html; const ac = el.querySelector('.acts'); if (ac) ac.scrollTop = sc;
}
$('#place').addEventListener('pointerdown', () => { placeDown = true; });
addEventListener('pointerup', () => { if (!placeDown) return; placeDown = false; if (placeLate) { placeLate = false; setTimeout(() => { if (S && sim) renderPlace(); }, 0); } });
addEventListener('pointercancel', () => { placeDown = false; });
$('#place').addEventListener('click', e => { if (e.target.closest('#bMore')) { moreOpen = !moreOpen; renderPlace(); return; } const b = e.target.closest('[data-a]'); if (b) runAction($('#place')._acts[+b.dataset.a]); if (e.target.closest('#bLeave')) exitInterior(); });
let promptFor = null;
function renderPrompt() {
  const el = $('#prompt'); let h = '';
  if (promptFor?.door) h = `<button class="btn" type="button" data-p="enter">Enter ${esc(promptFor.door.n)}${touch ? '' : ' (E)'}</button>`;
  else if (promptFor?.exit) h = `<button class="btn dark" type="button" data-p="exit">Leave${touch ? '' : ' (E)'}</button>`;
  else if (promptFor?.rooms) h = `<button class="btn" type="button" data-p="rooms">Go up to Room ${acct.room}${touch ? '' : ' (E)'}</button>`;
  el.hidden = !h || busy; if (el.innerHTML !== h) el.innerHTML = h;
}
$('#prompt').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) interact(); });
function interact() {
  if (busy || !$('#modal').hidden || !playing) return;
  if (promptFor?.door) enterDoor(promptFor.door);
  else if (promptFor?.exit) exitInterior();
  else if (promptFor?.rooms) { const a = sim.ACTS.lobby()[0]; runAction(a); }
}
$('#hint').addEventListener('click', () => {
  const t = sim.target(); if (!t) return;
  if (sceneId !== 'campus') { toast('Leave this building first, then tap the hint again.'); return; }
  let d;
  if (t.lecture) d = campus.doors.find(x => x.fac === sim.fac);
  else if (t.hall) d = campus.doors.find(x => x.hall === acct.hall);
  else d = campus.doors.find(x => x.id === t.id);
  if (d) { path = route([playerPos.x, playerPos.z], [d.x, d.z]); toast(`Walking to ${d.n}`); }
});

/* ================= tap an object: chips over things you can use, and their menu ================= */
const SPOTNAME = { bed: 'Your bed', desk: 'Reading desk', desk2: 'Reading desk', wardrobe: 'Wardrobe', mates: 'Roommates', bath: 'Bath corner', wc: 'Toilet', basin: 'Wash basin',
  tv: 'TV', sell: 'Common room', rooms: 'Stairs to the rooms', front: 'Front row', seat: 'Lecture seats', exam: 'Exam seats', ada: 'Class rep', study: 'Study table', group: 'Group table',
  copy: 'Photocopier', fyp: 'Project corner', tutor: 'Tutoring table', counter: 'Food counter', table: 'Dining table', friends: "Friends' table", service: 'Pews', pray: 'Prayer pews',
  choir: 'Choir stand', chaplain: 'Chaplain', code: 'Computer', gig: 'Computer', siwes: 'SIWES desk', movies: 'Computer', bursary: 'Bursary', records: 'Records office', dean: "Dean's desk",
  nurse: 'Nurse', rest: 'Sick bay bed', night: 'Sick bay bed', pitch: 'Football pitch', track: 'Running track', stands: 'Stands', court: 'Basketball court', hoop: 'Hoop', bench: 'Bench' };
let objCache = [], objT = 0, objKey = '';
function objectsHere() {
  const now = performance.now(), k = sceneId + '|' + (S?.loc || '');
  if (k === objKey && now - objT < 250) return objCache; objKey = k; objT = now; objCache = [];
  if (!S || !sim || !S.loc || S.loc === 'campus') return objCache;
  const acts = sim.ACTS[S.loc]?.() || [], by = new Map();
  acts.forEach((a, i) => { if (!a.spot) return; const k = a.spot === 'bed' ? myBedSpot() : a.spot; if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  const out = [];
  for (const [k, idx] of by) {
    const h = inter ? inter.hot.find(x => x.id === k) || inter.hot.find(x => x.id.startsWith(k)) : sceneId === 'campus' ? ZSPOTS[k] : null;
    if (h) out.push({ key: k, h, idx, acts, name: SPOTNAME[k] || SPOTNAME[k.replace(/\d$/, '')] || k, icon: iconOf(acts[idx[0]]) });
  }
  return (objCache = out);
}
const chipEls = new Map(), pv = new THREE.Vector3();
let uiRects = [], uiRectT = 0;
// screen areas covered by the HUD and panels: bubbles never sit on top of them (matters most on phones)
function coveredRects() {
  const now = performance.now(); if (now - uiRectT < 300) return uiRects; uiRectT = now;
  uiRects = ['#place', '#hudL', '#hudR', '#hudC', '#chat', '#joy', '#prompt'].map(q => $(q)).filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  return uiRects;
}
function renderChips() {
  const layer = $('#chips');
  const show = playing && !busy && S && $('#modal').hidden && $('#omenu').hidden && !pad.isOpen() && $('#screen').hidden;
  const want = new Map();
  if (show) {
    const cand = [];
    for (const o of objectsHere()) {
      const at = o.h.chipAt || o.h, d = Math.hypot(at.x - playerPos.x, at.z - playerPos.z); if (d > (inter ? 10 : 42)) continue;
      pv.set(at.x, (o.h.y || 0) + (inter ? 1.55 : 2.4), at.z).project(camera);
      if (pv.z > 1 || Math.abs(pv.x) > 0.94 || pv.y < -0.85 || pv.y > 0.9) continue;
      const x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight;
      if (coveredRects().some(r => x > r.left - 60 && x < r.right + 60 && y > r.top - 4 && y < r.bottom + 40)) continue;
      cand.push({ o, d, x, y });
    }
    cand.sort((a, b) => a.d - b.d);
    const placed = []; for (const c of cand) { if (placed.some(p => Math.abs(p.x - c.x) < 120 && Math.abs(p.y - c.y) < 38)) continue; placed.push(c); if (placed.length >= 8) break; }
    for (const c of placed) want.set(c.o.key, c);
  }
  for (const [k, el] of chipEls) if (!want.has(k)) { el.remove(); chipEls.delete(k); }
  for (const [k, c] of want) {
    let el = chipEls.get(k);
    if (!el) { el = document.createElement('button'); el.type = 'button'; el.className = 'chip3'; el.dataset.o = k; el.innerHTML = `<span>${c.o.icon}</span>${esc(c.o.name)}`; layer.appendChild(el); chipEls.set(k, el); }
    el.style.left = Math.round(c.x) + 'px'; el.style.top = Math.round(c.y) + 'px';
  }
}
$('#chips').addEventListener('pointerdown', e => { const b = e.target.closest('[data-o]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const r = b.getBoundingClientRect(); objectMenu(b.dataset.o, r.left + r.width / 2, r.bottom); });
function objectMenu(key, x, y) {
  const o = objectsHere().find(q => q.key === key); if (!o) return;
  const m = $('#omenu'); m._acts = o.acts;
  const rows = o.idx.map(i => { const a = o.acts[i], why = sim.reqOf(a); return actRow(a, i, why); }).join('');
  m.innerHTML = `<div class="om" role="dialog" aria-label="${esc(o.name)}"><div class="oh"><span>${o.icon}</span><b>${esc(o.name)}</b><button class="x" type="button" data-close aria-label="Close">✕</button></div><div class="ol">${rows}</div></div>`;
  m.hidden = false; const om = m.querySelector('.om'), w = om.offsetWidth, hh = om.offsetHeight;
  om.style.left = Math.max(12, Math.min(innerWidth - w - 12, x - w / 2)) + 'px'; om.style.top = Math.max(12, Math.min(innerHeight - hh - 12, y + 8)) + 'px';
}
$('#omenu').addEventListener('click', e => {
  const m = $('#omenu');
  if (e.target === m || e.target.closest('[data-close]')) { m.hidden = true; return; }
  const b = e.target.closest('[data-a]'); if (!b) return; m.hidden = true; runAction(m._acts[+b.dataset.a]);
});

/* ================= sim hooks ================= */
const hooks = {
  toast, modal,
  changed() { refresh(); save(); },
  bldFac: () => curBld?.fac || null,
  inMyHall: () => sceneId === 'lobby:' + acct.hall,
  mates: () => sceneId === `room:${acct.hall}:${acct.room}` ? (offline ? roomNpcs.length : remotes.size) : 0,
  goRoom: () => goScene(`room:${acct.hall}:${acct.room}`),
  outfit: () => modal({ k: 'Wardrobe', t: 'Change outfit', x: 'Corporate wear is required for lectures and exams. Native and casual are fine everywhere else.', ch: [{ l: 'Corporate', f: () => setOutfit('corporate') }, { l: 'Casual', f: () => setOutfit('casual') }, { l: 'Native (Ankara)', f: () => setOutfit('native') }] }),
  sendHome: () => { const id = `room:${acct.hall}:${acct.room}`; if (sceneId !== id) goScene(id, { instant: true }); const b = inter?.hot.find(h => h.id === myBedSpot()); if (b) { playerPos.set(b.x, 0, b.z + 1.3); } },
  transcript,
  results: (rows, gpa, next) => showResults(rows, gpa, next),
  graduate: () => showGraduation(),
  match: (k, hour) => match(k, S.day, hour ?? S.hour, S.level * 10 + S.sem),
  later: f => setTimeout(f, 80),
  online: () => !offline && net.isOpen?.() !== false,
  sfx: k => sfx(k),
  levelUp: L => { sfx('level'); setTimeout(() => modal({ k: 'Level up', t: `You are now level ${L}!`, x: `Keep going: every activity, class and challenge earns XP. Level rewards land in your cash.` }), 400); },
  curfew: p => setTimeout(() => modal({ k: 'Campus security', t: 'Caught after curfew', x: `"Where are you going by this time?" Security took your name and walked you back to your hall. Discipline −${p}. Keep breaking curfew and the SDC will hear about it.`, ch: [{ l: 'Walk back to your hall', f: () => { if (sceneId !== 'lobby:' + acct.hall && !sceneId.startsWith('room:')) goScene('lobby:' + acct.hall); } }] }), 120),
  sdcDone: () => { if (!offline) { acct.sdc = ''; net.api('sdc/done', {}).catch(() => { }); } }
};
function setOutfit(o) { S.outfit = o; acct.look = { ...acct.look, outfit: o }; const p = playerPos.clone(); makePlayer(); playerPos.copy(p); if (!offline) net.api('look', { look: acct.look }, 'PUT').catch(() => { }); sim.note(`Changed into ${o} wear.`); }

/* ================= saving ================= */
let saveT = 0, lastPut = 0;
function save(force) {
  if (!S || !acct) return;
  if (offline) { try { localStorage.setItem(LKEY, JSON.stringify({ acct, state: S })); } catch { } return; }
  clearTimeout(saveT); const now = Date.now();
  const doPut = () => { lastPut = Date.now(); net.api('state', { state: S }, 'PUT').catch(() => { }); };
  if (force || now - lastPut > 15000) doPut(); else saveT = setTimeout(doPut, 15000 - (now - lastPut));
}
addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });

/* ================= screens ================= */
function deptOptions(sel) { return Object.entries(FACULTIES).map(([fk, f]) => `<optgroup label="${esc(f.s)}">${Object.entries(DEPTS).filter(([, d]) => d.f === fk).map(([k, d]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(d.n)}</option>`).join('')}</optgroup>`).join(''); }
function authScreen(tab = 'login') {
  const on = !offline;
  screen(`<div class="sheet"><h1 class="logo">DU <span>Life</span></h1>
  <p class="lead">${on ? 'The 3D campus life game for DU students. Live with your real roommates, meet coursemates and make it to convocation.' : 'Offline preview. Explore the 3D campus and play solo. Accounts, roommates, chat and dating work when the game runs on its server.'}</p>
  ${on ? `<div class="tabs"><button type="button" data-tab="login" aria-pressed="${tab === 'login'}">Log in</button><button type="button" data-tab="signup" aria-pressed="${tab === 'signup'}">Create account</button></div>` : ''}
  <form id="af">${on && tab === 'login' ? `<div class="grid2"><div class="f"><label for="aU">Username</label><input id="aU" autocomplete="username" required></div><div class="f"><label for="aP">Password</label><input id="aP" type="password" autocomplete="current-password" required></div></div>
  <div class="row"><button class="btn" type="submit">Log in</button></div>` : signupFields(on)}
  <p class="err" id="aErr"></p></form>
  <p class="fine">Fan-made game. Not an official Dominion University product. Be kind: reports and blocks are reviewed.</p>
  ${on ? `<p class="fine">🔒 Only log in at <b>du-life.vercel.app</b>. DU Life never asks for your password anywhere else, and game money can never be bought or sold for real money.</p>` : ''}
  ${window.DU_ENV?.inApp ? '<p class="fine" style="color:#b3261e">You opened DU Life inside another app. If it is slow or stuck, tap ⋯ and choose “Open in browser”.</p>' : ''}</div>`);
  $('#screen').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => authScreen(b.dataset.tab));
  const f = $('#af');
  if (on && tab === 'login') f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; $('#aErr').textContent = ''; try { const r = await net.api('login', { username: $('#aU').value.trim(), password: $('#aP').value }); net.setToken(r.token); try { localStorage.setItem('dulife_known', '1'); } catch { } acct = r.user; afterLogin(r.state); } catch (er) { $('#aErr').textContent = er.message; b.disabled = false; } };
  else wireSignup(on);
}
function signupFields(on) {
  return `<div class="grid2">
  ${on ? `<div class="f"><label for="sU">Username</label><input id="sU" autocomplete="username" required maxlength="20" placeholder="e.g. tolu_cs"></div><div class="f"><label for="sP">Password</label><input id="sP" type="password" autocomplete="new-password" required minlength="6"></div>` : ''}
  <div class="f"><label for="sN">Display name</label><input id="sN" required maxlength="20" placeholder="e.g. Tolu A."></div>
  <div class="f"><label for="sG">Gender (for hall placement)</label><select id="sG"><option value="M">Male</option><option value="F">Female</option></select></div>
  <div class="f"><label for="sD">Date of birth</label><input id="sD" type="date" required></div>
  <div class="f"><label for="sL">Your level</label><select id="sL">${LEVELS.map(l => `<option value="${l}">${l} level</option>`).join('')}</select></div>
  <div class="f" style="grid-column:1/-1"><label for="sDe">Department</label><select id="sDe">${deptOptions('CSC')}</select></div>
  <div class="f"><label for="sH">Hall of residence</label><select id="sH"></select></div>
  <div class="f"><label for="sR">Room</label><select id="sR"></select></div>
  ${on ? '<div class="f" style="grid-column:1/-1"><label for="sC">School sign-up code (if you were given one)</label><input id="sC" autocomplete="off"></div>' : ''}
  </div><p class="fine" style="margin-top:8px">Your date of birth is private. It only decides whether dating is open to you (18+).</p>
  <div class="row"><button class="btn" type="submit">${on ? 'Create account' : 'Continue'}</button></div>`;
}
function wireSignup(on) {
  const fillHalls = () => { const g = $('#sG').value; $('#sH').innerHTML = HALLS.filter(h => h.g === g).map(h => `<option value="${h.id}">${esc(h.n)}</option>`).join(''); fillRooms(); };
  const fillRooms = async () => {
    let counts = {}; if (on) { try { counts = (await net.api('rooms/' + $('#sH').value)).counts; } catch { } }
    $('#sR').innerHTML = ROOM_BLOCKS.map(b => `<optgroup label="Block ${b}">${ROOMS.filter(r => r[0] === b).map(r => { const n = counts[r] || 0; return `<option value="${r}"${n >= ROOM_CAP ? ' disabled' : ''}>Room ${r}${on ? ` (${n}/${ROOM_CAP})` : ''}</option>`; }).join('')}</optgroup>`).join('');
  };
  $('#sG').onchange = fillHalls; $('#sH').onchange = fillRooms; fillHalls();
  $('#af').onsubmit = async e => {
    e.preventDefault(); const err = $('#aErr'); err.textContent = '';
    const a = { name: $('#sN').value.trim(), gender: $('#sG').value, dob: $('#sD').value, level: +$('#sL').value, dept: $('#sDe').value, hall: $('#sH').value, room: $('#sR').value };
    const age = ageFrom(a.dob); if (age < 14 || age > 80) { err.textContent = 'Enter your real date of birth.'; return; }
    if (a.name.length < 2) { err.textContent = 'Enter a display name.'; return; }
    const look = { g: a.gender, skin: 2, hair: 0, hc: '#1b130e', top: TOPS[0], outfit: 'corporate', gl: 0, ank: 0 };
    if (on) {
      const btn = $('#af [type=submit]'); if (btn.disabled) return; btn.disabled = true;
      try { const r = await net.api('register', { ...a, username: $('#sU').value.trim(), password: $('#sP').value, code: $('#sC').value.trim(), look }); net.setToken(r.token); try { localStorage.setItem('dulife_known', '1'); } catch { } acct = r.user; acct.look = look; creatorScreen(); }
      catch (er) { err.textContent = er.message; btn.disabled = false; if (/full/.test(er.message)) fillRooms(); }
    } else { acct = { id: 1, ...a, look, adult: age >= 18 }; creatorScreen(); }
  };
}
let preview = null;
function creatorScreen() {
  const L = acct.look; const hairs = L.g === 'F' ? HAIR_F : HAIR_M;
  const sw = (id, arr, key) => `<div class="sw" id="${id}">${arr.map((c, i) => `<button type="button" style="background:${c}" data-v="${key === 'skin' ? i : c}" aria-label="${key} ${i + 1}" aria-pressed="${key === 'skin' ? L.skin === i : L[key] === c}"></button>`).join('')}</div>`;
  screen(`<div class="sheet creator"><h2 style="font-size:34px;margin-bottom:12px">Your look</h2>
  <div class="f"><span>Skin tone</span>${sw('cSkin', SKINS, 'skin')}</div>
  <div class="f" style="margin-top:10px"><span>Hair</span><div class="opts" id="cHair">${hairs.map((h, i) => `<button type="button" data-v="${i}" aria-pressed="${L.hair === i}">${h}</button>`).join('')}</div></div>
  <div class="f" style="margin-top:10px"><span>Hair colour</span>${sw('cHc', ['#1b130e', '#3b2416', '#7a4a2a', '#b8860b', '#8a1c2b'], 'hc')}</div>
  <div class="f" style="margin-top:10px"><span>Casual top colour</span>${sw('cTop', TOPS, 'top')}</div>
  <div class="f" style="margin-top:10px"><span>Preview outfit</span><div class="opts" id="cOut">${['corporate', 'casual', 'native'].map(o => `<button type="button" data-v="${o}" aria-pressed="${L.outfit === o}">${o[0].toUpperCase() + o.slice(1)}</button>`).join('')}</div></div>
  <div class="f" style="margin-top:10px"><span>Ankara print</span><div class="opts" id="cAnk">${[0, 1, 2, 3].map(i => `<button type="button" data-v="${i}" aria-pressed="${(L.ank || 0) === i}">Print ${i + 1}</button>`).join('')}</div></div>
  <div class="f" style="margin-top:10px"><span>Glasses</span><div class="opts" id="cGl"><button type="button" data-v="0" aria-pressed="${!L.gl}">None</button><button type="button" data-v="1" aria-pressed="${!!L.gl}">Glasses</button></div></div>
  <div class="row"><button class="btn" id="cGo" type="button">Draw your starting luck</button></div>
  <p class="fine">Drag on the campus to turn the camera around you.</p></div>`, true);
  const rebuild = () => { if (preview) { scene.remove(preview.root); preview.dispose(); } preview = createAvatar(acct.look); preview.root.position.set(26, 0, -16); preview.root.rotation.y = 0.5; scene.add(preview.root); };
  rebuild();
  const grp = (id, k, num) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; acct.look[k] = num ? +b.dataset.v : b.dataset.v; $('#' + id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); rebuild(); });
  grp('cSkin', 'skin', 1); grp('cHair', 'hair', 1); grp('cHc', 'hc'); grp('cTop', 'top'); grp('cOut', 'outfit'); grp('cAnk', 'ank', 1); grp('cGl', 'gl', 1);
  mode = 'creator';
  $('#cGo').onclick = () => { if (!offline) net.api('look', { look: acct.look }, 'PUT').catch(() => { }); lotteryScreen(); };
}
function lotteryScreen() {
  const s = STARTS[Math.floor(Math.random() * STARTS.length)];
  screen(`<div class="sheet"><h2 style="font-size:36px">Your starting luck</h2><p class="lead" style="margin:6px 0 0">Nobody chooses their background. This one is yours, ${esc(acct.name)}.</p>
  <div class="lcard" id="lc" style="background:${s.col}"><span style="font-weight:800;font-size:14px;opacity:.9">Starting background</span><h2>${esc(s.name)}</h2><p>${esc(s.line)}</p><span class="money">Allowance ${naira(s.allow)} every week</span><p style="font-size:15px">${esc(s.note)}</p></div>
  <div class="row"><button class="btn" id="lGo" type="button">Move into ${esc(HALLS.find(h => h.id === acct.hall).n)}, Room ${acct.room}</button></div></div>`);
  requestAnimationFrame(() => requestAnimationFrame(() => $('#lc').classList.add('flip')));
  $('#lGo').onclick = () => { const st = freshState(acct, s.id); startGame(st, true); };
}
function showResults(rows, gpa, next) {
  screen(`<div class="sheet"><span class="kick">Results are out</span><h2 style="font-size:clamp(28px,5vw,40px);margin:4px 0">${S.level}L ${SEMS[S.sem]} semester</h2>
  <div class="gpa"><div><span>GPA</span><b>${gpa == null ? '—' : gpa.toFixed(2)}</b></div><div><span>CGPA</span><b>${sim.cg()}</b></div><div><span>Standing</span><b style="font-size:22px;line-height:1.3">${S.tu ? cls(sim.cgNum()) : '—'}</b></div></div>
  ${rows.length ? `<div style="overflow-x:auto"><table class="res"><thead><tr><th>Course</th><th class="n">Test</th><th class="n">Exam</th><th class="n">Total</th><th>Grade</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.c)}</b><br><span class="mute" style="font-size:13px">${esc(r.t)}</span></td><td class="n">${r.test}</td><td class="n">${r.exam}</td><td class="n">${r.sc}</td><td class="gr">${r.g}</td></tr>`).join('')}</tbody></table></div>` : `<p>Your project is ${Math.round(S.fyp)}% done.</p>`}
  <div class="row"><button class="btn" id="rGo" type="button">Go on semester break</button><button class="btn alt" id="rCopy" type="button">Copy result</button></div></div>`);
  $('#rGo').onclick = () => { hideScreen(); next(); };
  $('#rCopy').onclick = () => copy(`DU Life: ${acct.name} got a GPA of ${gpa == null ? 'n/a' : gpa.toFixed(2)} (CGPA ${sim.cg()}) in ${S.level}L. Can you beat it?`);
}
function showGraduation() {
  save(true); const c = sim.cgNum(), p = sim.persona();
  screen(`<div class="sheet"><span class="kick">Convocation day</span><h2 class="logo" style="font-size:clamp(44px,9vw,72px);margin:8px 0">${c >= 1 ? 'You graduated!' : 'No degree'}</h2>
  <div class="gpa"><div><span>Class of degree</span><b style="font-size:28px;line-height:1.2">${cls(c)}</b></div><div><span>Final CGPA</span><b>${c.toFixed(2)}</b></div></div>
  <p style="font-size:18px">${esc(acct.name)}, B.Sc. ${esc(DEPTS[acct.dept].n)}. Started as ${esc(STARTS.find(s => s.id === S.start).name)}, leaving as the <b>${p}</b>.</p>
  <div class="row"><button class="btn" id="gCopy" type="button">Copy my result</button><button class="btn alt" id="gNew" type="button">Start a new life</button></div></div>`);
  $('#gCopy').onclick = () => copy(`I just graduated in DU Life with a ${cls(c)} (CGPA ${c.toFixed(2)}). Campus title: ${p}. Your turn.`);
  $('#gNew').onclick = () => { playing = false; lotteryScreen(); };
}
function transcript() {
  const rows = S.hist.map(h => `<tr><td>${h.l}L ${SEMS[h.s]}</td><td class="n">${h.g.toFixed(2)}</td><td>${h.r.map(r => esc(r[0]) + ' ' + r[2]).join(', ')}</td></tr>`).join('');
  modal({ k: 'Records office', t: 'Your transcript', h: rows ? `<div style="overflow-x:auto"><table class="res"><thead><tr><th>Semester</th><th class="n">GPA</th><th>Grades</th></tr></thead><tbody>${rows}</tbody></table></div><p><b>CGPA ${sim.cg()}</b> · ${cls(sim.cgNum())}</p>` : '<p>No results yet. Your first exams are in week 4.</p>' });
}
function copy(t) { const ok = () => toast('Copied. Paste it anywhere.', 'good'); try { navigator.clipboard.writeText(t).then(ok, () => modal({ t: 'Copy this', h: `<textarea readonly>${esc(t)}</textarea>` })); } catch { modal({ t: 'Copy this', h: `<textarea readonly>${esc(t)}</textarea>` }); } }
const HOW = '<ul style="margin:0 0 14px;padding-left:20px;display:grid;gap:5px"><li>Move with WASD or the arrow keys (hold Shift to run), or tap the ground. On a tablet, use the joystick.</li><li>Drag to turn the camera, scroll or pinch to zoom. Walk up to a door and press E or tap Enter. Open the Map and tap Go to walk anywhere (long trips you jog).</li><li>Inside, pick an action from the panel, or tap the white bubbles over things (your bed, the toilet, the stands) to see what you can do with them.</li><li>Keep clean: take your bath, use the toilet and wash your clothes in your room’s bathroom. If you smell, people keep their distance.</li><li>Keep Energy, Food, Vibes and Spirit up. Wear corporate to lectures and exams.</li><li>Attendance under 75% bars you from exams. The test is Friday of week 2; exams are week 4 at 9am.</li><li>Classes run on a timetable (see your Portal). Be seated before the lecturer starts: late students are marked down.</li><li>Chapel is compulsory on Friday, 12pm to 1:30pm. Sunday 8am service is optional.</li><li>Curfew is 10pm. Campus security patrols after that, and the porter writes late-comers in the late book. Phones are banned, but your DU Pad is allowed.</li><li>Eat cheap at the Dome, well at Onisasun, or like a big boy at Rehoboth. Stock up on soap, detergent and provisions at New Breed Supermarket.</li><li>Your Profile (tap your level badge) has daily and weekly challenges, your skills and the top students. Come back every day for your streak reward.</li><li>Open your Pad (P, or the yellow Pad button) for Messages, People, your DU Wallet, Buzz, Hustle, your Portal results and Settings.</li><li>Your allowance lands every Monday. Your DU Wallet gets a weekly credit you can send to friends or cash out. Open Hustle on your Pad for every way to make more money.</li><li>You can only enter your own hall. Men and women live in separate halls.</li><li>Tap other students to see their profile, add friends, message them, or (18+) ask them out. Standing close? Play football or basketball together, dance, gist or study together.</li><li>Skills (Hustle, Charisma, Dancing, Sports, Leadership, Tech) grow from 0 to 10 as you do related things. Check them in your Portal.</li><li>With the right skills you can run for SRC or your department’s excos in the Elections app. Every player gets one vote.</li><li>Inter-department matches are live all day: football on the hour, basketball at half past. Watch from the stands or the court bench.</li><li>Break rules too often and the Student Disciplinary Committee (SDC) will summon you to the Senate Building.</li></ul>';
function menu() {
  modal({ k: 'Menu', t: 'Paused', ch: [{ l: 'Resume' }, { l: 'Open my Pad', f: () => pad.open() }, { l: 'How to play', f: () => modal({ k: 'Guide', t: 'How to play', h: HOW }) }, { l: 'Settings', f: () => pad.open('set') }, { l: offline ? 'Start a new life' : 'Log out', cls: 'red', f: logout }] });
}
let dip = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; });
function install() { if (dip) { dip.prompt(); dip.userChoice.finally(() => dip = null); return; } modal({ k: 'Install', t: 'Install DU Life', h: '<p>Laptop (Chrome or Edge): click the install icon at the right of the address bar.</p><p>iPad: tap Share, then Add to Home Screen. Android: browser menu, Install app.</p>' }); }

/* ================= map ================= */
function bigMap() {
  const places = [...campus.doors].sort((a, b) => a.n.localeCompare(b.n));
  modal({ k: 'Campus map', t: 'Where to?', h: `<div id="bigmap"><canvas id="bm" width="760" height="700"></canvas></div><div class="places">${places.map((d, i) => `<div><span>${esc(d.n)}</span><span style="display:flex;gap:6px"><button class="btn sm" type="button" data-w="${i}">Go</button></span></div>`).join('')}</div>`, ok: 'Close',
    after: () => {
      const c = $('#bm'); const P = drawMinimap(c, campus.doors); const g = c.getContext('2d');
      g.font = '700 15px Nunito'; g.textAlign = 'center';
      for (const b of BUILDINGS) { const [x, y] = P(b.x, b.z); const n = b.hall ? HALLS.find(h => h.id === b.hall).n : b.n.replace('Faculty of ', '').replace(' & ', ' & '); g.fillStyle = 'rgba(15,30,24,.85)'; const w = g.measureText(n).width + 12; g.fillRect(x - w / 2, y - 10, w, 20); g.fillStyle = '#fff'; g.fillText(n, x, y + 5); }
      for (const z of ZONES) { const [x, y] = P(z.x, z.z); const w = g.measureText(z.n).width + 12; g.fillStyle = 'rgba(255,194,46,.95)'; g.fillRect(x - w / 2, y - 10, w, 20); g.fillStyle = '#1d1a16'; g.fillText(z.n, x, y + 5); }
      if (sceneId === 'campus') { const [x, y] = P(playerPos.x, playerPos.z); g.fillStyle = '#ffc22e'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#1d1a16'; g.lineWidth = 3; g.stroke(); }
      $('#mcard').querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const d = places[+b.dataset.w]; mq.shift(); $('#modal').hidden = true; showM(); goTowards(d); });
      $('#mcard').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { const d = places[+b.dataset.k]; mq.shift(); $('#modal').hidden = true; showM(); if (S.money < 200) { toast('Not enough money for a keke.'); return; } S.money -= 200; sim.passTime(0.15); if (sceneId !== 'campus') await goScene('campus', { door: d }); else { await fade(true); playerPos.set(d.x, 0, d.z); const zz = d.zone && ZONES.find(z => z.id === d.id);
      // face the middle of the things you can use there (pitch, track, stands...) so their bubbles are all in view
      let fx = zz?.x, fz = zz?.z; if (zz) { const pts = Object.values(ZSPOTS).map(q => q.chipAt || q).filter(q => Math.abs(q.x - zz.x) < zz.w / 2 + 8 && Math.abs(q.z - zz.z) < zz.d / 2 + 8); if (pts.length) { fx = pts.reduce((a, q) => a + q.x, 0) / pts.length; fz = pts.reduce((a, q) => a + q.z, 0) / pts.length; } }
      playerRy = zz ? Math.atan2(fx - d.x, fz - d.z) : d.ry ?? 0; cam.yaw = cam.tYaw = playerRy + Math.PI; if (zz) { cam.pitch = cam.tPitch = 0.26; cam.dist = cam.tDist = 15; } await fade(false); } toast(`Keke dropped you at ${d.n}. −₦200`); refresh(); save(); });
    } });
}
$('#bMap').onclick = () => playing && bigMap(); $('#mini').onclick = () => playing && bigMap(); $('#bMenu').onclick = () => playing && menu();
// Walk (or jog, for long trips) to a place; from inside a building you step outside first.
async function goTowards(d) {
  if (busy) { toast('Finish what you are doing first.'); return; }
  if (sceneId !== 'campus') { if (sceneId.startsWith('room:')) await goScene('lobby:' + sceneId.split(':')[1], { at: { x: 5.4, z: -3.8, ry: 0 } }); await exitInterior(); }
  path = route([playerPos.x, playerPos.z], [d.x, d.z]); const far = Math.hypot(d.x - playerPos.x, d.z - playerPos.z) > 40;
  path.run = far; toast(`${far ? 'Jogging' : 'Walking'} to ${d.n}`);
}
function drawMini() {
  const c = $('#mini'), g = c.getContext('2d');
  if (!miniBase) { miniBase = document.createElement('canvas'); miniBase.width = c.width; miniBase.height = c.height; miniP = drawMinimap(miniBase, campus.doors); }
  g.drawImage(miniBase, 0, 0);
  if (sceneId !== 'campus') { g.fillStyle = 'rgba(12,27,21,.72)'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '800 30px "Baloo 2"'; g.textAlign = 'center'; g.fillText('Indoors', c.width / 2, c.height / 2 - 6); g.font = '600 22px Nunito'; g.fillStyle = '#a9bcb1'; g.fillText(placeName().slice(0, 30), c.width / 2, c.height / 2 + 26); return; }
  for (const r of remotes.values()) { const [x, y] = miniP(r.x, r.z); g.fillStyle = '#4fb3ff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  const t = sim?.target(); let d = null; if (t) d = t.lecture ? campus.doors.find(x => x.fac === sim.fac) : t.hall ? campus.doors.find(x => x.hall === acct.hall) : campus.doors.find(x => x.id === t.id);
  if (d) { const [x, y] = miniP(d.x, d.z); g.strokeStyle = '#ffc22e'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 10 + Math.sin(performance.now() / 200) * 2, 0, 7); g.stroke(); }
  const [px, py] = miniP(playerPos.x, playerPos.z); g.save(); g.translate(px, py); g.rotate(-playerRy + Math.PI); g.fillStyle = '#ffc22e'; g.strokeStyle = '#1d1a16'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
}

/* ================= social ================= */
async function loadSocial() { if (offline) return; try { social = await net.api('social'); for (const r of remotes.values()) r.av.setTag(...tagFor(r.d)); pad.badges(); } catch { } }
async function profile(id) {
  try {
    const r = await net.api('user/' + id); const u = r.user, rel = r.rel; const fr = rel.friend, dt = rel.date;
    const meAdult = offline ? ageFrom(acct.dob || '') >= 18 : !!acct.adult;
    const btns = [];
    if (!fr) btns.push({ l: 'Add friend', f: () => net.api('friend', { to: id }).then(x => { toast(x.msg, 'good'); loadSocial(); }, e => toast(e.message, 'bad')) });
    else if (fr.status === 'pending' && !fr.mine) btns.push({ l: 'Accept friend request', f: () => net.api('friend', { to: id }).then(x => { toast(x.msg, 'good'); loadSocial(); }) });
    else if (fr.status === 'pending') btns.push({ l: 'Friend request sent', f: () => { } });
    else {
      btns.push({ l: 'Message', f: () => pad.openThread(id) });
      if (dt?.status === 'accepted') btns.push({ l: 'End relationship', cls: 'red', f: () => modal({ t: `Break up with ${u.name}?`, ch: [{ l: 'Break up', cls: 'red', f: () => net.api('date/end', { to: id }).then(() => { toast('Relationship ended.'); loadSocial(); }) }, { l: 'Cancel' }] }) });
      else if (dt && !dt.mine) btns.push({ l: `Say yes to ${u.name}`, cls: 'pink', f: () => net.api('date', { to: id }).then(x => { toast(x.msg, 'love'); loadSocial(); }, e => toast(e.message, 'bad')) });
      else if (dt) btns.push({ l: 'Waiting for their answer', f: () => { } });
      else if (meAdult) btns.push({ l: 'Ask out ♥', cls: 'pink', f: () => net.api('date', { to: id }).then(x => { toast(x.msg, 'love'); loadSocial(); }, e => toast(e.message, 'bad')) });
    }
    const rm = remotes.get(id);
    if (!offline && rm && Math.hypot(rm.x - playerPos.x, rm.z - playerPos.z) < 12) {
      if (tog) { if (tog.s.players.length < 4 && !tog.s.players.some(p => p.id === id)) btns.push({ l: `Invite ${u.name} to join`, f: () => inviteTo(id, tog.s.act) }); }
      else {
        if (sceneId === 'campus' && (S.loc === 'sports' || S.loc === 'court')) btns.push({ l: S.loc === 'court' ? 'Play basketball together' : 'Play football together', f: () => inviteTo(id, 'ball') });
        btns.push({ l: 'Dance together', f: () => inviteTo(id, 'dance') }, { l: 'Gist together', f: () => inviteTo(id, 'gist') });
        if (sceneId.startsWith('room:') || sceneId === 'b:library') btns.push({ l: 'Study together', f: () => inviteTo(id, 'study') });
      }
    }
    btns.push({ l: 'Wave', f: () => { emote('wave'); } });
    btns.push({ l: 'Block', cls: 'red', f: () => net.api('block', { target: id }).then(() => { toast(`${u.name} is blocked.`); removeRemote(id); loadSocial(); }) });
    btns.push({ l: 'Report', cls: 'red', f: () => modal({ t: `Report ${u.name}`, h: '<textarea id="rpT" maxlength="300" placeholder="What happened?"></textarea>', ch: [{ l: 'Send report', cls: 'red', f: () => net.api('report', { target: id, reason: document.querySelector('#rpT')?.value || '' }).then(() => toast('Report sent. Thank you.', 'good')) }, { l: 'Cancel' }] }) });
    btns.push({ l: 'Close' });
    const hall = HALLS.find(h => h.id === u.hall);
    modal({ k: r.online ? 'Online now' : 'Offline', t: u.name, x: `${u.title ? '★ ' + u.title + ' · ' : ''}${u.level}L · ${DEPTS[u.dept]?.n || ''} · ${hall ? hall.n : ''}${u.mate ? ' · Your roommate' : ''}${dt?.status === 'accepted' ? ' · ♥ Your partner' : fr?.status === 'accepted' ? ' · Friend' : ''}`, ch: btns });
  } catch (e) { toast(e.message, 'bad'); }
}
const pad = createPad({
  net, toast, modal, profile, bigMap, transcript, install, loadSocial,
  get S() { return S; }, get sim() { return sim; }, get acct() { return acct; }, get offline() { return offline; }, get social() { return social; },
  playing: () => playing, isOnline: id => remotes.has(id) || !!social?.friends?.find(f => f.id === id)?.online,
  pals: () => PALS.map(p => ({ n: p.n, r: p.r, f: Math.round(S.pals[p.id]) })),
  changed: force => { refresh(); save(force); }, quality: () => quality,
  toggleQuality: () => { quality = quality === 'high' ? 'fast' : 'high'; try { localStorage.setItem(QKEY, quality); } catch { } applyQuality(); },
  match: k => match(k, S.day, S.hour, S.level * 10 + S.sem), track: k => { sim.track(k); save(); }, claim: id => { const e = sim.claim(id); if (!e) { sfx('coin'); save(true); } return e; }, sfxOn: () => sfxOn, toggleSfx: () => { sfxOn = !sfxOn; try { localStorage.setItem('dulife_sfx', sfxOn ? '1' : '0'); } catch { } }, saveNow: () => offline ? Promise.resolve() : net.api('state', { state: S }, 'PUT'),
  how: () => modal({ k: 'Guide', t: 'How to play', h: HOW }), logout: () => logout(), walletStipend: () => WALLET_STIPEND,
  goTo: id => {
    const d = id === 'hall' ? campus.doors.find(x => x.hall === acct.hall) : campus.doors.find(x => x.id === id);
    if (!d) return; goTowards(d);
  }
});
function logout() {
  if (offline) return modal({ t: 'Start over?', x: 'Your current student will be replaced.', ch: [{ l: 'Start over', cls: 'red', f: () => { try { localStorage.removeItem(LKEY); } catch { } location.reload(); } }, { l: 'Cancel' }] });
  modal({ t: 'Log out?', x: 'Your progress is saved. Log back in on any device.', ch: [{ l: 'Log out', cls: 'red', f: () => { save(true); net.setToken(null); net.close(); location.reload(); } }, { l: 'Cancel' }] });
}
async function claimMoney() {
  if (offline || !sim) return;
  try { const r = await net.api('transfers/claim', {}); for (const t of r.tx) { sim.txLog(`From ${t.from}${t.note ? ': ' + t.note : ''}`, t.amount); toast(`${t.from} sent you ${naira(t.amount)}${t.note ? ' · ' + t.note : ''} — it's in your DU Wallet`, 'good'); } if (r.balance != null) pad.setWallet(r.balance); if (r.tx.length) { refresh(); save(true); } } catch { }
}
$('#bPad').onclick = () => { if (!playing) return; if (pad.isOpen()) pad.close(); else pad.open(); };
function chatLine(name, text, sys) { const l = $('#chatlog'); const d = document.createElement('div'); d.className = sys ? 'sys' : ''; d.innerHTML = sys ? esc(text) : `<b>${esc(name)}:</b> ${esc(text)}`; l.appendChild(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = 1e6; }
$('#chatin').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = e.target.value.trim(); if (t) { if (offline) { player.say(t); chatLine(acct.name, t); } else { net.send({ t: 'chat', text: t }); sim?.track('chat'); } } e.target.value = ''; e.target.blur(); } if (e.key === 'Escape') e.target.blur(); });
function emote(e) { if (busy) return; setAnim(e); net.send({ t: 'emote', e }); setTimeout(() => { if (curAnim === e) setAnim('idle'); }, 3000); }
$('#bWave').onclick = () => emote('wave'); $('#bDance').onclick = () => emote('dance');

/* ================= network events ================= */
net.on('scene', m => { if (m.scene !== sceneId) return; clearRemotes(); m.players.forEach(addRemote); refresh(); });
net.on('p+', m => { addRemote(m.p); if (sceneId.startsWith('room:')) toast(`${m.p.name} came into the room.`); refresh(); });
net.on('p-', m => { removeRemote(m.id); refresh(); });
net.on('pp', m => { for (const [id, x, z, ry, a] of m.l) { const r = remotes.get(id); if (r) { r.x = x; r.z = z; r.ry = ry; r.a = a; } } });
net.on('chat', m => { chatLine(m.name, m.text); if (m.id === acct?.id) player.say(m.text); else remotes.get(m.id)?.av.say(m.text); });
net.on('emote', m => { const r = remotes.get(m.id); if (r) { r.emote = m.e; r.emoteT = 3; } });
net.on('look', m => { const r = remotes.get(m.id); if (r) { r.d.look = m.look; addRemote({ ...r.d, x: r.x, z: r.z, ry: r.ry }); } });
net.on('partner', () => loadSocial());
net.on('title', m => { const r = remotes.get(m.id); if (r) { r.d.title = m.title; r.av.setTag(...tagFor(r.d)); } if (m.id === acct?.id) acct.title = m.title; });
net.on('sdc', m => { if (!sim) return; acct.sdc = m.reason; if (!S.sdc) { sim.summon(['Reported to the SDC: ' + m.reason], m.reason); refresh(); save(true); } });
/* ---- doing things together with other players ---- */
const TOGL = { ball: g => g === 'basketball' ? 'play basketball' : 'play football', dance: () => 'dance', gist: () => 'gist', study: () => 'study together' };
const TOGN = { ball: g => g === 'basketball' ? 'Basketball' : 'Football', dance: () => 'Dancing', gist: () => 'Gisting', study: () => 'Study session' };
let tog = null, invFrom = null, invT = 0;
function inviteTo(id, act) { if (busy && !tog) { toast('Finish what you are doing first.'); return; } net.send({ t: 'inv', to: id, act, game: act === 'ball' ? (tog?.s.game || (S.loc === 'court' ? 'basketball' : 'football')) : '' }); }
net.on('inv', m => {
  invFrom = m.from; $('#invT').textContent = `${m.name} wants to ${TOGL[m.act]?.(m.game) || m.act} with you.`; $('#invb').hidden = false;
  clearTimeout(invT); invT = setTimeout(() => { $('#invb').hidden = true; invFrom = null; }, 30000);
});
$('#invOk').onclick = () => { if (invFrom == null) return; if (busy && !tog) { toast('Finish what you are doing first.'); return; } net.send({ t: 'invOk', from: invFrom }); $('#invb').hidden = true; invFrom = null; };
$('#invNo').onclick = () => { if (invFrom != null) net.send({ t: 'invNo', from: invFrom }); $('#invb').hidden = true; invFrom = null; };
$('#togX').onclick = () => { if (tog) net.send({ t: 'sessLeave' }); };
net.on('sess', m => {
  const s = m.s; if (!s.players.some(p => p.id === acct.id)) return;
  if (!tog) {
    // meet in the middle (or on the court / pitch for ball games)
    let cx = playerPos.x, cz = playerPos.z;
    if (s.act === 'ball') { const v = ZSPOTS[s.game === 'basketball' ? 'court' : 'pitch']; if (Math.hypot(v.x - cx, v.z - cz) < 45) { const busyPitch = s.game === 'football' && gm('football')?.live; cx = v.x + (s.game === 'basketball' ? 0 : busyPitch ? -VENUE.football.hw + 4 : 8); cz = v.z + (busyPitch ? VENUE.football.hd - 3 : 0); } }
    else { const o = s.players.map(p => remotes.get(p.id)).filter(Boolean); for (const r of o) { cx += r.x; cz += r.z; } cx /= o.length + 1; cz /= o.length + 1; }
    path = null; busy = true; tog = { s, cx, cz, t0: performance.now(), ends: performance.now() + s.left };
  } else { tog.s = s; tog.ends = performance.now() + s.left; }
  togUi();
});
net.on('sessTick', m => {
  if (!tog || tog.s.id !== m.id) return;
  const before = tog.s.score.join('-'); tog.s.score = m.score; tog.s.holder = m.holder;
  if (before !== m.score.join('-') && tog.s.game === 'football') { const who = tog.s.players.find(p => p.id === m.holder); toast(`${who?.id === acct.id ? 'You' : who?.name || 'Someone'} scored!`, 'good'); }
  togUi();
});
net.on('sessEnd', m => endTog(m));
net.on('close', () => { if (tog) endTog({ why: 'the connection dropped', full: false }); });
function togUi() {
  if (!tog) { $('#tog').hidden = true; return; }
  const s = tog.s, myT = s.players.find(p => p.id === acct.id)?.team ?? 0, others = s.players.filter(p => p.id !== acct.id);
  $('#togT').textContent = `${TOGN[s.act](s.game)} with ${others.map(p => p.name).join(', ')}`;
  $('#togS').innerHTML = s.act === 'ball' ? `You ${s.score[myT]} – ${s.score[1 - myT]} Them` : '';
  $('#togS').hidden = s.act !== 'ball';
  $('#togP').textContent = `${Math.max(0, Math.ceil((tog.ends - performance.now()) / 1000))}s left${s.act === 'ball' ? (s.holder === acct.id ? ' · You have the ball' : ` · ${s.players.find(p => p.id === s.holder)?.name || ''} has the ball`) : ''}`;
  $('#tog').hidden = false;
}
function endTog(m) {
  if (!tog) return; const s = tog.s; tog = null; busy = false; actSpeed = 0; setAnim('idle'); $('#tog').hidden = true;
  const myT = s.players.find(p => p.id === acct.id)?.team ?? 0, sc = m.score || s.score;
  const res = s.act !== 'ball' ? '' : sc[myT] > sc[1 - myT] ? 'win' : sc[myT] < sc[1 - myT] ? 'lose' : 'draw';
  if (m.full) {
    const d = sim.together(s.act, res); pops(d); sim.award('team');
    toast(s.act === 'ball' ? (res === 'win' ? `You won ${sc[myT]}–${sc[1 - myT]}!` : res === 'lose' ? `You lost ${sc[myT]}–${sc[1 - myT]}. Good game.` : `A ${sc[0]}–${sc[1]} draw.`) : `${TOGN[s.act](s.game)} done. Good times.`, res === 'lose' ? '' : 'good');
  } else toast(`${TOGN[s.act](s.game)} ended early: ${m.why}.`);
  refresh(); save();
}
function updateTog(dt) {
  if (!tog) return; const s = tog.s, i = Math.max(0, s.players.findIndex(p => p.id === acct.id)), n = s.players.length, t = (performance.now() - tog.t0) / 1000;
  if (s.act === 'ball') {
    const R = s.game === 'basketball' ? 3.6 : 5.5, th = t * (s.game === 'basketball' ? 0.9 : 0.6) + i * Math.PI * 2 / n, rr = R * Math.min(1, t / 1.2) * (0.8 + 0.2 * Math.sin(t * 1.7 + i));
    const tx = tog.cx + rr * Math.sin(th), tz = tog.cz + rr * Math.cos(th), dx = tx - playerPos.x, dz = tz - playerPos.z;
    playerPos.x += dx * Math.min(1, dt * 4); playerPos.z += dz * Math.min(1, dt * 4); playerRy = Math.atan2(Math.cos(th), -Math.sin(th));
    actSpeed = 6; const a = s.holder === acct.id ? (s.game === 'basketball' ? 'dribble' : 'kick') : 'run'; if (curAnim !== a) setAnim(a);
  } else {
    const a = Math.PI * 2 * i / n, tx = tog.cx + Math.sin(a) * 1.1, tz = tog.cz + Math.cos(a) * 1.1; playerPos.x += (tx - playerPos.x) * Math.min(1, dt * 3); playerPos.z += (tz - playerPos.z) * Math.min(1, dt * 3);
    playerRy = Math.atan2(tog.cx - playerPos.x, tog.cz - playerPos.z); actSpeed = 0;
    const an = s.act === 'dance' ? 'dance' : s.act === 'study' ? 'study' : (Math.floor(t / 2.5) % 3 === 1 ? 'wave' : 'idle'); if (curAnim !== an) setAnim(an);
  }
  if (performance.now() - (tog.ui || 0) > 500) { tog.ui = performance.now(); togUi(); }
}
net.on('dm', m => pad.onDm(m));
net.on('post', () => pad.onPost());
net.on('money', () => claimMoney());
net.on('notice', m => {
  const n = m.from?.name;
  if (m.kind === 'friendReq') toast(`${n} sent you a friend request.`, 'good');
  if (m.kind === 'friendOk') { toast(`${n} accepted your friend request.`, 'good'); sim?.track('friend'); }
  if (m.kind === 'dateReq') modal({ k: '♥ Someone likes you', t: `${n} asked you out`, x: 'Say yes and you become a couple on campus. Your names show a heart to everyone.', ch: [{ l: 'Say yes', cls: 'pink', f: () => net.api('date', { to: m.from.id }).then(x => { toast(x.msg, 'love'); loadSocial(); }, e => toast(e.message, 'bad')) }, { l: 'Not now', f: () => net.api('date/end', { to: m.from.id }).catch(() => { }) }] });
  if (m.kind === 'dateOk') toast(`${n} said yes! You are now a couple.`, 'love');
  if (m.kind === 'dateEnd') toast(`${n} ended the relationship.`, 'bad');
  if (m.kind === 'text') toast(m.text);
  if (m.kind === 'elected' && sim) { acct.title = m.title; S.rep += 10; S.lead += 3; sim.award('office'); modal({ k: 'Election result', t: 'You won!', x: m.text + ' Your title now shows on your name tag.' }); refresh(); save(true); }
  loadSocial().then(() => pad.refreshPeople());
});
net.on('hello', m => chatLine('', `Connected. ${m.online} student${m.online === 1 ? '' : 's'} online.`, true));
let kickedShown = false;
function kicked(c) {
  if (kickedShown) return; kickedShown = true; playing = false;
  const T = { 4002: ['Opened somewhere else', 'Your account was opened in another tab or device. Only one can play at a time.'], 4003: ['Account banned', 'This account has been banned for breaking the rules. If you think this is a mistake, contact the game admin.'], 4004: ['Account deleted', 'This account was deleted by the game admin. You can register a new account any time.'], 401: ['Please log in again', 'Your login has expired. Log in again to keep playing. Your progress up to your last save is safe.'] };
  const [t, x] = T[c] || T[401];
  if (c === 4003 || c === 4004 || c === 403) net.setToken(null);
  modal({ k: 'DU Life', t: c === 403 ? T[4003][0] : t, x: c === 403 ? T[4003][1] : x, ch: [{ l: c === 4002 ? 'Play here instead' : 'OK', f: () => location.reload() }] });
}
net.on('kicked', kicked);
// Any server request that fails without its own error handling still tells the player what went wrong.
addEventListener('unhandledrejection', e => { const m = e.reason?.message; if (m && playing && e.reason?.status !== undefined) { e.preventDefault(); toast(m, 'bad'); } });
net.on('authLost', c => { if (playing) kicked(c === 403 ? 403 : 401); });
net.on('open', () => { if (playing) net.send({ t: 'join', scene: sceneId, x: playerPos.x, z: playerPos.z, ry: playerRy }); });

/* ================= input ================= */
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  keys[e.code] = true;
  if (!playing) return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyM') bigMap();
  if (e.code === 'Escape') { if (!$('#modal').hidden) { const o = mq[0], i = o?._ch?.findIndex(c => /^(Cancel|Close|Not now)$/.test(c.l)); if (i >= 0) $('#mcard').querySelector(`[data-c="${i}"]`)?.click(); return; } if (!$('#omenu').hidden) { $('#omenu').hidden = true; return; } if (pad.isOpen()) pad.close(); else menu(); }
  if (e.code === 'KeyP' || e.code === 'Tab') { e.preventDefault(); if (pad.isOpen()) pad.close(); else pad.open(); }
  if (e.code === 'Enter' && !$('#chat').hidden) { e.preventDefault(); $('#chatin').focus(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let ptr = null; const ptrs = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); ptr = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, id: e.pointerId }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1]; const d = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (pinch) cam.tDist = clamp(cam.tDist * pinch / d, 4, 45); pinch = d; p.x = e.clientX; p.y = e.clientY; if (ptr) ptr.moved = 99; return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr && ptr.id === e.pointerId) ptr.moved += Math.abs(dx) + Math.abs(dy);
  if (!ptr || ptr.moved > 5) { cam.tYaw -= dx * 0.006; cam.tPitch = clamp(cam.tPitch + dy * 0.004, 0.12, 1.35); }
});
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
canvas.addEventListener('pointerup', e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0;
  if (!ptr || ptr.id !== e.pointerId) return; const tap = ptr.moved < 6 && performance.now() - ptr.t < 450; ptr = null;
  if (!tap || !playing || busy) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects([...remotes.values()].map(r => r.av.root), true);
  if (hits.length) { const id = hits[0].object.userData.pid; if (id) { profile(id); return; } }
  const hn = ray.intersectObjects(npcs.map(n => n.av.root).concat(roomNpcs.map(n => n.av.root)), true);
  if (hn.length) { toast(offline ? 'Computer-controlled character. Real players appear in the online version.' : 'Computer-controlled character.'); return; }
  const pt = new THREE.Vector3(); if (ray.ray.intersectPlane(groundPlane, pt)) walkPath(pt.x, pt.z, false);
});
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tDist = clamp(cam.tDist * (1 + Math.sign(e.deltaY) * 0.1), 4, 45); }, { passive: false });
if (touch) {
  const J = $('#joy'), knob = J.firstElementChild;
  const setJ = e => { const r = J.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = -y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  J.addEventListener('pointerdown', e => { J.setPointerCapture(e.pointerId); joy.on = true; setJ(e); });
  J.addEventListener('pointermove', e => { if (joy.on) setJ(e); });
  const end = () => { joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; };
  J.addEventListener('pointerup', end); J.addEventListener('pointercancel', end);
}

/* ================= physics helpers ================= */
/* ---- pathfinding: walk around furniture and walls instead of through them ---- */
function findPath(sx, sz, tx, tz, R = 0.42) {
  const cell = inter ? 0.25 : 0.5, pad = inter ? 0 : 14;
  const minX = Math.max(bounds.minX, Math.min(sx, tx) - pad), maxX = Math.min(bounds.maxX, Math.max(sx, tx) + pad);
  const minZ = Math.max(bounds.minZ, Math.min(sz, tz) - pad), maxZ = Math.min(bounds.maxZ, Math.max(sz, tz) + pad);
  const W = Math.floor((maxX - minX) / cell) + 1, H = Math.floor((maxZ - minZ) / cell) + 1;
  if (W < 2 || H < 2 || W * H > 60000) return null;
  const bl = new Uint8Array(W * H);
  for (const c of colliders) {
    const i0 = Math.max(0, Math.floor((c.minX - R - minX) / cell)), i1 = Math.min(W - 1, Math.ceil((c.maxX + R - minX) / cell));
    const j0 = Math.max(0, Math.floor((c.minZ - R - minZ) / cell)), j1 = Math.min(H - 1, Math.ceil((c.maxZ + R - minZ) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = minX + i * cell, z = minZ + j * cell; if (x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R) bl[j * W + i] = 1; }
  }
  const toC = (x, z) => [clamp(Math.round((x - minX) / cell), 0, W - 1), clamp(Math.round((z - minZ) / cell), 0, H - 1)];
  const free = ([i, j]) => { if (!bl[j * W + i]) return [i, j]; for (let r = 1; r < 16; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < W && b < H && !bl[b * W + a]) return [a, b]; } return null; };
  const s0 = free(toC(sx, sz)), g0 = free(toC(tx, tz)); if (!s0 || !g0) return null;
  const sI = s0[1] * W + s0[0], gI = g0[1] * W + g0[0];
  const gs = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
  const heap = []; const push = (k, f) => { heap.push([f, k]); let n = heap.length - 1; while (n > 0) { const p2 = (n - 1) >> 1; if (heap[p2][0] <= heap[n][0]) break; [heap[p2], heap[n]] = [heap[n], heap[p2]]; n = p2; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r2 = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r2 < heap.length && heap[r2][0] < heap[m][0]) m = r2; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  const hh = k => Math.hypot(k % W - g0[0], ((k / W) | 0) - g0[1]);
  gs[sI] = 0; push(sI, hh(sI)); let found = sI === gI, guard = 0;
  while (heap.length && !found && guard++ < 80000) {
    const [, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === gI) { found = true; break; }
    const i = k % W, j = (k / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const n = b * W + a;
      if (bl[n] || done[n] || (di && dj && (bl[j * W + a] || bl[b * W + i]))) continue;
      const ng = gs[k] + (di && dj ? 1.4142 : 1); if (ng < gs[n]) { gs[n] = ng; from[n] = k; push(n, ng + hh(n)); }
    }
  }
  if (!found) return null;
  const cells = []; for (let k = gI; k !== -1; k = from[k]) cells.push(k); cells.reverse();
  const P = k => ({ x: minX + (k % W) * cell, z: minZ + ((k / W) | 0) * cell });
  const clear = (a, b) => { const A = P(a), B = P(b), n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / (cell * 0.5)); for (let t = 1; t < n; t++) { const [i, j] = toC(A.x + (B.x - A.x) * t / n, A.z + (B.z - A.z) * t / n); if (bl[j * W + i]) return false; } return true; };
  const out = []; let cur = 0; // string-pulling: keep only the corners we actually need
  while (cur < cells.length - 1) { let nx = cells.length - 1; while (nx > cur + 1 && !clear(cells[cur], cells[nx])) nx--; out.push(P(cells[nx])); cur = nx; }
  const startFree = s0[0] === toC(sx, sz)[0] && s0[1] === toC(sx, sz)[1];
  if (!startFree) out.unshift({ ...P(sI), ghost: true }); // step off the bed or chair you are on first
  return out;
}
// Walk somewhere along a real path. `act` lets an action's walk move the player even while busy.
function walkPath(tx, tz, act) {
  let pts = findPath(playerPos.x, playerPos.z, tx, tz) || findPath(playerPos.x, playerPos.z, tx, tz, 0.3) || findPath(playerPos.x, playerPos.z, tx, tz, 0.2);
  if (!pts && act) { // last resort inside a room: through the bathroom doorway, never through the wall
    const inn = inter?.inner; pts = [];
    if (inn) { const nowIn = playerPos.x < inn.line, tgtIn = tx < inn.line; if (nowIn !== tgtIn) for (const q of nowIn ? [inn.in, inn.out] : [inn.out, inn.in]) pts.push({ x: q.x, z: q.z, ghost: true }); }
    pts.push({ x: tx, z: tz, ghost: true });
  }
  path = pts && pts.length ? pts.map(q => ({ x: q.x, z: q.z, ghost: q.ghost })) : [{ x: tx, z: tz }];
  path.act = !!act; return path;
}
// Other players and campus students are solid: you walk around them, not through them.
function bodies() {
  const out = []; for (const r of remotes.values()) out.push(r.av.root.position);
  if (!inter) for (const n of npcs) out.push(n.av.root.position); else for (const n of roomNpcs) out.push(n.av.root.position);
  return out;
}
function resolve(p, r = 0.38) {
  for (const b of bodies()) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), m = 0.72; if (d < m && d > 1e-4) { p.x = b.x + dx / d * m; p.z = b.z + dz / d * m; } }
  for (const c of colliders) {
    if (p.x > c.minX - r && p.x < c.maxX + r && p.z > c.minZ - r && p.z < c.maxZ + r) {
      const dl = p.x - (c.minX - r), dr = (c.maxX + r) - p.x, dt = p.z - (c.minZ - r), db = (c.maxZ + r) - p.z; const m = Math.min(dl, dr, dt, db);
      if (m === dl) p.x = c.minX - r; else if (m === dr) p.x = c.maxX + r; else if (m === dt) p.z = c.minZ - r; else p.z = c.maxZ + r;
    }
  }
  p.x = clamp(p.x, bounds.minX, bounds.maxX); p.z = clamp(p.z, bounds.minZ, bounds.maxZ);
}

/* ================= lighting ================= */
const C = (h) => new THREE.Color(h);
const DAY = { top: C('#3d8fdc'), hor: C('#c4e6f5'), sun: C('#fff1d6'), fog: C('#c4e6f5') }, DUSK = { top: C('#4a5fa8'), hor: C('#ffb27a'), sun: C('#ffb070'), fog: C('#f0b590') }, NIGHT = { top: C('#040a1c'), hor: C('#142443'), sun: C('#8fa6ff'), fog: C('#142443') };
let lastN = -1;
function lighting(h) {
  let n; if (h < 5.5) n = 1; else if (h < 7) n = (7 - h) / 1.5; else if (h < 17.5) n = 0; else if (h < 19.8) n = (h - 17.5) / 2.3; else n = 1;
  const dusk = h > 16.5 && h < 20 ? 1 - Math.abs(h - 18.4) / 1.6 : h > 5.5 && h < 7.5 ? 1 - Math.abs(h - 6.4) / 1.1 : 0;
  const mix = (k) => { const a = DAY[k].clone().lerp(DUSK[k], clamp(dusk, 0, 1)); return a.lerp(NIGHT[k], n); };
  skyU.top.value.copy(mix('top')); skyU.hor.value.copy(mix('hor')); fogObj.color.copy(mix('fog'));
  sunL.color.copy(mix('sun')); sunL.intensity = 2.7 * (1 - n) + 0.35 * n; hemi.intensity = 1.0 * (1 - n) + 0.28 * n;
  const day = h >= 6 && h <= 18.7; const t = day ? (h - 6) / 12.7 : ((h - 18.7 + 24) % 24) / 11.3;
  const el = Math.max(0.12, Math.sin(t * Math.PI)), az = t * Math.PI;
  const dir = new THREE.Vector3(Math.cos(az) * 0.9, el * 1.1 + 0.25, 0.45).normalize();
  sunL.position.copy(playerPos).addScaledVector(dir, 150); sunL.target.position.copy(playerPos);
  sunDisc.position.copy(camera.position).addScaledVector(dir, 1100); sunDisc.material.color.set(day ? (dusk > 0.3 ? '#ffb060' : '#fff3c0') : '#e8ecff'); sunDisc.scale.setScalar(day ? 1 : 0.6);
  stars.material.opacity = n * 0.9;
  renderer.toneMappingExposure = 1.05 + n * 0.15;
  if (Math.abs(n - lastN) > 0.01) { campus.setNight(n); lastN = n; }
}

/* ================= main loop ================= */
let mode = 'title', tPrev = performance.now(), sendT = 0, miniT = 0, uiT = 0, lastSent = '';
const v3 = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now; const t = now / 1000;
  campus.update(t, dt); if (inter) for (const m of inter.movers) m(t, dt);
  if (outdoor.visible) updateNpcs(dt);
  for (const n of roomNpcs) n.av.update(dt, 0);

  if (mode === 'title') {
    const a = t * 0.04; camera.position.set(Math.sin(a) * 150, 70, Math.cos(a) * 150 + 10); camera.lookAt(0, 0, 10); lighting(17.6);
  } else if (mode === 'creator') {
    const p = preview.root.position; cam.yaw += (cam.tYaw - cam.yaw) * 0.1;
    camera.position.set(p.x + Math.sin(cam.yaw) * 4.2 - 1.2, 1.7, p.z + Math.cos(cam.yaw) * 4.2); camera.lookAt(p.x - 1.2, 1.05, p.z); preview.update(dt, 0); lighting(16);
  } else if (mode === 'play') {
    // movement
    let ix = 0, iy = 0;
    if (keys.KeyW || keys.ArrowUp) iy += 1; if (keys.KeyS || keys.ArrowDown) iy -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    ix += joy.x; iy += joy.y;
    const manual = Math.hypot(ix, iy) > 0.15 && $('#modal').hidden && !busy;
    let mx = 0, mz = 0, speed = 0, ghost = false;
    if (manual) { path = null; const l = Math.min(1, Math.hypot(ix, iy)); const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw); mx = fx * iy + rx * ix; mz = fz * iy + rz * ix; const m = Math.hypot(mx, mz); mx /= m; mz /= m; speed = (keys.ShiftLeft || keys.ShiftRight || l > 0.95 && joy.on ? 9 : 5.2) * (joy.on ? Math.max(0.5, l) : 1); }
    else if (path && path.length) { const tg = path[0]; const dx = tg.x - playerPos.x, dz = tg.z - playerPos.z, d = Math.hypot(dx, dz); ghost = tg.ghost; if (d < 0.45) { path.shift(); if (!path.length) path = null; } else { mx = dx / d; mz = dz / d; speed = path.run ? 9 : d > 20 && !inter ? 8 : 5.2; } }
    if (busy && !ghost && !path?.act) speed = 0;
    if (speed > 0) {
      const ox = playerPos.x, oz = playerPos.z;
      playerPos.x += mx * speed * dt; playerPos.z += mz * speed * dt;
      if (!ghost) resolve(playerPos); else { playerPos.x = clamp(playerPos.x, bounds.minX, bounds.maxX); playerPos.z = clamp(playerPos.z, bounds.minZ, bounds.maxZ); }
      const moved = Math.hypot(playerPos.x - ox, playerPos.z - oz);
      if (path && moved < speed * dt * 0.15) { path.stuck = (path.stuck || 0) + dt; if (path.stuck > 0.8) path = null; }
      const tr = Math.atan2(mx, mz); let d = tr - playerRy; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; playerRy += d * Math.min(1, dt * 12);
      if (!['sleep', 'study', 'sit'].includes(curAnim) || !busy) setAnim(speed > 7 ? 'run' : 'walk');
      if (sceneId === 'campus' && sim.walked(moved)) refresh();
    } else if ((curAnim === 'walk' || curAnim === 'run') && !busy) setAnim('idle');
    // the campus clock keeps moving while you stand around: 1 game minute every 3 seconds
    if (!busy && !tog && speed === 0 && $('#modal').hidden && !pad.isOpen?.() && !document.hidden) { idleAcc += dt; if (idleAcc >= 6) { idleAcc = 0; sim.idle(2 / 60); refresh(); } }
    updateTog(dt);
    player.root.position.copy(playerPos); player.root.rotation.y = playerRy; player.update(dt, speed || actSpeed);
    if (sceneId === 'campus') updateMatches(dt, now);
    // triggers
    promptFor = null;
    if (sceneId === 'campus') {
      let best = null, bd = 3.6; for (const d of campus.doors) { if (d.zone) continue; const dd = Math.hypot(d.x - playerPos.x, d.z - playerPos.z); if (dd < bd) { bd = dd; best = d; } }
      if (best) promptFor = { door: best };
      const z = ZONES.find(z => Math.abs(playerPos.x - z.x) < z.w / 2 + 5 && Math.abs(playerPos.z - z.z) < z.d / 2 + 8);
      if ((z?.id || null) !== (zoneNow?.id || null)) { zoneNow = z || null; S.loc = z ? z.loc : 'campus'; refresh(); }
    } else if (inter) {
      if (Math.hypot(playerPos.x - inter.exit.x, playerPos.z - inter.exit.z) < 1.3) promptFor = { exit: true };
      if (sceneId === 'lobby:' + acct.hall) { const rs = inter.hot.find(h => h.id === 'rooms'); if (rs && Math.hypot(playerPos.x - rs.x, playerPos.z - rs.z) < 1.8) promptFor = { rooms: true }; }
      // cut away walls that face the camera
      const cx = camera.position.x, cz = camera.position.z, l = Math.hypot(cx, cz) || 1;
      for (const w of inter.walls) w.g.visible = (w.n[0] * cx + w.n[1] * cz) / l < 0.3;
    }
    if (now - uiT > 150) { uiT = now; renderPrompt(); }
    renderChips();
    // camera
    cam.yaw += (cam.tYaw - cam.yaw) * Math.min(1, dt * 8); cam.pitch += (cam.tPitch - cam.pitch) * Math.min(1, dt * 8); cam.dist += (cam.tDist - cam.dist) * Math.min(1, dt * 6);
    if (manual && !ptrs.size && sceneId === 'campus') { let d = (playerRy + Math.PI) - cam.tYaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; if (iy > 0.3) cam.tYaw += d * dt * 1.2; }
    const head = v3.set(playerPos.x, (playerPos.y || 0) + 1.5, playerPos.z);
    if (inter) { const b = inter.bounds, cx0 = (b.minX + b.maxX) / 2, cz0 = (b.minZ + b.maxZ) / 2; const k = sceneId.startsWith('room:') ? 0.75 : 0.35; head.x += (cx0 - head.x) * k; head.z += (cz0 - head.z) * k; head.y = 1; }
    if (!$('#place').hidden && innerWidth > 860) { const off = cam.dist * 0.16; head.x += Math.cos(cam.yaw) * off; head.z -= Math.sin(cam.yaw) * off; }
    camera.position.set(head.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, head.y + Math.sin(cam.pitch) * cam.dist, head.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
    camera.lookAt(head);
    // remotes
    for (const r of remotes.values()) {
      const p = r.av.root.position, k = Math.min(1, dt * 10); const ox = p.x, oz = p.z; p.x += (r.x - p.x) * k; p.z += (r.z - p.z) * k;
      let d = r.ry - r.av.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; r.av.root.rotation.y += d * k;
      const sp = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3);
      if (r.emoteT > 0) { r.emoteT -= dt; r.av.setAnim(r.emote); } else r.av.setAnim(['sit', 'study', 'sleep', 'wave', 'dance', 'bath', 'wash', 'kick', 'dribble', 'shoot'].includes(r.a) ? r.a : sp > 0.4 ? (sp > 7 ? 'run' : 'walk') : 'idle');
      r.av.update(dt, sp); r.av.showTag(camera.position.distanceTo(p) < 40);
    }
    // network
    if (now - sendT > 120) { sendT = now; const s = `${playerPos.x.toFixed(2)},${playerPos.z.toFixed(2)},${playerRy.toFixed(2)},${curAnim}`; if (s !== lastSent) { lastSent = s; net.send({ t: 'pos', x: playerPos.x, z: playerPos.z, ry: playerRy, a: curAnim }); } }
    if (now - miniT > 200) { miniT = now; drawMini(); }
    lighting(S.hour);
  }
  for (const l of campus.labels) { l.visible = mode === 'play' && camera.position.distanceTo(l.position) < 230; }
  sky.material.uniforms.c.value.copy(camera.position); sky.position.copy(camera.position); stars.position.copy(camera.position);
  renderer.render(scene, camera);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

/* ================= start ================= */
async function startGame(state, fresh) {
  if (!DEPTS[acct.dept]) { acct.dept = Object.keys(DEPTS).find(k => DEPTS[k].f === 'FCAS') || 'CSC'; toast('Your old course is no longer offered in DU Life, so you were moved to ' + DEPTS[acct.dept].n + '.'); }
  S = state; S.outfit = S.outfit || acct.look?.outfit || 'corporate'; acct.look.outfit = S.outfit;
  sim = createSim(acct, S, hooks);
  if (preview) { scene.remove(preview.root); preview.dispose(); preview = null; }
  hideScreen(); makePlayer(); playing = true; mode = 'play';
  $('#hud').hidden = false; $('#chat').hidden = touch; $('#joy').hidden = !touch;
  if (!offline) { net.connect(); await loadSocial(); claimMoney(); }
  const id = `room:${acct.hall}:${acct.room}`;
  await goScene(id, { instant: true });
  const b = inter.hot.find(h => h.id === myBedSpot()); if (b) { playerPos.set(b.x, 0, b.z + 1.3); player.root.position.copy(playerPos); }
  if (fresh) { sim.note(`Moved into ${HALLS.find(h => h.id === acct.hall).n}, Room ${acct.room}.`); save(true); modal({ k: 'Welcome to DU', t: `Welcome, ${acct.name}`, h: HOW, ok: "Let's go" }); }
  if (!offline && acct.sdc && !S.sdc) setTimeout(() => { sim.summon(['Reported to the SDC: ' + acct.sdc], acct.sdc); save(true); }, 1500);
  sim.ensureChal();
  { const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }; const r = sim.login(iso(Date.now()), iso(Date.now() - 864e5));
    if (r) { save(true); setTimeout(() => { sfx('coin'); modal({ k: 'Daily reward', t: r.n > 1 ? `${r.n}-day streak!` : 'Welcome back!', x: `+${naira(r.gift)} for showing up today.${r.n < 7 ? ` Come back tomorrow for ${naira(500 * (r.n + 1))}.` : ' You are on the top streak reward.'} You have 3 new daily challenges in your Profile.`, ok: 'Nice' }); }, fresh ? 300 : 900); } }
  refresh();
  if (offline) chatLine('', 'Offline preview: chat, friends and real roommates need the online server.', true);
}
async function afterLogin(state) {
  if (!acct.look || !Object.keys(acct.look).length) acct.look = { g: acct.gender, skin: 2, hair: 0, hc: '#1b130e', top: TOPS[0], outfit: 'corporate' };
  if (!state) { creatorScreen(); return; }
  startGame(state, false);
}
async function boot() {
  resize();
  try { await Promise.race([document.fonts.load('800 40px "Baloo 2"'), new Promise(r => setTimeout(r, 2500))]); } catch { }
  loadStep(25, 'Building the campus…');
  await new Promise(r => setTimeout(r, 30));
  campus = buildCampus(HALLS); outdoor.add(campus.root);
  loadStep(70, 'Waking up the students…'); spawnNpcs();
  loadStep(85, 'Checking the server…');
  offline = !(await net.probe(() => loadStep(90, 'Waking up the DU server. The first visit after a quiet spell takes up to a minute…')));
  requestAnimationFrame(frame);
  loadStep(100, 'Ready'); setTimeout(() => $('#loading').hidden = true, 250);
  if (!offline && net.token) { try { const r = await net.api('me'); acct = r.user; return afterLogin(r.state); } catch { } }
  if (offline) { try { const l = JSON.parse(localStorage.getItem(LKEY) || 'null'); if (l?.acct && l?.state && !l.state.done) { acct = l.acct; return startGame(l.state, false); } } catch { } }
  authScreen(net.token || (() => { try { return localStorage.getItem('dulife_known'); } catch { return null; } })() ? 'login' : 'signup');
}
try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch { }
if (/debug/.test(location.search)) { window.__go = (id, h) => { if (h != null) S.hour = h; return goScene(id); }; window.__enter = id => enterDoor(campus.doors.find(d => d.id === id)); window.__tp = async id => { const d = campus.doors.find(x => x.id === id || x.n === id); if (sceneId !== 'campus') await goScene('campus', { door: d }); playerPos.set(d.x, 0, d.z); path = null; const zz = d.zone && ZONES.find(z => z.id === d.id); let fx = zz?.x, fz = zz?.z; if (zz) { const pts = Object.values(ZSPOTS).map(q => q.chipAt || q).filter(q => Math.abs(q.x - zz.x) < zz.w / 2 + 8 && Math.abs(q.z - zz.z) < zz.d / 2 + 8); if (pts.length) { fx = pts.reduce((a, q) => a + q.x, 0) / pts.length; fz = pts.reduce((a, q) => a + q.z, 0) / pts.length; } } playerRy = zz ? Math.atan2(fx - d.x, fz - d.z) : d.ry ?? 0; cam.yaw = cam.tYaw = playerRy + Math.PI; if (zz) { cam.pitch = cam.tPitch = 0.26; cam.dist = cam.tDist = 15; } refresh(); }; window.__game = () => ({ S, sim, acct, offline, sceneId, playing, busy }); window.__objs = () => objectsHere().map(o => { const at = o.h.chipAt || o.h; pv.set(at.x, (o.h.y || 0) + (inter ? 1.55 : 2.4), at.z).project(camera); return { key: o.key, d: Math.hypot(at.x - playerPos.x, at.z - playerPos.z).toFixed(1), sx: Math.round((pv.x + 1) / 2 * innerWidth), sy: Math.round((1 - pv.y) / 2 * innerHeight), z: pv.z.toFixed(3) }; }); }
window.__profile = id => profile(id); window.__setHour = h => { S.hour = h; refresh(); }; window.__mv = () => Object.fromEntries(Object.entries(MV).map(([k, v]) => [k, { men: v.men.length, key: v.key }])); window.__pos = () => [playerPos.x, playerPos.z];
window.__walk = (x, z) => walkPath(x, z, false); window.__path = (x, z) => findPath(playerPos.x, playerPos.z, x, z); window.__cols = () => colliders; window.__tog = () => tog && { ...tog.s }; window.__match = k => gm(k); window.__remotes = () => [...remotes.values()].map(r => ({ id: r.d.id, x: r.x, z: r.z, a: r.a, title: r.d.title }));
window.__dbg = () => ({ cam: camera.position.toArray().map(v => +v.toFixed(2)), p: playerPos.toArray(), scene: sceneId, inter: !!inter, kids: inter ? inter.group.children.length : 0, dist: cam.dist, yaw: cam.yaw, pitch: cam.pitch, outdoor: outdoor.visible });
boot();
