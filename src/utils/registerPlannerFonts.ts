import type jsPDF from "jspdf";

// Both bundles combine Noto Sans and Noto Sans Ethiopic. Load the larger
// bundle containing Noto Sans SC only when an export includes Chinese text.
export async function registerPlannerFonts(pdf: jsPDF, includeChinese: boolean) {
  const family = includeChinese ? "PlannerSansCJK" : "PlannerSans";

  await Promise.all((["Regular", "Bold"] as const).map(async (weight) => {
    const filename = family + "-" + weight + ".ttf";
    const response = await fetch(import.meta.env.BASE_URL + "pdf-fonts/" + filename);
    if (!response.ok) throw new Error("Could not load " + filename);

    const bytes = new Uint8Array(await response.arrayBuffer());
    const chunks: string[] = [];
    for (let i = 0; i < bytes.length; i += 32768) {
      chunks.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
    }
    pdf.addFileToVFS(filename, chunks.join(""));
    pdf.addFont(filename, family, weight === "Regular" ? "normal" : "bold");
  }));

  return family;
}
