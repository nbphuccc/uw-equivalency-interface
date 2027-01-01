import { positionAtHighlight } from "./positionAtHighlight";
import { useLayoutEffect, useRef } from "react";
import { fitPromptText } from "./fitPromptText";

type Props = { prompt: string; label: string; disabled?: boolean; onAction: () => void };

export default function FilterGuideNote({ prompt, label, disabled, onAction }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const note = ref.current;
    const card = note?.parentElement;
    if (!note || !card) return;
    const inactive: HTMLElement[] = [];
    for (let node: HTMLElement | null = card; node && !node.classList.contains("app-container"); node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          inactive.push(sibling);
        }
      }
    }
    function position() {
      if (!note || !card) return;
      fitPromptText(note);
      positionAtHighlight(note, card, "above", "left", 12);
    }
    position();
    const control = card.querySelector<HTMLElement>("input:enabled, select:enabled")
      ?? card.querySelector<HTMLButtonElement>("button:enabled");
    control?.focus();
    note.scrollIntoView({ block: "nearest" });
    const observer = new ResizeObserver(position);
    observer.observe(card);
    observer.observe(note);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      inactive.forEach(element => { element.inert = false; });
    };
  }, [prompt]);

  return <div ref={ref} className="college-guide-note filter-guide-note">
    <p role="status">{prompt}</p>
    <button type="button" disabled={disabled} onClick={onAction}>{label}</button>
  </div>;
}
