<script lang="ts">
  import { details } from '../view-model/canvas.ts';
  import { closeDetails, dialog, followCourse, openGraph, showOccurrence } from '../view-model/interaction.ts';
  import CourseControls from './CourseControls.svelte';
  import ScoreInput from './ScoreInput.svelte';
  let { element = $bindable(), sheet = false }: { element?: HTMLElement; sheet?: boolean } = $props();
  const view = $derived(details());
  function link(event: MouseEvent, id: string) {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      followCourse(id);
    }
  }
</script>
<section id="details" class="floating-details" class:sheet aria-label="Course details" hidden={!view} bind:this={element}>
  {#if view}
    <button id="close-details" class="close-details" aria-label="Close course details" onclick={closeDetails}>×</button>
    <div class="detail-panel">
      <div>
        <span class="program-tag">{view.course.core ? 'CORE' : 'OPTIONAL'} COURSE · {view.course.code}</span>
        <h3>{view.course.name}</h3><p>{view.course.credits} credits · {view.locations.map(location => location.label).join(', ')} · {view.group}</p>
        {#if view.course.core}<p class="core-note">Always included in your program.</p>{/if}
        {#if view.locations.length > 1}
          <label class="detail-occurrence">Occurrence<select data-detail-occurrence aria-label="Course occurrence" value={view.semester}
            onchange={(event) => showOccurrence(Number(event.currentTarget.value))}>
            {#each view.locations as location (location.value)}<option value={location.value}>{location.label}</option>{/each}
          </select></label>
        {/if}
        {#if view.semester === 0}<p class="core-note">Recognized credits · Prerequisites waived · Finished status is locked.</p>{/if}
        <CourseControls course={view.course} controls={view.status} details textActions={sheet} />
        {#if view.actual}<label class="score-editor">Actual score <span><ScoreInput course={view.course} /> <small>/ 100</small></span></label>{/if}
        <button class="move-course" data-move-course={view.course.id} data-move-from={view.semester} onclick={(event) =>
          dialog.set({ kind: 'move', source: { courseId: view!.course.id, from: view!.semester }, opener: event.currentTarget })}>Move to semester…</button>
        <button class="view-course-graph" data-open-course-graph={view.course.id} onclick={(event) => openGraph(view!.course.id, event.currentTarget)}>View full graph ↗</button>
      </div>
      <div>
        <h4>Prerequisites</h4>
        {#each view.prerequisites as clause, clauseIndex (clauseIndex)}
          <p>{clause.any ? 'One of: ' : ''}{#each clause.links as item, index (index)}{index ? clause.any ? ' or ' : ' + ' : ''}
            <span class={item.met ? 'met' : 'unmet'}>
              {#if item.href}<a href={item.href} class="course-relation-link" data-course-link={item.id} title={item.name} onclick={(event) => link(event, item.id)}>{item.name}</a>{:else}{item.name}{/if}
            </span>
          {:else}{clause.text}{/each}</p>
        {:else}<p>No prerequisites. Start here.</p>{/each}
        {#if view.status.reasons.length}<p class="blocking-reason">{#each view.status.reasons as reason, index (index)}{#if index}<br />{/if}{reason}{/each}</p>
        {:else}<p class="met">{view.summary}</p>{/if}
      </div>
      <section class="detail-dependents">
        <h4>Unlocks</h4>
        {#if view.unlocks.length}
          <ul>{#each view.unlocks as item (item.id)}<li><a href={item.href} class="course-relation-link" data-course-link={item.id} title={item.name} onclick={(event) => link(event, item.id)}>{item.name}</a></li>{/each}</ul>
        {:else}<p>None</p>{/if}
      </section>
    </div>
  {/if}
</section>

<style>
  .floating-details.sheet {
    position: relative;
    inset: auto;
    width: auto;
    max-height: none;
    overflow: visible;
    border: 0;
    box-shadow: none;
  }
  .sheet .close-details { min-width: 44px; min-height: 44px; }
</style>
