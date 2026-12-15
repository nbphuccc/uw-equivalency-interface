import { useEffect, useId, useState } from "react";
import type { AdvisoryTooltipHandlers, Quarter } from "../types/type";
import "./QuarterYearFilter.css";
import type { QuarterYear } from "../utils/determineEffectiveDateRange";

type Props = QuarterYear & {
  extraHint?: string;
  onChange: (date: QuarterYear) => void;
  tooltipHandlers: Pick<AdvisoryTooltipHandlers, "showMessage" | "handleTagMove" | "hideTooltip">;
};

function isValidYear(value: string, currentYear: number): boolean {
  return /^\d{4}$/.test(value) && Number(value) >= 1900 && Number(value) <= currentYear;
}

export default function QuarterYearFilter({
  quarter, year, onChange, extraHint, tooltipHandlers: { showMessage, handleTagMove, hideTooltip },
}: Props) {
  const [yearInvalid, setYearInvalid] = useState(false);
  const [yearDraft, setYearDraft] = useState<string>();
  const currentYear = new Date().getFullYear();

  const yearErrorId = useId();
  const yearText = yearDraft ?? String(year ?? "");
  const showYearError = Boolean(quarter) && yearInvalid;
  useEffect(() => hideTooltip, [hideTooltip]);

  function showQuarterHint(x: number, y: number) {
    handleTagMove(x, y);
    const hint = "Enter the quarter when you took this course. Only versions of the course offered during this quarter will be shown below.";
    showMessage(extraHint ? `${hint} ${extraHint}` : hint);
  }
  return (
    <div className="transcript-course-date">
      <button
        type="button"
        className="filter-help-badge"
        aria-label="Help with choosing a quarter"
        onMouseEnter={event => showQuarterHint(event.clientX, event.clientY)}
        onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
        onMouseLeave={hideTooltip}
        onFocus={event => {
          const { left, bottom } = event.currentTarget.getBoundingClientRect();
          showQuarterHint(left, bottom);
        }}
        onBlur={hideTooltip}
      >
        ?
      </button>
      <select
        className="transcript-course-quarter"
        aria-label="Quarter"
        value={quarter ?? ""}
        onChange={(e) =>
          onChange({ quarter: e.target.value as Quarter, year })
        }
      >
        <option value="" disabled hidden>Quarter</option>
        <option value="AUT">Autumn</option>
        <option value="WIN">Winter</option>
        <option value="SPR">Spring</option>
        <option value="SUM">Summer</option>
      </select>

      <div className="transcript-year-field">
        <input
          type="text"
          inputMode="numeric"
          className="transcript-course-year"
          aria-label="Year"
          aria-invalid={showYearError}
          aria-describedby={showYearError ? yearErrorId : undefined}
          placeholder="Year"
          value={yearText}
          onChange={({ currentTarget: { value } }) => {
            setYearDraft(value);
            const valid = isValidYear(value, currentYear);
            setYearInvalid(!valid && !/^\d{0,3}$/.test(value));
            if (valid) onChange({ quarter, year: Number(value) });
          }}
          onBlur={({ currentTarget: { value } }) => {
            setYearInvalid(value !== "" && !isValidYear(value, currentYear));
          }}
        />
        {showYearError && (
          <div id={yearErrorId} className="transcript-course-error" role="alert">
            Invalid Year
          </div>
        )}
      </div>
      <button
        type="button"
        className="transcript-date-clear"
        aria-label="Clear quarter and year"
        disabled={!quarter && yearText === ""}
        onClick={() => {
          setYearDraft(undefined);
          setYearInvalid(false);
          onChange({ quarter: undefined, year: undefined });
        }}
      >
        Clear
      </button>
    </div>
  );
}
