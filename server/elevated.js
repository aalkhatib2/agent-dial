// Calls to ELEVATED, the field team's app, which keeps the one sales record and
// the one home list for both teams. Set on the server only:
//   ELEVATED_URL       e.g. https://www.joinelevated.net
//   AGENT_DIAL_SECRET  the same value as on the Elevated project
// Without them nothing is sent and the app works on its own, as before.

export const elevatedConfigured = () => Boolean(process.env.ELEVATED_URL && process.env.AGENT_DIAL_SECRET);

/** POSTs to an ELEVATED endpoint. Returns { status, data }; throws when ELEVATED doesn't answer. */
export async function callElevated(path, body, fetchImpl = fetch) {
  const res = await fetchImpl(new URL(path, process.env.ELEVATED_URL), {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.AGENT_DIAL_SECRET}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

/**
 * Claims these homes for the virtual team and says which to leave out: the ones
 * a field agent has, or that either team has sold. Only addresses are sent.
 * Returns { keep: boolean[], field, sold }. Throws when ELEVATED can't be
 * asked, so an import never goes ahead unchecked.
 */
export async function claimHomes(addresses, fetchImpl = fetch) {
  const { status, data } = await callElevated("/api/claimed-homes", { action: "claim", homes: addresses.map((address) => ({ address })) }, fetchImpl);
  if (status !== 200 || !Array.isArray(data.taken)) throw new Error(data.error || `ELEVATED answered ${status}`);
  const keep = addresses.map(() => true);
  let field = 0;
  let sold = 0;
  for (const t of data.taken) {
    if (!Number.isInteger(t.i) || t.i < 0 || t.i >= keep.length || !keep[t.i]) continue;
    keep[t.i] = false;
    if (t.status === "sold") sold += 1; else field += 1;
  }
  return { keep, field, sold };
}
