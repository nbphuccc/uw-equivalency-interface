import { useTranslation } from "react-i18next";
import { useQuarterScroll } from "./useScrolling";
import { usePlannerDrag } from "./usePlannerDrag";
import { isValidYear, showYearError } from "../utils/yearValidation";
import { useLayoutEffect, useState } from "react";
import type { Equivalency } from "../types/type";
import type { PlannerProps } from "../components/PlannerCourseTable";

export const seasons = ["SPR", "SUM", "AUT", "WIN"];
export const names = ["spring", "summer", "autumn", "winter"];
export function termKey(row: Equivalency) {
  const index = seasons.indexOf(row.quarter ?? "");
  return row.year && index >= 0 ? row.year * 4 + index : undefined;
}

export function useQuarterPlanner(
  { planner, setPlanner, tooltipHandlers }: PlannerProps,
  plannerContentRef: React.RefObject<HTMLDivElement | null>,
  isExpanded: boolean,
  byQuarter: boolean,
) {
  const { t } = useTranslation();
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
  }, [byQuarter, planner, plannerContentRef]);
  const [added, setAdded] = useState<number[]>([]);
  const { scrollToNewQuarter, scrollToExpandedQuarter } = useQuarterScroll(plannerContentRef, added, isExpanded);
  const [draftSeason, setDraftSeason] = useState<number>();
  const [draftYear, setDraftYear] = useState<string>();
  const [duplicateQuarter, setDuplicateQuarter] = useState(false);
  const pending = planner.filter(row => termKey(row) === undefined);
  const showCollegeColumn = byQuarter && new Set(planner.map(row => row.college_name)).size >= 2;
  const terms = [...new Set([...added, ...planner.flatMap(row => termKey(row) ?? [])])].sort((a,b) => a-b);
  const [removedLastQuarter, setRemovedLastQuarter] = useState(false);
  const needsDefaultQuarter = terms.length === 0 && !removedLastQuarter;
  const autumn = (new Date().getFullYear() - 1) * 4 + seasons.indexOf("AUT");
  function selectView(quarterView: boolean) {
    if (quarterView && needsDefaultQuarter) setAdded([autumn]);
  }
  const next = terms.length ? terms[terms.length - 1] + 1 : autumn;
  const season = draftSeason ?? next % 4;
  const year = draftYear ?? String(Math.floor(next / 4));
  const [yearBlurred, setYearBlurred] = useState(false);
  const invalidYear = !isValidYear(year);
  const yearError = showYearError(year, yearBlurred);
  const target = Number(year) * 4 + season;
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

  function assignCourse(id: string, key?: number) {
    const course = planner.find(row => String(row.rowid) === id);
    if (!course || termKey(course) === key) return;
    scrollToExpandedQuarter(key);
    setAdded(terms);
    setPlanner(rows => rows.map(row => String(row.rowid) === id
      ? { ...row, quarter: key === undefined ? undefined : seasons[key % 4],
          year: key === undefined ? undefined : Math.floor(key / 4) } : row));
  }

  const { containerHandlers, courseHandlers, quarterHandlers } = usePlannerDrag({
    byQuarter, plannerContentRef, hideTooltip: tooltipHandlers.hideTooltip, assignCourse,
  });

  const groups = byQuarter ? terms.map(term => ({
    term, title: t("dateFilter." + names[term % 4]) + " " + Math.floor(term / 4),
    season: seasons[term % 4], rows: planner.filter(row => termKey(row) === term),
  })) : [];
  return { groups, selectView, containerHandlers, courseHandlers, quarterHandlers, terms, pending, showCollegeColumn,
    season, year, yearError, invalidYear, target, duplicateQuarter, setDuplicateQuarter, scrollToNewQuarter,
    setAdded, setDraftYear, setDraftSeason, setYearBlurred, changeQuarter };
}
