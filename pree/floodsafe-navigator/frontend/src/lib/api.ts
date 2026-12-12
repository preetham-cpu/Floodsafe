import { BootstrapSchema, HazardSchema, RouteSchema, SessionStatusSchema, ShelterSchema, SosSchema, VolunteerSchema, VerificationStatusSchema, type Bootstrap, type RouteResult } from "./schemas";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export async function request<T>(path: string, schema: { parse(value: unknown): T }, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${await response.text()}`);
  return schema.parse(await response.json());
}
export const getBootstrap = () => request("/api/bootstrap", BootstrapSchema);
export const getAdminSession = () => request("/api/auth/session", SessionStatusSchema);
export const loginAdmin = (password: string) => request("/api/auth/login", SessionStatusSchema, { method: "POST", body: JSON.stringify({ password }) });
export const logoutAdmin = () => request("/api/auth/logout", SessionStatusSchema, { method: "POST" });
export const sendHazard = (payload: Record<string, unknown>) => request("/api/hazards", HazardSchema, { method: "POST", body: JSON.stringify(payload) });
export const sendSos = (payload: Record<string, unknown>) => request("/api/sos", SosSchema, { method: "POST", body: JSON.stringify(payload) });
export const sendVolunteer = (payload: Record<string, unknown>) => request("/api/volunteers/tasks", VolunteerSchema, { method: "POST", body: JSON.stringify(payload) });
export const updateVolunteerStatus = (id: string, status: string) => request(`/api/volunteers/tasks/${id}/status`, VolunteerSchema, { method: "PATCH", body: JSON.stringify({ status }) });
export const updateSosStatus = (id: string, status: string) => request(`/api/sos/${id}/status?status=${encodeURIComponent(status)}`, SosSchema, { method: "PATCH" });
export const updateCapacity = (id: string, occupied: number) => request(`/api/shelters/${id}/capacity`, ShelterSchema, { method: "PATCH", body: JSON.stringify({ occupied }) });
export const verifyHazard = (id: string, verified: boolean) => request(`/api/hazards/${id}/verify`, HazardSchema, { method: "PATCH", body: JSON.stringify({ verified }) });
export const getRoute = (payload: Record<string, unknown>): Promise<RouteResult> =>
  request("/api/routing/route", RouteSchema, { method: "POST", body: JSON.stringify(payload) });
export const requestVerification = (phone: string) => request("/api/verify/request", VerificationStatusSchema, {
  method: "POST", body: JSON.stringify({ phone }),
});
export const confirmVerification = (phone: string, code: string) => request("/api/verify/confirm", VerificationStatusSchema, {
  method: "POST", body: JSON.stringify({ phone, code }),
});
