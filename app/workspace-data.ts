import type { Lead } from "./lead-import";
import { addDays, fromKey, shortDay, todayKey } from "./rules";
import type { MobileSale, Order } from "./rules";

// Sample data for demo mode, used when no private database is connected.
export const demoLeads: Lead[] = [
  { area: "Demo", name: "Avery Collins", place: "Atlanta, GA", phone: "(404) 555-0182", address: "1843 Juniper Street, Atlanta, GA 30303", pack: "Meta Hot Leads", score: 96, status: "Ready", time: "2m ago" },
  { area: "Demo", name: "Jordan Parker", place: "Marietta, GA", phone: "(678) 555-0127", address: "86 Maplewood Lane, Marietta, GA 30060", pack: "Fresh Drop", score: 91, status: "New", time: "7m ago" },
  { area: "Demo", name: "Sasha Brooks", place: "Decatur, GA", phone: "(470) 555-0176", address: "412 West Ponce Ave, Decatur, GA 30030", pack: "Public Leads", score: 84, status: "Follow up", time: "12m ago" },
  { area: "Demo", name: "Mila Ortiz", place: "Sandy Springs, GA", phone: "(770) 555-0191", address: "250 Lake Forest Drive, Sandy Springs, GA 30328", pack: "Meta Hot Leads", score: 93, status: "Ready", time: "18m ago" },
  { area: "Demo", name: "Morgan Reed", place: "Atlanta, GA", phone: "(404) 555-0164", address: "245 Pinehurst Drive, Atlanta, GA 30309", pack: "Appointment", score: 98, status: "Booked", time: "Today, 10:30 AM" },
  { area: "Demo", name: "Riley Chen", place: "Smyrna, GA", phone: "(770) 555-0138", address: "19 Atlanta Road, Smyrna, GA 30080", pack: "Fresh Drop", score: 89, status: "New", time: "25m ago" },
  { area: "Demo", name: "Devon Price", place: "Roswell, GA", phone: "(678) 555-0149", address: "731 Canton Street, Roswell, GA 30075", pack: "Public Leads", score: 82, status: "Ready", time: "31m ago" },
  { area: "Demo", name: "Harper Ellis", place: "Tucker, GA", phone: "(470) 555-0113", address: "58 Main Street, Tucker, GA 30084", pack: "Meta Hot Leads", score: 90, status: "Ready", time: "38m ago" },
  { area: "Demo", name: "Quinn Foster", place: "Dunwoody, GA", phone: "(404) 555-0155", address: "364 Mount Vernon Road, Dunwoody, GA 30338", pack: "Fresh Drop", score: 87, status: "New", time: "44m ago" },
  { area: "Demo", name: "Rowan Hayes", place: "Kennesaw, GA", phone: "(770) 555-0170", address: "92 Cherokee Street, Kennesaw, GA 30144", pack: "Public Leads", score: 80, status: "New", time: "52m ago" },
];

export const noLead: Lead = { name: "No leads yet", place: "", phone: "", address: "", pack: "No leads", score: 0, status: "", time: "", area: "" };

export const demoRepNames = ["Roniel", "Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen"];

export const allReps = ["Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen", "Jordan Blake", "Cameron Ross", "Taylor James", "Morgan Hill", "Casey Rivers", "Sam Carter", "Jamie Grant", "Drew Adams", "Roniel"];

export const newMobileSale: MobileSale = { newLines: 1, byodLines: 0, plan: "Simplicity", protectLines: 0, autopay: true };

// Sample activity for the demo login, so every page has figures to show: today's calls,
// outcomes and appointments, and a week of orders across the demo teams. Dates are
// relative to today. Demo orders aren't tied to a lead in the list (leadIndex -1).
type DemoOrder = [rep: string, customer: string, packageName: string, status: Order["status"], submittedDaysAgo: number, installInDays: number];
const demoOrders: DemoOrder[] = [
  ["Roniel", "Dana Whitfield", "2 Gig", "Installed", 6, -2],
  ["Roniel", "Omar Haddad", "5 Gig", "Installed", 5, -1],
  ["Roniel", "Priya Nair", "1 Gig", "Pending Install", 1, 0],
  ["Roniel", "Lena Fischer", "7 Gig", "Pending Install", 0, 3],
  ["Roniel", "Tomas Rivera", "2 Gig", "Missed Installation", 4, -1],
  ["Marcus Lee", "Grace Kim", "5 Gig", "Installed", 5, -2],
  ["Marcus Lee", "Ethan Cole", "2 Gig", "Installed", 3, -1],
  ["Marcus Lee", "Isabel Moreno", "7 Gig", "Pending Install", 1, 2],
  ["Marcus Lee", "Noah Brooks", "1 Gig", "Pending Install", 0, 4],
  ["Nia Hart", "Ava Thompson", "2 Gig", "Installed", 4, -1],
  ["Nia Hart", "Liam Patel", "1 Gig", "Pending Install", 2, 1],
  ["Nia Hart", "Chloe Adams", "5 Gig", "Canceled", 3, 2],
  ["Alex Morgan", "Mason Wright", "2 Gig", "Installed", 6, -3],
  ["Alex Morgan", "Zoe Turner", "7 Gig", "Pending Install", 1, 0],
  ["Reese Nguyen", "Elijah Ward", "5 Gig", "Installed", 2, 0],
  ["Reese Nguyen", "Stella Green", "1 Gig", "Pending Install", 0, 5],
  ["Jordan Blake", "Lucas Gray", "7 Gig", "Installed", 5, -2],
  ["Jordan Blake", "Mia Russell", "2 Gig", "Installed", 3, -1],
  ["Jordan Blake", "Owen Price", "5 Gig", "Pending Install", 1, 2],
  ["Cameron Ross", "Aria Bennett", "2 Gig", "Installed", 4, -1],
  ["Cameron Ross", "Caleb Hughes", "1 Gig", "Pending Install", 0, 3],
  ["Casey Rivers", "Nora Jenkins", "5 Gig", "Installed", 6, -2],
  ["Casey Rivers", "Levi Ford", "2 Gig", "Pending Install", 2, 1],
  ["Casey Rivers", "Ruby Lawson", "7 Gig", "Installed", 3, 0],
  ["Sam Carter", "Jack Murphy", "1 Gig", "Installed", 2, -1],
  ["Taylor James", "Ivy Sanders", "2 Gig", "Pending Install", 1, 2],
];

export function demoActivity() {
  const now = Date.now();
  const today = todayKey();
  const hour = 3_600_000;
  const daysIntoWeek = (fromKey(today).getDay() + 6) % 7;
  const orders: Order[] = demoOrders.map(([rep, customer, packageName, status, daysAgo, installIn], index) => {
    const installDate = addDays(today, installIn);
    // Kept within this week, so the week's figures have something in them on any day.
    const submittedAt = now - Math.min(daysAgo, daysIntoWeek) * 24 * hour - (index % 5) * hour;
    return {
      leadIndex: -1, customer, id: `AG-${10401 + index}`, packageName, wifi: index % 3 === 0, security: index % 4 === 1, rep, status,
      install: shortDay(installDate), installDate, submittedAt,
      ...(status !== "Pending Install" && { statusChangedAt: Math.min(now, fromKey(installDate).getTime()) }),
    };
  });
  const callsMade: Record<string, number> = { Agent: 38, Roniel: 64, "Marcus Lee": 52, "Nia Hart": 41, "Alex Morgan": 36, "Reese Nguyen": 44, "Jordan Blake": 58, "Cameron Ross": 33, "Casey Rivers": 49, "Sam Carter": 27, "Taylor James": 30 };
  const said: [lead: number, outcome: string, minutesAgo: number][] = [[0, "Interested", 12], [1, "Booked appointment", 35], [2, "No answer", 48], [3, "Interested", 70], [5, "Not qualified", 95], [6, "No answer", 120], [7, "Interested", 150]];
  const leadOutcomes = Object.fromEntries(said.map(([lead, value, minutesAgo]) => [lead, { value, at: now - minutesAgo * 60_000 }])) as Record<number, { value: string; at: number }>;
  const called = said.map(([lead]) => lead);
  const appointments = [
    { leadIndex: 4, date: today, time: "10:30" },
    { leadIndex: 1, date: today, time: "14:00" },
    { leadIndex: 3, date: addDays(today, 1), time: "11:00" },
    { leadIndex: 0, date: addDays(today, 2), time: "16:30" },
  ];
  return { orders, callsMade, leadOutcomes, called, appointments };
}
