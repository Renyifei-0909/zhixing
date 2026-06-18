import { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { fetchMe, loadUser, saveUser } from "../api/client";

export function DashboardLayout() {
  const navigate = useNavigate();

  useEffect(() => {
    const cached = loadUser();
    if (cached) return;
    fetchMe().then((res) => {
      if (res.code !== 0) {
        navigate("/", { replace: true });
        return;
      }
      if (res.data) saveUser(res.data);
    });
  }, [navigate]);

  return (
    <div style={{ minHeight: "100vh", background: "#f0f4ff", fontFamily: "'Noto Sans SC', 'Inter', sans-serif" }}>
      <Navbar />
      <main style={{ paddingTop: "60px" }}>
        <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "32px 32px 64px" }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
