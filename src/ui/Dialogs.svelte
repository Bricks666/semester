<script lang="ts">
  import { active, addSemester, chooseCourse, errorMessage, program, renameProgram } from '../model/workspace.ts';
  import { dialog, picker } from '../view-model/interaction.ts';
  import Modal from './Modal.svelte';
  import MoveDialog from './MoveDialog.svelte';
  import CourseGraph from './CourseGraph.svelte';
  import GradeSettings from './GradeSettings.svelte';
  import PhoneTransfer from './PhoneTransfer.svelte';
  import UniversityImport from './UniversityImport.svelte';

  const modal = $derived(dialog()), choice = $derived(picker());
  let error = $state('');
  let renameInput = $state<HTMLInputElement>();
  let position = $state<HTMLSelectElement>();
  const close = () => { error = ''; dialog.set(null); };
  function pick(courseId: string) {
    if (!choice) return;
    try { if (chooseCourse(choice.groupId, choice.index, courseId, message => confirm(message))) close(); }
    catch (cause) { error = errorMessage(cause); }
  }
</script>
{#if modal?.kind === 'move'}
  <MoveDialog source={modal.source} opener={modal.opener} />
{:else if modal?.kind === 'university-import'}
  <UniversityImport opener={modal.opener} {close} />
{:else if modal?.kind === 'graph'}
  <CourseGraph opener={modal.opener} />
{:else if modal?.kind === 'grades'}
  <GradeSettings opener={modal.opener} />
{:else if modal?.kind === 'send-plan'}
  <PhoneTransfer plan={modal.plan} opener={modal.opener} {close} />
{:else if modal?.kind === 'receive-plan'}
  {#key modal.fragment}
    <PhoneTransfer fragment={modal.fragment} {close} />
  {/key}
{:else if modal?.kind === 'picker' && choice}
  <Modal id="course-picker" className="course-picker" title="course-picker-title" opener={modal.opener} {close}>
    <button class="close-course-picker" aria-label="Close course picker" onclick={close}>×</button>
    <span class="program-tag">{choice.old ? 'REPLACE OPTIONAL COURSE' : 'CHOOSE AN OPTIONAL COURSE'}</span>
    <h2 id="course-picker-title">{choice.group.name}</h2>
    <p class="muted">Slot {choice.index + 1} of {choice.slots} · {choice.location} · {choice.group.limit}-credit group limit</p>
    {#if choice.old}<p class="picker-note">Replacing {choice.old.name}. {choice.semester === 0 ? 'The transferred course is Finished.' : 'The new course starts as Selected.'}</p>{/if}
    <div class="picker-choices">
      {#each choice.candidates as course (course.id)}
        <article class="picker-choice" ondblclick={(event) => {
          if (!course.restriction && event.target instanceof Element && !event.target.closest('button')) pick(course.id);
        }}>
          <div><h3>{course.name}</h3><p>{course.code} · {course.credits} credits</p>
            {#if course.restriction}<p class="picker-reason">{course.restriction}</p>{/if}
          </div>
          <button data-pick-course={course.id} disabled={!!course.restriction} onclick={() => pick(course.id)}>{course.restriction ? 'Locked' : 'Select'}</button>
        </article>
      {:else}<p class="muted">All courses offered in this semester are already selected.</p>{/each}
    </div>
    <p class="picker-error" role="status">{error}</p>
  </Modal>
{:else if modal?.kind === 'rename'}
  <Modal id="rename-dialog" className="rename-dialog" title="rename-title" description="rename-description" opener={modal.opener}
    {close} ready={() => { renameInput?.focus(); renameInput?.select(); }}>
    <button class="close-rename" type="button" aria-label="Close rename dialog" onclick={close}>×</button>
    <span class="program-tag">SAVED PROGRAM</span><h2 id="rename-title">Rename program</h2>
    <p id="rename-description">Choose a name for this saved plan. The curriculum title stays unchanged.</p>
    <form novalidate onsubmit={(event) => {
      event.preventDefault();
      try { renameProgram(renameInput?.value ?? ''); close(); }
      catch (cause) { error = errorMessage(cause); renameInput?.focus(); }
    }}>
      <label for="saved-program-name">Saved program name</label>
      <input id="saved-program-name" name="programName" type="text" value={active()?.name ?? ''} autocomplete="off" aria-describedby="rename-error"
        aria-invalid={!!error || undefined} bind:this={renameInput} oninput={() => { if (renameInput?.value.trim()) error = ''; }} />
      <p id="rename-error" class="rename-error" role="alert">{error}</p>
      <div class="rename-actions"><button type="button" data-cancel-rename onclick={close}>Cancel</button><button class="primary" type="submit">Save</button></div>
    </form>
  </Modal>
{:else if modal?.kind === 'semester'}
  <Modal id="semester-dialog" className="move-dialog" title="semester-dialog-title" opener={modal.opener} {close}>
    <button class="close-move" aria-label="Close add semester dialog" onclick={close}>×</button>
    <span class="program-tag">ADJUST YOUR PLAN</span><h2 id="semester-dialog-title">Add semester</h2>
    <p>Insert an empty semester anywhere. Later semesters are renumbered automatically. The new semester stays available until you use it.</p>
    <form onsubmit={(event) => {
      event.preventDefault();
      try { addSemester(Number(position?.value)); close(); } catch (cause) { error = errorMessage(cause); }
    }}>
      <label class="move-source">Position<select aria-label="New semester position" bind:this={position} value={(program()?.semesters ?? 0) + 1}>
        {#each Array.from({length: (program()?.semesters ?? 0) + 1}, (_, i) => i + 1) as number (number)}
          <option value={number}>{number === (program()?.semesters ?? 0) + 1 ? 'After all semesters' : `Before semester ${number}`}</option>
        {/each}
      </select></label>
      <p class="move-error" role="alert">{error}</p>
      <div class="move-actions"><button type="button" data-cancel-insert onclick={close}>Cancel</button><button class="primary" type="submit">Add semester</button></div>
    </form>
  </Modal>
{/if}
