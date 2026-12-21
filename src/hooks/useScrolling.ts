import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

function scrollBehavior() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}

export function useSearchResultScroll<T>(searchResult: { fromPlanner: boolean; search?: T }) {
  const resultsSection = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<T | undefined>(undefined);

  useEffect(() => {
    const target = resultsSection.current?.querySelector("#search-results-title, [role='status']");
    if (!target) return;
    if (!searchResult.fromPlanner) {
      if (!searchResult.search || pendingScroll.current !== searchResult.search) return;
      pendingScroll.current = undefined;
      const { top, bottom } = target.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight) return;
    }
    target.scrollIntoView({
      behavior: scrollBehavior(),
      block: "start",
    });
  }, [searchResult]);
  function requestSearchScroll(search?: T) {
    pendingScroll.current = search;
  }
  return { resultsSection, requestSearchScroll };
}

export function useTranscriptCourseScroll(currentIndex: number) {
  const activeCourseButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeCourseButton.current?.scrollIntoView({ block: "nearest" });
  }, [currentIndex]);

  return activeCourseButton;
}

export function useQuarterScroll(plannerContentRef: RefObject<HTMLDivElement | null>, added: number[], isExpanded: boolean) {
  const quarterToReveal = useRef<{ key: number; previousHeight?: number } | null>(null);
  useLayoutEffect(() => {
    const request = quarterToReveal.current;
    if (!request) return;
    const content = plannerContentRef.current;
    const wrapper = content?.parentElement;
    const quarter = content?.querySelector(
      `[data-quarter-key="${request.key}"]`
    );
    if (!quarter || !wrapper || !content || !isExpanded) {
      quarterToReveal.current = null;
      return;
    }
    // Wait for the animated wrapper to reach the new content height.
    function alignQuarter() {
      if (Math.abs(wrapper!.clientHeight - content!.scrollHeight) > 1) return;
      quarterToReveal.current = null;
      observer.disconnect();
      const bounds = quarter!.getBoundingClientRect();
      const distance = bounds.bottom - document.documentElement.clientHeight;
      if (request?.previousHeight !== undefined && (bounds.height <= request.previousHeight || distance <= 0)) return;
      window.scrollBy({
        top: distance,
        behavior: scrollBehavior(),
      });
    }
    const observer = new ResizeObserver(alignQuarter);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [added, isExpanded, plannerContentRef]);
  function scrollToNewQuarter(key: number) {
    quarterToReveal.current = { key };
  }

  function scrollToExpandedQuarter(key?: number) {
    const destination = plannerContentRef.current?.querySelector(`[data-quarter-key="${key}"]`);
    quarterToReveal.current = destination && key !== undefined
      ? { key, previousHeight: destination.getBoundingClientRect().height }
      : null;
  }
  return { scrollToNewQuarter, scrollToExpandedQuarter };
}

export function useDragEdgeScroll(byQuarter: boolean, pointerDrag: RefObject<{ active: boolean } | null>) {
  useEffect(() => {
    if (!byQuarter) return;
    let frame = 0;
    let speed = 0;
    let previousTime = 0;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    }

    function scroll(time: number) {
      const elapsed = previousTime ? Math.min(time - previousTime, 40) : 16;
      previousTime = time;
      window.scrollBy({ top: speed * elapsed, behavior: "instant" });
      frame = requestAnimationFrame(scroll);
    }

    function track(event: DragEvent) {
      if (!event.dataTransfer?.types.includes("application/x-planner-course")) return;
      trackPosition(event.clientY);
    }

    function trackPointer(event: PointerEvent) {
      if (pointerDrag.current?.active) trackPosition(event.clientY);
    }

    function trackPosition(y: number) {
      const edge = Math.min(80, window.innerHeight / 4);
      speed = y < edge ? (y - edge) / edge : Math.max(0, (y - window.innerHeight + edge) / edge);
      if (!speed) stop();
      else if (!frame) frame = requestAnimationFrame(scroll);
    }

    function leave(event: DragEvent) {
      if (!event.relatedTarget) stop();
    }

    function stopOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") stop();
    }

    window.addEventListener("keydown", stopOnEscape);
    window.addEventListener("pointermove", trackPointer);
    window.addEventListener("pointerup", stop);
    window.addEventListener("lostpointercapture", stop);
    window.addEventListener("dragover", track, true);
    window.addEventListener("dragleave", leave, true);
    window.addEventListener("drop", stop, true);
    window.addEventListener("dragend", stop, true);
    return () => {
      stop();
      window.removeEventListener("keydown", stopOnEscape);
      window.removeEventListener("pointermove", trackPointer);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("lostpointercapture", stop);
      window.removeEventListener("dragover", track, true);
      window.removeEventListener("dragleave", leave, true);
      window.removeEventListener("drop", stop, true);
      window.removeEventListener("dragend", stop, true);
    };
  }, [byQuarter, pointerDrag]);

}
