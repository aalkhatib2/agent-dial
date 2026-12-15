// GET: owners get every lead; everyone else gets only the leads assigned to them.
// POST: owner imports leads (up to 2,000 per request; re-importing a lead updates it).
//   With ELEVATED connected, the homes are claimed in its shared list first, and
//   any a field agent has or either team has sold are left out (server/elevated.js).
// PATCH: owner assigns leads to an account, or unassigns them.
import { isConfigured, query } from "../server/db.js";
import { currentUser, json, readJson, sameOrigin } from "../server/auth.js";
import { claimHomes, elevatedConfigured } from "../server/elevated.js";

const MAX_IMPORT = 2000;
const text = (value, max = 300) => String(value ?? "").trim().slice(0, max);

const handler = {
  async fetch(request) {
    if (!isConfigured()) return json({ error: "The database isn’t connected yet." }, 503);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const me = await currentUser(request);
    if (!me) return json({ error: "Sign in first." }, 401);
    const owner = me.role === "Owner";

    if (request.method === "GET") {
      const { rows } = await query(
        `select l.id, l.name, l.place, l.phone, l.address, l.pack, l.score, l.area, l.status, l.assigned_to as "assignedTo"
         from leads l ${owner ? "" : "where l.assigned_to = $1"} order by l.id`,
        owner ? [] : [me.id],
      );
      return json({ leads: rows });
    }
    if (!owner) return json({ error: "Only owners can change leads." }, 403);
    const body = await readJson(request);

    if (request.method === "POST") {
      let incoming = Array.isArray(body.leads) ? body.leads : [];
      if (!incoming.length) return json({ error: "No leads in that file." }, 400);
      if (incoming.length > MAX_IMPORT) return json({ error: `Send at most ${MAX_IMPORT} leads at a time.` }, 413);
      // The field team's homes never come in. If ELEVATED can't be asked, nothing does.
      const skipped = { field: 0, sold: 0 };
      if (elevatedConfigured()) {
        let check;
        try {
          check = await claimHomes(incoming.map((lead) => text(lead?.address)));
        } catch (error) {
          console.error("[leads] ELEVATED home check failed:", error);
          return json({ error: "Couldn’t check these homes with ELEVATED, so nothing was imported. Try again." }, 502);
        }
        incoming = incoming.filter((_, i) => check.keep[i]);
        skipped.field = check.field;
        skipped.sold = check.sold;
        if (!incoming.length) return json({ added: 0, updated: 0, skipped });
      }
      const cols = { key: [], name: [], place: [], phone: [], address: [], pack: [], score: [], area: [], raw: [] };
      for (const lead of incoming) {
        const key = text(lead.key) || `${text(lead.name)}|${text(lead.address)}`.toLowerCase();
        cols.key.push(key); cols.name.push(text(lead.name, 120) || "Unknown"); cols.place.push(text(lead.place, 120));
        cols.phone.push(text(lead.phone, 40)); cols.address.push(text(lead.address)); cols.pack.push(text(lead.pack, 120));
        cols.score.push(Number.isFinite(Number(lead.score)) ? Math.trunc(Number(lead.score)) : 0); cols.area.push(text(lead.area, 80) || "Imported");
        cols.raw.push(lead.raw && typeof lead.raw === "object" ? JSON.stringify(lead.raw).slice(0, 8000) : null);
      }
      const { rows } = await query(
        `insert into leads (lead_key, name, place, phone, address, pack, score, area, raw)
         select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::int[], $8::text[], $9::jsonb[])
         on conflict (lead_key) do update set name = excluded.name, place = excluded.place,
           phone = case when excluded.phone <> '' then excluded.phone else leads.phone end,
           address = excluded.address, pack = excluded.pack, score = excluded.score, area = excluded.area, raw = excluded.raw
         returning (xmax = 0) as inserted`,
        [cols.key, cols.name, cols.place, cols.phone, cols.address, cols.pack, cols.score, cols.area, cols.raw],
      );
      const added = rows.filter((row) => row.inserted).length;
      return json({ added, updated: rows.length - added, skipped });
    }

    if (request.method === "PATCH") {
      const userId = body.userId === null ? null : Number(body.userId);
      if (userId !== null) {
        const { rows } = await query("select id from app_users where id = $1", [userId]);
        if (!rows[0]) return json({ error: "No such account." }, 404);
      }
      if (Array.isArray(body.leadIds)) {
        const ids = body.leadIds.map(Number).filter(Number.isInteger).slice(0, 5000);
        const { rowCount } = await query("update leads set assigned_to = $1, assigned_at = now() where id = any($2::int[])", [userId, ids]);
        return json({ assigned: rowCount });
      }
      const count = Math.max(1, Math.min(1000, Math.trunc(Number(body.count) || 1)));
      const area = text(body.area, 80);
      const { rows } = await query(
        `update leads set assigned_to = $1, assigned_at = now() where id in (
           select id from leads where assigned_to is null and ($2 = '' or area = $2) order by id limit $3 for update skip locked
         ) returning id`,
        [userId, area === "All areas" ? "" : area, count],
      );
      return json({ assigned: rows.length, leadIds: rows.map((row) => row.id) });
    }
    return json({ error: "Method not allowed." }, 405);
  },
};

export default handler;
