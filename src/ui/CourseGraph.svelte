<script lang="ts">
  import { flushSync } from 'svelte';
  import { graphData } from '../view-model/course-graph.ts';
  import { dialog, followCourse } from '../view-model/interaction.ts';
  import { semesterName } from '../occurrences.ts';
  import Modal from './Modal.svelte';
  let { opener }: { opener?: HTMLElement } = $props();
  const graph = $derived(graphData());
  let viewport = $state<HTMLDivElement>();
  let scale = $state(1);
  const close = () => dialog.set(null);
  function setZoom(value: number, keepCenter = true) {
    if (!viewport) return;
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / scale;
    const y = (viewport.scrollTop + viewport.clientHeight / 2) / scale;
    scale = Math.min(1.6, Math.max(.15, value));
    flushSync();
    if (keepCenter) viewport?.scrollTo(x * scale - viewport.clientWidth / 2, y * scale - viewport.clientHeight / 2);
  }
  function center() {
    const root = graph?.courses.find(course => course.chosen);
    if (root) viewport?.scrollTo((root.x + root.width / 2) * scale - viewport.clientWidth / 2,
      (root.y + root.height / 2) * scale - viewport.clientHeight / 2);
  }
  function fit() {
    if (!graph || !viewport) return;
    setZoom(Math.min((viewport.clientWidth - 32) / graph.width, (viewport.clientHeight - 32) / graph.height), false);
    viewport?.scrollTo(0, 0);
  }
</script>
{#if graph}
  <Modal id="course-graph-dialog" className="course-graph-dialog" title="course-graph-title" {opener} {close}
    ready={() => { if (!viewport) return; setZoom(Math.min(1, (viewport.clientWidth - 32) / graph!.width), false); center(); }}>
    <header class="course-graph-header"><div><span class="program-tag">FULL COURSE GRAPH</span><h2 id="course-graph-title">{graph.root.name}</h2>
      <p>{graph.graph.ancestors.length} prerequisites · {graph.graph.descendants.length} dependent courses</p></div>
      <button class="close-course-graph" aria-label="Close course graph" onclick={close}>×</button></header>
    <div class="course-graph-toolbar">
      <div class="graph-status-legend"><span><i class="legend-dot state-selected"></i>Selected</span><span><i class="legend-dot state-ongoing"></i>Ongoing</span><span><i class="legend-dot state-finished"></i>Finished</span><span><i class="legend-dot available"></i>Unselected</span></div>
      <div class="graph-zoom-controls" role="group" aria-label="Course graph controls">
        <button data-graph-zoom="out" aria-label="Zoom out course graph" disabled={scale <= .15} onclick={() => setZoom(scale - .15)}>−</button>
        <output class="graph-zoom-level" aria-label="Course graph zoom">{Math.round(scale * 100)}%</output>
        <button data-graph-zoom="in" aria-label="Zoom in course graph" disabled={scale >= 1.6} onclick={() => setZoom(scale + .15)}>＋</button>
        <button data-graph-fit onclick={fit}>Fit graph</button><button data-graph-center onclick={center}>Center course</button>
      </div>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="course-graph-scroll" tabindex="0" aria-label="Full prerequisite and dependent course graph" bind:this={viewport}>
      <div class="course-graph-world" style:width={`${graph.width * scale}px`} style:height={`${graph.height * scale}px`}>
        <div class="course-graph-surface" style:width={`${graph.width}px`} style:height={`${graph.height}px`} style:transform={`scale(${scale})`}>
          <svg class="graph-connections" width={graph.width} height={graph.height} aria-hidden="true">
            <defs><marker id="graph-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="currentColor" /></marker></defs>
            {#each graph.edges as edge, index (index)}<path d={edge.d} marker-end="url(#graph-arrow)" class:graph-root-edge={edge.rootEdge}
              data-graph-source={edge.source} data-graph-target={edge.target} stroke-dasharray={edge.alternative ? '5 4' : undefined} />{/each}
          </svg>
          {#each graph.semesters as row (row.semester)}
            <div class="graph-semester-row" data-graph-semester={row.semester} style:top={`${row.y}px`} style:width={`${graph.width}px`} style:height={`${row.height}px`}>
              <div class="graph-semester-label"><span>{row.semester === 0 ? 'RECOGNIZED STUDY' : `YEAR ${Math.ceil(row.semester/2)}`}</span><h3>{semesterName(row.semester)}</h3></div>
            </div>
          {/each}
          {#each graph.groups as block (`${block.group.id}:${block.semester}`)}
            <section class="graph-group" class:graph-choice-group={block.group.exclusive} aria-label={block.group.name}
              style:left={`${block.x}px`} style:top={`${block.y}px`} style:width={`${block.width}px`} style:height={`${block.height}px`}><h3>{block.group.name}</h3></section>
          {/each}
          {#each graph.courses as item (`${item.course.id}:${item.semester}`)}
            <button class="graph-course status-{item.status}" class:graph-root={item.chosen} data-graph-course={item.course.id}
              aria-label={`Open details for ${item.course.name}`} style:left={`${item.x}px`} style:top={`${item.y}px`} style:width={`${item.width}px`} style:height={`${item.height}px`}
              onclick={() => followCourse(item.course.id, false)}>
              <span class="graph-course-kind">{item.kind}</span><span class="graph-course-code">{item.course.code}</span><strong>{item.course.name}</strong>
              <span class="graph-course-meta"><span>{item.course.credits} credits</span><span>{item.status[0].toUpperCase() + item.status.slice(1)}</span></span>
            </button>
          {/each}
        </div>
      </div>
    </div>
    <footer class="course-graph-footer"><span>Includes indirect relationships. Unselected optional courses are shown for context.</span>
      {#if graph.graph.missing.length}<span class="graph-missing">Unavailable references: {graph.graph.missing.map(id => `#${id}`).join(', ')}</span>
      {:else}<span>Click a course to open its details on the canvas.</span>{/if}
    </footer>
  </Modal>
{/if}
