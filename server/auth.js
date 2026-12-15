// Passwords, sessions and small response helpers shared by the /api functions.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { query } from "./db.js";

const scryptAsync = promisify(scrypt);
const COOKIE = "agent_dial_session";
const SESSION_DAYS = 30;
const MAX_FAILED_LOGINS = 8;
const LOCK_MINUTES = 15;
export const ROLES = ["Owner", "Sales Rep", "Sales Team Leader"];

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

export async function readJson(request) {
  try { return await request.json(); } catch { return {}; }
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [kind, salt, key] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

export function passwordProblem(password) {
  if (typeof password !== "string" || password.length < 8) return "Use a password with at least 8 characters.";
  if (password.length > 200) return "That password is too long.";
  return "";
}

export const cleanUsername = (value) => String(value ?? "").trim().toLowerCase();
export const usernameProblem = (username) => /^[a-z0-9._-]{2,40}$/.test(username) ? "" : "Usernames use 2 to 40 letters, numbers, dots, dashes or underscores.";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function cookieValue(request) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return "";
}

const secure = (request) => new URL(request.url).protocol === "https:" ? "; Secure" : "";

export async function startSession(request, userId) {
  const token = randomBytes(32).toString("base64url");
  await query("delete from app_sessions where expires_at < now()");
  await query("insert into app_sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))", [sha256(token), userId, SESSION_DAYS]);
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure(request)}`;
}

export async function endSession(request) {
  const token = cookieValue(request);
  if (token) await query("delete from app_sessions where token_hash = $1", [sha256(token)]);
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(request)}`;
}

export const publicUser = (row) => ({ id: row.id, username: row.username, displayName: row.display_name, role: row.role });

/** Returns the signed-in user for this request, or null. */
export async function currentUser(request) {
  const token = cookieValue(request);
  if (!token) return null;
  const { rows } = await query(
    "select u.* from app_sessions s join app_users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()",
    [sha256(token)],
  );
  return rows[0] ? publicUser(rows[0]) : null;
}

/** Checks a username and password, locking the account for a while after repeated failures. */
export async function checkLogin(username, password) {
  const { rows } = await query("select * from app_users where username = $1", [cleanUsername(username)]);
  const user = rows[0];
  if (!user) {
    await hashPassword(String(password ?? "")); // keep timing similar for unknown usernames
    return { error: "That username and password don’t match." };
  }
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    return { error: `Too many wrong passwords. Try again in ${LOCK_MINUTES} minutes.` };
  }
  if (!(await verifyPassword(String(password ?? ""), user.password_hash))) {
    const failed = user.failed_logins + 1;
    await query(
      "update app_users set failed_logins = case when $2::int >= $3::int then 0 else $2::int end, locked_until = case when $2::int >= $3::int then now() + make_interval(mins => $4::int) else null end where id = $1",
      [user.id, failed, MAX_FAILED_LOGINS, LOCK_MINUTES],
    );
    return { error: "That username and password don’t match." };
  }
  await query("update app_users set failed_logins = 0, locked_until = null where id = $1", [user.id]);
  return { user: publicUser(user) };
}

/** Blocks requests that come from another site, so a signed-in browser can't be tricked into changes. */
export function sameOrigin(request) {
  if (request.method === "GET") return true;
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
