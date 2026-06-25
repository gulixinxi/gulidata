# GuliData QA Test Plan

## Scope

- Main app shell, left navigation, header search, dashboard, file table, AI assistant, tags, suggestions, and responsive desktop layouts.
- Routes currently exposed in the primary navigation.
- Empty, loading, API error, and unsupported-action feedback.

## Test Levels

- Unit/regression: `npm run test`
- Type safety: `npm run type-check`
- Production compile: `npm run build`
- End-to-end: `npm run test:e2e`

## Priority Checks

1. App starts on `localhost:3001`.
2. Left menu links navigate without 404.
3. Header search submits a query.
4. Recent file table keeps stable columns and truncates long text.
5. Operation menu has visible actions and feedback.
6. AI assistant prompts navigate to search.
7. Tags and category cards navigate or filter.
8. Loading, empty, and error states are visible.
9. 1366, 1440, and 1920 width screenshots show no overlap.

## Exit Criteria

- No blocking runtime errors on the homepage.
- All primary routes return a page or intentional empty state.
- High-priority dead controls are either functional, disabled with reason, or show feedback.
