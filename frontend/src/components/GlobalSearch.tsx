import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Bus, MapPin, X, Loader } from "lucide-react";
import { searchAll, type SearchResult } from "../api/client";
import { SectionTitle } from "./DataOverview";

type LineResult = {
  id: string;
  name: string;
  desc: string;
  stops: number;
};

type StationResult = {
  id: string;
  name: string;
  lines: string[];
  district: string;
};

type SearchResults = {
  lines: LineResult[];
  stations: StationResult[];
};

function mapSearchResult(data: SearchResult): SearchResults {
  const lines: LineResult[] = data.lines.map((l) => ({
    id: String(l.line_id),
    name: l.line_name,
    desc: [l.city, l.total_price].filter(Boolean).join(" · ") || "武汉公交",
    stops: l.station_count,
  }));

  const stationMap = new Map<string, StationResult>();
  for (const s of data.stations) {
    const key = String(s.station_id);
    const existing = stationMap.get(key);
    if (existing) {
      if (!existing.lines.includes(s.line_name)) existing.lines.push(s.line_name);
    } else {
      stationMap.set(key, {
        id: key,
        name: s.station_name,
        district: s.city || "武汉",
        lines: [s.line_name],
      });
    }
  }

  return { lines, stations: Array.from(stationMap.values()) };
}

const QUICK_TAGS = ["光谷", "武汉大学", "武昌火车站", "汉口火车站", "536路", "402路"];

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [showResults, setShowResults] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeq = useRef(0);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const runSearch = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim()) {
      setResults(null);
      setShowResults(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    const seq = ++searchSeq.current;

    debounceRef.current = setTimeout(async () => {
      const res = await searchAll(q.trim());
      if (seq !== searchSeq.current) return;

      if (res.code === 0 && res.data) {
        setResults(mapSearchResult(res.data));
        setShowResults(true);
      } else {
        setResults({ lines: [], stations: [] });
        setShowResults(true);
      }
      setLoading(false);
    }, 400);
  }, []);

  function handleSearch(q: string) {
    setQuery(q);
    runSearch(q);
  }

  function clearSearch() {
    searchSeq.current += 1;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setQuery("");
    setResults(null);
    setShowResults(false);
    setLoading(false);
    inputRef.current?.focus();
  }

  const totalResults = results ? results.lines.length + results.stations.length : 0;

  return (
    <section>
      <SectionTitle title="全局搜索" subtitle="输入线路名或站点名，支持模糊匹配" />
      <div style={{ background: "white", borderRadius: "14px", padding: "24px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)" }}>
        <div ref={containerRef} style={{ position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "0 18px", height: "52px", borderRadius: "12px", border: "2px solid #1a2b5e", background: "#f7f9ff", boxShadow: "0 0 0 4px rgba(26,43,94,0.06)" }}>
            {loading ? <Loader size={20} color="#3b5bdb" style={{ animation: "spin 1s linear infinite" }} /> : <Search size={20} color="#1a2b5e" />}
            <input
              ref={inputRef}
              type="text"
              placeholder="搜索线路或站点，例如：光谷、536路、武汉大学..."
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={() => { if (results) setShowResults(true); }}
              style={{ flex: 1, border: "none", background: "transparent", outline: "none", color: "#1a2b5e", fontSize: "0.95rem" }}
            />
            {query && (
              <button
                type="button"
                onClick={clearSearch}
                style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", color: "#6b7ba4" }}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {!query && (
            <div style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}>
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleSearch(tag)}
                  style={{ padding: "4px 12px", borderRadius: "20px", border: "1px solid rgba(26,43,94,0.12)", background: "#f0f3fa", color: "#1a2b5e", fontSize: "0.8rem", cursor: "pointer", transition: "all 0.15s" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#e8edfa"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0f3fa"; }}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          {showResults && results && (
            <div style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, right: 0, background: "white", borderRadius: "12px", border: "1px solid rgba(26,43,94,0.1)", boxShadow: "0 8px 32px rgba(26,43,94,0.12)", zIndex: 50, overflow: "hidden", maxHeight: "380px", overflowY: "auto" }}>
              {totalResults === 0 ? (
                <div style={{ padding: "32px", textAlign: "center", color: "#6b7ba4", fontSize: "0.88rem" }}>
                  未找到与 &quot;{query}&quot; 相关的结果
                </div>
              ) : (
                <>
                  {results.lines.length > 0 && (
                    <div>
                      <div style={{ padding: "10px 16px 6px", fontSize: "0.72rem", color: "#6b7ba4", fontWeight: 600, letterSpacing: "0.05em", borderBottom: "1px solid #f0f3fa" }}>
                        线路结果（{results.lines.length}）
                      </div>
                      {results.lines.map((line) => (
                        <div
                          key={line.id}
                          style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 16px", cursor: "pointer", transition: "background 0.15s" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f7f9ff"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                        >
                          <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Bus size={16} color="#3b82f6" />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: "#1a2b5e", fontSize: "0.88rem", fontWeight: 600 }}>{line.name}</div>
                            <div style={{ color: "#6b7ba4", fontSize: "0.75rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{line.desc}</div>
                          </div>
                          <span style={{ fontSize: "0.72rem", color: "#3b82f6", background: "#eff6ff", padding: "2px 8px", borderRadius: "10px", flexShrink: 0 }}>{line.stops} 站</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {results.stations.length > 0 && (
                    <div>
                      <div style={{ padding: "10px 16px 6px", fontSize: "0.72rem", color: "#6b7ba4", fontWeight: 600, letterSpacing: "0.05em", borderBottom: "1px solid #f0f3fa" }}>
                        站点结果（{results.stations.length}）
                      </div>
                      {results.stations.map((station) => (
                        <div
                          key={station.id}
                          style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 16px", cursor: "pointer", transition: "background 0.15s" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f7f9ff"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                        >
                          <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#fffbeb", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <MapPin size={16} color="#f59e0b" />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: "#1a2b5e", fontSize: "0.88rem", fontWeight: 600 }}>{station.name}</div>
                            <div style={{ color: "#6b7ba4", fontSize: "0.75rem" }}>
                              {station.district} · 途经：{station.lines.join("、")}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </section>
  );
}
