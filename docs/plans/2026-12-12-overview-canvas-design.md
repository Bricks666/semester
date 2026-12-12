# Overview and canvas design

Approved by the user: “Do it”.

Default to an Overview page with total planned credits, selected courses, semester attendance totals and group requirement progress. Provide Overview/Canvas navigation and a Continue planning action. Retain program management, imports, backups, themes and saved selections.

Canvas occupies the remaining viewport below a compact header. Render the existing semester grid on a dotted surface, with floating top progress and a floating right toolbar for zoom in/out, reset and connection visibility. Course focus opens a closable floating right details panel, presented as a bottom sheet on phones. Provide a visible legend and live save/error feedback. Preserve per-program canvas scroll and zoom when changing views or selections; reload opens Overview.

Use the existing domain rules and named Reatom atoms. Separate view templates from grid rendering. Zoom scales the entire grid and its SVG consistently, with a sized wrapper for correct scrolling. Statistics distinguish unique degree credits from repeated semester attendance. Verify navigation, refreshed statistics, zoom/reset, preserved canvas position, details, mobile containment and offline navigation with browser tests.
