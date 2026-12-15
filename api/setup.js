// POST: creates the first Owner account. Works only while there are no accounts,
// and only with the OWNER_SETUP_CODE that the owner set in Vercel.
import { timingSafeEqual } from "node:crypto";
import { isConfigured, query } from "../server/db.js";
import { cleanUsername, hashPassword, json, passwordProblem, publicUser, readJson, sameOrigin, startSession, usernameProblem } from "../server/auth.js";

const codeMatches = (given, expected) => {
  const a = Buffer.from(String(given ?? ""));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const handler = {
  async fetch(request) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    if (!isConfigured()) return json({ error: "The database isn’t connected yet." }, 503);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const expected = process.env.OWNER_SETUP_CODE ?? "";
    if (expected.length < 8) return json({ error: "Set OWNER_SETUP_CODE (8+ characters) in Vercel first." }, 503);
    const { code, username, displayName, password } = await readJson(request);
    if (!codeMatches(code, expected)) return json({ error: "That setup code is wrong." }, 403);
    const name = cleanUsername(username);
    const problem = usernameProblem(name) || passwordProblem(password) || (String(displayName ?? "").trim() ? "" : "Add your name.");
    if (problem) return json({ error: problem }, 400);
    const { rows } = await query(
      "insert into app_users (username, display_name, role, password_hash) select $1, $2, 'Owner', $3 where not exists (select 1 from app_users) returning *",
      [name, String(displayName).trim().slice(0, 80), await hashPassword(password)],
    );
    if (!rows[0]) return json({ error: "The owner account already exists. Sign in instead." }, 409);
    const user = publicUser(rows[0]);
    return json({ user }, 200, { "set-cookie": await startSession(request, user.id) });
  },
};

export default handler;
