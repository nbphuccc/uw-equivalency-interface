import { useState } from "react";
import { registerPlannerFonts } from "../utils/registerPlannerFonts";
import { useTranslation } from "react-i18next";
import "./PlannerExporter.css";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Equivalency } from "../types/type";
import { groupByCommunityCollege } from "../utils/groupBy";

type Props = {
  planner: Equivalency[];
};

export default function PlannerExporter({ planner }: Props) {
  const { t, i18n } = useTranslation();
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);
  const handleExport = async () => {
    setExporting(true);
    setFailed(false);
    try {
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "letter",
        putOnlyUsedFonts: true,
      });

      const headers = [
        t("common.course"), t("common.uwEquivalent"),
        t("common.uwReq"), t("common.effectiveDate"),
      ];
      const title = t("plannerExport.title");
      const chinese = /[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u;
      const includeChinese = /^zh\b/i.test(i18n.language) ||
        [title, ...headers].some(text => chinese.test(text)) ||
        planner.some(row => [row.college_name, row.community_college_course,
          row.uw_equivalent, row.uw_req, row.effective_date].some(text => chinese.test(text)));
      const family = await registerPlannerFonts(pdf, includeChinese);

      pdf.setFontSize(18);
      pdf.setFont(family, "bold");
      pdf.text(title, 14, 15);

      const groupedByCollege = groupByCommunityCollege(planner);

      let currentY = 25;
      const pageHeight = pdf.internal.pageSize.getHeight();

      Object.entries(groupedByCollege).forEach(
        ([collegeName, rows]) => {
          // Prevent the subheader from appearing alone near page bottom.
          if (currentY > pageHeight - 35) {
            pdf.addPage();
            currentY = 15;
          }

          // College subheader
          pdf.setFontSize(13);
          pdf.setFont(family, "bold");
          pdf.text(collegeName, 14, currentY);

          autoTable(pdf, {
            startY: currentY + 4,

            head: [headers],

            body: rows.map((row) => [
              row.community_college_course,
              row.uw_equivalent,
              row.uw_req,
              row.effective_date,
            ]),

            columnStyles: {
              0: { cellWidth: 95 },
              1: { cellWidth: 95 },
              2: { cellWidth: 30 },
              3: { cellWidth: 30 },
            },

            headStyles: {
              fillColor: [75, 46, 131],
              textColor: [255, 255, 255],
              fontStyle: "bold",
            },

            alternateRowStyles: {
              fillColor: [245, 245, 245],
            },

            styles: {
              font: family,
              fontSize: 9,
              cellPadding: 3,
            },

            margin: {
              left: 14,
              right: 14,
            },
          });

          const tableResult = pdf as typeof pdf & {
            lastAutoTable: {
              finalY: number;
            };
          };

          currentY = tableResult.lastAutoTable.finalY + 10;
        }
      );

      /*
      * Store only the visible fields needed to query and
      * validate each course during import.
      */
      const metadata = {
        courses: planner.map((row) => ({
          college: row.college_name,
          course: row.community_college_course,
          effectiveDate: row.effective_date,
        })),
      };

      /*
        * Encoding prevents characters such as &, <, or Unicode
        * course text from interfering with the XMP metadata XML.
        */
      pdf.addMetadata(
        encodeURIComponent(JSON.stringify(metadata))
      );

      pdf.save(t("plannerExport.filename"));
    } catch {
      setFailed(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
    <button
      type="button"
      className="export-planner-button"
      disabled={exporting || planner.length === 0}
      onClick={handleExport}
    >
      {t("plannerExport.exportToPdf")}
    </button>
    {failed && <span role="alert">{t("plannerExport.failed")}</span>}
    </>
  );
}