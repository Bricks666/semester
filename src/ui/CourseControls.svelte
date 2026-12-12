<script lang="ts">
  import type { Course, StudyStatus } from '../model/types.ts';
  import type { CourseControls } from '../view-model/canvas.ts';
  import { STUDY_STATUSES } from '../domain.ts';
  import { openReplacement, selectCourse } from '../view-model/interaction.ts';
  import { statusName } from '../view-model/statistics.ts';
  let { course, controls, details = false, textActions = false }: {
    course: Course; controls: CourseControls; details?: boolean; textActions?: boolean;
  } = $props();
</script>
<div class="card-bottom" class:detail-course-actions={details} class:text-actions={textActions}>
  <span class="credit">{course.credits} <small>credits</small></span>
  <div class="course-actions">
    {#if controls.included}
      <select class="study-status" data-course-status={course.id} data-status-semester={controls.semester}
        disabled={controls.locked} title={controls.locked ? 'Transferred credits are Finished' : undefined}
        aria-label={`Study status for ${course.name}`} value={controls.current}
        onchange={(event) => selectCourse(course.id, event.currentTarget.value as StudyStatus, controls.semester)}>
        {#each STUDY_STATUSES as status (status)}<option value={status}>{statusName(status)}</option>{/each}
      </select>
      {#if controls.replaceable}
        <button class="replace-course" data-replace={course.id} aria-label={`Replace ${course.name}`} title="Replace optional course"
          onclick={(event) => openReplacement(course.id, controls.semester, event.currentTarget)}>{textActions ? 'Replace' : '↔'}</button>
        <button class="remove-course" data-select={course.id} aria-label={`Clear ${course.name}`} title="Clear optional course slot"
          onclick={() => selectCourse(course.id, 'unselected', controls.semester)}>{textActions ? 'Clear' : '×'}</button>
      {/if}
    {:else}
      <button class="select-course" data-select={course.id} aria-label={`Select ${course.name}`} title={controls.reasons.join(' ') || 'Select this optional course'}
        aria-disabled={controls.reasons.length ? true : undefined} onclick={() => selectCourse(course.id, 'selected', controls.semester)}>{controls.reasons.length ? '⊘ Locked' : '+ Select'}</button>
    {/if}
  </div>
</div>

<style>
  .text-actions { flex-wrap: wrap; gap: 6px; }
  .text-actions .course-actions { flex-wrap: wrap; gap: 5px; }
  .text-actions :is(button, select) { font-size: 12px; min-height: 44px; padding-inline: 7px; }
</style>
