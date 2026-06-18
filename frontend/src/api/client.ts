export type ApiResponse<T = unknown> = {
  code: number;
  message: string;
  data: T | null;
};

export type AuthUser = {
  id: number;
  username: string;
  role: string;
};

export type DashboardStats = {
  line_count: number;
  station_count: number;
  city_count: number;
  avg_station_count: number;
  max_station_count: number;
  cities: { city: string; line_count: number }[];
  price_distribution: { category: string; line_count: number }[];
  longest_lines: { line_id: number; line_name: string; city: string; station_count: number }[];
};

export type DashboardModule = {
  id: string;
  name: string;
  desc: string;
  path: string;
};

export type DashboardData = {
  user: AuthUser | null;
  stats: DashboardStats;
  recent_trips: TripLogItem[];
  services: { llm_enabled: boolean; amap_required_for_trip: boolean };
  modules: DashboardModule[];
};

export type SearchLine = {
  line_id: number;
  line_name: string;
  total_price: string;
  city: string;
  station_count: number;
};

export type SearchStation = {
  station_id: number;
  station_name: string;
  line_name: string;
  city: string;
};

export type SearchResult = {
  keyword: string;
  lines: SearchLine[];
  stations: SearchStation[];
};

export type TripPreference = {
  value: string;
  label: string;
};

export type TripLogItem = {
  id: number;
  origin: string;
  destination: string;
  preference: string;
  duration_min: number | null;
  transfer_count: number | null;
  fare: string | null;
  create_time: string;
};

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    ...options,
  });
  return res.json() as Promise<ApiResponse<T>>;
}

export function login(username: string, password: string) {
  return request<AuthUser>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function register(username: string, password: string, password_confirm: string) {
  return request<AuthUser>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password, password_confirm }),
  });
}

export function fetchMe() {
  return request<AuthUser>("/api/auth/me");
}

export function fetchDashboard() {
  return request<DashboardData>("/api/dashboard");
}

export function searchAll(q: string, limit = 8) {
  return request<SearchResult>(`/api/search?q=${encodeURIComponent(q)}&limit=${limit}`);
}

export type CityItem = { city: string; line_count: number };

export type BusLineItem = {
  line_id: number;
  line_name: string;
  total_price: string | null;
  city: string | null;
  category: string | null;
  station_count: number;
  create_time?: string;
};

export type BusStationItem = {
  station_id: number;
  line_id: number;
  station_name: string;
  station_order: number;
  station_coord: string | null;
  city: string | null;
  line_name?: string;
  total_price?: string | null;
};

export type PagedResult<T> = {
  total: number;
  page: number;
  page_size: number;
  items: T[];
};

export function fetchCities() {
  return request<CityItem[]>("/api/cities");
}

export function fetchLines(params: { page?: number; page_size?: number; keyword?: string; city?: string }) {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.page_size) q.set("page_size", String(params.page_size));
  if (params.keyword) q.set("keyword", params.keyword);
  if (params.city) q.set("city", params.city);
  return request<PagedResult<BusLineItem>>(`/api/lines?${q.toString()}`);
}

export function fetchStations(params: { page?: number; page_size?: number; keyword?: string; city?: string; line_id?: number }) {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.page_size) q.set("page_size", String(params.page_size));
  if (params.keyword) q.set("keyword", params.keyword);
  if (params.city) q.set("city", params.city);
  if (params.line_id) q.set("line_id", String(params.line_id));
  return request<PagedResult<BusStationItem>>(`/api/stations?${q.toString()}`);
}

export function fetchLineStations(lineId: number) {
  return request<{ line_id: number; line_name: string; station_count: number; stations: BusStationItem[] }>(
    `/api/lines/${lineId}/stations`,
  );
}

export function fetchTripPreferences() {
  return request<TripPreference[]>("/api/trip/preferences");
}

export type TripSegment = {
  type?: string;
  line?: string;
  via?: string;
  desc?: string;
};

export type TripRouteData = {
  origin: string;
  destination: string;
  preference: string;
  duration_minutes: number;
  transfer_count: number;
  walking_distance_m: number;
  fare: string;
  route_summary: string;
  segments: TripSegment[];
  advice?: string;
  advice_source?: string;
  llm_error?: string;
  log_id?: number | null;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type LlmStatus = {
  enabled: boolean;
  model: string | null;
  api_base: string | null;
};

export type TripChatReply = {
  reply: string;
  advice_source: string;
  llm_enabled?: boolean;
  model?: string;
  log_id?: number | null;
};

export function notifyTripHistoryUpdated() {
  window.dispatchEvent(new CustomEvent("trip-history-updated"));
}

export function fetchLlmStatus() {
  return request<LlmStatus>("/api/trip/llm/status");
}

export function tripChat(body: {
  messages: ChatMessage[];
  route?: TripRouteData | null;
  origin?: string;
  destination?: string;
  preference?: string;
  save_log?: boolean;
}) {
  return request<TripChatReply>("/api/trip/chat", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function tripAdvise(body: {
  origin: string;
  destination: string;
  preference: string;
  extra_context?: string;
  use_llm?: boolean;
  save_log?: boolean;
}) {
  return request<TripRouteData>("/api/trip/advise", {
    method: "POST",
    body: JSON.stringify({ use_llm: true, save_log: true, ...body }),
  });
}

export function tripLlmAdvice(body: {
  origin: string;
  destination: string;
  preference: string;
  extra_context?: string;
}) {
  return request<{ advice: string; advice_source: string; route_summary?: string }>(
    "/api/trip/advise",
    {
      method: "POST",
      body: JSON.stringify({ ...body, use_llm: true, save_log: true }),
    },
  );
}

export function fetchTripHistory(mine = true, pageSize = 5) {
  const q = mine ? `?mine=1&page_size=${pageSize}` : `?page_size=${pageSize}`;
  return request<{ items: TripLogItem[]; total: number }>(`/api/trip/history${q}`);
}

export function saveUser(user: AuthUser) {
  sessionStorage.setItem("zhixing_user", JSON.stringify(user));
}

export function loadUser(): AuthUser | null {
  const raw = sessionStorage.getItem("zhixing_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function clearUser() {
  sessionStorage.removeItem("zhixing_user");
}

export async function logout() {
  await request<null>("/api/auth/logout", { method: "POST" });
  clearUser();
}
