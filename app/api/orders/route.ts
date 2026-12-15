// Passes a sale from the browser on to ELEVATED's /api/virtual-orders with the
// shared secret, which only this server knows. Until ELEVATED_ORDERS_URL and
// AGENT_DIAL_SECRET are set on the server it answers "not connected" and the
// app keeps the sale in the browser, as it always has.

const MAX_BODY = 10_000;

export async function POST(request: Request) {
  const url = process.env.ELEVATED_ORDERS_URL;
  const secret = process.env.AGENT_DIAL_SECRET;
  if (!url || !secret) return Response.json({ ok: false, connected: false }, { status: 503 });

  // Only this app's own pages may send orders.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ ok: false, error: "Cross-site request refused" }, { status: 403 });

  const text = await request.text();
  if (text.length > MAX_BODY) return Response.json({ ok: false, error: "Order is too large" }, { status: 413 });
  let order: unknown;
  try {
    order = JSON.parse(text);
  } catch {
    return Response.json({ ok: false, error: "Order is not JSON" }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    return Response.json({ ...data, connected: true }, { status: res.status });
  } catch {
    return Response.json({ ok: false, connected: true, error: "ELEVATED did not answer" }, { status: 502 });
  }
}
