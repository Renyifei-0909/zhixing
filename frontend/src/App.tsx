import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Bus,
  MapPin,
  Navigation,
  ChevronRight,
  CheckCircle,
  BarChart2,
  Clock,
  Shield,
} from "lucide-react";
import { login, register, saveUser } from "./api/client";
import {
  BusIllustration,
  MapIllustration,
  RouteIllustration,
  SmartCityIllustration,
} from "./components/BusIllustration";

type Tab = "login" | "register";

export default function App() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("login");
  const [showPwd, setShowPwd] = useState(false);
  const [showPwd2, setShowPwd2] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ username: "", password: "", confirm: "" });

  const [loginError, setLoginError] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!loginForm.username || !loginForm.password) {
      setLoginError("请填写用户名和密码");
      return;
    }
    setLoginError("");
    setSubmitting(true);
    try {
      const res = await login(loginForm.username.trim(), loginForm.password);
      if (res.code !== 0 || !res.data) {
        setLoginError(res.message || "登录失败");
        return;
      }
      saveUser(res.data);
      navigate("/home", { replace: true });
    } catch {
      setLoginError("无法连接服务器，请确认后端已启动");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!registerForm.username || !registerForm.password || !registerForm.confirm) {
      setRegisterError("请填写所有字段");
      return;
    }
    if (registerForm.password.length < 6) {
      setRegisterError("密码长度不能少于6位");
      return;
    }
    if (registerForm.password !== registerForm.confirm) {
      setRegisterError("两次密码输入不一致");
      return;
    }
    setRegisterError("");
    setSubmitting(true);
    try {
      const res = await register(
        registerForm.username.trim(),
        registerForm.password,
        registerForm.confirm,
      );
      if (res.code !== 0) {
        setRegisterError(res.message || "注册失败");
        return;
      }
      setRegisterSuccess(true);
      setTimeout(() => {
        setRegisterSuccess(false);
        setTab("login");
        setLoginForm({ username: registerForm.username.trim(), password: "" });
        setRegisterForm({ username: "", password: "", confirm: "" });
      }, 1800);
    } catch {
      setRegisterError("无法连接服务器，请确认后端已启动");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        fontFamily: "'Noto Sans SC', 'Inter', sans-serif",
        background: "#f0f4ff",
      }}
    >
      <div
        style={{
          flex: "1 1 0",
          minWidth: 0,
          position: "relative",
          background: "linear-gradient(145deg, #0e1e4a 0%, #1a2b5e 45%, #2d4fad 100%)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 56px 40px",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", top: "-120px", left: "-120px", width: "480px", height: "480px", borderRadius: "50%", background: "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "-100px", right: "-80px", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle, rgba(139,92,246,0.16) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: "45%", left: "55%", width: "240px", height: "240px", borderRadius: "50%", background: "radial-gradient(circle, rgba(245,158,11,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />

        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.05, pointerEvents: "none" }} xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>

        <div style={{ display: "flex", alignItems: "center", gap: "14px", position: "relative", zIndex: 2 }}>
          <div style={{ background: "rgba(255,255,255,0.12)", borderRadius: "12px", width: "44px", height: "44px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.2)" }}>
            <Bus size={24} color="white" />
          </div>
          <div>
            <div style={{ color: "white", fontSize: "1.2rem", fontWeight: 700, letterSpacing: "0.06em" }}>智行</div>
            <div style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.7rem", letterSpacing: "0.04em" }}>智能公交出行平台</div>
          </div>
        </div>

        <div style={{ position: "relative", zIndex: 2 }}>
          <h2 style={{ color: "white", fontSize: "2.2rem", fontWeight: 700, lineHeight: 1.25, marginBottom: "16px", letterSpacing: "0.02em" }}>
            智能分析 · 精准推荐<br />
            <span style={{ color: "rgba(255,255,255,0.65)", fontSize: "1.1rem", fontWeight: 400 }}>武汉公交出行分析与推荐系统</span>
          </h2>
          <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.88rem", lineHeight: 1.7, marginBottom: "40px", maxWidth: "380px" }}>
            基于大数据与人工智能，实时分析路况、精准预测到站时间，为您规划最优出行路线。
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {[
              { icon: <BarChart2 size={18} />, color: "#3b82f6", title: "实时数据分析", desc: "覆盖全市 200+ 条公交线路，毫秒级数据更新" },
              { icon: <Clock size={18} />, color: "#10b981", title: "智能到站预测", desc: "AI 模型精准预测到站时间，误差控制在 30 秒内" },
              { icon: <Shield size={18} />, color: "#f59e0b", title: "安全可靠保障", desc: "银行级数据加密，保护您的出行隐私" },
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "14px",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                  padding: "14px 16px",
                }}
              >
                <div style={{ background: `${item.color}22`, borderRadius: "8px", width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", color: item.color, flexShrink: 0 }}>
                  {item.icon}
                </div>
                <div>
                  <div style={{ color: "white", fontSize: "0.88rem", fontWeight: 600, marginBottom: "2px" }}>{item.title}</div>
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.78rem", lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: "20px", alignItems: "flex-end", position: "relative", zIndex: 2, opacity: 0.85 }}>
          <BusIllustration />
          <MapIllustration />
          <RouteIllustration />
          <SmartCityIllustration />
        </div>
      </div>

      <div
        style={{
          width: "480px",
          flexShrink: 0,
          background: "white",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "60px 52px",
          position: "relative",
          boxShadow: "-4px 0 32px rgba(26,43,94,0.06)",
        }}
      >
        <div style={{ position: "absolute", top: "28px", right: "32px", display: "flex", gap: "6px" }}>
          {["#ef4444", "#f59e0b", "#10b981"].map((c) => (
            <div key={c} style={{ width: "10px", height: "10px", borderRadius: "50%", background: c, opacity: 0.5 }} />
          ))}
        </div>

        <div style={{ marginBottom: "36px" }}>
          <h1 style={{ color: "#1a2b5e", fontSize: "1.7rem", fontWeight: 700, marginBottom: "6px" }}>
            {tab === "login" ? "欢迎回来" : "创建账号"}
          </h1>
          <p style={{ color: "#6b7ba4", fontSize: "0.85rem" }}>
            {tab === "login" ? "登录您的智行账号，开始智能出行" : "注册后即可体验全部智能出行功能"}
          </p>
        </div>

        <div style={{ display: "flex", background: "#f0f3fa", borderRadius: "10px", padding: "4px", marginBottom: "28px" }}>
          {(["login", "register"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setTab(t); setLoginError(""); setRegisterError(""); }}
              style={{
                flex: 1,
                padding: "9px 0",
                borderRadius: "7px",
                border: "none",
                cursor: "pointer",
                fontSize: "0.9rem",
                fontWeight: tab === t ? 600 : 400,
                color: tab === t ? "#1a2b5e" : "#6b7ba4",
                background: tab === t ? "white" : "transparent",
                boxShadow: tab === t ? "0 1px 8px rgba(26,43,94,0.10)" : "none",
                transition: "all 0.2s",
              }}
            >
              {t === "login" ? "登　录" : "注　册"}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {tab === "login" ? (
            <motion.form
              key="login"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18 }}
              transition={{ duration: 0.25 }}
              onSubmit={handleLogin}
              autoComplete="off"
            >
              <InputField icon={<User size={17} color="#6b7ba4" />} label="用户名" type="text" placeholder="请输入用户名" value={loginForm.username} onChange={(v) => setLoginForm((f) => ({ ...f, username: v }))} />
              <InputField icon={<Lock size={17} color="#6b7ba4" />} label="密码" type={showPwd ? "text" : "password"} placeholder="请输入密码" value={loginForm.password} onChange={(v) => setLoginForm((f) => ({ ...f, password: v }))} suffix={
                <button type="button" onClick={() => setShowPwd((p) => !p)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}>
                  {showPwd ? <EyeOff size={17} color="#6b7ba4" /> : <Eye size={17} color="#6b7ba4" />}
                </button>
              } />
              {loginError && <ErrorMsg msg={loginError} />}
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "22px", marginTop: "-4px" }}>
                <span style={{ fontSize: "0.8rem", color: "#6b7ba4" }}>忘记密码请联系管理员</span>
              </div>
              <SubmitButton label={submitting ? "登录中…" : "登 录"} disabled={submitting} />
              <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "24px 0 0" }}>
                <div style={{ flex: 1, height: "1px", background: "rgba(26,43,94,0.1)" }} />
                <span style={{ color: "#6b7ba4", fontSize: "0.75rem" }}>快速访问</span>
                <div style={{ flex: 1, height: "1px", background: "rgba(26,43,94,0.1)" }} />
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
                {[
                  { icon: <Bus size={15} />, label: "实时公交", color: "#3b82f6" },
                  { icon: <MapPin size={15} />, label: "路线查询", color: "#10b981" },
                  { icon: <Navigation size={15} />, label: "智能推荐", color: "#f59e0b" },
                ].map((item) => (
                  <button key={item.label} type="button" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "12px 4px", borderRadius: "10px", border: `1.5px solid ${item.color}33`, background: `${item.color}0d`, color: item.color, cursor: "pointer", fontSize: "0.72rem", fontWeight: 500 }}>
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </div>
            </motion.form>
          ) : (
            <motion.form key="register" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.25 }} onSubmit={handleRegister} autoComplete="off">
              {registerSuccess ? (
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "40px 0", gap: "12px" }}>
                  <CheckCircle size={52} color="#10b981" />
                  <p style={{ color: "#1a2b5e", fontWeight: 600, fontSize: "1rem" }}>注册成功！</p>
                  <p style={{ color: "#6b7ba4", fontSize: "0.82rem" }}>正在跳转至登录页…</p>
                </motion.div>
              ) : (
                <>
                  <InputField icon={<User size={17} color="#6b7ba4" />} label="用户名" type="text" placeholder="请设置用户名（3-50位字符）" value={registerForm.username} onChange={(v) => setRegisterForm((f) => ({ ...f, username: v }))} />
                  <InputField icon={<Lock size={17} color="#6b7ba4" />} label="密码" type={showPwd2 ? "text" : "password"} placeholder="请设置密码（不少于6位）" value={registerForm.password} onChange={(v) => setRegisterForm((f) => ({ ...f, password: v }))} suffix={
                    <button type="button" onClick={() => setShowPwd2((p) => !p)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}>
                      {showPwd2 ? <EyeOff size={17} color="#6b7ba4" /> : <Eye size={17} color="#6b7ba4" />}
                    </button>
                  } />
                  <InputField icon={<Lock size={17} color="#6b7ba4" />} label="确认密码" type={showConfirmPwd ? "text" : "password"} placeholder="请再次输入密码" value={registerForm.confirm} onChange={(v) => setRegisterForm((f) => ({ ...f, confirm: v }))} suffix={
                    <button type="button" onClick={() => setShowConfirmPwd((p) => !p)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}>
                      {showConfirmPwd ? <EyeOff size={17} color="#6b7ba4" /> : <Eye size={17} color="#6b7ba4" />}
                    </button>
                  } />
                  {registerForm.password && <PasswordStrength password={registerForm.password} />}
                  {registerError && <ErrorMsg msg={registerError} />}
                  <div style={{ marginBottom: "22px" }} />
                  <SubmitButton label={submitting ? "注册中…" : "立即注册"} disabled={submitting} />
                  <p style={{ textAlign: "center", fontSize: "0.78rem", color: "#6b7ba4", marginTop: "16px" }}>
                    已有账号？{" "}
                    <button type="button" onClick={() => setTab("login")} style={{ color: "#3b5bdb", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                      立即登录 <ChevronRight size={12} style={{ display: "inline", verticalAlign: "middle" }} />
                    </button>
                  </p>
                </>
              )}
            </motion.form>
          )}
        </AnimatePresence>

        <div style={{ position: "absolute", bottom: "20px", left: 0, right: 0, textAlign: "center", color: "#c0c8dc", fontSize: "0.7rem" }}>
          © 2026 智行 · 武汉市公共交通集团
        </div>
      </div>
    </div>
  );
}

function InputField({ icon, label, type, placeholder, value, onChange, suffix }: { icon: React.ReactNode; label: string; type: string; placeholder: string; value: string; onChange: (v: string) => void; suffix?: React.ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom: "16px" }}>
      <label style={{ display: "block", marginBottom: "6px", color: "#1a2b5e", fontSize: "0.85rem", fontWeight: 500 }}>{label}</label>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 14px", borderRadius: "10px", border: `1.5px solid ${focused ? "#1a2b5e" : "rgba(26,43,94,0.15)"}`, background: "#f7f9ff", transition: "border-color 0.2s, box-shadow 0.2s", boxShadow: focused ? "0 0 0 3px rgba(26,43,94,0.08)" : "none", height: "46px" }}>
        {icon}
        <input type={type} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ flex: 1, border: "none", background: "transparent", outline: "none", color: "#1a2b5e", fontSize: "0.88rem" }} />
        {suffix}
      </div>
    </div>
  );
}

function PasswordStrength({ password }: { password: string }) {
  let strength = 0;
  if (password.length >= 6) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;
  const levels = ["弱", "一般", "较强", "强"];
  const colors = ["#ef4444", "#f59e0b", "#3b82f6", "#10b981"];
  const idx = Math.max(0, strength - 1);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "-6px", marginBottom: "10px" }}>
      <div style={{ display: "flex", gap: "4px", flex: 1 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ flex: 1, height: "4px", borderRadius: "2px", background: i < strength ? colors[idx] : "#e8edfa", transition: "background 0.3s" }} />
        ))}
      </div>
      <span style={{ fontSize: "0.72rem", color: colors[idx], fontWeight: 500 }}>密码强度：{levels[idx]}</span>
    </div>
  );
}

function ErrorMsg({ msg }: { msg: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} style={{ background: "#fff1f2", border: "1px solid #fecaca", borderRadius: "8px", padding: "8px 12px", color: "#ef4444", fontSize: "0.8rem", marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
      ⚠ {msg}
    </motion.div>
  );
}

function SubmitButton({ label, disabled }: { label: string; disabled?: boolean }) {
  return (
    <button type="submit" disabled={disabled} style={{ width: "100%", padding: "13px 0", borderRadius: "10px", border: "none", background: disabled ? "#94a3b8" : "linear-gradient(135deg, #1a2b5e 0%, #2d4fad 100%)", color: "white", fontSize: "0.95rem", fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", letterSpacing: "0.08em", boxShadow: "0 4px 16px rgba(26,43,94,0.25)" }}>
      {label}
    </button>
  );
}
