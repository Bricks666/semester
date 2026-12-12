# Overview and Canvas Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Provide a statistics landing page and a dedicated canvas with floating progress and tools.

**Architecture:** Existing domain rules and persistent program records remain authoritative. Named Reatom view and zoom atoms drive templates in src/views.js; main.js coordinates grid drawing, saved viewport positions and UI events.

**Tech Stack:** Vite, Reatom v1001, JavaScript, CSS, SVG, Playwright.

### Task 1: View templates and navigation
Create src/views.js. Render real semester and group progress plus Continue planning on Overview. Add Overview/Canvas buttons in src/main.js. Default each new load and program switch to Overview. Preserve per-program canvas position when switching views.

### Task 2: Canvas and overlays
Modify src/main.js and src/style.css. Add full viewport canvas, scaled content wrapper, progress overlay, right zoom/reset/connections toolbar, legend and closable floating course details. Use a bottom details sheet on mobile. Preserve both scroll axes after selections and viewport center when zooming. Keep errors visible.

### Task 3: Verification and docs
Update scripts/browser-check.mjs for default Overview, navigation, statistics after selection, zoom/reset, scroll preservation, details dismissal, mobile canvas and offline navigation. Run npm test, npm run build and the browser check on the production preview. Update README.md. Repository has no Git metadata; no commits or worktrees are applicable.
