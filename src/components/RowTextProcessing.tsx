import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { Equivalency, HoveredToken, Token } from "../types/type";
import { colleges } from "../utils/collegeGrouping";
import { isPrefix, isSingleLetter, isSuffix, tokenize } from "../utils/courseIdentification";

const TAGS = [
  { key: "Further study", labelKey: "advisory.furtherStudy" },
  { key: "LC", labelKey: "advisory.lc" },
  { key: "numeric equivalent", labelKey: "advisory.numericEquivalent" },
  { key: "1XX", labelKey: undefined },
  { key: "2XX", labelKey: undefined },
];

type AdvisoryTag = (typeof TAGS)[number];
type HighlightMap = Map<number, number[]>;
type AdvisoryMatch = { tag: AdvisoryTag; closingIndex: number };

type Props = {
  row: Equivalency;
  hoveredToken: HoveredToken;
  showActiveOnly: boolean;
  rowIndex: number;
  columnIndex: number;
  setHoveredToken: Dispatch<SetStateAction<HoveredToken>>;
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

function findPrefixEnd(tokens: Token[], start: number): number {
  let end = start;

  while (true) {
    const space = tokens[end + 1];
    const next = tokens[end + 2];

    if (
      !space ||
      !next ||
      space.type !== "space" ||
      next.type !== "word" ||
      (!isPrefix(next.text) && !isSingleLetter(next.text))
    ) {
      return end;
    }

    end += 2;
  }
}

function buildHighlightMap(tokens: Token[]): HighlightMap {
  const highlightMap: HighlightMap = new Map();
  let currentPrefix: [number, number] | null = null;
  let firstSuffix = true;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type !== "word") continue;

    if (isPrefix(token.text) || isSingleLetter(token.text)) {
      const end = findPrefixEnd(tokens, i);
      currentPrefix = [i, end];
      firstSuffix = true;
      i = end;
      continue;
    }

    if (!isSuffix(token.text) || !currentPrefix) continue;

    const [start, end] = currentPrefix;
    const highlightedIndices: number[] = [];

    for (let j = start; j <= end; j++) {
      highlightedIndices.push(j);
    }

    highlightedIndices.push(i);

    if (firstSuffix) {
      for (let j = start; j <= end; j++) {
        highlightMap.set(j, highlightedIndices);
      }

      firstSuffix = false;
    }

    highlightMap.set(i, highlightedIndices);
  }

  return highlightMap;
}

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
  hoveredToken,
  showActiveOnly,
  rowIndex,
  columnIndex,
  setHoveredToken,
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

  function handleCourseClick(
    tokens: Token[],
    highlightMap: HighlightMap,
  ): void {
    if (hoveredToken.position === null) return;

    const indices = highlightMap.get(hoveredToken.position) ?? [];
    const activeText = indices
      .map((index) => tokens[index]?.text.trim())
      .filter(Boolean)
      .join(" ");

    setSearchCourse(activeText);
    updateSelectedCollege();

    if (columnIndex === 0) {
      onSearchCc(activeText, showActiveOnly, row.college_name);
    } else if (columnIndex === 1) {
      onSearchUw(activeText, showActiveOnly, row.college_name);
    }
  }

  function renderAdvisoryTag(tag: AdvisoryTag, tokenIndex: number): ReactNode {
    return (
      <span
        key={`advisory-${row.department}-${rowIndex}-${columnIndex}-${tokenIndex}`}
        className="advisory-tag"
        onMouseEnter={() =>
          handleTagEnter(row.college_name, row.department, tag.key)
        }
        onMouseMove={(event) => handleTagMove(event.clientX, event.clientY)}
        onMouseLeave={hideTooltip}
      >
        {tag.labelKey ? t(tag.labelKey) : tag.key}
      </span>
    );
  }

  function renderCourseToken(
    token: Token,
    tokenIndex: number,
    tokens: Token[],
    highlightMap: HighlightMap,
    department: string,
    advisoryTag?: AdvisoryTag,
  ): ReactNode {
    const searchable = !advisoryTag && highlightMap.has(tokenIndex);
    const active =
      hoveredToken.position !== null &&
      hoveredToken.row === rowIndex &&
      hoveredToken.department === department &&
      hoveredToken.column === columnIndex &&
      highlightMap.get(hoveredToken.position)?.includes(tokenIndex);

    return (
      <span
        key={`${department}-${rowIndex}-${columnIndex}-${tokenIndex}`}
        className={active ? "course-highlight" : ""}
        onMouseEnter={event => {
          if (searchable) {
            handleTagMove(event.clientX, event.clientY);
            hintTimer.current = window.setTimeout(() => showMessage(t("advisory.searchHint")), 1000);
          }
          setHoveredToken({
            position: tokenIndex,
            row: rowIndex,
            column: columnIndex,
            department,
          });
        }}
        onMouseMove={searchable ? event => handleTagMove(event.clientX, event.clientY) : undefined}
        onMouseLeave={() => {
          cancelCourseHint();
          setHoveredToken({
            position: null,
            row: null,
            column: null,
            department: null,
          });
        }}
        onClick={searchable ? () => {
          cancelCourseHint();
          handleCourseClick(tokens, highlightMap);
        } : undefined}
      >
        {advisoryTag ? renderAdvisoryTag(advisoryTag, tokenIndex) : token.text}
      </span>
    );
  }

  function renderTokens(
    tokens: Token[],
    highlightMap: HighlightMap,
    department: string,
  ): ReactNode[] {
    const rendered: ReactNode[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const advisory = findAdvisoryTag(tokens, i);

      if (advisory) {
        const { tag, closingIndex } = advisory;
        if (tag.key === "1XX" || tag.key === "2XX") {
          // The highlight map uses the suffix index, even inside parentheses.
          const suffixIndex = tokens.findIndex((token, index) =>
            index >= i && index <= closingIndex && token.text === tag.key
          );
          rendered.push(renderCourseToken(tokens[suffixIndex], suffixIndex, tokens, highlightMap, department, tag));
        } else {
          rendered.push(renderAdvisoryTag(tag, i));
        }
        i = advisory.closingIndex;
        continue;
      }

      rendered.push(
        renderCourseToken(tokens[i], i, tokens, highlightMap, department),
      );
    }

    return rendered;
  }

  function annotateString(text: string, department: string): ReactNode[] {
    const tokens = tokenize(text);
    const highlightMap = buildHighlightMap(tokens);
    return renderTokens(tokens, highlightMap, department);
  }

  const text =
    columnIndex === 0
      ? row.community_college_course
      : columnIndex === 1
        ? row.uw_equivalent
        : "";

  return <>{annotateString(text, row.department)}</>;
}
