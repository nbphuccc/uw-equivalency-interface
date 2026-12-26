import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useTranscriptCourseScroll } from "../hooks/useScrolling";

type Props = {
  courses: { course: string; completed: boolean; empty: boolean }[];
  label?: string;
  children?: ReactNode;
  currentIndex: number;
  onNavigate: (index: number) => void;
};

export default function TranscriptCourseSidebar({ courses, currentIndex, onNavigate, label, children }: Props) {
  const { t } = useTranslation();
  const activeCourseButton = useTranscriptCourseScroll(currentIndex);

  return (
    <nav className="transcript-course-sidebar" aria-label={label ?? t("sidebar.transcriptCourses")}>
      <ul>
        {courses.map((course, index) => (
          <li key={index} className={course.empty ? "sidebar-empty-course" : undefined}>
            <button
              type="button"
              aria-current={index === currentIndex ? "step" : undefined}
              ref={index === currentIndex ? activeCourseButton : undefined}
              onClick={() => index !== currentIndex && onNavigate(index)}
            >
              <span>{course.course}</span>
              {course.completed && (
                <span className="transcript-sidebar-check" role="img" aria-label={t("sidebar.candidateSelected")}>✓</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {children}
    </nav>
  );
}
