// Works out what changed since the last save and sends only that to the database.
import { saveActivity } from "./live-api";
import type { Order } from "./rules";

/** What the database already has, keyed the way the page keeps it (by lead position). */
export type Synced = { outcomes: Record<string, string>; called: Set<number>; dials: number; appointments: Set<string>; orders: Record<string, string>; teams: string };

type PageState = {
  leadIds: number[];
  leadOutcomes: Record<number, { value: string; at: number }>;
  calledLeadIndexes: number[];
  callsMade: Record<string, number>;
  appointments: { leadIndex: number; date: string; time: string }[];
  submittedOrders: Order[];
  managedTeams: { id: string; name: string; reps: string[] }[];
  accountName: string;
  assignedRole: string;
};

export function pushChanges(state: Synced, page: PageState, fail: (error: unknown) => void) {
  const idOf = (index: number) => page.leadIds[index];
  const outcomes = Object.entries(page.leadOutcomes).filter(([index, item]) => state.outcomes[index] !== `${item.value}|${item.at}` && idOf(Number(index)) !== undefined);
  for (const [index, item] of outcomes) state.outcomes[index] = `${item.value}|${item.at}`;
  if (outcomes.length) saveActivity("outcomes", outcomes.map(([index, item]) => ({ leadId: idOf(Number(index)), value: item.value, at: item.at }))).catch(fail);

  const called = page.calledLeadIndexes.filter((index) => !state.called.has(index) && idOf(index) !== undefined);
  for (const index of called) state.called.add(index);
  if (called.length) saveActivity("called", called.map((index) => ({ leadId: idOf(index), at: Date.now() }))).catch(fail);

  const dials = page.callsMade[page.accountName] ?? 0;
  if (dials > state.dials) saveActivity("dials", [{ count: dials - state.dials }]).catch(fail);
  state.dials = Math.max(state.dials, dials);

  const key = (item: { leadIndex: number; date: string; time: string }) => `${item.leadIndex}|${item.date}|${item.time}`;
  const booked = page.appointments.filter((item) => !state.appointments.has(key(item)) && idOf(item.leadIndex) !== undefined);
  for (const item of booked) state.appointments.add(key(item));
  if (booked.length) saveActivity("appointments", booked.map((item) => ({ leadId: idOf(item.leadIndex), date: item.date, time: item.time }))).catch(fail);

  const mayChange = (order: Order) => page.assignedRole === "Owner" || page.assignedRole === "Sales Team Leader" || order.rep === page.accountName;
  const orders = page.submittedOrders.filter((order) => mayChange(order) && state.orders[order.id] !== JSON.stringify(order));
  for (const order of orders) state.orders[order.id] = JSON.stringify(order);
  if (orders.length) saveActivity("orders", orders.map(({ leadIndex, ...order }) => ({ ...order, leadId: idOf(leadIndex) ?? null }))).catch(fail);

  if (page.assignedRole === "Owner" && JSON.stringify(page.managedTeams) !== state.teams) {
    state.teams = JSON.stringify(page.managedTeams);
    saveActivity("teams", page.managedTeams).catch(fail);
  }
}
