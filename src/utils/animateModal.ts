export function animateModal(dialog: HTMLElement, target: HTMLElement | null, opening: boolean) {
  if (!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const from = dialog.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return [];
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const timing: KeyframeAnimationOptions = {
    duration: 360,
    easing: "ease-in-out",
    direction: opening ? "reverse" : "normal",
    fill: opening ? "none" : "forwards",
  };
  const panel = dialog.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width}, ${to.height / from.height})`, opacity: 0 },
  ], timing);
  const nativeDialog = dialog instanceof HTMLDialogElement;
  const backdrop = nativeDialog ? dialog : dialog.parentElement;
  const fade = backdrop?.animate([
    { backgroundColor: "rgba(0,0,0,.5)" },
    { backgroundColor: "transparent" },
  ], nativeDialog ? { ...timing, pseudoElement: "::backdrop" } : timing);
  return fade ? [panel, fade] : [panel];
}
