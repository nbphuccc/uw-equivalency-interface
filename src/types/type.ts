// do not modify. same as db schema
export type Equivalency = QuarterYear & {
  rowid: number;
  college_name: string;
  department: string;
  community_college_course: string;
  uw_equivalent: string;
  uw_req: string;
  effective_date: string;
  foreign_language: number;
  current_course: number;
};

export type TooltipData = {
  x: number;
  y: number;
  data: string | null;
  visible: boolean;
};

export type AdvisoryTooltipHandlers = {
  showMessage: (message: string) => void;
  handleTagEnter: (
    college: string,
    department: string,
    code: string
  ) => void;
  handleTagMove: (x: number, y: number) => void;
  hideTooltip: () => void;
};

export type Token = {
  text: string;
  type: "word" | "space" | "other";
};

export type HoveredToken = {
  position: number | null;
  row: number | null;
  column: number | null;
  department: string | null;
}

export type College = {
  name: string;
  group: string;
  logo: string;
};

export type ImportedPlannerRow = QuarterYear & {
  rowid?: number;
  college: string;
  course: string;
  effectiveDate: string;
};

export type PositionedText = {
  text: string;
  x: number;
  y: number;
};

export type TextLine = {
  y: number;
  items: PositionedText[];
};

export type PlannerMetadata = {
  format: string;
  version: number;
  courses: ImportedPlannerRow[];
};

// only for courses fresh off the parser
export type ExtractedCourse = {
  course: string;
  quarter?: string;
  year?: number;
  candidates?: Equivalency[];
};

// guaranteed valid courses
export type ValidatedCourse = ExtractedCourse & {
  candidates: Equivalency[];
  status: "unvalidated" | "valid" | "error";
  message?: string;
};

export type ImportType = "planner" | "transcript" | null;

export type Quarter = "AUT" | "WIN" | "SPR" | "SUM";

export type QuarterYear = { quarter?: string; year?: number };

export type TermRange = { start: number; end: number };

export type ReviewCourse = ValidatedCourse & { selected?: Equivalency };
