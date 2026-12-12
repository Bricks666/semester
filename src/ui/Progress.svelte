<script lang="ts">
  import type { Statistics } from '../view-model/statistics.ts';
  import { hideStatistics, showStatistics } from '../view-model/tooltip.ts';
  let { data, label, className = '', interactive = true }: { data: Statistics; label: string; className?: string; interactive?: boolean } = $props();
</script>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
<div class="statistics-trigger {className}" data-statistics-trigger={interactive ? '' : undefined} tabindex={interactive ? 0 : undefined}
  aria-label={label} aria-describedby={interactive ? 'statistics-tooltip' : undefined}
  onmouseenter={(e) => { if (interactive) showStatistics(e.currentTarget, data); }} onmouseleave={(e) => hideStatistics(e.currentTarget)}
  onfocus={(e) => { if (interactive) showStatistics(e.currentTarget, data); }} onblur={(e) => hideStatistics(e.currentTarget)}>
  <div class="progress status-progress" role="progressbar" aria-label={label} aria-valuemin={0}
    aria-valuemax={Math.max(1, data.limit)} aria-valuenow={Math.min(data.included, Math.max(1, data.limit))} aria-valuetext={data.label}>
    {#each data.statuses as row (row.status)}
      <i class="progress-segment" data-status={row.status} data-value={row.credits} data-coverage={row.coverage} style:width={row.width + '%'} aria-hidden="true"></i>
    {/each}
  </div>
</div>
