import { useEffect, useRef } from "react";
import type { Equivalency } from "../types/type";

type Options = {
  byQuarter: boolean;
  plannerContentRef: React.RefObject<HTMLDivElement | null>;
  hideTooltip: () => void;
  assignCourse: (id: string, quarter?: number) => void;
};

function createSilhouette(source: HTMLElement) {
  const copy = source.cloneNode(true) as HTMLElement;
  const originals = [source, ...source.querySelectorAll<HTMLElement>("*")];
  const copies = [copy, ...copy.querySelectorAll<HTMLElement>("*")];
  originals.forEach((element, index) => {
    const style = getComputedStyle(element);
    const clone = copies[index];
    for (const property of style) clone.style.setProperty(property, style.getPropertyValue(property));
    clone.removeAttribute("id");
    clone.style.pointerEvents = "none";
  });
  const bounds = source.getBoundingClientRect();
  // The row uses a subgrid. Preserve its cell positions outside the quarter table.
  if (source.classList.contains("results-row")) {
    Array.from(source.children).forEach((cell, index) => {
      const rect = cell.getBoundingClientRect();
      Object.assign((copy.children[index] as HTMLElement).style, {
        position: "absolute", left: rect.left - bounds.left + "px", top: rect.top - bounds.top + "px",
        width: rect.width + "px", height: rect.height + "px", boxSizing: "border-box",
      });
    });
  }
  Object.assign(copy.style, {
    position: "fixed", margin: "0", width: bounds.width + "px", height: bounds.height + "px",
    boxSizing: "border-box", opacity: "0.55", zIndex: "1000",
  });
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  document.body.append(copy);
  return copy;
}

export function usePlannerDrag({ byQuarter, plannerContentRef, hideTooltip, assignCourse }: Options) {
  const pointerDrag = useRef<{ source: HTMLElement; offsetX: number; offsetY: number; row: Equivalency; assigned: boolean; id: number; x: number; y: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const silhouette = useRef<HTMLElement | null>(null);
  function clearSilhouette() {
    silhouette.current?.remove();
    silhouette.current = null;
  }


  function startPointerDrag(event: React.PointerEvent<HTMLDivElement>, row: Equivalency, assigned: boolean) {
    if (!byQuarter || event.pointerType !== "mouse" || event.button !== 0) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest("button, input, select, a")) return;
    suppressClick.current = false;
    target.setPointerCapture(event.pointerId);
    const source = event.currentTarget;
    const bounds = source.getBoundingClientRect();
    pointerDrag.current = { source, offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top, row, assigned, id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
  }

  function movePointerDrag(event: React.PointerEvent) {
    const drag = pointerDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    if (!drag.active) hideTooltip();
    drag.active = true;
    const copy = silhouette.current ??= createSilhouette(drag.source);
    copy.style.left = event.clientX - drag.offsetX + "px";
    copy.style.top = event.clientY - drag.offsetY + "px";
  }

  function finishPointerDrag(event: React.PointerEvent, cancelled = false) {
    const drag = pointerDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    pointerDrag.current = null;
    clearSilhouette();
    if (!drag.active || cancelled) return;
    suppressClick.current = true;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (!target || !plannerContentRef.current?.contains(target)) return;
    const quarter = target.closest<HTMLElement>("[data-quarter-key]");
    if (quarter) assignCourse(String(drag.row.rowid), Number(quarter.dataset.quarterKey));
    else if (drag.assigned && isPendingRegion(target)) assignCourse(String(drag.row.rowid));
  }

  function drag(event: React.DragEvent, row: Equivalency, assigned: boolean) {
    if (pointerDrag.current) { event.preventDefault(); return; }
    hideTooltip();
    event.dataTransfer.setData("application/x-planner-course", String(row.rowid));
    if (assigned) {
      event.dataTransfer.setData("application/x-planner-assigned-course", "1");
    }
  }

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

    function cancelPointerDrag(event: KeyboardEvent) {
      if (event.key !== "Escape" || !pointerDrag.current) return;
      suppressClick.current = pointerDrag.current.active;
      pointerDrag.current = null;
      clearSilhouette();
      stop();
    }

    window.addEventListener("keydown", cancelPointerDrag);
    window.addEventListener("pointermove", trackPointer);
    window.addEventListener("pointerup", stop);
    window.addEventListener("lostpointercapture", stop);
    window.addEventListener("dragover", track, true);
    window.addEventListener("dragleave", leave, true);
    window.addEventListener("drop", stop, true);
    window.addEventListener("dragend", stop, true);
    return () => {
      clearSilhouette();
      stop();
      window.removeEventListener("keydown", cancelPointerDrag);
      window.removeEventListener("pointermove", trackPointer);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("lostpointercapture", stop);
      window.removeEventListener("dragover", track, true);
      window.removeEventListener("dragleave", leave, true);
      window.removeEventListener("drop", stop, true);
      window.removeEventListener("dragend", stop, true);
    };
  }, [byQuarter]);

  function isPendingDropTarget(event: React.DragEvent) {
    if (!byQuarter || !event.dataTransfer.types.includes("application/x-planner-assigned-course")) return false;
    return event.target instanceof Element && isPendingRegion(event.target);
  }

  function isPendingRegion(target: Element) {
    return (!!target.closest(".pending-courses") ||
      !target.closest("[data-quarter-key], button, input, select, label, a"));
  }

  function drop(event: React.DragEvent, key?: number) {
    event.preventDefault();
    event.stopPropagation();
    assignCourse(event.dataTransfer.getData("application/x-planner-course"), key);
  }

  const containerHandlers: React.DOMAttributes<HTMLDivElement> = {
    onPointerDownCapture: () => { suppressClick.current = false; },
    onPointerMove: movePointerDrag,
    onPointerUp: event => finishPointerDrag(event),
    onLostPointerCapture: event => finishPointerDrag(event, true),
    onClickCapture: event => {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    },
    onDragOver: event => { if (isPendingDropTarget(event)) event.preventDefault(); },
    onDrop: event => { if (isPendingDropTarget(event)) drop(event); },
  };

  function courseHandlers(row: Equivalency, assigned: boolean): React.HTMLAttributes<HTMLDivElement> {
    if (!byQuarter) return {};
    return {
      draggable: true,
      onPointerDown: event => startPointerDrag(event, row, assigned),
      onDragStart: event => drag(event, row, assigned),
    };
  }

  function quarterHandlers(key: number): React.HTMLAttributes<HTMLDivElement> & { "data-quarter-key"?: number } {
    if (!byQuarter) return {};
    return {
      "data-quarter-key": key,
      onDragOver: event => event.preventDefault(),
      onDrop: event => drop(event, key),
    };
  }

  return { containerHandlers, courseHandlers, quarterHandlers };
}
