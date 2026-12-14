import type { PDFDocumentProxy, TextItem } from "pdfjs-dist/types/src/display/api";
import type { ExtractedCourse, ValidatedCourse } from "../types/type";
import { tokenize, isPrefix, isSuffix } from "../utils/courseIdentification";
import { searchCcCourses } from "../db/queries"

function isTextItem(item: unknown): item is TextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item
  );
}

export async function parseGeneralTranscript(pdf: PDFDocumentProxy, college: string): Promise<ValidatedCourse[]> {
  let pdfText = "";

  // Combine the entire PDF into one string.
  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber++
  ) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const pageText = content.items
      .filter(isTextItem)
      .map((item) => item.str)
      .join(" ");

    pdfText += " " + pageText;
  }

  const tokens = tokenize(pdfText);
  const courses: ExtractedCourse[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const prefix = tokens[i];

    if (
      prefix.type !== "word" ||
      !isPrefix(prefix.text)
    ) {
      continue;
    }

    // Move past whitespace between prefix and suffix.
    let suffixIndex = i + 1;

    while (
      suffixIndex < tokens.length &&
      tokens[suffixIndex].type === "space"
    ) {
      suffixIndex++;
    }

    const suffix = tokens[suffixIndex];

    if (
      !suffix ||
      suffix.type !== "word" ||
      !isSuffix(suffix.text)
    ) {
      continue;
    }

    courses.push({
      course: `${prefix.text} ${suffix.text}`,
    });

    i = suffixIndex;
  }

  return await validateCourses(courses, college);
}

async function validateCourses(
  courses: ExtractedCourse[],
  college: string
): Promise<ValidatedCourse[]> {
  const validatedCourses = await Promise.all(
    courses.map(async (course) => {
      const matches = await searchCcCourses(
        college,
        course.course,
        false
      );

      if (matches.length === 0) {
        return null;
      }

      return {
        ...course,
        candidates: matches,
        status: "unvalidated"
      };
    })
  );

  return validatedCourses.filter(
    (course): course is ValidatedCourse => course !== null
  );
}