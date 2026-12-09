# Progress
Phase: 4 smoke tests pass (32 API checks, in-memory MongoDB: `npm run smoke` in server). Next: deploy (needs credentials).
Done:
- Phase 1 setup, Phase 2 backend (code only, untested vs DB)
- Phase 3: all 9 pages; client build passes. Challenges page has no Stitch screen (built from existing tokens)
- Phase 5 prep: README, client/vercel.json rewrite, env docs
Next:
- Add MONGODB_URI + JWT_SECRET to server/.env, run `npm run seed`, smoke test API + UI, fix bugs
- Deploy to Vercel/Render (needs user credentials)
