import { useTranslation } from "react-i18next";
import type { AdvisoryTooltipHandlers, Equivalency, HoveredToken } from "../types/type";
import RowTextProcessing from "./RowTextProcessing";
import trashCanIcon from "../assets/trash-can.svg";
import type { QuarterMatcher } from "../utils/determineEffectiveDateRange";
import { getCollegeLogo } from "../utils/collegeGrouping";
import { useState } from "react";
import { inactiveWithoutDate } from "../utils/plannerCourse";
import PlannerWarning from "./PlannerWarning";

export type PlannerProps = {
  matchesQuarterYear?: QuarterMatcher;
  showActiveOnly: boolean;
  planner: Equivalency[];
  setSearchCourse: (val: string) => void;
  setSelectedCollege: (collegeName: string, collegeGroup: string) => void;
  onSearchCc: (course: string, showActiveOnly: boolean, college: string) => void;
  onSearchUw: (course: string, showActiveOnly: boolean, college: string) => void;
  setPlanner: React.Dispatch<React.SetStateAction<Equivalency[]>>;
  tooltipHandlers: AdvisoryTooltipHandlers;
};

type TableProps = Omit<PlannerProps, "planner"> & {
  rows: Equivalency[];
  showCollegeColumn?: boolean;
  courseHandlers?: (row: Equivalency, assigned: boolean) => React.HTMLAttributes<HTMLDivElement>;
};

export default function PlannerCourseTable({
  rows, showCollegeColumn = false, courseHandlers, matchesQuarterYear, setPlanner,
  tooltipHandlers, showActiveOnly, onSearchCc, onSearchUw, setSearchCourse, setSelectedCollege,
}: TableProps) {
  const { t } = useTranslation();
  const [hoveredToken, setHoveredToken] = useState<HoveredToken>({
    position: null,
    row: null,
    column: null,
    department: null,
  });

  return (
    <div className={courseHandlers ? "quarter-results" : undefined} data-show-college={showCollegeColumn}>
    <div className="results-grid results-header">
      <span></span>
      {showCollegeColumn && <span>{t("common.college")}</span>}
      <span>{t("common.course")}</span>
      <span>{t("common.uwEquivalent")}</span>
      <span>{t("common.uwReq")}</span>
      <span>{t("common.effectiveDate")}</span>
      <span />
    </div>

    {rows.map((row, index) => {
      const outsideRange = courseHandlers && matchesQuarterYear?.(row.rowid, row) === false;
      const warning = inactiveWithoutDate(row) ? t("planner.inactiveWithoutDate")
        : outsideRange ? t("planner.outsideEffectiveRange") : undefined;
      return <div
        key={row.rowid} {...courseHandlers?.(row, true)}
        className="results-grid results-row"
        data-outside-range={warning ? true : undefined}
      >
        <div className="results-grid tag-column">
          {warning && <PlannerWarning message={warning} tooltipHandlers={tooltipHandlers} />}
          {row.current_course === 1 && (
            <div className="current-version">
              {t("common.currentVersion")}
            </div>
          )}

          {(row.community_college_course?.includes("*") ||
            row.department.includes("*")) && (
            <div className="foreign-language">
              {t("common.foreignLanguage")}
            </div>
          )}
        </div>

        {showCollegeColumn && <span className="quarter-college-logo" title={row.college_name}>
          {getCollegeLogo(row.college_name) ?
            <img src={getCollegeLogo(row.college_name)} alt={row.college_name} draggable={false} /> :
            row.college_name}
        </span>}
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
            setSelectedCollege={setSelectedCollege}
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
            setSelectedCollege={setSelectedCollege}
          />
        </span>

        <span>{row.uw_req}</span>
        <span>{row.effective_date}</span>

        <span>
            <button
                type="button"
                className="planner-remove-button"
                aria-label={t("planner.removeCourse", { course: row.community_college_course })}
                title={t("planner.removeFromPlanner")}
                onClick={() => {
                    setPlanner((previous) =>
                    previous.filter((item) => item.rowid !== row.rowid)
                    );
                }}
                >
                <img src={trashCanIcon} alt="" />
            </button>
        </span>
      </div>;
    })}
    </div>
  );
}
