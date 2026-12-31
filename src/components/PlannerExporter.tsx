import { useEquivalencyTranslation } from "../hooks/useEquivalencyTranslation";
import { useState } from "react";
import { registerPlannerFonts } from "../utils/registerPlannerFonts";
import { useTranslation } from "react-i18next";
import "./PlannerExporter.css";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Equivalency, PlannerMetadata } from "../types/type";
import { groupByCommunityCollege } from "../utils/groupBy";

type Props = {
  planner: Equivalency[];
  quarters?: { title: string; season?: string; rows: Equivalency[] }[];
};

export default function PlannerExporter({ planner, quarters }: Props) {
  const { t, i18n } = useTranslation();
  const translate = useEquivalencyTranslation();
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

      function ensureSpace(height: number) {
        if (currentY + height <= pageHeight) return;
        pdf.addPage();
        currentY = 15;
      }

      function heading(text: string, size: number, indent = 0, spacingAfter = 2) {
        pdf.setTextColor(32, 29, 38);
        pdf.setFont(family, "bold");
        pdf.setFontSize(size);
        pdf.text(text, 14 + indent, currentY);
        currentY += spacingAfter;
      }

      type Palette = { header: string; stripe: string };
      function table(rows: Equivalency[], palette?: Palette, spacingAfter = 10) {
          autoTable(pdf, {
            startY: currentY,

            head: [headers],

            body: rows.map((row) => [
              translate("community_college_course", row.community_college_course),
              translate("uw_equivalent", row.uw_equivalent),
              row.uw_req,
              translate("effective_date", row.effective_date),
            ]),

            columnStyles: {
              0: { cellWidth: 95 },
              1: { cellWidth: 95 },
              2: { cellWidth: 30 },
              3: { cellWidth: 30 },
            },

            headStyles: {
              fillColor: palette?.header ?? "#4b2e83",
              textColor: palette ? "#201d26" : "#ffffff",
              fontStyle: "bold",
            },

            bodyStyles: { fillColor: "#ffffff" },
            alternateRowStyles: {
              fillColor: palette?.stripe ?? "#f1ecf8",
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

          currentY = tableResult.lastAutoTable.finalY + spacingAfter;
      }

      const colleges = Object.entries(groupedByCollege);
      if (quarters) {
        const singleCollege = colleges.length === 1;
        const colors: Record<string, Palette> = {
          AUT: { header: "#ebb087", stripe: "#fbeee5" },
          WIN: { header: "#a5cffa", stripe: "#eaf4fe" },
          SPR: { header: "#efb4cf", stripe: "#fceef5" },
          SUM: { header: "#eddb84", stripe: "#fbf7e4" },
        };
        if (singleCollege) heading(colleges[0][0], 15, 0, 8);
        for (const quarter of quarters) {
          ensureSpace(singleCollege ? 40 : 48);
          const palette = quarter.season ? colors[quarter.season] : undefined;
          heading(quarter.title, singleCollege ? 12 : 15, singleCollege ? 6 : 0, singleCollege ? 2 : 8);
          if (singleCollege && quarter.rows.length) table(quarter.rows, palette);
          if (!singleCollege) {
            const groups = Object.entries(groupByCommunityCollege(quarter.rows));
            for (const [index, [college, rows]] of groups.entries()) {
              ensureSpace(38);
              heading(college, 12, 6);
              table(rows, palette, index === groups.length - 1 ? 10 : 6);
            }
          }
        }
      } else {
        for (const [college, rows] of colleges) {
          ensureSpace(38);
          heading(college, 13);
          table(rows);
        }
      }

      const metadata: PlannerMetadata = {
        format: "uw-equivalency-planner",
        version: 2,
        courses: planner.map((row) => ({
          rowid: row.rowid,
          college: row.college_name,
          course: row.community_college_course,
          effectiveDate: row.effective_date,
          ...(row.quarter && row.year ? { quarter: row.quarter, year: row.year } : {}),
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
