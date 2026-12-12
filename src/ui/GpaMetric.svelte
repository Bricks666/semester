<script lang="ts">
  import { viewTab } from '../view-model/interaction.ts';
  let { value, coverage, compact = false, link = false }: { value: string; coverage: string; compact?: boolean; link?: boolean } = $props();
</script>
<div class={compact ? 'canvas-gpa' : 'metric metric-gpa'}>
  <span>CURRENT GPA</span><strong data-gpa="current">{value}</strong><small>{compact ? ' / 4.00' : 'out of 4.00'}</small>
  <p data-gpa="current-coverage">{coverage}</p>
  {#if link}<button class="gpa-link" data-view="gpa" onclick={() => viewTab('gpa')}>Plan your GPA →</button>{/if}
</div>
