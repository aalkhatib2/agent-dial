// Everyone's day-to-day work, so it survives a refresh and shows on every device:
// call outcomes, called leads, dial counts, appointments, orders and teams.
// GET ?since=<ms>: what this account may see (dial counts from `since`).
// POST { kind, items }: saves changes. Reps can only touch their own leads and orders.
import { isConfigured, query } from "../server/db.js";
import { currentUser, json, readJson, sameOrigin } from "../server/auth.js";
import { postSale } from "../server/chat.js";

const MAX_ITEMS = 500;
const text = (value, max = 200) => String(value ?? "").trim().slice(0, max);
const ms = (value) => (value ? new Date(value).getTime() : undefined);

/** Lead ids from `ids` that this account may change: any lead for owners, otherwise only leads assigned to them. */
async function allowedLeads(me, ids) {
  const clean = [...new Set(ids.map(Number).filter(Number.isInteger))];
  if (!clean.length) return new Set();
  const { rows } = await query(
    `select id from leads where id = any($1::int[]) ${me.role === "Owner" ? "" : "and assigned_to = $2"}`,
    me.role === "Owner" ? [clean] : [clean, me.id],
  );
  return new Set(rows.map((row) => row.id));
}

async function read(me, since) {
  const owner = me.role === "Owner";
  const mine = owner ? "" : "where l.assigned_to = $1";
  const params = owner ? [] : [me.id];
  const [leads, dials, appointments, orders, teams] = await Promise.all([
    query(`select l.id, l.status, l.status_at, l.called_at from leads l ${mine ? `${mine} and` : "where"} (l.status_at is not null or l.called_at is not null)`, params),
    query("select u.display_name as name, count(*)::int as count from dials d join app_users u on u.id = d.user_id where d.at >= $1 group by u.display_name", [new Date(since)]),
    query(`select a.lead_id, a.day, a.time from appointments a ${owner ? "" : "where a.user_id = $1"} order by a.created_at`, owner ? [] : [me.id]),
    query("select id, lead_id, rep_id, data from orders order by (data->>'submittedAt')::bigint desc nulls last"),
    query("select value from settings where key = 'teams'"),
  ]);
  return {
    outcomes: leads.rows.filter((row) => row.status_at).map((row) => ({ leadId: row.id, value: row.status, at: ms(row.status_at) })),
    called: leads.rows.filter((row) => row.called_at).map((row) => ({ leadId: row.id, at: ms(row.called_at) })),
    dials: Object.fromEntries(dials.rows.map((row) => [row.name, row.count])),
    appointments: appointments.rows.map((row) => ({ leadId: row.lead_id, date: row.day, time: row.time })),
    // Reps see everyone's orders for the leaderboard, but only their own customers.
    orders: orders.rows.map((row) => owner || row.rep_id === me.id || me.role === "Sales Team Leader"
      ? { ...row.data, id: row.id, leadId: row.lead_id }
      : { ...row.data, id: row.id, leadId: null, customer: "", mobile: row.data.mobile, submissionId: undefined }),
    teams: teams.rows[0]?.value ?? null,
  };
}

const handler = {
  async fetch(request) {
    if (!isConfigured()) return json({ error: "The database isn’t connected yet." }, 503);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const me = await currentUser(request);
    if (!me) return json({ error: "Sign in first." }, 401);
    const owner = me.role === "Owner";

    if (request.method === "GET") {
      const since = Number(new URL(request.url).searchParams.get("since")) || Date.now() - 86_400_000;
      return json(await read(me, since));
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const { kind, items } = await readJson(request);
    const list = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];

    if (kind === "outcomes" || kind === "called") {
      const ok = await allowedLeads(me, list.map((item) => item.leadId));
      let saved = 0;
      for (const item of list) {
        if (!ok.has(Number(item.leadId))) continue;
        const at = new Date(Math.min(Number(item.at) || Date.now(), Date.now()));
        if (kind === "outcomes") await query("update leads set status = $2, status_at = $3 where id = $1", [Number(item.leadId), text(item.value, 60) || "New", at]);
        else await query("update leads set called_at = $2, called_by = $3 where id = $1", [Number(item.leadId), at, me.id]);
        saved++;
      }
      return json({ saved });
    }
    if (kind === "dials") {
      const count = Math.max(0, Math.min(50, Math.trunc(Number(list[0]?.count) || 0)));
      if (count) await query("insert into dials (user_id) select $1 from generate_series(1, $2)", [me.id, count]);
      return json({ saved: count });
    }
    if (kind === "appointments") {
      const ok = await allowedLeads(me, list.map((item) => item.leadId));
      let saved = 0;
      for (const item of list) {
        if (!ok.has(Number(item.leadId)) || !/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !/^\d{2}:\d{2}$/.test(item.time)) continue;
        await query("insert into appointments (lead_id, user_id, day, time) values ($1, $2, $3, $4) on conflict do nothing", [Number(item.leadId), me.id, item.date, item.time]);
        saved++;
      }
      return json({ saved });
    }
    if (kind === "orders") {
      let saved = 0;
      const problems = [];
      for (const item of list) {
        const id = text(item.id, 60);
        if (!id) continue;
        const { leadId, ...data } = item;
        const body = JSON.stringify({ ...data, id, leadIndex: undefined });
        if (body.length > 10_000) { problems.push(`${id} is too large`); continue; }
        const { rows } = await query("select rep_id from orders where id = $1", [id]);
        if (rows[0]) {
          // Status changes and ELEVATED updates: the owner, a team leader, or the rep who sold it.
          if (!owner && me.role !== "Sales Team Leader" && rows[0].rep_id !== me.id) { problems.push(`${id} belongs to another rep`); continue; }
          await query("update orders set data = $2, updated_at = now() where id = $1", [id, body]);
        } else {
          const ok = leadId === null || leadId === undefined ? new Set() : await allowedLeads(me, [leadId]);
          const order = { ...JSON.parse(body), rep: me.displayName };
          const { rowCount } = await query("insert into orders (id, lead_id, rep_id, data) values ($1, $2, $3, $4) on conflict (id) do nothing", [id, ok.has(Number(leadId)) ? Number(leadId) : null, me.id, JSON.stringify(order)]);
          // A new sale is announced in Bridge (shout-outs and the seller's team room).
          if (rowCount) await postSale(order);
        }
        saved++;
      }
      return json({ saved, problems });
    }
    if (kind === "teams") {
      if (!owner) return json({ error: "Only owners can change teams." }, 403);
      const teams = list.slice(0, 50).map((team) => ({ id: text(team.id, 40), name: text(team.name, 60), reps: (Array.isArray(team.reps) ? team.reps : []).slice(0, 100).map((rep) => text(rep, 80)) }));
      await query("insert into settings (key, value) values ('teams', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify(teams)]);
      return json({ saved: teams.length });
    }
    return json({ error: "Unknown kind." }, 400);
  },
};

export default handler;
