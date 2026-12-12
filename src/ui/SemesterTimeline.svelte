<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Plan, Program } from '../model/types.ts';
  import { details, timeline } from '../view-model/canvas.ts';
  import { closeDetails, dialog, scrollTarget, showDetails } from '../view-model/interaction.ts';
  import { degreeStatistics, statusName } from '../view-model/statistics.ts';
  import { dismissStatistics } from '../view-model/tooltip.ts';
  import CourseDetails from './CourseDetails.svelte';
  import Modal from './Modal.svelte';
  import Progress from './Progress.svelte';

  let { program, plan, showMap, scrollTop = $bindable() }: {
    program: Program; plan: Plan; showMap: () => void; scrollTop: number;
  } = $props();
  const semesters = $derived(timeline() ?? []);
  const totals = $derived(degreeStatistics(program, plan));
  const courseDetails = $derived(details());
  let viewport: HTMLDivElement;
  let visibleSemester = $state(0);
  let opener = $state<HTMLElement>();
  let sheetCourse = '';

  function jump(semester: number, courseId?: string) {
    if (!viewport) return;
    const row = viewport.querySelector<HTMLElement>(`[data-timeline-semester="${semester}"]`);
    const card = courseId && row?.querySelector<HTMLElement>(`[data-timeline-course="${CSS.escape(courseId)}"]`);
    const target = card || row;
    if (!target) return;
    viewport.scrollTop += target.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 12;
    visibleSemester = semester;
    scrollTop = viewport.scrollTop;
  }

  function rememberPosition() {
    scrollTop = viewport.scrollTop;
    const edge = viewport.getBoundingClientRect().top + 20;
    const rows = [...viewport.querySelectorAll<HTMLElement>('[data-timeline-semester]')];
    const atEnd = scrollTop > 0 && viewport.scrollHeight - scrollTop - viewport.clientHeight < 2;
    const nearest = atEnd ? rows.at(-1) : rows.findLast(row => row.getBoundingClientRect().top <= edge) ?? rows[0];
    if (nearest) visibleSemester = Number(nearest.dataset.timelineSemester);
  }

  function inspect(event: MouseEvent & { currentTarget: HTMLButtonElement }, id: string, semester: number) {
    dismissStatistics();
    opener = event.currentTarget;
    showDetails(id, semester);
  }

  onMount(() => {
    const initial = courseDetails;
    if (scrollTop) viewport.scrollTop = scrollTop;
    else if (initial && !scrollTarget()) jump(initial.semester, initial.course.id);
    rememberPosition();
    return dismissStatistics;
  });

  $effect(() => {
    const target = scrollTarget();
    if (!target || !semesters.length) return;
    void tick().then(() => {
      if (!viewport?.isConnected || scrollTarget() !== target) return;
      if ('semester' in target) jump(target.semester);
      else if (courseDetails) jump(courseDetails.semester, target.courseId);
      scrollTarget.set(null);
    });
  });

  $effect(() => {
    const id = courseDetails?.course.id ?? '';
    if (id === sheetCourse) return;
    sheetCourse = id;
    if (!id) return;
    void tick().then(() => {
      const sheet = document.querySelector('#timeline-course-details');
      if (sheet) sheet.scrollTop = 0;
    });
  });
</script>

<section class="semester-timeline" aria-label="Semester timeline">
  <header class="timeline-toolbar">
    <div class="timeline-nav">
      <select aria-label="Jump to semester" value={visibleSemester} onchange={(event) => jump(Number(event.currentTarget.value))}>
        {#each semesters as row (row.semester)}<option value={row.semester}>{row.label}</option>{/each}
      </select>
      <button onclick={showMap}>Map</button>
      <button disabled={program.semesters >= 40} aria-label="Add semester"
        onclick={(event) => dialog.set({ kind: 'semester', opener: event.currentTarget })}>＋</button>
    </div>
    <div class="timeline-totals">
      <span><strong>{totals.progress.included} / {totals.progress.limit}</strong> credits included</span>
      <span>GPA <strong data-gpa="current">{totals.gpa}</strong></span>
    </div>
    <Progress data={totals.progress} label="Degree credits by study status" />
  </header>
  <div class="timeline-scroll" bind:this={viewport} onscroll={rememberPosition}>
    {#each semesters as row (row.semester)}
      <section class="timeline-semester" data-timeline-semester={row.semester} aria-labelledby={`timeline-semester-${row.semester}`}>
        <header class="semester-heading">
          <h2 id={`timeline-semester-${row.semester}`}>{row.label}</h2>
          <span>{row.credits} credits</span>
        </header>
        {#each row.groups as block (block.titleId)}
          <section class="timeline-group" class:choice={block.group.exclusive} aria-labelledby={`timeline-${block.titleId}`}>
            <header class="timeline-group-header">
              <div>
                <h3 id={`timeline-${block.titleId}`}>{block.group.name}</h3>
                <p>{block.semesterCredits} credits{block.group.exclusive ? ' · Choice group' : ''}{block.group.core ? '' : ` · ${block.courses.length} / ${block.slotCount} slots filled`}</p>
              </div>
              <button class="group-move" aria-label={`Move ${block.group.name} block from ${row.label}`}
                onclick={(event) => dialog.set({ kind: 'move', source: { groupId: block.group.id, from: row.semester }, opener: event.currentTarget })}>Move</button>
            </header>
            {#each block.cards as card (card.course.id)}
              <button class="timeline-course" class:focused={card.focused} data-timeline-course={card.course.id}
                aria-label={`Details for ${card.course.name}`} onclick={(event) => inspect(event, card.course.id, row.semester)}>
                <span class="timeline-course-name">{card.course.name}</span>
                <span class="timeline-course-credits">{card.course.credits} cr</span>
                <span class="timeline-course-meta"><i class={`legend-dot state-${card.status.current}`}></i>{statusName(card.status.current)}</span>
                {#if card.repeat}<span class="timeline-repeat">{card.repeat}</span>{/if}
                {#if card.status.current === 'finished' && plan.scores[card.course.id] !== undefined}<span class="timeline-repeat">{card.score}</span>{/if}
              </button>
            {/each}
            {#each block.slots as slot (slot.slotIndex)}
              <button class="timeline-slot" data-slot-group={block.group.id} data-slot-index={slot.slotIndex}
                aria-label={`Choose course for ${block.group.name} slot ${slot.slotIndex + 1}`}
                onclick={(event) => dialog.set({ kind: 'picker', groupId: block.group.id, index: slot.slotIndex, semester: row.semester, opener: event.currentTarget })}>
                <span>＋ Choose course</span><small>{slot.label}</small>
              </button>
            {/each}
          </section>
        {:else}
          <p class="timeline-empty">{row.semester === 0 ? 'No transferred courses yet.' : 'No courses scheduled.'}</p>
        {/each}
      </section>
    {/each}
  </div>

  {#if courseDetails}
    <Modal id="timeline-course-details" className="timeline-course-sheet" title="timeline-course-title" {opener} close={closeDetails}>
      <span class="sr-only" id="timeline-course-title">{courseDetails.course.name}</span>
      <CourseDetails sheet />
    </Modal>
  {/if}
</section>

<style>
  .semester-timeline { display: flex; flex: 1; min-height: 0; flex-direction: column; background: var(--bg); }
  .timeline-toolbar { flex: none; padding: 9px 14px 12px; background: var(--panel); border-bottom: 1px solid var(--border); }
  .timeline-nav { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; }
  .timeline-nav :is(select, button) { min-height: 44px; font-size: 13px; font-weight: 600; }
  .timeline-totals { display: flex; justify-content: space-between; gap: 8px; margin: 9px 0 0; color: var(--muted); font-size: 11px; }
  .timeline-totals strong { color: var(--ink); }
  .timeline-toolbar :global(.progress) { margin-top: 7px; }
  .timeline-scroll { overflow: auto; overscroll-behavior: contain; flex: 1; min-height: 0; padding: 0 14px max(12px, env(safe-area-inset-bottom)); }
  .timeline-semester { padding: 12px 0 17px; border-bottom: 1px solid var(--border); }
  .semester-heading, .timeline-group-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .semester-heading { margin-bottom: 8px; }
  .semester-heading h2 { font-size: 17px; margin: 0; }
  .semester-heading span, .timeline-group-header p, .timeline-empty { color: var(--muted); font-size: 11px; }
  .timeline-empty { margin: 0; }
  .timeline-group { display: grid; gap: 6px; padding: 8px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel); }
  .timeline-group + .timeline-group { margin-top: 8px; }
  .timeline-group.choice { border-color: var(--choice-border); border-style: dashed; }
  .timeline-group-header { padding-left: 3px; }
  .timeline-group-header h3 { margin: 0; font-size: 13px; overflow-wrap: anywhere; }
  .timeline-group-header p { margin: 3px 0 0; }
  .group-move { min-height: 44px; font-size: 11px; }
  .timeline-course { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; text-align: left; gap: 4px 10px; padding: 9px 10px; min-height: 54px; background: var(--card); }
  .timeline-course.focused { border-color: var(--green); background: var(--soft); }
  .timeline-course-name { font-size: 13px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
  .timeline-course-credits { font-size: 11px; color: var(--ink); font-weight: 600; }
  .timeline-course-meta { display: flex; align-items: center; gap: 5px; }
  .timeline-course-meta, .timeline-repeat { grid-column: 1 / -1; color: var(--muted); font-size: 10px; }
  .timeline-course-meta i { flex: none; }
  .timeline-slot { display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left; border-style: dashed; min-height: 44px; font-size: 12px; }
  .timeline-slot small { color: var(--muted); font-size: 10px; text-align: right; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  :global(.timeline-course-sheet) { position: fixed; inset: auto 0 0; margin: 0 auto; padding: 0 0 env(safe-area-inset-bottom); width: 100%; max-width: 100%; max-height: 80dvh; overflow: auto; overscroll-behavior: contain; border: 1px solid var(--border); border-radius: 18px 18px 0 0; background: var(--panel); color: var(--ink); }
  :global(.timeline-course-sheet::backdrop) { background: rgb(25 20 38 / .42); }
  :global(.timeline-course-sheet .detail-panel) { padding: 20px 16px; }
  :global(.timeline-course-sheet .detail-panel > div:first-child) { padding-top: 15px; }
  :global(.timeline-course-sheet :is(.move-course, .view-course-graph)) { min-height: 44px; }
</style>
