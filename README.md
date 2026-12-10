# Energy Watch

Hostel electricity and water usage dashboard (INT252). React 19 + Vite client, Express + MongoDB server.

## Run locally
1. `cd server && cp .env.example .env`, then fill `MONGODB_URI` (MongoDB Atlas) and `JWT_SECRET` (a long random string).
2. `npm install && npm run seed` (add `-- --clear` to remove old sample data first), then `npm run dev`.
3. `cd client && cp .env.example .env`, set `VITE_API_URL` (for example `http://localhost:5000/api`), then `npm install && npm run dev`.

Seed logins (password `1234`): `admin`, `warden`, `resident`.
Seed data is flagged `isSample` and covers 2 blocks, 8 floors, 42 days of hourly readings and planted anomalies.

## Environment variables
| Where | Name | Purpose |
|---|---|---|
| server | `PORT` | Port (Render sets it) |
| server | `MONGODB_URI` | Atlas connection string |
| server | `JWT_SECRET` | Signs the 8-hour login cookie |
| server | `CLIENT_URL` | Only needed if the client is hosted elsewhere (CORS) |
| client | `VITE_API_URL` | Only for local dev (`http://localhost:5000/api`); defaults to `/api` |

## Deploy (one Render web service)
The Express server also serves the built client, so there is one url and no CORS setup.
1. Create a free MongoDB Atlas cluster, allow access from anywhere (0.0.0.0/0), copy the connection string.
2. Run the seed once from your machine: `cd server && MONGODB_URI="<atlas string>" npm run seed`.
3. Push the repo to GitHub. In Render choose New > Blueprint and select the repo (it reads `render.yaml`), or create a Web Service with build `npm install --prefix client --include=dev && npm run build --prefix client && npm install --prefix server` and start `npm start --prefix server`.
4. Set `MONGODB_URI` and `JWT_SECRET` in Render. `NODE_ENV=production` is set by `render.yaml`. Leave `VITE_API_URL` unset.
- The cron job (alert check every minute) runs inside the server process, so the Render service must stay awake (free instances sleep after 15 minutes idle, so use a paid instance or an uptime ping).

## Notes
- Times are stored in UTC and shown in IST.
- Only floor-level data is stored, never room-level.
