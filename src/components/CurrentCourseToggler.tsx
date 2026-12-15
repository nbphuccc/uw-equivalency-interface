import { useTranslation } from "react-i18next";
import { useEffect } from "react";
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
  const { t } = useTranslation();
  useEffect(() => hideTooltip, [hideTooltip]);

  function showToggleHint(x: number, y: number) {
    handleTagMove(x, y);
    showMessage(t("activeCourses.hint"));
  }

  return (
    <div className="active-course-toggle">
      <button
        type="button"
        className="filter-help-badge"
        aria-label={t("activeCourses.help")}
        onMouseEnter={event => showToggleHint(event.clientX, event.clientY)}
        onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
        onMouseLeave={hideTooltip}
        onFocus={event => {
          const { left, bottom } = event.currentTarget.getBoundingClientRect();
          showToggleHint(left, bottom);
        }}
        onBlur={hideTooltip}
      >
        ?
      </button>
      <span className="active-course-toggle-text">
        {t("activeCourses.label")}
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
