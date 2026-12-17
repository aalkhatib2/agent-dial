"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { useWorkspace } from "../workspace";
import { useMotionPage } from "../motion";
import { Icon } from "../nav";
import { orderWeek, todayKey, weekStart } from "../rules";
import type { ChatMessage, ChatRoom } from "../bridge-state";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
const avatarTone = ["blue", "orange", "violet", "green"];
const toneOf = (name: string) => avatarTone[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % avatarTone.length];
const timeOf = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayOf = (at: number) => {
  const date = new Date(at);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
};
const roomLabel = (room: ChatRoom) => room.kind === "dm" ? room.name : `# ${room.name}`;
const roomAbout = (room: ChatRoom) => ({
  all: "Everyone at AGENT. The owner pins announcements here.",
  wins: "Every sale, posted automatically the moment it's submitted.",
  team: "Only your team and the owner see this room.",
  dm: "Just the two of you.",
})[room.kind];

/** Message text with @mentions picked out. */
function Body({ text, names }: { text: string; names: string[] }) {
  if (!names.length) return <>{text}</>;
  const pattern = new RegExp(`(@(?:${names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))(?![a-z0-9])`, "gi");
  const parts = text.split(pattern);
  return <>{parts.map((part, index) => index % 2 ? <span className="bridge-mention" key={index}>{part}</span> : <Fragment key={index}>{part}</Fragment>)}</>;
}

export default function BridgeView() {
  const { bridge, accounts, managedTeams, submittedOrders, isOwner, dataReady } = useWorkspace();
  const { rooms, room, messages, setActiveRoom, send, markRead, pin, clap, self, error } = bridge;
  const motion = useMotionPage();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const inRoom = room ? messages.filter((message) => message.room === room.id) : [];
  const pinned = inRoom.find((message) => message.pinned);
  const lastId = inRoom.length ? inRoom[inRoom.length - 1].id : 0;

  // Reading the room marks it read, and the list follows new messages.
  const roomId = room?.id ?? "";
  useEffect(() => { if (roomId && lastId) markRead(roomId, lastId); }, [roomId, lastId, markRead]);
  useEffect(() => { const box = list.current; if (box) box.scrollTop = box.scrollHeight; }, [roomId, lastId]);

  // People to mention: everyone with an account (and the demo's people in the demo).
  const names = [...new Set([...accounts.map((account) => account.displayName), ...rooms.filter((item) => item.kind === "dm").map((item) => item.name), self?.displayName ?? ""])]
    .filter(Boolean).flatMap((name) => [name, name.split(/\s+/)[0]]).sort((a, b) => b.length - a.length);

  const submit = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    if (await send(draft)) setDraft("");
    setSending(false);
  };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit(); }
  };

  const shared = rooms.filter((item) => item.kind === "all" || item.kind === "wins");
  const teamRooms = rooms.filter((item) => item.kind === "team");
  const direct = rooms.filter((item) => item.kind === "dm");
  const talking = direct.filter((item) => item.lastId > 0 || item.id === room?.id).sort((a, b) => b.lastAt - a.lastAt);
  const notYet = direct.filter((item) => !talking.includes(item));

  const roomButton = (item: ChatRoom) => <button type="button" key={item.id} className={item.id === room?.id ? "active" : ""} aria-current={item.id === room?.id ? "true" : undefined} onClick={() => setActiveRoom(item.id)}>
    {item.kind === "dm" ? <span className={`avatar ${toneOf(item.name)}`} aria-hidden="true">{initials(item.name)}</span> : null}
    <span className="bridge-room-name">{roomLabel(item)}</span>
    {item.unread > 0 && item.id !== room?.id && <b aria-label={`${item.unread} unread`}>{item.unread}</b>}
  </button>;

  // This week's sales for the room's team, or the whole company in shared rooms.
  const team = room?.kind === "team" ? managedTeams.find((item) => `team:${item.id}` === room.id) : null;
  const week = weekStart(todayKey());
  const thisWeek = submittedOrders.filter((order) => order.status !== "Canceled" && orderWeek(order) === week && (!team || team.reps.includes(order.rep)));
  const byRep = Object.entries(thisWeek.reduce<Record<string, number>>((counts, order) => ({ ...counts, [order.rep]: (counts[order.rep] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const message = (item: ChatMessage, previous: ChatMessage | undefined): ReactNode => {
    const newDay = !previous || dayOf(previous.at) !== dayOf(item.at);
    const pinButton = room?.canPin && item.kind === "text" && <button type="button" className="bridge-pin" onClick={() => pin(item)} aria-label={item.pinned ? "Unpin this message" : "Pin this message"}><Icon name="pin" size={15} />{item.pinned ? "Unpin" : "Pin"}</button>;
    return <Fragment key={item.id}>
      {newDay && <div className="bridge-day"><span>{dayOf(item.at)}</span></div>}
      {item.kind === "sale" ? <div className="bridge-sale">
        <span className="bridge-sale-mark" aria-hidden="true"><Icon name="check" size={20} /></span>
        <div><p className="eyebrow">SALE CLOSED · POSTED AUTOMATICALLY</p><strong>{item.body}</strong><small><time className="bridge-time">{timeOf(item.at)}</time>{item.data?.install && <> · Install <span className="bridge-time">{item.data.install}</span></>}</small></div>
        <button type="button" className={item.clapped ? "clapped" : ""} aria-pressed={item.clapped} onClick={() => clap(item)}>Clap{item.claps > 0 && <span className="bridge-time"> {item.claps}</span>}</button>
      </div> : <div className={`bridge-message${item.userId === self?.id ? " mine" : ""}`}>
        <span className={`avatar ${toneOf(item.author)}`} aria-hidden="true">{initials(item.author)}</span>
        <div>
          <p><strong>{item.author}</strong>{item.authorRole && item.authorRole !== "Sales Rep" && <span className="bridge-role">{item.authorRole === "Owner" ? "Owner" : "Team Leader"}</span>}<time className="bridge-time">{timeOf(item.at)}</time>{pinButton}</p>
          <div className="bridge-text"><Body text={item.body} names={names} /></div>
        </div>
      </div>}
    </Fragment>;
  };

  return <section className="workspace-main bridge-page" {...motion}>
    <header><div><p className="eyebrow">TEAM CHAT</p><h1>Bridge.</h1><p className="subtitle">Talk to the floor, your team, or one person. Sales post here by themselves.</p></div></header>
    {error && <p className="bridge-error" role="status">{error}</p>}
    <div className="bridge">
      <nav className="bridge-rooms" aria-label="Bridge rooms">
        <label className="bridge-room-picker">Room<select value={room?.id ?? ""} onChange={(event) => setActiveRoom(event.target.value)}>
          {rooms.map((item) => <option key={item.id} value={item.id}>{roomLabel(item)}{item.unread ? ` (${item.unread})` : ""}</option>)}
        </select></label>
        <div className="bridge-room-group"><p className="eyebrow">EVERYONE</p>{shared.map(roomButton)}</div>
        {teamRooms.length > 0 && <div className="bridge-room-group"><p className="eyebrow">{isOwner ? "TEAMS" : "MY TEAM"}</p>{teamRooms.map(roomButton)}</div>}
        <div className="bridge-room-group"><p className="eyebrow">DIRECT</p>{talking.map(roomButton)}
          {notYet.length > 0 && <label className="bridge-new-dm"><span className="sr-only">Message someone</span><select value="" onChange={(event) => event.target.value && setActiveRoom(event.target.value)}>
            <option value="">Message someone…</option>
            {notYet.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>}
        </div>
      </nav>

      <article className="bridge-thread" aria-label={room ? roomLabel(room) : "Bridge"}>
        {room ? <>
          <div className="bridge-thread-head"><div><h2>{roomLabel(room)}</h2><p>{roomAbout(room)}</p></div></div>
          {pinned && <div className="bridge-pinned"><Icon name="pin" size={16} /><p><b>Pinned by {pinned.author}:</b> {pinned.body}</p></div>}
          <div className="bridge-messages" ref={list} aria-live="polite">
            {inRoom.length ? inRoom.map((item, index) => message(item, inRoom[index - 1]))
              : <p className="bridge-empty">{!dataReady ? "Loading…" : room.kind === "wins" ? "No sales yet. The next one shows up here by itself." : "No messages yet. Say hello."}</p>}
          </div>
          <form className="bridge-compose" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <label><span className="sr-only">Message {roomLabel(room)}</span>
              <textarea rows={1} maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKey} placeholder={`Message ${roomLabel(room)}`} /></label>
            <button type="submit" className="new-lead" disabled={!draft.trim() || sending}><Icon name="send" size={16} />Send</button>
          </form>
        </> : <p className="bridge-empty">{dataReady ? "Bridge is connecting…" : "Loading…"}</p>}
      </article>

      <aside className="bridge-rail">
        <section><p className="eyebrow">{team ? `${team.name.toUpperCase()} · ` : "AGENT · "}SALES THIS WEEK</p>
          {byRep.length ? <ol>{byRep.map(([rep, count]) => <li key={rep}><span>{rep}</span><b className="bridge-time">{count}</b></li>)}</ol> : <p className="bridge-quiet">No sales yet this week.</p>}
          <div className="bridge-total"><span>Total</span><b className="bridge-time">{thisWeek.length}</b></div>
        </section>
        <section className="bridge-note"><p className="eyebrow">WHAT ALERTS YOU</p><p>Direct messages, @mentions and owner announcements pop up wherever you are in AGENT Dial. Everything else waits here with a count in the sidebar.</p></section>
      </aside>
    </div>
  </section>;
}
