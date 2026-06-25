# UI Audit Checklist

## Navigation

- [ ] Every visible left-nav item is clickable.
- [ ] Active state matches the current route.
- [ ] Compatibility or immature routes are not promoted as primary products.

## Header

- [ ] Search input has an accessible label.
- [ ] Enter and button submit behave consistently.
- [ ] Empty search lands on search home.

## Dashboard File Table

- [ ] Name is the widest column.
- [ ] Long file names truncate with full title on hover.
- [ ] Path truncates and can be copied.
- [ ] Modified time uses consistent relative/date text.
- [ ] Size is fixed width and right-aligned.
- [ ] Operation column is fixed width.
- [ ] Rows support hover, selected state, double-click action, checkbox multi-select, and batch toolbar.
- [ ] Empty, loading, and error states are visible.

## Actions

- [ ] Operation menu opens on click.
- [ ] Open file gives immediate feedback.
- [ ] Open location/copy path gives immediate feedback.
- [ ] Add tag gives immediate feedback.
- [ ] Unimplemented dangerous actions are disabled or clearly mocked.
- [ ] Delete/remove action does not silently fail.

## Responsive

- [ ] 1366 width has no table/header overlap.
- [ ] 1440 width has no table/header overlap.
- [ ] 1920 width uses available space without stretched controls.
