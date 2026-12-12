# Course Planner Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the approved offline semester planning PWA using the example import format.

**Architecture:** Pure validated domain model feeds named Reatom atoms and computed selectors. DOM rendering lays out stable course columns, semester rows and SVG dependency paths. Local storage persists program records and themes; a service worker caches the built shell.

**Tech Stack:** Vite, JavaScript, Reatom v1001, CSS, SVG, Node test runner.

### Task 1: Scaffold and domain rules
Create package.json, index.html, src/domain.js and tests/domain.test.js. Normalize modules/groups/books and English condition clauses; reject invalid structures and IDs. Implement prerequisite checks, credit totals, group/module limits and cascading deselection. Run `npm test`; expect passing domain tests including the supplied fixture.

### Task 2: Persistent state and grid
Create src/main.js and src/style.css. Named Reatom atoms hold saved programs, active program, theme and focused course; computed selectors derive active data. Persist synchronously on mutation and report failures. Implement upload, sample, rename, delete, export, selection, dependency details and grid paths. Course columns remain stable across appearances; group outlines include limits.

### Task 3: Offline support and documentation
Create public/manifest.webmanifest, public/icon.svg, public/sw.js and README.md. Cache built shell and local assets; verify offline navigation after initial successful load. Provide theme and install metadata.

### Task 4: Verify
Run `npm test` and `npm run build`. Serve locally and inspect desktop/mobile layout, selection, relationships and theme. Document any remaining limitation. No Git repository exists, so do not commit or create worktrees.
