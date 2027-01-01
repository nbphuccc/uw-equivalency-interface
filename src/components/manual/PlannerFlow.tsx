import TutorialItem from "./TutorialItem";

export default function PlannerFlow({ onSelect }: { onSelect: () => void }) {
  return <TutorialItem topic="planner" onSelect={onSelect} />;
}
