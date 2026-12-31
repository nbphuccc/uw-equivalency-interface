import { useEquivalencyTranslation } from "../hooks/useEquivalencyTranslation";
import HelpBadge from "./HelpBadge";
import { isValidYear, showYearError } from "../utils/yearValidation";
import { useTranslation } from "react-i18next";
import trashCanIcon from "../assets/trash-can.svg";
import { useState } from "react";
import PlannerCourseTable, { type PlannerProps } from "./PlannerCourseTable";
import { inactiveWithoutDate } from "../utils/plannerCourse";
import PlannerWarning from "./PlannerWarning";
import { names, type useQuarterPlanner } from "../hooks/useQuarterPlanner";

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

export default function PlannerByQuarterTab({ quarter, planner, ...tableProps }: PlannerProps & {
  quarter: ReturnType<typeof useQuarterPlanner>;
}) {
  const { t } = useTranslation();
  const translate = useEquivalencyTranslation();
  const { tooltipHandlers } = tableProps;
  const { groups, courseHandlers, quarterHandlers, terms, pending, showCollegeColumn, season, year, yearError,
    invalidYear, target, duplicateQuarter, setDuplicateQuarter, scrollToNewQuarter, setAdded, setDraftYear,
    setDraftSeason, setYearBlurred, changeQuarter } = quarter;
  return <>
    <form className="quarter-form" noValidate onChange={() => setDuplicateQuarter(false)} onSubmit={event => {
      event.preventDefault();
      if (invalidYear) return;
      if (terms.includes(target)) {
        setDuplicateQuarter(true);
        return;
      }
      setDuplicateQuarter(false);
      scrollToNewQuarter(target);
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
    </form>
    <div className={pending.length ? "quarter-layout" : undefined}>
    {pending.length > 0 && <aside className="pending-courses">
      <HelpBadge label={t("planner.dragHint")} message={t("planner.dragHint")} tooltipHandlers={tooltipHandlers} />
      <h3>{t("planner.pendingCourses", { count: pending.length })}</h3>
      {pending.map(row => {
        const course = translate("community_college_course", row.community_college_course);
        return <div key={row.rowid} {...courseHandlers(row, false)} title={course}>
          {inactiveWithoutDate(row) && <PlannerWarning message={t("planner.inactiveWithoutDate")} tooltipHandlers={tooltipHandlers} />}
          {course}
          <button type="button" className="pending-course-remove"
            aria-label={t("planner.removeCourse", { course })} title={t("planner.removeFromPlanner")}
            onPointerDown={event => event.stopPropagation()}
            onClick={() => tableProps.setPlanner(rows => rows.filter(item => item.rowid !== row.rowid))} />
        </div>;
      })}
    </aside>}
      <div style={{ minWidth: 0 }}>
        {terms.length === 0 && <p className="planner-empty">{t(planner.length ? "planner.noQuarters" : "planner.empty")}</p>}
        {groups.map(({ term, season, rows }) => (
          <div key={term} className="department" data-season={season} {...quarterHandlers(term)}>
            <QuarterHeader term={term} terms={terms} onChange={replacement => changeQuarter(term, replacement)} />
            <PlannerCourseTable {...tableProps} rows={rows} courseHandlers={courseHandlers} showCollegeColumn={showCollegeColumn} />
          </div>
        ))}
      </div>
    </div>
  </>;
}
