import { useEffect, useState } from "react";
import type { AdvisoryTooltipHandlers, Equivalency, ReviewCourse } from "../types/type";
import TranscriptCourseSidebar from "./TranscriptCourseSidebar";
import QuarterYearFilter from "./QuarterYearFilter";
import TranscriptCandidatePicker from "./TranscriptCandidatePicker";
import "./TranscriptImportModal.css";
import { matchesQuarterYear } from "../utils/determineEffectiveDateRange";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  courses: ReviewCourse[];
  onSavePending: (courses: ReviewCourse[]) => void;
  planner: Equivalency[];
  onPlannerImported: (planner: Equivalency[]) => void;
  onClose: () => void;
};

export default function TranscriptImportModal({
  tooltipHandlers,
  courses,
  onSavePending,
  planner,
  onPlannerImported,
  onClose,
}: Props) {

  const [courseList, setCourseList] = useState<ReviewCourse[]>(courses);

  const [currentIndex, setCurrentIndex] = useState(0);

  const currentCourse = courseList[currentIndex];
  const visibleCandidates = currentCourse?.candidates.filter(candidate => matchesQuarterYear(candidate.effective_date, currentCourse)) ?? [];
  const [screen, setScreen] = useState<"review" | "missing" | "success">("review");
  const missingCourses = courseList.filter(course => !course.selected);
  const selectedCandidates = courseList.flatMap(course => course.selected ? [course.selected] : []);

  useEffect(() => {
    if (screen !== "success") return;
    const timer = window.setTimeout(onClose, 2000);
    return () => window.clearTimeout(timer);
  }, [screen, onClose]);

  function updateCurrentCourse(change: Partial<Pick<ReviewCourse, "quarter" | "year" | "selected">>): void {
    setCourseList(current => current.map((course, index) => {
      if (index !== currentIndex) return course;
      const updated = { ...course, ...change };
      if (updated.selected && !matchesQuarterYear(updated.selected.effective_date, updated)) {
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
              {selectedCandidates.length} {selectedCandidates.length === 1 ? "course" : "courses"} successfully imported to planner.
            </h2>
          </div>
        ) : screen === "missing" ? (
          <>
            <div className="transcript-modal-content">
              <h2 id="transcript-modal-title">Courses without a selected candidate</h2>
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
                Back to Importer
              </button>
              <button type="button" className="transcript-import-planner-button" onClick={importSelected}>
                Import Anyway
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="transcript-modal-header">
              <h2 id="transcript-modal-title">
                Import Transcript
              </h2>

              <button
                type="button"
                className="transcript-modal-close"
                onClick={() => {
                  onSavePending(courseList);
                  onClose();
                }}
                aria-label="Close transcript import"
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
                  <p>No transcript courses pending.</p>
                ) : (
                  <div className="transcript-course-page">
                    <div className="transcript-course-page-header">
                      <h3>{currentCourse.course}</h3>

                      <span className="transcript-course-counter">
                        Course {currentIndex + 1} of {courseList.length}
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
                Prev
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
                Next
              </button>

              <button
                type="button"
                className="transcript-import-planner-button"
                onClick={() => missingCourses.length ? setScreen("missing") : importSelected()}
                disabled={courseList.length === 0}
              >
                Import to Planner
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
