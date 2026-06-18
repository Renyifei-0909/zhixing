import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Bus, LogOut, ChevronDown, User, Shield } from "lucide-react";
import { loadUser, logout } from "../api/client";

const NAV_ITEMS = [
  { label: "首页", path: "/home" },
  { label: "出行建议", path: "/trip" },
  { label: "线路查询", path: "/lines" },
  { label: "站点查询", path: "/stations" },
  { label: "出行记录", path: "/history" },
];

export function Navbar() {
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const stored = loadUser();
  const user = stored ?? { username: "游客", role: "user" };

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <nav
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "60px",
        background: "rgba(255,255,255,0.96)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(26,43,94,0.08)",
        display: "flex",
        alignItems: "center",
        padding: "0 32px",
        zIndex: 100,
        gap: "0",
        fontFamily: "'Noto Sans SC', 'Inter', sans-serif",
        boxShadow: "0 2px 16px rgba(26,43,94,0.06)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginRight: "40px", flexShrink: 0 }}>
        <div style={{ background: "linear-gradient(135deg, #1a2b5e, #2d4fad)", borderRadius: "8px", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Bus size={18} color="white" />
        </div>
        <div>
          <div style={{ color: "#1a2b5e", fontSize: "0.95rem", fontWeight: 700, lineHeight: 1.1 }}>智行</div>
          <div style={{ color: "#6b7ba4", fontSize: "0.6rem", lineHeight: 1 }}>武汉公交出行分析与推荐系统</div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "4px", flex: 1 }}>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/home"}
            style={({ isActive }) => ({
              padding: "6px 14px",
              borderRadius: "7px",
              fontSize: "0.875rem",
              fontWeight: isActive ? 600 : 400,
              color: isActive ? "#1a2b5e" : "#6b7ba4",
              background: isActive ? "#eef1f8" : "transparent",
              textDecoration: "none",
              transition: "all 0.15s",
              whiteSpace: "nowrap",
            })}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLElement;
              if (el.getAttribute("aria-current") !== "page") el.style.background = "#f5f7fc";
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLElement;
              if (el.getAttribute("aria-current") !== "page") el.style.background = "transparent";
            }}
          >
            {item.label}
          </NavLink>
        ))}
      </div>

      <div style={{ position: "relative", flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => setUserMenuOpen((o) => !o)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(26,43,94,0.12)",
            background: "transparent",
            cursor: "pointer",
            transition: "background 0.15s",
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f5f7fc"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: user.role === "admin" ? "linear-gradient(135deg,#1a2b5e,#2d4fad)" : "linear-gradient(135deg,#10b981,#059669)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {user.role === "admin" ? <Shield size={14} color="white" /> : <User size={14} color="white" />}
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#1a2b5e", lineHeight: 1.2 }}>{user.username}</div>
            <div style={{ fontSize: "0.65rem", color: user.role === "admin" ? "#3b5bdb" : "#10b981", lineHeight: 1 }}>
              {user.role === "admin" ? "管理员" : "普通用户"}
            </div>
          </div>
          <ChevronDown size={14} color="#6b7ba4" style={{ transition: "transform 0.2s", transform: userMenuOpen ? "rotate(180deg)" : "rotate(0deg)" }} />
        </button>

        {userMenuOpen && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              right: 0,
              background: "white",
              border: "1px solid rgba(26,43,94,0.1)",
              borderRadius: "10px",
              boxShadow: "0 8px 24px rgba(26,43,94,0.12)",
              padding: "6px",
              minWidth: "140px",
              zIndex: 200,
            }}
          >
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                width: "100%",
                padding: "8px 12px",
                borderRadius: "7px",
                border: "none",
                background: "transparent",
                color: "#ef4444",
                fontSize: "0.85rem",
                cursor: "pointer",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fff1f2"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <LogOut size={15} />
              退出登录
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
