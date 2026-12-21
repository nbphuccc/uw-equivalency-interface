import HelpBadge from "./HelpBadge";
import { useTranslation } from "react-i18next";
import type { AdvisoryTooltipHandlers } from "../types/type";
import "./CurrentCourseToggler.css";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  showActiveOnly: boolean;
  setShowActiveOnly: (checked: boolean) => void;
};

export default function CurrentCourseToggler({
  tooltipHandlers,
  showActiveOnly,
  setShowActiveOnly,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="active-course-toggle">
      <HelpBadge label={t("activeCourses.help")} message={t("activeCourses.hint")} tooltipHandlers={tooltipHandlers} />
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
