// Turns a lead list exported as CSV (for example the files in private-leads/)
// into the leads the app works with. In demo mode imported leads stay in this
// browser; when the database is connected the Leads page sends them to it.

export type Lead = { name: string; place: string; phone: string; address: string; pack: string; score: number; status: string; time: string; area: string; key?: string; raw?: Record<string, string> };

const STORAGE_KEY = "agent-dial-leads";

/** Splits CSV text into rows of cells, handling quoted cells with commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

const titleCase = (value: string) => value.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

/** Maps CSV rows to leads. Columns are matched by header name, so either private-leads format works. */
export function leadsFromCsv(text: string, fallbackArea = "Imported"): Lead[] {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) return [];
  const column = (...names: string[]) => header.findIndex((cell) => names.some((name) => cell.trim().toLowerCase() === name.toLowerCase()));
  const at = (row: string[], index: number) => (index >= 0 ? row[index] ?? "" : "").trim();
  const col = {
    first: column("First name", "First"), last: column("Last name", "Last"), name: column("Name", "Full name"),
    address: column("Address", "Street"), city: column("City"), state: column("State"), zip: column("ZIP", "Zip code"),
    area: column("Area"), group: column("Group"), phone: column("Phone", "Phone number"), fiber: column("Frontier fiber on block"),
    id: column("Lead ID", "ID"),
  };
  return rows.map((row) => {
    const city = titleCase(at(row, col.city));
    const state = at(row, col.state);
    const street = titleCase(at(row, col.address));
    const name = titleCase(at(row, col.name) || [at(row, col.first), at(row, col.last)].filter(Boolean).join(" ")) || street || "Unknown";
    const area = at(row, col.area) || fallbackArea;
    const group = at(row, col.group);
    const fiber = Number.parseInt(at(row, col.fiber), 10);
    return {
      name,
      place: [city, state].filter(Boolean).join(", "),
      phone: at(row, col.phone),
      address: [street, city, [state, at(row, col.zip)].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      pack: group ? `${area} · Group ${group}` : area,
      score: Number.isFinite(fiber) ? fiber : 0,
      status: "New",
      time: "Imported",
      area,
      key: at(row, col.id) || undefined,
      raw: Object.fromEntries(header.map((name, index) => [name.trim(), at(row, index)]).filter(([name, value]) => name && value)),
    };
  }).filter((lead) => lead.address || lead.name !== "Unknown");
}

export function loadSavedLeads(): Lead[] | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses to store the list (for example it is too large). */
export function saveLeads(leads: Lead[] | null): boolean {
  try {
    if (leads) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads.map((lead) => ({ ...lead, key: undefined, raw: undefined }))));
    else window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
