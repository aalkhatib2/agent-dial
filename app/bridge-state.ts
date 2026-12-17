// Bridge, the team chat: what the browser keeps and how it talks to /api/chat.
// Signed-in accounts use the database. The demo (demo / demo) keeps its
// messages in this browser only, following the same room rules.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canPin, cleanMessage, dmRoom, mentions, roomsFor, saleLine, saleRooms } from "../server/chat-rules.js";
import type { Account } from "./live-api";

export type ChatRoom = { id: string; name: string; kind: "all" | "wins" | "team" | "dm"; withId?: number; lastId: number; lastAt: number; lastRead: number; unread: number; canPin: boolean };
export type ChatMessage = {
  id: number; room: string; userId: number | null; author: string; authorRole: string; kind: "text" | "sale"; body: string;
  data: { rep?: string; packageName?: string; install?: string; wifi?: boolean; mobile?: boolean } | null;
  pinned: boolean; at: number; claps: number; clapped: boolean;
};
type Team = { id: string; name: string; reps: string[] };
type Sale = { id: string; rep: string; packageName: string; wifi: boolean; security: boolean; install: string; mobile?: unknown };

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method, credentials: "same-origin",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}

type Feed = { now: number; rooms: ChatRoom[]; messages: ChatMessage[] };

// The demo's people. The three demo logins are the first three.
const demoPeople: Account[] = [
  { id: 1, username: "agent", displayName: "Agent", role: "Owner" },
  { id: 2, username: "roniel", displayName: "Roniel", role: "Sales Rep" },
  { id: 3, username: "marcus", displayName: "Marcus Lee", role: "Sales Team Leader" },
  { id: 4, username: "nia", displayName: "Nia Hart", role: "Sales Rep" },
  { id: 5, username: "alex", displayName: "Alex Morgan", role: "Sales Rep" },
];

/** A morning's worth of sample messages, relative to now. */
function demoMessages(): ChatMessage[] {
  const minutes = (ago: number) => Date.now() - ago * 60_000;
  const text = (id: number, room: string, userId: number, ago: number, body: string, pinned = false): ChatMessage => {
    const person = demoPeople.find((item) => item.id === userId)!;
    return { id, room, userId, author: person.displayName, authorRole: person.role, kind: "text", body, data: null, pinned, at: minutes(ago), claps: 0, clapped: false };
  };
  const sale = (id: number, room: string, ago: number, rep: string, packageName: string, wifi: boolean, install: string, claps: number): ChatMessage => ({
    id, room, userId: null, author: "AGENT", authorRole: "", kind: "sale", body: saleLine({ rep, packageName, wifi }), data: { rep, packageName, wifi, install }, pinned: false, at: minutes(ago), claps, clapped: false,
  });
  return [
    text(1, "all", 1, 190, "New lead batch lands at 9:00. Work fresh leads first, callbacks after lunch.", true),
    text(2, "all", 4, 150, "Morning all. Anyone else getting a lot of voicemail in Marietta?"),
    text(3, "all", 3, 146, "Try after 4 there. Daytime is mostly voicemail."),
    sale(4, "wins", 120, "Marcus Lee", "5 Gig", true, "Fri", 3),
    sale(5, "team:alpha", 120, "Marcus Lee", "5 Gig", true, "Fri", 1),
    text(6, "team:alpha", 3, 95, "Push the Whole Home Wi-Fi on every 1 Gig today. Homes over 2,000 sq ft need it.", true),
    text(7, "team:alpha", 4, 60, "@Marcus customer asked about Verizon too. Can I add mobile on the same order?"),
    text(8, "team:alpha", 3, 55, "Yes, add mobile on the same order. Submit it before 5."),
    sale(9, "wins", 30, "Roniel", "1 Gig", true, "Thu", 2),
    text(10, "dm:1:2", 1, 20, "Nice close this morning. Keep that pace."),
  ];
}

/** Everything Bridge needs, for the page and the unread badge in the sidebar. */
export function useBridgeState({ live, demo, me, accountName, assignedRole, teams, onBridge, show }: {
  live: boolean; demo: boolean; me: Account | null; accountName: string; assignedRole: string; teams: Team[]; onBridge: boolean; show: (message: string) => void;
}) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>(() => demo && !live ? demoMessages() : []);
  const [activeRoom, setActiveRoom] = useState("all");
  const [error, setError] = useState("");
  // Demo only: how far each demo person has read in each room.
  const [demoReads, setDemoReads] = useState<Record<string, number>>({});
  const cursor = useRef<{ after: number; since: number } | null>(null);
  // Goes up with every sign-in, so a reply meant for the last account is dropped.
  const generation = useRef(0);
  const viewing = useRef({ onBridge, activeRoom });
  // The page's toast function changes every render; a ref keeps the polling timer steady.
  const showRef = useRef(show);
  useEffect(() => { viewing.current = { onBridge, activeRoom }; showRef.current = show; });

  // Who "me" is in the demo: the demo login being viewed.
  const demoMe = useMemo(() => demoPeople.find((person) => person.displayName === accountName) ?? { id: 99, username: "you", displayName: accountName, role: assignedRole }, [accountName, assignedRole]);
  const self = live ? me : demo ? demoMe : null;

  /** Tells the person about a new message they'd want to see now, unless they're already looking at that room. */
  const notify = useCallback((fresh: ChatMessage[], roomList: ChatRoom[], meNow: Account) => {
    const show = showRef.current;
    const name = (room: string) => roomList.find((item) => item.id === room)?.name ?? "Bridge";
    for (const message of fresh) {
      if (message.userId === meNow.id || message.kind !== "text") continue;
      if (viewing.current.onBridge && viewing.current.activeRoom === message.room) continue;
      const direct = message.room.startsWith("dm:");
      const announcement = message.room === "all" && message.authorRole === "Owner";
      if (direct) show(`${message.author} in Bridge: ${message.body.slice(0, 80)}`);
      else if (mentions(message.body, meNow.displayName)) show(`${message.author} mentioned you in ${name(message.room)}`);
      else if (announcement) show(`Announcement from ${message.author}: ${message.body.slice(0, 80)}`);
    }
  }, []);

  // ---- Live: the database ----
  const refresh = useCallback(async () => {
    if (!live || !me) return;
    const first = cursor.current === null;
    const asked = generation.current;
    const query = first ? "" : `?after=${cursor.current!.after}&since=${cursor.current!.since}`;
    const feed = await call<Feed>(`/api/chat${query}`);
    if (asked !== generation.current) return; // signed out or switched accounts meanwhile
    setRooms(feed.rooms);
    setMessages((current) => {
      if (first) return feed.messages;
      const byId = new Map(current.map((message) => [message.id, message]));
      for (const message of feed.messages) byId.set(message.id, message);
      return [...byId.values()].sort((a, b) => a.id - b.id);
    });
    const newest = feed.messages.reduce((max, message) => Math.max(max, message.id), cursor.current?.after ?? 0);
    if (!first) notify(feed.messages.filter((message) => message.id > cursor.current!.after), feed.rooms, me);
    cursor.current = { after: newest, since: feed.now };
    setError("");
  }, [live, me, notify]);

  // A new sign-in (or the demo) starts from scratch: nothing from the last account stays on screen.
  const session = `${live}|${demo}|${me?.id ?? ""}`;
  const [shownSession, setShownSession] = useState(session);
  if (shownSession !== session) {
    setShownSession(session);
    setMessages(demo && !live ? demoMessages() : []); setRooms([]); setActiveRoom("all"); setError(""); setDemoReads({});
  }
  useEffect(() => { generation.current += 1; cursor.current = null; }, [session]);

  // Checks for new messages: every few seconds on Bridge, every 30 seconds elsewhere.
  useEffect(() => {
    if (!live || !me) return;
    let stopped = false;
    const tick = () => { if (!stopped && document.visibilityState === "visible") refresh().catch((problem) => setError(problem instanceof Error ? problem.message : "Bridge is offline.")); };
    tick();
    const timer = window.setInterval(tick, onBridge ? 4_000 : 30_000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [live, me, onBridge, refresh]);

  // ---- Demo: rooms worked out in the browser ----
  const demoRooms: ChatRoom[] = (() => {
    if (!demo || live) return [];
    const list = roomsFor(demoMe, teams, demoPeople) as Omit<ChatRoom, "lastId" | "lastAt" | "lastRead" | "unread" | "canPin">[];
    return list.map((room) => {
      const inRoom = messages.filter((message) => message.room === room.id);
      const last = inRoom[inRoom.length - 1];
      return { ...room, lastId: last?.id ?? 0, lastAt: last?.at ?? 0, lastRead: demoReads[`${demoMe.id}|${room.id}`] ?? 0, unread: inRoom.filter((message) => message.id > (demoReads[`${demoMe.id}|${room.id}`] ?? 0) && message.userId !== demoMe.id).length, canPin: canPin(demoMe, room.id, teams) };
    });
  })();

  const roomList = live ? rooms : demoRooms;
  const visible = new Set(roomList.map((room) => room.id));
  const shown = messages.filter((message) => visible.has(message.room));
  const room = roomList.find((item) => item.id === activeRoom) ?? roomList[0];

  const send = async (body: string) => {
    const text = cleanMessage(body);
    if (!text || !room || !self) return false;
    if (live) {
      try {
        const { message } = await call<{ message: ChatMessage }>("/api/chat", "POST", { action: "send", room: room.id, body: text });
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
        setRooms((current) => current.map((item) => item.id === room.id ? { ...item, lastId: message.id, lastAt: message.at, lastRead: message.id } : item));
        return true;
      } catch (problem) {
        show(problem instanceof Error ? problem.message : "Not sent. Check your connection.");
        return false;
      }
    }
    const id = messages.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    setMessages((current) => [...current, { id, room: room.id, userId: self.id, author: self.displayName, authorRole: self.role, kind: "text", body: text, data: null, pinned: false, at: Date.now(), claps: 0, clapped: false }]);
    setDemoReads((reads) => ({ ...reads, [`${self.id}|${room.id}`]: id }));
    return true;
  };

  /** Marks the open room read up to its newest message. */
  const markRead = useCallback((roomId: string, lastId: number) => {
    if (!lastId || !self) return;
    if (live) {
      setRooms((current) => current.map((item) => item.id === roomId && item.lastRead < lastId ? { ...item, lastRead: lastId, unread: 0 } : item));
      void call("/api/chat", "POST", { action: "read", room: roomId, lastId }).catch(() => undefined);
    } else {
      setDemoReads((reads) => (reads[`${self.id}|${roomId}`] ?? 0) >= lastId ? reads : { ...reads, [`${self.id}|${roomId}`]: lastId });
    }
  }, [live, self]);

  const pin = (message: ChatMessage) => {
    const pinned = !message.pinned;
    setMessages((current) => current.map((item) => item.room === message.room ? { ...item, pinned: item.id === message.id ? pinned : pinned ? false : item.pinned } : item));
    if (live) void call("/api/chat", "POST", { action: "pin", id: message.id, pinned }).catch((problem) => show(problem instanceof Error ? problem.message : "Couldn’t pin that."));
  };

  const clap = (message: ChatMessage) => {
    setMessages((current) => current.map((item) => item.id === message.id ? { ...item, clapped: !item.clapped, claps: item.claps + (item.clapped ? -1 : 1) } : item));
    if (live) void call("/api/chat", "POST", { action: "clap", id: message.id }).catch(() => undefined);
  };

  /** Demo only: a sale submitted in the demo is announced like the server does for real sales. */
  const demoSale = (order: Sale) => {
    if (live || !demo) return;
    setMessages((current) => {
      let id = current.reduce((max, item) => Math.max(max, item.id), 0);
      const added = saleRooms(order.rep, teams).map((roomId: string): ChatMessage => ({
        id: ++id, room: roomId, userId: null, author: "AGENT", authorRole: "", kind: "sale", body: saleLine(order),
        data: { rep: order.rep, packageName: order.packageName, wifi: order.wifi, install: order.install, mobile: Boolean(order.mobile) }, pinned: false, at: Date.now(), claps: 0, clapped: false,
      }));
      return [...current, ...added];
    });
  };

  /** Opens the direct-message room with someone. */
  const openDirect = (otherId: number) => { if (self) setActiveRoom(dmRoom(self.id, otherId)); };

  const unreadTotal = roomList.reduce((sum, item) => sum + item.unread, 0);
  return { rooms: roomList, messages: shown, room, setActiveRoom, openDirect, send, markRead, pin, clap, demoSale, unreadTotal, error, self };
}

export type Bridge = ReturnType<typeof useBridgeState>;
