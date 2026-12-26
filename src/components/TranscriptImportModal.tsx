import { useModalTransition } from "../hooks/useModalTransition";
import { useTranslation } from "react-i18next";
import { useContext, useRef, useState, type RefObject } from "react";
import type { AdvisoryTooltipHandlers, Equivalency, ReviewCourse } from "../types/type";
import { PlannerMembershipContext } from "./PlannerMembershipContext";
import TranscriptCourseSidebar from "./TranscriptCourseSidebar";
import QuarterYearFilter from "./QuarterYearFilter";
import TranscriptCandidatePicker from "./TranscriptCandidatePicker";
import "./TranscriptImportModal.css";
import type { QuarterMatcher } from "../utils/determineEffectiveDateRange";

const quarterNames: Record<string, string> = { AUT: "autumn", WIN: "winter", SPR: "spring", SUM: "summer" };

type Props = {
  collegeLabel: string;
  matchesQuarterYear?: QuarterMatcher;
  tooltipHandlers: AdvisoryTooltipHandlers;
  courses: ReviewCourse[];
  onSavePending: (courses: ReviewCourse[]) => void;
  planner: Equivalency[];
  logoRef: RefObject<HTMLImageElement | null>;
  onPlannerImported: (planner: Equivalency[], count: number) => void;
  onClose: () => void;
};

export default function TranscriptImportModal({
  collegeLabel,
  tooltipHandlers,
  matchesQuarterYear,
  courses,
  onSavePending,
  planner,
  logoRef,
  onPlannerImported,
  onClose,
}: Props) {
  const { t } = useTranslation();

  const courseList = courses;
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeModal = useModalTransition(dialogRef, logoRef, onClose);

  const [selectedIndex, setCurrentIndex] = useState<number>();
  const availableCandidates = courseList.map(course =>
    course.candidates.filter(row => matchesQuarterYear?.(row.rowid, course)));
  const order = courseList.map((_, index) => index).sort((a, b) =>
    Number(Boolean(availableCandidates[b].length)) - Number(Boolean(availableCandidates[a].length)));
  const currentIndex = selectedIndex ?? order[0] ?? 0;
  const position = order.indexOf(currentIndex);

  const currentCourse = courseList[currentIndex];
  const visibleCandidates = availableCandidates[currentIndex] ?? [];
  const [screen, setScreen] = useState<"review" | "missing">("review");
  const plannerIds = useContext(PlannerMembershipContext);
  const sidebarCourses = courseList.map((course, index) => ({
    empty: availableCandidates[index].length === 0,
    course: course.course,
    completed: Boolean(course.selected || course.candidates.some(row =>
      plannerIds.has(row.rowid) && matchesQuarterYear?.(row.rowid, course))),
  }));
  const missingCourses = courseList.filter((_, index) => !sidebarCourses[index].completed);
  const selectedCandidates = courseList.flatMap(course => course.selected ? [course.quarter && course.year ? { ...course.selected, quarter: course.quarter, year: course.year } : planner.find(row => row.rowid === course.selected?.rowid) ?? course.selected] : []);

  function updateCurrentCourse(change: Partial<Pick<ReviewCourse, "quarter" | "year" | "selected">>): void {
    onSavePending(courseList.map((course, index) => {
      if (index !== currentIndex) return course;
      const updated = { ...course, ...change };
      if (updated.selected && matchesQuarterYear?.(updated.selected.rowid, updated) === false) {
        updated.selected = undefined;
      }
      return updated;
    }));
  }

  function importSelected(): void {
    const updatedPlanner = Array.from(
      new Map(
        [...planner, ...selectedCandidates].map((course) => [
          course.rowid,
          course,
        ])
      ).values()
    );

    void closeModal(() => {
      onSavePending(missingCourses);
      onPlannerImported(updatedPlanner, selectedCandidates.length);
    });
  }

  return (
    <div className="transcript-modal-backdrop">
      <div
        className="transcript-modal"
        ref={dialogRef}
        data-screen={screen}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transcript-modal-title"
      >
        {screen === "missing" ? (
          <>
            <div className="transcript-modal-content">
              <h2 id="transcript-modal-title">{t("transcript.missingTitle")}</h2>
              <ul className="transcript-missing-courses">
                {missingCourses.map((course, index) => (
                  <li key={index}>{course.course}</li>
                ))}
              </ul>
            </div>
            <div className="transcript-modal-footer">
              <button type="button" className="transcript-modal-nav-button" autoFocus onClick={() => {
                setCurrentIndex(sidebarCourses.findIndex(course => !course.completed));
                setScreen("review");
              }}>
                {t("transcript.backToImporter")}
              </button>
              <button type="button" className="transcript-import-planner-button" onClick={importSelected}>
                {t("transcript.importAnyway")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="transcript-modal-header">
              <h2 id="transcript-modal-title">
                {t("common.importTranscript")}
              </h2>

              <button
                type="button"
                className="transcript-modal-close"
                onClick={() => void closeModal(() => onSavePending(courseList))}
                aria-label={t("transcript.closeTranscriptImport")}
              >
                &times;
              </button>
            </div>

            <div className="transcript-review-body">
              {courseList.length > 0 && (
                <TranscriptCourseSidebar courses={order.map(index => sidebarCourses[index])} currentIndex={position} onNavigate={next => setCurrentIndex(order[next])} />
              )}
              <div className="transcript-modal-content" key={currentIndex}>
                {courseList.length === 0 ? (
                  <p>{t("transcript.noTranscriptCoursesPending")}</p>
                ) : (
                  <div className="transcript-course-page">
                    <div className="transcript-course-page-header">
                      <h3>{currentCourse.course}</h3>

                      <span className="transcript-course-counter">
                        {t("transcript.position", { position: position + 1, total: courseList.length })}
                      </span>
                    </div>

                    <QuarterYearFilter
                      quarter={currentCourse.quarter}
                      year={currentCourse.year}
                      onChange={updateCurrentCourse}
                      tooltipHandlers={tooltipHandlers}
                    />

                    <TranscriptCandidatePicker
                      emptyMessage={t(currentCourse.candidates.length && currentCourse.quarter && currentCourse.year
                        ? "search.outsideDate" : "search.noMatch", {
                        source: collegeLabel, target: "UW", course: currentCourse.course,
                        quarter: currentCourse.quarter && t(`dateFilter.${quarterNames[currentCourse.quarter]}`),
                        year: currentCourse.year,
                      })}
                      candidates={visibleCandidates}
                      selected={currentCourse.selected}
                      onSelect={selected => updateCurrentCourse({ selected })}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="transcript-modal-footer">
              <button
                type="button"
                className="transcript-modal-nav-button"
                onClick={() => setCurrentIndex(order[position - 1])}
                disabled={position === 0}
              >
                {t("common.previous")}
              </button>

              <button
                type="button"
                className="transcript-modal-nav-button"
                onClick={() => setCurrentIndex(order[position + 1])}
                disabled={
                  courseList.length === 0 ||
                  position === courseList.length - 1
                }
              >
                {t("common.next")}
              </button>

              <button
                type="button"
                className="transcript-import-planner-button"
                onClick={() => missingCourses.length ? setScreen("missing") : importSelected()}
                disabled={courseList.length === 0}
              >
                {t("transcript.importToPlanner")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
