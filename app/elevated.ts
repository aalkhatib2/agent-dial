// Sends each sale to ELEVATED, which keeps one sales record for the field team
// (ELEVATED) and the virtual team (AGENT Dial). The browser posts to this app's
// own /api/orders (api/orders.js), which checks the rep is signed in, adds the
// shared secret and passes it on under the rep's account name; the secret never
// reaches the browser. ELEVATED puts the sale on its "Virtual orders" review
// tab, and the office approves it before it is paid.

import type { ElevatedState, MobileSale } from "./rules";

export type ElevatedOrder = {
  submissionId: string;
  soldAt: string;
  rep: string;
  customer: { name: string; address: string; phone: string };
  product: "internet" | "mobile";
  internet?: { gigs: number; addOns: string[] };
  mobile?: MobileSale;
  installDate: string;
  orderNumber: string;
};

type Sale = { packageName: string; wifi: boolean; security: boolean; installDate: string; orderNumber: string; mobile?: MobileSale };
type Customer = { name: string; address: string; phone: string };

export const newSubmissionId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ag-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** The order as ELEVATED reads it: add-ons by the names COP uses, gigs as a number. */
export function elevatedOrder(sale: Sale, customer: Customer, rep: string, submissionId: string, soldAt = new Date()): ElevatedOrder {
  const base = {
    submissionId, soldAt: soldAt.toISOString(), rep,
    customer: { name: customer.name, address: customer.address, phone: customer.phone },
    installDate: sale.installDate, orderNumber: sale.orderNumber.trim(),
  };
  if (sale.mobile) return { ...base, product: "mobile", mobile: sale.mobile };
  const addOns = [sale.wifi && "Whole-Home Wi-Fi", sale.security && "Wi-Fi Security"].filter((name): name is string => Boolean(name));
  return { ...base, product: "internet", internet: { gigs: Number.parseInt(sale.packageName, 10), addOns } };
}

/** What the rep is told after each send. */
export const elevatedMessage: Record<Exclude<ElevatedState, "sending">, string> = {
  sent: "sent to ELEVATED for review",
  "not connected": "saved here only: ELEVATED is not connected yet",
  failed: "saved here, but ELEVATED did not get it. Tell your owner",
};

/** Short label shown on each order: where it stands with ELEVATED. */
export const elevatedLabel = (state?: ElevatedState) =>
  state === "sent" ? "In ELEVATED review" : state === "sending" ? "Sending to ELEVATED" : state === "failed" ? "Not in ELEVATED" : state === "not connected" ? "ELEVATED not connected" : "";

export async function sendToElevated(order: ElevatedOrder): Promise<{ state: Exclude<ElevatedState, "sending">; problems?: string[] }> {
  try {
    const res = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; connected?: boolean; problems?: string[] };
    if (data.connected === false) return { state: "not connected" };
    return data.ok ? { state: "sent" } : { state: "failed", problems: data.problems };
  } catch {
    return { state: "failed" };
  }
}
