// Game rules: needs, money, lectures, exams, semesters. Pure logic + hooks into the UI.
import { DEPTS, FACULTIES } from './config.js';

export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SEMS = ['', 'Alpha', 'Omega', 'Spill-over'];
export const STARTS = [
  { id: 'big', name: 'Big Man Pikin', col: '#d2552d', line: 'Daddy owns three filling stations. Allowance lands like rain.', allow: 60000, mods: { vibes: 80, rep: 15 }, note: 'Huge allowance. Discipline slips cost you a little more.' },
  { id: 'avg', name: 'Average Joe', col: '#2f6fde', line: 'Your parents are civil servants. Money is enough, never extra.', allow: 20000, mods: {}, note: 'A balanced start. Everything depends on you.' },
  { id: 'pk', name: "Pastor's Kid", col: '#7b4fd6', line: 'Everybody in chapel knows your father. Everybody is watching.', allow: 18000, mods: { spirit: 95, rep: 10 }, note: 'High spirit, extra rep from chapel.' },
  { id: 'sch', name: 'Scholarship Scholar', col: '#2e8a47', line: 'A foundation pays your fees. Keep a 3.50 GPA or lose the stipend.', allow: 14000, mods: { know: 20 }, note: '+₦40,000 stipend every semester your GPA is 3.50 or more.' },
  { id: 'hus', name: 'Ibadan Hustler', col: '#a85f00', line: 'You arrived with a bag of snacks to sell and a plan.', allow: 9000, mods: { hustle: 30, stock: 10 }, note: 'Small allowance, but you start with stock and hustle skill.' }
];
export const PALS = [
  { id: 'tobi', n: 'Tobi', r: 'Hostel neighbour' }, { id: 'ada', n: 'Ada', r: 'Class rep' }, { id: 'kemi', n: 'Kemi', r: 'Choir soprano' },
  { id: 'femi', n: 'Femi', r: 'Hostel plug' }, { id: 'zara', n: 'Zara', r: 'Library regular' }
];
export const ACH = { assembly: 'Answered the emergency assembly call', hacker: 'Captured the flag in the hacking challenge', shutter: 'Reached Photography level 3', lecture: 'Front-row energy', hustle: 'First hustle money', phone: 'Living dangerously', dinner: 'Dinner night star', viral: 'Campus celebrity', first: 'First Class semester', broke: 'Broke but still standing', choir: 'Hallelujah voice', mates: 'Roommate vibes', friend: 'Made a real friend', max: 'Mastered a skill', office: 'Elected into office', team: 'Team player' };
// Skills go from level 0 to 10. Each is a 0-100 stat: every 10 points is a level.
export const SKILLS = [
  { k: 'hustle', n: 'Hustle', how: 'Jobs, selling snacks, POS, barbing or braiding' },
  { k: 'charm', n: 'Charisma', how: 'Hanging out, asking questions in class, choir, campaigning' },
  { k: 'dance', n: 'Dancing', how: 'Dance crew at the Auditorium, dancing in the common room or with friends' },
  { k: 'sport', n: 'Sports', how: 'Football, basketball, jogging and games with other players' },
  { k: 'lead', n: 'Leadership', how: 'Volunteering at the Senate, helping Ada, tutoring juniors' },
  { k: 'code', n: 'Tech', how: 'Software and hacking classes, coding and freelance gigs at the ICT Centre' },
  { k: 'photo', n: 'Photography', how: 'Photography class at the ICT Centre, taking photos, photo walks and photoshoots with friends' }
];
export const lvl = v => Math.min(10, Math.floor((+v || 0) / 10));
// One campus clock for everyone, worked out from the real time, running SPEED times faster than real life:
// a game day lasts 6 real hours, so mornings, lectures and chapel come round several times a day and
// players who only play in the evening still get them. Every player (and the server) computes the same time.
// Nights (10pm to 6am) run NIGHT times faster still, so a night lasts 30 real minutes and a whole campus day 4½ real hours.
export const SPEED = 4, NIGHT = 16;
const ANCHOR = Date.UTC(2026, 11, 6, 23); // Monday 7 December 2026, 00:00 in Lagos: game time and real time meet here
const LAGOS = 3600e3, HR = 3600e3, DAYH = 864e5;
const oldGame = ms => ANCHOR + (ms - ANCHOR) * SPEED; // the clock before fast nights
const T0 = Date.UTC(2026, 11, 9, 15); // 4pm Lagos, 9 Dec 2026: fast nights start here, carrying on from the old clock without a jump
const NR = HR / NIGHT, DR = HR / SPEED, CYCLE = 8 * NR + 16 * DR; // real ms per night hour, per day hour, per campus day
const realInDay = h => h <= 6 ? h * NR : h <= 22 ? 6 * NR + (h - 6) * DR : 6 * NR + 16 * DR + (h - 22) * NR; // real ms from midnight to hour h
const hourAtReal = r => r <= 6 * NR ? r / NR : r <= 6 * NR + 16 * DR ? 6 + (r - 6 * NR) / DR : 22 + (r - 6 * NR - 16 * DR) / NR;
const G0 = oldGame(T0), D0 = G0 - (((G0 + LAGOS) % DAYH) + DAYH) % DAYH, R0 = realInDay((G0 - D0) / HR);
export const gameMs = ms => { if (ms < T0) return oldGame(ms); const x = R0 + (ms - T0), k = Math.floor(x / CYCLE); return D0 + k * DAYH + hourAtReal(x - k * CYCLE) * HR; };
// the real time at which the campus clock shows game time g (the reverse of gameMs)
export const realMs = g => { if (g < G0) return ANCHOR + (g - ANCHOR) / SPEED; const k = Math.floor((g - D0) / DAYH); return T0 + k * CYCLE + realInDay((g - D0 - k * DAYH) / HR) - R0; };
// how many game hours pass per real hour right now (4 by day, 16 at night)
export const speedAt = ms => { const h = hourOf(gameMs(ms)); return h < 6 || h >= 22 ? NIGHT : SPEED; };
// dayNum counts Lagos days since 1970 (of game time); Monday is 0 in rdow.
export const dayNum = ms => Math.floor((ms + LAGOS) / 864e5);
export const rdow = n => (n + 3) % 7; // 1 Jan 1970 was a Thursday
export const hourOf = ms => (((ms + LAGOS) % 864e5) + 864e5) % 864e5 / 3600e3;
// How long an activity takes in real seconds (shown on the cards).
export const secsOf = a => a.secs ?? (a.move ? 14 : Math.max(3, Math.min(14, Math.round(3 + (a.h || 0) * 6))));
// activities with fill run until a need bar is full (or empty): sleep until rested, bath until clean, toilet until relieved
export const fillSecs = (a, S) => a.fill ? Math.max(1.5, Math.abs(a.fill.to - S[a.fill.k]) / a.fill.rate) : 0;
// Weekly timetable: two 2-hour classes a day [start hour, course index]. Friday 12pm to 1:30pm is chapel.
export const TT = [[[8, 0], [12, 1]], [[10, 2], [14, 3]], [[8, 1], [11, 3]], [[9, 0], [14, 2]], [[8, 3], [14, 0]]];
// Player level from XP: level 2 at 100 XP, 3 at 300, 4 at 600, 5 at 1,000...
export const plevel = xp => { let L = 1; while ((xp || 0) >= 50 * L * (L + 1)) L++; return L; };
export const xpFor = L => 50 * (L - 1) * L;
export const mins = h => { const m = Math.max(1, Math.round(h * 60)); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : m + ' min'; };
// Food places. Dome is the cheapest, Rehoboth the most expensive (and the most stylish).
export const MENUS = {
  dome: { n: 'The Dome', items: [['Jollof rice', 700, { food: 28 }], ['Fried rice', 800, { food: 30 }], ['Bread and sauce', 500, { food: 18 }], ['Moi moi', 400, { food: 12 }], ['Soft drink', 350, { food: 3, vibes: 4 }], ['Pure water', 50, { vibes: 1 }]] },
  onisasun: { n: 'Onisasun', items: [['White rice and stew', 1200, { food: 32 }], ['Jollof rice', 1300, { food: 34 }], ['Fried rice', 1400, { food: 35 }], ['Beans and bread', 1000, { food: 32 }], ['Eba or amala with soup', 1500, { food: 42 }], ['Pounded yam and egusi', 1800, { food: 46, vibes: 2 }], ['Chicken', 1500, { food: 12, vibes: 5 }], ['Plantain (dodo)', 500, { food: 8, vibes: 3 }], ['Soft drink', 400, { food: 3, vibes: 4 }]] },
  rehoboth: { n: 'Rehoboth', items: [['White rice and stew', 2200, { food: 36, vibes: 3 }], ['Jollof rice', 2500, { food: 38, vibes: 4 }], ['Fried rice', 2700, { food: 40, vibes: 4 }], ['Beans and bread', 1800, { food: 34, vibes: 2 }], ['Eba or amala with soup', 2800, { food: 46, vibes: 4 }], ['Pounded yam and egusi', 3200, { food: 50, vibes: 5 }], ['Peppered chicken', 2800, { food: 14, vibes: 7 }], ['Plantain (dodo)', 900, { food: 9, vibes: 4 }], ['Chapman', 1500, { food: 4, vibes: 8 }]] },
  nbs: { n: 'New Breed Supermarket', shop: true, items: [['Bathing soap (3)', 900, { inv: 'soap', n: 3 }], ['Detergent (3 washes)', 1000, { inv: 'det', n: 3 }], ['Garri, sugar and groundnut (3)', 1500, { inv: 'garri', n: 3 }], ['Cornflakes and milk (4)', 4000, { inv: 'cereal', n: 4 }], ['Noodles (5 packs)', 2500, { inv: 'noodles', n: 5 }], ['Biscuits and juice (3)', 1200, { inv: 'biscuit', n: 3 }], ['Snacks to resell (10 packs)', 5800, { stock: 10 }], ['Body spray', 2500, { vibes: 4, rep: 2 }], ['Notebook and pens', 1200, { know: 2 }]] }
};
export const INV = { soap: 'Bathing soap', det: 'Detergent', garri: 'Garri pack', cereal: 'Cornflakes and milk', noodles: 'Noodles', biscuit: 'Biscuits and juice' };
// Daily challenges (3 a day) and weekly challenges (3 a week). k = what counts, n = how many.
export const DCH = [
  { id: 'lec2', t: 'Attend 2 lectures', k: 'lecture', n: 2, xp: 80, m: 800, c: 'lec' }, { id: 'early', t: 'Be seated before a class starts', k: 'early', n: 1, xp: 60, m: 200, c: 'lec' },
  { id: 'eat2', t: 'Eat 2 proper meals', k: 'eat', n: 2, xp: 40, m: 200 }, { id: 'dome', t: 'Eat at the Dome', k: 'dome', n: 1, xp: 40, m: 200 },
  { id: 'oni', t: 'Eat at Onisasun', k: 'onisasun', n: 1, xp: 40, m: 200 }, { id: 'bath2', t: 'Take your bath twice', k: 'bath', n: 2, xp: 30, m: 200 },
  { id: 'sport', t: 'Play a sport', k: 'sport', n: 1, xp: 50, m: 200 }, { id: 'dance', t: 'Dance 2 times', k: 'dance', n: 2, xp: 50, m: 200 },
  { id: 'study', t: 'Study for 3 hours (library or desk)', k: 'studyh', n: 3, xp: 60, m: 200 }, { id: 'earn', t: 'Earn ₦3,000 from hustles', k: 'earn', n: 3000, xp: 70, m: 0 },
  { id: 'tog', t: 'Do something together with another student', k: 'together', n: 1, xp: 90, m: 800, c: 'online' }, { id: 'chat', t: 'Say something in campus chat', k: 'chat', n: 1, xp: 20, m: 100, c: 'online' },
  { id: 'chapel', t: 'Attend chapel', k: 'chapel', n: 1, xp: 50, m: 200, c: 'chapel' }, { id: 'watch', t: 'Watch a live match', k: 'watch', n: 1, xp: 40, m: 200, c: 'match' },
  { id: 'shop', t: 'Shop at New Breed Supermarket', k: 'shop', n: 1, xp: 30, m: 0 }, { id: 'wash', t: 'Wash your clothes', k: 'wash', n: 1, xp: 30, m: 200 },
  { id: 'curfew', t: 'Be in your hall before 10pm', k: 'home', n: 1, xp: 40, m: 200 },
  { id: 'photo3', t: 'Take 3 photos', k: 'photo', n: 3, xp: 40, m: 200 }, { id: 'tech', t: 'Attend a tech or photography class', k: 'techclass', n: 1, xp: 60, m: 400 },
  { id: 'gems4', t: 'Find 4 gems in the daily gem hunt', k: 'gem', n: 4, xp: 50, m: 200 },
  { id: 'quiz1', t: 'Pass a reading test in the library (3 of 4 or better)', k: 'quizpass', n: 1, xp: 70, m: 400 }, { id: 'ace', t: 'Get full marks in any test', k: 'ace', n: 1, xp: 100, m: 600 },
  { id: 'quiz2', t: 'Take 2 tests (reading or surprise)', k: 'quiz', n: 2, xp: 60, m: 300 }, { id: 'front', t: 'Sit in front and ask questions in a lecture', k: 'front', n: 1, xp: 60, m: 400, c: 'lec' }
];
export const WCH = [
  { id: 'wlec', t: 'Attend 8 lectures this week', k: 'lecture', n: 8, xp: 250, m: 2500, c: 'lec' }, { id: 'wwin', t: 'Win a game against another student', k: 'win', n: 1, xp: 200, m: 1500, c: 'online' },
  { id: 'wskill', t: 'Gain 2 skill levels', k: 'skillup', n: 2, xp: 200, m: 1000 }, { id: 'wsport', t: 'Play sports 4 times', k: 'sport', n: 4, xp: 150, m: 1000 },
  { id: 'wfriend', t: 'Make a new friend', k: 'friend', n: 1, xp: 150, m: 1000, c: 'online' }, { id: 'wearn', t: 'Earn ₦15,000 from hustles', k: 'earn', n: 15000, xp: 250, m: 0 },
  { id: 'wpost', t: 'Post on Buzz 2 times', k: 'post', n: 2, xp: 120, m: 500, c: 'online' }, { id: 'wreh', t: 'Treat yourself at Rehoboth', k: 'rehoboth', n: 1, xp: 120, m: 0 },
  { id: 'wtog', t: 'Do 3 activities with other students', k: 'together', n: 3, xp: 250, m: 1500, c: 'online' },
  { id: 'wctf', t: 'Win the hacking challenge', k: 'ctf', n: 1, xp: 200, m: 1000 }, { id: 'wphoto', t: 'Earn from a photography gig', k: 'photogig', n: 1, xp: 150, m: 800 },
  { id: 'wclass', t: 'Attend 3 tech or photography classes', k: 'techclass', n: 3, xp: 200, m: 1200 },
  { id: 'wquiz', t: 'Pass 5 tests this week', k: 'quizpass', n: 5, xp: 250, m: 1000 }, { id: 'wace', t: 'Get full marks in 3 tests', k: 'ace', n: 3, xp: 300, m: 1500 }, { id: 'wann', t: 'Win an admin announcement reward', k: 'annwin', n: 1, xp: 200, m: 0, c: 'online' }
];
const SKK = SKILLS.map(x => x.k);
const GP = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
export const grade = s => s >= 70 ? 'A' : s >= 60 ? 'B' : s >= 50 ? 'C' : s >= 45 ? 'D' : s >= 40 ? 'E' : 'F';
export const cls = c => c >= 4.5 ? 'First Class' : c >= 3.5 ? 'Second Class Upper' : c >= 2.4 ? 'Second Class Lower' : c >= 1.5 ? 'Third Class' : c >= 1 ? 'Pass' : 'No degree';
export const clock = h => { let H = Math.floor(h) % 24, M = Math.round((h % 1) * 60); if (M === 60) { M = 0; H = (H + 1) % 24; } return String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0'); };

export function freshState(acct, startId) {
  const st = STARTS.find(x => x.id === startId) || STARTS[1];
  const s = {
    v: 3, start: st.id, level: acct.level || 100, sem: 1, day: 1, hour: 7, semStart: null, dayShift: 0, lastDay: null, lastTick: 0, missed: [], loc: 'room', bld: null, outfit: 'corporate',
    energy: 85, food: 70, vibes: 60, spirit: 55, hygiene: 90, clothes: 90, bladder: 10, money: st.allow, know: 8, rep: 5, code: ['CSC', 'SEN', 'CYB'].includes(acct.dept) ? 8 : 2, hustle: 5, dance: 0, charm: 0, sport: 0, lead: 0, disc: 100, stock: 0, phone: false, sick: false, fyp: 0,
    att: 0, held: 0, lecToday: 0, test: null, exam: [], barred: [], barCalc: false, expo: false, siwes: 0, siwesDay: 0, tu: 0, tq: 0, hist: [],
    pals: { tobi: 20, ada: 10, kemi: 5, femi: 10, zara: 5 }, log: [], ach: [], lecDone: [], xp: 0, chal: null, wchal: null, streak: { last: '', n: 0 }, inv: { soap: 3, det: 2, garri: 0, cereal: 0, noodles: 0, biscuit: 0 }, rehDay: 0, curWarn: 0, flags: {}, callWeek: '', dean: '', counsel: '', copyDay: 0,
    off: [], sdc: null, sdcCount: 0, svcLeft: 0, svcDue: 0, perfWeek: '',
    nepa: false, noWater: false, noLec: false, chapelToday: false, curfewHit: false, loan: null, biz: null, done: false, walkAcc: 0, bank: 0, tx: [], smellDay: 0, clothDay: 0
  };
  Object.assign(s, st.mods);
  { const ms = Date.now(), g = gameMs(ms), n = dayNum(g); s.semStart = n - rdow(n); s.lastDay = n; s.lastTick = ms; s.day = rdow(n) + 1; s.hour = hourOf(g); s.clk = SPEED; s.onl = []; }
  return s;
}

export function createSim(acct, S, hk) {
  const fac = DEPTS[acct.dept]?.f;
  // older saves (before the bathroom update) get sensible values for the new needs
  for (const k of ['dance', 'charm', 'sport', 'lead']) if (S[k] == null) S[k] = 0; if (!S.off) Object.assign(S, { off: [], sdc: null, sdcCount: 0, svcLeft: 0, svcDue: 0 });
  if (!S.missed) S.missed = [];
  if (!S.lecDone) Object.assign(S, { lecDone: [], xp: 0, chal: null, wchal: null, streak: { last: '', n: 0 }, inv: { soap: 3, det: 2, garri: 0, cereal: 0, noodles: 0, biscuit: 0 }, rehDay: 0, curWarn: 0 });
  if (S.hygiene == null) S.hygiene = 80; if (S.clothes == null) S.clothes = 80; if (S.bladder == null) S.bladder = 15; for (const k of ['code', 'hustle', 'dance', 'charm', 'sport', 'lead', 'photo']) if (!(S[k] >= 0)) S[k] = 0;
  // the old in-game Campus Bank was replaced by the DU Wallet: give any old savings back as cash
  if (S.bank > 0) { S.money += S.bank; (S.log = S.log || []).unshift({ w: 'Update', t: `Your old Campus Bank savings (₦${Math.round(S.bank).toLocaleString('en-NG')}) were moved to your cash.`, k: 'good' }); S.bank = 0; }
  const nowMs = () => hk.now ? hk.now() : Date.now();
  const gNow = () => gameMs(nowMs());
  if (S.semStart == null || S.clk !== SPEED) { // older saves used another clock: keep their week, line it up with the shared campus calendar
    const n = dayNum(gNow()); S.semStart = n - rdow(n) - (Math.max(1, Math.ceil((S.day || 1) / 7)) - 1) * 7; S.dayShift = 0; S.lastDay = n; S.lastTick = nowMs(); S.missed = []; S.clk = SPEED;
  }
  if (!S.onl) S.onl = [];
  const computeDay = (n = dayNum(gNow())) => { S.day = Math.max(1, n - S.semStart + 1 + (S.dayShift || 0)); };
  computeDay(); S.hour = hourOf(gNow());
  const week = () => Math.ceil(S.day / 7), dow = () => (S.day - 1) % 7;
  const semKey = () => S.level + '-' + S.sem, wkKey = () => semKey() + '-' + week();
  const isSiwes = () => S.level === 300 && S.sem === 2, spill = () => S.sem === 3;
  const lectureDay = () => !isSiwes() && !spill() && S.day <= 21 && dow() <= 4;
  const testDay = () => S.day >= 12 && S.day <= 14 && !isSiwes() && !spill();
  const examDay = () => S.day >= 22 && !isSiwes() && !spill();
  const examOpen = () => [0, 1, 2, 3].filter(i => S.day >= 22 + i && S.exam[i] == null);
  const svc = () => (dow() === 4 && S.hour >= 11.5 && S.hour <= 13.4) || (dow() === 6 && S.hour >= 7.5 && S.hour <= 10.25);
  const svcEnd = () => dow() === 4 ? 13.5 : 10.5;
  const allow = () => (STARTS.find(s => s.id === S.start) || STARTS[1]).allow;
  const realWeek = () => Math.floor((Date.now() + 3600e3 - 4 * 864e5) / (7 * 864e5)); // real Lagos weeks, Monday to Sunday
  const gigLeft = () => 3 - (S.gigs?.w === realWeek() ? S.gigs.n : 0);
  const attRate = () => S.held ? Math.min(1, S.att / S.held) : 1;
  const cgNum = () => S.tu ? S.tq / S.tu : 0;
  const cg = () => S.tu ? cgNum().toFixed(2) : '—';
  const txLog = (t, a, bank) => { S.tx = S.tx || []; S.tx.unshift({ t, a, b: !!bank, w: `Wk${week()} ${DAYS[dow()]}` }); if (S.tx.length > 60) S.tx.length = 60; };
  function deposit(n) { n = Math.floor(n); if (!(n > 0) || n > S.money) return 'You do not have that much cash.'; S.money -= n; S.bank = (S.bank || 0) + n; txLog('Saved to Campus Bank', -n); return ''; }
  function withdraw(n) { n = Math.floor(n); if (!(n > 0) || n > (S.bank || 0)) return 'Not enough in your savings.'; S.bank -= n; S.money += n; txLog('Withdrew from savings', n); return ''; }
  const stamp = () => `Wk${week()} ${DAYS[dow()]} ${clock(S.hour)}`;
  const note = (t, k = '') => { S.log.unshift({ w: stamp(), t, k }); if (S.log.length > 40) S.log.length = 40; if (k) hk.toast(t, k); };
  const award = id => { if (!S.ach.includes(id)) { S.ach.push(id); hk.toast('Achievement: ' + ACH[id], 'ach'); } };
  const tidy = () => { for (const k of ['energy', 'food', 'vibes', 'spirit', 'hygiene', 'clothes', 'bladder', 'know', 'rep', 'code', 'hustle', 'fyp', 'dance', 'charm', 'sport', 'lead']) S[k] = clamp(S[k]); S.disc = Math.min(100, S.disc); for (const k in S.pals) S.pals[k] = clamp(S.pals[k]); S.money = Math.round(S.money); };
  function phase() { if (spill()) return 'Spill-over'; if (isSiwes()) return 'SIWES placement'; if (S.day >= 22) return 'Exams'; if (testDay()) return 'Test day'; if (S.day >= 15) return 'Lectures, exams soon'; return 'Lectures'; }
  function courses() {
    if (spill()) return [];
    if (isSiwes()) return [{ c: 'SIW 399', t: 'SIWES Industrial Training', u: 6 }];
    const d = DEPTS[acct.dept], L = S.level / 100;
    return [0, 1, 2, 3].map(i => { const idx = (L - 1) * 4 + (S.sem - 1) * 2 + i; return { c: `${acct.dept} ${L}${String(S.sem === 1 ? i * 2 + 1 : i * 2 + 2).padStart(2, '0')}`, t: d.c[(idx * 2 + i) % d.c.length], u: 3 }; });
  }
  const inMyFaculty = () => S.loc === 'lecture' && hk.bldFac() === fac;
  // today's classes: [{ j, s (start hour), e (end hour), c (course) }]
  const todayClasses = () => lectureDay() && !S.noLec ? TT[dow()].map(([st, i], j) => ({ j, s: st, e: st + 2, c: courses()[i] })) : [];
  const nextClass = () => todayClasses().find(x => !S.lecDone.includes(x.j) && S.hour < x.s + 0.5) || null;
  function lecReq(cur) {
    if (!inMyFaculty()) return `Your lectures hold at the ${FACULTIES[fac].n}.`;
    if (spill()) return 'Spill-over semester. No lectures, just your project.';
    if (isSiwes()) return 'You are on SIWES. Report to the ICT Centre.';
    if (S.day > 21) return 'Lectures are over. It is exam week.';
    if (dow() > 4) return 'No lectures on weekends.';
    if (S.noLec) return 'The lecturer did not show up today.';
    if (!cur) return "No more classes today. Check tomorrow's timetable in your Portal.";
    if (S.hour < cur.s - 0.1) return `${cur.c.c} starts at ${clock(cur.s)}. The lecturer is not in yet.`;
    if (S.hour > cur.s + 0.5) return `You missed ${cur.c.c}. It started at ${clock(cur.s)}.`;
    if (S.outfit !== 'corporate') return 'Corporate dress only in lectures. Change in your hostel wardrobe.';
    return '';
  }
  function attend(cur) {
    const late = S.hourStart - cur.s; // when you walked in
    S.lecDone.push(cur.j); S.att = Math.min(30, S.att + 1); S.lecToday++; award('lecture'); track('lecture');
    if (hk.quiz && S.popDay !== S.day && Math.random() < 0.35) { S.popDay = S.day; setTimeout(() => hk.quiz({ kind: 'pop', n: 3, course: cur.c.c }), 900); } // a surprise test, at most once a day
    if (late > 0.25) { S.rep -= 1; S.disc -= 1; note(`You walked into ${cur.c.c} ${Math.round(late * 60)} minutes late. The lecturer stopped and stared. Rep −1.`, 'bad'); }
    else if (late <= 0) track('early');
  }
  // Inter-department matches follow the game clock: football 4pm, basketball 6pm, Monday to Saturday.
  function watchAct(kind, spot) {
    const m = hk.match(kind); if (!m) return { l: `Watch the ${kind} match`, h: 1, spot, pose: 'sit', req: () => 'No match scheduled.' };
    const mine = m.a === acct.dept || m.b === acct.dept, soon = !m.live && m.startH > S.hour && m.startH - S.hour <= 0.5;
    const h = m.live ? Math.max(0.25, Math.min(1.5, m.endH - S.hour)) : soon ? m.endH - S.hour : 1;
    return { id: 'watch-' + kind, live: kind, secs: 20, g: 'Live match', l: m.live ? `Watch ${m.a} vs ${m.b} live` : soon ? `Take a seat for ${m.a} vs ${m.b}` : `Watch the ${kind} match`, h, spot, pose: 'sit', hot: m.live || soon,
      tag: m.live ? `${m.a} ${m.score[0]} – ${m.score[1]} ${m.b} · ${m.clock} · watch to the end (${mins(h)})${mine ? ' · Your department is playing!' : ''}` : soon ? `Kick-off in ${mins(m.startH - S.hour)}. Grab a good seat.${mine ? ' Your department is playing!' : ''}` : `Next: ${m.an} vs ${m.bn}, ${m.when}.`,
      req: () => m.live || soon ? '' : `No ${kind} match right now. Next: ${m.when}.`,
      e: { vibes: mine ? 18 : 12, rep: 1, charm: 0.8, femi: 2 }, run: () => { feel('match', 'Match Day Vibes', 'The stands screamed GOAAAL together.', mine ? 14 : 10, 4); const n = hk.match(kind, S.hour - 0.01); if (n.final || !n.live) note(`Full time: ${n.a} ${n.score[0]} – ${n.score[1]} ${n.b}.`, 'good'); else note(`${n.a} ${n.score[0]} – ${n.score[1]} ${n.b} at ${n.clock}.`); } };
  }
  // Activities done together with another player (see main.js): rewards for everyone who took part.
  function together(act, res) {
    const before = {}; SNAP.forEach(k => before[k] = S[k]);
    const E = { ball: { vibes: 18, sport: 4, charm: 1, energy: -14, food: -5, hygiene: -15 }, dance: { vibes: 14, dance: 4, charm: 1.5, energy: -6 }, gist: { vibes: 14, charm: 3 }, study: { know: 5, lead: 1, vibes: 3, energy: -6 }, photo: { vibes: 12, photo: 4, charm: 1.5 }, whot: { vibes: res === 'win' ? 16 : 9, charm: 1, hustle: 0.5 }, pray: { spirit: 16, vibes: 6, lead: 0.5 }, cook: { food: 30, vibes: 10, hustle: 0.5, energy: -3 } }[act] || { vibes: 8 };
    applyE(E);
    feel('tog', { ball: 'Match Day Vibes', dance: 'Dance Floor', gist: 'Good Gist', study: 'Study Buddy', photo: 'Photoshoot', whot: res === 'win' ? 'Whot Champion' : 'Card Game', pray: 'Prayer Partners', cook: 'Shared Pot' }[act] || 'Together', 'You did it with another student.', (act === 'ball' || act === 'whot') && res === 'win' ? 14 : 9, 4);
    if ((act === 'ball' || act === 'whot') && res === 'win') { S.rep += 3; S.vibes += 5; track('win'); } if (act === 'photo') track('photo'); if (act === 'ball' && res === 'lose') S.vibes -= 3;
    track('together'); if (act === 'ball') track('sport'); if (act === 'dance') track('dance'); gainXP(40);
    tidy(); levelUps(before);
    const d = {}; SNAP.forEach(k => { const v = S[k] - before[k]; if (Math.abs(v) >= 0.5) d[k] = v; }); return d;
  }
  const ACTS = {
    room: () => [
      { id: 'sleep', l: 'Sleep', fill: { k: 'energy', to: 100, rate: 7 }, h: 8, spot: 'bed', pose: 'sleep', hot: S.hour >= 21 || S.hour < 5, tag: 'Sleep until your energy is full. At night (9pm to 6am).', req: () => !hk.ownRoom() ? 'Sleep in your own room.' : S.hour >= 6 && S.hour < 21 ? 'It is daytime. Take a nap instead.' : S.energy >= 96 ? 'You are not tired.' : '', run: () => sleep() },
      { id: 'nap', l: 'Take a nap', fill: { k: 'energy', to: 100, rate: 3.5 }, h: 1.5, spot: 'bed', pose: 'sleep', tag: 'Rest until your energy is full', req: () => S.energy >= 96 ? 'You are not tired.' : '', e: { food: -2 } },
      { l: 'Read at your desk', h: 1.5, spot: 'desk', pose: 'study', tag: S.nepa ? '+Knowledge, half as useful: no light today' : '+Knowledge', e: { know: S.nepa ? 2 : 4, energy: -6, vibes: -3 } },
      { l: 'Gist with your roommates', h: 0.75, spot: 'mates', pose: 'dance', tag: hk.mates() ? `+Vibes. ${hk.mates()} roommate${hk.mates() > 1 ? 's' : ''} here: bonus!` : '+Vibes. Better when roommates are online.', e: { vibes: 12 + hk.mates() * 6, charm: 1.5 }, run: () => { if (hk.mates()) award('mates'); } },
      { id: 'outfit', l: 'Change outfit', h: 0.1, spot: 'wardrobe', pose: 'idle', tag: `Wearing: ${S.outfit}. Corporate for lectures.`, req: () => hk.ownRoom() ? '' : 'Your wardrobe is in your own room.', run: () => hk.outfit() },
      { l: 'Cook noodles on a hidden stove', h: 0.4, spot: 'desk', pose: 'idle', cost: S.inv.noodles > 0 ? 0 : 800, use: S.inv.noodles > 0 ? 'noodles' : '', tag: S.inv.noodles > 0 ? `+Food. Uses your noodles (${S.inv.noodles} left). Cooking in the hall is banned.` : '+Food. Cooking in the hall is banned.', e: { food: 32 }, run: () => { if (Math.random() < 0.18) { S.disc -= 8; note('The porter smelt the noodles. Stove seized. Discipline −8.', 'bad'); offence('Cooking in the hostel', 1); } } },
      { l: 'Scroll on your hidden phone', h: 0.5, spot: 'bed', pose: 'sit', tag: '+Big vibes. Risky.', req: () => S.phone ? '' : "You don't have a phone on campus.", e: { vibes: 18 }, run: () => { if (Math.random() < 0.1) confiscate('A hall warden walked in while you were scrolling.'); } },
      { id: 'bath', k: 'bath', g: 'Bathroom', l: 'Take your bath', h: 0.3, spot: 'bath', pose: 'bath', hot: S.hygiene < 35, cost: S.noWater ? 300 : 0, use: S.inv.soap > 0 ? 'soap' : '', tag: (S.noWater ? 'No water today: 3 sachets of pure water (₦300). ' : '') + (S.inv.soap > 0 ? `+Hygiene. Soap left: ${S.inv.soap}.` : 'No soap! Just a rinse. Buy soap at New Breed Supermarket.'), fill: { k: 'hygiene', to: S.inv.soap > 0 ? (S.noWater ? 80 : 100) : 60, rate: 10 }, req: () => S.hygiene >= (S.inv.soap > 0 ? 97 : 58) ? 'You are already clean.' : '', e: { vibes: 4, energy: 3 } },
      { id: 'toilet', g: 'Bathroom', l: 'Use the toilet', h: 0.1, spot: 'wc', pose: 'sit', hot: S.bladder > 70, tag: S.bladder > 70 ? 'You really need to go.' : 'Quick relief', fill: { k: 'bladder', to: 0, rate: 30 }, req: () => S.bladder < 15 ? "You don't need to go right now." : '', e: { vibes: 3 } },
      { id: 'wash', k: 'wash', g: 'Bathroom', l: 'Wash your clothes', h: 0.75, spot: 'basin', pose: 'wash', cost: S.inv.det > 0 ? 0 : 400, use: S.inv.det > 0 ? 'det' : '', hot: S.clothes < 30, tag: S.noWater ? 'No water today. Try tomorrow.' : S.inv.det > 0 ? `+Clean clothes. Uses your detergent (${S.inv.det} left).` : `+Clean clothes. No detergent: buy a sachet from a hall mate (₦400). Clothes at ${Math.round(S.clothes)}%.`, req: () => S.noWater ? 'There is no water today.' : S.clothes > 90 ? 'Your clothes are already clean.' : '', e: { clothes: 75, energy: -8 } },
      ...[['garri', 'Soak garri', { food: 24, vibes: 1 }], ['cereal', 'Cornflakes and milk', { food: 22, vibes: 4 }], ['biscuit', 'Biscuits and juice', { food: 10, vibes: 3 }]].filter(([k]) => S.inv[k] > 0).map(([k, l, e]) => ({ k: 'eat', g: 'Your food', l, h: 0.2, spot: 'desk', pose: 'sit', use: k, tag: `From your locker: ${S.inv[k]} left`, e })),
      { g: 'Fun', l: 'Dance to music with your roommates', h: 0.5, spot: 'mates', pose: 'dance', tag: `+Dancing, +Vibes. Dancing level ${lvl(S.dance)}.`, req: () => S.energy < 15 ? 'Too tired to dance.' : '', e: { vibes: 10 + hk.mates() * 3, dance: 2.5, energy: -5 } },
      { g: 'Hustle', l: 'Wash a senior\'s clothes', h: 1.5, spot: 'basin', pose: 'wash', earn: 2000, hus: 1, tag: 'Earn ₦2,000. Hard work, but money is money.', req: () => S.noWater ? 'There is no water today.' : S.energy < 25 ? 'Too tired.' : '', e: { money: 2000, energy: -16, hygiene: -10, hustle: 2 } }
    ],
    lobby: () => [
      ...(hk.visit?.() ? [{ id: 'visit', l: `Go up to ${hk.visit().host}'s room (${hk.visit().room})`, h: 0, spot: 'rooms', hot: true, tag: 'You were invited. The invite lasts 30 minutes.', run: () => hk.goVisit() }] : []),
      { id: 'myroom', l: 'Go up to your room', h: 0, spot: 'rooms', tag: hk.inMyHall() ? `Room ${acct.room}` : 'Only residents can go past the porter.', req: () => hk.inMyHall() ? '' : 'Visitors stay in the common room.', run: () => hk.goRoom() },
      { l: 'Watch TV in the common room', h: 1, spot: 'tv', pose: 'sit', tag: '+Vibes', e: { vibes: 13, energy: -2 } },
      { l: 'Sell snacks in the common room', h: 1.5, hus: 1, spot: 'sell', pose: 'wave', tag: `From your stock: ${S.stock} packs`, req: () => S.stock <= 0 ? 'No stock. Buy snacks at the Gate Shops.' : '', e: { energy: -5, charm: 0.6 }, run: () => { const n = Math.min(S.stock, 2 + Math.floor(S.hustle / 18) + (Math.random() < 0.5 ? 1 : 0)), pr = 900 + Math.round(S.hustle * 8 / 50) * 50; S.stock -= n; S.money += n * pr; S.hustle += 3; note(`Sold ${n} packs at ${naira(pr)} each.`, 'good'); } },
      { g: 'Hustle', l: acct.gender === 'F' ? 'Braid hair for hall mates' : 'Barb hair for hall mates', h: 1.5, spot: 'sell', pose: 'study', earn: '2,500+', hus: 1, tag: `Needs Hustle level 2. You are level ${lvl(S.hustle)}.`, req: () => S.hustle < 20 ? 'You need Hustle level 2. Sell snacks or do POS first.' : '', e: { energy: -10, charm: 1 }, run: () => { const pay = 2500 + Math.round(S.hustle * 25 / 500) * 500; S.money += pay; S.hustle += 2; S.rep += 1; note(`Your client paid ${naira(pay)}. They will tell their friends.`, 'good'); } },
      { g: 'Fun', l: 'Practise dance moves in the common room', h: 0.75, spot: 'tv', pose: 'dance', tag: `+Dancing. You are level ${lvl(S.dance)}.`, req: () => S.energy < 20 ? 'Too tired to dance.' : '', e: { dance: 3.5, vibes: 6, energy: -8, hygiene: -6 } },
      { g: 'Risky', l: 'Sneak some of Tobi\'s food', h: 0.2, spot: 'sell', pose: 'idle', game: 'tobi', tag: 'A challenge: time it right or get caught. Costs friendship if he sees you.', req: () => S.food > 70 ? 'You are not hungry.' : S.sneakDay === S.day ? 'Tobi is watching his food today.' : '' },
      { l: 'Beg Tobi for some of his food', h: 0.2, spot: 'sell', pose: 'idle', tag: '+Food. Costs friendship.', req: () => S.pals.tobi < 15 ? 'Tobi is tired of feeding you.' : S.food > 40 ? 'You are not that hungry.' : '', e: { food: 22, tobi: -5 } }
    ],
    lecture: () => {
      const a = [];
      if (examDay() && inMyFaculty()) for (const i of examOpen()) { const c = courses()[i]; a.push({ l: `Write ${c.c} exam`, secs: 20, h: 3, spot: 'exam', pose: 'study', hot: 1, tag: `${c.t}. Exam hall open 8am to 8pm. Write it within 3 days.`, req: () => S.exam[i] != null ? 'Done. Pray for the best.' : S.hour < 8 ? 'The exam hall opens at 8am.' : S.hour > 20 ? 'The exam hall is closed for today. Come back tomorrow from 8am.' : S.outfit !== 'corporate' ? 'Corporate dress only in the exam hall.' : '', run: () => writeExam(i) }); }
      if (testDay() && inMyFaculty() && S.test == null) a.push({ l: 'Write the mid-semester test', secs: 16, h: 2, spot: 'exam', pose: 'study', hot: 1, tag: 'Counts for 30% of every course. Friday to Sunday of week 2, 8am to 8pm.', req: () => S.test != null ? 'Already written.' : S.hour < 8 ? 'The test hall opens at 8am.' : S.hour > 20 ? 'Closed for today. Come back tomorrow from 8am.' : '', run: writeTest });
      const cur = inMyFaculty() ? nextClass() : null;
      if (cur) {
        const late = S.hour - cur.s, wait = -late;
        const tg = wait > 0 ? `${cur.c.t}. Starts in ${mins(wait)}. Come back when the lecturer is in.` : late > 0.25 ? `${cur.c.t}. Class started ${Math.round(late * 60)} min ago. You will be marked late.` : `${cur.c.t}. Class is on now.`;
        a.push({ k: 'lecture', secs: 14, l: `Attend ${cur.c.c} (${clock(cur.s)} to ${clock(cur.e)})`, h: 2, spot: 'seat', pose: 'study', hot: S.hour >= cur.s - 1, tag: tg, req: () => lecReq(cur), e: { know: 4, energy: -6, food: -2 }, run: () => attend(cur) });
        a.push({ k: 'lecture', secs: 16, l: `Sit in front and ask questions (${cur.c.c})`, h: 2, spot: 'front', pose: 'study', tag: 'More knowledge, +Rep. ' + tg, req: () => lecReq(cur) || (S.energy < 25 ? 'Too tired to be active.' : ''), e: { know: 5.5, rep: 2, charm: 1, lead: 1, energy: -9, food: -2 }, run: () => { track('front'); attend(cur); } });
      } else a.push({ l: 'Attend lecture', h: 2, spot: 'seat', pose: 'study', tag: '+Knowledge, counts for attendance', req: () => lecReq(null) });
      if (!inMyFaculty()) a.push({ l: 'Hang out in the faculty lobby', h: 0.5, spot: 'ada', pose: 'idle', tag: 'Meet students from other departments. +Vibes, +Charisma', req: () => S.hour < 7 || S.hour > 20 ? 'The building is locked.' : '', e: { vibes: 5, charm: 1.5, energy: -2 } });
      a.push({ l: 'Study in an empty classroom', h: 1, spot: 'seat', pose: 'study', tag: 'Quiet place to read. +Knowledge', req: () => S.hour < 7 || S.hour > 20 ? 'The building is locked.' : nextClass() && inMyFaculty() && S.hour >= nextClass().s - 0.1 && S.hour < nextClass().e ? 'A class is on. Attend it instead.' : S.energy < 15 ? 'Too tired to study.' : '', e: { know: 3, energy: -6, vibes: -2 } });
      a.push({ l: 'Read the notice board', h: 0.1, spot: 'front', pose: 'idle', tag: 'News, deadlines and tips', run: () => note(pick(['Notice: the mid-semester test is on days 12 to 14. Prepare early.', 'Notice: exams start on day 22. You need 75% attendance to sit them.', 'Notice: SRC elections are coming. Vote on your Pad.', 'Notice: chapel is compulsory every Friday, 12pm to 1:30pm.', 'Notice: curfew is 10pm. Security patrols after that.', 'Notice: the library is open late during exams.']), 'good') });
      a.push({ l: 'Help Ada collect assignments', h: 0.5, spot: 'ada', pose: 'idle', tag: '+Rep, closer to Ada', req: () => inMyFaculty() && lectureDay() ? '' : 'Only on lecture days, in your faculty.', e: { rep: 3, ada: 6, vibes: -2, lead: 3 } });
      return a;
    },
    library: () => [
      { l: 'Read course notes, then take a reading test', secs: 3, h: 0.75, spot: 'study', pose: 'study', hot: readsLeft() > 0 && !(S.qz && S.qz.d === S.day), tag: `Read a short note, then answer 4 questions on it. Knowledge and XP for every right answer. ${readsLeft()} of 3 left today.`, req: () => readsLeft() <= 0 ? 'You have taken 3 reading tests today. Rest your brain and come back tomorrow.' : S.energy < 15 ? 'Too tired to read. Rest first.' : '', e: { energy: -4 }, run: () => hk.quiz && hk.quiz({ kind: 'read', n: 4 }) },
      { l: 'Study alone', h: 1.5, spot: 'study', pose: 'study', tag: '+Knowledge', e: { know: 6, energy: -10, vibes: -4 } },
      { l: 'Group study with Zara', h: 1.5, spot: 'group', pose: 'study', tag: '+Knowledge, +Vibes', e: { know: 4.5, vibes: 5, zara: 6, energy: -8 } },
      { l: 'Photocopy handouts', h: 0.2, spot: 'copy', pose: 'idle', cost: 600, tag: '+Knowledge, once a day', req: () => S.copyDay === S.day ? "You already have today's handouts." : '', e: { know: 3 }, run: () => S.copyDay = S.day },
      { l: 'Tutor junior students', h: 1.5, earn: 3500, hus: 1, spot: 'tutor', pose: 'study', tag: 'Earn money, +Rep. Needs knowledge 45+', req: () => S.know < 45 ? 'You need knowledge 45+ to teach.' : '', e: { money: 3500, rep: 3, energy: -9, lead: 2, charm: 1 } },
      { l: 'Work on final year project', h: 2, spot: 'fyp', pose: 'study', tag: `Project ${Math.round(S.fyp)}% done`, req: () => S.level < 400 ? 'Only in final year.' : S.fyp >= 100 ? 'Project complete. Ready for defence.' : '', e: { energy: -14, vibes: -3 }, run: () => { S.fyp += 6 + S.code / 12 + S.know / 30; } }
    ],
    chapel: () => [
      { k: 'chapel', secs: 14, l: dow() === 4 ? 'Attend compulsory chapel (12pm to 1:30pm)' : 'Attend chapel service', h: 1.5, spot: 'service', pose: 'sit', hot: svc() && !S.chapelToday, tag: 'Friday 12pm to 1:30pm is compulsory: missing it costs discipline. Sunday 8am service is optional.', req: () => svc() ? (S.chapelToday ? 'You already attended today.' : '') : dow() === 4 && S.hour < 11.5 ? 'Chapel starts at 12pm. Doors open at 11:30.' : 'No service right now. Compulsory chapel is Friday 12pm to 1:30pm.', e: { spirit: 20, vibes: 4, disc: 2 }, run: () => { const late = dow() === 4 && S.hourStart > 12.25; S.chapelToday = true; feel('chapel', 'Blessed', 'Chapel lifted your spirit.', 8, 6); if (S.start === 'pk') S.rep += 3; if (late) { S.disc -= 2; note('You came in late to chapel. The chaplain saw you. Discipline −2.', 'bad'); } } },
      { l: 'Choir practice', h: 1.5, spot: 'choir', pose: 'dance', tag: '+Spirit, +Rep, closer to Kemi', req: () => S.hour < 16 || S.hour > 19 ? 'Practice is from 4pm to 7pm.' : '', e: { spirit: 10, rep: 3, kemi: 7, vibes: 6, energy: -6, charm: 1.5, dance: 1 } },
      { g: 'Dance crew', l: 'Rehearse with the DU dance crew', h: 1.5, spot: 'choir', pose: 'dance', hot: [0, 2, 4].includes(dow()) && S.hour >= 16 && S.hour <= 19, tag: `+Dancing, +Vibes. Mon, Wed and Fri, 4pm to 7pm. You are level ${lvl(S.dance)}.`, req: () => ![0, 2, 4].includes(dow()) ? 'Rehearsals are on Monday, Wednesday and Friday.' : S.hour < 16 || S.hour > 19 ? 'Rehearsal is from 4pm to 7pm.' : S.energy < 25 ? 'Too tired to dance.' : '', e: { dance: 5, vibes: 8, rep: 1, energy: -14, hygiene: -12 } },
      { g: 'Dance crew', l: 'Perform at Saturday talent night', h: 2, hus: 1, spot: 'service', pose: 'dance', earn: '₦5,000+', hot: dow() === 5 && S.hour >= 18, tag: `Needs Dancing level 3. Saturdays, 6pm to 10pm. You are level ${lvl(S.dance)}.`, req: () => lvl(S.dance) < 3 ? 'You need Dancing level 3. Rehearse with the crew first.' : dow() !== 5 ? 'Talent night is on Saturday.' : S.hour < 18 || S.hour > 22 ? 'Talent night runs from 6pm to 10pm.' : S.perfWeek === wkKey() ? 'You already performed this week.' : '', e: { rep: 5, vibes: 15, charm: 2, dance: 1.5, energy: -12 }, run: () => { S.perfWeek = wkKey(); const pay = 3000 + Math.round(S.dance * 40 / 500) * 500; S.money += pay; txLog('Talent night', pay); note(`The crowd went wild. You earned ${naira(pay)}.`, 'good'); } },
      { l: 'Quiet prayer', h: 0.3, spot: 'pray', pose: 'sit', tag: '+Spirit. You stay calmer in exams.', e: { spirit: 13 } },
      { l: 'See the chaplain', h: 0.5, spot: 'chaplain', pose: 'idle', tag: '+Discipline, once a week', req: () => S.counsel === wkKey() ? 'You saw the chaplain this week.' : '', e: { disc: 6, spirit: 6, vibes: 3 }, run: () => S.counsel = wkKey() }
    ],
    caf: () => [
      { l: 'Amala and ewedu', h: 0.4, spot: 'table', pose: 'sit', cost: 1800, tag: '+Food', e: { food: 42, vibes: 3 } },
      { l: 'Rice and stew', h: 0.4, spot: 'table', pose: 'sit', cost: 1500, tag: '+Food', e: { food: 36 } },
      { l: 'Jollof and chicken', h: 0.4, spot: 'table', pose: 'sit', cost: 3200, tag: '+Food, +Vibes', e: { food: 52, vibes: 7 } },
      { l: 'Indomie and egg', h: 0.3, spot: 'counter', pose: 'idle', cost: 1200, tag: '+Food, quick', e: { food: 26 } },
      { g: 'Hustle', l: 'Part-time: wash plates in the kitchen', h: 3, spot: 'counter', pose: 'wash', earn: 3000, hus: 1, tag: 'Earn ₦3,000. Evenings, 5pm to 9pm. Free food after.', req: () => S.hour < 16.5 || S.hour > 20 ? 'The kitchen shift is 5pm to 9pm.' : S.energy < 25 ? 'Too tired.' : '', e: { money: 3000, food: 25, energy: -16, hygiene: -8 } },
      { l: 'Hang out with friends', h: 1, spot: 'friends', pose: 'sit', cost: 1000, tag: '+Vibes, +Rep', e: { vibes: 16, rep: 2, charm: 2.5 }, run: () => { S.pals[pick(PALS).id] += 5; } }
    ],
    sports: () => [
      { l: 'Photo walk around campus', h: 1, spot: 'pitch', pose: 'idle', tag: `+Photography, +Vibes. You are level ${lvl(S.photo)}.`, req: () => S.hour > 19 || S.hour < 6.5 ? 'Too dark for photos.' : '', e: { photo: 5, vibes: 6, energy: -6 }, run: () => track('photo') },
      { k: 'sport', l: 'Play football', h: 1.5, spot: 'pitch', pose: 'kick', move: 7, tag: '+Vibes, +Rep. Run around the pitch with the boys.', req: () => S.hour > 19 ? 'Too dark to play.' : S.energy < 25 ? 'Too tired.' : '', e: { vibes: 20, rep: 3, tobi: 5, sport: 3.5, energy: -22, food: -8, hygiene: -25, clothes: -15 } },
      { k: 'sport', l: 'Morning jog round the track', h: 0.5, spot: 'track', pose: 'run', move: 12, tag: '+Vibes, +Energy later. Before 9am.', req: () => S.hour > 9 ? 'Jogging is before 9am.' : '', e: { vibes: 11, sport: 1.5, energy: -6, hygiene: -15 } },
      { k: 'sport', l: 'Exercise on the field', h: 0.75, spot: 'pitch', pose: 'dance', tag: '+Vibes, +Spirit', req: () => S.energy < 20 ? 'Too tired.' : '', e: { vibes: 9, spirit: 3, sport: 2, energy: -15, food: -4, hygiene: -12 } },
      watchAct('football', 'stands'),
      { l: 'Sit in the stands and catch some air', h: 0.25, spot: 'stands', pose: 'sit', tag: '+Vibes. Quiet time on the bleachers.', e: { vibes: 6, energy: 2 } }
    ],
    ict: () => [
      ...(isSiwes() ? [{ l: 'Work your SIWES shift', h: 5, spot: 'siwes', pose: 'study', hot: S.siwesDay !== S.day && dow() < 5, earn: 4000, tag: `Shifts done: ${S.siwes}. Graded at semester end.`, req: () => dow() > 4 ? 'No shifts on weekends.' : S.hour < 7.5 || S.hour > 11 ? 'Shifts start between 8am and 11am.' : S.siwesDay === S.day ? 'Shift done for today.' : '', e: { money: 4000, code: 4, energy: -20, food: -6 }, run: () => { S.siwes++; S.siwesDay = S.day; } }] : []),
      { g: 'Classes', l: 'Software class: build an app', h: 1.5, spot: 'code', pose: 'study', cost: 500, hot: [1, 3].includes(dow()) && S.hour >= 16 && S.hour < 18, tag: `Tue and Thu, 4pm to 6pm. +Tech fast. You are level ${lvl(S.code)}.`, req: () => ![1, 3].includes(dow()) || S.hour < 16 || S.hour >= 18 ? 'Software class is Tue and Thu, 4pm to 6pm.' : S.techDay === S.day ? 'You already had a tech class today.' : S.energy < 20 ? 'Too tired to code.' : '', e: { code: 10, know: 1, energy: -10 }, run: () => { S.techDay = S.day; track('techclass'); } },
      { g: 'Classes', l: 'Ethical hacking class', h: 1.5, spot: 'gig', pose: 'study', cost: 800, hot: [2, 4].includes(dow()) && S.hour >= 17 && S.hour < 19, tag: `Wed and Fri, 5pm to 7pm. Needs Tech level 2. Unlocks the hacking challenge.`, req: () => ![2, 4].includes(dow()) || S.hour < 17 || S.hour >= 19 ? 'Hacking class is Wed and Fri, 5pm to 7pm.' : S.code < 20 ? 'You need Tech level 2.' : S.techDay === S.day ? 'You already had a tech class today.' : '', e: { code: 11, energy: -10 }, run: () => { S.techDay = S.day; S.hacker = true; track('techclass'); } },
      { g: 'Classes', l: 'Photography class', h: 1, spot: 'movies', pose: 'study', cost: 300, hot: [0, 5].includes(dow()) && S.hour >= 15 && S.hour < 17, tag: `Mon and Sat, 3pm to 5pm. +Photography. You are level ${lvl(S.photo)}.`, req: () => ![0, 5].includes(dow()) || S.hour < 15 || S.hour >= 17 ? 'Photography class is Mon and Sat, 3pm to 5pm.' : S.photoClass === S.day ? 'You already had photography class today.' : '', e: { photo: 10, vibes: 3, energy: -5 }, run: () => { S.photoClass = S.day; track('techclass'); } },
      { g: 'Challenge', l: 'Hacking challenge: capture the flag', h: 0.5, spot: 'gig', pose: 'study', game: 'ctf', hot: !!S.hacker && S.ctfDay !== S.day, tag: 'Break 3 firewalls on the practice server. Win ₦3,000. Once a day.', req: () => !S.hacker ? 'Take an ethical hacking class first.' : S.ctfDay === S.day ? 'The practice server resets tomorrow.' : '' },
      { l: 'Learn to code', h: 1.5, spot: 'code', pose: 'study', tag: `+Tech. You are level ${lvl(S.code)}.`, e: { code: 6, energy: -10, vibes: -2 } },
      { l: 'Freelance web gig', h: 2.5, spot: 'gig', pose: 'study', earn: '5,000+', hus: 1, gig: 1, tag: `Needs Tech level 3. Up to 3 gigs a week (${gigLeft()} left this week). You are level ${lvl(S.code)}.`, req: () => S.code < 30 ? 'You need Tech level 3. Learn to code first.' : gigLeft() <= 0 ? 'Clients only send 3 gigs a week. New ones on Monday.' : S.energy < 25 ? 'Too tired to code.' : '', e: { energy: -15 }, run: () => { const pay = Math.min(8000, 5000 + lvl(S.code) * 300); S.money += pay; txLog('Freelance web gig', pay); S.code += 1; const w = realWeek(); S.gigs = S.gigs?.w === w ? { w, n: S.gigs.n + 1 } : { w, n: 1 }; note(`A client paid ${naira(pay)} for a landing page. ${gigLeft()} gig${gigLeft() === 1 ? '' : 's'} left this week.`, 'good'); } },
      { l: 'Download movies on the Wi-Fi', h: 0.75, spot: 'movies', pose: 'study', tag: '+Vibes', e: { vibes: 12, energy: -3 } }
    ],
    admin: () => [
      { l: 'Call home from the Records phone', h: 0.25, spot: 'records', pose: 'idle', tag: 'Once a week. Results vary.', req: () => S.callWeek === wkKey() ? 'You already called this week.' : '', run: callHome },
      { l: 'Student assistant shift at the Bursary', h: 3, spot: 'bursary', pose: 'idle', earn: 4500, hus: 1, tag: 'Weekdays, 8am to 3pm. +Discipline', req: () => dow() > 4 ? 'Offices are closed on weekends.' : S.hour < 7.5 || S.hour > 14.5 ? 'Office hours are 8am to 3pm.' : '', e: { money: 4500, disc: 2, energy: -12 } },
      { l: "Write an undertaking for the Dean", h: 0.5, spot: 'dean', pose: 'idle', tag: '+15 Discipline, once a semester', req: () => S.disc >= 70 ? 'Your record is clean enough.' : S.dean === semKey() ? 'Already done this semester.' : '', e: { disc: 15, vibes: -6 }, run: () => S.dean = semKey() },
      { id: 'sdc', g: 'SDC', l: 'Appear before the SDC', h: 1, spot: 'dean', pose: 'idle', hot: !!S.sdc, tag: S.sdc ? `Your hearing. Due by ${DAYS[(S.sdc.due - 1) % 7]}.` : 'You have no case with the SDC.', req: () => S.sdc ? '' : 'You have no case with the Student Disciplinary Committee.', run: () => hk.later(() => hearing(false)) },
      { g: 'SDC', l: 'Community service: sweep the Senate', h: 1.5, spot: 'records', pose: 'wash', hot: S.svcLeft > 0, tag: S.svcLeft ? `${S.svcLeft} session${S.svcLeft > 1 ? 's' : ''} left. Due in ${Math.max(0, S.svcDue - S.day)} days.` : 'Only if the SDC gives you community service.', req: () => S.svcLeft > 0 ? '' : 'The SDC has not given you community service.', e: { energy: -12, hygiene: -8, disc: 3, lead: 0.5 }, run: () => { S.svcLeft--; note(S.svcLeft ? `Community service done. ${S.svcLeft} to go.` : 'Community service complete. Your case is closed.', 'good'); } },
      { g: 'Leadership', l: 'Volunteer with the Student Union', h: 1.5, spot: 'records', pose: 'idle', tag: `+Leadership, +Rep. Weekdays, 8am to 4pm. You are level ${lvl(S.lead)}.`, req: () => dow() > 4 ? 'The Student Union office is closed on weekends.' : S.hour < 7.5 || S.hour > 15.5 ? 'Office hours are 8am to 4pm.' : S.energy < 20 ? 'Too tired.' : '', e: { lead: 3.5, rep: 2, disc: 1, energy: -8 } },
      { l: 'Check your transcript', h: 0.1, spot: 'records', pose: 'idle', tag: 'Every result so far', run: () => setTimeout(() => hk.transcript(), 30) }
    ],
    clinic: () => [
      { l: 'See the nurse', h: 0.5, spot: 'nurse', pose: 'idle', cost: 2000, hot: S.sick, tag: S.sick ? 'You are sick. Get treated.' : 'Check-up and vitamins', e: { energy: 12 }, run: () => { if (S.sick) { S.sick = false; note('Treated. You feel better already.', 'good'); } } },
      { l: 'Rest in the sick bay', fill: { k: 'energy', to: 100, rate: 4 }, h: 2, spot: 'rest', pose: 'sleep', tag: S.sick ? 'Free. Rest until your energy is full; it may cure you.' : 'Rest until your energy is full', e: { food: -3 }, run: () => { if (S.sick && Math.random() < 0.5) { S.sick = false; note('The rest worked. You feel better.', 'good'); } } },
      { id: 'sleep', l: 'Stay the night', fill: { k: 'energy', to: 100, rate: 7 }, h: 8, spot: 'night', pose: 'sleep', tag: 'Sleep here safely', req: () => S.hour >= 6 && S.hour < 21 ? 'Only at night.' : '', run: () => sleep() }
    ],
    court: () => [
      { k: 'sport', l: 'Play a basketball run', h: 1.5, spot: 'court', pose: 'dribble', move: 4.5, tag: '+Vibes, +Rep. Full court, five on five.', req: () => S.hour > 19.5 ? 'Too dark to play.' : S.energy < 25 ? 'Too tired.' : '', e: { vibes: 18, rep: 3, sport: 3.5, energy: -20, food: -7, hygiene: -22, clothes: -12 } },
      { k: 'sport', l: 'Shooting practice', h: 0.75, spot: 'hoop', pose: 'shoot', tag: '+Vibes. Work on your jump shot.', req: () => S.energy < 15 ? 'Too tired.' : '', e: { vibes: 9, sport: 2, energy: -8, hygiene: -10 } },
      watchAct('basketball', 'bench'),
      { l: 'Sit on the bench and rest', h: 0.25, spot: 'bench', pose: 'sit', tag: '+Vibes, +Energy', e: { vibes: 5, energy: 3 } }
    ],
    market: () => [
      { g: 'Hustle', l: 'Shoot portraits for students', h: 1.5, spot: 'sell', pose: 'idle', earn: 2500, hus: 1, tag: `Needs Photography level 2. Earn ₦2,500. You are level ${lvl(S.photo)}.`, req: () => S.photo < 20 ? 'You need Photography level 2. Take the photography class.' : S.hour > 19 ? 'Too dark for photos.' : '', e: { photo: 3, charm: 1, energy: -8 }, run: () => track('photogig') },
      { l: 'Buy snack stock (10 packs)', h: 0.2, cost: 6000, pose: 'idle', tag: `Resell in the hostel. You have ${S.stock}.`, run: () => S.stock += 10 },
      { l: 'Buy provisions', h: 0.2, cost: 4500, pose: 'idle', tag: '+Food: noodles, milk, cereal', e: { food: 38 } },
      { l: 'Fresh cut or new hairdo', h: 0.75, cost: 2500, pose: 'idle', tag: '+Vibes, +Rep', e: { vibes: 12, rep: 3 } },
      { l: 'Give your clothes to the dry cleaner', h: 0.15, cost: 1500, pose: 'idle', tag: '+Clean clothes, no stress', req: () => S.clothes > 90 ? 'Your clothes are already clean.' : '', e: { clothes: 85 } },
      { g: 'Hustle', l: 'Sell data and airtime at the POS stand', h: 2, pose: 'idle', earn: '1,500+', hus: 1, tag: `Earn from commission. Pays more as your Hustle grows (level ${lvl(S.hustle)}).`, req: () => S.hour < 8 || S.hour > 20 ? 'The stand is open 8am to 8pm.' : '', e: { energy: -6 }, run: () => { const pay = 1500 + Math.round(S.hustle * 20 / 100) * 100; S.money += pay; S.hustle += 1; note(`Commission today: ${naira(pay)}.`, 'good'); } },
      { l: "Buy a phone from Femi's guy", h: 0.25, cost: 45000, pose: 'idle', tag: 'Phones are banned. Inspections happen.', req: () => S.phone ? 'You already have one hidden.' : '', run: () => { S.phone = true; note("You now have a hidden phone. Don't get caught.", 'bad'); award('phone'); } }
    ],
    dome: () => eatery('dome', 'Cheapest food on campus.'),
    onisasun: () => eatery('onisasun', 'Rice, beans, swallow and chicken at fair prices.'),
    rehoboth: () => [...eatery('rehoboth', 'The finest food on campus, for big boys and big girls. Eating here gives +Rep.'),
      { l: 'Sit in the lounge and enjoy the AC', h: 0.5, spot: 'table', pose: 'sit', cost: 500, tag: '+Vibes. Minimum order ₦500 for a drink.', e: { vibes: 9, energy: 3 } }],
    nbs: () => [
      { k: 'shop', g: 'Shop', l: 'Pick up a basket and shop', h: 0.25, spot: 'till', pose: 'idle', order: 'nbs', tag: 'Soap, detergent, provisions, snacks to resell and more. Everything you need.' },
      { l: 'Browse the new arrivals', h: 0.2, spot: 'shelf', pose: 'idle', tag: '+Vibes. Window shopping is free.', e: { vibes: 3 } },
      { g: 'Risky', l: 'Shoplift something small', h: 0.2, spot: 'shelf', pose: 'idle', game: 'shop', tag: 'A challenge against the cameras. Get caught and it goes to the SDC.', req: () => S.liftDay === S.day ? 'Security is watching you closely today.' : '' }
    ],
    campus: () => []
  };
  function eatery(id, blurb) {
    const M = MENUS[id];
    return [{ k: 'eat', g: 'Food', l: `Order food at ${M.n}`, h: 0.4, spot: 'counter', pose: 'idle', order: id, hot: S.food < 45, tag: `${blurb} From ${naira(Math.min(...M.items.map(x => x[1])))}.` }];
  }
  // A cart from an order screen (food or shopping) becomes one action.
  function orderAct(id, cart) {
    const M = MENUS[id], e = {}, buy = {}; let cost = 0;
    for (const [i, q] of cart) { const it = M.items[i]; if (!it || !(q > 0)) continue; cost += it[1] * q; const fx = it[2];
      if (fx.inv) buy[fx.inv] = (buy[fx.inv] || 0) + fx.n * q; else if (fx.stock) buy.stock = (buy.stock || 0) + fx.stock * q; else for (const k in fx) e[k] = (e[k] || 0) + fx[k] * q; }
    const n = cart.reduce((a, [, q]) => a + q, 0), names = cart.filter(([, q]) => q > 0).map(([i, q]) => (q > 1 ? q + '× ' : '') + M.items[i][0]);
    if (M.shop) return { k: 'shop', l: `Shop at ${M.n}`, h: 0.15 + n * 0.03, spot: 'till', pose: 'idle', cost, tag: names.join(', '), e,
      run: () => { for (const k in buy) { if (k === 'stock') S.stock += buy.stock; else S.inv[k] = (S.inv[k] || 0) + buy[k]; } txLog(M.n, -cost); note(`Bought ${names.join(', ')}.`, 'good'); } };
    return { k: ['eat', id], l: `Eat at ${M.n}`, h: 0.25 + Math.min(0.35, n * 0.06), spot: 'table', pose: 'sit', cost, tag: names.join(', '), e, meal: true,
      run: () => { txLog(M.n, -cost); if (e.food >= 30) feel('meal', id === 'rehoboth' ? 'Soft Life Dinner' : id === 'dome' ? 'Belle Full' : 'Good Food', id === 'rehoboth' ? 'You ate like a big boy at Rehoboth.' : 'A proper meal. Your belle is happy.', id === 'rehoboth' ? 18 : 10, 4); if (id === 'rehoboth' && S.rehDay !== S.day) { S.rehDay = S.day; S.rep += 2; note('People saw you eating at Rehoboth. Big energy. Rep +2.', 'good'); } } };
  }
  function reqOf(a) {
    const r = a.req ? a.req() : ''; if (r) return r;
    if (a.hus && S.hdone && S.hdone._d === S.day && Object.keys(S.hdone).length > 1) return `One hustle a day. You already did "${Object.keys(S.hdone).find(k => k !== '_d')}" today. Come back tomorrow.`;
    if (a.cost && S.money < a.cost) return 'Not enough money.';
    return '';
  }
  function applyE(e) { if (!e) return; if (e.food > 15) S.bladder += e.food * 0.35; for (const k in e) { let v = e[k]; if (k === 'know' && v > 0) { if (S.energy < 25) v *= 0.55; if (S.sick) v *= 0.6; if (S.food < 15) v *= 0.75; } if (SKK.includes(k) && v > 0) v *= 1 - S[k] / 160; if (k in S.pals) S.pals[k] += v; else S[k] += v; } }
  const SNAP = ['know', 'energy', 'food', 'vibes', 'spirit', 'hygiene', 'clothes', 'money', 'rep', 'code', 'hustle', 'disc', 'fyp', 'dance', 'charm', 'sport', 'lead', 'photo'];
  function doAct(a) {
    const before = {}; SNAP.forEach(k => before[k] = S[k]);
    if (a.hus) { S.hdone = { _d: S.day }; S.hdone[a.l] = S.day; } // only one hustle a campus day, whichever it is
    if (a.id === 'myroom' || a.id === 'outfit' || a.id === 'visit') { a.run(); return null; }
    if (a.id === 'bath') feel('bath', 'Fresh and Clean', 'Nothing beats a cold bucket bath.', 6, 3);
    S.hourStart = S.hour; S.money -= a.cost || 0; if (a.use) S.inv[a.use] = Math.max(0, (S.inv[a.use] || 0) - 1); applyE(a.e); a.run && a.run(); tidy();
    trackAct(a, before);
    if (a.hus) award('hustle'); if (S.pals.kemi >= 40) award('choir'); if (S.money < 1000) award('broke');
    if (a.e?.rep > 0 && S.hygiene < 20 && S.smellDay !== S.day) { S.smellDay = S.day; S.rep -= 3; S.vibes -= 4; note('People kept their distance. You need a bath. Rep −3.', 'bad'); }
    if (a.e?.know > 0 && S.loc === 'lecture' && S.clothes < 20 && S.clothDay !== S.day) { S.clothDay = S.day; S.rep -= 2; note('Your corporate shirt is dirty and rumpled. The lecturer noticed. Rep −2.', 'bad'); }
    if (S.disc <= 0) suspend();
    levelUps(before);
    const d = {}; SNAP.forEach(k => { const v = S[k] - before[k]; if (Math.abs(v) >= (k === 'money' ? 1 : 0.5)) d[k] = v; });
    return d;
  }
  function levelUps(before) { for (const x of SKILLS) { const a = lvl(before[x.k]), b = lvl(S[x.k]); if (b > a) { note(`${x.n} is now level ${b}.`, 'ach'); track('skillup', b - a); if (b === 10) award('max'); } } }
  /* ---------- mood and feelings ---------- */
  // Feelings are short-lived boosts or downers (like "Belle full" after a good meal). Mood comes from your needs plus feelings.
  function feel(id, t, d, v, hours = 3) { S.feel = (S.feel || []).filter(f => f.id !== id && f.until > nowMs()); S.feel.push({ id, t, d, v, until: nowMs() + hours * 3600e3 / SPEED }); if (S.feel.length > 12) S.feel.shift(); }
  function feelings() {
    const out = (S.feel || []).filter(f => f.until > nowMs()).map(f => ({ t: f.t, d: f.d, v: f.v }));
    if (S.food < 25) out.push({ t: 'Hungry', d: 'Your belle is making noise. Go and eat.', v: -12 });
    if (S.energy < 20) out.push({ t: 'Exhausted', d: 'You can barely keep your eyes open.', v: -10 });
    if (S.hygiene < 25) out.push({ t: 'Smelling', d: 'People are keeping their distance. Bath!', v: -12 });
    if (S.bladder > 85) out.push({ t: 'Pressed', d: 'You really need the toilet.', v: -8 });
    if (S.sick) out.push({ t: 'Sick', d: 'Malaria is not your friend. See the nurse.', v: -15 });
    if (S.money < 1000) out.push({ t: 'Broke', d: 'Your account is crying.', v: -6 }); else if (S.money > 50000) out.push({ t: 'Soft Life', d: 'Money dey. Enjoyment dey.', v: 8 });
    if (S.vibes > 85) out.push({ t: 'Enjoying', d: 'Campus life is sweet today.', v: 6 });
    return out.sort((a, b) => b.v - a.v);
  }
  function mood() {
    const base = (S.energy + S.food + S.vibes + S.spirit + S.hygiene + (100 - S.bladder)) / 6, sc = clamp(base + feelings().reduce((a, f) => a + f.v, 0) * 0.5);
    const [l, i] = sc >= 82 ? ['Very Happy', '😄'] : sc >= 66 ? ['Happy', '🙂'] : sc >= 48 ? ['Fine', '😐'] : sc >= 32 ? ['Uncomfortable', '😕'] : ['Miserable', '😫'];
    return { score: Math.round(sc), label: l, icon: i };
  }
  /* ---------- XP, challenges and streaks ---------- */
  function gainXP(n) {
    if (mood().score >= 82) n *= 1.2; // a very happy student learns and earns faster
    const a = plevel(S.xp); S.xp = (S.xp || 0) + Math.round(n); const b = plevel(S.xp);
    if (b > a) { const gift = b * 500; S.money += gift; txLog(`Level ${b} reward`, gift); feel('lvl', 'On the Rise', `You reached level ${b}.`, 10, 6); note(`Level up! You are now level ${b}. +${naira(gift)}`, 'ach'); hk.levelUp && hk.levelUp(b); }
  }
  const DEF = Object.fromEntries([...DCH, ...WCH].map(c => [c.id, c]));
  const hashStr = t => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  function chalOk(c) { return !c.c || (c.c === 'lec' ? lectureDay() : c.c === 'online' ? !!hk.online?.() : c.c === 'chapel' ? dow() === 4 || dow() === 6 : c.c === 'match' ? dow() <= 5 : true); }
  function pickChal(pool, key, n) { const ok = pool.filter(chalOk); let h = hashStr(key); const out = []; const a = ok.slice(); while (out.length < n && a.length) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; out.push(a.splice(h % a.length, 1)[0]); } return out.map(c => ({ id: c.id, p: 0, ok: false, cl: false })); }
  function ensureChal() {
    const dk = semKey() + '-' + S.day + '-' + acct.id, wk = wkKey() + '-' + acct.id;
    if (!S.chal || S.chal.d !== dk) S.chal = { d: dk, l: pickChal(DCH, dk, 3) };
    if (!S.wchal || S.wchal.w !== wk) S.wchal = { w: wk, l: pickChal(WCH, wk, 3) };
  }
  function track(k, n = 1) {
    ensureChal();
    for (const c of [...S.chal.l, ...S.wchal.l]) { const d = DEF[c.id]; if (!d || d.k !== k || c.ok) continue; c.p = Math.min(d.n, c.p + n); if (c.p >= d.n) { c.ok = true; hk.toast(`Challenge complete: ${d.t}. Claim your reward in your Profile.`, 'ach'); hk.sfx && hk.sfx('done'); } }
  }
  function claim(id) {
    ensureChal(); const c = [...S.chal.l, ...S.wchal.l].find(x => x.id === id), d = DEF[id];
    if (!c || !d) return 'That challenge is gone.'; if (!c.ok) return 'Not done yet.'; if (c.cl) return 'Already claimed.';
    c.cl = true; if (d.m) { S.money += d.m; txLog('Challenge reward', d.m); } gainXP(d.xp); hk.changed(); return '';
  }
  function trackAct(a, before) {
    const ks = [].concat(a.k || []);
    for (const k of ks) track(k);
    if (a.e?.food >= 15 && !ks.includes('eat')) track('eat');
    if (a.hus && S.money > before.money - (a.cost || 0)) track('earn', S.money - before.money + (a.cost || 0));
    if (a.pose === 'dance' && /dance|rehearse|perform/i.test(a.l)) track('dance');
    if (a.e?.know > 0 && S.loc !== 'lecture') track('studyh', a.h);
    if (String(a.id || '').startsWith('watch-')) track('watch');
    gainXP(4 + a.h * 8 + (ks.includes('lecture') ? 10 : 0));
  }
  function chest(today) {
    if (S.chestDay === today) return null; S.chestDay = today;
    const r = Math.random(), k = pick(['soap', 'biscuit', 'noodles', 'garri', 'det']);
    const prize = r < 0.5 ? { money: Math.round((500 + Math.random() * 2500) / 100) * 100 } : r < 0.8 ? { xp: 30 + Math.floor(Math.random() * 40) } : { item: k, n: 2 };
    if (prize.money) { S.money += prize.money; txLog('Daily chest', prize.money); } if (prize.xp) gainXP(prize.xp); if (prize.item) S.inv[k] = (S.inv[k] || 0) + 2;
    return { ...prize, name: prize.item ? INV[k] : '' };
  }
  const SPIN = [{ t: '₦500', money: 500 }, { t: '20 XP', xp: 20 }, { t: '₦1,000', money: 1000 }, { t: '2 soap', item: 'soap', n: 2 }, { t: '₦2,000', money: 2000 }, { t: '50 XP', xp: 50 }, { t: '₦200', money: 200 }, { t: '₦5,000', money: 5000 }];
  function spinReady() { return plevel(S.xp) >= 3 && nowMs() >= (S.spinAt || 0); }
  function spin() {
    if (!spinReady()) return null; S.spinAt = nowMs() + 4 * 3600e3;
    const w = [18, 18, 14, 12, 10, 10, 14, 4], tot = w.reduce((a, b) => a + b, 0); let r = Math.random() * tot, i = 0; for (; i < w.length; i++) { r -= w[i]; if (r <= 0) break; }
    const p = SPIN[Math.min(i, 7)]; if (p.money) { S.money += p.money; txLog('Free spin', p.money); } if (p.xp) gainXP(p.xp); if (p.item) S.inv[p.item] = (S.inv[p.item] || 0) + p.n;
    return { i: Math.min(i, 7), ...p };
  }
  function login(today, yesterday) {
    const st = S.streak || (S.streak = { last: '', n: 0 }); if (st.last === today) return null;
    st.n = st.last === yesterday ? st.n + 1 : 1; st.last = today;
    const gift = 500 * Math.min(7, st.n); S.money += gift; txLog(`Daily streak day ${st.n}`, gift); gainXP(15 * Math.min(7, st.n));
    return { n: st.n, gift };
  }
  /* ---------- Student Disciplinary Committee ---------- */
  // Breaking rules is recorded. Enough offences (or one serious one) and the SDC invites you to a hearing at the Senate.
  function offence(t, w) {
    S.off.push({ t, w, day: S.day, sem: semKey() });
    if (S.off.length > 30) S.off.splice(0, S.off.length - 30);
    if (S.sdc) { S.sdc.why.push(t); return; }
    const open = S.off.filter(o => !o.done), weight = open.reduce((a, o) => a + o.w, 0);
    if (w >= 3 || weight >= 3 || S.disc <= 0) summon(open.map(o => o.t));
  }
  function summon(why, admin) {
    S.sdc = { due: S.day + 2, why: why.slice(-6), admin: admin || '' };
    hk.modal({ k: 'Student Disciplinary Committee', t: 'You are invited to an SDC hearing', x: `Appear before the SDC at the Senate Building within 2 days (by ${DAYS[(S.day + 1) % 7]}). The case: ${S.sdc.why.join('; ')}. If you do not show up, the committee will decide without you.` });
  }
  function hearing(absent) {
    const c = S.sdc; if (!c) return;
    const open = S.off.filter(o => !o.done); open.forEach(o => o.done = true);
    let sev = open.reduce((a, o) => a + o.w, 0) + (c.admin ? 3 : 0) + S.sdcCount * 1.5 + (S.disc <= 0 ? 2 : 0);
    const finish = (extra, how) => { sev += extra; verdict(sev, how); };
    if (absent) { finish(2, 'You did not appear, so the committee decided without you.'); return; }
    const ch = [{ l: 'Plead guilty and apologise', f: () => finish(-1, 'You admitted it and apologised. The panel noted your honesty.') }];
    ch.push({ l: `Defend yourself (Charisma ${lvl(S.charm)})`, f: () => { const ok = Math.random() < 0.2 + lvl(S.charm) * 0.07; S.charm += 1.5; finish(ok ? -2.5 : 1, ok ? 'You argued your case well. Some members were convinced.' : 'The panel did not believe your story.'); } });
    if (S.pals.ada >= 35 || S.rep >= 40) ch.push({ l: 'Bring Ada as a character witness', f: () => finish(-2, 'Ada told the panel you are a good student. It helped.') });
    hk.modal({ k: 'SDC hearing · Senate Building', t: 'The committee is ready', x: `Charges: ${c.why.join('; ')}.${S.sdcCount ? ` You have appeared before the SDC ${S.sdcCount} time${S.sdcCount > 1 ? 's' : ''} before.` : ''} How do you respond?`, ch });
  }
  function verdict(sev, how) {
    const c = S.sdc; S.sdc = null; S.sdcCount++; if (c.admin) hk.sdcDone && hk.sdcDone();
    let t, x;
    if (sev < 1.5) { t = 'Warned and discharged'; x = 'A letter of warning goes into your file. Next time will be worse.'; S.sdcCount--; }
    else if (sev < 3) { const f = 5000; if (S.money >= f) { S.money -= f; txLog('SDC fine', -f); t = `Fined ${naira(f)}`; x = 'Pay at the Bursary and stay out of trouble.'; } else { S.svcLeft = 2; S.svcDue = S.day + 7; t = 'Community service'; x = 'You could not pay the fine, so you will do 2 sessions of community service at the Senate within 7 days.'; } }
    else if (sev < 4.5) { S.svcLeft = 3; S.svcDue = S.day + 7; t = 'Community service'; x = 'Do 3 sessions of community service at the Senate Building within 7 days. Miss it and you are back before the SDC.'; }
    else if (sev < 6.5 || S.sdcCount < 3) { t = 'Suspended for two weeks'; x = 'You are sent home for two weeks, and your parents are not happy.'; S.disc = Math.max(S.disc, 45); hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x, ch: [{ l: 'Go home', f: () => goHome(14) }] }); return; }
    else { t = 'Rusticated for the rest of the semester'; x = 'You have been before the SDC too many times. You lose the rest of this semester: any exam you have not written counts as zero.'; S.disc = 50; hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x, ch: [{ l: 'Pack your bags', f: rusticate }] }); return; }
    S.disc = Math.max(S.disc, 30);
    note(`SDC verdict: ${t}.`, 'bad');
    hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x });
  }
  function goHome(days) { for (let d = 0; d < days; d++) { const dd = S.day + d; if (!isSiwes() && !spill() && dd <= 21 && (dd - 1) % 7 <= 4) S.held += 2; } S.disc = Math.max(S.disc, 45); S.vibes -= 25; S.phone = false; S.dayShift = (S.dayShift || 0) + days; computeDay(); hk.sendHome(); hk.changed(); }
  function rusticate() { for (let i = 0; i < 4; i++) if (S.exam[i] == null) S.exam[i] = 0; if (S.test == null) S.test = 0; S.phone = false; S.vibes -= 30; S.dayShift = (S.dayShift || 0) + Math.max(0, 31 - S.day); computeDay(); hk.sendHome(); hk.changed(); }
  // Real time drains needs. While you are away the drain is capped, so coming back is never a disaster.
  function decay(h, away) {
    S.energy -= 3 * h; S.food -= 4 * h; S.vibes -= 1.5 * h; S.spirit -= 0.4 * h; S.hygiene -= 3 * h; S.clothes -= 1 * h; S.bladder += 8 * h;
    if (away) { S.energy = Math.max(S.energy, 30); S.food = Math.max(S.food, 25); S.vibes = Math.max(S.vibes, 35); S.hygiene = Math.max(S.hygiene, 25); S.bladder = Math.min(S.bladder, 70); }
    else { if (S.bladder >= 95) S.vibes -= 2 * h; if (S.hygiene < 15) S.vibes -= 0.8 * h; }
  }
  // Called every second by the game (and when you come back): moves the real clock, rolls over days, runs the campus rules.
  function tick() {
    const ms = nowMs(), g = gameMs(ms), n = dayNum(g), last = S.lastTick || ms, el = Math.max(0, (ms - last) / 3600e3); S.lastTick = ms; // el is in real hours
    if (S.lastDay == null) S.lastDay = n;
    let k = 0; while (S.lastDay < n && k++ < 40) { S.lastDay++; dayRoll(S.lastDay === n); if (S.semEnding) break; }
    if (S.lastDay < n) S.lastDay = n;
    const h0 = S.hour; computeDay(n); S.hour = hourOf(g);
    if (el > 0.1 || !S.onAt) S.onAt = { d: S.day, h: S.hour }; else if (S.onAt.d !== S.day) S.onAt = { d: S.day, h: 0 }; // when this session started (today)
    if (el <= 0.1 && !S.onl.includes(S.day)) { S.onl.push(S.day); if (S.onl.length > 40) S.onl.shift(); } // the days you were here for
    if (el > 0) decay(Math.min(el, 10) * 2, el > 0.1); // needs drain per real hour (twice the base rate), gently while away
    if (el > 6) { S.energy = Math.max(S.energy, 80); S.curfewHit = false; }
    if (el <= 0.1 && S.hour >= h0) passTime(S.hour - h0, h0);
    tidy();
    if (!S.semEnding && (S.day > 30 || (examDay() && S.day >= 25 && examOpen().length === 0 && [0, 1, 2, 3].every(i => S.exam[i] != null)) || ((isSiwes() || spill()) && S.day > 25))) { S.semEnding = true; endSemester(); }
  }
  // what happens as the clock moves from h0 to now, while you are online
  function passTime(h, h0) {
    const inside = ['room', 'lobby', 'clinic'].includes(S.loc);
    // a class you were online for but did not attend counts as missed (attendance is only counted while you play)
    const onFor = t => S.onAt && S.onAt.d === S.day && S.onAt.h <= t; // were you playing before this time today?
    for (const x of todayClasses()) if (!S.lecDone.includes(x.j) && h0 < x.e && S.hour >= x.e && onFor(x.s + 0.5) && !S.missed.includes(S.day + ':' + x.j)) { S.missed.push(S.day + ':' + x.j); if (S.missed.length > 40) S.missed.shift(); S.held++; note(`You missed ${x.c.c}. It counts against your attendance.`, 'bad'); }
    if (dow() === 4 && !S.chapelToday && !spill() && h0 < 13.5 && S.hour >= 13.5 && onFor(12)) { S.disc -= 6; note('You skipped compulsory Friday chapel. Your name is on the absentee list. Discipline −6.', 'bad'); offence('Missed compulsory Friday chapel', 1); }
    // class and chapel reminders 30 minutes before
    for (const x of todayClasses()) if (!S.lecDone.includes(x.j) && h0 < x.s - 0.5 && S.hour >= x.s - 0.5) hk.toast(`${x.c.c} starts at ${clock(x.s)}, in 30 minutes, at the ${FACULTIES[fac].s} building.`, 'warn');
    if (dow() === 4 && !S.chapelToday && h0 < 11.5 && S.hour >= 11.5) hk.toast('Compulsory chapel at 12pm. Head to the Auditorium now.', 'warn');
    if (inside && h0 < 22 && S.hour >= 22 && S.loc !== 'clinic') track('home');
    if (!inside && S.hour >= 21.5 && S.curWarn !== S.day && S.hour < 22) { S.curWarn = S.day; hk.toast('Curfew is at 10pm. Head back to your hall now.', 'warn'); }
    // after 10pm, campus security patrols: the longer you stay out, the likelier they catch you
    if ((S.hour >= 22 || S.hour < 5) && !inside && !S.curfewHit && Math.random() < 1 - Math.exp(-h * (S.outLate ? 4 : 3) - (h0 < 22 && S.hour >= 22 ? 0.4 : 0))) {
      S.curfewHit = true; S.outLate = false; const p = S.start === 'big' ? 10 : 8; S.disc -= p; feel('caught', 'Wahala', 'Security caught you after curfew.', -10, 8); note(`Campus security caught you outside after curfew. Discipline −${p}.`, 'bad'); offence('Out after curfew', 1); hk.curfew && hk.curfew(p);
    }
    if (!S.sick && (S.food <= 2 || S.energy <= 2)) { S.sick = true; note('You feel sick and weak. Go to the Health Centre.', 'bad'); }
  }
  function walked(m) { S.walkAcc += m; if (S.walkAcc >= 30) { const k = Math.floor(S.walkAcc / 30); S.walkAcc -= k * 30; S.energy -= k * 0.15; if (S.disc <= 0) suspend(); return true; } return false; }

  // coming back to your hall after curfew: the porter is waiting
  // a sneaky challenge against the game (score 0..1 from the timing mini-game)
  function hack(score) { S.ctfDay = S.day;
    if (score >= 0.6) { S.money += 3000; txLog('Hacking challenge prize', 3000); award('hacker'); S.code += 4; S.rep += 2; gainXP(80); track('ctf'); feel('ctf', 'Flag Captured', 'You broke all three firewalls.', 14, 6); note('You captured the flag! ₦3,000 prize from the ICT Centre.', 'good'); tidy(); return { ok: true, msg: 'Flag captured! +₦3,000, +Tech.' }; }
    S.code += 1.5; note('The firewall held. You learned a few tricks for next time.'); tidy(); return { ok: false, msg: 'The firewall held this time. +a little Tech.' }; }
  // leaving a hall after curfew: the porter has locked the gate
  function gate(how, ok) {
    if (how === 'beg') { if (ok) { S.disc -= 2; S.outLate = true; note('The porter let you out, grumbling. Security is patrolling tonight.', 'warn'); } return; }
    if (ok) { S.outLate = true; note('You climbed out over the back fence. Do not get caught by security.', 'warn'); return; }
    S.disc -= 8; S.rep -= 2; S.vibes -= 5; note('The porter caught you climbing the back fence after curfew. Discipline −8.', 'bad'); offence('Caught sneaking out of the hall after curfew', 2); tidy();
  }
  function photoTaken() { if (S.photoDay !== S.day) { S.photoDay = S.day; S.photoN = 0; } if (S.photoN >= 5) return false; S.photoN++; S.photo = (S.photo || 0) + 1.5; track('photo'); if (S.photo >= 30) award('shutter'); tidy(); return true; }
  function npcSteal(kind, score) {
    const ok = Math.random() < 0.2 + 0.6 * score;
    if (kind === 'tobi') { S.sneakDay = S.day;
      if (ok) { S.food += 20; S.vibes += 3; note('You ate some of Tobi\'s jollof. He has no idea.', 'good'); return { ok, msg: 'Got away with it! +20 food.' }; }
      S.pals.tobi -= 15; S.rep -= 3; S.vibes -= 4; note('Tobi caught you eating his food. He is not happy. Rep −3.', 'bad'); tidy(); return { ok, msg: 'Tobi caught you! Friendship −15, rep −3.' }; }
    S.liftDay = S.day;
    if (ok) { const k = pick(['soap', 'biscuit', 'noodles', 'garri']); S.inv[k] = (S.inv[k] || 0) + 1; track('steal'); note(`You walked out of New Breed with 1 × ${INV[k]}. Nobody stopped you.`, 'good'); return { ok, msg: `Got away with 1 × ${INV[k]}.` }; }
    const fine = Math.min(S.money, 3000); S.money -= fine; S.rep -= 5; S.disc -= 10; txLog('Shoplifting fine', -fine); note(`Security caught you shoplifting at New Breed. Fine ${naira(fine)}, discipline −10.`, 'bad');
    offence('Caught shoplifting at New Breed Supermarket', 3); tidy(); return { ok, msg: 'Caught by security! It goes to the SDC.' };
  }
  function lateEntry(how) { S.outLate = false;
    S.curfewHit = true;
    if (how === 'sorry') { S.disc -= 6; offence('Came back after curfew', 1); note('You wrote your name in the late book. Discipline −6.', 'bad'); }
    else if (how === 'tip') { S.money -= 1000; if (Math.random() < 0.6) note('The porter pocketed the ₦1,000 and looked away.', 'bad'); else { S.disc -= 10; offence('Tried to bribe the porter', 2); note('The porter reported you for trying to bribe him. Discipline −10.', 'bad'); } }
    else { const ok = Math.random() < 0.2 + lvl(S.charm) * 0.07; S.charm += 1; if (ok) note('You sweet-talked the porter. He let you in with a warning.', 'good'); else { S.disc -= 6; offence('Came back after curfew', 1); note('The porter did not buy your story. Discipline −6.', 'bad'); } }
    tidy(); hk.changed();
  }
  function writeTest() { const k = S.know / 100, e = S.energy / 100; S.test = Math.round(clamp(k * 0.9 + e * 0.1 + rnd(-0.08, 0.1), 0.05, 1) * 30); if (hk.quiz) { hk.quiz({ kind: 'mid', n: 6 }); return; } note(`Test written. You think you scored about ${S.test}/30.`, S.test >= 18 ? 'good' : 'bad'); }
  // tests with real questions: 'pop' (surprise test in a lecture), 'read' (read a note in the library, then answer), 'mid' (mid-semester test)
  const readsLeft = () => 3 - (S.qz && S.qz.d === S.day ? S.qz.n : 0);
  function quizDone(kind, right, total, course = '') {
    const all = right === total, half = right * 2 >= total; track('quiz'); if (half) track('quizpass'); if (all) track('ace');
    S.qstat = S.qstat || { n: 0, r: 0, t: 0 }; S.qstat.n++; S.qstat.r += right; S.qstat.t += total;
    if (kind === 'mid') { S.test = Math.round(30 * (0.75 * right / total + 0.25 * clamp(S.know) / 100)); gainXP(30 + right * 15); note(`Mid-semester test: ${right}/${total} correct. Your test score is ${S.test}/30.`, S.test >= 18 ? 'good' : 'bad'); return `Your test score: ${S.test}/30 (it counts for every course).`; }
    if (kind === 'pop') {
      S.know += right * 1.5; gainXP(right * 15);
      if (all) { S.rep += 2; S.caBonus = Math.min(6, (S.caBonus || 0) + 1); note(`Full marks in the surprise ${course} test! The lecturer called your name. Rep +2, +1 mark on every course (${S.caBonus}/6).`, 'good'); return `Full marks! +1 bonus mark on all your courses (${S.caBonus} of 6). Rep +2.`; }
      if (!right) { S.rep -= 1; note(`You scored 0 in the surprise ${course} test. The lecturer was not impressed. Rep −1.`, 'bad'); return 'Zero. Read your notes in the library before the next one. Rep −1.'; }
      note(`Surprise ${course} test: ${right}/${total}.`, half ? 'good' : 'bad'); return `${right} of ${total}. Get them all right next time for a bonus mark.`;
    }
    S.qz = S.qz && S.qz.d === S.day ? S.qz : { d: S.day, n: 0 }; S.qz.n++; S.know += right * 2; gainXP(right * 20);
    if (all) { S.rep += 1; note(`Reading test: full marks! Knowledge +${right * 2}, rep +1.`, 'good'); return `Full marks! Knowledge +${right * 2}, rep +1.`; }
    note(`Reading test: ${right}/${total}. Knowledge +${right * 2}.`, half ? 'good' : 'bad'); return `${right} of ${total}. Knowledge +${right * 2}.${half ? '' : ' Read more slowly next time.'}`;
  }
  function writeExam(i) {
    const c = courses()[i]; if (!S.barCalc) bar(true);
    if (S.barred.includes(i)) { S.exam[i] = 0; hk.modal({ k: 'Barred', t: `You can't write ${c.c}`, x: 'Your attendance was under 75%. The invigilator checked the list and sent you out.' }); return; }
    if (S.expo && !S.flags.caught && Math.random() < 0.3) { S.flags.caught = true; S.exam[i] = 0; S.disc -= 40; offence(`Exam malpractice in ${c.c}`, 4); hk.modal({ k: 'Exam malpractice', t: 'Caught with expo', x: `The invigilator found the leaked questions in your pocket. Your ${c.c} script is cancelled and you have been reported. Discipline −40.` }); return; }
    const x = S.know / 100 * 0.82 + S.energy / 100 * 0.1 + S.spirit / 100 * 0.06 + rnd(-0.08, 0.08) + (S.expo ? 0.12 : 0) - (S.sick ? 0.08 : 0);
    const sc = Math.round(clamp(x, 0.05, 1) * 70); S.exam[i] = sc;
    note(`Wrote ${c.c}. You feel ${sc >= 50 ? 'confident' : sc >= 35 ? 'unsure' : 'terrible'} about it.`, sc >= 50 ? 'good' : 'bad');
  }
  function bar(silent) {
    S.barCalc = true; if (isSiwes() || spill()) { S.barred = []; return; }
    const r = attRate(), n = r < 0.5 ? 4 : r < 0.75 ? 2 : 0; S.barred = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, n);
    if (n && !silent) { const cs = courses(); hk.modal({ k: 'Exam list is out', t: `Barred from ${n} exam${n > 1 ? 's' : ''}`, x: `Your attendance is ${Math.round(r * 100)}%. You need 75%. You cannot write: ${S.barred.map(i => cs[i].c).join(', ')}.` }); }
  }
  function callHome() {
    S.callWeek = wkKey(); const ch = { big: 0.9, avg: 0.5, pk: 0.55, sch: 0.35, hus: 0.3 }[S.start];
    if (Math.random() < ch) { const amt = Math.round((S.start === 'big' ? rnd(25000, 60000) : rnd(4000, 15000)) / 500) * 500; S.money += amt; note(`${pick(['Mum', 'Dad', 'Your aunty'])} sent ${naira(amt)}. God bless them.`, 'good'); }
    else { S.vibes -= 4; note(pick(['Dad: "Did I not send you money last week?"', 'Mum: "Things are hard. Manage it."', 'Nobody picked up. Network wahala.']), 'bad'); }
  }
  function confiscate(why) { S.phone = false; S.disc -= 20; hk.modal({ k: 'Phone seized', t: 'Your phone is gone', x: why + ' The phone has been seized and your name is with the Dean. Discipline −20.' }); offence('Phone found on campus', 2); }
  function suspend() { if (S.sdc) return; summon([...S.off.filter(o => !o.done).map(o => o.t), 'Discipline points ran out']); }
  function dozed() { hk.modal({ k: 'Late night', t: 'You dozed off', x: ['room', 'clinic'].includes(S.loc) ? 'You fell asleep in your clothes.' : 'You fell asleep outside your room. Someone woke you and walked you back. Discipline −5.', ch: [{ l: 'Wake up', f: () => { if (!['room', 'clinic'].includes(S.loc)) { S.disc -= 5; offence('Found asleep outside the hostel', 1); } sleep(); } }] }); }
  function sleep() { S.food -= 6; S.vibes += 4; S.hygiene -= 5; S.bladder = Math.max(S.bladder, 35); note('You slept well.', 'good'); }
  const EVENTS = [
    { w: 3, c: () => true, k: 'Morning news', t: 'NEPA took light', x: 'No power in the hostel today. Reading in your room is half as useful.', f: () => S.nepa = true },
    { w: 2, c: () => true, k: 'Morning news', t: 'No water in the hostel', x: 'The taps are dry. Bathing costs ₦300 in pure water sachets today, and you cannot wash clothes. Vibes −4.', f: () => { S.noWater = true; S.vibes -= 4; } },
    { w: 2, c: () => lectureDay(), k: 'Class gist', t: 'The lecturer is not coming', x: 'Ada posted on the class board: no lectures today. Free day, but no attendance either.', f: () => { S.noLec = true; S.vibes += 6; } },
    { w: 2, c: () => !S.loan && S.money >= 5000, k: 'Hostel request', t: 'Tobi needs ₦5,000', x: '"Abeg, my allowance has not entered. I will pay you back next week."', ch: [{ l: 'Lend him ₦5,000', f: () => { S.money -= 5000; S.pals.tobi += 10; S.loan = { amt: 5000, day: S.day + 6 }; } }, { l: '"I\'m broke too"', f: () => S.pals.tobi -= 6 }] },
    { w: 4, once: 'expo', c: () => S.day >= 15 && S.day <= 21 && !isSiwes() && !spill(), k: 'Tempting offer', t: 'A senior is selling "expo"', x: "He swears these are this semester's exam questions. ₦8,000. Nobody will know.", ch: [{ l: 'Buy it', f: () => { if (S.money < 8000) { note('You could not afford it anyway.'); return; } S.money -= 8000; S.expo = true; } }, { l: 'No thanks. I will read.', f: () => { S.spirit += 8; S.disc += 3; } }] },
    { w: 1, once: 'dinner', c: () => S.day >= 3 && S.day <= 18, k: 'Event', t: 'Departmental dinner night', x: 'Everybody is dressing up tonight. Tickets cost ₦7,000.', ch: [{ l: 'Buy a ticket', f: () => { if (S.money < 7000) { note('Not enough money for the ticket.', 'bad'); return; } S.money -= 7000; S.vibes += 30; S.rep += 8; S.food += 30; award('dinner'); } }, { l: 'Skip it', f: () => S.vibes -= 4 }] },
    { w: 1, c: () => !S.biz && S.money >= 10000, k: 'Business idea', t: 'Femi wants a partner', x: '"We buy perfumes in bulk at Dugbe market and sell in the hostels. Put ₦10,000, collect ₦20,000 in one week. Trust me."', ch: [{ l: 'Invest ₦10,000', f: () => { S.money -= 10000; S.biz = { amt: 10000, day: S.day + 7 }; } }, { l: 'Not this time', f: () => S.pals.femi -= 3 }] },
    { w: 1, c: () => !S.sick && S.energy < 45, k: 'Health', t: 'Malaria is knocking', x: 'Headache, cold, bitter mouth. Go to the Health Centre before it gets worse.', f: () => { S.sick = true; S.energy -= 10; } },
    { w: 1, c: () => true, k: 'Lucky day', t: 'Money on the floor', x: 'You found ₦500 near the cafeteria. Nobody claimed it.', f: () => S.money += 500 },
    { w: 1, c: () => S.rep >= 20, k: 'Campus gist', t: 'You went viral', x: 'Someone posted your hostel skit on the campus board. Everybody is quoting you.', f: () => { S.rep += 8; S.vibes += 10; award('viral'); } },
    { w: 1, c: () => dow() === 6 || dow() === 2, k: 'Fellowship', t: 'Free rice after service', x: 'The fellowship is sharing jollof after service today.', f: () => { S.food += 25; S.spirit += 3; } },
    { w: 5, c: () => S.phone, k: 'Hostel inspection', t: 'Surprise room inspection', x: 'Wardens are searching every room for phones and stoves. Yours is under your pillow.', ch: [{ l: 'Hide it in your shoe', f: () => { if (Math.random() < 0.55) note('They walked past your shoe. Close call.', 'good'); else confiscate('They checked the shoes.'); } }, { l: 'Hand it over', f: () => { S.phone = false; S.disc -= 10; note('Phone surrendered. Discipline −10.', 'bad'); offence('Phone found on campus', 1); } }] },
    { w: 1, c: () => true, k: 'Weather', t: 'Heavy rain this morning', x: 'Perfect sleeping weather. You stayed in bed an extra hour.', f: () => { S.energy += 8; } },
    { w: 2, once: 'dweek', c: () => S.day <= 5 && !isSiwes(), k: 'Event', t: 'Departmental week', x: 'Jersey day, sports and a quiz competition. Campus is buzzing.', f: () => { S.vibes += 12; S.rep += 3; } }
  ];
  function morningEvent() {
    if (S.day === 1 || S.day >= 22 || Math.random() < 0.45) return;
    const pool = EVENTS.filter(e => e.c() && !(e.once && S.flags[e.once + semKey()])); if (!pool.length) return;
    let r = Math.random() * pool.reduce((a, e) => a + e.w, 0), ev = pool[0]; for (const e of pool) { r -= e.w; if (r <= 0) { ev = e; break; } }
    if (ev.once) S.flags[ev.once + semKey()] = 1;
    hk.modal({ k: ev.k, t: ev.t, x: ev.x, ch: ev.ch || [{ l: 'OK', f: ev.f }] });
  }
  function dayRoll(today) {
    computeDay(S.lastDay); S.lecToday = 0; S.lecDone = []; S.chapelToday = false; S.curfewHit = false; S.nepa = false; S.noLec = false; S.noWater = false;
    if (S.phone) S.vibes += 5;
    if (S.sick && S.food > 25 && Math.random() < 0.3) { S.sick = false; note('You woke up feeling better.', 'good'); }
    const real = !isSiwes() && !spill();
    const here = (a, b) => S.onl.some(d => d >= a && d <= b);
    if (real && S.day >= 15 && S.test == null) { if (here(12, 14)) { S.test = 0; note('You missed the mid-semester test. That is a zero.', 'bad'); } else { S.test = 15; note('You were away for the whole mid-semester test, so you get the make-up score: 15 of 30.'); } }
    for (let i = 0; i < 4; i++) if (real && S.day > 22 + i + 3 && S.exam[i] == null && here(22 + i, 25 + i)) { S.exam[i] = 0; note(`You missed the ${courses()[i].c} exam.`, 'bad'); }
    if (dow() === 0) { S.money += allow(); txLog('Weekly allowance', allow()); note(`Weekly allowance arrived: +${naira(allow())}.`, 'good'); if (S.bank > 0) { const i = Math.round(S.bank * 0.015); if (i) { S.bank += i; txLog('Savings interest (1.5%)', i, true); } } }
    if (real && S.day === 15) { const need = Math.ceil(0.75 * (S.held + 10)) - S.att; if (need > 10) note("Ada: you can't reach 75% attendance any more. Expect to be barred.", 'bad'); else if (need > 3) note(`Ada: attend at least ${need} lectures this week to reach 75%.`, 'bad'); }
    if (S.loan && S.day >= S.loan.day) { if (Math.random() < 0.7) { S.money += S.loan.amt; S.pals.tobi += 4; note(`Tobi paid back your ${naira(S.loan.amt)}.`, 'good'); } else { S.pals.tobi -= 8; note('Tobi says he will pay "next week". You know what that means.', 'bad'); } S.loan = null; }
    if (S.biz && S.day >= S.biz.day) { if (Math.random() < 0.6) { const r = 19000 + Math.round(S.hustle * 60 / 500) * 500; S.money += r; note(`The perfume business paid off: +${naira(r)}.`, 'good'); award('hustle'); } else { S.pals.femi -= 6; note('Femi says the perfumes were fake. Your ₦10,000 is gone.', 'bad'); } S.biz = null; }
    if (S.sdc && S.day > S.sdc.due) { const c = S.sdc; hk.later(() => { if (S.sdc === c) hearing(true); }); }
    if (S.svcLeft > 0 && S.day > S.svcDue) { const n = S.svcLeft; S.svcLeft = 0; offence(`Skipped ${n} community service session${n > 1 ? 's' : ''}`, 3); }
    tidy();
    if (S.day >= 22 && !S.barCalc) bar(!today);
    if (today) { morningEvent(); hk.changed(); }
  }
  // an exam you were never around to write is graded from your coursework (the test), like a deferred paper
  const deferred = () => Math.round(((S.test ?? 15) / 30) * 70 * 0.85);
  function endSemester() {
    const cs = courses(); let rows = [], qp = 0, u = 0, gpa = null;
    if (!S.barCalc) bar(true);
    if (isSiwes()) { const sc = Math.round(clamp(28 + S.siwes * 4.6, 0, 96)); rows = [{ ...cs[0], test: '—', exam: '—', sc }]; }
    else rows = cs.map((c, i) => S.barred.includes(i) ? { ...c, test: S.test || 0, exam: 'Barred', sc: 0 } : { ...c, test: S.test || 0, exam: S.exam[i] ?? deferred(), sc: Math.min(100, (S.test || 0) + (S.exam[i] ?? deferred()) + (S.caBonus || 0)) });
    rows.forEach(r => { r.g = grade(r.sc); qp += GP[r.g] * r.u; u += r.u; });
    if (u) { gpa = qp / u; S.tq += qp; S.tu += u; S.hist.push({ l: S.level, s: S.sem, g: +gpa.toFixed(2), r: rows.map(r => [r.c, r.sc, r.g]) }); }
    if (gpa != null && gpa >= 4.5) award('first');
    hk.results(rows, gpa, () => nextSemester(gpa));
  }
  function nextSemester(gpa) {
    const msgs = [];
    if (S.start === 'sch' && gpa != null) { if (gpa >= 3.5) { S.money += 40000; msgs.push('Scholarship stipend renewed: +₦40,000.'); } else msgs.push('Your GPA fell under 3.50. No stipend this time.'); }
    if (S.level === 400 && S.sem >= 2) { if (S.fyp >= 100) { S.done = true; hk.graduate(); return; } S.sem = 3; msgs.push('Your final year project is not finished. Welcome to spill-over: finish it in the library.'); }
    else if (S.sem === 1) { S.sem = 2; if (S.level === 300) msgs.push('This Omega semester is SIWES. Work shifts at the ICT Centre on weekdays.'); }
    else { S.sem = 1; S.level += 100; msgs.push(`Welcome to ${S.level} level.` + (S.level === 400 ? ' Final year! Start your project in the library early.' : '')); }
    { const n = dayNum(gNow()); S.semStart = n - rdow(n); S.dayShift = 0; S.lastDay = n; S.semEnding = false; S.missed = []; S.onl = []; computeDay(n); }
    Object.assign(S, { know: 8 + (S.start === 'sch' ? 10 : 0), att: 0, held: 0, lecToday: 0, lecDone: [], test: null, caBonus: 0, exam: [], barred: [], barCalc: false, expo: false, siwes: 0, siwesDay: 0, energy: 100, food: 85, vibes: Math.max(S.vibes, 70), noLec: false, nepa: false, chapelToday: false, curfewHit: false, sick: false });
    S.money += allow(); txLog('Weekly allowance', allow()); msgs.unshift(`Break at home: you ate well and slept well. Allowance +${naira(allow())}.`);
    note(`New semester: ${S.level}L ${SEMS[S.sem]} semester.`);
    hk.sendHome(); hk.changed();
    hk.modal({ k: 'New semester', t: `${S.level}L · ${SEMS[S.sem]} semester`, x: msgs.join(' ') });
  }
  function persona() { const c = [['Campus Celebrity', S.rep], ['Campus Plug', S.hustle], ['Tech Guru', S.code], ['Chapel Prefect', S.spirit], ['Library Legend', cgNum() * 20]].sort((a, b) => b[1] - a[1]); return c[0][0]; }
  function hint() {
    if ((S.hour >= 21.5 || S.hour < 5) && !['room', 'lobby', 'clinic'].includes(S.loc)) return "It's late. Curfew is 10pm: go back to your hall.";
    if (examDay() && examOpen().length && S.hour >= 7.5 && S.hour <= 20) return `Exam to write at the ${FACULTIES[fac].s} building (8am to 8pm)`;
    if (testDay() && S.test == null && S.hour >= 7.5 && S.hour <= 20) return `Mid-semester test at your faculty (8am to 8pm)`;
    if (isSiwes() && dow() < 5 && S.siwesDay !== S.day && S.hour <= 11) return 'SIWES shift at the ICT Centre';
    if (S.sick) return 'You are sick. Visit the Health Centre.';
    if (S.bladder >= 85) return 'You need the toilet. Go back to your room.';
    if (S.hygiene < 25) return "You're smelling. Take your bath in your room.";
    if (dow() === 4 && !S.chapelToday && S.hour >= 10.5 && S.hour <= 12.75) return 'Compulsory chapel at 12pm: go to the Auditorium';
    { const nc = nextClass(); if (nc && S.hour >= nc.s - 2) return S.outfit !== 'corporate' ? `${nc.c.c} at ${clock(nc.s)}: change into corporate wear first` : S.hour >= nc.s ? `${nc.c.c} has started! Lectures at the ${FACULTIES[fac].s} building` : `${nc.c.c} at ${clock(nc.s)} (in ${mins(nc.s - S.hour)}). Lectures at the ${FACULTIES[fac].s} building`; }
    if (svc() && !S.chapelToday) return 'Chapel service now at the Auditorium';
    if (S.food < 20) return "You're hungry. The Dome is cheapest, or try the Cafeteria.";
    if (S.energy < 20) return "You're exhausted. Rest in your room.";
    if (S.clothes < 20) return 'Your clothes are dirty. Wash them in your bathroom.';
    return '';
  }
  function target() {
    const h = hint();
    if (/Exam|Test|Lectures at/.test(h)) return { lecture: true };
    if (/ICT/.test(h)) return { id: 'ict' }; if (/Health/.test(h)) return { id: 'clinic' }; if (/Dome/.test(h)) return { id: 'dome' }; if (/Auditorium/.test(h)) return { id: 'auditorium' }; if (/room|wardrobe|corporate|bath|toilet|clothes/.test(h)) return { hall: true };
    return null;
  }
  return { S, ACTS, tick, quizDone, readsLeft, npcSteal, hack, gate, photoTaken, feel, feelings, mood, chest, spin, spinReady, SPIN, together, summon, hearing, offence, txLog, todayClasses, nextClass, orderAct, claim, track, ensureChal, login, gainXP, lateEntry, epochDay: () => dayNum(gNow()), gNow, deposit, withdraw, lectureDay, testDay, examDay, svc, reqOf, doAct, passTime, walked, sleep, phase, courses, week, dow, cg, cgNum, cls, attRate, isSiwes, spill, hint, target, persona, note, award, tidy, allow, fac };
}
