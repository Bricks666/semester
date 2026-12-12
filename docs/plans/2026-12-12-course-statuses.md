# Course Statuses Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Always include core courses, allow optional selection, and track Selected/Ongoing/Finished independently of plan inclusion.

**Architecture:** Classify groups as core when all available credits are required (available credits equal the group limit); all remaining courses are optional. Normalize saved records to include core IDs and store study status per included course. Domain transitions enforce optional blockers and core invariants, preserve status on other courses, and remove transitive optional dependents with confirmation. UI uses explicit status controls and separate planned, ongoing and finished credit statistics.

**Tech Stack:** Existing JavaScript, Reatom v1001, CSS, Node tests, Playwright.

Approved by the user after discussing classification and the two-part model. No Git metadata exists.

### Task 1: Domain rules and migration
Modify src/domain.js; create tests/status.test.js. Mark core courses using group credit equality. Add record normalization, status totals and validated transitions. Preserve existing optional selections and valid study statuses; discard unknown IDs/statuses. Prevent core removal and protect core prerequisite dependencies when removing optional courses. Add core courses on migration/import and retain selections as the compatibility field.

### Task 2: State and controls
Modify src/main.js. Normalize records on load and import. Persist statuses with every change and include them in exported backups. Core cards offer study status but no deselect control. Optional unselected cards show Select/Locked; included optional cards offer status and a separate remove action. Details show core/optional classification and the same controls.

### Task 3: Progress and verification
Modify src/views.js and src/style.css for status badges, legend, status totals and completed progress. Update tests and browser checks for default core inclusion, optional locks/exclusivity, status changes, persistence, migration, backups, URL navigation and offline behavior. Run npm test, npm run build and browser tests. Update README.md to reflect the new lifecycle.
