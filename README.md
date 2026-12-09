# Energy Watch

Hostel electricity and water usage dashboard (INT252). React 19 + Vite client, Express + MongoDB server.

## Run locally
1. `cd server && cp .env.example .env`, then fill `MONGODB_URI` (MongoDB Atlas) and `JWT_SECRET` (a long random string).
2. `npm install && npm run seed` (add `-- --clear` to remove old sample data first), then `npm run dev`.
3. `cd client && cp .env.example .env`, set `VITE_API_URL` (for example `http://localhost:5000/api`), then `npm install && npm run dev`.

Seed logins (password `Password@123`): `admin@energywatch.test`, `warden.a@energywatch.test`, `resident.a1@energywatch.test`.
Seed data is flagged `isSample` and covers 2 blocks, 8 floors, 42 days of hourly readings, planted anomalies and one challenge.

## Environment variables
| Where | Name | Purpose |
|---|---|---|
| server | `PORT` | Port (Render sets it) |
| server | `MONGODB_URI` | Atlas connection string |
| server | `JWT_SECRET` | Signs the 8-hour login cookie |
| server | `CLIENT_URL` | Deployed client origin, allowed by CORS |
| client | `VITE_API_URL` | Server base url including `/api` |

## Deploy
- Server on Render: root `server`, build `npm install`, start `npm start`; set the server variables above. Cookies are cross-site, so `CLIENT_URL` must be the exact Vercel origin and both sites must use https.
- Client on Vercel: root `client`, framework Vite; set `VITE_API_URL`. Add a rewrite of all paths to `/index.html` so React Router deep links work.
- Cron jobs (alert check every minute, challenge evaluation 00:10 IST, leaderboard Monday 00:30 IST) run inside the server process, so the Render service must stay awake (paid instance or an uptime ping).

## Notes
- Times are stored in UTC and shown in IST.
- Only floor-level data is stored, never room-level.
