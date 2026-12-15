import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef } from "react";
import type { AdvisoryTooltipHandlers, ValidatedCourse } from "../types/type";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import { loadPdfFile } from "../utils/loadPdfFile";
import "./ImportTranscriptButton.css";
import { parseCollegeTranscript } from "../utils/parseCollegeTranscript";
import { parseGeneralTranscript } from "../utils/parseGeneralTranscript";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  disabled: boolean;
  onTranscriptImported: (courses: ValidatedCourse[]) => void;
  onProcessingChange: (isProcessing: boolean) => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  onOpenFilePicker: () => void;
  selectedFile: File | null;
  selectedCollege: string;
};

export default function ImportTranscriptButton({
  tooltipHandlers: { showMessage, handleTagMove, hideTooltip },
  disabled,
  onTranscriptImported,
  onProcessingChange,
  onError,
  onSuccess,
  onOpenFilePicker,
  selectedFile,
  selectedCollege
}: Props) {
  const { t } = useTranslation();
  const hoverTimer = useRef<number | undefined>(undefined);

  const cancelHint = useCallback(() => {
    if (hoverTimer.current === undefined) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);

  useEffect(() => cancelHint, [selectedCollege, cancelHint]);

  async function handleTranscriptFileSelected(
    file: File
  ): Promise<void> {
    onProcessingChange(true);

    try {
      const pdf = await loadPdfFile(file);

      const courses = await extractTranscriptCourses(pdf);

      if (courses.length === 0) {
        throw new Error(
          t("transcriptImport.noCourses")
        );
      }

      onTranscriptImported(courses);

      onSuccess(
        t("transcriptImport.found", { count: courses.length })
      );
    } catch (error) {
      console.error(error);

      onError(
        error instanceof Error
          ? error.message
          : t("transcriptImport.failed")
      );
    } finally {
      onProcessingChange(false);
    }
  }

  useEffect(() => {
    if (!selectedFile) return;

    void handleTranscriptFileSelected(selectedFile);
  }, [selectedFile]);

  async function extractTranscriptCourses(
    pdf: PDFDocumentProxy
  ): Promise<ValidatedCourse[]> {
    const collegeCourses = await parseCollegeTranscript(pdf);

    if (collegeCourses.length > 0) {
      return collegeCourses;
    }

    return await parseGeneralTranscript(pdf, selectedCollege);
  }

  return (
    <div
      className={selectedCollege ? undefined : "transcript-college-required"}
      onMouseEnter={event => {
        handleTagMove(event.clientX, event.clientY);
        hoverTimer.current = window.setTimeout(() => {
          const hint = t("transcriptImport.hint");
          showMessage(selectedCollege ? hint : t("transcriptImport.collegeRequired", { hint }));
        }, 1000);
      }}
      onMouseMove={event => {
        handleTagMove(event.clientX, event.clientY);
      }}
      onMouseLeave={cancelHint}
    >
      <button
        type="button"
        className="import-transcript-button"
        disabled={disabled}
        onClick={() => {
          cancelHint();
          onOpenFilePicker();
        }}
      >
        {t("common.importTranscript")}
      </button>
    </div>
  );
}
