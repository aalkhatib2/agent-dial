// POST: passes a closed sale on to ELEVATED, which keeps one sales record for
// the field team and this virtual team. ELEVATED puts it on its "Virtual
// orders" review tab, and the office approves it before it is paid.
//
// Only a signed-in rep's sales go, under the name on their account. Without
// the database (demo mode) or until ELEVATED_ORDERS_URL and AGENT_DIAL_SECRET
// are set, it answers "not connected" and the sale stays in the browser.
import { isConfigured } from "../server/db.js";
import { currentUser, json, sameOrigin } from "../server/auth.js";

const MAX_BODY = 10_000;

const handler = {
  async fetch(request) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    if (!sameOrigin(request)) return json({ error: "Blocked." }, 403);
    const url = process.env.ELEVATED_ORDERS_URL;
    const secret = process.env.AGENT_DIAL_SECRET;
    if (!isConfigured() || !url || !secret) return json({ ok: false, connected: false }, 503);

    const me = await currentUser(request);
    if (!me) return json({ ok: false, connected: true, error: "Sign in first." }, 401);

    const text = await request.text();
    if (text.length > MAX_BODY) return json({ ok: false, connected: true, error: "Order is too large." }, 413);
    let order;
    try {
      order = JSON.parse(text);
    } catch {
      return json({ ok: false, connected: true, error: "Order is not JSON." }, 400);
    }
    if (!order || typeof order !== "object" || Array.isArray(order)) return json({ ok: false, connected: true, error: "Order is not an object." }, 400);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        body: JSON.stringify({ ...order, rep: me.displayName }),
        signal: AbortSignal.timeout(15_000),
      });
      const data = await res.json().catch(() => ({}));
      return json({ ...data, connected: true }, res.status);
    } catch {
      return json({ ok: false, connected: true, error: "ELEVATED did not answer." }, 502);
    }
  },
};

export default handler;
