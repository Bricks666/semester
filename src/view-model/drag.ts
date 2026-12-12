import { state } from '../model/reactivity.svelte.ts';
import { errorMessage, moveCourse, moveRestriction, notice } from '../model/workspace.ts';
import type { MoveSource } from '../model/types.ts';
import { scrollTarget } from './interaction.ts';
import { dismissStatistics } from './tooltip.ts';

interface Source {
  request: MoveSource;
  id: number;
  cardId?: string;
  x: number;
  y: number;
}
interface DragPreview extends Source {
  to: number | null;
  reasons: Map<number, string>;
  message: string;
  blocked: boolean;
}

export function createDrag() {
  const preview = state<DragPreview | null>(null);
  let pending: Source | null = null, frame = 0, suppressUntil = 0;

  function viewportAction(viewport: HTMLElement) {
    const controller = new AbortController(), options = { signal: controller.signal };
    const rows = () => Array.from(viewport.querySelectorAll<HTMLElement>('[data-semester-row]'));
    function update(x: number, y: number) {
      const current = preview();
      if (!current) return;
      const bounds = viewport.getBoundingClientRect();
      const inside = x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
      const row = inside ? rows().find(element => {
        const box = element.getBoundingClientRect();
        return y >= box.top && y < box.bottom;
      }) : undefined;
      const to = row ? Number(row.dataset.semesterRow) : null;
      const reason = to === null ? 'Drop inside a semester row' : current.reasons.get(to);
      preview.set({ ...current, x, y, to, blocked: !!reason,
        message: reason || (to === 0 ? 'Transfer credits · Finished' : `Move to semester ${to}`) });
    }
    function autoScroll() {
      const current = preview();
      if (!current) return;
      const box = viewport.getBoundingClientRect(), edge = 60;
      if (current.x >= box.left && current.x <= box.right && current.y >= box.top && current.y <= box.bottom) {
        const speed = (p: number, min: number, max: number) => p < min + edge ? -Math.ceil((min + edge - p) / 4)
          : p > max - edge ? Math.ceil((p - max + edge) / 4) : 0;
        const x = speed(current.x, box.left, box.right), y = speed(current.y, box.top, box.bottom);
        if (x || y) { viewport.scrollBy(x, y); update(current.x, current.y); }
      }
      frame = requestAnimationFrame(autoScroll);
    }
    function cancel(commit = false) {
      pending = null;
      const current = preview();
      if (!current) return;
      preview.set(null);
      cancelAnimationFrame(frame);
      suppressUntil = performance.now() + 350;
      if (commit && current.to !== null) {
        const reason = current.reasons.get(current.to);
        if (reason) notice.set(reason);
        else try {
          const semester = moveCourse({ ...current.request, to: current.to });
          if (semester !== undefined) scrollTarget.set({ semester });
        } catch (error) { notice.set(errorMessage(error)); }
      }
    }
    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
      if (event.target.closest('select,input,a,[data-select],[data-replace]')) return;
      const slot = event.target.closest<HTMLElement>('[data-slot-group]'), card = event.target.closest<HTMLElement>('[data-card]');
      const group = event.target.closest('.block-header')?.closest<HTMLElement>('[data-group]');
      const source = slot ? { groupId: slot.dataset.slotGroup, slotIndex: Number(slot.dataset.slotIndex), from: Number(slot.dataset.slotSemester) }
        : card ? { courseId: card.dataset.card, from: Number(card.dataset.semester) }
        : group ? { groupId: group.dataset.group, from: Number(group.dataset.groupSemester) } : undefined;
      if (source) pending = { request: source, id: event.pointerId, x: event.clientX, y: event.clientY };
    }, options);
    document.addEventListener('pointermove', event => {
      if (pending && !preview() && pending.id === event.pointerId && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 6) {
        dismissStatistics();
        const request = pending.request;
        const reasons = new Map(rows().map(row => {
          const to = Number(row.dataset.semesterRow);
          return [to, moveRestriction({ ...request, to })] as const;
        }));
        preview.set({ ...pending, to: null, reasons, message: '', blocked: false });
        frame = requestAnimationFrame(autoScroll);
      }
      if (preview()) { event.preventDefault(); update(event.clientX, event.clientY); }
    }, { ...options, passive: false });
    document.addEventListener('pointerup', event => { update(event.clientX, event.clientY); cancel(true); }, options);
    document.addEventListener('pointercancel', () => cancel(), options);
    window.addEventListener('blur', () => cancel(), options);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && preview()) { event.preventDefault(); event.stopPropagation(); cancel(); }
    }, { ...options, capture: true });
    viewport.addEventListener('click', event => {
      if (performance.now() < suppressUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, { ...options, capture: true });
    viewport.addEventListener('dragstart', event => event.preventDefault(), options);
    return { destroy() { cancel(); controller.abort(); } };
  }
  return { preview, viewportAction };
}
