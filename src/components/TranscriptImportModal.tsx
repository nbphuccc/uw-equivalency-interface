import { useEffect, useRef, useState } from "react";
import type { AdvisoryTooltipHandlers, ValidatedCourse, Equivalency, Quarter, ReviewCourse } from "../types/type";
import "./TranscriptImportModal.css";
import { matchesEffectiveDate } from "../utils/determineEffectiveDateRange";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  courses: ReviewCourse[];
  onSavePending: (courses: ReviewCourse[]) => void;
  planner: Equivalency[];
  onPlannerImported: (planner: Equivalency[]) => void;
  onClose: () => void;
};

function isValidYear(value: string, currentYear: number): boolean {
  return /^\d{4}$/.test(value) && Number(value) >= 1900 && Number(value) <= currentYear;
}

function isVisible(candidate: Equivalency, course: ValidatedCourse): boolean {
  const date = candidate.effective_date?.trim();
  return !course.quarter || course.year === undefined || !date ||
    matchesEffectiveDate(course.quarter as Quarter, course.year, date);
}

export default function TranscriptImportModal({
  tooltipHandlers: { handleTagMove, showMessage, hideTooltip },
  courses,
  onSavePending,
  planner,
  onPlannerImported,
  onClose,
}: Props) {

  const [courseList, setCourseList] = useState<ReviewCourse[]>(courses);

  const [currentIndex, setCurrentIndex] = useState(0);
  const activeCourseButton = useRef<HTMLButtonElement>(null);

  const [yearInvalid, setYearInvalid] = useState(false);
  const [yearDraft, setYearDraft] = useState<string>();
  const currentYear = new Date().getFullYear();

  const currentCourse = courseList[currentIndex];
  const { quarter, year } = currentCourse ?? {};
  const yearText = yearDraft ?? String(year ?? "");
  const showYearError = Boolean(quarter) && yearInvalid;
  const visibleCandidates = currentCourse?.candidates.filter(candidate => isVisible(candidate, currentCourse)) ?? [];
  const [screen, setScreen] = useState<"review" | "missing" | "success">("review");
  useEffect(() => hideTooltip, [currentIndex, screen, hideTooltip]);

  function showQuarterHint(x: number, y: number) {
    handleTagMove(x, y);
    showMessage("Enter the quarter when you took this course. Only versions of the course offered during this quarter will be shown below.");
  }
  useEffect(() => {
    activeCourseButton.current?.scrollIntoView({ block: "nearest" });
  }, [currentIndex, screen]);
  const missingCourses = courseList.filter(course => !course.selected);
  const selectedCandidates = courseList.flatMap(course => course.selected ? [course.selected] : []);

  useEffect(() => {
    if (screen !== "success") return;
    const timer = window.setTimeout(onClose, 2000);
    return () => window.clearTimeout(timer);
  }, [screen, onClose]);

  function navigateToCourse(index: number): void {
    setYearDraft(undefined);
    setYearInvalid(false);
    setCurrentIndex(index);
  }

  function updateCurrentCourse(change: Partial<Pick<ReviewCourse, "quarter" | "year" | "selected">>): void {
    setCourseList(current => current.map((course, index) => {
      if (index !== currentIndex) return course;
      const updated = { ...course, ...change };
      if (updated.selected && !isVisible(updated.selected, updated)) {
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
                navigateToCourse(courseList.findIndex(course => !course.selected));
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
            <nav className="transcript-course-sidebar" aria-label="Transcript courses">
              <ul>
                {courseList.map((course, index) => (
                  <li key={index}>
                    <button
                      type="button"
                      aria-current={index === currentIndex ? "step" : undefined}
                      ref={index === currentIndex ? activeCourseButton : undefined}
                      onClick={() => index !== currentIndex && navigateToCourse(index)}
                    >
                      <span>{course.course}</span>
                      {course.selected && (
                        <span className="transcript-sidebar-check" role="img" aria-label="Candidate selected">✓</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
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

      <div className="transcript-course-date">
        <button
          type="button"
          className="transcript-quarter-help"
          aria-label="Help with choosing a quarter"
          onMouseEnter={event => showQuarterHint(event.clientX, event.clientY)}
          onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
          onMouseLeave={hideTooltip}
          onFocus={event => {
            const { left, bottom } = event.currentTarget.getBoundingClientRect();
            showQuarterHint(left, bottom);
          }}
          onBlur={hideTooltip}
        >
          ?
        </button>
        <select
          className="transcript-course-quarter"
          aria-label="Quarter"
          value={currentCourse.quarter ?? ""}
          onChange={(e) =>
            updateCurrentCourse({ quarter: e.target.value })
          }
        >
          <option value="" disabled hidden>Quarter</option>
          <option value="AUT">Autumn</option>
          <option value="WIN">Winter</option>
          <option value="SPR">Spring</option>
          <option value="SUM">Summer</option>
        </select>

        <div className="transcript-year-field">
          <input
            key={currentIndex}
            type="text"
            inputMode="numeric"
            className="transcript-course-year"
            aria-label="Year"
            aria-invalid={showYearError}
            aria-describedby={showYearError ? "transcript-year-error" : undefined}
            placeholder="Year"
            value={yearText}
            onChange={({ currentTarget: { value } }) => {
              setYearDraft(value);
              const valid = isValidYear(value, currentYear);
              setYearInvalid(!valid && !/^\d{0,3}$/.test(value));
              if (valid) updateCurrentCourse({ year: Number(value) });
            }}
            onBlur={({ currentTarget: { value } }) => {
              setYearInvalid(value !== "" && !isValidYear(value, currentYear));
            }}
          />
          {showYearError && (
            <div id="transcript-year-error" className="transcript-course-error" role="alert">
              Invalid Year
            </div>
          )}
        </div>
        <button
          type="button"
          className="transcript-modal-nav-button transcript-date-clear"
          aria-label="Clear quarter and year"
          disabled={!quarter && yearText === ""}
          onClick={() => {
            setYearDraft(undefined);
            setYearInvalid(false);
            updateCurrentCourse({ quarter: undefined, year: undefined });
          }}
        >
          Clear
        </button>
      </div>

      <div className="transcript-candidates">
        <h4>Choose an equivalency</h4>

        {visibleCandidates.length === 0 ? (
          <p>No candidates found.</p>
        ) : (
          visibleCandidates.map((candidate) => (
            <button
              key={candidate.rowid}
              type="button"
              className="transcript-candidate"
              aria-pressed={currentCourse.selected?.rowid === candidate.rowid}
              onClick={() => updateCurrentCourse({
                selected: currentCourse.selected?.rowid === candidate.rowid ? undefined : candidate,
              })}
            >
              <div>
                <strong>
                  {candidate.community_college_course}
                </strong>
              </div>

              <div>
                UW Equivalent: {candidate.uw_equivalent}
              </div>

              <div>
                UW Requirement: {candidate.uw_req}
              </div>

              <div>
                Effective Date: {candidate.effective_date}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )}
</div>
</div>

<div className="transcript-modal-footer">
  <button
    type="button"
    className="transcript-modal-nav-button"
    onClick={() => navigateToCourse(currentIndex - 1)}
    disabled={currentIndex === 0}
  >
    Prev
  </button>

  <button
    type="button"
    className="transcript-modal-nav-button"
    onClick={() => navigateToCourse(currentIndex + 1)}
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
