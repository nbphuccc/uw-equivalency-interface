import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ExportProps } from "../utils/buildPlannerPdf";
import PlannerExportPreview from "./PlannerExportPreview";
import "./PlannerExporter.css";

export default function PlannerExporter(props: ExportProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="export-planner-button" disabled={!props.planner.length}
      onClick={() => setOpen(true)}>{t("plannerExport.exportToPdf")}</button>
    {open && <PlannerExportPreview {...props} onClose={() => setOpen(false)} />}
  </>;
}
