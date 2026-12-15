import type { Lead } from "./lead-import";
import type { MobileSale } from "./rules";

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
