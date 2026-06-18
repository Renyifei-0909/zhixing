import { SectionTitle } from "../components/DataOverview";
import { GlobalSearch } from "../components/GlobalSearch";

export default function StationsPage() {
  return (
    <div>
      <SectionTitle title="站点查询" subtitle="搜索站点，查看途经线路" />
      <GlobalSearch />
    </div>
  );
}
