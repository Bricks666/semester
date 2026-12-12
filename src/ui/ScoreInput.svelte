<script lang="ts">
  import { active, errorMessage, saveScore } from '../model/workspace.ts';
  import type { Course, ScoreKind } from '../model/types.ts';
  import { scoreFeedback } from '../view-model/academic.ts';
  let { course, kind = 'scores', disabled = false }: { course: Course; kind?: ScoreKind; disabled?: boolean } = $props();
  const value = $derived(active()?.[kind][course.id]);
  let invalid = $state(false);
  function handleInput(input: HTMLInputElement) {
    try {
      if (input.validity.badInput) throw Error('Enter a whole-number score from 0 to 100.');
      saveScore(course.id, kind, input.value);
      input.setCustomValidity('');
      invalid = false;
      scoreFeedback.set('');
    } catch (error) {
      const message = errorMessage(error);
      input.setCustomValidity(message);
      invalid = true;
      scoreFeedback.set(message);
    }
  }
</script>
<input class="score-input" type="number" inputmode="numeric" min="0" max="100" step="1"
  {value} data-score-kind={kind} data-score-course={course.id} aria-label={`${kind === 'scores' ? 'Actual' : 'Expected'} score for ${course.name}`}
  placeholder="—" {disabled} aria-invalid={invalid || undefined} oninput={(event) => handleInput(event.currentTarget)} />
