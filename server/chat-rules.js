// Who can see and post in which Bridge room. Plain functions with no database,
// shared by the server (api/chat.js) and the browser's demo mode, so both
// follow the same rules.
//
// Rooms:
//   "all"            everyone
//   "wins"           sale shout-outs, everyone
//   "team:<teamId>"  that team's members, plus owners
//   "dm:<id>:<id>"   two people, lower account id first; nobody else, owners included

/** @typedef {{ id: number, displayName: string, role: string }} ChatUser */
/** @typedef {{ id: string, name: string, reps: string[] }} ChatTeam */
/** @typedef {{ id: string, name: string, kind: "all" | "wins" | "team" | "dm", withId?: number }} ChatRoom */

export const MAX_MESSAGE = 2000;

const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** The team this person is on (teams list reps by display name), or null. */
export function teamOf(user, teams) {
  return (teams ?? []).find((team) => (team.reps ?? []).some((rep) => sameName(rep, user.displayName))) ?? null;
}

/** The direct-message room between two accounts. */
export function dmRoom(a, b) {
  const [low, high] = [Number(a), Number(b)].sort((x, y) => x - y);
  return `dm:${low}:${high}`;
}

/** The two account ids in a direct-message room, or null if the id isn't one. */
export function dmMembers(room) {
  const match = /^dm:(\d+):(\d+)$/.exec(String(room));
  if (!match) return null;
  const low = Number(match[1]);
  const high = Number(match[2]);
  return low < high ? [low, high] : null;
}

/**
 * The rooms this person may open, in the order the list shows them.
 * `others` are the accounts they can message directly.
 * @param {ChatUser} me @param {ChatTeam[]} teams @param {ChatUser[]} others
 * @returns {ChatRoom[]}
 */
export function roomsFor(me, teams, others = []) {
  /** @type {ChatRoom[]} */
  const rooms = [{ id: "all", name: "all-agent", kind: "all" }, { id: "wins", name: "shout-outs", kind: "wins" }];
  const list = teams ?? [];
  const mine = me.role === "Owner" ? list : list.filter((team) => team === teamOf(me, list));
  for (const team of mine) rooms.push({ id: `team:${team.id}`, name: team.name, kind: "team" });
  for (const other of others) if (other.id !== me.id) rooms.push({ id: dmRoom(me.id, other.id), name: other.displayName, kind: "dm", withId: other.id });
  return rooms;
}

/** True when this person may read and post in the room. */
export function canUseRoom(me, room, teams, accountIds) {
  if (room === "all" || room === "wins") return true;
  const pair = dmMembers(room);
  if (pair) return pair.includes(me.id) && pair.every((id) => id === me.id || accountIds.has(id));
  if (String(room).startsWith("team:")) {
    const team = (teams ?? []).find((item) => `team:${item.id}` === room);
    if (!team) return false;
    return me.role === "Owner" || teamOf(me, teams) === team;
  }
  return false;
}

/** Owners pin anywhere; a team leader pins in their own team's room. */
export function canPin(me, room, teams) {
  if (String(room).startsWith("dm:")) return false;
  if (me.role === "Owner") return true;
  if (me.role !== "Sales Team Leader") return false;
  const team = teamOf(me, teams);
  return Boolean(team) && room === `team:${team.id}`;
}

/** Trims a message; returns "" when there is nothing to send. */
export const cleanMessage = (value) => String(value ?? "").replace(/\r\n/g, "\n").trim().slice(0, MAX_MESSAGE);

/** The shout-out line for a sale, e.g. "Roniel closed 1 Gig + Whole Home Wi-Fi". */
export function saleLine(order) {
  const rep = String(order.rep ?? "").trim() || "Someone";
  const pack = String(order.packageName ?? "").trim() || "a sale";
  const extras = [order.wifi && "Whole Home Wi-Fi", order.security && "Wi-Fi Security"].filter(Boolean);
  return `${rep} closed ${pack}${extras.length ? ` + ${extras.join(" + ")}` : ""}`;
}

/** The rooms a sale is announced in: shout-outs, and the seller's team room if they have one. */
export function saleRooms(rep, teams) {
  const team = teamOf({ displayName: rep }, teams);
  return team ? ["wins", `team:${team.id}`] : ["wins"];
}

/** True when a message mentions this person by full name or first name, e.g. "@Marcus". */
export function mentions(body, displayName) {
  const name = String(displayName ?? "").trim();
  if (!name) return false;
  const text = String(body ?? "").toLowerCase();
  const first = name.split(/\s+/)[0].toLowerCase();
  const tag = (word) => new RegExp(`@${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`, "i").test(text);
  return tag(name.toLowerCase()) || tag(first);
}
