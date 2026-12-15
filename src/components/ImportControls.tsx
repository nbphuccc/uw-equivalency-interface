import { useTranslation } from "react-i18next";
import { useEffect, useState, useRef, type ChangeEvent } from "react";
import ImportPlannerButton from "./ImportPlannerButton";
import ImportTranscriptButton from "./ImportTranscriptButton";
import "./ImportControls.css";
import type { AdvisoryTooltipHandlers, Equivalency, ValidatedCourse, ImportType } from "../types/type";

type Props = {
  tooltipHandlers: AdvisoryTooltipHandlers;
  selectedCollege: string;
  planner: Equivalency[];
  onPlannerImported: (courses: Equivalency[]) => void;
  onTranscriptImported: (courses: ValidatedCourse[]) => void;
};

export default function ImportControls({
  tooltipHandlers,
  selectedCollege,
  planner,
  onPlannerImported,
  onTranscriptImported,
}: Props) {
  const { t } = useTranslation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [plannerFile, setPlannerFile] = useState<File | null>(null);
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [importType, setImportType] = useState<ImportType>(null);

  const MAX_FILE_SIZE = 10 * 1024 * 1024;

  const fileInputRef = useRef<HTMLInputElement>(null);
  
    function handleOpenFilePicker(type: ImportType): void {
      setImportType(type);
      if (type === "planner") {
        setPlannerFile(null);
      } else {
        setTranscriptFile(null);
      }
      fileInputRef.current?.click();
    }
  
    function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
      const input = event.target;
      const file = input.files?.[0];
  
      // Allow the same file to be selected again later.
      input.value = "";
  
      if (!file) return;
  
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
  
      if (!isPdf) {
        setError(t("common.choosePdf"));
        return;
      }
  
      if (file.size > MAX_FILE_SIZE) {
        setError(t("common.pdfSizeLimit"));
        return;
      }
  
      if (importType === "planner") {
        setPlannerFile(file);
      } else if (importType === "transcript") {
        setTranscriptFile(file);
      }
    }

  useEffect(() => {
    if (!error && !success) {
      return;
    }

    const removeTimer = window.setTimeout(() => {
      setError(null);
      setSuccess(null);
    }, 5000);

    return () => {
      window.clearTimeout(removeTimer);
    };
  }, [error, success]);

  return (
    <div className="import-controls">
      <div className="import-controls-buttons">
        <ImportTranscriptButton
          tooltipHandlers={tooltipHandlers}
          disabled={!selectedCollege || isProcessing}
          onTranscriptImported={onTranscriptImported}
          onProcessingChange={setIsProcessing}
          onError={setError}
          onSuccess={setSuccess}
          onOpenFilePicker={() => {
            handleOpenFilePicker("transcript");
          }}
          selectedFile={transcriptFile}
          selectedCollege={selectedCollege}
        />

        <ImportPlannerButton
          tooltipHandlers={tooltipHandlers}
          disabled={isProcessing}
          planner={planner}
          onPlannerImported={onPlannerImported}
          onProcessingChange={setIsProcessing}
          onError={setError}
          onSuccess={setSuccess}
          onOpenFilePicker={() => {
            handleOpenFilePicker("planner");
          }}
          selectedFile={plannerFile}
        />
      </div>

      <input
        ref={fileInputRef}
        className="import-planner-input"
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
      />

      <div className="import-controls-feedback">
        {isProcessing && (
          <p className="import-controls-status">{t("imports.reading")}</p>
        )}
        {error && (
          <p className="import-controls-message import-controls-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="import-controls-message import-controls-success" role="status">
            {success}
          </p>
        )}
      </div>
    </div>
  );
}
