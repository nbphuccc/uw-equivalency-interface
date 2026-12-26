import { useMemo, useState, type ReactNode, type MouseEventHandler } from "react";
import { buildHighlightMap, tokenize } from "../utils/courseIdentification";

import type { Token } from "../types/type";
import "./CourseReferences.css";

type Props = {
  text: string;
  onCourseClick: (code: string) => void;
  renderAnnotation?: (tokens: Token[], index: number) => {
    content: ReactNode;
    end: number;
    highlightIndex?: number;
  } | undefined;
  onCourseEnter?: MouseEventHandler<HTMLButtonElement>;
  onCourseMove?: MouseEventHandler<HTMLButtonElement>;
  onCourseLeave?: () => void;
};

export default function CourseReferences({ text, onCourseClick, renderAnnotation, onCourseEnter, onCourseMove, onCourseLeave }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const tokens = useMemo(() => tokenize(text), [text]);
  const groups = useMemo(() => buildHighlightMap(tokens), [tokens]);
  const active = hovered === null ? undefined : groups.get(hovered);

  const rendered: ReactNode[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const annotation = renderAnnotation?.(tokens, index);
    if (annotation) {
      const position = annotation.highlightIndex;
      rendered.push(<span key={index}
        className={position !== undefined && active?.includes(position) ? "course-highlight" : undefined}
        onMouseEnter={() => setHovered(position ?? null)} onMouseLeave={() => setHovered(null)}>
        {annotation.content}
      </span>);
      index = annotation.end;
      continue;
    }
    const group = groups.get(index);
    if (!group) {
      rendered.push(token.text);
      continue;
    }
    const code = group.map(i => tokens[i].text.trim()).filter(Boolean).join(" ").replace(/\.$/, "");
    rendered.push(
      <button key={index} type="button" className={active?.includes(index) ? "course-reference course-highlight" : "course-reference"}
        aria-label={code} tabIndex={index === group.at(-1) ? 0 : -1}
        onMouseEnter={event => { setHovered(index); onCourseEnter?.(event); }}
        onMouseMove={onCourseMove}
        onMouseLeave={() => { setHovered(null); onCourseLeave?.(); }}
        onFocus={() => setHovered(index)} onBlur={() => setHovered(null)}
        onClick={() => onCourseClick(code)}>
        {token.text}
      </button>
    );
  }
  return rendered;
}
