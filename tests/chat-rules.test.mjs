import assert from "node:assert/strict";
import test from "node:test";
import { canPin, canUseRoom, cleanMessage, dmMembers, dmRoom, mentions, roomsFor, saleLine, saleRooms, teamOf } from "../server/chat-rules.js";

const teams = [
  { id: "alpha", name: "Team Alpha", reps: ["Marcus Lee", "Nia Hart"] },
  { id: "elite", name: "Team Elite", reps: ["Jordan Blake"] },
];
const owner = { id: 1, displayName: "Agent", role: "Owner" };
const marcus = { id: 3, displayName: "Marcus Lee", role: "Sales Team Leader" };
const nia = { id: 4, displayName: "nia hart", role: "Sales Rep" };
const jordan = { id: 6, displayName: "Jordan Blake", role: "Sales Rep" };
const loner = { id: 7, displayName: "Roniel", role: "Sales Rep" };
const ids = new Set([1, 3, 4, 6, 7]);

test("teams match people by name, ignoring case", () => {
  assert.equal(teamOf(nia, teams)?.id, "alpha");
  assert.equal(teamOf(loner, teams), null);
});

test("direct-message rooms are the same from either side", () => {
  assert.equal(dmRoom(4, 3), "dm:3:4");
  assert.equal(dmRoom(3, 4), "dm:3:4");
  assert.deepEqual(dmMembers("dm:3:4"), [3, 4]);
  assert.equal(dmMembers("dm:4:3"), null);
  assert.equal(dmMembers("team:alpha"), null);
});

test("reps see the shared rooms, their own team and DMs; owners see every team", () => {
  const rep = roomsFor(nia, teams, [owner, marcus, nia]).map((room) => room.id);
  assert.deepEqual(rep, ["all", "wins", "team:alpha", "dm:1:4", "dm:3:4"]);
  const boss = roomsFor(owner, teams, []).map((room) => room.id);
  assert.deepEqual(boss, ["all", "wins", "team:alpha", "team:elite"]);
  assert.deepEqual(roomsFor(loner, teams, []).map((room) => room.id), ["all", "wins"]);
});

test("nobody reads another team's room or someone else's DMs", () => {
  assert.equal(canUseRoom(jordan, "team:alpha", teams, ids), false);
  assert.equal(canUseRoom(nia, "team:alpha", teams, ids), true);
  assert.equal(canUseRoom(owner, "team:elite", teams, ids), true);
  assert.equal(canUseRoom(owner, "dm:3:4", teams, ids), false, "owners don't read other people's DMs");
  assert.equal(canUseRoom(nia, "dm:3:4", teams, ids), true);
  assert.equal(canUseRoom(nia, "dm:4:99", teams, ids), false, "no DMs with accounts that don't exist");
  assert.equal(canUseRoom(nia, "team:gone", teams, ids), false);
  assert.equal(canUseRoom(nia, "anything-else", teams, ids), false);
});

test("owners pin anywhere but DMs; team leaders only in their own team room", () => {
  assert.equal(canPin(owner, "all", teams), true);
  assert.equal(canPin(owner, "dm:1:4", teams), false);
  assert.equal(canPin(marcus, "team:alpha", teams), true);
  assert.equal(canPin(marcus, "team:elite", teams), false);
  assert.equal(canPin(marcus, "all", teams), false);
  assert.equal(canPin(nia, "team:alpha", teams), false);
});

test("messages are trimmed and capped", () => {
  assert.equal(cleanMessage("  hi \r\n there  "), "hi \n there");
  assert.equal(cleanMessage("   "), "");
  assert.equal(cleanMessage("x".repeat(5000)).length, 2000);
});

test("sales are announced in shout-outs and the seller's team room", () => {
  assert.equal(saleLine({ rep: "Roniel", packageName: "1 Gig", wifi: true }), "Roniel closed 1 Gig + Whole Home Wi-Fi");
  assert.equal(saleLine({ rep: "Nia Hart", packageName: "Verizon Mobile (2 lines)" }), "Nia Hart closed Verizon Mobile (2 lines)");
  assert.deepEqual(saleRooms("Nia Hart", teams), ["wins", "team:alpha"]);
  assert.deepEqual(saleRooms("Roniel", teams), ["wins"]);
});

test("mentions match a full or first name as a whole word", () => {
  assert.equal(mentions("@Marcus can I add mobile?", "Marcus Lee"), true);
  assert.equal(mentions("thanks @marcus lee", "Marcus Lee"), true);
  assert.equal(mentions("@Marcusson hi", "Marcus Lee"), false);
  assert.equal(mentions("Marcus said hi", "Marcus Lee"), false);
});
