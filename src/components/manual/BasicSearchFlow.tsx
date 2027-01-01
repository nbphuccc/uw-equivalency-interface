import { fitPromptText } from "./fitPromptText";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type Placement = "top" | "bottom" | "left" | "right";

type Props = { placement?: Placement; active: boolean; target: "college" | "course" | "button" | "practice"; reminder?: string; prompt: string; onNext?: () => void; canAdvance?: boolean; onFinish: () => void; children: ReactNode };

export default function BasicSearchFlow({ active, target, reminder, placement = "bottom", prompt, onFinish, onNext, canAdvance = true, children }: Props) {
  const { t } = useTranslation();
  const slot = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const note = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const host = slot.current;
    const modal = dialog.current;
    const message = note.current;
    const highlighted = modal?.querySelector(":scope > :is(.college-selector, .course-search-input, .course-search, button)");
    if (!active || !host || !modal || !message || !highlighted) return;
    host.scrollIntoView({ block: "nearest" });
    function position() {
      if (!host || !modal || !message || !highlighted) return;
      const bounds = host.getBoundingClientRect();
      modal.style.left = bounds.left + "px";
      modal.style.width = bounds.width + "px";
      modal.style.top = Math.max(8, Math.min(bounds.top, window.innerHeight - modal.offsetHeight - 12)) + "px";
      const anchor = highlighted.getBoundingClientRect();
      const style = getComputedStyle(highlighted);
      const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const leftEdge = anchor.left - outline;
      const topEdge = anchor.top - outline;
      const viewportMargin = 12;
      const width = message.offsetWidth;
      const height = message.offsetHeight;
      const maxLeft = document.documentElement.clientWidth - width - viewportMargin;
      const maxTop = window.innerHeight - height - viewportMargin;
      const controlGap = 12;
      const positions = {
        bottom: { x: leftEdge, y: anchor.bottom + outline + controlGap },
        top: { x: leftEdge, y: topEdge - height - controlGap },
        right: { x: anchor.right + outline + controlGap, y: topEdge },
        left: { x: leftEdge - width - controlGap, y: topEdge },
      };
      const opposite = { bottom: "top", top: "bottom", right: "left", left: "right" } as const;
      const sides: Placement[] = [placement, opposite[placement], "bottom", "top", "right", "left"];
      const side = sides.find(side => {
        const { x, y } = positions[side];
        return side === "left" || side === "right"
          ? x >= viewportMargin && x <= maxLeft
          : y >= viewportMargin && y <= maxTop;
      }) ?? placement;
      const { x, y } = positions[side];
      message.style.left = Math.max(viewportMargin, Math.min(x, maxLeft)) + "px";
      message.style.top = Math.max(viewportMargin, Math.min(y, maxTop)) + "px";
    }
    modal.showModal();
    function fitAndPosition() {
      if (message) fitPromptText(message);
      position();
    }
    fitAndPosition();
    const observer = new ResizeObserver(fitAndPosition);
    observer.observe(host);
    observer.observe(modal);
    observer.observe(highlighted);
    observer.observe(message);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", fitAndPosition);
    document.fonts.addEventListener("loadingdone", fitAndPosition);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", fitAndPosition);
      document.fonts.removeEventListener("loadingdone", fitAndPosition);
      modal.close();
    };
  }, [active, placement, prompt]);

  if (!active) return children;
  return (
    <div ref={slot} className={target + "-guide-slot"}>
      {target === "button" && <div aria-hidden="true" style={{ visibility: "hidden" }}>{children}</div>}
      <dialog ref={dialog} className="college-guide" aria-labelledby="college-guide-prompt"
        onCancel={onFinish}>
        {children}
        <div className="college-guide-note" ref={note}>
          <p id="college-guide-prompt">{prompt}</p>
          {reminder && <p role="status"><em>{reminder}</em></p>}
          {target !== "practice" && <button type="button" disabled={!!onNext && !canAdvance} onClick={onNext ?? onFinish}>
            {t(onNext ? "common.next" : "manual.close")}
          </button>}
        </div>
      </dialog>
    </div>
  );
}
