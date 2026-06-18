import { DataOverview } from "../components/DataOverview";
import { FeaturePanel } from "../components/FeaturePanel";
import { GlobalSearch } from "../components/GlobalSearch";
import { TripAdvisor } from "../components/TripAdvisor";
import { TripHistory } from "../components/TripHistory";
import { loadUser } from "../api/client";

export function HomePage() {
  const user = loadUser();
  const username = user?.username ?? "访客";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      <div
        style={{
          background: "linear-gradient(135deg, #0e1e4a 0%, #1a2b5e 50%, #2d4fad 100%)",
          borderRadius: "16px",
          padding: "32px 36px",
          color: "white",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-60px",
            right: "-60px",
            width: "260px",
            height: "260px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-40px",
            left: "30%",
            width: "180px",
            height: "180px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)",
          }}
        />
        <div style={{ position: "relative", zIndex: 1 }}>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.82rem", marginBottom: "6px" }}>
            {new Date().toLocaleDateString("zh-CN", {
              year: "numeric",
              month: "long",
              day: "numeric",
              weekday: "long",
            })}
          </p>
          <h1 style={{ fontSize: "1.6rem", fontWeight: 700, marginBottom: "6px" }}>
            你好，{username} 👋
          </h1>
          <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.88rem" }}>
            欢迎使用智行 · 武汉公交出行分析与推荐系统，今天想去哪里？
          </p>
        </div>
      </div>

      <DataOverview />
      <FeaturePanel />
      <GlobalSearch />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px" }}>
        <TripAdvisor />
        <TripHistory />
      </div>
    </div>
  );
}
