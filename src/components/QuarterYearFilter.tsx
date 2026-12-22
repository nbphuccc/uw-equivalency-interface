import HelpBadge from "./HelpBadge";
import { isValidYear, showYearError as hasYearError } from "../utils/yearValidation";
import { useTranslation } from "react-i18next";
import { useId, useState } from "react";
import type { AdvisoryTooltipHandlers, Quarter, QuarterYear } from "../types/type";
import "./QuarterYearFilter.css";

type Props = QuarterYear & {
  extraHint?: string;
  onChange: (date: QuarterYear) => void;
  tooltipHandlers: Pick<AdvisoryTooltipHandlers, "showMessage" | "handleTagMove" | "hideTooltip">;
};

export default function QuarterYearFilter({
  quarter, year, onChange, extraHint, tooltipHandlers,
}: Props) {
  const { t } = useTranslation();
  const [yearInvalid, setYearInvalid] = useState(false);
  const [yearDraft, setYearDraft] = useState<string>();

  const yearErrorId = useId();
  const yearText = yearDraft ?? String(year ?? "");
  const showYearError = Boolean(quarter) && yearInvalid;
  return (
    <div className="transcript-course-date">
      <HelpBadge label={t("dateFilter.help")} message={[t("dateFilter.hint"), extraHint].filter(Boolean).join(" ")} tooltipHandlers={tooltipHandlers} />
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
            if (/\D/.test(value)) return;
            setYearDraft(value);
            const valid = isValidYear(value);
            setYearInvalid(hasYearError(value, false));
            if (valid) onChange({ quarter, year: Number(value) });
          }}
          onBlur={({ currentTarget: { value } }) => {
            setYearInvalid(hasYearError(value, true));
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
