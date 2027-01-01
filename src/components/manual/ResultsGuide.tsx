import { positionAtHighlight } from "./positionAtHighlight";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { fitPromptText } from "./fitPromptText";

const columns = ["courses", "equivalent", "credit", "date", "planner"] as const;

type Props = {
  section: RefObject<HTMLDivElement | null>;
  loading: boolean;
  notice: string;
  onFilters: () => void;
  onClose: () => void;
};

export default function ResultsGuide({ section, loading, notice, onFilters, onClose }: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState(-1);
  const column = columns[step];
  const note = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const finished = Boolean(notice);

  useLayoutEffect(() => {
    const host = section.current;
    const message = note.current;
    const box = frame.current;
    if (!host || !message) return;
    if (!column || !box) {
      const table = host.querySelector<HTMLElement>(".search-results");
      function position() {
        if (message && table) positionAtHighlight(message, table, "above", "left", 12);
      }
      position();
      action.current?.focus();
      if (!table) return;
      const observer = new ResizeObserver(position);
      observer.observe(table);
      observer.observe(message);
      window.addEventListener("resize", position);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", position);
      };
    }

    const rows = Array.from(host.querySelectorAll(".department > .results-grid"));
    const cells = rows.map(row => row.children[step] as HTMLElement);
    const inactive = rows.flatMap(row => Array.from(row.children))
      .filter((cell): cell is HTMLElement => cell instanceof HTMLElement && !cells.includes(cell));
    inactive.forEach(cell => { cell.inert = true; });

    function position() {
      if (!host || !box || !message) return;
      fitPromptText(message);
      const rects = cells.map(cell => {
        const bounds = cell.getBoundingClientRect();
        const clip = cell.closest(".department")!.getBoundingClientRect();
        // The first column has no leading padding. Include the adjacent gutter in its highlight.
        const gutter = step === 0 && cell.nextElementSibling
          ? parseFloat(getComputedStyle(cell.nextElementSibling).paddingInlineStart)
          : 0;
        return { left: Math.max(bounds.left - gutter, clip.left), right: Math.min(bounds.right, clip.right) };
      }).filter(rect => rect.right > rect.left);
      box.hidden = rects.length === 0;
      if (box.hidden) return;
      const origin = host.getBoundingClientRect();
      const left = Math.min(...rects.map(rect => rect.left));
      const right = Math.max(...rects.map(rect => rect.right));
      const top = rows[0].getBoundingClientRect().top;
      const bottom = rows[rows.length - 1].getBoundingClientRect().bottom;
      Object.assign(box.style, {
        left: left - origin.left + "px", top: top - origin.top + "px",
        width: right - left + "px", height: bottom - top + "px",
      });
      positionAtHighlight(message, box, "above", step < 2 ? "left" : "right", 12);
    }

    for (const header of cells.filter(cell => cell.parentElement?.classList.contains("results-header"))) {
      const department = header.closest<HTMLElement>(".department");
      if (!department) continue;
      const bounds = header.getBoundingClientRect();
      const clip = department.getBoundingClientRect();
      if (bounds.right > clip.right) department.scrollLeft += bounds.right - clip.right + 8;
      else if (bounds.left < clip.left) department.scrollLeft += bounds.left - clip.left - 8;
    }
    position();
    action.current?.focus();
    message.scrollIntoView({ block: "nearest" });
    const observer = new ResizeObserver(position);
    observer.observe(host);
    rows.forEach(row => observer.observe(row));
    cells.forEach(cell => observer.observe(cell));
    window.addEventListener("resize", position);
    host.addEventListener("scroll", position, true);
    document.fonts.addEventListener("loadingdone", position);
    return () => {
      inactive.forEach(cell => { cell.inert = false; });
      observer.disconnect();
      window.removeEventListener("resize", position);
      host.removeEventListener("scroll", position, true);
      document.fonts.removeEventListener("loadingdone", position);
    };
  }, [step, column, section, t, loading, notice]);

  const prompt = column === "date"
    ? <>{t("manual.columnGuide.date.before")}<strong>{t("manual.columnGuide.date.emphasis")}</strong>{t("manual.columnGuide.date.after")}</>
    : t(column ? "manual.columnGuide." + column : "manual.resultsPrompt");

  return <>
    {column && <div className="results-column-frame" ref={frame} aria-hidden="true" />}
    <div className="college-guide-note results-guide-note" ref={note}>
      <p role="status">{loading ? t("app.loading") : notice || prompt}</p>
      <button ref={action} type="button" disabled={loading}
        onClick={() => finished ? onClose() : column === "planner" ? onFilters() : setStep(step + 1)}>
        {t(finished ? "manual.close" : "common.next")}
      </button>
    </div>
  </>;
}
