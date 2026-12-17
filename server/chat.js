// Bridge (team chat) database work shared by the /api functions.
import { query } from "./db.js";
import { saleLine, saleRooms } from "./chat-rules.js";

/** The teams the owner set up (reps listed by display name). */
export async function loadTeams() {
  const { rows } = await query("select value from settings where key = 'teams'");
  return Array.isArray(rows[0]?.value) ? rows[0].value : [];
}

/** Every account, for direct messages and names. */
export async function loadAccounts() {
  const { rows } = await query("select id, display_name, role from app_users order by display_name");
  return rows.map((row) => ({ id: row.id, displayName: row.display_name, role: row.role }));
}

const MESSAGE_COLUMNS = `
  m.id, m.room, m.user_id, u.display_name as author, u.role as author_role, m.kind, m.body, m.data, m.pinned, m.created_at,
  (select count(*)::int from chat_claps c where c.message_id = m.id) as claps,
  exists (select 1 from chat_claps c where c.message_id = m.id and c.user_id = $1) as clapped`;

/** Shapes a database row for the browser. */
export const toMessage = (row) => ({
  id: Number(row.id),
  room: row.room,
  userId: row.user_id,
  author: row.user_id === null ? (row.kind === "sale" ? "AGENT" : "Removed account") : row.author,
  authorRole: row.author_role ?? "",
  kind: row.kind,
  body: row.body,
  data: row.data ?? null,
  pinned: row.pinned,
  at: new Date(row.created_at).getTime(),
  claps: row.claps ?? 0,
  clapped: Boolean(row.clapped),
});

/** The newest `perRoom` messages in each room, oldest first. */
export async function latestMessages(meId, rooms, perRoom = 60) {
  const { rows } = await query(
    `select ${MESSAGE_COLUMNS} from chat_messages m left join app_users u on u.id = m.user_id
     where m.id in (select id from (select id, row_number() over (partition by room order by id desc) as n from chat_messages where room = any($2)) x where n <= $3)
     order by m.id`,
    [meId, rooms, perRoom],
  );
  return rows.map(toMessage);
}

/** Messages that are new since `after`, or changed (pinned, clapped) since `since`. */
export async function changedMessages(meId, rooms, after, since) {
  const { rows } = await query(
    `select ${MESSAGE_COLUMNS} from chat_messages m left join app_users u on u.id = m.user_id
     where m.room = any($2) and (m.id > $3 or m.updated_at > $4::timestamptz)
     order by m.id limit 500`,
    [meId, rooms, after, since],
  );
  return rows.map(toMessage);
}

/** For each room with messages: the newest message and how many this person hasn't read. */
export async function roomSummaries(meId, rooms) {
  const { rows } = await query(
    `select m.room, max(m.id) as last_id, max(m.created_at) as last_at, coalesce(max(r.last_read), 0) as last_read,
       count(*) filter (where m.id > coalesce(r.last_read, 0) and m.user_id is distinct from $1)::int as unread
     from chat_messages m left join chat_reads r on r.user_id = $1 and r.room = m.room
     where m.room = any($2) group by m.room`,
    [meId, rooms],
  );
  return Object.fromEntries(rows.map((row) => [row.room, {
    lastId: Number(row.last_id), lastAt: new Date(row.last_at).getTime(), lastRead: Number(row.last_read), unread: row.unread,
  }]));
}

/** Marks a room read up to a message. Never moves backwards. */
export async function markRead(meId, room, lastId) {
  await query(
    `insert into chat_reads (user_id, room, last_read) values ($1, $2, $3)
     on conflict (user_id, room) do update set last_read = greatest(chat_reads.last_read, excluded.last_read)`,
    [meId, room, lastId],
  );
}

/**
 * Announces a new sale in shout-outs and the seller's team room. Posted by the
 * system, so nobody can fake one from the browser. A failure here never stops
 * the order from saving.
 */
export async function postSale(order) {
  try {
    const teams = await loadTeams();
    const data = { orderId: order.id, rep: order.rep, packageName: order.packageName, wifi: Boolean(order.wifi), security: Boolean(order.security), install: order.install ?? "", mobile: Boolean(order.mobile) };
    for (const room of saleRooms(order.rep, teams)) {
      await query("insert into chat_messages (room, user_id, kind, body, data) values ($1, null, 'sale', $2, $3)", [room, saleLine(order), JSON.stringify(data)]);
    }
  } catch {
    // The shout-out is a nice-to-have; the order itself is already saved.
  }
}
