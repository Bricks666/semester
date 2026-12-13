<script lang="ts">
  import { onMount } from 'svelte';
  import type { SavedProgram } from '../model/types.ts';
  import { errorMessage } from '../model/workspace.ts';
  import { downloadBackup, importTransfer, prepareTransfer, previewTransfer } from '../view-model/phone-transfer.ts';
  import Modal from './Modal.svelte';

  let { plan, fragment, opener, close }: {
    plan?: SavedProgram; fragment?: string; opener?: HTMLElement; close: () => void;
  } = $props();
  let outgoing = $state<Awaited<ReturnType<typeof prepareTransfer>>>();
  let incoming = $state<Awaited<ReturnType<typeof previewTransfer>>>();
  let linkInput = $state<HTMLInputElement>();
  let error = $state('');
  let feedback = $state('');

  onMount(() => {
    let mounted = true;
    const fail = (cause: unknown) => { if (mounted) error = errorMessage(cause); };
    if (plan) prepareTransfer(plan, location.href).then(value => { if (mounted) outgoing = value; }, fail);
    if (fragment) previewTransfer(fragment).then(value => { if (mounted) incoming = value; }, fail);
    return () => { mounted = false; };
  });

  async function copyLink() {
    if (!outgoing) return;
    try {
      await navigator.clipboard.writeText(outgoing.link);
      feedback = 'Share link copied.';
    } catch {
      linkInput?.focus();
      linkInput?.select();
      feedback = 'Link selected. Copy it from the text field.';
    }
  }

  function accept() {
    if (!incoming) return;
    try {
      importTransfer(incoming.archive);
      close();
    } catch (cause) {
      error = errorMessage(cause);
    }
  }
</script>

<Modal id="phone-transfer" className="rename-dialog phone-transfer" title="phone-transfer-title" {opener} {close}>
  <button class="close-rename" aria-label="Close transfer dialog" onclick={close}>×</button>
  <h2 id="phone-transfer-title">{plan ? 'Export' : 'Import shared plan'}</h2>
  {#if plan}
    <strong class="transfer-name">{plan.name}</strong>
    {#if outgoing}
      {#if outgoing.loopback}
        <p>This address points to this device. To share it with another device, use a shared app address or send the backup file.</p>
      {:else}
        {#if outgoing.qr}
          <p>Scan the QR code on another device, then choose <strong>Import plan</strong>.</p>
        {:else}
          <p>Open the link on another device to import the plan.</p>
        {/if}
      {/if}
      {#if outgoing.qr}
        <svg class="transfer-qr" style:--qr-size="{outgoing.qr.size}px" viewBox="0 0 {outgoing.qr.size} {outgoing.qr.size}" role="img" aria-label="Plan transfer QR code" shape-rendering="crispEdges">
          <rect width={outgoing.qr.size} height={outgoing.qr.size} fill="white" />
          <path d={outgoing.qr.path} fill="black" />
        </svg>
      {:else}
        <p>This plan is too large for a single QR code.</p>
      {/if}
      <p>Anyone with the link or QR code can read the plan and its grades.</p>
      <label for="phone-transfer-link">Share link</label>
      <p id="share-link-note">Use this link to send a copy of the plan. The address in your browser opens a plan saved on this device.</p>
      <input id="phone-transfer-link" aria-describedby="share-link-note" readonly value={outgoing.link} bind:this={linkInput} />
      <p class="transfer-feedback" role="status">{feedback}</p>
    {:else if !error}
      <p role="status">Preparing transfer…</p>
    {/if}
    <div class="transfer-actions">
      <button onclick={() => downloadBackup(plan)}>Download JSON backup</button>
      {#if outgoing}<button class="primary" onclick={copyLink}>Copy share link</button>{/if}
    </div>
  {:else if incoming}
    <strong class="transfer-name">{incoming.archive.name}</strong>
    <p>{incoming.title} · {incoming.courses} courses</p>
    <p>Save this plan as a new copy on this device.</p>
    <div class="transfer-actions">
      <button onclick={close}>Cancel</button>
      <button class="primary" onclick={accept}>Import plan</button>
    </div>
  {:else if !error}
    <p role="status">Reading shared plan…</p>
  {/if}
  {#if error}<p class="rename-error" role="alert">{error}</p>{/if}
</Modal>

<style>
  .transfer-name { display: block; overflow-wrap: anywhere; }
  p { margin: 12px 0; }
  .transfer-qr {
    display: block;
    width: min(100%, 400px);
    width: max(min(100%, 2 * var(--qr-size)), round(down, min(100%, 400px), var(--qr-size)));
    height: auto;
    margin: 14px auto;
    border-radius: 6px;
  }
  label { display: block; font-size: 12px; margin: 9px 0; }
  .transfer-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 16px; }
  .transfer-actions button { font-size: 13px; }
  .transfer-feedback:empty { margin: 0; }
</style>
