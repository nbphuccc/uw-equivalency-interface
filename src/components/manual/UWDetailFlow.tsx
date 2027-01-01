import TutorialItem from "./TutorialItem";

export default function UWDetailFlow({ onSelect }: { onSelect: () => void }) {
  return <TutorialItem topic="detail" onSelect={onSelect} />;
}
