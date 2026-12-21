import { useTranslation } from "react-i18next";
import "./ImportPlannerButton.css";
import { loadPdfFile } from "../utils/loadPdfFile";
import {searchExactCcCourses} from "../db/queries";
import type { PDFDocumentProxy, TextItem} from "pdfjs-dist/types/src/display/api";
import type { AdvisoryTooltipHandlers, Equivalency, ImportedPlannerRow, PositionedText, TextLine, PlannerMetadata } from "../types/type";
import { useCallback, useEffect, useRef } from "react";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  disabled: boolean;
  planner: Equivalency[];
  onPlannerImported: (courses: Equivalency[]) => void;
  onProcessingChange: (isProcessing: boolean) => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  onOpenFilePicker: () => void;
  selectedFile: File | null;
};

export default function ImportPlannerButton({ tooltipHandlers: { showMessage, handleTagMove, hideTooltip }, disabled, planner, onPlannerImported, onProcessingChange, onError, onSuccess, onOpenFilePicker, selectedFile }: Props) {
  const { t, i18n } = useTranslation();
  
  const hoverTimer = useRef<number | undefined>(undefined);

  const cancelHint = useCallback(() => {
    if (hoverTimer.current === undefined) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);

  useEffect(() => cancelHint, [disabled, cancelHint]);

  async function extractPlannerMetadata(pdf: PDFDocumentProxy): Promise<ImportedPlannerRow[] | null> {
  const result = await pdf.getMetadata();
  const rawMetadata =
    result.metadata?.get("jspdf:metadata");

  if (typeof rawMetadata !== "string") {
    return null;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(rawMetadata)
    ) as PlannerMetadata;

    if (!Array.isArray(parsed.courses)) {
      return null;
    }

    const coursesAreValid = parsed.courses.every(
      (course) =>
        typeof course.college === "string" &&
        typeof course.course === "string" &&
        typeof course.effectiveDate === "string"
    );

    if (!coursesAreValid) {
      return null;
    }

    return parsed.courses;
  } catch {
    return null;
  }
}

  async function handlePlannerFileSelected(
  file: File
): Promise<void> {
  onProcessingChange(true);

  try {
    const pdf = await loadPdfFile(file);

    // Check metadata. If fails, fall back to parsing the PDF content.
    const metadataRows =
      await extractPlannerMetadata(pdf);

    const importedRows =
      metadataRows ??
      await extractPlannerRows(pdf);

    if (importedRows.length === 0) {
      throw new Error(
        t("plannerImport.noCourses")
      );
    }

    const searchResults = await Promise.all(
      importedRows.map(async (row) => {
        const courses = await searchExactCcCourses(
          row.college,
          row.course,
          row.effectiveDate,
          row.rowid
        );
        if (!["WIN", "SPR", "SUM", "AUT"].includes(row.quarter ?? "") ||
            !Number.isInteger(row.year) || !row.year || row.year < 1900 || row.year > 2100) return courses;
        return courses.map(course => ({ ...course, quarter: row.quarter, year: row.year }));
      })
    );

    const matches = searchResults.flat();

    if (matches.length === 0) {
      throw new Error(
        t("plannerImport.noMatches")
      );
    }

    const updatedPlanner = Array.from(
      new Map(
        [...planner, ...matches].map((course) => [
          course.rowid,
          course,
        ])
      ).values()
    );

    onPlannerImported(updatedPlanner);

    const importedCount =
      updatedPlanner.length - planner.length;

    onSuccess(
      t("plannerImport.imported", { count: importedCount })
    );
  } catch (error) {
    console.error(error);

    onError(
      error instanceof Error
        ? error.message
        : t("plannerImport.failed")
    );
  } finally {
    onProcessingChange(false);
  }
}

useEffect(() => {
  if (!selectedFile) return;

  void handlePlannerFileSelected(selectedFile);
}, [selectedFile]);

function isTextItem(item: unknown): item is TextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    "transform" in item
  );
}

function groupTextIntoLines(
  items: PositionedText[]
): TextLine[] {
  const lines: TextLine[] = [];
  const yTolerance = 2;

  const sorted = [...items].sort(
    (first, second) =>
      second.y - first.y || first.x - second.x
  );

  for (const item of sorted) {
    const existingLine = lines.find(
      (line) =>
        Math.abs(line.y - item.y) <= yTolerance
    );

    if (existingLine) {
      existingLine.items.push(item);
      existingLine.items.sort(
        (first, second) => first.x - second.x
      );
    } else {
      lines.push({
        y: item.y,
        items: [item],
      });
    }
  }

  return lines.sort(
    (first, second) => second.y - first.y
  );
}

async function extractPlannerRows(
  pdf: PDFDocumentProxy
): Promise<ImportedPlannerRow[]> {
  // Older exports without metadata use English column headers.
  const legacyHeader = i18n.getFixedT("en");
  const rows: ImportedPlannerRow[] = [];

  let currentCollege = "";
  let pendingCollege = "";

  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber++
  ) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const positionedText: PositionedText[] = content.items
      .filter(isTextItem)
      .map((item) => ({
        text: item.str.trim(),
        x: item.transform[4],
        y: item.transform[5],
      }))
      .filter((item) => item.text.length > 0);

    const lines = groupTextIntoLines(positionedText);

    let courseBoundary: number | null = null;
    let dateBoundary: number | null = null;
    let pendingRow: ImportedPlannerRow | null = null;

    function savePendingRow(): void {
      if (pendingRow) {
        rows.push(pendingRow);
        pendingRow = null;
      }
    }

    for (const line of lines) {
      const lineText = line.items
        .map((item) => item.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (lineText === legacyHeader("plannerExport.title")) {
        continue;
      }

      const courseHeader = line.items.find(
        (item) => item.text === legacyHeader("common.course")
      );

      const uwEquivalentHeader = line.items.find(
        (item) => item.text === legacyHeader("common.uwEquivalent")
      );

      const uwReqHeader = line.items.find(
        (item) => item.text === "UW Req" || item.text === legacyHeader("common.uwReq")
      );

      const effectiveDateHeader = line.items.find(
        (item) => item.text === legacyHeader("common.effectiveDate")
      );

      const isHeader =
        courseHeader &&
        uwEquivalentHeader &&
        uwReqHeader &&
        effectiveDateHeader;

      if (isHeader) {
        savePendingRow();

        if (pendingCollege) {
          currentCollege = pendingCollege;
          pendingCollege = "";
        }

        courseBoundary =
          (courseHeader.x + uwEquivalentHeader.x) / 2;

        dateBoundary =
          (uwReqHeader.x + effectiveDateHeader.x) / 2;

        continue;
      }

      if (
        courseBoundary !== null &&
        dateBoundary !== null &&
        pendingRow
        ) {
        const validCourseBoundary = courseBoundary;
        const validDateBoundary = dateBoundary;

        const continuationDate = line.items
            .filter(
            (item) => item.x >= validDateBoundary
            )
            .map((item) => item.text)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

        const hasCourseText = line.items.some(
            (item) => item.x < validCourseBoundary
        );

        if (!hasCourseText && continuationDate) {
            pendingRow.effectiveDate = [
            pendingRow.effectiveDate,
            continuationDate,
            ]
            .filter(Boolean)
            .join(" ");

            continue;
        }
    	}

      /*
       * College headings contain one text item and appear
       * immediately before a repeated table header.
       */
      if (line.items.length === 1) {
        pendingCollege = lineText;
        continue;
      }

      if (
        !currentCollege ||
        courseBoundary === null ||
        dateBoundary === null
      ) {
        continue;
      }

      const validCourseBoundary = courseBoundary;
      const validDateBoundary = dateBoundary;

      const course = line.items
        .filter(
          (item) => item.x < validCourseBoundary
        )
        .map((item) => item.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      const effectiveDate = line.items
        .filter(
          (item) => item.x >= validDateBoundary
        )
        .map((item) => item.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (!course) {
        continue;
      }

      savePendingRow();

      pendingRow = {
        college: currentCollege,
        course,
        effectiveDate,
      };
    }

    savePendingRow();
  }

  return rows;
}

  return (
    <div
      className="import-planner-control"
      onMouseEnter={event => {
        handleTagMove(event.clientX, event.clientY);
        hoverTimer.current = window.setTimeout(() => {
          showMessage(t("plannerImport.hint"));
        }, 1000);
      }}
      onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
      onMouseLeave={cancelHint}
    >
      <button
        type="button"
        className="import-planner-button"
        disabled={disabled}
        onClick={() => {
          cancelHint();
          onOpenFilePicker();
        }}
      >
        {t("plannerImport.importPlanner")}
      </button>

    </div>
  );
}
