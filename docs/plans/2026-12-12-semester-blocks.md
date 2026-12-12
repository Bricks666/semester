# Semester Blocks Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace full-height group lanes with semester-local blocks arranged side by side, each stacking its courses vertically with its own title and credit totals.

**Architecture:** A pure layout function computes semester boundaries, group blocks and occurrence coordinates. Reserve a shared block column for groups containing repeated courses, preserving their vertical alignment; other groups reuse available columns independently per semester. Render titles and statistics inside semantic group blocks, connect actual occurrence coordinates and jump to calculated semester offsets.

**Tech Stack:** Existing JavaScript, Reatom, CSS, SVG, Node tests and Playwright.

Approved explicitly by the user after clarifying that blocks sit side by side and cards stack inside. No Git repository exists; commits/worktrees do not apply.

### Task 1: Layout geometry
Create src/layout.js and tests/layout.test.js. Test compact width, side-by-side blocks, vertical stacks, repeated-course alignment, variable-height nonoverlapping semesters and empty semesters. Run layout tests and existing domain tests.

### Task 2: Rendering and navigation
Update src/main.js and src/style.css. Replace global headers with semester-local group blocks containing titles, selection totals and credits. Preserve choice outlines and selection events. Route prerequisite lines from computed course occurrence coordinates. Replace fixed semester jump offsets with actual row positions.

### Task 3: Browser verification
Update scripts/browser-check.mjs to check nested headings, stacked cards, compact width, aligned repeat occurrences, semester jumps, selections and refreshed in-block totals. Reuse existing navigation, zoom, theme, mobile and offline checks. Build, run all checks, inspect screenshots and update README.md.

## Corrected arrangement

The user clarified that courses also run horizontally, like group blocks. This supersedes the vertical-stack arrangement above. Group widths now fit a single horizontal card row; each semester packs its own blocks side by side. Repeated courses keep reserved horizontal slots across semesters. Titles and statistics remain inside each block. Updated geometry and browser assertions verify the horizontal arrangement, alignment, navigation and containment. All ten domain/layout tests, production build and browser checks pass.
