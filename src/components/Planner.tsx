import PlannerExporter from "./PlannerExporter";
import { useTranslation } from "react-i18next";
import { useState, useLayoutEffect, useRef } from "react";
import plannerIcon from "../assets/planner.png";
import "./ResultsTable.css";
import PlannerByCollegeTab from "./PlannerByCollegeTab";
import PlannerByQuarterTab from "./PlannerByQuarterTab";
import type { PlannerProps } from "./PlannerCourseTable";
import { useQuarterPlanner } from "../hooks/useQuarterPlanner";

export default function Planner(props: PlannerProps) {
  const { t } = useTranslation();
  const { planner } = props;
  const [isExpanded, setIsExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const plannerContentRef = useRef<HTMLDivElement>(null);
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

  const [byQuarter, setByQuarter] = useState(false);
  const quarter = useQuarterPlanner(props, plannerContentRef, isExpanded, byQuarter);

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
          {...quarter.containerHandlers}
          className={`planner-content ${isExpanded ? "expanded" : ""}`}
      >
          <div className="planner-sort" role="group" aria-label={t("planner.sortBy")}>
            {[false,true].map(value => <button key={String(value)} aria-pressed={byQuarter === value} onClick={() => { quarter.selectView(value); setByQuarter(value); }}>{t(value ? "planner.byQuarter" : "planner.byCollege")}</button>)}
          </div>
          {byQuarter ? <PlannerByQuarterTab {...props} quarter={quarter} /> : <PlannerByCollegeTab {...props} />}
          <div className="export-planner-container">
            <PlannerExporter planner={planner} quarters={byQuarter ? [
              ...quarter.groups,
              ...(quarter.pending.length ? [{ title: t("planner.pendingCourses", { count: quarter.pending.length }), rows: quarter.pending }] : []),
            ] : undefined} />
          </div>
        </div>
      </div>
    </div>
  );
}
