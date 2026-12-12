# Course planner design

Approved through the conversation on 2026-12-12.

Offline-first, English semester grid. Course cards show credits; SVG paths connect prerequisites. Semester rows have separators. Repeated semester entries represent attendance in both semesters, with a stable course column. Select a course globally and count its catalog credits once toward program/module/group totals. A prerequisite must be selected and begin in an earlier semester; its first appearance unlocks later planning, including the supplied Python course appearing in semesters 4 and 8. Outline groups whose available credits exceed their limit, regardless of numeric group type.

Import the supplied nested JSON format, validate it, and retain separate programs by filename. Rename/delete programs. Persist each mutation locally; display storage errors. Light/dark/system themes. No accounts or server. Confirm removal of transitive dependents. Unknown nonempty conditions block selection rather than silently passing. No arbitrary semester credit cap because the format provides none.

Use Vite, browser JavaScript modules, Reatom v1001 named atoms and computed state, SVG relationships, service-worker app-shell caching. Responsive grid scrolls horizontally. Native keyboard-accessible controls and live status feedback. Unit-test import validation, prerequisite AND/OR, credit/exclusivity enforcement, and cascading removals. Production build plus browser smoke checks.
