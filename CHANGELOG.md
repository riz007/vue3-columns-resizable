# Changelog

This project follows [Semantic Versioning](https://semver.org).

## 1.1.0

### Added

- Touch and pen input.
- Right-to-left tables.
- Grouped headers: handles act on the lowest `<th>` of each column.

### Changed

- Vue is now a peer dependency (`^3.0.0`) instead of a pinned dependency.
- Dragging uses pointer events instead of mouse events.

### Fixed

- Handles are created and removed when columns change after the table is mounted.
- Tables no longer grow when mounted or after each drag.
- Dragging continues when the pointer leaves the table.
- Column widths can no longer become negative.
- Only the main button starts a drag.
- Handles line up on centred tables, in flex containers and below a `<caption>`.
- Handles disappear when the table is hidden with `v-show`.
- Handles stay with their table when tables are reordered.
- The page cursor is no longer left changed when a table is removed during a drag.
- `require('vue3-columns-resizable')` returns the plugin instead of an empty object.
- TypeScript finds the types with `bundler` and `nodenext` module resolution.

### Security

- Installing the package no longer adds a separate copy of Vue with a vulnerable `@vue/server-renderer`.
- Updated all development dependencies.

## 1.0.6 - 2026-08-24

- Corrected the repository URL in the package metadata.

## 1.0.5 - 2026-07-01

- Handles are positioned after the table has been laid out.

## 1.0.4 - 2026-06-28

- Listeners and handles are removed when the table is unmounted.
- Type declarations are included in the package.
- Updated development dependencies with known vulnerabilities.

## 1.0.3 - 2025-06-18

- Added the `column-resized` event.

## 1.0.1 - 2025-05-13

- Packaging update with no change in behaviour.

## 1.0.0 - 2025-05-13

- First release.
