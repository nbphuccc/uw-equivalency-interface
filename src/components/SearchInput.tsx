import type { Equivalency } from "../types/type";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, type MouseEventHandler } from "react";
import type { AdvisoryTooltipHandlers } from "../types/type";
import "./SearchInput.css";
import BasicSearchFlow from "./manual/BasicSearchFlow";
import UWDetailButton from "./UWDetailButton";

const guideCourses: Record<string, string> = {
  "Big Bend Community College": "MATH 141",
  "Cascadia College": "MATH 238",
  "Clover Park Technical College": "BIOL 260",
  "Columbia Basin College": "BIOL 260",
  "Edmonds Community College": "MATH 151",
  "Highline College": "MATH 230",
  "Northwest Indian College": "ENGL 102",
  "Renton Technical College": "MATH 142",
  "Seattle Colleges": "MATH 238",
  "Shoreline Community College": "MATH 207",
  "Community Colleges of Spokane": "MATH 220",
  "Walla Walla Community College": "MATH 220"
};

export type GuideStep = "college" | "course" | "cc" | "uw" | "practice" | "reminder" | "results" | "activeFilter" | "quarterFilter" | "filters" | "history" | null;

type Props = {
  guideStep: GuideStep;
  onGuideStep: (step: GuideStep) => void;
  onFinishGuide: () => void;
  searchIndex: number;
  uwCourse?: string;
  onImportCandidates: (courses: Equivalency[]) => void; collegeLabel: string;
  selectedCollege: string;
  tooltipHandlers: AdvisoryTooltipHandlers;
  query: string;
  onChange: (value: string) => void;
  onSearchCc: (course: string, showActiveOnly: boolean) => void;
  onSearchUw: (course: string, showActiveOnly: boolean) => void;
  showActiveOnly: boolean;
};

export default function SearchInput({ guideStep, onGuideStep, onFinishGuide, searchIndex, uwCourse, collegeLabel, onImportCandidates, selectedCollege, tooltipHandlers, query, onChange, onSearchCc, onSearchUw, showActiveOnly }: Props) {
  const { t } = useTranslation();
  const { showMessage, handleTagMove, hideTooltip } = tooltipHandlers;
  const guideCourse = guideCourses[collegeLabel] ?? guideCourses[selectedCollege] ?? "ENGL 101";
  const practicing = guideStep === "practice" || guideStep === "reminder";
  const showingExample = practicing || guideStep === "course" || guideStep === "cc" || guideStep === "uw";
  const displayedCourse = showingExample ? guideCourse : query;
  const hoverTimer = useRef<number | undefined>(undefined);

  const cancelHint = useCallback(() => {
    if (hoverTimer.current === undefined) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
    hideTooltip();
  }, [hideTooltip]);

  useEffect(() => cancelHint, [selectedCollege, cancelHint]);

  const onMouseEnter: MouseEventHandler = event => {
    if (selectedCollege) return;
    handleTagMove(event.clientX, event.clientY);
    hoverTimer.current = window.setTimeout(() => {
      showMessage(t("search.collegeRequired"));
    }, 1000);
  };

  const onMouseMove: MouseEventHandler = event => {
    if (!selectedCollege) handleTagMove(event.clientX, event.clientY);
  };

  return (
    <BasicSearchFlow target="practice" active={practicing} onFinish={onFinishGuide} placement="right"
      prompt={t("manual.practicePrompt")}
      reminder={guideStep === "reminder" ? t("manual.practiceReminder", { course: guideCourse, college: collegeLabel }) : undefined}>
    <div className="course-search">
      <div className="course-search-field">
        <BasicSearchFlow target="course" active={guideStep === "course"} onFinish={onFinishGuide}
          prompt={t("manual.coursePrompt", { course: guideCourse, college: collegeLabel })} onNext={() => onGuideStep("cc")}>
        <input
          className="course-search-input"
          type="text"
          placeholder={t("search.enterCourseName")}
          disabled={showingExample}
          value={displayedCourse}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
        />
        </BasicSearchFlow>
        {!practicing && <UWDetailButton onImportCandidates={onImportCandidates} key={searchIndex} course={uwCourse} collegeLabel={collegeLabel} college={selectedCollege} />}
      </div>

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <BasicSearchFlow target="button" active={guideStep === "cc"} prompt={t("manual.ccPrompt")}
          onFinish={onFinishGuide} onNext={() => onGuideStep("uw")}>
          <button
            disabled={!selectedCollege}
            className="cc-search-button"
            onClick={() => {
              if (practicing) {
                onChange(guideCourse);
                onGuideStep("results");
              }
              onSearchCc(displayedCourse, showActiveOnly);
            }}
          >
            {t("search.searchCcCourse")}
          </button>
        </BasicSearchFlow>
      </div>

      <div className="search-button-wrapper" onMouseEnter={onMouseEnter} onMouseMove={onMouseMove} onMouseLeave={cancelHint}>
        <BasicSearchFlow target="button" active={guideStep === "uw"} prompt={t("manual.uwPrompt")}
          onFinish={onFinishGuide} onNext={() => onGuideStep("practice")}>
          <button
            disabled={!selectedCollege}
            className="uw-search-button"
            onClick={() => {
              if (practicing) onGuideStep("reminder");
              else onSearchUw(displayedCourse, showActiveOnly);
            }}
          >
            {t("search.searchUwCourse")}
          </button>
        </BasicSearchFlow>
      </div>
    </div>
    </BasicSearchFlow>
  );
}
