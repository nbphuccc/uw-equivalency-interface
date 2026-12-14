import { useCallback, useEffect, useRef } from "react";
import type { AdvisoryTooltipHandlers } from "../types/type";
import "./CurrentCourseToggler.css";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  showActiveOnly: boolean;
  setShowActiveOnly: (checked: boolean) => void;
};

export default function CurrentCourseToggler({
  tooltipHandlers: { handleTagMove, showMessage, hideTooltip },
  showActiveOnly,
  setShowActiveOnly,
}: Props) {
  const hoverTimer = useRef<number | undefined>(undefined);
  const cancelHint = useCallback(() => {
    if (hoverTimer.current === undefined) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);

  useEffect(() => cancelHint, [cancelHint]);

  return (
    <div
      className="active-course-toggle"
      onMouseEnter={event => {
        handleTagMove(event.clientX, event.clientY);
        hoverTimer.current = window.setTimeout(() => {
          showMessage("Show only the courses currently offered at this institution. Toggle this off to see past versions of the searched courses");
        }, 1000);
      }}
      onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
      onMouseLeave={cancelHint}
    >
      <span className="active-course-toggle-text">
        Active Courses Only
      </span>

      <input
        className="active-course-toggle-input"
        type="checkbox"
        checked={showActiveOnly}
        onChange={(e) => setShowActiveOnly(e.target.checked)}
        id="course-toggle"
      />

      <label
        className="active-course-toggle-switch"
        htmlFor="course-toggle"
      >
        <span className="active-course-toggle-knob" />
      </label>
    </div>
  );
}
