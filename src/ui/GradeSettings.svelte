<script lang="ts">
  import { active, errorMessage, program, resetBands, saveBands } from '../model/workspace.ts';
  import { dialog } from '../view-model/interaction.ts';
  import Modal from './Modal.svelte';
  let { opener }: { opener?: HTMLElement } = $props();
  const name = $derived(program()?.name);
  const startingBands = () => active()?.gradingBands.map(band => ({ ...band })) ?? [];
  let bands = $state(startingBands());
  let feedback = $state('');
  let invalidField = $state('');
  const close = () => dialog.set(null);
  function edit(index: number, field: 'min' | 'points', input: HTMLInputElement) {
    bands[index][field] = input.value === '' ? NaN : Number(input.value);
    try { saveBands($state.snapshot(bands)); feedback = 'Grade bands saved for this program.'; invalidField = ''; }
    catch (error) { feedback = errorMessage(error); invalidField = `${index}:${field}`; }
  }
  function reset() { resetBands(); bands = startingBands(); feedback = ''; invalidField = ''; }
</script>
<Modal id="grade-dialog" className="grade-dialog" title="grade-settings-title" {opener} {close}>
  <button class="close-grade-settings" aria-label="Close grade settings" onclick={close}>×</button>
  <section class="program-settings">
    <div class="program-heading"><div><span class="program-tag">PROGRAM PREFERENCES</span><h2 id="grade-settings-title">Grade settings</h2>
      <p class="muted">{name} · Changes apply only to this program.</p></div><button id="reset-grades" onclick={reset}>Restore default bands</button></div>
    <p class="gpa-explanation">Enter whole-number minimum scores and GPA points from 0 to 4. Each band ends just below the next higher band. Valid changes save automatically and recalculate both current and predicted GPA.</p>
    <p id="grade-feedback" class="input-feedback" role="status">{feedback}</p>
    <div class="table-scroll"><table class="grade-settings-table">
      <thead><tr><th>Grade</th><th>Description</th><th>Minimum score</th><th>Maximum score</th><th>GPA points</th></tr></thead>
      <tbody>{#each bands as band, index (band.code)}
        <tr data-band={band.code}><th scope="row">{band.code}</th><td>{band.label}</td>
          <td><input class="band-input" data-band-field="min" type="number" min="0" max="100" step="1" value={band.min}
            aria-label={`Minimum score for ${band.code}`} readonly={band.code === 'F'} aria-invalid={invalidField === `${index}:min` || undefined}
            oninput={(event) => edit(index, 'min', event.currentTarget)} /></td>
          <td data-band-max>{index ? (active()?.gradingBands[index - 1].min ?? 1) - 1 : 100}</td>
          <td><input class="band-input" data-band-field="points" type="number" min="0" max="4" step="0.01" value={band.points}
            aria-label={`GPA points for ${band.code}`} aria-invalid={invalidField === `${index}:points` || undefined}
            oninput={(event) => edit(index, 'points', event.currentTarget)} /></td>
        </tr>
      {/each}</tbody>
    </table></div>
    <div class="grade-notes"><p><strong>FX — Did not pass:</strong> more work is needed, with one further exam attempt after independent study.</p><p><strong>F — Failed:</strong> the course must be studied again.</p></div>
  </section>
</Modal>
