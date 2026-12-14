import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import type {  ValidatedCourse } from "../types/type";

export async function parseCollegeTranscript(
  pdf: PDFDocumentProxy
): Promise<ValidatedCourse[]> {
  // College-specific parsing will be implemented later.
  void pdf;
  return [];
}