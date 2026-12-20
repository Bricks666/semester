<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { parseProgram } from '../domain.ts';
  import { universityProviders } from '../imports/providers.ts';
  import type { AccountProgram, UniversitySession } from '../imports/types.ts';
  import type { Catalog } from '../model/types.ts';
  import { addPrograms, errorMessage, online } from '../model/workspace.ts';
  import Modal from './Modal.svelte';

  let { opener, close }: { opener?: HTMLElement; close: () => void } = $props();
  interface Preview extends AccountProgram {
    data?: Catalog;
    courses?: number;
    semesters?: number;
    loading: boolean;
    error: string;
  }
  let providerId = $state(universityProviders[0].id);
  const provider = $derived(universityProviders.find(item => item.id === providerId)!);
  let universityId = $state(universityProviders[0].universities[0].id);
  let username = $state('');
  let password = $state('');
  let smsCode = $state('');
  let verification = $state(false);
  let connecting = $state(false);
  let error = $state('');
  let feedback = $state('');
  let usernameInput = $state<HTMLInputElement>();
  let codeInput = $state<HTMLInputElement>();
  let session = $state.raw<UniversitySession>();
  let previews = $state.raw<Preview[]>([]);
  const loaded = $derived(previews.filter(item => !!item.data).length);
  const complete = $derived(previews.length > 0 && loaded === previews.length);
  let operation = new AbortController();
  let disposed = false;

  function clearSecrets() { username = ''; password = ''; smsCode = ''; }
  function stop() { operation.abort(); session?.dispose(); clearSecrets(); }
  function dismiss() { stop(); close(); }
  onDestroy(() => { disposed = true; stop(); });

  async function reset() {
    stop();
    operation = new AbortController();
    session = undefined;
    previews = [];
    verification = false;
    connecting = false;
    error = '';
    feedback = '';
    await tick();
    usernameInput?.focus();
  }

  async function download(reference: AccountProgram, connected: UniversitySession, signal: AbortSignal) {
    if (disposed || signal.aborted || session !== connected) return;
    previews = previews.map(item => item.id === reference.id ? { ...item, loading: true, error: '' } : item);
    try {
      const data = await connected.loadProgram(reference.id, signal);
      const model = parseProgram(data);
      if (disposed || signal.aborted || session !== connected) return;
      previews = previews.map(item => item.id === reference.id
        ? { ...item, data, name: model.name === 'Untitled program' ? reference.name : model.name, courses: model.courses.length, semesters: model.semesters, loading: false } : item);
    } catch (cause) {
      if (disposed || signal.aborted || session !== connected) return;
      previews = previews.map(item => item.id === reference.id ? { ...item, loading: false, error: errorMessage(cause) } : item);
    }
  }

  async function connect(requestCode = false) {
    if (connecting || !online()) return;
    connecting = true;
    error = '';
    feedback = '';
    const signal = operation.signal;
    try {
      const result = await provider.connect(universityId, { username, password, smsCode, requestCode }, signal);
      if (disposed || signal.aborted) {
        if (result.kind === 'connected') result.session.dispose();
        return;
      }
      if (result.kind === 'verification') {
        if (requestCode) feedback = 'Verification code requested. Check the delivery instructions from your university.';
        else if (verification) error = 'The verification code was not accepted. Check the code and try again.';
        verification = true;
        smsCode = '';
        await tick();
        codeInput?.focus();
      } else {
        clearSecrets();
        session = result.session;
        previews = result.session.programs.map(item => ({ ...item, loading: true, error: '' }));
        const connected = result.session;
        // Accounts usually contain only a few programs; avoid flooding the portal.
        for (const reference of connected.programs) await download(reference, connected, signal);
      }
    } catch (cause) {
      if (!disposed && !signal.aborted) error = errorMessage(cause);
    } finally {
      if (!disposed && !signal.aborted) connecting = false;
    }
  }

  function accept() {
    if (!complete) return;
    try {
      addPrograms([...previews].sort((a, b) => Number(b.current) - Number(a.current)).map(item => ({ data: item.data, name: item.name })));
      dismiss();
    } catch (cause) { error = errorMessage(cause); }
  }
</script>

<Modal id="university-import" className="rename-dialog university-import" title="university-import-title"
  description="university-import-description" {opener} close={dismiss} ready={() => usernameInput?.focus()}>
  <button class="close-rename" aria-label="Close university import" onclick={dismiss}>×</button>
  <span class="program-tag">CONNECT YOUR CURRICULUM</span>
  <h2 id="university-import-title">Import from university</h2>
  <p id="university-import-description">Bring every program available in your student account into your workspace.</p>

  {#if !online()}
    <p class="connection-note" role="status">Connect to the internet to load university programs. Saved plans are available offline.</p>
  {/if}

  {#if !session}
    <form onsubmit={(event) => { event.preventDefault(); void connect(); }}>
      <div class="university-fields">
        <label>Service
          <select bind:value={providerId} disabled={connecting || verification} onchange={(event) => {
            universityId = universityProviders.find(item => item.id === event.currentTarget.value)!.universities[0].id;
            error = '';
          }}>
            {#each universityProviders as item (item.id)}<option value={item.id}>{item.name}</option>{/each}
          </select>
        </label>
        <label>University
          <select bind:value={universityId} disabled={connecting || verification} onchange={() => { error = ''; }}>
            {#each provider.universities as item (item.id)}<option value={item.id}>{item.name}</option>{/each}
          </select>
        </label>
        <label>Username
          <input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required readonly={connecting || verification} bind:value={username} bind:this={usernameInput} />
        </label>
        <label>Password
          <input name="password" type="password" autocomplete="off" required readonly={connecting || verification} bind:value={password} />
        </label>
        {#if verification}
          <label>SMS verification code
            <input name="smsCode" autocomplete="one-time-code" inputmode="numeric" required readonly={connecting} bind:value={smsCode} bind:this={codeInput} />
          </label>
          <p class="verification-note">Enter the code requested by your university to finish signing in. If you have not received it, request a code below.</p>
          <button class="send-code" type="button" disabled={connecting || !online()} onclick={() => { void connect(true); }}>Send SMS code</button>
        {/if}
      </div>
      <p class="privacy-note">Your credentials are sent directly to your university for this import. Semester does not save your password or sign-in token.</p>
      {#if error}<p class="rename-error" role="alert">{error}</p>{/if}
      {#if feedback}<p role="status">{feedback}</p>{/if}
      <div class="import-actions">
        {#if verification}<button type="button" disabled={connecting} onclick={reset}>Start over</button>{/if}
        <button type="button" onclick={dismiss}>Cancel</button>
        <button class="primary" type="submit" disabled={connecting || !online()}>{connecting ? 'Connecting…' : verification ? 'Verify' : 'Connect'}</button>
      </div>
    </form>
  {:else}
    <h3>Your programs</h3>
    {#if previews.length}
      <ul class="program-previews" aria-label="University programs">
        {#each previews as item (item.id)}
          <li>
            <div class="preview-heading"><strong>{item.name}</strong>{#if item.current}<span class="program-tag">CURRENT</span>{/if}</div>
            {#if item.loading}<p role="status">Loading courses…</p>
            {:else if item.data}<p>{item.semesters} semesters · {item.courses} courses</p>
            {:else}<p class="rename-error" role="alert">{item.error}</p><button disabled={!online()} aria-label={`Retry ${item.name}`} onclick={() => { if (session) void download(item, session, operation.signal); }}>Retry</button>{/if}
          </li>
        {/each}
      </ul>
      <p class="import-progress" role="status">{complete ? `${loaded} ${loaded === 1 ? 'program ready' : 'programs ready'} to import.` : `${loaded} of ${previews.length} programs loaded. Load every program before importing.`}</p>
      <p class="privacy-note">Each program is added as a new plan on this device. Your saved plans are kept.</p>
    {:else}
      <p role="status">No programs are available in this student account. Check your university portal or try another account.</p>
    {/if}
    {#if error}<p class="rename-error" role="alert">{error}</p>{/if}
    <div class="import-actions">
      <button type="button" onclick={reset}>Change account</button>
      <button type="button" onclick={dismiss}>Cancel</button>
      {#if previews.length}<button class="primary" disabled={!complete} onclick={accept}>Import all programs</button>{/if}
    </div>
  {/if}
</Modal>

<style>
  :global(.university-import) { width: min(520px, calc(100vw - 32px)); }
  .university-fields { display: grid; gap: 16px; }
  label { display: grid; gap: 8px; font-size: 12px; }
  select { width: 100%; min-width: 0; padding: 11px; font-size: 12px; }
  input:read-only { opacity: .7; }
  p { font-size: 12px; color: var(--muted); line-height: 1.7; }
  .privacy-note { margin: 18px 0; font-size: 11px; }
  .verification-note { margin: -4px 0 0; }
  .send-code { justify-self: start; font-size: 12px; }
  .connection-note { padding: 12px; border-radius: 8px; background: var(--soft); }
  .import-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; margin-top: 20px; }
  .import-actions button { font-size: 12px; }
  button:disabled { opacity: .5; cursor: default; }
  h3 { margin-top: 24px; }
  .program-previews { padding: 0; list-style: none; display: grid; gap: 10px; }
  .program-previews li { padding: 15px; border: 1px solid var(--border); border-radius: 9px; }
  .preview-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 10px; }
  strong { font-size: 13px; font-weight: 550; overflow-wrap: anywhere; }
  .program-previews p { margin: 7px 0 0; }
  .program-previews button { margin-top: 10px; font-size: 12px; }
  .import-progress { font-weight: 550; }
  .rename-error { color: #a56e60; }
</style>
