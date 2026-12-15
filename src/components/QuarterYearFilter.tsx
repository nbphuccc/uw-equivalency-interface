import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const [yearInvalid, setYearInvalid] = useState(false);
  const [yearDraft, setYearDraft] = useState<string>();
  const currentYear = new Date().getFullYear();

  const yearErrorId = useId();
  const yearText = yearDraft ?? String(year ?? "");
  const showYearError = Boolean(quarter) && yearInvalid;
  useEffect(() => hideTooltip, [hideTooltip]);

  function showQuarterHint(x: number, y: number) {
    handleTagMove(x, y);
    const hint = t("dateFilter.hint");
    showMessage(extraHint ? `${hint} ${extraHint}` : hint);
  }
  return (
    <div className="transcript-course-date">
      <button
        type="button"
        className="filter-help-badge"
        aria-label={t("dateFilter.help")}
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
        aria-label={t("common.quarter")}
        value={quarter ?? ""}
        onChange={(e) =>
          onChange({ quarter: e.target.value as Quarter, year })
        }
      >
        <option value="" disabled hidden>{t("common.quarter")}</option>
        <option value="AUT">{t("dateFilter.autumn")}</option>
        <option value="WIN">{t("dateFilter.winter")}</option>
        <option value="SPR">{t("dateFilter.spring")}</option>
        <option value="SUM">{t("dateFilter.summer")}</option>
      </select>

      <div className="transcript-year-field">
        <input
          type="text"
          inputMode="numeric"
          className="transcript-course-year"
          aria-label={t("common.year")}
          aria-invalid={showYearError}
          aria-describedby={showYearError ? yearErrorId : undefined}
          placeholder={t("common.year")}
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
            {t("dateFilter.invalidYear")}
          </div>
        )}
      </div>
      <button
        type="button"
        className="transcript-date-clear"
        aria-label={t("dateFilter.clearQuarterAndYear")}
        disabled={!quarter && yearText === ""}
        onClick={() => {
          setYearDraft(undefined);
          setYearInvalid(false);
          onChange({ quarter: undefined, year: undefined });
        }}
      >
        {t("common.clear")}
      </button>
    </div>
  );
}
