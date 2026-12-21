import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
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
  onPlannerImported: (planner: Equivalency[]) => void;
  onClose: () => void;
};

export default function TranscriptImportModal({
  tooltipHandlers,
  matchesQuarterYear,
  courses,
  onSavePending,
  planner,
  onPlannerImported,
  onClose,
}: Props) {
  const { t } = useTranslation();

  const courseList = courses;
  const [importedCount, setImportedCount] = useState(0);

  const [currentIndex, setCurrentIndex] = useState(0);

  const currentCourse = courseList[currentIndex];
  const visibleCandidates = currentCourse?.candidates.filter(candidate => matchesQuarterYear?.(candidate.rowid, currentCourse)) ?? [];
  const [screen, setScreen] = useState<"review" | "missing" | "success">("review");
  const missingCourses = courseList.filter(course => !course.selected);
  const selectedCandidates = courseList.flatMap(course => course.selected ? [course.quarter && course.year ? { ...course.selected, quarter: course.quarter, year: course.year } : planner.find(row => row.rowid === course.selected?.rowid) ?? course.selected] : []);

  useEffect(() => {
    if (screen !== "success") return;
    const timer = window.setTimeout(onClose, 2000);
    return () => window.clearTimeout(timer);
  }, [screen, onClose]);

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

    setImportedCount(selectedCandidates.length);
    onPlannerImported(updatedPlanner);
    onSavePending(missingCourses);
    setScreen("success");
  }

  return (
    <div className="transcript-modal-backdrop">
      <div
        className="transcript-modal"
        data-screen={screen}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transcript-modal-title"
      >
        {screen === "success" ? (
          <div className="transcript-modal-content">
            <h2 id="transcript-modal-title" role="status">
              {t("transcript.success", { count: importedCount })}
            </h2>
          </div>
        ) : screen === "missing" ? (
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
                onClick={() => {
                  onSavePending(courseList);
                  onClose();
                }}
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
