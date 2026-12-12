<script lang="ts">
  import { flushSync, onMount, tick } from 'svelte';
  import { activeId } from '../model/workspace.ts';
  import type { Plan, Program } from '../model/types.ts';
  import { createDrag } from '../view-model/drag.ts';
  import { canvasPosition, dialog, openReplacement, scrollTarget, showDetails } from '../view-model/interaction.ts';
  import { connectionPaths, grid } from '../view-model/canvas.ts';
  import { degreeStatistics } from '../view-model/statistics.ts';
  import { showAllLines, toggleLines, zoom } from '../view-model/workspace.ts';
  import { dismissStatistics } from '../view-model/tooltip.ts';
  import { SEMESTER_AXIS_WIDTH as axis } from '../layout.ts';
  import CourseControls from './CourseControls.svelte';
  import CourseDetails from './CourseDetails.svelte';
  import GpaMetric from './GpaMetric.svelte';
  import Progress from './Progress.svelte';
  let { program, plan, showTimeline }: { program: Program; plan: Plan; showTimeline?: () => void } = $props();
  const view = $derived(grid());
  const paths = $derived(connectionPaths());
  const degree = $derived(degreeStatistics(program, plan));
  const scale = $derived(zoom());
  const { preview, viewportAction } = createDrag();
  const drag = $derived(preview());
  let viewport = $state<HTMLDivElement>();
  let details = $state<HTMLElement>();
  let progress = $state<HTMLDivElement>();
  let workspace = $state<HTMLElement>();
  let badgePosition = $derived({ x: Math.max(8, Math.min((drag?.x ?? 0) + 16, (typeof window === 'undefined' ? 0 : innerWidth) - 230)),
    y: Math.max(8, Math.min((drag?.y ?? 0) + 18, (typeof window === 'undefined' ? 0 : innerHeight) - 90)) });
  const savedProgram = activeId();

  onMount(() => {
    const position = canvasPosition.get(savedProgram);
    if (position) {
      zoom.set(position.zoom);
      flushSync();
      viewport?.scrollTo(position.x, position.y);
    } else zoom.set(1);
    return () => dismissStatistics();
  });
  function rememberCanvas() {
    if (viewport) canvasPosition.set(savedProgram, { x: viewport.scrollLeft, y: viewport.scrollTop, zoom: zoom() });
  }
  function changeZoom(delta: number) {
    if (!viewport) return;
    const old = zoom(), next = Math.min(1.6, Math.max(.4, Math.round((old + delta) * 100) / 100));
    const padding = getComputedStyle(viewport);
    const originX = parseFloat(padding.paddingLeft) + axis, originY = parseFloat(padding.paddingTop);
    const x = (viewport.scrollLeft + viewport.clientWidth / 2 - originX) / old;
    const y = (viewport.scrollTop + viewport.clientHeight / 2 - originY) / old;
    zoom.set(next);
    flushSync();
    viewport?.scrollTo(originX + x * next - viewport.clientWidth / 2, originY + y * next - viewport.clientHeight / 2);
    rememberCanvas();
  }
  function reset() { zoom.set(1); flushSync(); viewport?.scrollTo(0, 0); rememberCanvas(); }
  function keepClickTargetClear(x: number, y: number) {
    if (!details || !workspace) return;
    const panel = details.getBoundingClientRect();
    if (x < panel.left || x > panel.right || y < panel.top || y > panel.bottom) return;
    const area = workspace.getBoundingClientRect(), gap = 12;
    if (x - area.left >= panel.width + gap * 2) {
      details.style.left = `${Math.min(x - area.left - panel.width - gap, area.width - panel.width - gap)}px`;
      details.style.right = 'auto';
    } else if (area.right - x >= panel.width + gap * 2) {
      details.style.left = `${x - area.left + gap}px`;
      details.style.right = 'auto';
    } else if (y - area.top >= area.bottom - y) {
      details.style.top = 'auto'; details.style.bottom = `${area.bottom - y + gap}px`;
      details.style.maxHeight = `${Math.max(0, y - area.top - gap * 2)}px`;
    } else {
      details.style.top = `${y - area.top + gap}px`; details.style.bottom = 'auto';
      details.style.maxHeight = `${Math.max(0, area.bottom - y - gap * 2)}px`;
    }
  }
  function inspect(event: MouseEvent, id: string, semester: number, replaceable: boolean) {
    if (event.detail > 1) return;
    dismissStatistics();
    details?.removeAttribute('style');
    showDetails(id, semester);
    flushSync();
    if (event.detail === 1 && (innerWidth > 640 || replaceable)) keepClickTargetClear(event.clientX, event.clientY);
  }
  function reveal(id: string) {
    if (!viewport || !details || !progress) return;
    const card = viewport.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"]`);
    const course = program.courses.find(item => item.id === id);
    const target = card ?? (course && viewport.querySelector<HTMLElement>(`[data-group="${CSS.escape(course.groupId)}"][data-group-semester="${course.semesters[0]}"]`));
    if (!target) return;
    const rect = target.getBoundingClientRect(), box = viewport.getBoundingClientRect(), panel = details.getBoundingClientRect();
    const left = box.left + axis + 12, top = Math.max(box.top, progress.getBoundingClientRect().bottom + 16);
    const right = innerWidth > 640 ? Math.min(box.right - 80, panel.left - 16) : box.right - 65;
    const bottom = innerWidth <= 640 ? Math.min(box.bottom - 70, panel.top - 16) : box.bottom - 70;
    viewport.scrollBy({ left: rect.left - left - Math.max(0, (right - left - rect.width) / 2),
      top: rect.top - top - Math.max(0, (bottom - top - rect.height) / 2), behavior: 'instant' });
    card?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
  }
  $effect(() => {
    const target = scrollTarget();
    if (!target || !viewport) return;
    void tick().then(() => {
      if (!viewport?.isConnected || scrollTarget() !== target) return;
      if ('semester' in target) {
        const row = viewport.querySelector<HTMLElement>(`[data-semester-row="${target.semester}"]`);
        if (row) viewport.scrollTop = parseFloat(row.style.top) * zoom();
      } else reveal(target.courseId);
      scrollTarget.set(null);
      rememberCanvas();
    });
  });
  $effect(() => {
    document.body.classList.toggle('canvas-dragging', !!drag);
    return () => document.body.classList.remove('canvas-dragging');
  });
</script>
{#if view}
  <section class="canvas-workspace" aria-label="Planning canvas" bind:this={workspace}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="planner-scroll" tabindex="0" aria-label="Semester course grid, scroll horizontally and vertically"
      bind:this={viewport} use:viewportAction onscroll={rememberCanvas}>
      <div class="canvas-world" style:width={`${axis + (view.width - axis) * scale}px`} style:height={`${view.height * scale}px`}>
        <div id="planner" data-width={view.width} data-height={view.height} style:width={`${view.width}px`} style:height={`${view.height}px`}
          style:transform={`translateX(${axis * (1 - scale)}px) scale(${scale})`}>
          <svg class="connections" width={view.width} height={view.height} aria-hidden="true">
            <defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="currentColor" /></marker></defs>
            {#each paths as edge (edge.key)}
              <path d={edge.d} class:highlighted={edge.highlighted} marker-end="url(#arrow)" data-source={edge.source}
                data-target={edge.target} stroke-dasharray={edge.alternative ? '5 4' : undefined} />
            {/each}
          </svg>
          {#each view.semesters as row (row.semester)}
            <div class="semester-row" data-semester-row={row.semester} style:top={`${row.y}px`} style:width={`${view.width}px`} style:height={`${row.height}px`}
              class:drop-blocked={!!drag?.reasons.get(row.semester)} class:drop-allowed={!!drag && !drag.reasons.get(row.semester)} class:drop-current={drag?.to === row.semester}></div>
          {/each}
          {#each view.blocks as block (block.titleId)}
            <section class="semester-group" class:choice-group={block.group.exclusive}
              class:drag-source={drag?.request.groupId === block.group.id && drag?.request.from === block.semester && drag?.request.slotIndex === undefined}
              data-group={block.group.id} data-group-semester={block.semester} aria-labelledby={block.titleId}
              style:left={`${block.x}px`} style:top={`${block.y}px`} style:width={`${block.width}px`} style:height={`${block.height}px`}>
              <header class="block-header">
                <button class="move-group" data-move-group={block.group.id} data-move-from={block.semester}
                  aria-label={`Move ${block.group.name} block from ${block.location}`} title="Drag to another semester or click to move"
                  onclick={(event) => dialog.set({ kind: 'move', source: { groupId: block.group.id, from: block.semester }, opener: event.currentTarget })}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" /></svg>
                </button>
                <h3 id={block.titleId}>{block.group.name}</h3>
                <p class="block-total">{block.groupCredits} / {block.group.limit} credits{block.group.exclusive ? ' · Choice group' : ''}</p>
                <p class="block-attendance">{block.group.core ? '' : `${block.courses.length} / ${block.slotCount} slots filled · `}{block.semesterCredits} credits {block.semester === 0 ? 'transferred' : 'this semester'}</p>
              </header>
              {#each block.cards as card (card.course.id)}
                <article class={`course ${card.status.included ? `selected status-${card.status.current}` : ''}`} class:blocked={card.status.reasons.length > 0} class:focused={card.focused}
                  class:drag-source={drag?.request.courseId === card.course.id && drag?.request.from === card.semester}
                  style:left={`${card.x - block.x}px`} style:top={`${card.y - block.y}px`} data-card={card.course.id} data-semester={card.semester}>
                  <button class="card-detail" data-focus={card.course.id} aria-label={`Details for ${card.course.name}`}
                    onclick={(event) => inspect(event, card.course.id, card.semester, card.status.replaceable)}
                    ondblclick={(event) => openReplacement(card.course.id, card.semester, event.currentTarget)}>
                    <span class="course-code">{card.course.code}</span><span class="course-kind">{card.course.core ? 'Core' : 'Optional'}</span>
                    <h4>{card.course.name}</h4>
                    {#if card.status.current === 'finished'}<span class="course-score" data-score-display={card.course.id}>{card.score}</span>{/if}
                    {#if card.repeat}<span class="repeat">{card.repeat}</span>{/if}
                  </button>
                  <CourseControls course={card.course} controls={card.status} />
                </article>
              {/each}
              {#each block.slots as slot (slot.slotIndex)}
                <button class="optional-slot" style:left={`${slot.x - block.x}px`} style:top={`${slot.y - block.y}px`}
                  data-slot-group={block.group.id} data-slot-index={slot.slotIndex} data-slot-semester={slot.semester}
                  class:drag-source={drag?.request.groupId === block.group.id && drag?.request.from === slot.semester && drag?.request.slotIndex === slot.slotIndex}
                  aria-label={`Choose course for ${block.group.name} slot ${slot.slotIndex + 1}`}
                  onclick={(event) => dialog.set({ kind: 'picker', groupId: block.group.id, index: slot.slotIndex, semester: slot.semester, opener: event.currentTarget })}>
                  <span class="slot-plus">＋</span><strong>Choose course</strong><small>{slot.label}</small>
                </button>
              {/each}
            </section>
          {/each}
          {#if view.transferEmpty}<p class="transfer-empty">Transfer credits · Drag courses or group slots here. Prerequisites are waived.</p>{/if}
        </div>
        <div class="semester-axis" style:width={`${axis}px`} style:height={`${view.height * scale}px`}>
          {#each view.semesters as row (row.semester)}
            <div class="semester-label" data-row-y={row.y} data-row-height={row.height} style:top={`${row.y * scale}px`} style:height={`${row.height * scale}px`}>
              <span>{row.year}</span><h4>{row.label}</h4><p>{row.credits} credits included</p>
            </div>
          {/each}
        </div>
      </div>
    </div>
    <div class="floating-progress" bind:this={progress}>
      <div class="floating-program"><span class="program-tag">YOUR STUDY PLAN</span><strong>{degree.name}</strong></div>
      <div class="floating-credit"><strong>{degree.progress.included}<small> / {degree.progress.limit} credits included</small></strong>
        <span class="floating-study">{degree.progress.statuses.map(row => `${row.credits} ${row.status}`).join(' · ')}</span>
        <Progress data={degree.progress} label="Degree credits by study status" />
      </div>
      <span class="floating-percent">{degree.progress.percent}<small>% finished</small></span>
      <GpaMetric value={degree.gpa} coverage={degree.gpaCoverage} compact />
    </div>
    <div class="canvas-tools" role="group" aria-label="Canvas controls">
      {#if showTimeline}<button class="show-timeline" onclick={showTimeline}>Timeline</button>{/if}
      <button id="zoom-in" aria-label="Zoom in" title="Zoom in" disabled={scale >= 1.6} onclick={() => changeZoom(.15)}>＋</button>
      <output id="zoom-level" aria-label="Zoom level">{Math.round(scale * 100)}%</output>
      <button id="zoom-out" aria-label="Zoom out" title="Zoom out" disabled={scale <= .4} onclick={() => changeZoom(-.15)}>−</button>
      <span class="tool-divider"></span><button id="reset-view" aria-label="Reset view" title="Reset zoom and position" onclick={reset}>⌖</button>
      <button id="lines" aria-label="Show all connections" aria-pressed={showAllLines()} title="Show all connections" onclick={toggleLines}>⌁</button>
    </div>
    <div class="canvas-legend">
      {#each degree.progress.statuses as row (row.status)}<span><i class="legend-dot state-{row.status}"></i>{row.name}</span>{/each}
      <span><i class="legend-dot available"></i>Empty slot</span><span><i class="legend-box"></i>Choice group</span>
    </div>
    <button id="open-add-semester" class="add-semester" aria-label="Add semester" disabled={program.semesters >= 40}
      onclick={(event) => dialog.set({ kind: 'semester', opener: event.currentTarget })}>＋ Add semester</button>
    <div class="canvas-hint">Drag cards or group headers to move</div>
    <CourseDetails bind:element={details} />
    {#if drag}
      <div class="canvas-drag-badge" class:drag-blocked={drag.blocked} role="status" style:left={`${badgePosition.x}px`} style:top={`${badgePosition.y}px`}>{drag.message}</div>
    {/if}
  </section>
{/if}

<style>
  .canvas-tools .show-timeline { font-size: 10px; font-weight: 650; }
</style>
