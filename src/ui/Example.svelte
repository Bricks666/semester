<script lang="ts">
  import { sitePath } from '../site.ts';
  import type { Plan, Program } from '../model/types.ts';
  import Overview from './Overview.svelte';
  let { model, plan }: { model: Program; plan: Plan } = $props();
</script>
<main>
  <header class="topbar"><a class="brand" href={sitePath('')}><img class="brand-icon" src={sitePath('icon.svg')} alt="" width="32" height="32" />semester<span class="brand-dot">.</span></a></header>
  <section class="content">
    <p>This is a read-only example. <a href={sitePath('')}>Open the planner</a> to explore or import a program.</p>
    <Overview program={model} {plan} readOnly />
  </section>
</main>
