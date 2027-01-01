import TutorialItem from "./TutorialItem";

export default function ImportFlow({ onSelect }: { onSelect: () => void }) {
  return <TutorialItem topic="imports" onSelect={onSelect} />;
}
