import { state } from '../model/reactivity.svelte.ts';
import type { Statistics } from './statistics.ts';

export const tooltip = state<{ owner: HTMLElement; data: Statistics } | null>(null);
let hideTimer: ReturnType<typeof setTimeout>;
export function showStatistics(owner: HTMLElement, data: Statistics) {
  clearTimeout(hideTimer);
  tooltip.set({ owner, data });
}
export function dismissStatistics() {
  clearTimeout(hideTimer);
  tooltip.set(null);
}
export function keepStatistics() { clearTimeout(hideTimer); }
export function hideStatistics(owner: HTMLElement) {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (tooltip()?.owner === owner && document.activeElement !== owner
      && !document.getElementById('statistics-tooltip')?.matches(':hover')) dismissStatistics();
  }, 100);
}
