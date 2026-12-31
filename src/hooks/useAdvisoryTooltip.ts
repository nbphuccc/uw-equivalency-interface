import { useCallback, useEffect, useState, useRef } from "react";
import i18n from "../i18n";
import { useEquivalencyTranslation } from "./useEquivalencyTranslation";
import { getAdvisoryDetails } from "../db/queries";
import type { AdvisoryTooltipHandlers, TooltipData } from "../types/type";

export function useAdvisoryTooltip() {
  const translate = useEquivalencyTranslation();
  const cache = useRef(new Map<string, string>());
  const request = useRef(0);

  const [tooltip, setTooltip] = useState<TooltipData>({x: 0, y: 0, data: null, visible: false});

  const handleTagEnter = async (
    college: string,
    department: string,
    code: string
  ) => {
    const currentRequest = ++request.current;
    const key = `${college}|${department}|${code}`;

    if (cache.current.has(key)) {
      setTooltip((t) => ({
        ...t,
        x: t.x,
        y: t.y,
        data: cache.current.get(key) ?? null,
        visible: true,
      }));
      return;
    }

    const data = await getAdvisoryDetails(college, department, code);
    if (!data || currentRequest !== request.current) return;
    const message = translate("advisory", data);
    cache.current.set(key, message);

    setTooltip((t) => ({
      ...t,
      data: message,
      visible: true,
    }));
  };
  
  const handleTagMove = (x: number, y: number) => {
    setTooltip((t) => {
      return {
        ...t,
        x: x + 12,
        y: y + 12,
      };
    });
  };

  const hideTooltip = useCallback(() => {
    request.current++;
    setTooltip((t) => ({ ...t, visible: false }));
  }, []);

  useEffect(() => {
    const resetTooltip = () => {
      cache.current.clear();
      hideTooltip();
    };
    i18n.on("languageChanged", resetTooltip);
    return () => { i18n.off("languageChanged", resetTooltip); };
  }, [hideTooltip]);

  const tooltipHandlers: AdvisoryTooltipHandlers = {
    showMessage(message) {
      request.current++;
      setTooltip(t => ({ ...t, data: message, visible: true }));
    },
    handleTagEnter,
    handleTagMove,
    hideTooltip,
  };

  return {
    tooltip,
    tooltipHandlers
  };
}
