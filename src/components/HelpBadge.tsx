import { useEffect, useRef } from "react";
import type { AdvisoryTooltipHandlers } from "../types/type";
import "./HelpBadge.css";

type Props = {
  label: string;
  message: string;
  tooltipHandlers: Pick<AdvisoryTooltipHandlers, "showMessage" | "handleTagMove" | "hideTooltip">;
  anchored?: boolean;
  className?: string;
};

export default function HelpBadge({ label, message, tooltipHandlers, anchored, className = "filter-help-badge" }: Props) {
  const { handleTagMove, showMessage, hideTooltip } = tooltipHandlers;
  const visible = useRef(false);
  useEffect(() => () => {
    if (visible.current) hideTooltip();
  }, [hideTooltip]);

  function show(x: number, y: number) {
    visible.current = true;
    handleTagMove(x, y);
    showMessage(message);
  }

  function showAtButton(button: HTMLButtonElement) {
    const { left, bottom } = button.getBoundingClientRect();
    show(anchored ? Math.max(0, Math.min(left, window.innerWidth - 350)) : left, bottom);
  }

  function hide() {
    visible.current = false;
    hideTooltip();
  }

  return <button type="button" className={className} aria-label={label}
    onMouseEnter={event => anchored ? showAtButton(event.currentTarget) : show(event.clientX, event.clientY)}
    onMouseMove={anchored ? undefined : event => handleTagMove(event.clientX, event.clientY)}
    onMouseLeave={hide} onFocus={event => showAtButton(event.currentTarget)} onBlur={hide}>
    ?
  </button>;
}
