<script lang="ts">
  import { tick } from 'svelte';
  import { dismissStatistics, keepStatistics, tooltip } from '../view-model/tooltip.ts';
  import StatisticsRows from './StatisticsRows.svelte';
  const view = $derived(tooltip());
  let element: HTMLDivElement | undefined = $state();
  function position() {
    const owner = tooltip()?.owner;
    if (!owner || !element) return;
    if (!owner.isConnected) { dismissStatistics(); return; }
    const anchor = owner.getBoundingClientRect(), box = element.getBoundingClientRect();
    const left = Math.max(10, Math.min(anchor.left + (anchor.width - box.width) / 2, innerWidth - box.width - 10));
    const below = anchor.bottom + 9;
    element.style.left = `${left}px`;
    element.style.top = `${below + box.height > innerHeight - 10 ? Math.max(10, anchor.top - box.height - 9) : below}px`;
  }
  function updatePosition() {
    const owner = tooltip()?.owner;
    if (owner && (owner.matches(':hover') || document.activeElement === owner)) position();
    else if (owner) dismissStatistics();
  }
  $effect(() => { if (view && element) void tick().then(position); });
</script>
<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && tooltip()) { event.preventDefault(); dismissStatistics(); } }} onresize={updatePosition} onscroll={updatePosition} />
{#if view}
  <div id="statistics-tooltip" class="statistics-tooltip" role="tooltip" bind:this={element}
    onmouseenter={keepStatistics} onmouseleave={() => { if (document.activeElement !== view?.owner) dismissStatistics(); }}>
    <StatisticsRows data={view.data} />
  </div>
{/if}
