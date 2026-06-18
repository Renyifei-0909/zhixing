import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation, Search, MapPin, Clock, ChevronRight } from "lucide-react";
import { fetchDashboard, type DashboardStats } from "../api/client";
import { SectionTitle } from "./DataOverview";

const MODULES = [
  {
    icon: <Navigation size={26} />,
    color: "#3b82f6",
    bg: "#eff6ff",
    title: "出行建议",
    desc: "智能规划起终点路线，支持最快、少换乘等多种偏好",
    path: "/trip",
    tag: "AI 推荐",
  },
  {
    icon: <Search size={26} />,
    color: "#10b981",
    bg: "#ecfdf5",
    title: "线路查询",
    desc: "搜索公交线路详情、途经站点、运营时间",
    path: "/lines",
    tagKey: "lines" as const,
  },
  {
    icon: <MapPin size={26} />,
    color: "#f59e0b",
    bg: "#fffbeb",
    title: "站点查询",
    desc: "按站点名查询途经线路，支持模糊匹配",
    path: "/stations",
    tagKey: "stations" as const,
  },
  {
    icon: <Clock size={26} />,
    color: "#ef4444",
    bg: "#fff1f2",
    title: "出行记录",
    desc: "查看历史出行方案，回顾您的每次智能推荐",
    path: "/history",
    tag: "个人专属",
  },
];

export function FeaturePanel() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    fetchDashboard().then((res) => {
      if (res.code === 0 && res.data) setStats(res.data.stats);
    });
  }, []);

  const modules = useMemo(
    () =>
      MODULES.map((mod) => {
        if ("tagKey" in mod && mod.tagKey === "lines" && stats) {
          return { ...mod, tag: `${stats.line_count.toLocaleString("zh-CN")} 条线路` };
        }
        if ("tagKey" in mod && mod.tagKey === "stations" && stats) {
          return { ...mod, tag: `${stats.station_count.toLocaleString("zh-CN")} 个站点` };
        }
        return { ...mod, tag: mod.tag ?? "—" };
      }),
    [stats],
  );

  return (
    <section>
      <SectionTitle title="功能入口" subtitle="点击快速进入各功能模块" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px" }}>
        {modules.map((mod) => (
          <button
            key={mod.path}
            type="button"
            onClick={() => navigate(mod.path)}
            style={{
              background: "white",
              border: "1px solid rgba(26,43,94,0.07)",
              borderRadius: "14px",
              padding: "22px 18px 18px",
              cursor: "pointer",
              textAlign: "left",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              transition: "all 0.2s",
              boxShadow: "0 2px 12px rgba(26,43,94,0.05)",
              position: "relative",
              overflow: "hidden",
            }}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLElement;
              el.style.boxShadow = "0 6px 24px rgba(26,43,94,0.12)";
              el.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLElement;
              el.style.boxShadow = "0 2px 12px rgba(26,43,94,0.05)";
              el.style.transform = "translateY(0)";
            }}
          >
            <div style={{ width: "48px", height: "48px", borderRadius: "12px", background: mod.bg, display: "flex", alignItems: "center", justifyContent: "center", color: mod.color }}>
              {mod.icon}
            </div>
            <div>
              <div style={{ color: "#1a2b5e", fontSize: "0.92rem", fontWeight: 700, marginBottom: "4px" }}>{mod.title}</div>
              <div style={{ color: "#6b7ba4", fontSize: "0.75rem", lineHeight: 1.5 }}>{mod.desc}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
              <span style={{ fontSize: "0.68rem", background: mod.bg, color: mod.color, padding: "2px 8px", borderRadius: "20px", fontWeight: 500 }}>{mod.tag}</span>
              <ChevronRight size={14} color={mod.color} />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
