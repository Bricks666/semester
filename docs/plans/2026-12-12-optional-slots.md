# Optional course slots implementation plan

Approved by the user: optional groups show empty slots or chosen cards; unselected catalog courses appear only in a picker. Groups typically allow one course; the sample Free Component allows four. Each slot supports choosing, replacing and clearing unless its course is Finished. New choices and replacements start Selected. Replacement must retain other course statuses, validate credits/prerequisites atomically, protect core/Finished dependencies, and confirm any affected optional removals.

Add domain slot capacity, canonical slot assignments and atomic choose/replace/clear transitions. Persist slot assignments so clearing a slot does not shuffle its neighbors. Migrate existing selected optional courses into slots and retain academic data. Mixed-credit groups use the maximum number of distinct courses fitting the group credit limit; remaining slots can become locked when the actual chosen credits exhaust the budget.

Update layoutProgram to accept a plan, show only included courses and add empty slot occurrences. Keep five-card wrapping, semester blocks and repeated-course alignment. Optional group slot assignments apply across their semester appearances. Route arrows only through visible course occurrences.

Add a keyboard-accessible modal picker with eligible choices, credit values, prerequisite/credit explanations and exclusion of already chosen courses. Keep Replace/Clear controls separate from study-status controls. Finished courses expose neither action. Course URLs may still open details for known catalog courses, but no unselected cards are rendered.

Verify slot capacities, migration, stable assignments, atomic swaps, dependent-course confirmation/protection, status resets, scores/GPA persistence, placeholders, picker behavior and mobile/offline navigation. Adapt existing unit and browser tests to the selected-only canvas.
