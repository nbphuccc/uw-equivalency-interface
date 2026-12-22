import { useTranslation } from "react-i18next";
import { useRef, useState, type RefObject } from "react";
import type { AdvisoryTooltipHandlers, Equivalency, ReviewCourse } from "../types/type";
import TranscriptCourseSidebar from "./TranscriptCourseSidebar";
import QuarterYearFilter from "./QuarterYearFilter";
import TranscriptCandidatePicker from "./TranscriptCandidatePicker";
import "./TranscriptImportModal.css";
import type { QuarterMatcher } from "../utils/determineEffectiveDateRange";

type Props = {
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

  const [currentIndex, setCurrentIndex] = useState(0);

  const currentCourse = courseList[currentIndex];
  const visibleCandidates = currentCourse?.candidates.filter(candidate => matchesQuarterYear?.(candidate.rowid, currentCourse)) ?? [];
  const [screen, setScreen] = useState<"review" | "missing">("review");
  const missingCourses = courseList.filter(course => !course.selected);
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

  async function closeModal(pending: ReviewCourse[], finishImport?: () => void): Promise<void> {
    const dialog = dialogRef.current;
    if (!dialog || dialog.inert) return;
    dialog.inert = true;
    const logo = logoRef.current;
    if (logo && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const from = dialog.getBoundingClientRect();
      const to = logo.getBoundingClientRect();
      const x = to.left + to.width / 2 - from.left - from.width / 2;
      const y = to.top + to.height / 2 - from.top - from.height / 2;
      const timing = { duration: 360, easing: "ease-in-out", fill: "forwards" as const };
      dialog.parentElement?.animate([{ backgroundColor: "rgba(0,0,0,.5)" }, { backgroundColor: "transparent" }], timing);
      await dialog.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width}, ${to.height / from.height})`, opacity: 0 },
      ], timing).finished;
      if (!dialog.isConnected) return;
    }

    onSavePending(pending);
    finishImport?.();
    onClose();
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

    void closeModal(missingCourses, () => onPlannerImported(updatedPlanner, selectedCandidates.length));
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
                setCurrentIndex(courseList.findIndex(course => !course.selected));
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
                onClick={() => void closeModal(courseList)}
                aria-label={t("transcript.closeTranscriptImport")}
              >
                ×
              </button>
            </div>

            <div className="transcript-review-body">
              {courseList.length > 0 && (
                <TranscriptCourseSidebar courses={courseList} currentIndex={currentIndex} onNavigate={setCurrentIndex} />
              )}
              <div className="transcript-modal-content" key={currentIndex}>
                {courseList.length === 0 ? (
                  <p>{t("transcript.noTranscriptCoursesPending")}</p>
                ) : (
                  <div className="transcript-course-page">
                    <div className="transcript-course-page-header">
                      <h3>{currentCourse.course}</h3>

                      <span className="transcript-course-counter">
                        {t("transcript.position", { position: currentIndex + 1, total: courseList.length })}
                      </span>
                    </div>

                    <QuarterYearFilter
                      quarter={currentCourse.quarter}
                      year={currentCourse.year}
                      onChange={updateCurrentCourse}
                      tooltipHandlers={tooltipHandlers}
                    />

                    <TranscriptCandidatePicker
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
                onClick={() => setCurrentIndex(currentIndex - 1)}
                disabled={currentIndex === 0}
              >
                {t("common.previous")}
              </button>

              <button
                type="button"
                className="transcript-modal-nav-button"
                onClick={() => setCurrentIndex(currentIndex + 1)}
                disabled={
                  courseList.length === 0 ||
                  currentIndex === courseList.length - 1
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
