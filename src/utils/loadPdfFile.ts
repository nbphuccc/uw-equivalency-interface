import i18n from "../i18n";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";

import pdfWorker from
  "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_PDF_SIZE = 10 * 1024 * 1024;

export async function loadPdfFile(
  file: File
): Promise<PDFDocumentProxy> {
  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    throw new Error(i18n.t("common.choosePdf"));
  }

  if (file.size > MAX_PDF_SIZE) {
    throw new Error(
      i18n.t("common.pdfSizeLimit")
    );
  }

  const bytes = await file.arrayBuffer();

  return getDocument({
    data: bytes,
  }).promise;
}