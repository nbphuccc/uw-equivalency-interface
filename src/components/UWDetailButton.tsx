import { useTranslation } from "react-i18next";
import type { Equivalency } from "../types/type";
import wLogo from "../assets/W_logo.svg";
import { useEffect, useRef, useState } from "react";
import { findUwCatalogCourse, type UwCatalogCourse } from "../db/queries";
import UWCourseDetailModal from "./UWCourseDetailModal";

export default function UWDetailButton({ onImportCandidates, course, college, collegeLabel }: { course?: string; college: string; onImportCandidates: (courses: Equivalency[]) => void; collegeLabel: string }) {
  const { t } = useTranslation();
  const [row, setRow] = useState<UwCatalogCourse | null>(null);
  const logoRef = useRef<HTMLImageElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!course) return;
    let active = true;
    void findUwCatalogCourse(course).then(match => {
      if (active) setRow(match);
    }).catch(error => console.error("UW catalog lookup failed", error));
    return () => { active = false; };
  }, [course]);

  return (
    <>
      <button className="w-logo-button" type="button" data-has-course={!!row} aria-haspopup="dialog"
        aria-label={t("uwDetail.title")} onClick={() => setOpen(true)}>
        <img ref={logoRef} src={wLogo} alt="" />
      </button>
      {open && <UWCourseDetailModal logoRef={logoRef} onImportCandidates={onImportCandidates} course={row} college={college} collegeLabel={collegeLabel} onClose={() => setOpen(false)} />}
    </>
  );
}
