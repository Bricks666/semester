# University course import

Status: approved by the user on 2026-12-20.

## Intent

Let students initialize their planner from their university account instead of
manually obtaining a program JSON file. Support INI University first, with
Georgian Technical University (Vici) as the initial verified university.

## Findings and constraints

- Semester is an offline-first Svelte/TypeScript application deployed as a static
  site on GitHub Pages. Programs are saved in browser storage.
- The existing catalog parser already understands Vici's module, group, course,
  semester, and prerequisite structure.
- INI's university product page describes a platform for multiple institutions;
  it does not document a public university directory or a common public API.
- Vici's public JavaScript uses `POST /student/login`, with `username`,
  `password`, `authType`, `smsCode`, `generateCode`, and `token` fields. Successful
  login returns `result: "yes"` and a bearer token. Login can request an SMS code
  with `result: "sms"`.
- Vici's program screen reads `programs` and `currentProgram` from the login
  token's payload, then sends `POST /student/program/get` with `{ id }` and the
  bearer token to load each catalog.
- An unauthenticated OPTIONS request to the login endpoint on 2026-12-20
  permitted cross-origin POST requests with Content-Type and Authorization.
  Authenticated responses and a real student account have not been tested.

## Approaches

1. **Direct browser integration (recommended).** Connect to the selected
   university's HTTPS API, retaining credentials and the bearer token only in
   memory for the import. Fits the current static deployment and Vici's observed
   cross-origin configuration. Depends on each university allowing browser access.
2. **Backend integration.** Relay university requests through a hosted service.
   Requires additional deployment and sends credentials through that service.
   Reconsider only if a supported university blocks direct browser requests.

The user approved the direct browser approach.

## User flow

Keep the existing JSON import available. Add an adjacent **Import from university**
action in the empty workspace and sidebar. The dialog presents:

```text
Import from university
Service       INI University
University    Georgian Technical University (Vici)
Username      [...]
Password      [...]
              [Connect]

If requested: SMS verification code [...] [Verify]

Your programs
  Program A — 8 semesters, 70 courses
  Program B — 4 semesters, 30 courses
              [Import all programs]
```

Fetch and preview all programs exposed by the student's account, including each
program's full catalog of mandatory and optional courses. Only the explicit
import action adds programs to the workspace. Existing plans remain available.
Imported catalogs use the planner's normal initial selections; grades and study
history are outside this first version.

## Implementation decisions proposed by the builder

- Use a provider interface and a separate university registry so additional
  services or verified INI installations can be added without changing the dialog.
- Register only GTU initially. Do not imply that every INI institution has the
  same API or allow arbitrary credential destination URLs.
- Implement requests using browser fetch, without cookies, with cache disabled,
  timeouts, cancellation, and explicit HTTP and API-result error handling.
- Treat token payload data as untrusted metadata for listing programs. Validate
  its structure; authorization remains the university server's responsibility.
- Validate every downloaded catalog with the existing parser and retain only
  catalog fields needed by the planner. Never persist login responses, student
  profiles, passwords, or tokens in plans, backups, URLs, or caches.
- Keep SMS verification within the university login protocol. Do not silently
  retry authentication or automatically request additional messages.
- Show progress and actionable errors for invalid credentials, verification,
  unavailable programs, expired sessions, network errors, and blocked browser
  access. Clear secrets and cancel pending requests when the dialog closes.
- Let users retry failed catalog downloads. Disable import until all catalogs
  have loaded and validated, avoiding an accidental incomplete import.
- Preserve the app's existing navigation, offline planning, and JSON import.

## Verification

Add focused unit tests for the provider's request contract, SMS flow, token
metadata parsing, catalog validation, cancellation, and failure handling. Add a
browser check using mocked university responses for connecting, previewing all
programs, importing, preserving existing plans, and checking that secrets do not
enter saved workspace data. Run lint, unit tests, type checking, production build,
and relevant browser and GitHub Pages checks.

Real-account compatibility remains unverified until a student tests the flow in
their browser. Credentials should be entered in the application, not shared in
chat or committed as fixtures.

## Sources inspected

- https://ini.ge/products.php?p=university
- https://ini.ge/?lang=en
- https://vici.gtu.ge/
- Vici's public application and program-module JavaScript served on 2026-12-20.
