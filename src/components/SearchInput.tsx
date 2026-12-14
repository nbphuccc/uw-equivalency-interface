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
      showMessage("Select a college first to search this course");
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
        placeholder="Enter course name..."
        value={query}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <button
          disabled={!selectedCollege}
          className="cc-search-button"
          onClick={() => onSearchCc(query, showActiveOnly)}
        >
          Search CC Course
        </button>
      </div>

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <button
          disabled={!selectedCollege}
          className="uw-search-button"
          onClick={() => onSearchUw(query, showActiveOnly)}
        >
          Search UW Course
        </button>
      </div>
    </div>
  );
}