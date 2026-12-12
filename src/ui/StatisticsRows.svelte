<script lang="ts">
  import type { Statistics } from '../view-model/statistics.ts';
  let { data }: { data: Statistics } = $props();
</script>
<div class="statistics-tooltip-heading"><span>Status</span><span>Credits</span><span>Courses</span></div>
{#each data.statuses as row (row.status)}
  <div class="statistics-tooltip-row">
    <span class="statistics-status"><i class="legend-dot state-{row.status}"></i>{row.name}</span>
    <strong data-status-credits={row.status}>{row.credits}</strong><strong data-status-courses={row.status}>{row.courses}</strong>
  </div>
{/each}
