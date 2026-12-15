// Browser side of the private database: sign-in, accounts and leads.
// Everything goes through the /api functions, which check the signed-in account.
import type { Lead } from "./lead-import";
import type { Order } from "./rules";

export type Account = { id: number; username: string; displayName: string; role: string };
export type ServerLead = { id: number; name: string; place: string; phone: string; address: string; pack: string; score: number; area: string; status: string; assignedTo: number | null };
export type SessionState = { configured: false } | { configured: true; needsSetup: boolean; user: Account | null };

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}

/**
 * Asks the server whether the database is connected and who is signed in.
 * Demo mode only when there is no server at all; a server error throws, so the demo accounts never unlock by accident.
 */
export async function getSession(): Promise<SessionState> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (response.status === 404) return { configured: false };
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error("Can’t reach the server. Refresh to try again.");
  return data as SessionState;
}

export const signIn = (username: string, password: string) => call<{ user: Account }>("/api/session", "POST", { username, password });
export const signOutLive = () => call("/api/session", "DELETE").catch(() => undefined);
export const createOwner = (details: { code: string; displayName: string; username: string; password: string }) => call<{ user: Account }>("/api/setup", "POST", details);

export const listAccounts = () => call<{ users: Account[] }>("/api/users").then((data) => data.users);
export const addAccount = (details: { displayName: string; username: string; role: string; password: string }) => call<{ user: Account }>("/api/users", "POST", details);
export const resetPassword = (id: number, password: string) => call("/api/users", "PATCH", { id, password });
export const removeAccount = (id: number) => call("/api/users", "DELETE", { id });

export const listLeads = () => call<{ leads: ServerLead[] }>("/api/leads").then((data) => data.leads);
export const assignLeadsLive = (userId: number, count: number, area: string) => call<{ assigned: number }>("/api/leads", "PATCH", { userId, count, area });

/** Sends leads to the database in batches. Returns how many were new, updated, and left out as the field team's or already sold. */
export async function uploadLeads(leads: Lead[], onProgress?: (done: number) => void) {
  let added = 0;
  let updated = 0;
  const skipped = { field: 0, sold: 0 };
  for (let start = 0; start < leads.length; start += 1000) {
    const batch = leads.slice(start, start + 1000);
    const result = await call<{ added: number; updated: number; skipped?: { field: number; sold: number } }>("/api/leads", "POST", { leads: batch });
    added += result.added;
    updated += result.updated;
    skipped.field += result.skipped?.field ?? 0;
    skipped.sold += result.skipped?.sold ?? 0;
    onProgress?.(start + batch.length);
  }
  return { added, updated, skipped };
}

export const toLead = (lead: ServerLead): Lead => ({ name: lead.name, place: lead.place, phone: lead.phone, address: lead.address, pack: lead.pack, score: lead.score, status: lead.status, time: "", area: lead.area });

export type Activity = {
  outcomes: { leadId: number; value: string; at: number }[];
  called: { leadId: number; at: number }[];
  dials: Record<string, number>;
  appointments: { leadId: number; date: string; time: string }[];
  orders: (Omit<Order, "leadIndex"> & { leadId: number | null })[];
  teams: { id: string; name: string; reps: string[] }[] | null;
};

/** Calls, outcomes, appointments, orders and teams saved in the database. Dial counts start at local midnight. */
export const loadActivity = () => {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  return call<Activity>(`/api/activity?since=${midnight.getTime()}`);
};
export const saveActivity = (kind: "outcomes" | "called" | "dials" | "appointments" | "orders" | "teams", items: unknown[]) => call<{ saved: number }>("/api/activity", "POST", { kind, items });
