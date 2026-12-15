import { useTranslation } from "react-i18next";
import type { AdvisoryTooltipHandlers, Equivalency, HoveredToken } from "../types/type";
import "./ResultsTable.css";
import plannerIcon from "../assets/planner.png";
import { useState } from "react";
import RowTextProcessing from "./RowTextProcessing";
import { groupByDepartment } from "../utils/groupBy";

type Props = {
  results: Equivalency[];
  showActiveOnly: boolean;
  planner: Equivalency[];
  setSearchCourse: (val: string) => void;
  onSearchCc: (course: string, showActiveOnly: boolean) => void;
  onSearchUw: (course: string, showActiveOnly: boolean) => void;
  setPlanner: React.Dispatch<React.SetStateAction<Equivalency[]>>;
  tooltipHandlers: AdvisoryTooltipHandlers;
};

export default function ResultsTable({ results, showActiveOnly, planner, setSearchCourse, onSearchCc, onSearchUw, setPlanner, tooltipHandlers }: Props) {
  const { t } = useTranslation();
  
  const [hoveredToken, setHoveredToken] = useState<HoveredToken>({position: null, row: null, column: null, department: null,});

  const grouped = groupByDepartment(results);

  function showPlannerHint(button: HTMLButtonElement) {
    const { left, bottom } = button.getBoundingClientRect();
    tooltipHandlers.handleTagMove(Math.max(0, Math.min(left, window.innerWidth - 350)), bottom);
    tooltipHandlers.showMessage(t("results.plannerHint"));
  }
  
  if (results.length === 0) return null;

  return (
    <section className="search-results" aria-labelledby="search-results-title">
      <h2 id="search-results-title" className="search-results-title">{t("results.title")}</h2>
      {Object.entries(grouped).map(([department, rows]) => (
        <div key={department} className="department">

          {/* Department header */}
          <h3 className="department-header"> {department} </h3>

          {/* Column headers */}
          <div className="results-grid results-header">
            <span></span>
            <span>{t("common.course")}</span>
            <span>{t("common.uwEquivalent")}</span>
            <span>{t("common.uwReq")}</span>
            <span>{t("common.effectiveDate")}</span>
            <span className="results-planner-heading">
              <img className="planner-icon" src={plannerIcon} alt={t("common.planner")} width={24} height={24} />
              <button
                type="button"
                className="results-planner-help"
                aria-label={t("results.plannerHelp")}
                onMouseEnter={event => showPlannerHint(event.currentTarget)}
                onMouseLeave={tooltipHandlers.hideTooltip}
                onFocus={event => showPlannerHint(event.currentTarget)}
                onBlur={tooltipHandlers.hideTooltip}
              >
                ?
              </button>
            </span>
          </div>

          {/* Data rows */}
          {rows.map((row, index) => {
            const inPlanner = planner.some(item => item.rowid === row.rowid);
            return (
              <div key={index} className="results-grid results-row">
                {/* Tag column */}
                <div className="results-grid tag-column">
                  {row.current_course === 1 && (
                    <div className="current-version">
                      {t("common.currentVersion")}
                    </div>
                  )}

                  {(row.community_college_course?.includes("*") || department.includes("*")) && (
                    <div className="foreign-language">
                      {t("common.foreignLanguage")}
                    </div>
                  )}
                </div>

                <span>
                  <RowTextProcessing
                    row={row}
                    rowIndex={index}
                    columnIndex={0}
                    hoveredToken={hoveredToken}
                    setHoveredToken={setHoveredToken}
                    showActiveOnly={showActiveOnly}
                    {...tooltipHandlers}
                    onSearchCc={onSearchCc}
                    onSearchUw={onSearchUw}
                    setSearchCourse={setSearchCourse}
                  />
                </span>
                <span>
                  <RowTextProcessing
                    row={row}
                    rowIndex={index}
                    columnIndex={1}
                    hoveredToken={hoveredToken}
                    setHoveredToken={setHoveredToken}
                    showActiveOnly={showActiveOnly}
                    {...tooltipHandlers}
                    onSearchCc={onSearchCc}
                    onSearchUw={onSearchUw}
                    setSearchCourse={setSearchCourse}
                  />
                </span>
                <span>{row.uw_req}</span>
                <span>{row.effective_date}</span>
                {/* Add to Planner */}
                <span>
                  <button
                    type="button"
                    className="results-planner-action"
                    data-action={inPlanner ? "remove" : "add"}
                    aria-label={inPlanner
                      ? t("planner.removeCourse", { course: row.community_college_course })
                      : t("planner.addCourse", { course: row.community_college_course })}
                    onClick={() => setPlanner(current =>
                      current.some(item => item.rowid === row.rowid)
                        ? current.filter(item => item.rowid !== row.rowid)
                        : [...current, row]
                    )}
                  >
                    {inPlanner ? "\u00d7" : "+"}
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
