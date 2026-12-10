# CLAUDE.md

## 1. Project Brief
- Energy Watch: hostel electricity + water usage dashboard (course INT252, Web App Development with React JS)
- Problem: residents never see consumption; wastage (lights, geysers, leaks) found only on monthly bill
- Goal: make usage visible, flag abnormal use, motivate saving via challenges + floor leaderboard
- Data: one reading per floor, per resource, per hour (kWh / litres), entered by wardens; unique key floor+resource+hour
- Times stored UTC, displayed IST (UTC+05:30)
- Roles:
  - Resident: view own block/floor dashboard, alerts for own floor, join challenge for own floor, view leaderboard
  - Warden: enter/upload readings, view assigned blocks, acknowledge/resolve alerts (note >= 5 chars), create challenges
  - Admin: manage blocks, floors, resident counts, users, roles, alert thresholds; hostel-wide summary
- Features, in build order:
  1. Auth: email+password, bcrypt (cost >= 10), JWT 8h in HTTP-only cookie, role + scope check on every route, login limit 5/min/IP
  2. Readings: form + CSV upload (columns blockCode, floorNo, resource, timestamp, value; max 2 MB; preview; reject negative/non-numeric/future; skip duplicates; confirm if value > 10x floor's previous max)
  3. Trend charts: daily (24 hourly points), weekly (7 daily totals), filter block/floor/resource, % change vs previous day/week, missing hours = gaps not zero
  4. Peak hours: hourly average over 7/14/30 days; top 3 hours; 7x24 weekday-hour heatmap; <3 days data = "Not enough data to detect peak hours"
  5. Abnormal alerts: statistical check on each saved reading, alert centre, acknowledge/resolve
  6. Saving challenges: target, baseline, daily progress, auto status, points
  7. Floor leaderboard: weekly + per-challenge ranking by per-resident reduction
- Business rules (exact):
  - PEAK_BAND_FACTOR = 1.25 (hour avg >= 1.25 x all-hours avg is in peak band); ties -> earlier hour first
  - Abnormal reading: value > mean + 2 std dev, OR value > 150% of mean; mean/std of same hour over previous 14 days
  - Daily-total rule: day total > 150% of floor's 7-day average
  - Night-leak rule: water above admin night threshold 01:00-05:00 for 3 consecutive hours
  - Severity: Medium up to 200% of mean; High above 200% or suspected leak
  - One open alert per floor+resource+rule; repeat triggers update it
  - History < 7 days: use only admin absolute thresholds
  - Baseline = avg daily per-capita use over 4 weeks before start; < 4 weeks but >= 7 days = "provisional"
  - Reduction % = (baseline - actual) / baseline x 100
  - Challenge: target 5-50%, length 7-30 days, no overlap per floor+resource, status Upcoming -> Active -> Completed
  - Points: 10 if target met, +5 if exceeded by >= 5 percentage points
  - Leaderboard: rank by reduction % desc, tie -> lower per-capita use; refresh Monday 00:30 IST; store rank change
  - Floors with < 80% readings = "Insufficient data", unranked, listed last; resident count 0 excluded
- Alerts polled every 60 s; alert check within 60 s of save
- Reading edit allowed within 24 h, original kept in edit log
- Store floor-level data only, never room-level

## 2. Stack (fixed: ask before adding anything)
- Client: React 19 + Vite (JavaScript), React Router, Tailwind, Recharts, Axios
- Server: Express, MongoDB Atlas + Mongoose, JWT, bcrypt, node-cron
- Hosting: Render only (one web service: Express serves the built client)
- Folders: `/client`, `/server`, `/design`

## 3. Naming
- No vague names: data, info, temp, item, val, obj, x, utils, helpers
- Name = what it is + unit: `waterUsageLitres`, `floorHourlyReadings`, `isAlertResolved`, `handleReadingSubmit`
- Booleans start with is/has/can
- Constants UPPER_SNAKE_CASE; components PascalCase
- No abbreviations except id, url, api, db, jwt, csv

## 4. Simple Code
- Simplest code that works: functional components, useState + one AuthContext, early returns, functions < 40 lines
- No unnecessary abstractions or extra libraries
- Business rules as constants in `server/config/usageRules.js`

## 5. UI: Google Stitch Only
- Every screen comes from Stitch; never invent layouts, colours, fonts
- Get screens via Stitch MCP, or ask user to export to `/design/<Screen>.html`
- Fetch each screen once; never refetch
- Convert to React keeping Tailwind classes exactly as Stitch wrote them
- Put Stitch design tokens into `tailwind.config.js` once
- Screen missing: stop and ask

## 6. Token Efficiency
- Never reread unchanged files; never reread after editing
- Grep/Glob first, read only needed lines
- Never read node_modules, dist, lock files, full Stitch HTML
- `PROGRESS.md` (<= 20 lines): phase, done, next task; read at session start, update after each task
- Parallelize independent tool calls
- Quiet flags + `| tail -20` on command output
- One install command per phase
- Write whole files in one go
- No explanations or diff summaries; reply in 1-2 lines
- After each feature: suggest `/compact`; after each phase: suggest `/clear`

## 7. Phases
1. Setup
2. Backend: models, routes, cron jobs, seed script
3. Frontend: one Stitch screen at a time
4. Smoke tests
5. Deployment: env variables, CORS, README

## Git and Safety
- Commit once per finished task
- Never commit `.env`
- Ask before deleting files or deploying
