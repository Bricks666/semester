<script lang="ts">
  import { academic, scoreFeedback } from '../view-model/academic.ts';
  import { dialog } from '../view-model/interaction.ts';
  import { semesterName } from '../occurrences.ts';
  import GpaMetric from './GpaMetric.svelte';
  import ScoreInput from './ScoreInput.svelte';
  let { name }: { name: string } = $props();
  const view = $derived(academic());
</script>
{#if view}
  <section class="gpa-planner">
    <div class="program-heading"><div><span class="program-tag">EXPLORE WHAT’S POSSIBLE</span><h2>GPA Planner</h2><p class="muted">{name} · Try expected scores without changing actual results.</p></div>
      <button id="open-grade-settings" aria-haspopup="dialog" onclick={(event) => dialog.set({ kind: 'grades', opener: event.currentTarget })}>Grade settings</button>
    </div>
    <div class="gpa-metrics">
      <GpaMetric value={view.current} coverage={view.currentCoverage} />
      <div class="metric metric-blue"><span>PREDICTED GPA</span><strong data-gpa="predicted">{view.predicted}</strong><small>out of 4.00</small><p data-gpa="predicted-coverage">{view.predictedCoverage}</p></div>
      <div class="metric metric-green"><span>FORECAST COVERAGE</span><strong data-gpa="coverage">{view.covered}<small> / {view.included} courses</small></strong><p data-gpa="missing">{view.missing}</p></div>
    </div>
    <p class="gpa-explanation">GPA is weighted by course credits. Finished actual scores override predictions. Only included courses with a score count; unselected optional courses do not affect the forecast.</p>
    <p id="gpa-feedback" class="input-feedback" role="status">{scoreFeedback()}</p>
    <p class="table-hint">↔ Scroll the table horizontally to edit actual and expected scores.</p>
    <div class="table-scroll"><table class="gpa-table">
      <thead><tr><th>Course</th><th>Credits</th><th>Status</th><th>Actual / 100</th><th>Expected / 100</th><th>Forecast grade</th></tr></thead>
      <tbody>
        {#each view.rows as { course, status, forecast } (course.id)}
          <tr>
            <th scope="row"><strong>{course.name}</strong><small>{course.semesters.map(semesterName).join(', ')} · {course.core ? 'Core' : 'Optional'}</small></th>
            <td>{course.credits}</td><td>{status}</td><td><ScoreInput {course} disabled={status !== 'finished'} /></td>
            <td><ScoreInput {course} kind="expectedScores" /><small class="actual-priority" data-actual-priority={course.id}>{forecast.actual}</small></td>
            <td data-forecast-grade={course.id}>{forecast.grade}</td>
          </tr>
        {/each}
      </tbody>
    </table></div>
  </section>
{/if}
