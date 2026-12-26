import CourseReferences from "./CourseReferences";

export default function HighlightedCourseText({ text, onSearch }: { text: string; onSearch: (code: string) => void }) {
  return <CourseReferences text={text} onCourseClick={onSearch} />;
}
