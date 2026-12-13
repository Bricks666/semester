# Semester

Semester is an offline-first course planner for university students. Import your degree program to see your courses on a semester-by-semester canvas, with prerequisite links, credit requirements, and optional course slots visible together.

The goal is to help you build a plan you can actually follow. Before moving a course or choosing an elective, you can see which prerequisites you need, what the choice unlocks, and how it affects your progress and workload. As you study, you can update the same plan with completed courses, transfer credits, and grades.

## What you can do

- **Explore your curriculum.** Follow prerequisite arrows or open a course’s full dependency graph.
- **Build a schedule.** Choose electives and move courses between semesters. Semester checks prerequisite order and credit limits and explains blocked choices.
- **See what’s left.** Track degree credits, estimated semesters remaining, and weekly class hours.
- **Plan your GPA.** Record actual grades and try expected grades to see how different results affect your credit-weighted GPA.

Your plans stay in your browser. The app works offline after the first connected visit. To send a copy of a program to another device, open its menu and choose **Export → Copy share link** or **Download JSON backup**. The saved-program address in your browser is local to your workspace.

## Try it

Choose **Explore the example program** in the app, open the read-only example at `/example/`, or import a program using [program-examine.json](program-examine.json) as a format reference.

To run the Svelte and TypeScript app locally, use Node.js 22.18 or later:

```sh
npm ci
npm run dev
```

Run `npm run build` to produce the static site in `dist/`. When deploying it, configure the host to serve `/index.html` for `/programs/*` so saved-program links open directly. The build includes a rule for hosts that support `_redirects`.


The GitHub Actions workflow runs lint, unit tests, the production build, and Chromium checks. Successful runs on `main` publish the artifact through the GitHub Pages environment when the repository uses **GitHub Actions** as its Pages publishing source. Use `npm run build:pages` and `npm run test:pages` to verify the `/semester/` deployment locally.
