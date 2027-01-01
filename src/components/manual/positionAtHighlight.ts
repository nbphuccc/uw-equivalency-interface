export function positionAtHighlight(
  message: HTMLElement,
  target: HTMLElement,
  side: "above" | "below",
  align: "left" | "right",
  gap: number,
) {
  const bounds = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
  // Measure the absolute positioning origin, including fieldset and legend layout.
  Object.assign(message.style, { left: "0px", top: "0px", bottom: "auto", right: "auto" });
  const origin = message.getBoundingClientRect();
  const aligned = align === "left" ? bounds.left - outline : bounds.right + outline - origin.width;
  const x = Math.max(8, Math.min(aligned, document.documentElement.clientWidth - origin.width - 8));
  const y = side === "above" ? bounds.top - outline - gap - origin.height : bounds.bottom + outline + gap;
  message.style.left = x - origin.left + "px";
  message.style.top = y - origin.top + "px";
}
