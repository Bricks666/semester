# Semester

An offline-first course planner built with Svelte, TypeScript, and Vite. No backend or account. Development requires Node.js 22.18 or later.

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

The production build writes static files to `dist`, including the workspace shell and a read-only example at `/example/`. Deploy that directory. Serve `/index.html` for `/programs/*` so locally created program links open on a fresh visit. Hosts that support `_redirects` can use the included rule. The TypeScript service worker is emitted as `dist/sw.js` and caches the full build for offline navigation.

The model in `src/model/workspace.ts` owns saved programs, navigation, persistence, and commands. Svelte runes provide shared state and derived data. The view models in `src/view-model` prepare the screen, canvas geometry, graph, and scores. Svelte components in `src/ui` render the workspace, canvas, SVG graph, dialogs, and pre-rendered example. The canvas uses a Svelte action for pointer handling and browser scroll APIs to maintain its viewport.

Import `program-examine.json`, or choose **Explore the example program**. Multiple JSON files are supported. Each program retains its own name and selections. Export creates a backup with selections that can be imported again.

Core courses are always included. Select optional prerequisites in earlier semesters to unlock dependent optional courses. “One of” conditions support alternatives; other condition lines are combined with AND. Missing or unrecognized prerequisites remain blocked. Group and module credit limits are enforced. Groups with more available credits than their limit are outlined, regardless of their numeric type. No semester credit cap is invented when absent from the file.

Courses listed in multiple semesters appear in each semester in the same column, are selected together, and count once toward catalog credit totals. Semester counters show credits associated with attendance in that semester. An earlier first appearance satisfies chronological prerequisite planning. Removing an optional prerequisite offers to remove affected optional dependents; core courses cannot be removed.

Use the status dropdown on an included card or in its details to mark it Selected, Ongoing, or Finished. Optional Selected/Ongoing cards have separate Replace and Clear actions. Finished choices cannot be replaced or cleared. Click course titles for details and highlighted dependency lines. Choose an empty optional slot and select a course in its picker (double-clicking a picker course title also selects it); existing study statuses and core inclusion remain unchanged. Dashed lines indicate alternative prerequisites. The grid scrolls horizontally on smaller screens. Theme follows system preferences unless changed.

All changes are saved to browser local storage. Storage failures appear in the status footer. Clearing browser data removes local plans; export backups before doing so. Offline caching is enabled in production builds only: open the preview once while connected, allow service-worker installation, then reload offline. Serve over HTTPS or localhost. No external font or runtime CDN is needed.

## Import format

The supplied example defines the supported format: `program`, `modules[].credit`, `modules[].groups[].creditLimit`, and `groups[].books[]` with nested `book` details and `semesters`. Course IDs must be unique, credits nonnegative and semesters integers 1–40. English names and `conditionsEng` take precedence; prerequisite references use `[123]` IDs and optional `One of:` clauses. Imports with malformed data are rejected without replacing other programs.

## Browser checks

With a production preview running on port 4173, run `npx playwright install chromium` once, then `npm run test:browser`. Optionally set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an existing Chromium executable. The check covers real import/rendering, prerequisite unlocking, selection and theme persistence, repeated-course alignment, dependency lines, an offline reload, and mobile page overflow.

## Overview and Canvas

Programs open on **Overview**, with degree credit totals, selected-course counts, semester attendance totals and progress for every group. Use **Continue planning** or the **Canvas** tab to plan. Click a semester bar to jump to that semester.

The canvas fills the workspace. Its floating progress panel tracks unique degree credits; the right toolbar controls zoom (40–160%), resets zoom and position, and toggles all prerequisite connections. Click a course title to highlight related connections and open details. Close details with ×; on phones they appear in a bottom sheet. Scroll in both directions to explore. Canvas position and zoom are retained per program while switching views in the current session; reloading restores the program, tab and open course details from the URL. Saved course selections persist across reloads.

### Semester group blocks

Each semester lays out its own group blocks side by side. The group's title, selected/required degree credits and selected semester credits appear inside its block, above horizontal rows of up to five course cards. Choice groups retain dashed outlines. Later semesters reuse the same horizontal space instead of reserving full-height columns for every group. Groups containing repeated courses keep a shared column so each appearance aligns vertically. Courses run horizontally and wrap after five cards per group; blocks and semester sections grow vertically to contain all rows. Groups remain side by side, with semester boundaries separating them; semester-table navigation jumps to the calculated boundary. Prerequisite arrows leave the bottom center of each source course card, follow the block gutters, and enter the top center of the dependent card.

Semester labels stay anchored to the left at a fixed readable width while the course canvas zooms. Their vertical boundaries track the scaled semester rows. Browser regression checks cover horizontal scrolling, zooming in/out, 40% and 160% zoom, and the gap between labels and course blocks.

## Navigation URLs

The URL path records the open program and its Overview, Canvas or GPA Planner tab; the `course` query parameter records the course details panel. For example: `/programs/<saved-program-id>/canvas?course=6103`. Opening/closing details, switching tabs and choosing programs support browser Back and Forward. Reloading, bookmarks and offline navigation restore the same location. Overview links use `/programs/<saved-program-id>/overview` and omit the course parameter. Old query-only navigation links are migrated to the path format. Unknown course IDs are removed; unavailable program links show a message and fall back to a locally saved program.

Program IDs refer to imports stored in this browser. A URL does not contain the program file or selections, so it cannot transfer a program to another device; use exported backups for that.

## Course inclusion and study statuses

Core groups require all available course credits: the sum of their course credits equals the group credit limit. Courses in these groups are automatically included and cannot be deselected. Other courses are optional and start unselected; credit limits and prerequisite conditions can lock them. Selecting an optional course adds it with Selected status.

Every included course occurrence has a study status: **Selected**, **Ongoing**, or **Finished**. These states all satisfy planning prerequisites in earlier semesters. Change status directly on the card or in its details. Status changes do not change plan inclusion or consume extra credits. Repeated occurrences can have independent statuses and count once toward degree totals. A course is Finished when every occurrence is Finished, Ongoing when no occurrence remains Selected but some are Ongoing, and Selected otherwise. Overview shows included credits, per-status credit totals and finished degree progress; canvas and Overview progress bars show separate Selected (purple), Ongoing (blue), and Finished (green) segments.

Existing saved programs and old v1 backups are migrated automatically: core courses are added, optional selections are preserved, and included courses without a valid study status become Selected. New v5 backups retain selections, shared slot placements, occurrence statuses, scores, predictions, transfer credits, and grading settings. Core prerequisites are protected when removing optional courses.

All statistical bars use the same status colors. Degree bars are proportional to required degree credits; the Overview uses one degree progress bar with per-status credits and course counts in the hover/focus details instead of repeating them in separate summary cards. Semester columns stack included credits by status and group requirement bars use each group credit limit. Unfilled space remains visible for the remaining requirement. Status totals also show course counts, and segment tooltips describe both credits and courses.

Horizontal status bars share a left origin: Selected provides the full included-credit background, Ongoing overlays the ongoing-plus-finished portion, and Finished overlays the finished portion. The visible order is Finished → Ongoing → Selected. Numeric status totals remain mutually exclusive, so courses and credits are never double-counted.

## Scores, GPA and predictions

Mark a course **Finished**, then enter its whole-number actual score (0–100) in the course details panel. The score and letter grade appear on its card. Current GPA is shown in Overview and the floating Canvas panel. Blank scores are excluded; zero is a valid failing score and contributes zero points. GPA is `sum(grade points × course credits) / sum(scored course credits)`. Repeated courses count once.

The **GPA Planner** tab (`/programs/<id>/gpa`) lists only included courses (Selected, Ongoing or Finished) with actual and expected score inputs and a live predicted GPA. Actual scores from Finished courses override expected scores. Unscored courses and unselected optional courses are excluded, and forecast coverage states how much of the included plan has scores. Expected scores never modify actual results or course status. Scores remain saved if a course's status changes, but actual scores only count while it is included and Finished.

Open **Grade settings** from the GPA Planner to edit grade cutoffs and GPA points for that program in a modal popup. Close it with ×, Escape, or the backdrop; focus returns to its opening button. The GPA Planner tab has a calculator icon. Old `/programs/<id>/settings` links redirect to the GPA Planner. Valid changes save automatically and recalculate results. The seven cutoffs must descend and F must begin at zero; GPA points must be within 0–4.

| Grade | Default score range | GPA points |
| --- | --- | --- |
| A — Excellent | 91–100 | 4.00 |
| B — Very good | 81–90 | 3.25 |
| C — Good | 71–80 | 2.50 |
| D — Satisfactory | 61–70 | 1.75 |
| E — Enough | 51–60 | 1.00 |
| FX — Did not pass | 41–50 | 0.00 |
| F — Failed | 0–40 | 0.00 |

Backups now use format v5 and retain actual scores, expected scores and per-program grade bands, as well as selections and statuses. Previous v1/v2/v3/v4 backups remain supported.

## Optional course slots

The canvas shows only included course cards and empty optional slots. Each elective group reserves the maximum number of distinct courses affordable within its credit limit (one slot for the sample elective groups; four for the Free Component). Group names and credit/slot totals stay inside their blocks. Choose an empty slot to open a modal picker; unselected courses appear only there, with credits and explanations for locked choices. Already chosen courses are excluded from the picker.

Use **Replace** (↔) on a Selected or Ongoing optional course to choose another course for the same slot. The replacement starts **Selected**. **Clear** (×) empties the slot. Neither action is offered for Finished courses. Replacements validate the resulting credit/prerequisite state before saving. A change that would invalidate a core or Finished dependent is blocked; other affected optional dependents require confirmation before being cleared. Cancelling keeps the original plan intact.

Slots retain their positions when neighbors are cleared, across reloads and backup restores. Existing selections migrate into slots automatically. Historical actual/expected scores are retained for removed courses but do not contribute to GPA while those courses are unselected. Other courses' study statuses remain unchanged.


Status statistics use one shared tooltip across the Overview degree progress bar, semester columns, group requirement bars and Canvas progress bar. Hover or keyboard-focus a bar to see aligned Selected/Ongoing/Finished rows with separate Credits and Courses columns. Counts reflect the hovered scope; repeated-course attendance is counted in its semester, while degree and group statistics count each course once. Tooltips remain within the viewport and can be dismissed with Escape.

On Canvas, only the progress bar exposes the status tooltip; semester rulers and group headers show their inline totals without tooltips. The shared tooltip table uses consistent status colors and separate numeric Credits/Courses columns, including zero totals. Hover and keyboard focus both work; scrolling keeps an active tooltip aligned with its source.

Saved-program actions live in the ⋯ menu beside the active program's name in the sidebar. The menu identifies the saved program by name and provides Rename saved program, Export backup and Delete saved program. Renaming changes the saved entry/file label, not the curriculum title from the imported program. Overview has no breadcrumb or duplicate import banner; use the sidebar to import. Continue planning lives inside the degree-progress panel, matching the GPA planning link.

Rename opens a styled in-app dialog with the current saved-program name selected. Save or Enter commits a trimmed, nonempty name; Cancel, Escape, the close button or backdrop dismisses the draft. Focus returns to the sidebar actions button.

Double-clicking a Selected or Ongoing optional course card opens its replacement picker. Double-clicking a core or Finished course does not open replacement. Status dropdowns and Clear/Replace controls retain their separate actions.

The shared page header displays program year, curriculum name, semester count, required credits and catalog course count immediately before the Overview/Canvas/GPA Planner tabs. This context stays visible when switching views; it is no longer repeated in the Overview body. On smaller screens it wraps above the tabs.

## Course relationship links

Prerequisite names in course details are links that focus the referenced course and reveal it on the canvas. If an optional prerequisite is not included, following the link adds it as Selected only when a slot is empty and prerequisite/credit checks pass. Full groups are not silently replaced; the group is revealed with an explanation instead. Existing study statuses and scores are preserved. Unknown external course references stay plain text.

Only course details show an **Unlocks** heading and the linked list of dependent courses, without explanatory copy. Canvas course cards do not show this list. These links use the same navigation and optional-selection checks, and keep the course query parameter and browser history in sync.

Open **View full graph** in a course’s details to explore all direct and indirect prerequisites and dependent courses. The popup preserves semester rows, course groups, and repeated-course alignment, highlights the chosen course, and includes unselected optional courses for context. Zoom, fit, or center the graph; click a course to open its details on the canvas. Viewing the graph does not change selections. Missing catalog references are listed explicitly.

## Moving courses, slots, and transfer credits

Use **Move to semester…** in course details, or **↕** in a group header. With a mouse, drag a course card, an empty optional slot, or a group header onto a destination row. Valid and blocked rows are highlighted, with an explanation near the pointer. Drag near an edge to scroll; Escape cancels.

The **Transfer credits** row recognizes completed study without requiring prerequisites to be present or satisfied. Transferred occurrences become Finished and their status is locked. Moving an occurrence to a regular semester resets it to Selected and restores normal prerequisite ordering checks. Historical actual and expected scores are retained. Repeated courses move one occurrence at a time, with independent statuses; degree credits count the course once.

Optional groups share one collection of slots, one credit limit, and one set of choices across every semester and the transfer area. Moving a selected optional course moves its slot. Moving a group moves that row’s slots, including empty slots. Other entrances of the group retain their slots and show the same shared total. Selecting a course in a transferred empty slot waives prerequisite checks and marks that occurrence Finished, while duplicate choices and credit limits remain enforced. A locked optional course can also transfer directly into an available slot. Blocks pack their remaining slots and courses without leaving gaps for moved items.

After a move, empty semesters disappear and remaining semesters are renumbered. **Add semester** inserts an empty semester before, between, or after existing semesters. A deliberately inserted empty semester remains available until used. All changes save automatically and are included in backups; older backup formats remain supported.

## Overview planning estimates

The overview shows remaining semesters and years, assuming two semesters per year. The estimate runs from the first unfinished course occurrence or unfilled optional slot to the last, including empty semesters between them. Completed and transferred occurrences do not add remaining study time.

Average remaining weekly in-class hours use **30 credits = 20 hours**, calculated from Selected and Ongoing course occurrences across that remaining semester range. Empty optional slots contribute hours only after a course is selected. Repeated courses contribute attendance workload in each unfinished semester; degree totals still count each course once.

A semester table replaces the credit bar chart. It lists scheduled credits, estimated weekly in-class hours, and status labels, with shared status details on hover/focus and a link to each semester on the canvas. Transfer credits show no class hours. Scheduled semester hours include all included course occurrences in that semester, while the headline remaining-workload estimate excludes Finished occurrences.
