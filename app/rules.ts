// Pay and date rules shared by the computer view and the phone view,
// so the same order always shows the same numbers on both.

export const DAILY_DIAL_TARGET = 120;

export const orderStatuses = ["Pending Install", "Installed", "Missed Installation", "Canceled"] as const;

// A Verizon Mobile sale: how many lines of each kind, the plan, and the extras.
export const mobilePlans = ["Welcome", "Simplicity", "Plus", "Ultimate"] as const;
export type MobileSale = { newLines: number; byodLines: number; plan: (typeof mobilePlans)[number]; protectLines: number; autopay: boolean };
export const mobileLines = (mobile: MobileSale) => mobile.newLines + mobile.byodLines;
export const mobilePackage = (mobile: MobileSale) => `Verizon Mobile (${mobileLines(mobile)} line${mobileLines(mobile) === 1 ? "" : "s"})`;

/** Where the order stands with ELEVATED, which keeps the one sales record for both teams. */
export type ElevatedState = "sending" | "sent" | "not connected" | "failed";

export type Order = {
  leadIndex: number;
  customer: string;
  id: string;
  packageName: string;
  wifi: boolean;
  security: boolean;
  rep: string;
  status: (typeof orderStatuses)[number];
  /** Short label such as "Oct 12". */
  install: string;
  /** Install day as YYYY-MM-DD. */
  installDate: string;
  submittedAt: number;
  statusChangedAt?: number;
  /** Set on Verizon Mobile sales; fiber sales leave it out. */
  mobile?: MobileSale;
  /** Sent with the order so ELEVATED can tell a resend from a new sale. */
  submissionId?: string;
  elevated?: ElevatedState;
};

type Sale = Pick<Order, "packageName" | "wifi" | "rep"> & Partial<Pick<Order, "status" | "mobile">>;
const unpaid = (sale: Sale) => sale.status === "Missed Installation" || sale.status === "Canceled";

// What the seller is paid. Whole Home Wi-Fi never adds to a rep's or leader's pay.
export const repPayGrid: Record<string, number> = { "1 Gig": 150, "2 Gig": 200, "5 Gig": 250, "7 Gig": 300 };
const teamLeaderDealPay = 300;
export const teamLeaders = ["Marcus Lee", "Jordan Blake", "Casey Rivers"];
// Verizon Mobile is paid per line at ELEVATED's rates, the same for field and
// virtual reps: $125 a new line, $50 a bring-your-own-device line. The office
// gets $270 a line, a plan kicker per line, and $30 per Mobile Protect line.
export const mobileRepPay = { new: 125, byod: 50 };
const mobileStack = { line: 270, protect: 30, plan: { Welcome: 10, Simplicity: 10, Plus: 45, Ultimate: 45 } };
const mobileSellerPay = (m: MobileSale) => m.newLines * mobileRepPay.new + m.byodLines * mobileRepPay.byod;
const mobileStackPay = (m: MobileSale) => mobileLines(m) * (mobileStack.line + mobileStack.plan[m.plan]) + m.protectLines * mobileStack.protect;
export const sellerPayout = (order: Sale) => unpaid(order) ? 0 : order.mobile ? mobileSellerPay(order.mobile) : teamLeaders.includes(order.rep) ? teamLeaderDealPay : repPayGrid[order.packageName] ?? 0;
// The full stack AGENT receives. Whole Home Wi-Fi is owner-only, so it is added here.
const stackGrid: Record<string, number> = { "1 Gig": 500, "2 Gig": 525, "5 Gig": 550, "7 Gig": 575 };
export const ownerWifiPay = 45;
export const stackPayout = (order: Sale) => unpaid(order) ? 0 : order.mobile ? mobileStackPay(order.mobile) : (stackGrid[order.packageName] ?? 0) + (order.wifi ? ownerWifiPay : 0);
export const orderProfit = (order: Sale) => stackPayout(order) - sellerPayout(order);
export const formatMoney = (amount: number) => `$${amount.toLocaleString("en-US")}`;

// Days are kept as local YYYY-MM-DD text. toISOString() would switch to
// tomorrow's date in the evening for anyone west of London.
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const fromKey = (key: string) => new Date(`${key}T12:00:00`);

export const addDays = (key: string, days: number) => {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};

export const todayKey = () => dayKey(new Date());

/** Weeks run Monday to Sunday. */
export const weekStart = (key: string) => addDays(key, -((fromKey(key).getDay() + 6) % 7));

/** An order belongs to the week it was submitted in. */
export const orderWeek = (order: Order) => weekStart(dayKey(new Date(order.submittedAt)));

export const shortDay = (key: string) => fromKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const weekLabel = (start: string) => `${shortDay(start)} – ${shortDay(addDays(start, 6))}`;

/** "16:15" becomes "4:15 PM". */
export const clock = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
};

export const overrideRate = 25;

export function teamCompensation(reps: string[], leader: string, orders: Order[]) {
  const rows = reps.map((name) => {
    const completed = orders.filter((order) => order.rep === name && order.status === "Installed");
    const payout = completed.reduce((sum, order) => sum + sellerPayout(order), 0);
    const override = name === leader ? 0 : completed.length * overrideRate;
    return { name, installCount: completed.length, payout, override };
  });
  return {
    rows,
    installs: rows.reduce((sum, row) => sum + row.installCount, 0),
    leaderInstalls: rows.find((row) => row.name === leader)?.installCount ?? 0,
    compensationTotal: rows.reduce((sum, row) => sum + row.payout, 0),
    overrideTotal: rows.reduce((sum, row) => sum + row.override, 0),
  };
}
