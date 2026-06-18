import { useEffect, useRef, useState } from "react";
import {
  Navigation,
  MapPin,
  Zap,
  RefreshCw,
  Footprints,
  DollarSign,
  Send,
  Bot,
  User,
  Sparkles,
  Bus,
  ArrowRight,
} from "lucide-react";
import {
  fetchLlmStatus,
  notifyTripHistoryUpdated,
  tripAdvise,
  tripChat,
  type ChatMessage,
  type TripRouteData,
} from "../api/client";
import { SectionTitle } from "./DataOverview";

type Pref = "fastest" | "fewest_transfers" | "least_walk" | "cheapest";

type UiMessage = ChatMessage & {
  id: string;
  route?: TripRouteData | null;
  source?: string;
};

const PREF_TO_API: Record<Pref, string> = {
  fastest: "time_shortest",
  fewest_transfers: "few_transfers",
  least_walk: "less_walking",
  cheapest: "lowest_fare",
};

const PREF_LABELS: Record<Pref, string> = {
  fastest: "最快",
  fewest_transfers: "少换乘",
  least_walk: "少步行",
  cheapest: "便宜",
};

const PREF_OPTIONS: { key: Pref; icon: React.ReactNode; label: string; color: string }[] = [
  { key: "fastest", icon: <Zap size={15} />, label: "最快", color: "#3b82f6" },
  { key: "fewest_transfers", icon: <RefreshCw size={15} />, label: "少换乘", color: "#10b981" },
  { key: "least_walk", icon: <Footprints size={15} />, label: "少步行", color: "#f59e0b" },
  { key: "cheapest", icon: <DollarSign size={15} />, label: "便宜", color: "#8b5cf6" },
];

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatRouteCard(route: TripRouteData): string {
  const lines = (route.segments ?? [])
    .filter((s) => s.type && s.type !== "walking")
    .map((s) => s.line || s.desc)
    .filter(Boolean)
    .join(" → ");
  return [
    `📍 ${route.origin} → ${route.destination}`,
    `⏱ 约 ${route.duration_minutes} 分钟 · 换乘 ${route.transfer_count} 次 · 步行 ${route.walking_distance_m} 米`,
    `💰 参考票价 ${route.fare}`,
    lines ? `🚌 ${lines}` : route.route_summary ? `🚌 ${route.route_summary}` : "",
  ].filter(Boolean).join("\n");
}

export function TripAdvisor() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pref, setPref] = useState<Pref>("fastest");
  const [loading, setLoading] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: uid(),
      role: "assistant",
      content: "你好，我是智行 AI 出行助手（DeepSeek）。请填写起终点并选择偏好，我会为你规划路线并给出建议；你也可以在下方继续追问。",
    },
  ]);
  const [lastRoute, setLastRoute] = useState<TripRouteData | null>(null);
  const [llmModel, setLlmModel] = useState<string | null>(null);
  const [llmEnabled, setLlmEnabled] = useState(false);
  const [error, setError] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchLlmStatus().then((res) => {
      if (res.code === 0 && res.data) {
        setLlmEnabled(res.data.enabled);
        setLlmModel(res.data.model);
      }
    });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendChat(userText: string, route: TripRouteData | null, saveLog = false) {
    const history: ChatMessage[] = [
      ...messages.filter((m) => m.role === "user" || m.role === "assistant").map(({ role, content }) => ({ role, content })),
      { role: "user", content: userText },
    ];

    const res = await tripChat({
      messages: history,
      route,
      origin: from.trim(),
      destination: to.trim(),
      preference: PREF_TO_API[pref],
      save_log: saveLog,
    });

    if (res.code !== 0 || !res.data) {
      throw new Error(res.message || "对话请求失败");
    }

    if (res.data.log_id) {
      notifyTripHistoryUpdated();
    }

    return {
      content: res.data.reply,
      source: res.data.advice_source,
    };
  }

  async function handleQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!from.trim() || !to.trim()) {
      setError("请填写起点和终点");
      return;
    }
    setError("");
    setLoading(true);

    const userText = `我想从「${from.trim()}」到「${to.trim()}」，出行偏好：${PREF_LABELS[pref]}。请帮我规划并给出建议。`;
    setMessages((prev) => [...prev, { id: uid(), role: "user", content: userText }]);

    try {
      const res = await tripAdvise({
        origin: from.trim(),
        destination: to.trim(),
        preference: PREF_TO_API[pref],
      });

      if (res.code !== 0 || !res.data) {
        try {
          const chat = await sendChat(
            `${userText}\n（路线规划服务暂不可用：${res.message || "请配置 AMAP_KEY"}，请仅根据武汉公交常识给出建议。）`,
            null,
            true,
          );
          setMessages((prev) => [
            ...prev,
            { id: uid(), role: "assistant", content: chat.content, source: chat.source },
          ]);
        } catch (err) {
          setError(err instanceof Error ? err.message : "请求失败");
          setMessages((prev) => [
            ...prev,
            {
              id: uid(),
              role: "assistant",
              content: res.message || "规划失败，请检查 AMAP_KEY 配置或稍后重试。",
            },
          ]);
        }
        return;
      }

      const route = res.data;
      setLastRoute(route);

      const routeSummary = formatRouteCard(route);
      const adviceText = route.advice?.trim()
        ? route.advice
        : "已生成路线方案，如需更多说明请在下方继续提问。";

      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: "assistant",
          content: `${routeSummary}\n\n---\n\n${adviceText}`,
          route,
          source: route.advice_source,
        },
      ]);
      if (route.log_id != null || route.advice) {
        notifyTripHistoryUpdated();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleChatSend(e: React.FormEvent) {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || loading) return;

    setChatInput("");
    setError("");
    setLoading(true);
    setMessages((prev) => [...prev, { id: uid(), role: "user", content: text }]);

    try {
      const chat = await sendChat(text, lastRoute);
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "assistant", content: chat.content, source: chat.source },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "发送失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <SectionTitle title="出行建议" subtitle="AI 对话式路线规划 · Powered by DeepSeek" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 360px) 1fr", gap: "16px", alignItems: "stretch" }}>
        {/* 左侧：起终点表单 */}
        <div style={{ background: "white", borderRadius: "14px", padding: "20px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)" }}>
          <form onSubmit={handleQuery}>
            <LocationInput icon={<Navigation size={16} color="#3b82f6" />} placeholder="起点，如：光谷广场" value={from} onChange={setFrom} label="起点" />
            <LocationInput icon={<MapPin size={16} color="#ef4444" />} placeholder="终点，如：武汉大学" value={to} onChange={setTo} label="终点" />

            <div style={{ marginBottom: "14px" }}>
              <div style={{ fontSize: "0.8rem", color: "#1a2b5e", fontWeight: 500, marginBottom: "8px" }}>出行偏好</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {PREF_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPref(opt.key)}
                    style={{ display: "flex", alignItems: "center", gap: "6px", padding: "7px 12px", borderRadius: "8px", border: `1.5px solid ${pref === opt.key ? opt.color : "rgba(26,43,94,0.12)"}`, background: pref === opt.key ? `${opt.color}12` : "transparent", color: pref === opt.key ? opt.color : "#6b7ba4", fontSize: "0.82rem", fontWeight: pref === opt.key ? 600 : 400, cursor: "pointer" }}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {error && <div style={{ color: "#ef4444", fontSize: "0.8rem", marginBottom: "10px" }}>⚠ {error}</div>}

            <button
              type="submit"
              disabled={loading}
              style={{ width: "100%", padding: "11px", borderRadius: "9px", border: "none", background: loading ? "#e8edfa" : "linear-gradient(135deg, #1a2b5e 0%, #2d4fad 100%)", color: loading ? "#6b7ba4" : "white", fontSize: "0.9rem", fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }}
            >
              {loading ? "规划中…" : "开始规划"}
            </button>
          </form>
        </div>

        {/* 右侧：对话区 */}
        <div style={{ background: "white", borderRadius: "14px", border: "1px solid rgba(26,43,94,0.07)", boxShadow: "0 2px 12px rgba(26,43,94,0.05)", display: "flex", flexDirection: "column", minHeight: "420px", overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(26,43,94,0.07)", display: "flex", alignItems: "center", gap: "10px", background: "#f7f9ff" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg,#1a2b5e,#3b5bdb)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sparkles size={18} color="white" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#1a2b5e" }}>智行 AI 助手</div>
              <div style={{ fontSize: "0.72rem", color: "#6b7ba4" }}>
                {llmEnabled ? (llmModel ?? "DeepSeek 已就绪") : "大模型未配置，将使用规则回复"}
              </div>
            </div>
            <span style={{ fontSize: "0.68rem", padding: "3px 10px", borderRadius: "20px", background: llmEnabled ? "#ecfdf5" : "#fffbeb", color: llmEnabled ? "#10b981" : "#f59e0b", fontWeight: 600 }}>
              {llmEnabled ? "在线" : "离线"}
            </span>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "14px", background: "#fafbff" }}>
            {messages.map((msg) => (
              <ChatBubble key={msg.id} message={msg} />
            ))}
            {loading && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#6b7ba4", fontSize: "0.82rem" }}>
                <span style={{ display: "inline-block", width: "14px", height: "14px", border: "2px solid #6b7ba4", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                AI 正在思考…
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSend} style={{ padding: "12px 16px", borderTop: "1px solid rgba(26,43,94,0.07)", display: "flex", gap: "10px", background: "white" }}>
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="继续提问，如：有没有更少步行的方案？雨天需要注意什么？"
              disabled={loading}
              style={{ flex: 1, padding: "10px 14px", borderRadius: "10px", border: "1.5px solid rgba(26,43,94,0.12)", outline: "none", fontSize: "0.88rem", background: "#f7f9ff" }}
            />
            <button
              type="submit"
              disabled={loading || !chatInput.trim()}
              style={{ width: "44px", height: "44px", borderRadius: "10px", border: "none", background: loading || !chatInput.trim() ? "#e8edfa" : "linear-gradient(135deg,#1a2b5e,#2d4fad)", color: "white", cursor: loading || !chatInput.trim() ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </section>
  );
}

function ChatBubble({ message }: { message: UiMessage }) {
  const isUser = message.role === "user";
  return (
    <div style={{ display: "flex", gap: "10px", flexDirection: isUser ? "row-reverse" : "row", alignItems: "flex-start" }}>
      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: isUser ? "linear-gradient(135deg,#10b981,#059669)" : "linear-gradient(135deg,#1a2b5e,#2d4fad)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {isUser ? <User size={16} color="white" /> : <Bot size={16} color="white" />}
      </div>
      <div style={{ maxWidth: "85%", display: "flex", flexDirection: "column", gap: "6px", alignItems: isUser ? "flex-end" : "flex-start" }}>
        {!isUser && message.source && (
          <span style={{ fontSize: "0.65rem", color: message.source === "llm" ? "#3b5bdb" : "#6b7ba4", fontWeight: 500 }}>
            {message.source === "llm" ? "DeepSeek 生成" : "规则建议"}
          </span>
        )}
        <div style={{ padding: "12px 14px", borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: isUser ? "linear-gradient(135deg,#1a2b5e,#2d4fad)" : "white", color: isUser ? "white" : "#1a2b5e", fontSize: "0.88rem", lineHeight: 1.65, whiteSpace: "pre-wrap", border: isUser ? "none" : "1px solid rgba(26,43,94,0.08)", boxShadow: isUser ? "none" : "0 2px 8px rgba(26,43,94,0.04)" }}>
          {message.content}
        </div>
        {message.route && (
          <RouteSteps route={message.route} />
        )}
      </div>
    </div>
  );
}

function RouteSteps({ route }: { route: TripRouteData }) {
  const steps = (route.segments ?? []).filter((s) => s.type && s.type !== "walking");
  if (steps.length === 0) return null;
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
      {steps.map((step, i) => {
        const [from = "", to = ""] = (step.via ?? "").split(" → ").map((x) => x.trim());
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", background: "#f0f4ff", borderRadius: "8px", fontSize: "0.78rem" }}>
            <Bus size={14} color="#3b82f6" />
            <span style={{ fontWeight: 600, color: "#3b82f6" }}>{step.line}</span>
            {from && (
              <>
                <span style={{ color: "#6b7ba4" }}>{from}</span>
                <ArrowRight size={12} color="#6b7ba4" />
                <span style={{ color: "#6b7ba4" }}>{to}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LocationInput({ icon, placeholder, value, onChange, label }: { icon: React.ReactNode; placeholder: string; value: string; onChange: (v: string) => void; label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom: "14px" }}>
      <div style={{ fontSize: "0.8rem", color: "#1a2b5e", fontWeight: 500, marginBottom: "6px" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "0 12px", height: "42px", borderRadius: "9px", border: `1.5px solid ${focused ? "#1a2b5e" : "rgba(26,43,94,0.15)"}`, background: "#f7f9ff", boxShadow: focused ? "0 0 0 3px rgba(26,43,94,0.07)" : "none" }}>
        {icon}
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ flex: 1, border: "none", background: "transparent", outline: "none", color: "#1a2b5e", fontSize: "0.875rem" }}
        />
      </div>
    </div>
  );
}
