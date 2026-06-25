# Progress

## Session Start
- Goal created and discovery started.
- Read repo guidance and the user's requested upgrade brief.
- Located the actual app under `products/gulidata`.
- Began checking current page, API, and storage implementation.
- Created persistent planning files in the repo root.
- Upgraded the local organize-history layer with change notifications and derived asset fallback.
- Rebuilt the real organize MVP flow and attached it to the workbench route.
- Cleaned the organize page so the workbench now uses a single real MVP entry instead of a hidden legacy block.
- Polished the organize workbench copy and hierarchy: a formal top hero, clearer five-step flow, richer scan stats, clearer risk badges, and cleaner completion guidance.
- `npm run type-check` passed.
- `npm test` passed.
- `npm run build` passed.
- A direct headless browser smoke check against the running local app passed.
- Playwright's runner still hit `spawn EPERM` in this environment, so full runner-based e2e could not complete here.
- Unified the product-wide safety copy and status labels across home, assets, search, auto-archive, and settings.
- Added explicit source-state, risk-state, and fallback labels so demo data cannot be mistaken for real execution.
- Verified the updated build with `npm run type-check`, `npm test`, `npm run build`, and a real Chrome CDP smoke run against the latest server build.
- Investigated the beta-check environment issue and reproduced that Node-launched subprocesses fail with `EPERM` in this host.
- Replaced the old child-process beta-check with `beta-check-safe`, which now uses same-process TypeScript, ESLint, `node:test`, file-presence, and route/state verification only.
- Added `beta-check:manual-build` as a shell-level reminder path instead of executing `next build` from inside Node.
- Ran `npm run beta-check:safe` successfully end to end; it completed with 25 passing tests and no hangs.
- Recorded the beta-check subprocess guardrail in `AGENTS.md` so future maintenance runs do not reintroduce programmatic build execution inside Node.
- Removed the obsolete `products/gulidata/scripts/beta-check.mjs` file after the package scripts were already pointing at `beta-check-safe`.
- Added `products/gulidata/lib/package.json` with a scoped ESM declaration to eliminate the non-blocking Node warning during same-process tests.
