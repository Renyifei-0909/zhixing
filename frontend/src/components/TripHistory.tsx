import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ArrowRight, RefreshCw, DollarSign, ChevronRight } from "lucide-react";
import { fetchTripHistory, type TripLogItem } from "../api/client";
import { SectionTitle } from "./DataOverview";

const PREF_COLORS: Record<string, string> = {
  最快: "#3b82f6",
  少换乘: "#10b981",
  少步行: "#f59e0b",
  便宜: "#8b5cf6",
};

const PREF_LABEL_MAP: Record<string, string> = {
  time_shortest: "最快",
  few_transfers: "少换乘",
  less_walking: "少步行",
  lowest_fare: "便宜",
  时间最短: "最快",
  票价最低: "便宜",
};

type HistoryRow = {
  id: number;
  from: string;
  to: string;
  pref: string;
  duration: number | string;
  transfers: number | string;
  fare: number | string;
  time: string;
};

function prefLabel(raw: string): string {
  return PREF_LABEL_MAP[raw] ?? raw;
}

function parseFare(fare: string | null): number | string {
  if (!fare) return "—";
  const m = fare.match(/[\d.]+/);
  return m ? Number(m[0]) : fare;
}

function formatTime(raw: string): string {
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function mapItem(item: TripLogItem): HistoryRow {
  return {
    id: item.id,
    from: item.origin,
    to: item.destination,
    pref: prefLabel(item.preference),
    duration: item.duration_min ?? "—",
    transfers: item.transfer_count ?? "—",
    fare: parseFare(item.fare),
    time: formatTime(item.create_time),
  };
}

type TripHistoryProps = {
  title?: string;
  subtitle?: string;
  pageSize?: number;
  showFooter?: boolean;
};

export function TripHistory({
  title = "最近出行记录",
  subtitle = "您的历史出行方案",
  pageSize = 5,
  showFooter = true,
}: TripHistoryProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);

  const loadHistory = useCallback(() => {
    setLoading(true);
    fetchTripHistory(true, pageSize).then((res) => {
      if (res.code === 401) {
        setNeedLogin(true);
        setItems([]);
      } else if (res.code === 0 && res.data) {
        setNeedLogin(false);
        setItems(res.data.items.map(mapItem));
      } else {
        setItems([]);
      }
      setLoading(false);
    });
  }, [pageSize]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    const onUpdate = () => loadHistory();
    window.addEventListener("trip-history-updated", onUpdate);
    return () => window.removeEventListener("trip-history-updated", onUpdate);
  }, [loadHistory]);

  return (
    <section>
      <SectionTitle title={title} subtitle={subtitle} />
      <div style={{ background: "white", borderRadius: "14px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", gap: "0", padding: "10px 20px", background: "#f7f9ff", borderBottom: "1px solid rgba(26,43,94,0.07)", fontSize: "0.75rem", color: "#6b7ba4", fontWeight: 600 }}>
          <span>出行路线</span>
          <span>出行偏好</span>
          <span>用时</span>
          <span>换乘 / 票价</span>
          <span>时间</span>
        </div>

        {loading ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#6b7ba4", fontSize: "0.88rem" }}>加载中…</div>
        ) : needLogin ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#6b7ba4", fontSize: "0.88rem" }}>
            请先登录后查看个人出行记录
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#6b7ba4", fontSize: "0.88rem" }}>
            暂无记录，使用出行建议后会保存在此
          </div>
        ) : (
          items.map((item, i) => (
            <div
              key={item.id}
              style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", gap: "0", padding: "14px 20px", borderBottom: i < items.length - 1 ? "1px solid rgba(26,43,94,0.05)" : "none", alignItems: "center", transition: "background 0.15s", cursor: "pointer" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f7f9ff"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "0.88rem", color: "#1a2b5e", fontWeight: 500 }}>{item.from}</span>
                <ArrowRight size={13} color="#6b7ba4" />
                <span style={{ fontSize: "0.88rem", color: "#1a2b5e", fontWeight: 500 }}>{item.to}</span>
              </div>
              <span style={{ fontSize: "0.75rem", padding: "3px 10px", borderRadius: "20px", background: `${PREF_COLORS[item.pref] ?? "#6b7ba4"}15`, color: PREF_COLORS[item.pref] ?? "#6b7ba4", fontWeight: 500, display: "inline-block", width: "fit-content" }}>
                {item.pref}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "5px", color: "#1a2b5e", fontSize: "0.85rem" }}>
                <Clock size={13} color="#6b7ba4" />
                {item.duration === "—" ? "—" : `${item.duration} 分钟`}
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.82rem", color: "#6b7ba4" }}>
                  <RefreshCw size={12} />
                  {item.transfers === "—" ? "—" : `${item.transfers} 次`}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.82rem", color: "#6b7ba4" }}>
                  <DollarSign size={12} />
                  {item.fare === "—" ? "—" : `${item.fare} 元`}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "0.78rem", color: "#6b7ba4" }}>{item.time}</span>
                <ChevronRight size={14} color="#c0c8dc" />
              </div>
            </div>
          ))
        )}

        {showFooter && (
          <div style={{ padding: "12px 20px", borderTop: "1px solid rgba(26,43,94,0.05)", textAlign: "center" }}>
            <button
              type="button"
              onClick={() => navigate("/history")}
              style={{ fontSize: "0.82rem", color: "#3b5bdb", background: "none", border: "none", cursor: "pointer" }}
            >
              查看全部出行记录 →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
