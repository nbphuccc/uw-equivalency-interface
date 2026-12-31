import { useTranslation } from "react-i18next";
import { useModalTransition } from "../hooks/useModalTransition";
import type { Equivalency } from "../types/type";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { findUwCatalogCourse, findDependentCourses, type UwCatalogCourse } from "../db/queries";
import "./TranscriptImportModal.css";
import "./UWCourseDetailModal.css";
import RelatedCourseEquivalencies from "./RelatedCourseEquivalencies";
import HighlightedCourseText from "./HighlightedCourseText";
import { courseRequirements } from "../utils/courseRequirements";
import SearchHistory from "./SearchHistory";

const quarters: Record<string, { name: string; season: string }> = {
  A: { name: "dateFilter.autumn", season: "AUT" },
  W: { name: "dateFilter.winter", season: "WIN" },
  Sp: { name: "dateFilter.spring", season: "SPR" },
  S: { name: "dateFilter.summer", season: "SUM" },
};

type CourseDetailProps = {
  course: UwCatalogCourse;
  college: string;
  collegeLabel: string;
  onImportCandidates: (courses: Equivalency[]) => void;
};

type ModalProps = Omit<CourseDetailProps, "course"> & {
  course: UwCatalogCourse | null;
  logoRef: RefObject<HTMLImageElement | null>;
  onClose: () => void;
};

export default function UWCourseDetailModal({ logoRef, course, onClose, ...detailProps }: ModalProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeModal = useModalTransition(dialogRef, logoRef, onClose);
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<{ code: string; result: UwCatalogCourse | null }[]>(
    course ? [{ code: course.course_code, result: course }] : [],
  );
  const [index, setIndex] = useState(course ? 0 : -1);
  const entry = entries[index];
  const result = entry?.result;
  const [message, setMessage] = useState("");
  const latestSearch = useRef(0);

  async function searchCatalog(value: string) {
    const code = value.trim().toUpperCase();
    if (!code) return;
    setQuery(code);
    const request = ++latestSearch.current;
    setMessage("uwDetail.searching");
    try {
      const match = await findUwCatalogCourse(code);
      if (request !== latestSearch.current) return;
      setEntries([...entries.slice(0, index + 1), { code, result: match }]);
      setIndex(index + 1);
      setMessage("");
    } catch {
      if (request === latestSearch.current) setMessage("uwDetail.searchError");
    }
  }

  return (
    <dialog ref={dialogRef} className="transcript-modal uw-detail-modal" data-screen="review"
      aria-labelledby="uw-detail-title" onCancel={event => { event.preventDefault(); void closeModal(); }}>
      <header className="transcript-modal-header">
        <h2 id="uw-detail-title">{t("uwDetail.title")}</h2>
        <button type="button" className="transcript-modal-close" aria-label={t("uwDetail.close")} onClick={() => void closeModal()}>×</button>
      </header>
      <div className="transcript-modal-content">
        <form className="uw-catalog-search" role="search" aria-label={t("uwDetail.catalog")}
          onSubmit={event => { event.preventDefault(); void searchCatalog(query); }}>
          <input type="text" aria-label={t("uwDetail.code")} placeholder={t("uwDetail.placeholder")}
            value={query} onChange={event => setQuery(event.target.value.toUpperCase())} />
          <div className="uw-catalog-search-actions">
          <button type="submit" className="uw-search-button" disabled={!query.trim()}>{t("uwDetail.search")}</button>
          <SearchHistory index={index} count={entries.length} labels={[t("common.previous"), t("common.next")]} onNavigate={next => {
            latestSearch.current++;
            setIndex(next);
            setQuery(entries[next].code);
            setMessage("");
          }} />
          </div>
        </form>
        {message ? <p role="status">{t(message)}</p> : result
          ? <CourseDetails key={result.course_code} course={result} onSearch={searchCatalog} {...detailProps} />
          : entry && <p role="status">{t("uwDetail.notFound", { course: entry.code })}</p>}
      </div>
    </dialog>
  );
}

function CourseDetails({ course, college, collegeLabel, onImportCandidates, onSearch }: CourseDetailProps & { onSearch: (code: string) => void }) {
  const { t } = useTranslation();
  const [dependents, setDependents] = useState<Awaited<ReturnType<typeof findDependentCourses>>>();
  const [failed, setFailed] = useState(false);
  const prerequisiteCodes = useMemo<string[]>(() => JSON.parse(course.prereq_course_list || "[]"), [course.prereq_course_list]);
  const dependentCodes = useMemo(() => dependents?.map(row => row.course_code) ?? [], [dependents]);
  const offered: string[] = JSON.parse(course.offered);
  const requirements = courseRequirements(course.prereq_text ?? "");

  useEffect(() => {
    let active = true;
    findDependentCourses(course.course_code).then(matches => {
      if (active) setDependents(matches);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [course.course_code]);

  return (
    <>
      <h3>{course.course_code}: {course.course_name}</h3>
      <div className="uw-detail-badges">
        {offered.map(quarter => (
          <span key={quarter} data-season={quarters[quarter]?.season}>{quarters[quarter] ? t(quarters[quarter].name) : quarter}</span>
        ))}
        {course.credits && <span>{t(course.credits === "1" ? "uwDetail.credit" : "uwDetail.credits", { value: course.credits })}</span>}
      </div>
      <section><h4>{t("uwDetail.description")}</h4><p><HighlightedCourseText onSearch={onSearch} text={course.description || t("uwDetail.none")} /></p></section>
      <section>
        <h4>{t(requirements.kind === "prerequisite" ? "uwDetail.prerequisites" : "uwDetail." + requirements.kind)}</h4>
        {requirements.kind === "requirements" ? (
          <ul>{requirements.lines.map((line, index) => (
            <li key={index}><HighlightedCourseText onSearch={onSearch} text={line} /></li>
          ))}</ul>
        ) : <p><HighlightedCourseText onSearch={onSearch} text={requirements.lines[0] || t("uwDetail.none")} /></p>}
        <RelatedCourseEquivalencies onImportCandidates={onImportCandidates} kind={requirements.kind} codes={prerequisiteCodes} college={college} collegeLabel={collegeLabel} />
      </section>
      <section>
        <h4>{t("uwDetail.dependents")}</h4>
        {dependents?.length ? (
          <ul>{dependents.map(row => <li key={row.course_code}><HighlightedCourseText onSearch={onSearch} text={row.course_code} />: <HighlightedCourseText onSearch={onSearch} text={row.course_name} /></li>)}</ul>
        ) : <p>{t(failed ? "uwDetail.dependentError" : dependents ? "uwDetail.none" : "app.loading")}</p>}
        {dependents && <RelatedCourseEquivalencies kind="dependent" codes={dependentCodes} college={college}
          collegeLabel={collegeLabel} onImportCandidates={onImportCandidates} />}
      </section>
    </>
  );
}
