// Shared state and derivations for the planner model and view models.
// Replacing values keeps planner snapshots suitable for storage and export.
export function state<T>(initial: T) {
  let value = $state.raw(initial);
  return Object.assign(() => value, {
    set(next: T | ((previous: T) => T)) {
      value = typeof next === 'function' ? (next as (previous: T) => T)(value) : next;
    },
  });
}

export function derive<T>(read: () => T) {
  const value = $derived.by(read);
  return () => value;
}
