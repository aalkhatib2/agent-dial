// GET: who is signed in (and whether the site still needs its first owner account).
// POST: sign in. DELETE: sign out.
import { isConfigured, query } from "../server/db.js";
import { checkLogin, currentUser, endSession, json, readJson, sameOrigin, startSession } from "../server/auth.js";

const handler = {
  async fetch(request) {
    if (!isConfigured()) return json({ configured: false });
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    if (request.method === "GET") {
      const { rows } = await query("select count(*)::int as users from app_users");
      return json({ configured: true, needsSetup: rows[0].users === 0, user: await currentUser(request) });
    }
    if (request.method === "POST") {
      const { username, password } = await readJson(request);
      const result = await checkLogin(username, password);
      if (result.error) return json({ error: result.error }, 401);
      return json({ user: result.user }, 200, { "set-cookie": await startSession(request, result.user.id) });
    }
    if (request.method === "DELETE") return json({ ok: true }, 200, { "set-cookie": await endSession(request) });
    return json({ error: "Method not allowed." }, 405);
  },
};

export default handler;
