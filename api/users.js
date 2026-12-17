// GET: the team's accounts (any signed-in user, for names in pickers).
// POST: owner adds an account. PATCH: owner resets a password. DELETE: owner removes an account.
import { isConfigured, query } from "../server/db.js";
import { ROLES, cleanUsername, currentUser, hashPassword, json, passwordProblem, publicUser, readJson, sameOrigin, usernameProblem } from "../server/auth.js";

const handler = {
  async fetch(request) {
    if (!isConfigured()) return json({ error: "The database isn’t connected yet." }, 503);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const me = await currentUser(request);
    if (!me) return json({ error: "Sign in first." }, 401);
    if (request.method === "GET") {
      const { rows } = await query("select * from app_users order by role, display_name");
      return json({ users: rows.map(publicUser) });
    }
    if (me.role !== "Owner") return json({ error: "Only owners can change accounts." }, 403);
    const body = await readJson(request);
    if (request.method === "POST") {
      const username = cleanUsername(body.username);
      const displayName = String(body.displayName ?? "").trim().slice(0, 80);
      const problem = usernameProblem(username) || passwordProblem(body.password) || (displayName ? "" : "Add the person’s name.") || (ROLES.includes(body.role) ? "" : "Pick a role.");
      if (problem) return json({ error: problem }, 400);
      // Teams and Bridge rooms find people by name, so two accounts can't share one.
      const { rows: sameName } = await query("select 1 from app_users where lower(display_name) = lower($1)", [displayName]);
      if (sameName.length) return json({ error: `Someone is already called ${displayName}. Add a last name or initial.` }, 409);
      const { rows } = await query(
        "insert into app_users (username, display_name, role, password_hash) values ($1, $2, $3, $4) on conflict (username) do nothing returning *",
        [username, displayName, body.role, await hashPassword(body.password)],
      );
      if (!rows[0]) return json({ error: `The username ${username} is taken.` }, 409);
      return json({ user: publicUser(rows[0]) });
    }
    if (request.method === "PATCH") {
      const problem = passwordProblem(body.password);
      if (problem) return json({ error: problem }, 400);
      const { rowCount } = await query("update app_users set password_hash = $2, failed_logins = 0, locked_until = null where id = $1", [Number(body.id), await hashPassword(body.password)]);
      if (!rowCount) return json({ error: "No such account." }, 404);
      await query("delete from app_sessions where user_id = $1", [Number(body.id)]);
      return json({ ok: true });
    }
    if (request.method === "DELETE") {
      if (Number(body.id) === me.id) return json({ error: "You can’t remove your own account." }, 400);
      const { rowCount } = await query("delete from app_users where id = $1", [Number(body.id)]);
      return rowCount ? json({ ok: true }) : json({ error: "No such account." }, 404);
    }
    return json({ error: "Method not allowed." }, 405);
  },
};

export default handler;
