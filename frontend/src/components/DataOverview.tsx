import { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { Bus, MapPin, Map, TrendingUp } from "lucide-react";
import { fetchDashboard, type DashboardStats } from "../api/client";

const FARE_COLORS: Record<string, string> = {
  "2元（常规公交）": "#3b82f6",
  "2~3元（区间）": "#6366f1",
  "2~4元（市郊分段）": "#f59e0b",
  "3~5元（快线）": "#8b5cf6",
  "2~7元（地铁）": "#10b981",
  "1.5~2元（轮渡）": "#06b6d4",
  其他: "#94a3b8",
};

const FARE_COLOR_FALLBACK = ["#3b82f6", "#f59e0b", "#8b5cf6", "#10b981", "#06b6d4", "#6366f1"];

function formatNumber(n: number) {
  return n.toLocaleString("zh-CN");
}

export function DataOverview() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    fetchDashboard().then((res) => {
      if (res.code === 0 && res.data) setStats(res.data.stats);
    });
  }, []);

  const statCards = useMemo(() => {
    if (!stats) {
      return [
        { icon: <Bus size={22} />, color: "#3b82f6", bg: "#eff6ff", label: "线路总数", value: "—", unit: "条" },
        { icon: <MapPin size={22} />, color: "#10b981", bg: "#ecfdf5", label: "站点总数", value: "—", unit: "个" },
        { icon: <Map size={22} />, color: "#f59e0b", bg: "#fffbeb", label: "覆盖区域", value: "—", unit: "个行政区" },
        { icon: <TrendingUp size={22} />, color: "#8b5cf6", bg: "#f5f3ff", label: "平均站点数", value: "—", unit: "站/条" },
      ];
    }
    return [
      { icon: <Bus size={22} />, color: "#3b82f6", bg: "#eff6ff", label: "线路总数", value: formatNumber(stats.line_count), unit: "条" },
      { icon: <MapPin size={22} />, color: "#10b981", bg: "#ecfdf5", label: "站点总数", value: formatNumber(stats.station_count), unit: "个" },
      { icon: <Map size={22} />, color: "#f59e0b", bg: "#fffbeb", label: "覆盖区域", value: String(stats.city_count), unit: "个行政区" },
      { icon: <TrendingUp size={22} />, color: "#8b5cf6", bg: "#f5f3ff", label: "平均站点数", value: String(stats.avg_station_count), unit: "站/条" },
    ];
  }, [stats]);

  const districtData = useMemo(
    () => stats?.cities.map((c) => ({ name: c.city, lines: c.line_count })) ?? [],
    [stats],
  );

  const fareData = useMemo(
    () =>
      stats?.price_distribution.map((p, i) => ({
        name: p.category,
        value: p.line_count,
        color: FARE_COLORS[p.category] ?? FARE_COLOR_FALLBACK[i % FARE_COLOR_FALLBACK.length],
      })) ?? [],
    [stats],
  );

  const fareTotal = useMemo(
    () => fareData.reduce((sum, d) => sum + d.value, 0) || 1,
    [fareData],
  );

  const top5Lines = useMemo(
    () =>
      stats?.longest_lines.map((l) => ({
        name: l.line_name,
        stops: l.station_count,
      })) ?? [],
    [stats],
  );

  const maxStops = stats?.max_station_count ?? top5Lines[0]?.stops ?? 1;

  return (
    <section>
      <SectionTitle title="数据概览" subtitle="系统实时数据规模一览" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "24px" }}>
        {statCards.map((card) => (
          <div
            key={card.label}
            style={{ background: "white", borderRadius: "14px", padding: "20px 22px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)", display: "flex", alignItems: "center", gap: "16px", transition: "box-shadow 0.2s" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 20px rgba(26,43,94,0.10)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 12px rgba(26,43,94,0.05)"; }}
          >
            <div style={{ width: "48px", height: "48px", borderRadius: "12px", background: card.bg, display: "flex", alignItems: "center", justifyContent: "center", color: card.color, flexShrink: 0 }}>
              {card.icon}
            </div>
            <div>
              <div style={{ color: "#6b7ba4", fontSize: "0.78rem", marginBottom: "4px" }}>{card.label}</div>
              <div style={{ color: "#1a2b5e", fontSize: "1.5rem", fontWeight: 700, lineHeight: 1 }}>
                {card.value}
                <span style={{ fontSize: "0.78rem", fontWeight: 400, color: "#6b7ba4", marginLeft: "4px" }}>{card.unit}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 340px 280px", gap: "16px" }}>
        <div style={{ background: "white", borderRadius: "14px", padding: "20px 22px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)" }}>
          <div style={{ color: "#1a2b5e", fontSize: "0.88rem", fontWeight: 600, marginBottom: "16px" }}>各区线路数量</div>
          {districtData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={districtData} barSize={14}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6b7ba4" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#6b7ba4" }} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid rgba(26,43,94,0.1)", fontSize: "12px" }} />
                <Bar dataKey="lines" name="线路数" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 180, display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7ba4", fontSize: "0.85rem" }}>加载中…</div>
          )}
        </div>

        <div style={{ background: "white", borderRadius: "14px", padding: "20px 22px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)" }}>
          <div style={{ color: "#1a2b5e", fontSize: "0.88rem", fontWeight: 600, marginBottom: "8px" }}>票价分布</div>
          {fareData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={fareData} cx="50%" cy="45%" innerRadius={50} outerRadius={78} paddingAngle={3} dataKey="value">
                  {fareData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
                <Tooltip
                  contentStyle={{ borderRadius: "8px", border: "1px solid rgba(26,43,94,0.1)", fontSize: "12px" }}
                  formatter={(v, _n, item) => {
                    const val = Number(v);
                    const pct = ((val / fareTotal) * 100).toFixed(1);
                    return [`${val} 条（${pct}%）`, item.payload?.name ?? ""];
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 200, display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7ba4", fontSize: "0.85rem" }}>加载中…</div>
          )}
        </div>

        <div style={{ background: "white", borderRadius: "14px", padding: "20px 22px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)" }}>
          <div style={{ color: "#1a2b5e", fontSize: "0.88rem", fontWeight: 600, marginBottom: "16px" }}>最长线路 Top 5</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {top5Lines.length > 0 ? (
              top5Lines.map((line, i) => (
                <div key={line.name} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: i === 0 ? "#f59e0b" : i === 1 ? "#6b7ba4" : i === 2 ? "#b45309" : "#e8edfa", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.68rem", fontWeight: 700, color: i < 3 ? "white" : "#6b7ba4", flexShrink: 0 }}>
                    {i + 1}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px" }}>
                      <span style={{ fontSize: "0.82rem", color: "#1a2b5e", fontWeight: 500 }}>{line.name}</span>
                      <span style={{ fontSize: "0.78rem", color: "#6b7ba4" }}>{line.stops} 站</span>
                    </div>
                    <div style={{ height: "4px", background: "#f0f3fa", borderRadius: "2px" }}>
                      <div style={{ height: "100%", width: `${(line.stops / maxStops) * 100}%`, background: i === 0 ? "#f59e0b" : "#3b82f6", borderRadius: "2px" }} />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ color: "#6b7ba4", fontSize: "0.85rem", padding: "24px 0", textAlign: "center" }}>加载中…</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: "16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <div style={{ width: "4px", height: "18px", background: "linear-gradient(180deg,#1a2b5e,#3b5bdb)", borderRadius: "2px" }} />
        <h2 style={{ color: "#1a2b5e", fontSize: "1.05rem", fontWeight: 700 }}>{title}</h2>
      </div>
      {subtitle && <p style={{ color: "#6b7ba4", fontSize: "0.8rem", marginTop: "3px", marginLeft: "14px" }}>{subtitle}</p>}
    </div>
  );
}
