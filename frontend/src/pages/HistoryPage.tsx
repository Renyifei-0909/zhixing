import { TripHistory } from "../components/TripHistory";

export default function HistoryPage() {
  return (
    <TripHistory
      title="出行记录"
      subtitle="查看历史出行查询"
      pageSize={20}
      showFooter={false}
    />
  );
}
