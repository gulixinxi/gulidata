# Task Plan

## Goal
Continue the Gulidata upgrade/refactor and finish the real organize MVP with scan, preview, execute, rollback, assets, search, history, homepage linkage, and tests.

## Phase 1 - Discovery
- Status: complete
- Read the current app pages, local storage helpers, API adapters, and tests.
- Identify what is already implemented vs. what still needs to be wired.

## Phase 2 - Data and API Layer
- Status: complete
- Tighten file types, local history storage, and API adapters for scan/preview/execute/rollback.

## Phase 3 - Organize Workbench
- Status: complete
- Rework the organize page into a true scan -> preview -> confirm -> execute flow with safeguards.

## Phase 4 - Assets, Search, and Home
- Status: complete
- Make assets, search, and home read the organize history and local assets correctly.

## Phase 5 - Tests and Verification
- Status: complete
- Update or add tests, then run the required verification commands.
- `npm run type-check`, `npm test`, `npm run build`, and a live headless browser smoke check passed.
- Playwright's test runner hit `spawn EPERM` in this environment, so end-to-end coverage was confirmed with a direct browser smoke against the running local app.

## Phase 6 - Organize Workbench Polish
- Status: complete
- Formalized the organize workbench copy, status badges, risk hints, empty states, and completion guidance.
- Kept the five-step organize flow intact and preserved the real execution boundary.

## Phase 7 - Product-Wide Experience Unification
- Status: complete
- Aligned home, assets, search, auto-archive, and settings with the same safety, fallback, and risk language.
- Verified the updated build with `npm run type-check`, `npm test`, `npm run build`, and a real Chrome CDP smoke run against the latest server build.

## Phase 8 - Beta-Check Environment Hardening
- Status: complete
- Confirmed the real blocker is environment-level `EPERM` when a Node script tries to launch subprocesses.
- Split the old beta-check into a same-process `beta-check-safe` path plus a manual build handoff.
- Verified `npm run beta-check:safe` completes without hanging and no longer depends on child-process execution.

## Phase 9 - Beta-Check Rule Writeback And Cleanup
- Status: complete
- Wrote the `beta-check` subprocess hang constraint into the repository rule file so future runs do not regress.
- Deleted the obsolete `scripts/beta-check.mjs` compatibility file.
- Cleared the non-blocking Node module-typeless warning with a scoped module declaration under `products/gulidata/lib/`.
