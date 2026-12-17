// Bridge, the team chat.
// GET ?after=<message id>&since=<server time>: the rooms this account can open,
// with unread counts, and the messages in them (the latest 60 per room on the
// first load, then only new or changed ones).
// POST { action: "send", room, body }       post a message
// POST { action: "read", room, lastId }     mark a room read
// POST { action: "pin", id, pinned }        pin or unpin (owners; team leaders in their team room)
// POST { action: "clap", id }               clap for a message, or take it back
// Room rules live in server/chat-rules.js. Sale shout-outs are posted by the
// server when an order is saved (api/activity.js), never from the browser.
import { isConfigured, query } from "../server/db.js";
import { currentUser, json, readJson, sameOrigin } from "../server/auth.js";
import { canPin, canUseRoom, cleanMessage, roomsFor } from "../server/chat-rules.js";
import { changedMessages, latestMessages, loadAccounts, loadTeams, markRead, roomSummaries, toMessage } from "../server/chat.js";

// At most this many messages from one person per minute, to stop runaway posting.
const PER_MINUTE = 30;

const handler = {
  async fetch(request) {
    if (!isConfigured()) return json({ error: "The database isn’t connected yet." }, 503);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const me = await currentUser(request);
    if (!me) return json({ error: "Sign in first." }, 401);

    const [teams, accounts] = await Promise.all([loadTeams(), loadAccounts()]);
    const accountIds = new Set(accounts.map((account) => account.id));
    const usable = (room) => canUseRoom(me, room, teams, accountIds);

    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      const after = Math.max(0, Math.trunc(Number(params.get("after")) || 0));
      const since = Number(params.get("since")) || 0;
      const rooms = roomsFor(me, teams, accounts);
      const ids = rooms.map((room) => room.id);
      const [{ rows: [clock] }, summaries, messages] = await Promise.all([
        query("select now() as now"),
        roomSummaries(me.id, ids),
        after ? changedMessages(me.id, ids, after, new Date(since || 0).toISOString()) : latestMessages(me.id, ids),
      ]);
      const empty = { lastId: 0, lastAt: 0, lastRead: 0, unread: 0 };
      return json({
        now: new Date(clock.now).getTime(),
        rooms: rooms.map((room) => ({ ...room, ...(summaries[room.id] ?? empty), canPin: canPin(me, room.id, teams) })),
        messages,
      });
    }

    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const body = await readJson(request);

    if (body.action === "send") {
      const room = String(body.room ?? "");
      if (!usable(room)) return json({ error: "You can’t post in that room." }, 403);
      const text = cleanMessage(body.body);
      if (!text) return json({ error: "Write a message first." }, 400);
      const { rows: [recent] } = await query("select count(*)::int as count from chat_messages where user_id = $1 and created_at > now() - interval '1 minute'", [me.id]);
      if (recent.count >= PER_MINUTE) return json({ error: "Slow down a little, then send again." }, 429);
      const { rows: [row] } = await query("insert into chat_messages (room, user_id, body) values ($1, $2, $3) returning *", [room, me.id, text]);
      await markRead(me.id, room, row.id);
      return json({ message: toMessage({ ...row, author: me.displayName, author_role: me.role, claps: 0, clapped: false }) });
    }

    if (body.action === "read") {
      const room = String(body.room ?? "");
      const lastId = Math.max(0, Math.trunc(Number(body.lastId) || 0));
      if (!usable(room) || !lastId) return json({ ok: false }, 400);
      await markRead(me.id, room, lastId);
      return json({ ok: true });
    }

    // Pin and clap act on a message this person can see.
    const id = Math.trunc(Number(body.id) || 0);
    const { rows: [message] } = id ? await query("select id, room from chat_messages where id = $1", [id]) : { rows: [] };
    if (!message || !usable(message.room)) return json({ error: "That message isn’t there anymore." }, 404);

    if (body.action === "pin") {
      if (!canPin(me, message.room, teams)) return json({ error: "Only the owner, or the team leader in their own room, can pin." }, 403);
      // One pinned message per room: pinning a new one unpins the last.
      if (body.pinned) await query("update chat_messages set pinned = false, updated_at = now() where room = $1 and pinned and id <> $2", [message.room, id]);
      await query("update chat_messages set pinned = $2, updated_at = now() where id = $1", [id, Boolean(body.pinned)]);
      return json({ ok: true });
    }

    if (body.action === "clap") {
      const { rowCount } = await query("delete from chat_claps where message_id = $1 and user_id = $2", [id, me.id]);
      if (!rowCount) await query("insert into chat_claps (message_id, user_id) values ($1, $2) on conflict do nothing", [id, me.id]);
      await query("update chat_messages set updated_at = now() where id = $1", [id]);
      return json({ ok: true, clapped: !rowCount });
    }

    return json({ error: "Unknown action." }, 400);
  },
};

export default handler;
