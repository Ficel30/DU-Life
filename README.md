# DU Life

A 3D online campus life game for DU students. Every student gets an account, a hall and a room. Roommates share the same room in the game, and the whole school walks around one shared campus.

Fan-made game. Not an official Dominion University product.

## What's in the game

- **3D campus**, laid out after DU's real setup at City of Faith, KM 24 Ibadan–Lagos Expressway: University Auditorium (chapel services), Senate Building (admin, bursary, records), University Library, the three faculty buildings (Computing & Applied Sciences, Arts Social & Management Sciences, Allied Health Sciences), ICT Centre with the Cisco lab, University Cafeteria, Health Centre, six halls of residence, the Sports Field, the Basketball Court, gate shops and the main gate on the expressway. Day and night cycle, lit windows, street lamps, walking students, traffic on the expressway.
- **Enterable buildings.** Hall common rooms with a porter's lodge, your own room (11 m × 9 m, room for four people to move around) with bunk beds, desk, wardrobe, buckets and posters, lecture theatres with tiered benches, the library, cafeteria, auditorium, computer lab, bursary offices and the clinic. Staff and students fill each one.
- **Characters** with skin tone, 5 hairstyles per gender, hair colour, glasses, and three outfits: corporate (required in lectures and exams, like the real dress code), casual and Ankara native.
- **The student-life rules:** Alpha and Omega semesters, 75% attendance or you're barred, a mid-semester test, exams, SIWES in 300L Omega semester, a final year project, curfew, chapel, the phone ban with hostel inspections, no cooking in the hall, hustles, random events and convocation with a class of degree.
- **DU Pad** (phones are banned, the Pad is allowed): Messages, People (friends, requests, roommates, who is online), DU Wallet, Buzz (campus feed with likes), Map, Student Portal (CGPA, attendance, courses, skills, transcript), Hustle, Elections, Sports (live and upcoming matches), Diary (achievements and story) and Settings. Open it with P or the yellow Pad button.
- **Money:** pocket-money allowance lands every Monday. The **DU Wallet** is separate, server-owned money: it gets a weekly credit and money friends send you, and you can send it to friends or cash it out to spend. The Pad's **Hustle** app lists every way to earn: tutoring, freelance gigs, the bursary, a kitchen job, selling data at the POS stand, selling snacks, barbing or braiding, washing a senior's clothes, SIWES shifts.
- **Hostel bathrooms:** every room has a toilet, a bucket bath with a tap and a wash basin. Take your bath, use the toilet and wash your clothes. Hygiene, clean clothes and a toilet need go down through the day; smelling or wearing dirty clothes costs you rep. No-water days make baths cost ₦300 in sachets.
- **Tap things to use them:** white bubbles float over things you can use (your bed, the toilet, the stands, the hoop). Tap one for a menu of what you can do with it.
- **Realistic sports:** football has you running round the pitch with a ball, basketball has you dribbling and shooting, jogging goes round the track, and you can sit in the stands or on the court bench to watch.
- **Walking is solid:** you walk around furniture, walls and other players instead of through them. Tapping the floor finds a path round obstacles.
- **Skills from 0 to 10:** Hustle, Charisma, Dancing, Sports, Leadership and Tech grow as you do related things (dance crew rehearsals, volunteering at the Student Union, games, jobs, coding). Higher levels take longer. Your Portal shows them.
- **Elections:** SRC President, SRC Director of Socials and SRC Director of Sports for the whole campus, and President, Social Director and Sports Director for each department. Running needs skill levels (and 200L for SRC President) plus a clean record. One vote per player per election, counted by the server. Elections run for a week and restart on their own. Winners get a title on their name tag.
- **SDC (Student Disciplinary Committee):** breaking rules (curfew, cooking, phones, exam malpractice) is recorded. Enough offences, or running out of discipline, gets you summoned to a hearing at the Senate Building. Plead guilty, defend yourself (Charisma helps) or bring a character witness. Verdicts range from a warning, a fine or community service to suspension or rustication for repeat offenders. Skip the hearing and it is decided without you. The admin can also send a player to the SDC.
- **Live matches:** inter-department football kicks off on the hour and basketball at half past, every hour. Every player sees the same fixture and score. Players run on the pitch and court, scoreboards show the score, and you can watch from the stands or the bench.
- **Do things together:** stand near another player and tap them to play football or basketball together (up to 4 players, the server runs the score), dance together, gist or study together. Everyone who takes part gets the rewards.
- **Hall rules:** you can only enter your own hall, so men and women never go into each other's halls.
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
| `TRANSFER_MIN_AGE_HOURS` | Hours a new account must wait before it can send money (default 24). Stops sign-up farms. Set to 0 while testing with friends |
| `VOTE_MIN_AGE_HOURS` | Hours a new account must wait before it can vote (default 24). Set to 0 while testing with friends |
| `ELECTION_HOURS` | How long each election runs (default 168, one week). Nominations close a quarter of the way from the end, at most 24 hours before |
| `CORS_ORIGINS` | Comma-separated list of sites allowed to call the API, such as `https://du-life.vercel.app`. `*` allows any |
| `ADMIN_KEY` | Password for the moderation page at `/admin.html` |

## Moderation

Open `https://du-life.vercel.app/admin.html` and enter the `ADMIN_KEY` from Render (Dashboard → du-life → Environment). You can:

- read reports, see who reported whom and why, ban the player, and mark the report resolved
- search players by name, username or ID, and ban or unban them (a ban logs them out at once)
- delete Buzz posts
- **delete an account** for good (type the username to confirm): its friendships, messages, posts, likes, transfers and candidacies go with it; reports about it are kept
- **send a player to the SDC** with a reason; they must attend a hearing in the game
- run **elections**: see live vote counts, end an election early and count it, cancel a result (the winner loses the title), or disqualify and reinstate candidates

The key is sent in a header, never in the link, and stays only in that browser tab. Eight wrong keys in 15 minutes locks the page for that network for 15 minutes. To change the key, edit `ADMIN_KEY` on Render; the old one stops working after the redeploy.

## Tests

`npm test` starts a private copy of the server and runs 216 automated checks against the API and the live connection:

- **Positive tests** check that valid actions work: signing up, logging in, saving, friends, messages, dating between adults, transfers, Buzz, the admin tools, deleting accounts, SDC summons, elections, and playing together over the live connection.
- **Negative tests** check that bad or harmful input is refused cleanly without crashing the server: wrong passwords, ids like "abc", minors and dating, money to non-friends, someone else's room, junk WebSocket messages, guessing the admin key, double voting, voting in another department's election, running without the skills, inviting players who are far away.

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
public/js/matches.js  live match schedule and scores (same for every player)
public/env.js         address of the game server
public/js/config.js   school data shared by client and server
public/vendor/        three.js
```

## Security

A penetration test (`node test/attack.mjs`, run against a local server) tries to: mint money, enter the opposite gender's hall, read private data and other people's messages, forge login tokens, inject extra sign-up fields, stuff the database, crash the server with junk, and frame the site. All of those are blocked:

- **Money cannot be created by cheating.** Each player's life-sim (cash, needs, grades) is their own save; editing it only changes their own game. Money that can reach other players lives in the **DU Wallet on the server**, which only grows by the weekly credit and money received. New accounts wait 24 hours before sending, and a player can receive at most ₦100,000 a day, so a farm of fake accounts cannot funnel money into one account.
- **Halls are enforced by the server**, not just the screen.
- **Private data stays private:** date of birth, room number and the 18+ flag are never sent to other players; the online list shows only a rough location.
- **Elections are counted by the server:** one vote per account per election (15 votes sent at once from one account still count as one), other departments cannot vote in your department's race, and new accounts wait 24 hours before voting. Known limit: skill levels come from the player's own save, so a player who edits their save can qualify to *run*. They still need real votes, and the admin can disqualify them.
- **Playing together is checked by the server:** both players must be in the same place and close together, invites expire, nobody can accept an invite meant for someone else, and invites are rate-limited.
- **Hardening:** Content-Security-Policy and anti-framing headers, constant-time token and admin-key checks, rate limits on sign-up, login (per account and per address), posts, reports and transfers, size limits on saves, and every id and WebSocket message validated.

### Lessons from Lagos Life

Problems reported with Lagos Life, and how DU Life avoids them:

| Lagos Life problem | DU Life |
|---|---|
| Players printed fake money in week one | Server-owned wallet; the pen test cannot mint any |
| Strangers asking for money; selling game money for cash | Money only goes to friends, a scam warning on the Send screen, and nothing to buy or cash out |
| Look-alike sites and phishing | Anti-framing headers and "only log in at du-life.vercel.app" on the login screen |
| Game won't load in TikTok / Instagram / X, or on old iPhones | Detects both and tells the player to open Chrome or Safari, instead of a blank page |
| Strangers sharing contact details in chat | Phone numbers are hidden in public chat and Buzz posts |
| Adults only, with no protection for younger players | Students 14+ can play, but dating is 18+ only, messages are friends-only, and birthdays and rooms stay private |

## Safety notes

- Date of birth is never shown to other players. Dating is only offered between adults (18+), only between friends, and only when both say yes.
- Room numbers and dates of birth are never sent to other players. The online list shows only a rough location (on campus, in a hall, in a building).
- Private messages and money transfers only work between friends. Blocking hides the other player's chat and ends any friendship or relationship.
- Reports are reviewed on the admin page (`/admin.html`), where you can ban players and delete Buzz posts.
- Before a big launch, add a short code of conduct and decide who moderates.
