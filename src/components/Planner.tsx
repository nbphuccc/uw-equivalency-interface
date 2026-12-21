import { usePlannerDrag } from "../hooks/usePlannerDrag";
import HelpBadge from "./HelpBadge";
import { isValidYear, showYearError } from "../utils/yearValidation";
import { useTranslation } from "react-i18next";
import { useState, useLayoutEffect, useRef } from "react";
import type { AdvisoryTooltipHandlers, Equivalency, HoveredToken } from "../types/type";
import RowTextProcessing from "./RowTextProcessing";
import { groupByCommunityCollege } from "../utils/groupBy";
import trashCanIcon from "../assets/trash-can.svg";
import plannerIcon from "../assets/planner.png";
import warningIcon from "../assets/warning.png";
import type { QuarterMatcher } from "../utils/determineEffectiveDateRange";
import { getCollegeLogo } from "../utils/collegeGrouping";
import "./ResultsTable.css";
import PlannerExporter from "./PlannerExporter";

const seasons = ["WIN", "SPR", "SUM", "AUT"];
const names = ["winter", "spring", "summer", "autumn"];
function termKey(row: Equivalency) {
  const index = seasons.indexOf(row.quarter ?? "");
  return row.year && index >= 0 ? row.year * 4 + index : undefined;
}

function QuarterError({ id, invalidYear, duplicate }: { id: string; invalidYear: boolean; duplicate: boolean }) {
  const { t } = useTranslation();
  if (!invalidYear && !duplicate) return null;
  return <span id={id} className="planner-quarter-error" role="alert">
    {t(invalidYear ? "dateFilter.invalidYear" : "planner.duplicateQuarter")}
  </span>;
}

type QuarterHeaderProps = {
  term: number;
  terms: number[];
  onChange: (replacement?: number) => void;
};

function QuarterHeader({ term, terms, onChange }: QuarterHeaderProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [season, setSeason] = useState(term % 4);
  const [year, setYear] = useState(String(Math.floor(term / 4)));
  const [blurred, setBlurred] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const label = t("dateFilter." + names[term % 4]) + " " + Math.floor(term / 4);
  const yearError = showYearError(year, blurred);

  return <div className="department-header quarter-heading">
    {editing ? <form className="quarter-editor" noValidate onChange={() => setDuplicate(false)}
      onSubmit={event => {
        event.preventDefault();
        if (!isValidYear(year)) return;
        const replacement = Number(year) * 4 + season;
        if (replacement !== term && terms.includes(replacement)) {
          setDuplicate(true);
          return;
        }
        setEditing(false);
        if (replacement !== term) onChange(replacement);
      }}>
      <select autoFocus aria-label={t("common.quarter")} value={season} onChange={e => setSeason(Number(e.target.value))}>
        {names.map((name, index) => <option key={name} value={index}>{t("dateFilter." + name)}</option>)}
      </select>
      <div className="planner-year-field">
        <input type="text" inputMode="numeric" aria-label={t("common.year")} aria-invalid={yearError}
          aria-describedby={yearError ? "edit-year-error-" + term : undefined} value={year}
          onBlur={() => setBlurred(true)} onChange={e => { setBlurred(false); setYear(e.target.value); }} />
      </div>
      <div className="quarter-submit-feedback">
        <button disabled={!isValidYear(year)}>{t("planner.save")}</button>
        <button type="button" onClick={() => setEditing(false)}>{t("planner.cancel")}</button>
        <QuarterError id={"edit-year-error-" + term} invalidYear={yearError} duplicate={duplicate} />
      </div>
    </form> : <h3>{label}</h3>}
    <div className="quarter-actions">
      {!editing && <button type="button" aria-label={t("planner.editQuarter", { quarter: label })} onClick={() => {
        setSeason(term % 4);
        setYear(String(Math.floor(term / 4)));
        setBlurred(false);
        setDuplicate(false);
        setEditing(true);
      }}><span aria-hidden="true">&#9998;</span></button>}
      <button type="button" className="delete-quarter" aria-label={t("planner.deleteQuarter", { quarter: label })} onClick={() => onChange()}>
        <img src={trashCanIcon} alt="" />
      </button>
    </div>
  </div>;
}

type Props = {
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

export default function Planner({
  showActiveOnly,
  planner,
  setSearchCourse,
  setSelectedCollege,
  onSearchCc,
  onSearchUw,
  setPlanner,
  tooltipHandlers,
  matchesQuarterYear,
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

  const [byQuarter, setByQuarter] = useState(false);
  useLayoutEffect(() => {
    const content = plannerContentRef.current;
    if (!byQuarter || !content) return;
    const logos = content.querySelectorAll<HTMLImageElement>(".quarter-college-logo img");
    const updateLogoWidth = () => {
      let widest = 0;
      for (const logo of logos) widest = Math.max(widest, logo.getBoundingClientRect().width);
      content.style.setProperty("--quarter-logo-width", Math.ceil(widest) + "px");
    };
    updateLogoWidth();
    const observer = new ResizeObserver(updateLogoWidth);
    logos.forEach(logo => observer.observe(logo));
    return () => observer.disconnect();
  }, [byQuarter, planner]);
  const [added, setAdded] = useState<number[]>([]);
  const quarterToReveal = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (quarterToReveal.current === null) return;
    const content = plannerContentRef.current;
    const wrapper = content?.parentElement;
    const quarter = content?.querySelector(
      `[data-quarter-key="${quarterToReveal.current}"]`
    );
    if (!quarter || !wrapper || !content || !isExpanded) {
      quarterToReveal.current = null;
      return;
    }
    // Wait for the animated wrapper to reach the new content height.
    function alignQuarter() {
      if (Math.abs(wrapper!.clientHeight - content!.scrollHeight) > 1) return;
      quarterToReveal.current = null;
      observer.disconnect();
      window.scrollBy({
        top: quarter!.getBoundingClientRect().bottom - document.documentElement.clientHeight,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
    const observer = new ResizeObserver(alignQuarter);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [added, isExpanded]);
  const [draftSeason, setDraftSeason] = useState<number>();
  const [draftYear, setDraftYear] = useState<string>();
  const [duplicateQuarter, setDuplicateQuarter] = useState(false);
  const pending = planner.filter(row => termKey(row) === undefined);
  const showCollegeColumn = byQuarter && new Set(planner.map(row => row.college_name)).size >= 2;
  const terms = [...new Set([...added, ...planner.flatMap(row => termKey(row) ?? [])])].sort((a,b) => a-b);
  const [removedLastQuarter, setRemovedLastQuarter] = useState(false);
  const needsDefaultQuarter = terms.length === 0 && !removedLastQuarter;
  const autumn = new Date().getFullYear() * 4 + seasons.indexOf("AUT");
  function selectView(quarterView: boolean) {
    if (quarterView && needsDefaultQuarter) setAdded([autumn]);
    setByQuarter(quarterView);
  }
  const next = terms.length ? terms[terms.length - 1] + 1 : autumn;
  const season = draftSeason ?? next % 4;
  const year = draftYear ?? String(Math.floor(next / 4));
  const [yearBlurred, setYearBlurred] = useState(false);
  const invalidYear = !isValidYear(year);
  const yearError = showYearError(year, yearBlurred);
  const target = Number(year) * 4 + season;
  const groups: [string, Equivalency[]][] = byQuarter
    ? terms.map(key => [String(key), planner.filter(row => termKey(row) === key)])
    : Object.entries(groupByCommunityCollege(planner));
  function changeQuarter(term: number, replacement?: number) {
    if (replacement === undefined && terms.length === 1) {
      setRemovedLastQuarter(true);
      setDraftSeason(undefined);
      setDraftYear(undefined);
      setDuplicateQuarter(false);
    }
    setAdded(previous => {
      const remaining = previous.filter(key => key !== term);
      return replacement === undefined ? remaining : [...remaining, replacement];
    });
    setPlanner(previous => previous.map(row => termKey(row) === term ? {
      ...row,
      quarter: replacement === undefined ? undefined : seasons[replacement % 4],
      year: replacement === undefined ? undefined : Math.floor(replacement / 4),
    } : row));
  }

  function inactiveWithoutDate(row: Equivalency) {
    return row.current_course === 0 && !row.effective_date?.trim();
  }

  function warningIconFor(message: string) {
    const show = (x: number, y: number) => {
      tooltipHandlers.handleTagMove(x, y);
      tooltipHandlers.showMessage(message);
    };
    return <img className="quarter-warning-icon" src={warningIcon} width={24} height={24}
      draggable={false} alt={message} tabIndex={0}
      onMouseEnter={event => show(event.clientX, event.clientY)}
      onMouseMove={event => tooltipHandlers.handleTagMove(event.clientX, event.clientY)}
      onMouseLeave={tooltipHandlers.hideTooltip}
      onFocus={event => {
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        show(left, bottom);
      }}
      onBlur={tooltipHandlers.hideTooltip} />;
  }
  function assignCourse(id: string, key?: number) {
    if (!planner.some(row => String(row.rowid) === id)) return;
    setAdded(terms);
    setPlanner(rows => rows.map(row => String(row.rowid) === id
      ? { ...row, quarter: key === undefined ? undefined : seasons[key % 4],
          year: key === undefined ? undefined : Math.floor(key / 4) } : row));
  }

  const { containerHandlers, courseHandlers, quarterHandlers } = usePlannerDrag({
    byQuarter, plannerContentRef, hideTooltip: tooltipHandlers.hideTooltip, assignCourse,
  });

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
          {...containerHandlers}
          className={`planner-content ${isExpanded ? "expanded" : ""}`}
      >
          <div className="planner-sort" role="group" aria-label={t("planner.sortBy")}>
            {[false,true].map(value => <button key={String(value)} aria-pressed={byQuarter === value} onClick={() => selectView(value)}>{t(value ? "planner.byQuarter" : "planner.byCollege")}</button>)}
          </div>
          {byQuarter && <form className="quarter-form" noValidate onChange={() => setDuplicateQuarter(false)} onSubmit={event => {
            event.preventDefault();
            if (invalidYear) return;
            if (terms.includes(target)) {
              setDuplicateQuarter(true);
              return;
            }
            setDuplicateQuarter(false);
            quarterToReveal.current = target;
            setAdded(previous => [...new Set([...previous, target])]);
            setDraftYear(undefined);
            setDraftSeason(undefined);
          }}>
            <select aria-label={t("common.quarter")} value={season} onChange={e => setDraftSeason(Number(e.target.value))}>{names.map((name,i) => <option key={name} value={i}>{t("dateFilter." + name)}</option>)}</select>
            <div className="planner-year-field">
              <input aria-label={t("common.year")} aria-invalid={yearError}
                aria-describedby={yearError ? "planner-year-error" : undefined}
                type="text" inputMode="numeric" required value={year}
                onBlur={() => setYearBlurred(true)}
                onChange={e => {
                  setYearBlurred(false);
                  setDraftYear(e.target.value);
                }} />
            </div>
            <div className="quarter-submit-feedback">
              <button disabled={invalidYear}>{t("planner.addQuarter")}</button>
              <QuarterError id="planner-year-error" invalidYear={yearError} duplicate={duplicateQuarter && terms.includes(target)} />
            </div>
          </form>}
          <div className={byQuarter && pending.length ? "quarter-layout" : undefined}>
          {byQuarter && pending.length > 0 && <aside className="pending-courses">
            <HelpBadge label={t("planner.dragHint")} message={t("planner.dragHint")} tooltipHandlers={tooltipHandlers} />
            <h3>{t("planner.pendingCourses", { count: pending.length })}</h3>
            {pending.map(row => <div key={row.rowid} {...courseHandlers(row, false)} title={row.community_college_course}>{inactiveWithoutDate(row) && warningIconFor(t("planner.inactiveWithoutDate"))}{row.community_college_course}</div>)}
          </aside>}
          <div style={{minWidth: 0}}>
          {(byQuarter ? terms.length === 0 : planner.length === 0) ? (
            <p className="planner-empty">
              {t(byQuarter && planner.length ? "planner.noQuarters" : "planner.empty")}
            </p>
          ) : (
            <>
              {groups.map(([collegeName, rows]) => (
                <div key={byQuarter ? t("dateFilter." + names[Number(collegeName)%4]) + " " + Math.floor(Number(collegeName)/4) : collegeName} className="department" data-season={byQuarter ? seasons[Number(collegeName)%4] : undefined}
                  {...quarterHandlers(Number(collegeName))}>
                  {byQuarter ? <QuarterHeader term={Number(collegeName)} terms={terms}
                    onChange={replacement => changeQuarter(Number(collegeName), replacement)} />
                    : <h3 className="department-header">{collegeName}</h3>}

                  <div className={byQuarter ? "quarter-results" : undefined} data-show-college={showCollegeColumn}>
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
                    const outsideRange = byQuarter && matchesQuarterYear?.(row.rowid, row) === false;
                    const warning = inactiveWithoutDate(row) ? t("planner.inactiveWithoutDate")
                      : outsideRange ? t("planner.outsideEffectiveRange") : undefined;
                    return <div
                      key={row.rowid} {...courseHandlers(row, true)}
                      className="results-grid results-row"
                      data-outside-range={warning ? true : undefined}
                    >
                      <div className="results-grid tag-column">
                        {warning && warningIconFor(warning)}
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
                </div>
              ))}
            </>
          )}

          </div></div>
          <div className="export-planner-container">
              <PlannerExporter planner={planner} quarters={byQuarter ? [
                ...groups.map(([key, rows]) => ({
                  title: t("dateFilter." + names[Number(key) % 4]) + " " + Math.floor(Number(key) / 4),
                  season: seasons[Number(key) % 4],
                  rows,
                })),
                ...(pending.length ? [{ title: t("planner.pendingCourses", { count: pending.length }), rows: pending }] : []),
              ] : undefined} />
          </div>

        </div>
      </div>
    </div>
  );
}
