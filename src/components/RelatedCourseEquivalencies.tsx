import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { searchUwCourses } from "../db/queries";
import type { Equivalency } from "../types/type";
import { PlannerMembershipContext } from "./PlannerMembershipContext";
import TranscriptCandidatePicker from "./TranscriptCandidatePicker";
import TranscriptCourseSidebar from "./TranscriptCourseSidebar";

const toggleLabels = {
  requirements: { show: "uwDetail.showRequirements", hide: "uwDetail.hideRequirements" },
  prerequisite: { show: "uwDetail.showPrerequisites", hide: "uwDetail.hidePrerequisites" },
  corequisite: { show: "uwDetail.showCorequisites", hide: "uwDetail.hideCorequisites" },
  dependent: { show: "uwDetail.showDependents", hide: "uwDetail.hideDependents" },
};

type Props = { onImportCandidates: (courses: Equivalency[]) => void; kind: keyof typeof toggleLabels; codes: string[]; college: string; collegeLabel: string };

export default function RelatedCourseEquivalencies({ kind, codes, college, collegeLabel, onImportCandidates }: Props) {
  const { t } = useTranslation();
  const courseCodes = useMemo(() => [...new Set(codes)], [codes]);
  const sidebarLabel = { dependent: "dependents", prerequisite: "prerequisites", corequisite: "corequisite", requirements: "requirements" }[kind];
  const emptyMessagePrefix = {
    requirements: "candidates.noRequirement",
    prerequisite: "candidates.noPrerequisite",
    corequisite: "candidates.noCorequisite",
    dependent: "candidates.noDependent",
  }[kind];
  const emptyMessage = emptyMessagePrefix + (courseCodes.length === 1 ? "Match" : "Matches");
  const [expanded, setExpanded] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const [selectedCode, setSelectedCode] = useState<string>();
  const [choices, setChoices] = useState<Record<string, Equivalency | undefined>>({});
  const [matches, setMatches] = useState<Record<string, Equivalency[] | null>>({});
  const plannerIds = useContext(PlannerMembershipContext);
  const pending = Object.values(choices).filter((row): row is Equivalency =>
    row !== undefined && !plannerIds.has(row.rowid));
  const rank = (code: string) => matches[code]?.length ? 0 : matches[code]?.length === 0 ? 2 : 1;
  const orderedCodes = [...courseCodes].sort((a, b) => rank(a) - rank(b));
  const current = selectedCode ?? orderedCodes[0];
  const allEmpty = courseCodes.every(code => matches[code]?.length === 0);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const card = panel?.closest("section");
    const viewport = panel?.closest<HTMLElement>(".transcript-modal-content");
    if (!expanded || !panel || !card || !viewport) return;

    let previousHeight = 0;
    const observer = new ResizeObserver(() => {
      const { height, bottom } = card.getBoundingClientRect();
      if (height > previousHeight) {
        const overflow = bottom - Math.min(viewport.getBoundingClientRect().bottom, window.innerHeight);
        if (overflow > 0) viewport.scrollTop += Math.ceil(overflow);
      }
      previousHeight = height;
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, [expanded]);

  useEffect(() => {
    if (!expanded || !college) return;
    let active = true;
    for (const code of courseCodes) {
      void searchUwCourses(college, code, false).then(rows => {
        const unique = [...new Map(rows.map(row => [row.rowid, row])).values()];
        if (active) setMatches(previous => ({ ...previous, [code]: unique }));
      }).catch(() => {
        if (active) setMatches(previous => ({ ...previous, [code]: null }));
      });
    }
    return () => { active = false; };
  }, [expanded, college, courseCodes]);

  if (!courseCodes.length) return null;

  return (
    <div className="related-course-equivalencies">
      <button type="button" className="transcript-modal-nav-button" aria-expanded={expanded}
        disabled={!college} onClick={() => { setHasOpened(true); setExpanded(!expanded); }}>
        {t(toggleLabels[kind][expanded ? "hide" : "show"])}
      </button>
      <div ref={panelRef} className="related-course-roll" data-expanded={expanded} inert={!expanded}>
        <div className="related-course-roll-content">
          {hasOpened && (allEmpty ? (
            <p className="related-course-empty" role="status">{t(emptyMessage, { college: collegeLabel })}</p>
          ) : (
            <div className="transcript-review-body">
              <TranscriptCourseSidebar label={t("uwDetail." + sidebarLabel)} currentIndex={orderedCodes.indexOf(current)} onNavigate={index => setSelectedCode(orderedCodes[index])}
                courses={orderedCodes.map(course => ({
                  empty: matches[course]?.length === 0,
                  course, completed: Boolean(choices[course] || matches[course]?.some(row => plannerIds.has(row.rowid))),
                }))}>
                <button type="button" className="transcript-import-planner-button" disabled={!pending.length}
                  onClick={() => { onImportCandidates(pending); setChoices({}); }}>
                  {t("transcript.importToPlanner")}
                </button>
              </TranscriptCourseSidebar>
              <div className="transcript-modal-content">
                <h4>{current}</h4>
                {matches[current] ? (
                  <TranscriptCandidatePicker candidates={matches[current]}
                    emptyMessage={t("search.noMatch", {
                      source: "UW", target: collegeLabel, course: current,
                    })} selected={choices[current]}
                    onSelect={selected => setChoices(previous => ({ ...previous, [current]: selected }))} />
                ) : <p role="status">{t(matches[current] === null ? "uwDetail.equivalencyError" : "uwDetail.loadingEquivalencies")}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
