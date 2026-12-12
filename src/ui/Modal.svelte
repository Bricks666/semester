<script lang="ts">
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';
  let { id, className, title, description, opener, close, ready, children }: {
    id: string; className: string; title: string; description?: string; opener?: HTMLElement;
    close: () => void; ready?: () => void; children: Snippet;
  } = $props();
  let element: HTMLDialogElement;
  onMount(() => {
    element.showModal();
    ready?.();
    const target = opener;
    return () => {
      if (element?.open) element.close();
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  });
  function backdrop(event: MouseEvent) {
    if (event.target !== element) return;
    const box = element.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
  }
</script>
<dialog {id} class={className} aria-labelledby={title} aria-describedby={description} bind:this={element}
  onclick={backdrop} oncancel={(event) => { event.preventDefault(); close(); }} onclose={() => { if (element?.isConnected) close(); }}>
  {@render children()}
</dialog>
