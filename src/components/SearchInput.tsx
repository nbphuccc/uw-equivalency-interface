import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, type MouseEventHandler } from "react";
import type { AdvisoryTooltipHandlers } from "../types/type";
import "./SearchInput.css";

type Props = {
  selectedCollege: string;
  tooltipHandlers: AdvisoryTooltipHandlers;
  query: string;
  onChange: (value: string) => void;
  onSearchCc: (course: string, showActiveOnly: boolean) => void;
  onSearchUw: (course: string, showActiveOnly: boolean) => void;
  showActiveOnly: boolean;
};

export default function SearchInput({ selectedCollege, tooltipHandlers, query, onChange, onSearchCc, onSearchUw, showActiveOnly }: Props) {
  const { t } = useTranslation();
  const { showMessage, handleTagMove, hideTooltip } = tooltipHandlers;
  const hoverTimer = useRef<number | undefined>(undefined);

  const cancelHint = useCallback(() => {
    if (hoverTimer.current === undefined) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);

  useEffect(() => cancelHint, [selectedCollege, cancelHint]);

  const onMouseEnter: MouseEventHandler = event => {
    if (selectedCollege) return;
    handleTagMove(event.clientX, event.clientY);
    hoverTimer.current = window.setTimeout(() => {
      showMessage(t("search.collegeRequired"));
    }, 1000);
  };

  const onMouseMove: MouseEventHandler = event => {
    if (!selectedCollege) handleTagMove(event.clientX, event.clientY);
  };

  return (
    <div className="course-search">
      <input
        className="course-search-input"
        type="text"
        placeholder={t("search.enterCourseName")}
        value={query}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <button
          disabled={!selectedCollege}
          className="cc-search-button"
          onClick={() => onSearchCc(query, showActiveOnly)}
        >
          {t("search.searchCcCourse")}
        </button>
      </div>

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <button
          disabled={!selectedCollege}
          className="uw-search-button"
          onClick={() => onSearchUw(query, showActiveOnly)}
        >
          {t("search.searchUwCourse")}
        </button>
      </div>
    </div>
  );
}