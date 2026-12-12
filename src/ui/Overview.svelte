<script lang="ts">
  import { overviewData } from '../view-model/statistics.ts';
  import { openSemester, viewTab } from '../view-model/interaction.ts';
  import { dismissStatistics, hideStatistics, showStatistics } from '../view-model/tooltip.ts';
  import type { Plan, Program } from '../model/types.ts';
  import Progress from './Progress.svelte';
  import GpaMetric from './GpaMetric.svelte';
  let { program, plan, readOnly = false }: { program: Program; plan: Plan; readOnly?: boolean } = $props();
  const view = $derived(overviewData(program, plan));
</script>
<section class="overview" aria-label="Program overview">
  <div class="overview-intro"><div><h3>Your plan at a glance</h3><p class="muted">A little perspective before your next choice.</p></div></div>
  <div class="overview-progress-row">
    <section class="degree-progress-panel" aria-label="Degree progress">
      <div class="degree-progress-heading"><h3>Degree progress</h3><span data-stat="credits">{view.degree.progress.included}<small> / {view.degree.progress.limit} credits</small></span></div>
      <Progress data={view.degree.progress} label="Degree credits by study status" className="overview-progress-hover" interactive={!readOnly} />
      <div class="degree-progress-foot"><span data-stat="courses">{view.degree.courses} included courses</span><span>{view.degree.progress.percent}% finished{readOnly ? '' : ' · Hover or focus the bar for details'}</span></div>
      {#if !readOnly}<button class="gpa-link panel-link" data-view="canvas" onclick={() => viewTab('canvas')}>Continue planning →</button>{/if}
    </section>
    <GpaMetric value={view.degree.gpa} coverage={view.degree.gpaCoverage} link={!readOnly} />
  </div>
  <div class="planning-estimates">
    <section class="planning-estimate" aria-label="Estimated time remaining">
      <span class="program-tag">TIME REMAINING</span><strong data-estimate="semesters">{view.estimate.remainingSemesters + ' '}<small>{view.estimate.remainingSemesters === 1 ? 'semester' : 'semesters'}</small></strong>
      <span class="estimate-secondary" data-estimate="years">{view.years} {view.estimate.remainingYears === 1 ? 'year' : 'years'} at 2 semesters per year</span>
      <p>{view.estimate.remainingSemesters ? `From semester ${view.estimate.firstSemester} through ${view.estimate.lastSemester}, including open optional slots.` : 'All scheduled courses and slots are finished.'}</p>
    </section>
    <section class="planning-estimate" aria-label="Estimated weekly in-class hours">
      <span class="program-tag">REMAINING WEEKLY WORKLOAD</span><strong data-estimate="weekly-hours">{view.hours + ' '}<small>hours / week</small></strong>
      <span class="estimate-secondary">Average across remaining semesters</span><p>30 credits = 20 in-class hours per week. Based on unfinished included courses{view.estimate.openSlots ? '; open slots add hours once filled' : ''}.</p>
    </section>
  </div>
  <div class="overview-columns">
    <section class="overview-panel semester-schedule">
      <div class="panel-heading"><div><span class="program-tag">YOUR SEMESTER PLAN</span><h3>Schedule & workload</h3></div><span class="panel-icon">▥</span></div>
      <p class="muted">Scheduled in-class hours per week, using 30 credits = 20 hours.</p>
      <div class="semester-table-scroll"><table class="semester-schedule-table">
        <thead><tr><th>Semester</th><th>Credits</th><th>Hours / week</th><th>Status</th></tr></thead>
        <tbody>
          {#each view.semesters as row (row.semester)}
            <tr data-schedule-semester={row.semester}>
              <th scope="row">
                {#if readOnly}{row.name}{:else}
                  <button class="semester-open" data-semester={row.semester} data-statistics-trigger aria-describedby="statistics-tooltip" aria-label={`Open ${row.name} on canvas. ${row.progress.label}`}
                    onmouseenter={(event) => showStatistics(event.currentTarget, row.progress)} onmouseleave={(event) => hideStatistics(event.currentTarget)}
                    onfocus={(event) => showStatistics(event.currentTarget, row.progress)} onblur={(event) => hideStatistics(event.currentTarget)}
                    onclick={() => { dismissStatistics(); openSemester(row.semester); }}>{row.name} <span aria-hidden="true">↗</span></button>
                {/if}
                {#if row.openSlots}<small>{row.openSlots} open {row.openSlots === 1 ? 'slot' : 'slots'}</small>{/if}
              </th>
              <td data-semester-credits={row.semester}>{row.progress.included}</td><td data-semester-hours={row.semester}>{row.hours}</td>
              <td><div class="semester-statuses">
                {#each row.statuses as status (status.status)}
                  <span class="semester-status" data-status={status.status} data-value={status.credits} data-courses={status.courses}>
                    <i class="legend-dot state-{status.status}"></i>{status.name}{#if row.statuses.length > 1} <small>{status.courses}</small>{/if}
                  </span>
                {:else}<span class="semester-unplanned">{row.openSlots ? 'Not selected' : 'Empty'}</span>{/each}
              </div></td>
            </tr>
          {/each}
        </tbody>
      </table></div>
      <p class="chart-note">Transfer credits add no class hours. Repeated courses appear in each semester; degree credits count once. Open optional slots are excluded from hour estimates until filled.</p>
    </section>
    <section class="overview-panel group-progress">
      <div class="panel-heading"><div><span class="program-tag">EVERY CHOICE COUNTS</span><h3>Group requirements</h3></div><span class="panel-icon">◷</span></div>
      <div class="statistics-legend">{#each view.degree.progress.statuses as row (row.status)}<span><i class="legend-dot state-{row.status}"></i>{row.name}</span>{/each}</div>
      {#each view.groups as group (group.id)}
        <div class="requirement"><div><span>{group.name}</span><strong>{group.credits}<small> / {group.progress.limit} cr</small></strong></div>
          <Progress data={group.progress} label={`${group.name} credits by study status`} interactive={!readOnly} />
        </div>
      {/each}
    </section>
  </div>
</section>
