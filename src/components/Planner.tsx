import { useTranslation } from "react-i18next";
import { useState, useLayoutEffect, useRef } from "react";
import type { AdvisoryTooltipHandlers, Equivalency, HoveredToken } from "../types/type";
import RowTextProcessing from "./RowTextProcessing";
import { groupByCommunityCollege } from "../utils/groupBy";
import trashCanIcon from "../assets/trash-can.svg";
import plannerIcon from "../assets/planner.png";
import "./ResultsTable.css";
import PlannerExporter from "./PlannerExporter";

type Props = {
  showActiveOnly: boolean;
  planner: Equivalency[];
  setSearchCourse: (val: string) => void;
  setSelectedCollege: (collegeName: string, collegeGroup: string) => void;
  onSearchCc: (course: string, showActiveOnly: boolean, college: string) => void;
  onSearchUw: (course: string, showActiveOnly: boolean, college: string) => void;
  setPlanner: React.Dispatch<React.SetStateAction<Equivalency[]>>;
  tooltipHandlers: AdvisoryTooltipHandlers;
};

export default function Planner({
  showActiveOnly,
  planner,
  setSearchCourse,
  setSelectedCollege,
  onSearchCc,
  onSearchUw,
  setPlanner,
  tooltipHandlers,
}: Props) {
  const { t } = useTranslation();

    const [isExpanded, setIsExpanded] = useState(false);
    const [contentHeight, setContentHeight] = useState(0);
    const plannerContentRef = useRef<HTMLDivElement>(null);
  const [hoveredToken, setHoveredToken] = useState<HoveredToken>({
    position: null,
    row: null,
    column: null,
    department: null,
  });

  useLayoutEffect(() => {
    const content = plannerContentRef.current;
    if (!content) return;

    const updateHeight = () => {
      setContentHeight(content.scrollHeight);
    };

    updateHeight();

    const resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(content);

    return () => resizeObserver.disconnect();
  }, []);

  const grouped = groupByCommunityCollege(planner);

  return (
    <div className="planner">
      <button
        type="button"
        className="planner-toggle"
        onClick={() => setIsExpanded((previous) => !previous)}
        aria-expanded={isExpanded}
        aria-controls="planner-content"
      >
        <span className="planner-title">
          <img className="planner-icon" src={plannerIcon} alt="" width={24} height={24} />
          {planner.length === 0
            ? t("planner.emptyTitle")
            : t("planner.count", { count: planner.length })}
        </span>

        <span
          className={`planner-arrow ${isExpanded ? "expanded" : ""}`}
          aria-hidden="true"
        >
          ▼
        </span>
      </button>

      <div
          id="planner-content"
          className="planner-content-wrapper"
          style={{
              height: isExpanded ? `${contentHeight}px` : "0px",
          }}
          aria-hidden={!isExpanded}
      >
      <div
          ref={plannerContentRef}
          className={`planner-content ${isExpanded ? "expanded" : ""}`}
      >
          {planner.length === 0 ? (
            <p className="planner-empty">
              {t("planner.empty")}
            </p>
          ) : (
            <>
              {Object.entries(grouped).map(([collegeName, rows]) => (
                <div key={collegeName} className="department">
                  <h3 className="department-header">
                    {collegeName}
                  </h3>

                  <div className="results-grid results-header">
                    <span></span>
                    <span>{t("common.course")}</span>
                    <span>{t("common.uwEquivalent")}</span>
                    <span>{t("common.uwReq")}</span>
                    <span>{t("common.effectiveDate")}</span>
                    <span>{t("planner.remove")}</span>
                  </div>

                  {rows.map((row, index) => (
                    <div
                      key={row.rowid}
                      className="results-grid results-row"
                    >
                      <div className="results-grid tag-column">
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
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}

          <div className="export-planner-container">
              <PlannerExporter planner={planner} />
          </div>

        </div>
      </div>
    </div>
  );
}
