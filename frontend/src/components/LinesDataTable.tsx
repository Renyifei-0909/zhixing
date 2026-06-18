import { Fragment, useCallback, useEffect, useState } from "react";
import { Bus, MapPin, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  fetchCities,
  fetchLineStations,
  fetchLines,
  fetchStations,
  type BusLineItem,
  type BusStationItem,
} from "../api/client";
import { SectionTitle } from "./DataOverview";

type Tab = "lines" | "stations";

const PAGE_SIZE = 15;

export function LinesDataTable() {
  const [tab, setTab] = useState<Tab>("lines");
  const [keyword, setKeyword] = useState("");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const [cities, setCities] = useState<{ city: string; line_count: number }[]>([]);
  const [lines, setLines] = useState<BusLineItem[]>([]);
  const [stations, setStations] = useState<BusStationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [expandedLineId, setExpandedLineId] = useState<number | null>(null);
  const [expandedStations, setExpandedStations] = useState<BusStationItem[]>([]);
  const [expandLoading, setExpandLoading] = useState(false);

  useEffect(() => {
    fetchCities().then((res) => {
      if (res.code === 0 && res.data) setCities(res.data);
    });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setExpandedLineId(null);
    setExpandedStations([]);

    if (tab === "lines") {
      const res = await fetchLines({ page, page_size: PAGE_SIZE, keyword, city });
      if (res.code === 0 && res.data) {
        setLines(res.data.items);
        setTotal(res.data.total);
      } else {
        setLines([]);
        setTotal(0);
      }
    } else {
      const res = await fetchStations({ page, page_size: PAGE_SIZE, keyword, city });
      if (res.code === 0 && res.data) {
        setStations(res.data.items);
        setTotal(res.data.total);
      } else {
        setStations([]);
        setTotal(0);
      }
    }
    setLoading(false);
  }, [tab, page, keyword, city]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (page === 1) loadData();
    else setPage(1);
  }

  async function toggleLineExpand(lineId: number) {
    if (expandedLineId === lineId) {
      setExpandedLineId(null);
      setExpandedStations([]);
      return;
    }
    setExpandedLineId(lineId);
    setExpandLoading(true);
    const res = await fetchLineStations(lineId);
    if (res.code === 0 && res.data) {
      setExpandedStations(res.data.stations);
    } else {
      setExpandedStations([]);
    }
    setExpandLoading(false);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section style={{ marginTop: "32px" }}>
      <SectionTitle title="数据浏览" subtitle="导入的公交线路与站点明细，支持筛选与分页" />

      <div style={{ background: "white", borderRadius: "14px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)", overflow: "hidden" }}>
        {/* 工具栏 */}
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(26,43,94,0.07)", display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", background: "#f7f9ff" }}>
          <div style={{ display: "flex", gap: "6px", background: "#eef1f8", padding: "4px", borderRadius: "8px" }}>
            <TabBtn active={tab === "lines"} onClick={() => { setTab("lines"); setPage(1); }} icon={<Bus size={14} />} label="公交线路" />
            <TabBtn active={tab === "stations"} onClick={() => { setTab("stations"); setPage(1); }} icon={<MapPin size={14} />} label="公交站点" />
          </div>

          <form onSubmit={handleSearch} style={{ display: "flex", gap: "8px", flex: 1, minWidth: "240px" }}>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={tab === "lines" ? "搜索线路名，如 536路" : "搜索站点名，如 光谷广场"}
              style={{ flex: 1, padding: "8px 12px", borderRadius: "8px", border: "1px solid rgba(26,43,94,0.12)", fontSize: "0.85rem", outline: "none" }}
            />
            <select
              value={city}
              onChange={(e) => { setCity(e.target.value); setPage(1); }}
              style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(26,43,94,0.12)", fontSize: "0.85rem", background: "white", minWidth: "110px" }}
            >
              <option value="">全部区域</option>
              {cities.map((c) => (
                <option key={c.city} value={c.city}>{c.city}</option>
              ))}
            </select>
            <button type="submit" style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "8px", border: "none", background: "#1a2b5e", color: "white", fontSize: "0.85rem", cursor: "pointer" }}>
              <Search size={14} />
              查询
            </button>
          </form>

          <span style={{ fontSize: "0.78rem", color: "#6b7ba4" }}>
            共 {total.toLocaleString("zh-CN")} 条
          </span>
        </div>

        {/* 表格 */}
        {loading ? (
          <div style={{ padding: "48px", textAlign: "center", color: "#6b7ba4" }}>加载中…</div>
        ) : tab === "lines" ? (
          <LinesTable
            lines={lines}
            expandedLineId={expandedLineId}
            expandedStations={expandedStations}
            expandLoading={expandLoading}
            onToggleExpand={toggleLineExpand}
          />
        ) : (
          <StationsTable stations={stations} />
        )}

        {/* 分页 */}
        {total > 0 && (
          <div style={{ padding: "12px 20px", borderTop: "1px solid rgba(26,43,94,0.07)", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#fafbff" }}>
            <span style={{ fontSize: "0.78rem", color: "#6b7ba4" }}>
              第 {page} / {totalPages} 页
            </span>
            <div style={{ display: "flex", gap: "8px" }}>
              <PageBtn disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft size={16} />
                上一页
              </PageBtn>
              <PageBtn disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                下一页
                <ChevronRight size={16} />
              </PageBtn>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "6px", padding: "7px 14px", borderRadius: "6px", border: "none", cursor: "pointer", fontSize: "0.82rem", fontWeight: active ? 600 : 400, color: active ? "#1a2b5e" : "#6b7ba4", background: active ? "white" : "transparent", boxShadow: active ? "0 1px 6px rgba(26,43,94,0.08)" : "none" }}
    >
      {icon}
      {label}
    </button>
  );
}

function PageBtn({ disabled, onClick, children }: { disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "4px", padding: "6px 12px", borderRadius: "7px", border: "1px solid rgba(26,43,94,0.12)", background: disabled ? "#f0f3fa" : "white", color: disabled ? "#c0c8dc" : "#1a2b5e", fontSize: "0.8rem", cursor: disabled ? "not-allowed" : "pointer" }}
    >
      {children}
    </button>
  );
}

function LinesTable({
  lines,
  expandedLineId,
  expandedStations,
  expandLoading,
  onToggleExpand,
}: {
  lines: BusLineItem[];
  expandedLineId: number | null;
  expandedStations: BusStationItem[];
  expandLoading: boolean;
  onToggleExpand: (id: number) => void;
}) {
  if (lines.length === 0) {
    return <EmptyRow text="暂无线路数据" />;
  }

  const cols = ["", "线路名称", "所属区域", "线路类型", "票价", "站点数"];

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
        <thead>
          <tr style={{ background: "#f7f9ff", borderBottom: "1px solid rgba(26,43,94,0.07)" }}>
            {cols.map((h) => (
              <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: "#6b7ba4", fontWeight: 600, fontSize: "0.75rem", whiteSpace: "nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const expanded = expandedLineId === line.line_id;
            return (
              <Fragment key={line.line_id}>
                <tr
                  onClick={() => onToggleExpand(line.line_id)}
                  style={{ borderBottom: "1px solid rgba(26,43,94,0.05)", cursor: "pointer", background: expanded ? "#f7f9ff" : "transparent", transition: "background 0.15s" }}
                  onMouseEnter={(e) => { if (!expanded) (e.currentTarget as HTMLElement).style.background = "#fafbff"; }}
                  onMouseLeave={(e) => { if (!expanded) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <td style={{ padding: "12px 16px", width: "32px" }}>
                    <ChevronDown size={16} color="#6b7ba4" style={{ transform: expanded ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
                  </td>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "#1a2b5e" }}>{line.line_name}</td>
                  <td style={{ padding: "12px 16px", color: "#475569" }}>{line.city || "—"}</td>
                  <td style={{ padding: "12px 16px", color: "#475569" }}>{line.category || "—"}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ fontSize: "0.75rem", padding: "2px 8px", borderRadius: "10px", background: "#eff6ff", color: "#3b82f6" }}>{line.total_price || "—"}</span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "#475569" }}>{line.station_count} 站</td>
                </tr>
                {expanded && (
                  <tr>
                    <td colSpan={6} style={{ padding: "0 16px 16px", background: "#f7f9ff" }}>
                      {expandLoading ? (
                        <div style={{ padding: "16px", color: "#6b7ba4", fontSize: "0.82rem" }}>加载途经站点…</div>
                      ) : expandedStations.length === 0 ? (
                        <div style={{ padding: "16px", color: "#6b7ba4", fontSize: "0.82rem" }}>暂无站点数据</div>
                      ) : (
                        <div style={{ background: "white", borderRadius: "10px", border: "1px solid rgba(26,43,94,0.08)", overflow: "hidden" }}>
                          <div style={{ padding: "10px 14px", fontSize: "0.78rem", fontWeight: 600, color: "#6b7ba4", borderBottom: "1px solid #f0f3fa" }}>
                            {line.line_name} · 途经站点（{expandedStations.length}）
                          </div>
                          <div style={{ maxHeight: "240px", overflowY: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
                              <thead>
                                <tr style={{ background: "#fafbff" }}>
                                  <th style={{ padding: "8px 14px", textAlign: "left", color: "#6b7ba4", fontWeight: 500 }}>站序</th>
                                  <th style={{ padding: "8px 14px", textAlign: "left", color: "#6b7ba4", fontWeight: 500 }}>站点名称</th>
                                  <th style={{ padding: "8px 14px", textAlign: "left", color: "#6b7ba4", fontWeight: 500 }}>区域</th>
                                  <th style={{ padding: "8px 14px", textAlign: "left", color: "#6b7ba4", fontWeight: 500 }}>坐标</th>
                                </tr>
                              </thead>
                              <tbody>
                                {expandedStations.map((s) => (
                                  <tr key={s.station_id} style={{ borderTop: "1px solid #f0f3fa" }}>
                                    <td style={{ padding: "8px 14px", color: "#6b7ba4" }}>{s.station_order}</td>
                                    <td style={{ padding: "8px 14px", color: "#1a2b5e", fontWeight: 500 }}>{s.station_name}</td>
                                    <td style={{ padding: "8px 14px", color: "#475569" }}>{s.city || "—"}</td>
                                    <td style={{ padding: "8px 14px", color: "#94a3b8", fontSize: "0.75rem" }}>{s.station_coord || "—"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StationsTable({ stations }: { stations: BusStationItem[] }) {
  if (stations.length === 0) {
    return <EmptyRow text="暂无站点数据" />;
  }

  const cols = ["站点名称", "所属线路", "站序", "区域", "票价", "坐标"];

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
        <thead>
          <tr style={{ background: "#f7f9ff", borderBottom: "1px solid rgba(26,43,94,0.07)" }}>
            {cols.map((h) => (
              <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: "#6b7ba4", fontWeight: 600, fontSize: "0.75rem", whiteSpace: "nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stations.map((s) => (
            <tr
              key={s.station_id}
              style={{ borderBottom: "1px solid rgba(26,43,94,0.05)", transition: "background 0.15s" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fafbff"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <td style={{ padding: "12px 16px", fontWeight: 600, color: "#1a2b5e" }}>{s.station_name}</td>
              <td style={{ padding: "12px 16px", color: "#3b82f6", fontWeight: 500 }}>{s.line_name || "—"}</td>
              <td style={{ padding: "12px 16px", color: "#475569" }}>{s.station_order}</td>
              <td style={{ padding: "12px 16px", color: "#475569" }}>{s.city || "—"}</td>
              <td style={{ padding: "12px 16px" }}>
                <span style={{ fontSize: "0.75rem", padding: "2px 8px", borderRadius: "10px", background: "#fffbeb", color: "#f59e0b" }}>{s.total_price || "—"}</span>
              </td>
              <td style={{ padding: "12px 16px", color: "#94a3b8", fontSize: "0.78rem" }}>{s.station_coord || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <div style={{ padding: "48px", textAlign: "center", color: "#6b7ba4", fontSize: "0.88rem" }}>{text}</div>;
}
