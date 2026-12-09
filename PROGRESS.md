# Progress
- Phase: 2 Backend (code done, untested against a DB)
- Done: Phase 1 setup; usageRules.js; 8 models; services (alerts, readings, peak hours, challenges, leaderboard, consumption queries); 11 route files; cron jobs; seed script; all modules import OK
- Not verified: needs MONGODB_URI + JWT_SECRET in server/.env, then `npm run seed` and API smoke tests (Phase 4)
- Notes: weekly trends use live aggregation (no DailyTotal collection); bulk CSV alert checks run via 1-min cron
- Next: Phase 3 frontend; needs Stitch screens (list_projects / export to /design)
