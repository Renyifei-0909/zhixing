import { SectionTitle } from "../components/DataOverview";
import { GlobalSearch } from "../components/GlobalSearch";
import { LinesDataTable } from "../components/LinesDataTable";

export default function LinesPage() {
  return (
    <div>
      <SectionTitle title="线路查询" subtitle="按名称、区域浏览武汉公交线路" />
      <GlobalSearch />
      <LinesDataTable />
    </div>
  );
}
