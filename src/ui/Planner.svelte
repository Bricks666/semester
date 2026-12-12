<script lang="ts">
  import { onMount } from 'svelte';
  import type { Plan, Program } from '../model/types.ts';
  import { dismissStatistics } from '../view-model/tooltip.ts';
  import Canvas from './Canvas.svelte';
  import SemesterTimeline from './SemesterTimeline.svelte';

  let { program, plan }: { program: Program; plan: Plan } = $props();
  let narrow = $state(false);
  let map = $state(false);
  let timelineTop = $state(0);

  onMount(() => {
    const viewport = matchMedia('(max-width: 640px)');
    const update = () => { narrow = viewport.matches; };
    update();
    viewport.addEventListener('change', update);
    return () => viewport.removeEventListener('change', update);
  });

  function switchView(next: boolean) {
    dismissStatistics();
    map = next;
  }
</script>

{#if narrow && !map}
  <SemesterTimeline {program} {plan} bind:scrollTop={timelineTop} showMap={() => switchView(true)} />
{:else}
  <Canvas {program} {plan} showTimeline={narrow ? () => switchView(false) : undefined} />
{/if}
