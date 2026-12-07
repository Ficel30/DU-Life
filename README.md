# DU Life

A 3D online campus life game for DU students. Every student gets an account, a hall and a room. Roommates share the same room in the game, and the whole school walks around one shared campus.

Fan-made game. Not an official Dominion University product.

## What's in the game

- **3D campus**, laid out after DU's real setup at City of Faith, KM 24 Ibadan–Lagos Expressway: University Auditorium (chapel services), Senate Building (admin, bursary, records), University Library, the three faculty buildings (Computing & Applied Sciences, Arts Social & Management Sciences, Allied Health Sciences), ICT Centre with the Cisco lab, University Cafeteria, Health Centre, six halls of residence, the Sports Field, the Basketball Court, gate shops and the main gate on the expressway. Day and night cycle, lit windows, street lamps, walking students, traffic on the expressway.
- **Enterable buildings.** Hall common rooms with a porter's lodge, your own room with bunk beds, desk, wardrobe, buckets and posters, lecture theatres with tiered benches, the library, cafeteria, auditorium, computer lab, bursary offices and the clinic. Staff and students fill each one.
- **Characters** with skin tone, 5 hairstyles per gender, hair colour, glasses, and three outfits: corporate (required in lectures and exams, like the real dress code), casual and Ankara native.
- **The student-life rules:** Alpha and Omega semesters, 75% attendance or you're barred, a mid-semester test, exams, SIWES in 300L Omega semester, a final year project, curfew, chapel, the phone ban with hostel inspections, no cooking in the hall, hustles, random events and convocation with a class of degree.
- **DU Pad** (phones are banned, the Pad is allowed): Messages, People (friends, requests, roommates, who is online), Campus Bank (save and withdraw, 1.5% weekly interest, send money to friends), Buzz (campus feed with likes), Map, Student Portal (CGPA, attendance, courses, transcript), Diary (achievements and story) and Settings. Open it with P or the yellow Pad button.
- **Money:** allowance lands every Monday (weekly, not twice a semester).
- **Online:** accounts, cloud saves, live players in every scene, roommates in the same room, campus chat with speech bubbles, waves and dances, friends, private messages between friends, and dating for players aged 18 and over (both must be adults, friends first, and both must say yes). Block and report on every profile.

## Run it on your computer

```bash
npm install
npm start
```

Open http://localhost:8080. Without `DATABASE_URL` it keeps data in `server/data.json`, which is fine for testing.

## How it is hosted

- **Game server and API:** Render web service (`render.yaml`). It needs WebSockets, so it runs as a long-lived Node process.
- **Database:** Neon Postgres. Put its connection string in `DATABASE_URL` on Render. Tables are created on first start.
- **Website (frontend):** Vercel, with the project's root directory set to `public`. It is plain static files, no build step.
- `public/env.js` tells the game where the server is. On Vercel it points at the Render address; when the page is served by the Node server itself it talks to the same address.
- Set `CORS_ORIGINS` on Render to the Vercel address(es), comma-separated, so the browser lets the game call the API.

To redeploy, push to `main`. Render and Vercel both rebuild automatically.

Free Render instances sleep after 15 minutes without visitors, so the first load after that takes about a minute.

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. Without it, data goes to `server/data.json` |
| `SESSION_SECRET` | Signs login tokens. Set it once and keep it, or everyone gets logged out on restart |
| `SIGNUP_CODE` | Optional. If set, sign-up needs this code |
| `CORS_ORIGINS` | Comma-separated list of sites allowed to call the API, such as `https://du-life.vercel.app`. `*` allows any |
| `ADMIN_KEY` | Password for the moderation page at `/admin.html` |

## Moderation

Open `https://du-life.vercel.app/admin.html` and enter the `ADMIN_KEY` from Render (Dashboard → du-life → Environment). You can:

- read reports, see who reported whom and why, ban the player, and mark the report resolved
- search players by name, username or ID, and ban or unban them (a ban logs them out at once)
- delete Buzz posts

The key is sent in a header, never in the link, and stays only in that browser tab. Eight wrong keys in 15 minutes locks the page for that network for 15 minutes. To change the key, edit `ADMIN_KEY` on Render; the old one stops working after the redeploy.

## Tests

`npm test` starts a private copy of the server and runs 134 automated checks against the API and the live connection:

- **Positive tests** check that valid actions work: signing up, logging in, saving, friends, messages, dating between adults, transfers, Buzz, the admin tools.
- **Negative tests** check that bad or harmful input is refused cleanly without crashing the server: wrong passwords, ids like "abc", minors and dating, money to non-friends, someone else's room, junk WebSocket messages, guessing the admin key.

To run the same checks against Postgres, point `TEST_DATABASE_URL` at an empty throwaway database (never the live one, the tests wipe it):

```bash
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/dulife_test npm test
```

## Change things

- **Halls and rooms:** `public/js/config.js` → `HALLS` (Rehoboth and Goodness for boys; Faith, Bishop, Landmark and Victory for girls) and `ROOM_BLOCKS` / `ROOMS_PER_BLOCK` (rooms are written like A1, B4, D2).
- **Departments and courses:** `public/js/config.js` → `DEPTS`.
- **Campus layout:** `public/js/world.js` → `BUILDINGS`, `ZONES`, `ROADS`.
- **Interiors:** `public/js/interiors.js`.
- **Game rules:** `public/js/sim.js`.
- After a change, bump `CACHE` in `public/sw.js` so installed copies update.

## Files

```
server/server.js      accounts, saves, live presence, chat, DMs, friends, dating, reports
public/index.html     page, HUD and styles
public/js/main.js     game loop, camera, controls, UI, networking glue
public/js/world.js    the 3D campus
public/js/interiors.js building interiors
public/js/avatar.js   characters and animations
public/js/sim.js      game rules
public/js/net.js      talks to the server; falls back to offline solo mode
public/js/pad.js      the DU Pad and its apps
public/env.js         address of the game server
public/js/config.js   school data shared by client and server
public/vendor/        three.js
```

## Safety notes

- Date of birth is never shown to other players. Dating is only offered between adults (18+), only between friends, and only when both say yes.
- Room numbers and dates of birth are never sent to other players. The online list shows only a rough location (on campus, in a hall, in a building).
- Private messages and money transfers only work between friends. Blocking hides the other player's chat and ends any friendship or relationship.
- Reports are reviewed on the admin page (`/admin.html`), where you can ban players and delete Buzz posts.
- Before a big launch, add a short code of conduct and decide who moderates.
