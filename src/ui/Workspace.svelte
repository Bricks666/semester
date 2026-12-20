<script lang="ts">
  import { sitePath } from '../site.ts';
  import { onMount } from 'svelte';
  import {
    deleteProgram, effectiveTheme, exploreSample, importPrograms, initialize,
    notice, online, openProgram, restoreNavigation, setTheme, systemDark,
  } from '../view-model/commands.ts';
  import type { Theme } from '../model/types.ts';
  import { colorSchemeQuery } from '../model/theme.ts';
  import { shell } from '../view-model/workspace.ts';
  import { active, program } from '../model/workspace.ts';
  import { dialog, viewTab } from '../view-model/interaction.ts';
  import { dismissStatistics } from '../view-model/tooltip.ts';
  import { transferPrefix } from '../navigation.ts';
  import Planner from './Planner.svelte';
  import Dialogs from './Dialogs.svelte';
  import GpaPlanner from './GpaPlanner.svelte';
  import Overview from './Overview.svelte';
  import StatisticsTooltip from './StatisticsTooltip.svelte';

  const vm = $derived(shell());
  const status = $derived(notice() || 'Your workspace is saved on this device');
  const model = $derived(program());
  const plan = $derived(active());
  let upload: HTMLInputElement;
  let menu: HTMLDivElement | undefined = $state();

  function positionMenu(event: Event & { currentTarget: HTMLDivElement }) {
    const menu = event.currentTarget;
    if (!menu.matches(':popover-open')) return;
    const anchor = document.querySelector('.program-actions-trigger')?.getBoundingClientRect();
    if (!anchor) return;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(10, Math.min(anchor.right - width, innerWidth - width - 10))}px`;
    menu.style.top = `${anchor.bottom + 8 + height < innerHeight ? anchor.bottom + 8 : Math.max(10, anchor.top - height - 8)}px`;
  }

  function receiveTransfer() {
    const fragment = location.hash;
    if (!fragment.startsWith(transferPrefix)) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    dialog.set({ kind: 'receive-plan', fragment });
  }

  onMount(() => {
    const media = matchMedia(colorSchemeQuery);
    const setDeviceTheme = () => systemDark.set(media.matches);
    const setConnection = () => online.set(navigator.onLine);
    const restore = () => { dialog.set(null); dismissStatistics(); restoreNavigation(); };
    setDeviceTheme();
    setConnection();
    initialize();
    receiveTransfer();
    media.addEventListener('change', setDeviceTheme);
    window.addEventListener('online', setConnection);
    window.addEventListener('offline', setConnection);
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', receiveTransfer);
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register(sitePath('sw.js')).catch(() => notice.set('Offline setup failed. Reload while connected to try again.'));
    }
    return () => {
      media.removeEventListener('change', setDeviceTheme);
      window.removeEventListener('online', setConnection);
      window.removeEventListener('offline', setConnection);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', receiveTransfer);
    };
  });

  $effect(() => { document.documentElement.dataset.theme = effectiveTheme(); });
  $effect(() => {
    document.body.classList.toggle('canvas-mode', vm.canvasMode);
    return () => document.body.classList.remove('canvas-mode');
  });
</script>

<div id="app">
  <aside class="sidebar">
    <a class="brand" href={sitePath('')} onclick={(event) => { event.preventDefault(); viewTab('overview'); }}>
      <img class="brand-icon" src={sitePath('icon.svg')} alt="" width="32" height="32" />
      semester<span class="brand-dot">.</span>
    </a>
    <div class="workspace-label">YOUR WORKSPACE</div>
    <div class="program-list">
      {#each vm.programs as item (item.id)}
        <div class="program-row" class:current={item.current}>
          <button class="program" class:current={item.current} data-program={item.id}
            onclick={() => { dialog.set(null); dismissStatistics(); openProgram(item.id); }}>
            <span>▤</span><span>{item.name}</span>
          </button>
          {#if item.current}
            <button class="program-actions-trigger" popovertarget="program-actions"
              aria-label={`Actions for saved program ${item.name}`} title={`Actions for ${item.name}`}>⋯</button>
          {/if}
        </div>
      {:else}
        <p class="muted">Your programs will appear here.</p>
      {/each}
    </div>
    <button class="import sidebar-import" data-upload="" onclick={() => upload.click()}>＋ Import a program</button>
    <button class="university-import-action" onclick={(event) => dialog.set({ kind: 'university-import', opener: event.currentTarget })}>Import from university</button>
    <div class="sidebar-bottom">
      <div class="local-note"><span class="status-dot"></span> Local by design<p>Your plans stay on your device.<br />No account. No distractions.</p></div>
      <label class="theme-label">Appearance
        <select id="theme" value={vm.theme} onchange={(event) => {
          setTheme(event.currentTarget.value as Theme);
          document.documentElement.dataset.theme = effectiveTheme();
        }}>
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </label>
    </div>
  </aside>
  <main>
    <header class="topbar">
      {#if vm.header}
        <div class="header-program">
          <div class="header-program-title"><h2 title={vm.header.name}>{vm.header.name}</h2><span class="program-tag">{vm.header.year} PROGRAM</span></div>
          <p>{vm.header.semesters} semesters <span>·</span> {vm.header.credits} credits <span>·</span> {vm.header.courses} courses</p>
        </div>
        <nav class="view-switch" aria-label="Workspace view">
          {#each vm.tabs as item (item.id)}
            <button data-view={item.id} aria-current={item.current ? 'page' : 'false'} onclick={() => viewTab(item.id)}>
              {#if item.id === 'gpa'}
                <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                  <rect x="5" y="2.5" width="14" height="19" rx="2" /><path d="M8 6h8v4H8zM8 14h2m4 0h2m-8 4h2" />
                </svg>
              {/if}
              {item.label}
            </button>
          {/each}
        </nav>
      {:else}
        <span class="workspace-welcome">Your workspace</span>
      {/if}
      <span class="offline"><span class="status-dot"></span>{vm.online ? 'Ready for offline planning' : 'Working offline'}</span>
    </header>
    <section class="content">
      {#if !vm.name}
        <section class="empty">
          <div class="empty-icon">▦</div><span class="program-tag">MAKE ROOM FOR WHAT'S NEXT</span>
          <h2>A clear path starts here.</h2>
          <p>Bring your university program into one connected view.<br />Plan semesters, explore prerequisites, and make every credit count.</p>
          <button class="primary" data-upload="" onclick={() => upload.click()}>＋ Import your program</button>
          <button class="university-import-action" onclick={(event) => dialog.set({ kind: 'university-import', opener: event.currentTarget })}>Import from university</button>
          <button id="sample" onclick={async () => { await exploreSample(); }}>Explore the example program ↗</button>
          <p class="small">JSON program files · Saved automatically · Works offline</p>
          <a class="gpa-link" href={sitePath('example/')}>Preview the example plan</a>
        </section>
      {/if}
      {#if model && plan}
        {#key plan.id}
          {#if vm.tab === 'canvas'}<Planner program={model} {plan} />
          {:else if vm.tab === 'gpa'}<GpaPlanner name={model.name} />
          {:else}<Overview program={model} {plan} />{/if}
        {/key}
      {/if}
      <footer><span>Made for the bigger picture.</span><span id="notice" role="status">{status}</span></footer>
    </section>
  </main>
  <input id="upload" type="file" accept=".json,application/json" multiple hidden bind:this={upload}
    onchange={async (event) => {
      const input = event.currentTarget;
      await importPrograms(Array.from(input.files ?? []));
      input.value = '';
    }} />
  {#if vm.name}
    <div id="program-actions" class="saved-program-actions" popover="auto" bind:this={menu}
      ontoggle={positionMenu} aria-label="Saved program actions">
      <span class="program-tag">SAVED PROGRAM</span><h3>{vm.name}</h3>
      <button id="rename" onclick={() => { menu?.hidePopover(); dialog.set({ kind: 'rename', opener: document.querySelector<HTMLElement>('.program-actions-trigger') ?? undefined }); }}>Rename saved program</button>
      <button id="transfer-plan" onclick={() => {
        menu?.hidePopover();
        if (plan) dialog.set({ kind: 'send-plan', plan, opener: document.querySelector<HTMLElement>('.program-actions-trigger') ?? undefined });
      }}>Export</button>
      <button id="delete" class="danger" onclick={() => {
        menu?.hidePopover();
        if (confirm(`Delete “${vm.name}” and its saved selections?`)) { deleteProgram(); }
      }}>Delete saved program</button>
    </div>
  {/if}
</div>

<Dialogs />
<StatisticsTooltip />

<style>
  .university-import-action { font-size: 12px; padding: 11px; }
  .sidebar > .university-import-action { margin-top: 8px; }
  @media (max-width: 640px) {
    .sidebar > .university-import-action { order: 5; width: 100%; margin-top: 0; }
  }
</style>
