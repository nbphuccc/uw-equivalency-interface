import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import type { ReviewCourse } from "../types/type";

type Props = {
  courses: ReviewCourse[];
  currentIndex: number;
  onNavigate: (index: number) => void;
};

export default function TranscriptCourseSidebar({ courses, currentIndex, onNavigate }: Props) {
  const { t } = useTranslation();
  const activeCourseButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeCourseButton.current?.scrollIntoView({ block: "nearest" });
  }, [currentIndex]);

  return (
    <nav className="transcript-course-sidebar" aria-label={t("sidebar.transcriptCourses")}>
      <ul>
        {courses.map((course, index) => (
          <li key={index}>
            <button
              type="button"
              aria-current={index === currentIndex ? "step" : undefined}
              ref={index === currentIndex ? activeCourseButton : undefined}
              onClick={() => index !== currentIndex && onNavigate(index)}
            >
              <span>{course.course}</span>
              {course.selected && (
                <span className="transcript-sidebar-check" role="img" aria-label={t("sidebar.candidateSelected")}>✓</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
