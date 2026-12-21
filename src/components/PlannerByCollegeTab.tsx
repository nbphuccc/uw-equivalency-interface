import { useTranslation } from "react-i18next";
import { groupByCommunityCollege } from "../utils/groupBy";
import PlannerCourseTable, { type PlannerProps } from "./PlannerCourseTable";

export default function PlannerByCollegeTab({ planner, ...tableProps }: PlannerProps) {
  const { t } = useTranslation();
  return <>
    {planner.length === 0 && <p className="planner-empty">{t("planner.empty")}</p>}
    {Object.entries(groupByCommunityCollege(planner)).map(([college, rows]) => (
      <div key={college} className="department">
        <h3 className="department-header">{college}</h3>
        <PlannerCourseTable {...tableProps} rows={rows} />
      </div>
    ))}
  </>;
}
