<script lang="ts">
  import { errorMessage, moveCourse, program } from '../model/workspace.ts';
  import type { MoveSource } from '../model/types.ts';
  import { dialog, moveOptions, scrollTarget } from '../view-model/interaction.ts';
  import { semesterName } from '../occurrences.ts';
  import Modal from './Modal.svelte';
  let { source, opener }: { source: Partial<MoveSource>; opener?: HTMLElement } = $props();
  const course = $derived(program()?.courses.find(item => item.id === source.courseId));
  const group = $derived(program()?.groups.find(item => item.id === source.groupId));
  const sources = $derived(course?.semesters ?? (source.from === undefined ? [] : [source.from]));
  let from = $state<number>();
  const semester = $derived(from ?? source.from ?? sources[0]);
  const targets = $derived(moveOptions({ ...source, from: semester }));
  let to = $state<number>();
  let error = $state('');
  const count = $derived(group?.slotSemesters?.filter(slot => slot.includes(semester)).length
    ?? program()?.courses.filter(item => item.groupId === group?.id && item.semesters.includes(semester)).length ?? 0);
  const close = () => dialog.set(null);
  function move() {
    try {
      if (to === undefined) return;
      const destination = moveCourse({ ...source, from: semester, to });
      if (destination !== undefined) scrollTarget.set({ semester: destination });
      close();
    } catch (cause) { error = errorMessage(cause); }
  }
</script>
<Modal id="move-dialog" className="move-dialog" title="move-title" {opener} {close}>
  <button class="close-move" aria-label="Close move dialog" onclick={close}>×</button>
  <span class="program-tag">MOVE {course ? 'COURSE' : 'SEMESTER BLOCK'}</span><h2 id="move-title">{course?.name ?? group?.name}</h2>
  <p>Transfer credits waive prerequisites and are locked as Finished. Moving to a semester resets that occurrence to Selected. Empty semesters are removed and renumbered.</p>
  <label class="move-source">Move from semester<select aria-label="Move from semester" value={semester}
    onchange={(event) => { from = Number(event.currentTarget.value); to = undefined; }}>
    {#each sources as value (value)}<option {value}>{semesterName(value)}</option>{/each}
  </select></label>
  <p class="move-summary">{course ? sources.length > 1 ? 'Only this semester’s occurrence will move.' : 'Choose a destination semester.'
    : `${count} ${group?.slotSemesters ? 'slots' : 'courses'} will move together, including empty slots. Other semesters of this group stay in place.`}</p>
  <div class="move-targets" role="group" aria-label="Destination semester">
    {#each targets as target (target.to)}
      <button class="move-target" data-move-target={target.to} aria-pressed={to === target.to} disabled={!!target.restriction}
        onclick={() => { to = target.to; error = ''; }}><strong>{target.name}</strong>
        <span>{target.restriction || (target.to === 0 ? 'Recognized credits · Finished' : target.to < semester ? 'Move earlier · Selected' : 'Move later · Selected')}</span></button>
    {/each}
  </div>
  <p class="move-error" role="alert">{error}</p>
  <div class="move-actions"><button data-cancel-move onclick={close}>Cancel</button><button class="primary" data-confirm-move disabled={to === undefined} onclick={move}>Move</button></div>
</Modal>
