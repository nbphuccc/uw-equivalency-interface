import { useEquivalencyTranslation } from "../hooks/useEquivalencyTranslation";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef } from "react";
import type { Equivalency, Token } from "../types/type";
import { colleges } from "../utils/collegeGrouping";
import CourseReferences from "./CourseReferences";

const TAGS = [
  { key: "Further study", labelKey: "advisory.furtherStudy" },
  { key: "LC", labelKey: "advisory.lc" },
  { key: "numeric equivalent", labelKey: "advisory.numericEquivalent" },
  { key: "1XX", labelKey: undefined },
  { key: "2XX", labelKey: undefined },
];

type AdvisoryTag = (typeof TAGS)[number];
type AdvisoryMatch = { tag: AdvisoryTag; closingIndex: number };

type Props = {
  row: Equivalency;
  showActiveOnly: boolean;
  columnIndex: number;
  handleTagEnter: (college: string, department: string, code: string) => void;
  showMessage: (message: string) => void;
  handleTagMove: (x: number, y: number) => void;
  hideTooltip: () => void;
  onSearchCc: (
    course: string,
    showActiveOnly: boolean,
    college: string,
  ) => void;
  onSearchUw: (
    course: string,
    showActiveOnly: boolean,
    college: string,
  ) => void;
  setSearchCourse: (val: string) => void;
  setSelectedCollege?: (collegeName: string, collegeGroup: string) => void;
};

function findAdvisoryTag(
  tokens: Token[],
  openingIndex: number,
): AdvisoryMatch | null {
  const text = tokens[openingIndex].text;
  if (text === "1XX" || text === "2XX") {
    return { tag: { key: text, labelKey: undefined }, closingIndex: openingIndex };
  }
  if (text !== "(" && text !== "[") return null;

  const closing = text === "[" ? "]" : ")";
  const closingIndex = tokens.findIndex(
    (token, index) => index > openingIndex && token.text === closing,
  );

  if (closingIndex === -1) return null;

  const advisoryText = tokens
    .slice(openingIndex + 1, closingIndex)
    .map((token) => token.text)
    .join("")
    .trim()
    .replace(/\s+/g, " ");

  if (text === "[" && advisoryText !== "numeric equivalent") return null;

  const tag = TAGS.find((candidate) => candidate.key === advisoryText);
  return tag ? { tag, closingIndex } : null;
}

export default function RowTextProcessing({
  row,
  showActiveOnly,
  columnIndex,
  handleTagEnter,
  showMessage,
  handleTagMove,
  hideTooltip,
  onSearchCc,
  onSearchUw,
  setSearchCourse,
  setSelectedCollege,
}: Props) {
  const { t } = useTranslation();
  const translate = useEquivalencyTranslation();
  const hintTimer = useRef<number | undefined>(undefined);
  const cancelCourseHint = useCallback(() => {
    if (hintTimer.current === undefined) return;
    window.clearTimeout(hintTimer.current);
    hintTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);
  useEffect(() => cancelCourseHint, [cancelCourseHint, row.rowid, columnIndex]);

  function updateSelectedCollege(): void {
    if (!setSelectedCollege) return;

    const collegeGroup = row.college_name;
    const matchingColleges = colleges.filter(
      (college) => college.group === collegeGroup,
    );
    const collegeName =
      matchingColleges.length === 1 ? matchingColleges[0].name : collegeGroup;

    setSelectedCollege(collegeName, collegeGroup);
  }

  function handleCourseClick(activeText: string) {
    cancelCourseHint();
    setSearchCourse(activeText);
    updateSelectedCollege();

    if (columnIndex === 0) {
      onSearchCc(activeText, showActiveOnly, row.college_name);
    } else if (columnIndex === 1) {
      onSearchUw(activeText, showActiveOnly, row.college_name);
    }
  }

  function renderAnnotation(tokens: Token[], index: number) {
    const match = findAdvisoryTag(tokens, index);
    if (!match) return;
    const { tag, closingIndex } = match;
    const suffix = tag.key === "1XX" || tag.key === "2XX";
    return {
      end: closingIndex,
      highlightIndex: suffix ? tokens.findIndex((token, i) =>
        i >= index && i <= closingIndex && token.text === tag.key) : undefined,
      content: (
        <span className="advisory-tag"
          onMouseEnter={event => {
            handleTagMove(event.clientX, event.clientY);
            handleTagEnter(row.college_name, row.department, tag.key);
          }}
          onMouseMove={event => handleTagMove(event.clientX, event.clientY)}
          onMouseLeave={hideTooltip}>
          {tag.labelKey ? t(tag.labelKey) : tag.key}
        </span>
      ),
    };
  }

  const text =
    columnIndex === 0
      ? translate("community_college_course", row.community_college_course)
      : columnIndex === 1
        ? translate("uw_equivalent", row.uw_equivalent)
        : "";

  return <CourseReferences text={text} onCourseClick={handleCourseClick} renderAnnotation={renderAnnotation}
    onCourseEnter={event => {
      handleTagMove(event.clientX, event.clientY);
      hintTimer.current = window.setTimeout(() => showMessage(t("advisory.searchHint")), 1000);
    }}
    onCourseMove={event => handleTagMove(event.clientX, event.clientY)}
    onCourseLeave={cancelCourseHint} />;
}
