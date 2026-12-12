# Full course graph

Add View full graph to course details. A native modal shows the chosen course, all transitive prerequisite ancestors and all transitive dependent descendants. Traverse each direction independently, deduplicate courses and handle cycles. Preserve all actual prerequisite edges between included nodes, including dashed OR alternatives. Report referenced prerequisite IDs missing from the program without inventing courses.

Reuse the existing semester/group layout and five-card wrapping. Graph groups display catalog courses for context, including unselected optional courses; viewing the graph must not change selections, statuses, scores, URL or main canvas position. Highlight the root and retain status colors. Repeated appearances remain aligned. Provide zoom, Fit graph, Center course, keyboard-accessible scrolling, close/Escape and focus restoration. Clicking a graph course explicitly returns to its main-canvas details without automatically selecting optional courses.

Initial zoom fits the available width and centers the chosen course; vertical scrolling keeps cards readable. Fit graph allows a complete overview. Native dialog traps focus and contains mobile scrolling. Test transitive closure, cycles, missing references, repeated courses, graph nodes/edges, read-only behavior, zoom, popup close/focus, mobile and offline use.
