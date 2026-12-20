# University Course Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Import all student programs from GTU/Vici through an extensible university provider flow.

**Architecture:** A browser-only INI adapter handles authentication, verification, and catalog requests. A provider registry supplies supported universities. A Svelte dialog owns transient connection state and adds validated catalogs through the existing workspace model.

**Tech Stack:** Existing Svelte 5, TypeScript, native fetch, Node assertions, and Playwright; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-20-university-course-import-design.md`

## Global Constraints

- Preserve GitHub Pages static deployment and existing JSON import.
- Register only Georgian Technical University (Vici) initially.
- Keep passwords and tokens only in memory; do not persist profiles or login responses.
- Fetch every account program and validate every catalog before enabling import.
- Support SMS verification, cancellation, timeouts, retries, and clear errors.
- Leave existing saved plans intact.

## Review Focus

- Malformed token metadata must not produce requests to unregistered destinations.
- Extra personal fields in successful catalog responses must not enter storage.
- Closing a dialog during authentication or downloads must prevent late workspace changes.
- One unavailable program must not allow an unnoticed partial import.
- A failed multi-program import must not partially modify existing workspace state.

---

### Task 1: Provider contract, INI adapter, and catalog boundary

**Files:** Create `src/imports/types.ts`, `src/imports/ini.ts`, `src/imports/catalog.ts`, `src/imports/providers.ts`, and `tests/university-import.test.ts`; modify `package.json`.

**Interfaces:**
- Produces `UniversityProvider` with `id`, `name`, `universities`, and `connect(universityId, credentials, signal): Promise<ConnectionResult>`.
- `ConnectionResult` is a verification challenge or a session exposing `programs`, `loadProgram(id, signal): Promise<Catalog>`, and `dispose()`.
- Produces `createIniProvider(fetcher?: typeof fetch): UniversityProvider` and registered `universityProviders`.
- Produces `readUniversityCatalog(data: unknown): Catalog`, validating the existing parser and returning a catalog-field allowlist.

- [x] Write and run failing tests for the request contract, normal/SMS login, multilingual program metadata, duplicate and current program IDs, invalid tokens and responses, HTTP/API errors, catalog sanitization, timeouts/cancellation, and disposed sessions.
- [x] Implement the typed provider and fixed GTU endpoint, safe catalog projection, and retryable session downloads.
- [x] Run `node tests/university-import.test.ts`; expect all assertions to pass.

### Task 2: Import dialog and workspace integration

**Files:** Create `src/ui/UniversityImport.svelte`, `scripts/university-import-check.mts`, and `tests/workspace-import.test.ts`; modify `src/model/workspace.ts`, `src/view-model/interaction.ts`, `src/ui/Dialogs.svelte`, `src/ui/Workspace.svelte`, `package.json`, and `README.md`.

**Interfaces:**
- Consumes the provider/session contract from Task 1.
- Produces `addPrograms(items: { data: unknown; name: string }[]): void`, validating the entire batch before applying one workspace update, navigation, and persistence.
- Adds `university-import` dialog state and discoverable sidebar/empty-state actions, preserving file upload actions.

- [x] Write a browser check that fails before the new action exists; mock university responses without real credentials.
- [x] Implement the accessible responsive dialog, verification, progress, per-program retry, complete preview, and import-all action; abort work and dispose the session on close.
- [x] Cover invalid login, no programs, SMS, multiple programs, catalog failure/retry, close during requests, secret-free persisted catalogs, atomic batch rejection, existing-plan preservation, mobile layout, offline behavior, and focus restoration.
- [x] Document supported university, transient credentials, online import/offline planning, and the real-account verification limitation.
- [x] Run focused browser checks against the production preview; expect all assertions to pass.

### Task 3: Complete verification and review

**Files:** Update this plan's checkboxes and the execution ledger.

- [x] Run lint, all unit tests, type checking through the production build, and the full existing browser suite.
- [x] Run the university import check against a `/semester/` build and run existing GitHub Pages checks.
- [x] Review final changes for credential leakage, incomplete imports, stale requests, accessibility, and compatibility. Fix meaningful findings and rerun affected checks.

## Execution notes

The user's "Nice, do it" authorizes implementation of the approved design. Execute in this session without another approval checkpoint. Keep changes available for review; do not publish or push.

Completed on branch `university-course-import`. Lint, the full unit suite (including 13 provider tests and direct batch atomicity coverage), both production builds, all 16 browser checks, GitHub Pages checks, and the university import check under `/semester/` pass. Independent review found no implementation blockers; its batch-test coverage suggestion was addressed. Live student-account compatibility remains unverified.
