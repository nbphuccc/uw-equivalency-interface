import warningIcon from "../assets/warning.png";
import type { AdvisoryTooltipHandlers } from "../types/type";

export default function PlannerWarning({ message, tooltipHandlers }: { message: string; tooltipHandlers: AdvisoryTooltipHandlers }) {
  const show = (x: number, y: number) => {
    tooltipHandlers.handleTagMove(x, y);
    tooltipHandlers.showMessage(message);
  };
  return <img className="quarter-warning-icon" src={warningIcon} width={24} height={24}
    draggable={false} alt={message} tabIndex={0}
    onMouseEnter={event => show(event.clientX, event.clientY)}
    onMouseMove={event => tooltipHandlers.handleTagMove(event.clientX, event.clientY)}
    onMouseLeave={tooltipHandlers.hideTooltip}
    onFocus={event => {
      const { left, bottom } = event.currentTarget.getBoundingClientRect();
      show(left, bottom);
    }}
    onBlur={tooltipHandlers.hideTooltip} />;
}
