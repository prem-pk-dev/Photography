import { BOOKING_PAYMENT_PROFILE_PATH, bookingPaymentSchemaReady, handleBookingPayments, bookingPaymentsEnabled, type BookingPaymentEnv } from "./booking-payments.ts";
import { findBookingService } from "../src/bookingServices.ts";
import { listReusableMedia, reusableSavedMedia } from "./media-library.ts";
import { CUSTOMER_PASSWORD_MIN_LENGTH } from "../src/customerPasswordPolicy.ts";
import { assetSlots, type AssetReplacement } from "../src/assetSlots.ts";

interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
}

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = unknown>(): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Binding {
  prepare(query: string): D1Statement;
  batch<T = unknown>(statements: D1Statement[]): Promise<D1Result<T>[]>;
}

interface StaticAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface R2ObjectBody {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
  httpEtag?: string;
}

export interface R2BucketBinding {
  put(key: string, value: ReadableStream<Uint8Array> | ArrayBuffer, options?: {
    httpMetadata?: { contentType?: string };
    customMetadata?: Record<string, string>;
  }): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
}

interface Env extends BookingPaymentEnv {
  ASSETS?: StaticAssetsBinding;
  MEDIA_BUCKET?: R2BucketBinding;
  MEDIA_GITHUB_TOKEN?: string;
  ADMIN_SETUP_SECRET?: string;
}

interface EnquiryInput {
  name: string;
  email?: string;
  phone?: string;
  service: string;
  eventDate?: string;
  budgetRange?: string;
  message: string;
  website?: string;
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

const CATEGORY_IMAGE_LIMIT = 10;

// Evaluate the count inside each write to serialize competing additions and moves in D1.
// Draft/hidden images still occupy room; category thumbnails aren't project-media rows.
const categoryImageCountSql =
  "SELECT COUNT(*) FROM project_media ci JOIN projects cp ON cp.id = ci.project_id " +
  "WHERE ci.media_type = 'image' AND cp.category_slug = ";
const countProjectCategoryImagesSql =
  categoryImageCountSql + "(SELECT category_slug FROM projects WHERE id = ?)";
const insertProjectMediaSql =
  "INSERT INTO project_media (id, project_id, media_type, preview_url, original_key, alt_en, alt_hi, sort_order, is_public) " +
  "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ? <> 'image' OR (" + countProjectCategoryImagesSql + ") < ?";
const categoryImageLimitResponse = () => json({ error: "category_image_limit", limit: CATEGORY_IMAGE_LIMIT }, 409);

const cleanText = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidDate(value: string): boolean {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const MAX_ENQUIRY_BODY_BYTES = 16_384;

async function readLimitedBody(request: Request): Promise<{ text?: string; tooLarge?: boolean; invalid?: boolean }> {
  if (!request.body) return { text: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_ENQUIRY_BODY_BYTES) {
        await reader.cancel();
        return { tooLarge: true };
      }
      chunks.push(value);
    }
    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(combined) };
  } catch {
    return { invalid: true };
  } finally {
    reader.releaseLock();
  }
}

const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const RATE_LIMIT_MAX_REQUESTS = 5;

async function enforceEnquiryRateLimit(request: Request, env: Env): Promise<Response | null> {
  if (!env.DB) return json({ error: "database_not_configured" }, 503);
  const clientIp = request.headers.get("cf-connecting-ip") ?? "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clientIp));
  const ipHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const nowSeconds = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(nowSeconds / RATE_LIMIT_WINDOW_SECONDS) * RATE_LIMIT_WINDOW_SECONDS;
  const retryAfter = windowStart + RATE_LIMIT_WINDOW_SECONDS - nowSeconds;

  try {
    const row = await env.DB.prepare(
      `INSERT INTO enquiry_rate_limits (ip_hash, window_start, request_count)
       VALUES (?, ?, 1)
       ON CONFLICT(ip_hash, window_start)
       DO UPDATE SET request_count = request_count + 1
       RETURNING request_count`
    ).bind(ipHash, windowStart).first<{ request_count: number }>();

    // Best-effort cleanup prevents old IP digests from accumulating indefinitely.
    if (nowSeconds % 97 === 0) {
      await env.DB.prepare("DELETE FROM enquiry_rate_limits WHERE window_start < ?")
        .bind(nowSeconds - 48 * 60 * 60).run();
    }

    if (!row || row.request_count > RATE_LIMIT_MAX_REQUESTS) {
      return new Response(JSON.stringify({ error: "Too many enquiry attempts. Please wait and try again." }), {
        status: 429,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "retry-after": String(retryAfter),
        },
      });
    }
    return null;
  } catch {
    // Fail closed if the limiter cannot be checked; never silently disable abuse protection.
    return json({ error: "Enquiry service is temporarily unavailable. Please try again later." }, 503);
  }
}


const ADMIN_PASSWORD_ITERATIONS = 100_000;
const ADMIN_SESSION_SECONDS = 8 * 60 * 60;
const AUTH_RATE_WINDOW_SECONDS = 15 * 60;
const AUTH_RATE_MAX_ATTEMPTS = 10;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function deriveAdminPassword(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ADMIN_PASSWORD_ITERATIONS }, key, 256,
  );
  return toBase64Url(new Uint8Array(bits));
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

function cookieValue(request: Request, name: string): string {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator >= 0 && part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return "";
}

function adminCookie(token: string, maxAge: number): string {
  return "__Host-gf_admin=" + token + "; Path=/; Max-Age=" + maxAge + "; Secure; HttpOnly; SameSite=Strict";
}

async function authRateLimited(request: Request, env: Env, purpose: string): Promise<boolean> {
  if (!env.DB) return true;
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const key = purpose + ":" + await sha256Hex(ip);
  const now = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(now / AUTH_RATE_WINDOW_SECONDS) * AUTH_RATE_WINDOW_SECONDS;
  try {
    const row = await env.DB.prepare(
      "INSERT INTO auth_rate_limits (rate_key, window_started_at, request_count) VALUES (?, ?, 1) " +
      "ON CONFLICT(rate_key) DO UPDATE SET " +
      "request_count = CASE WHEN window_started_at < ? THEN 1 ELSE request_count + 1 END, " +
      "window_started_at = CASE WHEN window_started_at < ? THEN excluded.window_started_at ELSE window_started_at END " +
      "RETURNING request_count"
    ).bind(key, windowStart, windowStart, windowStart).first<{ request_count: number }>();
    return !row || row.request_count > AUTH_RATE_MAX_ATTEMPTS;
  } catch {
    return true;
  }
}

async function readAdminJson(request: Request, maxBytes = 4096): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  if (Number(request.headers.get("content-length") ?? "0") > maxBytes) return null;
  const parsed = await readLimitedBody(request);
  if (parsed.tooLarge || parsed.invalid || parsed.text === undefined || parsed.text.length > maxBytes) return null;
  try {
    const value: unknown = JSON.parse(parsed.text);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

async function currentAdmin(request: Request, env: Env): Promise<{ id: string; email: string; role: "owner" | "editor" } | null> {
  if (!env.DB) return null;
  const token = cookieValue(request, "__Host-gf_admin");
  if (!token || token.length > 256) return null;
  try {
    return await env.DB.prepare(
      "SELECT u.id, u.email, u.role FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_user_id " +
      "WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.is_active = 1"
    ).bind(await sha256Hex(token)).first<{ id: string; email: string; role: "owner" | "editor" }>();
  } catch {
    return null;
  }
}

async function handleAdminAuth(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  if (!["/api/admin/setup", "/api/admin/login", "/api/admin/session", "/api/admin/logout"].includes(path)) return null;
  if (path === "/api/admin/session" ? request.method !== "GET" : request.method !== "POST") {
    const response = json({ error: "method_not_allowed" }, 405);
    response.headers.set("Allow", path === "/api/admin/session" ? "GET" : "POST");
    return response;
  }
  if (!env.DB) return json({ error: "database_not_configured" }, 503);

  if (path === "/api/admin/setup") {
    if (!env.ADMIN_SETUP_SECRET) return json({ error: "admin_setup_not_configured" }, 503);
    if (await authRateLimited(request, env, "setup")) return json({ error: "temporarily_unavailable" }, 429);
    if (!constantTimeEqual(request.headers.get("x-admin-setup-secret") ?? "", env.ADMIN_SETUP_SECRET)) {
      return json({ error: "setup_not_authorized" }, 403);
    }
    const body = await readAdminJson(request);
    const email = cleanText(body?.email, 254).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14 || password.length > 128) {
      return json({ error: "validation_failed", requirements: "Use a valid email and a 14–128 character password." }, 400);
    }
    const id = crypto.randomUUID();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    try {
      // D1 batch executes the statements transactionally. Each follow-up statement
      // is conditional on the owner insert, so a repeated setup cannot mark setup
      // complete or emit an audit row without creating the initial owner.
      const statements = [
        env.DB.prepare(
          "INSERT INTO admin_users (id, email, password_hash, password_salt, role, is_active) " +
          "SELECT ?, ?, ?, ?, 'owner', 1 WHERE NOT EXISTS (SELECT 1 FROM admin_users) " +
          "AND EXISTS (SELECT 1 FROM admin_setup WHERE id = 1 AND completed_at IS NULL)"
        ).bind(id, email, await deriveAdminPassword(password, salt), toBase64Url(salt)),
        env.DB.prepare(
          "UPDATE admin_setup SET completed_at = datetime('now') " +
          "WHERE id = 1 AND completed_at IS NULL AND EXISTS (SELECT 1 FROM admin_users WHERE id = ?)"
        ).bind(id),
        env.DB.prepare(
          "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) " +
          "SELECT ?, ?, 'initial_setup', 'admin', ? WHERE EXISTS (SELECT 1 FROM admin_users WHERE id = ?)"
        ).bind(crypto.randomUUID(), id, id, id),
      ];
      const results = await env.DB.batch(statements);
      if ((results[0]?.meta?.changes ?? 0) !== 1) {
        return json({ error: "initial_setup_already_completed" }, 409);
      }
      return json({ ok: true, message: "Initial owner created. Sign in to continue." }, 201);
    } catch {
      return json({ error: "admin_setup_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/login") {
    if (await authRateLimited(request, env, "login")) return json({ error: "temporarily_unavailable" }, 429);
    const body = await readAdminJson(request);
    const email = cleanText(body?.email, 254).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || password.length < 1 || password.length > 128) return json({ error: "invalid_credentials" }, 401);
    try {
      const user = await env.DB.prepare(
        "SELECT id, email, password_hash, password_salt, role FROM admin_users WHERE email = ? COLLATE NOCASE AND is_active = 1"
      ).bind(email).first<{ id: string; email: string; password_hash: string; password_salt: string; role: "owner" | "editor" }>();
      let verified = false;
      if (user) {
        try {
          verified = constantTimeEqual(
            await deriveAdminPassword(password, fromBase64Url(user.password_salt)), user.password_hash,
          );
        } catch { verified = false; }
      } else {
        await deriveAdminPassword(password, new Uint8Array(16));
      }
      if (!user || !verified) {
        await env.DB.prepare(
          "INSERT INTO audit_logs (id, action, target_type, target_id) VALUES (?, 'login_failed', 'admin', ?)"
        ).bind(crypto.randomUUID(), await sha256Hex(email)).run().catch(() => undefined);
        return json({ error: "invalid_credentials" }, 401);
      }
      const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      const expiresAt = new Date(Date.now() + ADMIN_SESSION_SECONDS * 1000).toISOString().replace("T", " ").replace("Z", "");
      await env.DB.prepare(
        "INSERT INTO admin_sessions (id, admin_user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)"
      ).bind(crypto.randomUUID(), user.id, await sha256Hex(token), expiresAt).run();
      await env.DB.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").bind(user.id).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'login_success', 'admin', ?)"
      ).bind(crypto.randomUUID(), user.id, user.id).run();
      const response = json({ ok: true, admin: { id: user.id, email: user.email, role: user.role } });
      response.headers.append("set-cookie", adminCookie(token, ADMIN_SESSION_SECONDS));
      return response;
    } catch {
      return json({ error: "admin_login_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/session") {
    const admin = await currentAdmin(request, env);
    return admin ? json({ authenticated: true, admin }) : json({ authenticated: false }, 401);
  }

  const admin = await currentAdmin(request, env);
  if (!admin) return json({ error: "unauthorized" }, 401);
  try {
    const token = cookieValue(request, "__Host-gf_admin");
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    await env.DB.prepare(
      "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'logout', 'admin', ?)"
    ).bind(crypto.randomUUID(), admin.id, admin.id).run();
    const response = json({ ok: true });
    response.headers.append("set-cookie", adminCookie("", 0));
    return response;
  } catch {
    return json({ error: "admin_logout_unavailable" }, 503);
  }
}



const CUSTOMER_SESSION_SECONDS = 30 * 24 * 60 * 60;
type CustomerSession = { id: string; email: string; full_name: string; phone: string };

function customerCookie(token: string, maxAge: number): string {
  return "__Host-gf_customer=" + token + "; Path=/; Max-Age=" + maxAge + "; Secure; HttpOnly; SameSite=Strict";
}

async function currentCustomer(request: Request, env: Env): Promise<CustomerSession | null> {
  if (!env.DB) return null;
  const token = cookieValue(request, "__Host-gf_customer");
  if (!token || token.length > 256) return null;
  try {
    return await env.DB.prepare(
      "SELECT c.id, c.email, c.full_name, c.phone FROM customer_sessions s " +
      "JOIN customer_accounts c ON c.id = s.customer_id " +
      "WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND c.is_active = 1"
    ).bind(await sha256Hex(token)).first<CustomerSession>();
  } catch { return null; }
}

const BOOKING_DATE_REQUEST_TABLE = "booking_date_requests";
const BOOKING_DATE_REQUEST_COLUMNS = [
  "id", "customer_id", "service_slug", "start_date", "end_date", "start_time", "end_time", "address", "contact_phone",
  "contact_email", "customer_note", "admin_note", "status", "created_at", "updated_at", "reviewed_at", "reviewed_by",
];
const BOOKING_CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function missingBookingDateTable(error: unknown): boolean {
  return error instanceof Error && /no such table:\s+(?:main\.)?booking_date_requests\b/i.test(error.message);
}

async function listBookingRequests(db: D1Binding, filter: { customerId: string } | { status: string }) {
  const forCustomer = "customerId" in filter;
  const bindings = forCustomer ? [filter.customerId] : filter.status ? [filter.status] : [];
  const where = forCustomer ? " WHERE b.customer_id=?" : filter.status ? " WHERE b.status=?" : "";
  const accountFields = forCustomer ? "" : ",c.full_name,c.email,c.phone";
  const accountJoin = forCustomer ? "" : " JOIN customer_accounts c ON c.id=b.customer_id";
  const common = ",b.customer_note,b.admin_note,b.status,b.created_at,b.updated_at,";
  const slots = "SELECT b.id,b.service_slug" + common + "s.slot_date,s.starts_at,s.ends_at,'slot' AS request_kind," +
    "s.slot_date AS start_date,s.slot_date AS end_date,s.starts_at AS start_time,s.ends_at AS end_time," +
    "NULL AS address,NULL AS contact_phone,NULL AS contact_email,0 AS requires_deposit" +
    accountFields + " FROM bookings b JOIN booking_slots s ON s.id=b.slot_id" + accountJoin + where;
  const info = await db.prepare("PRAGMA table_info(" + BOOKING_DATE_REQUEST_TABLE + ")").all<{ name: string }>();
  const hasOptions = (info.results ?? []).some(column => column.name === "service_option");
  const depositColumn = (info.results ?? []).some(column => column.name === "requires_deposit") ? ",b.requires_deposit" : ",0 AS requires_deposit";
  const rangeService = hasOptions ? "COALESCE(b.service_option,b.service_slug) AS service_slug" : "b.service_slug";
  const ranges = "SELECT b.id," + rangeService + common + "NULL AS slot_date,NULL AS starts_at,NULL AS ends_at,'date_range' AS request_kind," +
    "b.start_date,b.end_date,b.start_time,b.end_time,b.address,b.contact_phone,b.contact_email" + depositColumn +
    accountFields + " FROM " + BOOKING_DATE_REQUEST_TABLE + " b" + accountJoin + where;
  const order = forCustomer
    ? " ORDER BY created_at DESC,id DESC LIMIT 100"
    : " ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC,id DESC LIMIT 200";
  try {
    return await db.prepare("SELECT * FROM (" + slots + " UNION ALL " + ranges + ")" + order)
      .bind(...bindings, ...bindings).all();
  } catch (error) {
    if (!missingBookingDateTable(error)) throw error;
    // Safe staged deployment: legacy requests still work before migration.
    return await db.prepare("SELECT * FROM (" + slots + ")" + order).bind(...bindings).all();
  }
}

async function handleBookingApi(request: Request, env: Env, url: URL): Promise<Response | null> {
  const payment = await handleBookingPayments(request, env, url, {
    currentAdmin: req => currentAdmin(req,env),
    currentCustomer: req => currentCustomer(req,env),
    readJson: readAdminJson,
  });
  if (payment) return payment;
  const path = url.pathname;
  const customerPaths = ["/api/customer/register", "/api/customer/login", "/api/customer/session", "/api/customer/logout"];
  if (customerPaths.includes(path)) {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (path === "/api/customer/session" ? request.method !== "GET" : request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405);
    }
    try {
      if (path === "/api/customer/session") {
        const customer = await currentCustomer(request, env);
        return customer ? json({ authenticated: true, customer }) : json({ authenticated: false }, 401);
      }
      const customer = await currentCustomer(request, env);
      if (path === "/api/customer/logout") {
        if (!customer) return json({ ok: true });
        const token = cookieValue(request, "__Host-gf_customer");
        await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
        const response = json({ ok: true });
        response.headers.append("set-cookie", customerCookie("", 0));
        return response;
      }
      if (await authRateLimited(request, env, path.endsWith("register") ? "customer-register" : "customer-login")) {
        return json({ error: "temporarily_unavailable" }, 429);
      }
      const body = await readAdminJson(request, 8192);
      const email = cleanText(body?.email, 254).toLowerCase();
      const password = typeof body?.password === "string" ? body.password : "";
      if (!isValidEmail(email) || password.length < CUSTOMER_PASSWORD_MIN_LENGTH || password.length > 128) {
        return json({ error: "validation_failed", requirements: `Use a valid email and a ${CUSTOMER_PASSWORD_MIN_LENGTH}–128 character password.` }, 400);
      }
      let account: CustomerSession | null = null;
      if (path.endsWith("register")) {
        const fullName = cleanText(body?.fullName, 100);
        const phone = cleanText(body?.phone, 30);
        const digits = phone.replace(/\D/g, "").length;
        if (fullName.length < 2 || !/^[+()\d .-]{7,30}$/.test(phone) || digits < 7) {
          return json({ error: "validation_failed", requirements: "Name and valid phone number are required." }, 400);
        }
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO customer_accounts (id,email,password_hash,password_salt,full_name,phone) VALUES (?,?,?,?,?,?)"
        ).bind(id, email, await deriveAdminPassword(password, salt), toBase64Url(salt), fullName, phone).run();
        account = { id, email, full_name: fullName, phone };
      } else {
        const user = await env.DB.prepare(
          "SELECT id,email,password_hash,password_salt,full_name,phone FROM customer_accounts WHERE email = ? COLLATE NOCASE AND is_active = 1"
        ).bind(email).first<CustomerSession & { password_hash: string; password_salt: string }>();
        const verified = user
          ? constantTimeEqual(await deriveAdminPassword(password, fromBase64Url(user.password_salt)), user.password_hash)
          : false;
        if (!user || !verified) {
          if (!user) await deriveAdminPassword(password, new Uint8Array(16));
          return json({ error: "invalid_credentials" }, 401);
        }
        account = { id: user.id, email: user.email, full_name: user.full_name, phone: user.phone };
      }
      const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      const expiresAt = new Date(Date.now() + CUSTOMER_SESSION_SECONDS * 1000).toISOString().replace("T", " ").replace("Z", "");
      await env.DB.prepare("INSERT INTO customer_sessions (id,customer_id,token_hash,expires_at) VALUES (?,?,?,?)")
        .bind(crypto.randomUUID(), account.id, await sha256Hex(token), expiresAt).run();
      await env.DB.prepare("UPDATE customer_accounts SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
        .bind(account.id).run();
      const response = json({ ok: true, customer: account }, path.endsWith("register") ? 201 : 200);
      response.headers.append("set-cookie", customerCookie(token, CUSTOMER_SESSION_SECONDS));
      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("UNIQUE constraint failed: customer_accounts.email")) return json({ error: "email_already_registered" }, 409);
      return json({ error: "customer_auth_unavailable" }, 503);
    }
  }

  if (path === "/api/booking/slots" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const service = cleanText(url.searchParams.get("service"), 80);
    const from = cleanText(url.searchParams.get("from"), 10);
    const to = cleanText(url.searchParams.get("to"), 10);
    if (!service || !isValidDate(from) || !isValidDate(to) || !from || !to || to < from) return json({ error: "invalid_slot_query" }, 400);
    const source = "FROM booking_slots s WHERE s.status = 'available' AND s.service_slug = ? " +
      "AND s.slot_date >= date('now') AND s.slot_date BETWEEN ? AND ? ";
    const columns = "SELECT s.id,s.service_slug,s.slot_date,s.starts_at,s.ends_at ";
    const active = "SELECT COUNT(*) FROM bookings b WHERE b.slot_id = s.id AND b.status IN ('pending','confirmed')";
    const order = " ORDER BY s.slot_date,s.starts_at LIMIT 200";
    try {
      const result = await env.DB.prepare(columns + source + "AND (" + active + ") < s.capacity" + order)
        .bind(service, from, to).all();
      return json({ slots: result.results ?? [] });
    } catch (error) {
      // Roll the code out independently: deployments without 0009 keep the one-place behavior.
      if (error instanceof Error && error.message.includes("no such column: s.capacity")) {
        try {
          const result = await env.DB.prepare(columns + source + "AND (" + active + ") = 0" + order)
            .bind(service, from, to).all();
          return json({ slots: result.results ?? [] });
        } catch { /* Use the same unavailable response. */ }
      }
      return json({ error: "booking_service_unavailable" }, 503);
    }
  }

  if (path === "/api/bookings" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const customer = await currentCustomer(request, env);
    if (!customer) return json({ error: "customer_login_required" }, 401);
    if (await authRateLimited(request, env, "booking-create")) return json({ error: "temporarily_unavailable" }, 429);
    const body = await readAdminJson(request);
    if (body && ("startDate" in body || "endDate" in body || "startTime" in body || "endTime" in body)) {
      const startDate = cleanText(body.startDate, 11);
      const endDate = cleanText(body.endDate, 11);
      const startTime = cleanText(body.startTime, 6);
      const endTime = cleanText(body.endTime, 6);
      const address = cleanText(body.address, 501);
      const contactPhone = cleanText(body.contactPhone, 31);
      const contactEmail = cleanText(body.contactEmail, 255).toLowerCase();
      const service = findBookingService(cleanText(body.serviceSlug, 81));
      const note = cleanText(body.note, 1000);
      const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
      if (body.slotId !== undefined || !startDate || !endDate || !isValidDate(startDate) || !isValidDate(endDate) ||
          endDate < startDate || startDate < todayIst || !BOOKING_CLOCK_TIME.test(startTime) || !BOOKING_CLOCK_TIME.test(endTime) ||
          (endDate === startDate && endTime <= startTime) || !service ||
          address.length < 5 || address.length > 500 || !/^[+()\d .-]{7,30}$/.test(contactPhone) ||
          !/^\d{7,15}$/.test(contactPhone.replace(/\D/g, "")) || !isValidEmail(contactEmail)) {
        return json({ error: "validation_failed" }, 400);
      }
      try {
        const id = crypto.randomUUID();
        const fields = "id,customer_id,service_slug,start_date,end_date,start_time,end_time,address,contact_phone,contact_email,customer_note";
        const placeholders = "?,?,?,?,?,?,?,?,?,?,?";
        const depositRequired = bookingPaymentsEnabled(env) && await bookingPaymentSchemaReady(env.DB);
        const optionFields = service.option ? ",service_option" : "";
        const optionValues = service.option ? ",?" : "";
        const write = await env.DB.prepare(
          "INSERT INTO " + BOOKING_DATE_REQUEST_TABLE + " (" + fields + optionFields + (depositRequired ? ",requires_deposit" : "") + ") " +
          "VALUES (" + placeholders + optionValues + (depositRequired ? ",1" : "") + ")"
        ).bind(id,customer.id,service.parent,startDate,endDate,startTime,endTime,address,contactPhone,contactEmail,note,
          ...(service.option ? [service.option] : [])).run();
        if ((write.meta?.changes ?? 0) !== 1) return json({ error: "booking_create_unavailable" }, 503);
        return json({
          ok: true,
          booking: { id, status: "pending", startDate, endDate, startTime, endTime },
          message: "Request submitted. Your dates and times are not confirmed until Golden Films approves it.",
        }, 201);
      } catch (error) {
        if (error instanceof Error && /UNIQUE constraint failed: (?:booking_date_requests\.customer_id|index ['"]idx_booking_date_requests_active_service['"])/.test(error.message)) {
          return json({ error: "booking_already_requested" }, 409);
        }
        const missingOption = error instanceof Error && /no column named service_option|no such column: service_option/i.test(error.message);
        return json({ error: missingBookingDateTable(error) ? "booking_date_range_unavailable"
          : missingOption ? "booking_service_unavailable" : "booking_create_unavailable" }, 503);
      }
    }
    const slotId = cleanText(body?.slotId, 80);
    const note = cleanText(body?.note, 1000);
    if (!slotId) return json({ error: "validation_failed" }, 400);
    try {
      const slot = await env.DB.prepare(
        "SELECT id,service_slug,slot_date FROM booking_slots WHERE id = ? AND status = 'available' AND slot_date >= date('now')"
      ).bind(slotId).first<{ id: string; service_slug: string; slot_date: string }>();
      if (!slot) return json({ error: "slot_unavailable" }, 409);
      const id = crypto.randomUUID();
      const write = await env.DB.prepare(
        "INSERT INTO bookings (id,customer_id,slot_id,service_slug,customer_note,status) " +
        "SELECT ?,?,s.id,s.service_slug,?,'pending' FROM booking_slots s " +
        "WHERE s.id=? AND s.status='available' AND s.slot_date>=date('now')"
      ).bind(id, customer.id, note, slot.id).run();
      if ((write.meta?.changes ?? 0) !== 1) return json({ error: "slot_unavailable" }, 409);
      return json({ ok: true, booking: { id, status: "pending", slotDate: slot.slot_date }, message: "Request submitted. Your slot is not confirmed until Golden Films approves it." }, 201);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("booking_capacity_reached")) return json({ error: "slot_unavailable" }, 409);
      if (message.includes("UNIQUE constraint failed")) return json({ error: "slot_already_requested" }, 409);
      return json({ error: "booking_create_unavailable" }, 503);
    }
  }

  if (path === "/api/customer/bookings" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const customer = await currentCustomer(request, env);
    if (!customer) return json({ error: "customer_login_required" }, 401);
    try {
      const result = await listBookingRequests(env.DB, { customerId: customer.id });
      return json({ bookings: result.results ?? [] });
    } catch { return json({ error: "customer_bookings_unavailable" }, 503); }
  }

  if (["/api/admin/bookings", "/api/admin/bookings/status", "/api/admin/slots", "/api/admin/slots/status"].includes(path)) {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (path === "/api/admin/bookings" && request.method === "GET") {
      const status = cleanText(url.searchParams.get("status"), 20);
      const allowed = ["pending","confirmed","rejected","cancelled","completed"];
      if (status && !allowed.includes(status)) return json({ error: "invalid_status" }, 400);
      try {
        const result = await listBookingRequests(env.DB, { status });
        return json({ bookings: result.results ?? [] });
      } catch { return json({ error: "admin_bookings_unavailable" }, 503); }
    }
    if (path === "/api/admin/bookings/status" && request.method === "POST") {
      const body = await readAdminJson(request);
      const id = cleanText(body?.id, 80);
      const status = cleanText(body?.status, 20);
      const note = cleanText(body?.adminNote, 1000);
      if (!id || !["confirmed","rejected","cancelled","completed"].includes(status)) return json({ error: "validation_failed" }, 400);
      try {
        let table = "bookings";
        let existing = await env.DB.prepare("SELECT status FROM bookings WHERE id=?").bind(id).first<{ status: string }>();
        if (!existing) {
          table = BOOKING_DATE_REQUEST_TABLE;
          try {
            existing = await env.DB.prepare("SELECT status FROM " + table + " WHERE id=?").bind(id).first<{ status: string }>();
          } catch (error) {
            if (!missingBookingDateTable(error)) throw error;
          }
        }
        if (!existing) return json({ error: "booking_not_found" }, 404);
        const requiredStatus = status === "confirmed" || status === "rejected" ? "pending" : "confirmed";
        if (existing.status !== requiredStatus) return json({ error: status === "confirmed" ? "booking_not_pending" : "booking_state_conflict" }, 409);
        const update = await env.DB.prepare(
          "UPDATE " + table + " SET status=?,admin_note=?,updated_at=datetime('now'),reviewed_at=datetime('now'),reviewed_by=? WHERE id=? AND status=?"
        ).bind(status,note,admin.id,id,requiredStatus).run();
        if ((update.meta?.changes ?? 0) !== 1) return json({ error: "booking_state_conflict" }, 409);
        await env.DB.prepare("INSERT INTO audit_logs (id,admin_user_id,action,target_type,target_id) VALUES (?,?,?,?,?)")
          .bind(crypto.randomUUID(),admin.id,"booking_"+status,"booking",id).run();
        return json({ ok: true, id, status });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message.includes("UNIQUE constraint failed")) return json({ error: "slot_already_booked" }, 409);
        if (message.includes("booking_deposit_not_verified")) return json({ error: "booking_deposit_not_verified" }, 409);
        return json({ error: "booking_status_update_unavailable" }, 503);
      }
    }
    if (path === "/api/admin/slots" && request.method === "GET") {
      try {
        const result = await env.DB.prepare(
          "SELECT s.id,s.service_slug,s.slot_date,s.starts_at,s.ends_at,s.status,s.created_at," +
          "(SELECT COUNT(*) FROM bookings b WHERE b.slot_id=s.id AND b.status IN ('pending','confirmed')) AS active_requests " +
          "FROM booking_slots s ORDER BY s.slot_date DESC,s.starts_at DESC LIMIT 300"
        ).all();
        return json({ slots: result.results ?? [] });
      } catch { return json({ error: "booking_slots_unavailable" }, 503); }
    }
    if (path === "/api/admin/slots" && request.method === "POST") {
      const body = await readAdminJson(request);
      const service = cleanText(body?.serviceSlug,80);
      const date = cleanText(body?.date,10);
      const start = cleanText(body?.startsAt,5);
      const end = cleanText(body?.endsAt,5);
      if (!service || !isValidDate(date) || !date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) || end <= start) {
        return json({ error: "validation_failed" }, 400);
      }
      try {
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO booking_slots (id,service_slug,slot_date,starts_at,ends_at,created_by) VALUES (?,?,?,?,?,?)")
          .bind(id,service,date,start,end,admin.id).run();
        await env.DB.prepare("INSERT INTO audit_logs (id,admin_user_id,action,target_type,target_id) VALUES (?,?,?,?,?)")
          .bind(crypto.randomUUID(),admin.id,"booking_slot_created","booking_slot",id).run();
        return json({ ok: true, id }, 201);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message.includes("UNIQUE constraint failed")) return json({ error: "slot_exists" }, 409);
        return json({ error: "booking_slot_create_unavailable" }, 503);
      }
    }
    if (path === "/api/admin/slots/status" && request.method === "POST") {
      const body = await readAdminJson(request);
      const id = cleanText(body?.id,80);
      const status = cleanText(body?.status,20);
      if (!id || !["available","blocked"].includes(status)) return json({ error: "validation_failed" }, 400);
      try {
        const update = await env.DB.prepare(
          "UPDATE booking_slots SET status=? WHERE id=? " +
          (status === "blocked" ? "AND NOT EXISTS (SELECT 1 FROM bookings WHERE slot_id=booking_slots.id AND status IN ('pending','confirmed'))" : "")
        ).bind(status,id).run();
        if ((update.meta?.changes ?? 0) !== 1) {
          const existing = await env.DB.prepare("SELECT id FROM booking_slots WHERE id=?").bind(id).first<{id:string}>();
          return existing && status === "blocked"
            ? json({ error: "slot_has_active_booking" }, 409)
            : json({ error: "slot_not_found" }, 404);
        }
        return json({ ok: true, id, status });
      } catch { return json({ error: "booking_slot_update_unavailable" }, 503); }
    }
  }
  return null;
}

async function supportedEnquiryStatuses(db: D1Binding): Promise<string[]> {
  const row = await db.prepare(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'enquiries'"
  ).first<{ sql: string }>();
  const definition = row?.sql ?? "";
  if (definition.includes("'read'") && definition.includes("'archived'")) return ["new", "read", "archived"];
  if (definition.includes("'in_progress'") && definition.includes("'closed'")) return ["new", "in_progress", "closed", "spam"];
  return ["new"];
}



async function hasValidMediaSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const asciiAt = (text: string, offset: number) =>
    text.split("").every((character, index) => bytes[offset + index] === character.charCodeAt(0));
  switch (file.type.toLowerCase()) {
    case "image/jpeg": return starts([0xff, 0xd8, 0xff]);
    case "image/png": return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif": return asciiAt("GIF87a", 0) || asciiAt("GIF89a", 0);
    case "image/webp": return asciiAt("RIFF", 0) && asciiAt("WEBP", 8);
    case "video/mp4": return asciiAt("ftyp", 4);
    case "video/webm": return starts([0x1a, 0x45, 0xdf, 0xa3]);
    default: return false;
  }
}

function isSafeExternalMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    const labels = host.split(".");
    const isIpv4Literal = labels.length === 4 && labels.every(label => /^\d{1,3}$/.test(label));
    if (!host || host.startsWith("[") || isIpv4Literal || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) return false;
    const private172 = host.match(/^172\.(\d+)\./);
    if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return false;
    return true;
  } catch {
    return false;
  }
}

function isSafeCoverUrl(value: string): boolean {
  if (isSafeExternalMediaUrl(value)) return true;
  const prefix = "/api/media/projects/";
  if (!value.startsWith(prefix)) return false;
  const parts = value.slice(prefix.length).split("/");
  return parts.length === 2 &&
    /^[0-9a-f-]{36}$/i.test(parts[0]) &&
    /^[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp|gif)$/i.test(parts[1]);
}

const studioImageKeys = new Set(["heroImageUrl", "pageCoverUrl"]);
const studioReelKeys = new Set(["reel1Url", "reel2Url", "reel3Url", "reel4Url"]);
function isStudioMediaUrl(value: string, kind: "image" | "video"): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return false;
    if (!(kind === "video" ? /\.(mp4|webm)$/i : /\.(jpe?g|png|webp|gif)$/i).test(url.pathname)) return false;
    if (url.hostname === "media-assets-4sb.pages.dev") return url.pathname.startsWith(kind === "video" ? "/videos/photography/" : "/images/photography/");
    return url.hostname === "raw.githubusercontent.com" &&
      /^\/prem-pk-dev\/PHOTOGRAPHY-MEDIA\/[0-9a-f]{40}\/(site-assets|projects)\/[a-zA-Z0-9/_-]+\.[a-zA-Z]+$/.test(url.pathname);
  } catch { return false; }
}

const PAGE_COVER_FIELDS = { pageCoverUrl: 500, pageCoverAltEn: 200, pageCoverAltHi: 200 };
const CONTENT_FIELDS: Record<string, Record<string, number>> = {
  home: {
    heroTitleEn: 120, heroTitleHi: 120, heroTextEn: 500, heroTextHi: 500,
    heroImageUrl: 500, heroImageAltEn: 200, heroImageAltHi: 200,
    aboutTitleEn: 120, aboutTitleHi: 120, aboutTextEn: 700, aboutTextHi: 700,
    contactTitleEn: 120, contactTitleHi: 120, contactTextEn: 500, contactTextHi: 500,
  },
  about: { ...PAGE_COVER_FIELDS, titleEn: 120, titleHi: 120, textEn: 1200, textHi: 1200 },
  services: { ...PAGE_COVER_FIELDS, titleEn: 120, titleHi: 120, introEn: 500, introHi: 500 },
  portfolio: { ...PAGE_COVER_FIELDS, titleEn: 120, titleHi: 120, textEn: 700, textHi: 700 },
  showreel: {
    ...PAGE_COVER_FIELDS, titleEn: 120, titleHi: 120, textEn: 700, textHi: 700, videoUrl: 500,
    reel1Url: 500, reel2Url: 500, reel3Url: 500, reel4Url: 500,
    reel1TitleEn: 100, reel2TitleEn: 100, reel3TitleEn: 100, reel4TitleEn: 100,
    reel1TitleHi: 100, reel2TitleHi: 100, reel3TitleHi: 100, reel4TitleHi: 100,
  },
  contact: { ...PAGE_COVER_FIELDS, titleEn: 120, titleHi: 120, textEn: 700, textHi: 700 },
};

function validatePageContent(page: string, raw: unknown): Record<string, string> | null {
  if (!Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, page)) return null;
  const fields = CONTENT_FIELDS[page];
  if (!fields || !raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const keys = Object.keys(input);
  if (!keys.length || keys.some((key) => !Object.prototype.hasOwnProperty.call(fields, key))) return null;
  const output: Record<string, string> = {};
  for (const key of keys) {
    const value = input[key];
    if (typeof value !== "string") return null;
    const clean = value.trim();
    if (clean.length > fields[key] || /<\s*\/?\s*[a-z!][^>]*>/i.test(clean)) return null;
    if (clean && studioImageKeys.has(key) && !isStudioMediaUrl(clean, "image")) return null;
    if (clean && studioReelKeys.has(key) && !isStudioMediaUrl(clean, "video")) return null;
    if (key === "videoUrl" && clean) {
      try {
        const parsed = new URL(clean);
        if (parsed.protocol !== "https:" || !["youtube.com", "www.youtube.com", "youtu.be", "www.youtu.be", "vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(parsed.hostname)) return null;
      } catch { return null; }
    }
    output[key] = clean;
  }
  return output;
}

// The deployed CMS has a CHECK constraint on page_slug in both tables.
// Keep portfolio content in its own namespaced draft, published and revision settings
// so it never changes the homepage or requires rebuilding existing production tables.
const portfolioDraftKey = "cms.portfolio.draft";
const portfolioPublishedKey = "cms.portfolio.published";
const portfolioRevisionPrefix = "cms.portfolio.revision.";
type SettingRow = { setting_key: string; setting_value: string; updated_at: string };
type PortfolioRevision = { id: string; page_slug: "portfolio"; revision_status: "draft" | "published"; changed_by: string; content_json: string; created_at?: string };
function missingPortfolioSettingsTable(error: unknown): boolean {
  return error instanceof Error && /no such table:\s*(?:main\.)?site_settings\b/i.test(error.message);
}
async function portfolioSetting(db: D1Binding, key: string) {
  try {
    return await db.prepare("SELECT setting_key, setting_value, updated_at FROM site_settings WHERE setting_key = ?").bind(key).first<SettingRow>();
  } catch (error) {
    if (missingPortfolioSettingsTable(error)) return null;
    throw error;
  }
}
function writePortfolioSetting(db: D1Binding, key: string, value: string) {
  return db.prepare(
    "INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, datetime('now')) " +
    "ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at"
  ).bind(key, value);
}
async function writePortfolioContent(db: D1Binding, content: Record<string,string>, adminId: string, mode: "draft" | "published", action: string) {
  const value = JSON.stringify(content);
  const id = "portfolio:" + crypto.randomUUID();
  const revision: PortfolioRevision = { id, page_slug: "portfolio", revision_status: mode, changed_by: adminId, content_json: value };
  const statements = [
    writePortfolioSetting(db, mode === "draft" ? portfolioDraftKey : portfolioPublishedKey, value),
    writePortfolioSetting(db, portfolioRevisionPrefix + id, JSON.stringify(revision)),
    db.prepare("INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, ?, 'page', 'portfolio')")
      .bind(crypto.randomUUID(), adminId, action),
  ];
  const result = await db.batch(statements);
  if (result.some(item => !item.success)) throw new Error("portfolio_content_write_failed");
}

const publicAssetIds = new Set(assetSlots.map(slot => slot.id));
const assetKey = (id: string, state: "draft" | "published") => "cms.visual." + id + "." + state;
function parseAssetReplacement(value: unknown): AssetReplacement | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const fields = value as Record<string,unknown>;
  if (Object.keys(fields).some(key => !["url","altEn","altHi"].includes(key))) return null;
  const {url,altEn,altHi} = fields;
  if (typeof url !== "string" || typeof altEn !== "string" || typeof altHi !== "string") return null;
  const clean = {url:url.trim(),altEn:altEn.trim(),altHi:altHi.trim()};
  if (clean.url.length > 500 || clean.altEn.length > 200 || clean.altHi.length > 200 ||
      (clean.url && !isStudioMediaUrl(clean.url,"image")) || /[<>]/.test(clean.altEn + clean.altHi)) return null;
  return clean.url ? clean : {url:"",altEn:"",altHi:""};
}

async function handleSiteAssetsApi(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const publicRead = path === "/api/site-assets" && request.method === "GET";
  const adminRead = path === "/api/admin/site-assets" && request.method === "GET";
  const save = path === "/api/admin/site-assets/save" && request.method === "POST";
  const publish = path === "/api/admin/site-assets/publish" && request.method === "POST";
  if (!publicRead && !adminRead && !save && !publish) return null;
  if (!env.DB) return publicRead ? json({assets:{}}) : json({error:"database_not_configured"},503);
  const db = env.DB;
  const admin = publicRead ? null : await currentAdmin(request,env);
  if (!publicRead && !admin) return json({error:"unauthorized"},401);
  if ((save || publish) && admin?.role !== "owner") return json({error:"forbidden"},403);
  try {
    if (publicRead || adminRead) {
      let rows: SettingRow[];
      try {
        rows = (await db.prepare(publicRead
          ? "SELECT setting_key, setting_value, updated_at FROM site_settings WHERE setting_key GLOB 'cms.visual.*.published'"
          : "SELECT setting_key, setting_value, updated_at FROM site_settings WHERE setting_key GLOB 'cms.visual.*'").all<SettingRow>()).results ?? [];
      } catch (error) {
        if (!missingPortfolioSettingsTable(error)) throw error;
        return publicRead ? json({assets:{}}) : json({error:"asset_settings_unavailable"},503);
      }
      const assets: Record<string,AssetReplacement> = {};
      const drafts: Record<string,AssetReplacement> = {};
      for (const row of rows) {
        const match = /^cms\.visual\.([a-z0-9-]+)\.(draft|published)$/.exec(row.setting_key);
        if (!match || !publicAssetIds.has(match[1]) || (publicRead && match[2] !== "published")) continue;
        try {
          const value = parseAssetReplacement(JSON.parse(row.setting_value));
          if (value) (match[2] === "published" ? assets : drafts)[match[1]] = value;
        } catch { /* An invalid stored row must not break the other assets. */ }
      }
      return json(publicRead ? {assets} : {assets,drafts});
    }
    const body = await readAdminJson(request);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!publicAssetIds.has(id)) return json({error:"invalid_asset_slot"},400);
    const draft = assetKey(id,"draft");
    if (publish) {
      const stored = await portfolioSetting(db,draft);
      if (!stored) return json({error:"draft_not_found"},404);
      const value = parseAssetReplacement(JSON.parse(stored.setting_value));
      const expected = parseAssetReplacement(body?.asset);
      if (!value || !expected || JSON.stringify(value) !== JSON.stringify(expected)) return json({error:"draft_changed"},409);
      const result = await db.batch([
        db.prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) SELECT ?, setting_value, datetime('now') FROM site_settings WHERE setting_key = ? AND setting_value = ? ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at").bind(assetKey(id,"published"),draft,stored.setting_value),
        db.prepare("INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) SELECT ?, ?, 'site_visual_published', 'site_asset', ? WHERE changes() = 1").bind(crypto.randomUUID(),admin?.id,id),
      ]);
      if ((result[0]?.meta?.changes ?? 0) !== 1) return json({error:"draft_changed"},409);
      return json({ok:true,asset:value});
    }
    const value = parseAssetReplacement(body?.asset);
    if (!value) return json({error:"invalid_asset"},400);
    const result = await db.batch([
      writePortfolioSetting(db,draft,JSON.stringify(value)),
      db.prepare("INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'site_visual_saved_draft', 'site_asset', ?)").bind(crypto.randomUUID(),admin?.id,id),
    ]);
    if (result.some(item => !item.success)) throw new Error("asset_draft_write_failed");
    return json({ok:true,asset:value});
  } catch {
    return json({error:"asset_settings_unavailable"},503);
  }
}

async function handleContentApi(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  if (path === "/api/content" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const page = url.searchParams.get("page") ?? "home";
    if (!Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, page)) return json({ error: "invalid_page" }, 400);
    try {
      if (page === "portfolio") {
        const setting = await portfolioSetting(env.DB, portfolioPublishedKey);
        return json({ page, content: setting ? JSON.parse(setting.setting_value) : {} });
      }
      const row = await env.DB.prepare(
        "SELECT published_json, status FROM site_content WHERE page_slug = ?"
      ).bind(page).first<{ published_json: string; status: string }>();
      if (!row || !row.published_json || row.published_json === "{}") return json({ page, content: {} });
      const content: unknown = JSON.parse(row.published_json);
      return json({ page, content: content && typeof content === "object" && !Array.isArray(content) ? content : {} });
    } catch {
      return json({ error: "content_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!await currentAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    try {
      const result = await env.DB.prepare(
        "SELECT page_slug, draft_json, published_json, status, updated_at, published_at FROM site_content ORDER BY page_slug"
      ).all();
      const [draft, published] = await Promise.all([
        portfolioSetting(env.DB, portfolioDraftKey), portfolioSetting(env.DB, portfolioPublishedKey)
      ]);
      const pages = result.results ?? [];
      if (draft || published) pages.push({
        page_slug: "portfolio", draft_json: draft?.setting_value ?? published?.setting_value ?? "{}",
        published_json: published?.setting_value ?? "{}", status: published && published.setting_value === draft?.setting_value ? "published" : "draft",
        updated_at: draft?.updated_at ?? published?.updated_at, published_at: published?.updated_at ?? null
      });
      return json({ pages });
    } catch {
      return json({ error: "content_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content/revisions" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!await currentAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    const page = url.searchParams.get("page") ?? "home";
    const rawLimit = url.searchParams.get("limit") ?? "20";
    const limit = Number(rawLimit);
    if (!Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, page)) return json({ error: "invalid_page" }, 400);
    if (!/^\d+$/.test(rawLimit) || !Number.isInteger(limit) || limit < 1 || limit > 30) {
      return json({ error: "invalid_limit", allowed: "1-30" }, 400);
    }
    try {
      if (page === "portfolio") {
        try {
          const settings = await env.DB.prepare(
          "SELECT setting_key, setting_value, updated_at FROM site_settings WHERE setting_key GLOB 'cms.portfolio.revision.*' ORDER BY updated_at DESC, rowid DESC LIMIT ?"
        ).bind(limit).all<SettingRow>();
        return json({ page, revisions: (settings.results ?? []).map(row => ({
          ...(JSON.parse(row.setting_value) as PortfolioRevision), created_at: row.updated_at
        })) });
        } catch (error) {
          if (missingPortfolioSettingsTable(error)) return json({ page, revisions: [] });
          throw error;
        }
      }
      const result = await env.DB.prepare(
        "SELECT id, page_slug, revision_status, changed_by, created_at, content_json " +
        "FROM site_content_revisions WHERE page_slug = ? ORDER BY created_at DESC LIMIT ?"
      ).bind(page, limit).all();
      return json({ page, revisions: result.results ?? [] });
    } catch {
      return json({ error: "content_revisions_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content/restore" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 8192);
    const revisionId = cleanText(body?.revisionId, 80);
    if (!revisionId) return json({ error: "validation_failed" }, 400);
    try {
      if (/^portfolio:[a-f0-9-]{36}$/.test(revisionId)) {
        const row = await portfolioSetting(env.DB, portfolioRevisionPrefix + revisionId);
        if (!row) return json({ error: "revision_not_found" }, 404);
        const revision = JSON.parse(row.setting_value) as PortfolioRevision;
        const content = validatePageContent("portfolio", JSON.parse(revision.content_json));
        if (!content) return json({ error: "revision_invalid" }, 400);
        await writePortfolioContent(env.DB, content, admin.id, "draft", "content_restored_as_draft");
        return json({ ok: true, page: "portfolio", status: "draft", content });
      }
      const revision = await env.DB.prepare(
        "SELECT id, page_slug, content_json FROM site_content_revisions WHERE id = ?"
      ).bind(revisionId).first<{ id: string; page_slug: string; content_json: string }>();
      if (!revision || !Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, revision.page_slug)) {
        return json({ error: "revision_not_found" }, 404);
      }
      let parsed: unknown;
      try { parsed = JSON.parse(revision.content_json); } catch { return json({ error: "revision_invalid" }, 400); }
      const safeContent = validatePageContent(revision.page_slug, parsed);
      if (!safeContent) return json({ error: "revision_invalid" }, 400);
      const serialized = JSON.stringify(safeContent);
      await env.DB.prepare(
        "INSERT INTO site_content (page_slug, draft_json, status, updated_by, updated_at) VALUES (?, ?, 'draft', ?, datetime('now')) " +
        "ON CONFLICT(page_slug) DO UPDATE SET draft_json = excluded.draft_json, status = 'draft', updated_by = excluded.updated_by, updated_at = datetime('now')"
      ).bind(revision.page_slug, serialized, admin.id).run();
      await env.DB.prepare(
        "INSERT INTO site_content_revisions (id, page_slug, content_json, revision_status, changed_by) VALUES (?, ?, ?, 'draft', ?)"
      ).bind(crypto.randomUUID(), revision.page_slug, serialized, admin.id).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'content_restored_as_draft', 'page', ?)"
      ).bind(crypto.randomUUID(), admin.id, revision.page_slug).run();
      return json({ ok: true, page: revision.page_slug, status: "draft", content: safeContent });
    } catch {
      return json({ error: "content_restore_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content/preview" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!await currentAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    const page = url.searchParams.get("page") ?? "home";
    if (!Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, page)) return json({ error: "invalid_page" }, 400);
    try {
      if (page === "portfolio") {
        const setting = await portfolioSetting(env.DB, portfolioDraftKey);
        if (!setting) return json({ error: "draft_not_found" }, 404);
        return json({ page, preview: true, content: JSON.parse(setting.setting_value) });
      }
      const row = await env.DB.prepare(
        "SELECT draft_json FROM site_content WHERE page_slug = ?"
      ).bind(page).first<{ draft_json: string }>();
      if (!row) return json({ error: "draft_not_found" }, 404);
      const content: unknown = JSON.parse(row.draft_json);
      return json({ page, preview: true, content: content && typeof content === "object" && !Array.isArray(content) ? content : {} });
    } catch {
      return json({ error: "content_preview_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content/save" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 16384);
    const page = cleanText(body?.page, 20);
    const content = validatePageContent(page, body?.content);
    if (!content) return json({ error: "validation_failed", allowedPages: Object.keys(CONTENT_FIELDS) }, 400);
    const serialized = JSON.stringify(content);
    try {
      if (page === "portfolio") {
        await writePortfolioContent(env.DB, content, admin.id, "draft", "content_saved_draft");
        return json({ ok: true, page, status: "draft" });
      }
      await env.DB.prepare(
        "INSERT INTO site_content (page_slug, draft_json, status, updated_by, updated_at) VALUES (?, ?, 'draft', ?, datetime('now')) " +
        "ON CONFLICT(page_slug) DO UPDATE SET draft_json = excluded.draft_json, status = 'draft', updated_by = excluded.updated_by, updated_at = datetime('now')"
      ).bind(page, serialized, admin.id).run();
      await env.DB.prepare(
        "INSERT INTO site_content_revisions (id, page_slug, content_json, revision_status, changed_by) VALUES (?, ?, ?, 'draft', ?)"
      ).bind(crypto.randomUUID(), page, serialized, admin.id).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'content_saved_draft', 'page', ?)"
      ).bind(crypto.randomUUID(), admin.id, page).run();
      return json({ ok: true, page, status: "draft" });
    } catch {
      return json({ error: "content_save_unavailable" }, 503);
    }
  }

  if (path === "/api/admin/content/publish" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    const body = await readAdminJson(request);
    const page = cleanText(body?.page, 20);
    if (!Object.prototype.hasOwnProperty.call(CONTENT_FIELDS, page)) return json({ error: "invalid_page" }, 400);
    try {
      if (page === "portfolio") {
        const setting = await portfolioSetting(env.DB, portfolioDraftKey);
        if (!setting) return json({ error: "draft_not_found" }, 404);
        const content = validatePageContent(page, JSON.parse(setting.setting_value));
        if (!content) return json({ error: "validation_failed" }, 400);
        await writePortfolioContent(env.DB, content, admin.id, "published", "content_published");
        return json({ ok: true, page, status: "published" });
      }
      const result = await env.DB.prepare(
        "UPDATE site_content SET published_json = draft_json, status = 'published', published_at = datetime('now'), updated_at = datetime('now'), updated_by = ? WHERE page_slug = ?"
      ).bind(admin.id, page).run();
      if ((result.meta?.changes ?? 0) !== 1) return json({ error: "draft_not_found" }, 404);
      const row = await env.DB.prepare("SELECT draft_json FROM site_content WHERE page_slug = ?").bind(page).first<{ draft_json: string }>();
      if (!row) return json({ error: "draft_not_found" }, 404);
      await env.DB.prepare(
        "INSERT INTO site_content_revisions (id, page_slug, content_json, revision_status, changed_by) VALUES (?, ?, ?, 'published', ?)"
      ).bind(crypto.randomUUID(), page, row.draft_json, admin.id).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'content_published', 'page', ?)"
      ).bind(crypto.randomUUID(), admin.id, page).run();
      return json({ ok: true, page, status: "published" });
    } catch {
      return json({ error: "content_publish_unavailable" }, 503);
    }
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");

  if (origin) {
    try {
      if (new URL(origin).origin !== url.origin) {
        return json({ error: "origin_not_allowed" }, 403);
      }
    } catch {
      return json({ error: "origin_not_allowed" }, 403);
    }
  }

  if (url.pathname.startsWith("/api/") && !["GET", "POST", "OPTIONS"].includes(request.method) &&
      !(request.method === "PUT" && url.pathname === BOOKING_PAYMENT_PROFILE_PATH)) {
    const response = json({ error: "method_not_allowed" }, 405);
    response.headers.set("Allow", "GET, POST, OPTIONS");
    return response;
  }

  if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }


  if (url.pathname.startsWith("/api/media/") && request.method === "GET") {
    if (!env.DB || !env.MEDIA_BUCKET) return json({ error: "media_storage_not_configured" }, 503);
    let key = "";
    try { key = decodeURIComponent(url.pathname.slice("/api/media/".length)); } catch { return json({ error: "media_not_found" }, 404); }
    if (!/^projects\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp|gif|mp4|webm)$/i.test(key)) {
      return json({ error: "media_not_found" }, 404);
    }
    try {
      const allowed = await env.DB.prepare(
        "SELECT m.media_type FROM project_media m JOIN projects p ON p.id = m.project_id " +
        "WHERE m.original_key = ? AND m.is_public = 1 AND p.status = 'published'"
      ).bind(key).first<{ media_type: string }>();
      if (!allowed) return json({ error: "media_not_found" }, 404);
      const object = await env.MEDIA_BUCKET.get(key);
      if (!object) return json({ error: "media_not_found" }, 404);
      const extension = key.split(".").pop()?.toLowerCase() ?? "";
      const fallbackType: Record<string, string> = {
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
        mp4: "video/mp4", webm: "video/webm",
      };
      return new Response(object.body, {
        headers: {
          "content-type": object.httpMetadata?.contentType || fallbackType[extension] || "application/octet-stream",
          "cache-control": "public, max-age=31536000, immutable",
          "etag": object.httpEtag || "",
          "x-content-type-options": "nosniff",
        }
      });
    } catch {
      return json({ error: "media_unavailable" }, 503);
    }
  }

  const bookingResponse = await handleBookingApi(request, env, url);
  if (bookingResponse) return bookingResponse;

  const adminAuthResponse = await handleAdminAuth(request, env, url);
  if (adminAuthResponse) return adminAuthResponse;
  const siteAssetsResponse = await handleSiteAssetsApi(request, env, url);
  if (siteAssetsResponse) return siteAssetsResponse;
  const contentResponse = await handleContentApi(request, env, url);
  if (contentResponse) return contentResponse;

  if (url.pathname === "/api/health" && request.method === "GET") {
    return json({ status: "ok", service: "golden-films-api" });
  }

  if (url.pathname === "/api/ready" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    try {
      const required: Record<string, string[]> = {
        categories: ["id", "slug", "sort_order", "title_en", "title_hi"],
        projects: ["id", "slug", "category_slug", "cover_image_url", "status", "is_featured", "project_date", "updated_at", "demo_label"],
        project_translations: ["project_id", "locale", "title", "description"],
        project_media: ["id", "project_id", "media_type", "preview_url", "original_key", "alt_en", "alt_hi", "sort_order", "is_public"],
        enquiries: ["id", "name", "email", "phone", "service", "preferred_date", "budget_range", "message", "consent", "status", "created_at", "updated_at"],
        enquiry_rate_limits: ["ip_hash", "window_start", "request_count"],
        admin_users: ["id", "email", "password_hash", "password_salt", "role", "is_active"],
        admin_sessions: ["id", "admin_user_id", "token_hash", "expires_at"],
        admin_setup: ["id", "completed_at"],
        auth_rate_limits: ["rate_key", "window_started_at", "request_count"],
        audit_logs: ["id", "admin_user_id", "action", "target_type", "target_id", "created_at"],
        site_content: ["page_slug", "draft_json", "published_json", "status", "updated_at"],
        site_content_revisions: ["id", "page_slug", "content_json", "revision_status", "created_at"],
      };
      for (const [table, expected] of Object.entries(required)) {
        const info = await env.DB.prepare("PRAGMA table_info(" + table + ")").all<{ name: string }>();
        const actual = new Set((info.results ?? []).map((column) => column.name));
        if (!expected.every((column) => actual.has(column))) throw new Error("incompatible table schema");
      }

      // Customer booking is an optional capability during the staged production rollout.
      // Core API readiness must not be held hostage by a feature that is explicitly fail-closed.
      const bookingRequired: Record<string, string[]> = {
        customer_accounts: ["id", "email", "password_hash", "password_salt", "full_name", "phone", "is_active"],
        customer_sessions: ["id", "customer_id", "token_hash", "expires_at"],
        booking_slots: ["id", "service_slug", "slot_date", "starts_at", "ends_at", "status", "created_by"],
        bookings: ["id", "customer_id", "slot_id", "service_slug", "customer_note", "admin_note", "status", "reviewed_by"],
        booking_rate_limits: ["rate_key", "window_started_at", "request_count"],
      };
      let customerBookingReady = true;
      for (const [table, expected] of Object.entries(bookingRequired)) {
        const info = await env.DB.prepare("PRAGMA table_info(" + table + ")").all<{ name: string }>();
        const actual = new Set((info.results ?? []).map((column) => column.name));
        if (!expected.every((column) => actual.has(column))) customerBookingReady = false;
      }
      const dateRequestInfo = await env.DB.prepare("PRAGMA table_info(" + BOOKING_DATE_REQUEST_TABLE + ")").all<{ name: string }>();
      const dateRequestColumns = new Set((dateRequestInfo.results ?? []).map(column => column.name));
      const bookingDateRangeReady = customerBookingReady && BOOKING_DATE_REQUEST_COLUMNS.every(column => dateRequestColumns.has(column));
      const bookingServiceOptions = bookingDateRangeReady && dateRequestColumns.has("service_option");
      const bookingPayments = bookingDateRangeReady && bookingPaymentsEnabled(env) && await bookingPaymentSchemaReady(env.DB,dateRequestColumns);
      return json({
        status: "ok",
        readiness: "ready",
        schema: "legacy-compatible",
        capabilities: { customerBooking: customerBookingReady, bookingDateRange: bookingDateRangeReady, bookingServiceOptions, bookingPayments },
        disabledFeatures: [
          ...(customerBookingReady ? [] : ["customer_booking"]),
          ...(bookingDateRangeReady ? [] : ["booking_date_range"]),
          ...(bookingPayments ? [] : ["booking_payments"]),
        ],
      });
    } catch {
      return json({ error: "database_schema_incompatible" }, 503);
    }
  }

  if ((url.pathname === "/api/categories" || url.pathname === "/api/v1/categories") && request.method === "GET") {
    const lang = url.searchParams.get("lang") ?? "en";
    if (lang !== "en" && lang !== "hi") return json({ error: "invalid_language", supported: ["en", "hi"] }, 400);
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    try {
      const result = await env.DB.prepare(
        `SELECT c.id, c.slug, c.title_en, c.title_hi, c.description_en, c.description_hi, c.sort_order,
          CASE
            WHEN c.slug IN ('wedding-photography', 'pre-wedding-photography', 'portrait-personal-photography', 'fashion-model-photography', 'event-photography', 'product-photography', 'commercial-photography') THEN 'photography'
            WHEN c.slug IN ('cinematic-wedding-films', 'event-videography', 'promotional-commercial-videos', 'reels-short-form-videos', 'other-projects') THEN 'videography'
            ELSE 'editing'
          END AS group_name
         FROM categories c
         ORDER BY c.sort_order, c.title_en`
      ).all();
      return json({ categories: result.results ?? [], lang });
    } catch {
      return json({ error: "categories_unavailable" }, 503);
    }
  }

  if ((url.pathname === "/api/projects" || url.pathname === "/api/v1/projects") && request.method === "GET") {
    const rawLimit = url.searchParams.get("limit") ?? "24";
    const limit = Number(rawLimit);
    if (!/^\d+$/.test(rawLimit) || !Number.isInteger(limit) || limit < 1 || limit > 48) {
      return json({ error: "invalid_limit", allowed: "1-48" }, 400);
    }
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const category = url.searchParams.get("category");
    try {
      const baseSql =
        "SELECT p.id, p.slug, p.category_slug, p.cover_image_url, p.status, p.is_featured AS is_featured, " +
        "p.location, p.project_date, p.updated_at, en.title AS title_en, en.description AS description_en, " +
        "hi.title AS title_hi, hi.description AS description_hi " +
        "FROM projects p LEFT JOIN project_translations en ON en.project_id = p.id AND en.locale = 'en' " +
        "LEFT JOIN project_translations hi ON hi.project_id = p.id AND hi.locale = 'hi' " +
        "WHERE p.status = 'published' ";
      const query = category
        ? env.DB.prepare(baseSql + "AND p.category_slug = ? ORDER BY p.is_featured DESC, p.updated_at DESC LIMIT ?").bind(category, limit)
        : env.DB.prepare(baseSql + "ORDER BY p.is_featured DESC, p.updated_at DESC LIMIT ?").bind(limit);
      const result = await query.all();
      const media = await env.DB.prepare(
        "SELECT m.id, m.project_id, m.media_type, m.preview_url, m.alt_en, m.alt_hi, m.sort_order " +
        "FROM project_media m JOIN projects p ON p.id = m.project_id " +
        "WHERE p.status = 'published' AND m.is_public = 1 ORDER BY m.project_id, m.sort_order"
      ).all();
      return json({ projects: result.results ?? [], media: media.results ?? [] });
    } catch {
      return json({ error: "projects_unavailable" }, 503);
    }
  }

  if ((url.pathname === "/api/enquiries" || url.pathname === "/api/v1/enquiries") && request.method === "POST") {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
      return json({ error: "content_type_must_be_application_json" }, 415);
    }

    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_ENQUIRY_BODY_BYTES) return json({ error: "request_too_large" }, 413);

    const bodyRead = await readLimitedBody(request);
    if (bodyRead.tooLarge) return json({ error: "request_too_large" }, 413);
    if (bodyRead.invalid || bodyRead.text === undefined) return json({ error: "invalid_json" }, 400);

    let raw: unknown;
    try {
      raw = JSON.parse(bodyRead.text);
    } catch {
      return json({ error: "invalid_json" }, 400);
    }

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return json({ error: "validation_failed" }, 400);
    }

    const body = raw as Record<string, unknown>;
    if (cleanText(body.website, 200)) return json({ ok: true, message: "Enquiry received." }, 201);

    const input: EnquiryInput = {
      name: cleanText(body.name, 80),
      email: cleanText(body.email, 254).toLowerCase(),
      phone: cleanText(body.phone, 30),
      service: cleanText(body.service, 80),
      eventDate: cleanText(body.eventDate, 10),
      budgetRange: cleanText(body.budgetRange, 60),
      message: cleanText(body.message, 3000),
    };
    const allowedServices = new Set([
      "photography", "videography", "photo-editing", "video-editing"
    ]);
    const consent = body.consent === true;
    const phoneValue = input.phone ?? "";
    const phoneDigitCount = phoneValue.replace(/\D/g, "").length;
    const validPhone = !phoneValue || (/^[+()\d .-]{7,30}$/.test(phoneValue) && phoneDigitCount >= 7);
    const valid =
      input.name.length >= 2 &&
      Boolean(input.email || input.phone) &&
      (!input.email || isValidEmail(input.email)) &&
      validPhone &&
      allowedServices.has(input.service) &&
      input.message.length >= 10 &&
      isValidDate(input.eventDate ?? "") &&
      consent;
    if (!valid) return json({ error: "validation_failed" }, 400);

    if (!env.DB) return json({ error: "database_not_configured" }, 503);

    // Verify the legacy live schema before any rate-limit or enquiry write.
    // The consent column is deliberately required; it is added by the reviewed forward migration.
    let enquiryDateColumn: "preferred_date" | "event_date" = "preferred_date";
    try {
      const columns = await env.DB.prepare("PRAGMA table_info(enquiries)").all<{ name: string }>();
      const names = new Set((columns.results ?? []).map((column) => column.name));
      const required = ["id", "name", "email", "phone", "service", "budget_range", "message", "consent", "status", "created_at", "updated_at"];
      if (!required.every((column) => names.has(column))) throw new Error("incompatible enquiries schema");
      if (names.has("preferred_date")) enquiryDateColumn = "preferred_date";
      else if (names.has("event_date")) enquiryDateColumn = "event_date";
      else throw new Error("missing event date column");
      const limits = await env.DB.prepare("PRAGMA table_info(enquiry_rate_limits)").all<{ name: string }>();
      const limitNames = new Set((limits.results ?? []).map((column) => column.name));
      if (!["ip_hash", "window_start", "request_count"].every((column) => limitNames.has(column))) throw new Error("incompatible rate-limit schema");
    } catch {
      return json({ error: "database_schema_incompatible" }, 503);
    }

    const rateLimitResponse = await enforceEnquiryRateLimit(request, env);
    if (rateLimitResponse) return rateLimitResponse;
    if (!env.DB) return json({ error: "database_not_configured" }, 503);

    const id = crypto.randomUUID();
    try {
      await env.DB.prepare(
        "INSERT INTO enquiries (id, name, email, phone, service, " + enquiryDateColumn + ", budget_range, message, consent, status, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'new', datetime('now'), datetime('now'))"
      ).bind(
        id,
        input.name,
        input.email || "",
        input.phone || "",
        input.service,
        input.eventDate || null,
        input.budgetRange || "",
        input.message,
      ).run();
      return json({ ok: true, id, message: "Enquiry received. We will get back to you." }, 201);
    } catch {
      return json({ error: "enquiry_storage_unavailable" }, 503);
    }
  }


  if (url.pathname === "/api/admin/enquiries" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const rawLimit = url.searchParams.get("limit") ?? "50";
    const rawOffset = url.searchParams.get("offset") ?? "0";
    const limit = Number(rawLimit);
    const offset = Number(rawOffset);
    if (!/^\d+$/.test(rawLimit) || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
        !/^\d+$/.test(rawOffset) || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
      return json({ error: "invalid_pagination" }, 400);
    }
    const status = url.searchParams.get("status") ?? "";
    try {
      const allowedStatuses = await supportedEnquiryStatuses(env.DB);
      if (status && !allowedStatuses.includes(status)) {
        return json({ error: "invalid_status", allowed: allowedStatuses }, 400);
      }
      const schema = await env.DB.prepare("PRAGMA table_info(enquiries)").all<{ name: string }>();
      const columns = new Set((schema.results ?? []).map((column) => column.name));
      const required = ["id", "name", "email", "phone", "service", "budget_range", "message", "status", "created_at", "updated_at"];
      if (!required.every((column) => columns.has(column))) return json({ error: "database_schema_incompatible" }, 503);
      const dateColumn = columns.has("preferred_date") ? "preferred_date" : columns.has("event_date") ? "event_date" : null;
      if (!dateColumn) return json({ error: "database_schema_incompatible" }, 503);
      const statement = status
        ? env.DB.prepare(
          "SELECT id, name, email, phone, service, " + dateColumn + " AS event_date, budget_range, message, status, created_at, updated_at " +
          "FROM enquiries WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?"
        ).bind(status, limit, offset)
        : env.DB.prepare(
          "SELECT id, name, email, phone, service, " + dateColumn + " AS event_date, budget_range, message, status, created_at, updated_at " +
          "FROM enquiries ORDER BY created_at DESC LIMIT ? OFFSET ?"
        ).bind(limit, offset);
      const result = await statement.all();
      const count = await env.DB.prepare(
        "SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status"
      ).all<{ status: string; count: number }>();
      return json({ enquiries: result.results ?? [], counts: count.results ?? [], allowedStatuses, limit, offset });
    } catch {
      return json({ error: "enquiries_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/enquiries/status" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request);
    const id = cleanText(body?.id, 80);
    const status = cleanText(body?.status, 20);
    try {
      const allowedStatuses = await supportedEnquiryStatuses(env.DB);
      if (!id || !allowedStatuses.includes(status)) {
        return json({ error: "validation_failed", allowedStatuses }, 400);
      }
      const columns = await env.DB.prepare("PRAGMA table_info(enquiries)").all<{ name: string }>();
      const available = new Set((columns.results ?? []).map((column) => column.name));
      if (!["id", "status", "updated_at"].every((column) => available.has(column))) {
        return json({ error: "database_schema_incompatible" }, 503);
      }
      const update = await env.DB.prepare(
        "UPDATE enquiries SET status = ?, updated_at = datetime('now') WHERE id = ?"
      ).bind(status, id).run();
      if ((update.meta?.changes ?? 0) !== 1) return json({ error: "enquiry_not_found" }, 404);
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, ?, 'enquiry', ?)"
      ).bind(crypto.randomUUID(), admin.id, "enquiry_status_" + status, id).run();
      return json({ ok: true, id, status });
    } catch {
      return json({ error: "enquiry_update_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!await currentAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    try {
      const result = await env.DB.prepare(
        "SELECT p.id, p.slug, p.category_slug, p.cover_image_url, p.status, p.is_featured, p.location, p.project_date, p.demo_label, p.created_at, p.updated_at, " +
        "en.title AS title_en, en.description AS description_en, hi.title AS title_hi, hi.description AS description_hi " +
        "FROM projects p LEFT JOIN project_translations en ON en.project_id = p.id AND en.locale = 'en' " +
        "LEFT JOIN project_translations hi ON hi.project_id = p.id AND hi.locale = 'hi' " +
        "ORDER BY p.updated_at DESC LIMIT 100"
      ).all();
      const categories = await env.DB.prepare("SELECT slug, title_en, title_hi FROM categories ORDER BY sort_order, title_en").all();
      const media = await env.DB.prepare(
        "SELECT id, project_id, media_type, preview_url, alt_en, alt_hi, sort_order, is_public, created_at FROM project_media ORDER BY project_id, sort_order"
      ).all();
      const counts = await env.DB.prepare(
        "SELECT p.category_slug AS slug, COUNT(*) AS image_count FROM project_media m JOIN projects p ON p.id = m.project_id " +
        "WHERE m.media_type = 'image' GROUP BY p.category_slug"
      ).all<{ slug: string; image_count: number }>();
      return json({
        projects: result.results ?? [], categories: categories.results ?? [], media: media.results ?? [],
        categoryImageLimit: CATEGORY_IMAGE_LIMIT,
        categoryImageCounts: Object.fromEntries((counts.results ?? []).map(row => [row.slug, row.image_count])),
      });
    } catch {
      return json({ error: "projects_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/save" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 8192);
    const slug = cleanText(body?.slug, 80).toLowerCase();
    const categorySlug = cleanText(body?.categorySlug, 80);
    const titleEn = cleanText(body?.titleEn, 120);
    const titleHi = cleanText(body?.titleHi, 120);
    const descriptionEn = cleanText(body?.descriptionEn, 2000);
    const descriptionHi = cleanText(body?.descriptionHi, 2000);
    const coverImageUrl = cleanText(body?.coverImageUrl, 1000);
    const status = cleanText(body?.status, 20);
    const location = cleanText(body?.location, 120);
    const projectDate = cleanText(body?.projectDate, 10);
    const demoLabel = cleanText(body?.demoLabel, 80) || "Portfolio";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !categorySlug || !titleEn || !titleHi ||
        ((status === "published" || coverImageUrl) && !isSafeCoverUrl(coverImageUrl)) || !["draft", "published"].includes(status) ||
        (projectDate && !isValidDate(projectDate))) {
      return json({ error: "validation_failed" }, 400);
    }
    if (status === "published" && admin.role !== "owner") return json({ error: "forbidden" }, 403);
    try {
      const existing = await env.DB.prepare("SELECT id, status FROM projects WHERE slug = ?").bind(slug).first<{ id: string; status: string }>();
      if (existing?.status === "published" && admin.role !== "owner") return json({ error: "forbidden" }, 403);
      const category = await env.DB.prepare("SELECT slug FROM categories WHERE slug = ?").bind(categorySlug).first<{ slug: string }>();
      if (!category) return json({ error: "invalid_category" }, 400);
      const projectId = crypto.randomUUID();
      // The Preview D1 still has required legacy columns category_id and cover_object_key;
      // the newer D1 schema has category_slug and cover_image_url instead. Build the
      // INSERT from the actual table shape so both supported schemas remain writable.
      const projectInfo = await env.DB.prepare("PRAGMA table_info(projects)").all<{ name: string }>();
      const projectColumns = new Set((projectInfo.results ?? []).map((column) => column.name));
      const projectValues: Array<[string, unknown]> = [["id", projectId], ["slug", slug]];
      const addProjectValue = (column: string, value: unknown) => {
        if (projectColumns.has(column)) projectValues.push([column, value]);
      };
      addProjectValue("category_id", categorySlug);
      addProjectValue("category_slug", categorySlug);
      addProjectValue("cover_object_key", `github-cover/${slug}`);
      addProjectValue("cover_image_url", coverImageUrl);
      addProjectValue("status", status);
      addProjectValue("is_featured", body?.isFeatured === true ? 1 : 0);
      addProjectValue("location", location || null);
      addProjectValue("project_date", projectDate || null);
      addProjectValue("demo_label", demoLabel);
      const insertColumns = projectValues.map(([column]) => column);
      const insertValues = projectValues.map(([, value]) => value);
      const insertExpressions = insertValues.map(() => "?");
      if (projectColumns.has("updated_at")) {
        insertColumns.push("updated_at");
        insertExpressions.push("datetime('now')");
      }
      const updateColumns = insertColumns.filter((column) => !["id", "slug"].includes(column));
      const updateAssignments = updateColumns.map((column) =>
        column === "updated_at" ? "updated_at = datetime('now')" : column === "cover_image_url" ? "cover_image_url = COALESCE(NULLIF(excluded.cover_image_url, ''), projects.cover_image_url)" : `${column} = excluded.${column}`
      );
      const categoryMoveGuard = projectColumns.has("category_slug")
        ? " WHERE projects.category_slug = excluded.category_slug OR NOT EXISTS (" +
          "SELECT 1 FROM project_media WHERE project_id = projects.id AND media_type = 'image') OR (" +
          categoryImageCountSql + "excluded.category_slug) + (" +
          "SELECT COUNT(*) FROM project_media WHERE project_id = projects.id AND media_type = 'image') <= ?"
        : "";
      const insertSql =
        `INSERT INTO projects (${insertColumns.join(", ")}) VALUES (${insertExpressions.join(", ")}) ` +
        `ON CONFLICT(slug) DO UPDATE SET ${updateAssignments.join(", ")}${categoryMoveGuard} RETURNING id`;
      const project = await env.DB.prepare(insertSql).bind(...insertValues, ...(categoryMoveGuard ? [CATEGORY_IMAGE_LIMIT] : []))
        .first<{ id: string }>();
      if (!project?.id) return categoryMoveGuard ? categoryImageLimitResponse() : json({ error: "project_save_unavailable" }, 503);
      // Production's legacy D1 schema has only (project_id, locale, title, description),
      // while fresh installs retain the legacy NOT NULL language column as well.
      // Detect the deployed shape instead of assuming one schema across environments.
      const translationInfo = await env.DB.prepare("PRAGMA table_info(project_translations)").all<{ name: string }>();
      const hasLanguageColumn = (translationInfo.results ?? []).some((column) => column.name === "language");
      const translationSql = hasLanguageColumn
        ? "INSERT INTO project_translations (project_id, language, locale, title, description) VALUES (?, ?, ?, ?, ?) " +
          "ON CONFLICT(project_id, locale) DO UPDATE SET title = excluded.title, description = excluded.description"
        : "INSERT INTO project_translations (project_id, locale, title, description) VALUES (?, ?, ?, ?) " +
          "ON CONFLICT(project_id, locale) DO UPDATE SET title = excluded.title, description = excluded.description";
      if (hasLanguageColumn) {
        await env.DB.prepare(translationSql).bind(project.id, "en", "en", titleEn, descriptionEn).run();
        await env.DB.prepare(translationSql).bind(project.id, "hi", "hi", titleHi, descriptionHi).run();
      } else {
        await env.DB.prepare(translationSql).bind(project.id, "en", titleEn, descriptionEn).run();
        await env.DB.prepare(translationSql).bind(project.id, "hi", titleHi, descriptionHi).run();
      }
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, ?, 'project', ?)"
      ).bind(crypto.randomUUID(), admin.id, status === "published" ? "project_published" : "project_saved_draft", project.id).run();
      return json({ ok: true, id: project.id, slug, status });
    } catch {
      return json({ error: "project_save_unavailable" }, 503);
    }
  }


  if (url.pathname === "/api/admin/media-library" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    try {
      return json({ items: await listReusableMedia(env.MEDIA_GITHUB_TOKEN), source: "github" });
    } catch {
      // The saved-media listing is read-only and only emits validated, pinned
      // URLs from our public repo. One missing legacy table must not break it.
      const queries = [
        "SELECT cover_image_url AS url FROM projects ORDER BY updated_at DESC LIMIT 250",
        "SELECT preview_url AS url FROM project_media ORDER BY created_at DESC LIMIT 750",
        "SELECT j.value AS url FROM site_content c, json_each(CASE WHEN json_valid(c.draft_json) THEN c.draft_json ELSE '{}' END) j WHERE j.key IN ('heroImageUrl','pageCoverUrl','videoUrl','reel1Url','reel2Url','reel3Url','reel4Url') UNION SELECT j.value AS url FROM site_content c, json_each(CASE WHEN json_valid(c.published_json) THEN c.published_json ELSE '{}' END) j WHERE j.key IN ('heroImageUrl','pageCoverUrl','videoUrl','reel1Url','reel2Url','reel3Url','reel4Url') LIMIT 160",
        "SELECT json_extract(CASE WHEN json_valid(setting_value) THEN setting_value ELSE '{}' END,'$.url') AS url FROM site_settings WHERE substr(setting_key,1,11) = 'cms.visual.' ORDER BY updated_at DESC LIMIT 150",
      ];
      const db = env.DB;
      const found = await Promise.allSettled(queries.map(async sql=>db.prepare(sql).all<{url:unknown}>()));
      const items = reusableSavedMedia(found.flatMap(value=>value.status==="fulfilled" ? (value.value.results ?? []).map(row=>row.url) : []));
      return items.length ? json({items, source:"saved"}) : json({error:"media_library_unavailable"},503);
    }
  }

  if (url.pathname === "/api/admin/projects/media/upload" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    if (!env.MEDIA_GITHUB_TOKEN) return json({ error: "media_storage_not_configured" }, 503);
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > 20 * 1024 * 1024 + 64 * 1024) return json({ error: "file_too_large" }, 413);
    let form: FormData;
    try { form = await request.formData(); } catch { return json({ error: "invalid_multipart_form" }, 400); }
    if (form.get("publicAssetAcknowledged") !== "true") return json({ error: "public_upload_consent_required" }, 400);
    const file = form.get("file");
    const projectId = cleanText(form.get("projectId"), 80);
    const siteAsset = cleanText(form.get("siteAsset"), 12);
    if (siteAsset && (projectId || !["hero", "reel"].includes(siteAsset))) return json({ error: "validation_failed" }, 400);
    const altEn = cleanText(form.get("altEn"), 250);
    const altHi = cleanText(form.get("altHi"), 250);
    const sortOrder = Number(form.get("sortOrder") ?? "0");
    const isPublic = form.get("isPublic") === "true";
    const isCover = form.get("isCover") === "true";
    if (!file || typeof file === "string" || (!projectId && !siteAsset)) return json({ error: "validation_failed" }, 400);
    if (file.size < 1 || file.size > 20 * 1024 * 1024) return json({ error: "file_too_large", maxBytes: 20 * 1024 * 1024 }, 413);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) return json({ error: "validation_failed" }, 400);
    const mimeExtensions: Record<string, string> = {
      "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
      "video/mp4": "mp4", "video/webm": "webm",
    };
    const mimeType = file.type.toLowerCase();
    const extension = mimeExtensions[mimeType];
    if (!extension) return json({ error: "unsupported_media_type", allowed: Object.keys(mimeExtensions) }, 415);
    const mediaType = mimeType.startsWith("video/") ? "video" : "image";
    if ((siteAsset === "hero" && mediaType !== "image") || (siteAsset === "reel" && mediaType !== "video")) return json({ error: "unsupported_media_type" }, 415);
    if (!await hasValidMediaSignature(file)) return json({ error: "file_signature_mismatch" }, 415);
    if (isCover && mediaType !== "image") return json({ error: "cover_must_be_image" }, 400);
    if (isCover && !isPublic) return json({ error: "cover_must_be_public" }, 400);

    try {
      if (!siteAsset) {
        const project = await env.DB.prepare("SELECT id, status FROM projects WHERE id = ?")
          .bind(projectId).first<{ id: string; status: string }>();
        if (!project) return json({ error: "project_not_found" }, 404);
        if (mediaType === "image") {
          // Fast rejection so a full category never needs a GitHub PUT.
          const count = await env.DB.prepare(countProjectCategoryImagesSql.replace("COUNT(*)", "COUNT(*) AS image_count"))
            .bind(projectId).first<{ image_count: number }>();
          if ((count?.image_count ?? 0) >= CATEGORY_IMAGE_LIMIT) return categoryImageLimitResponse();
        }
      }

      const id = crypto.randomUUID();
      const key = (siteAsset ? "site-assets/" + siteAsset + "/" : "projects/" + projectId + "/") + id + "." + extension;
      const encodedPath = key.split("/").map(encodeURIComponent).join("/");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const githubUploadUrl =
        "https://api.github.com/repos/prem-pk-dev/PHOTOGRAPHY-MEDIA/contents/" + encodedPath;
      const githubUploadInit: RequestInit = {
        method: "PUT",
        headers: {
          "accept": "application/vnd.github+json",
          "user-agent": "Photography-Media-Uploader/1.0",
          "authorization": "Bearer " + env.MEDIA_GITHUB_TOKEN,
          "content-type": "application/json",
          "x-github-api-version": "2022-11-28",
        },
        body: JSON.stringify({
          message: (siteAsset ? "Upload site media " : "Upload portfolio media ") + id,
          content: bytesToBase64(bytes),
          branch: "main",
        }),
      };
      // GitHub can return 409 when another upload advances main between
      // preparing the Contents API write and updating the branch ref. The
      // destination path is unique, so retry the identical PUT a few times.
      let uploadResponse: Response;
      for (let attempt = 0; ; attempt += 1) {
        uploadResponse = await fetch(githubUploadUrl, githubUploadInit);
        if (uploadResponse.status !== 409 || attempt >= 2) break;
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      }
      if (!uploadResponse.ok) {
        const githubBody = await uploadResponse.text().catch(() => "");
        let githubError: { message?: unknown } | null = null;
        try {
          githubError = JSON.parse(githubBody) as { message?: unknown };
        } catch {
          githubError = null;
        }
        const fallbackMessage = githubBody.replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim();
        const githubMessage = typeof githubError?.message === "string"
          ? githubError.message.slice(0, 240)
          : (fallbackMessage || "GitHub rejected the repository upload.").slice(0, 240);
        return json({
          error: "media_repository_upload_failed",
          githubStatus: uploadResponse.status,
          githubMessage,
          githubRequestId: uploadResponse.headers.get("x-github-request-id") || undefined,
        }, 503);
      }
      const uploaded = await uploadResponse.json() as {
        content?: { sha?: string };
        commit?: { sha?: string };
      };
      const blobSha = uploaded.content?.sha;
      const commitSha = uploaded.commit?.sha;
      if (!blobSha || !commitSha) return json({ error: "media_repository_response_invalid" }, 503);

      const previewUrl = "https://raw.githubusercontent.com/prem-pk-dev/PHOTOGRAPHY-MEDIA/" +
        commitSha + "/" + encodedPath;
      if (siteAsset) {
        try {
          await env.DB.prepare("INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'site_asset_uploaded', 'site_asset', ?)")
            .bind(crypto.randomUUID(), admin.id, id).run();
        } catch {
          // The file already exists in the public repository; give the owner its URL rather than requesting a duplicate upload.
          return json({ ok: true, previewUrl, auditRecorded: false }, 201);
        }
        return json({ ok: true, previewUrl, auditRecorded: true }, 201);
      }
      const statements = [
        env.DB.prepare(insertProjectMediaSql)
          .bind(id, projectId, mediaType, previewUrl, key, altEn, altHi, sortOrder, isPublic ? 1 : 0, mediaType, projectId, CATEGORY_IMAGE_LIMIT),
        ...(isCover ? [env.DB.prepare(
          "UPDATE projects SET cover_image_url = ?, updated_at = datetime('now') " +
          "WHERE id = ? AND EXISTS (SELECT 1 FROM project_media WHERE id = ?)"
        ).bind(previewUrl, projectId, id)] : []),
        env.DB.prepare(
          "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) " +
          "SELECT ?, ?, ?, 'media', ? WHERE EXISTS (SELECT 1 FROM project_media WHERE id = ?)"
        ).bind(crypto.randomUUID(), admin.id, isPublic ? "media_uploaded_public" : "media_uploaded_draft", id, id),
      ];
      let categoryFull = false;
      try {
        const results = await env.DB.batch(statements);
        categoryFull = results[0]?.meta?.changes === 0;
        if (categoryFull) throw new Error("category_image_limit");
      } catch {
        // Compensate for a repository upload whose D1 metadata transaction failed.
        // A missing file means a previous compensation attempt already succeeded.
        let cleanupConfirmed = false;
        let cleanupStatus = 0;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const cleanup = await fetch(
              "https://api.github.com/repos/prem-pk-dev/PHOTOGRAPHY-MEDIA/contents/" + encodedPath,
              {
                method: "DELETE",
                headers: {
                  "accept": "application/vnd.github+json",
                  "user-agent": "Photography-Media-Uploader/1.0",
                  "authorization": "Bearer " + env.MEDIA_GITHUB_TOKEN,
                  "content-type": "application/json",
                  "x-github-api-version": "2022-11-28",
                },
                body: JSON.stringify({
                  message: "Rollback failed media metadata " + id,
                  sha: blobSha,
                  branch: "main",
                }),
              },
            );
            cleanupStatus = cleanup.status;
            if (cleanup.ok || cleanup.status === 404) {
              cleanupConfirmed = true;
              break;
            }
            if (cleanup.status !== 409 && cleanup.status < 500) break;
          } catch {
            cleanupStatus = 0;
          }
        }
        if (!cleanupConfirmed) {
          // Do not silently report a normal upload failure when the public file may remain.
          console.error("media_upload_compensation_failed", {
            mediaId: id,
            repositoryPath: key,
            blobSha,
            githubStatus: cleanupStatus || undefined,
          });
          return json({
            error: "media_upload_cleanup_required",
            cleanupRequired: true,
            mediaId: id,
            repositoryPath: key,
            blobSha,
            githubStatus: cleanupStatus || undefined,
          }, 503);
        }
        return categoryFull ? categoryImageLimitResponse() : json({ error: "media_metadata_save_failed", cleanupConfirmed: true }, 503);
      }
      return json({ ok: true, id, previewUrl, mediaType, isPublic, isCover }, 201);
    } catch {
      return json({ error: "media_upload_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/media/delete" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    if (!env.MEDIA_GITHUB_TOKEN) return json({ error: "media_repository_not_configured" }, 503);
    const body = await readAdminJson(request, 4096);
    const id = cleanText(body?.id, 80);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return json({ error: "validation_failed" }, 400);
    }
    try {
      const current = await env.DB.prepare(
        "SELECT m.project_id, m.preview_url, m.original_key, p.cover_image_url " +
        "FROM project_media m JOIN projects p ON p.id = m.project_id WHERE m.id = ?"
      ).bind(id).first<{
        project_id: string; preview_url: string; original_key: string | null; cover_image_url: string;
      }>();
      if (!current) return json({ error: "media_not_found" }, 404);
      if (current.preview_url === current.cover_image_url) {
        return json({ error: "replace_cover_before_deleting" }, 409);
      }
      const key = current.original_key;
      const keyMatch = key?.match(/^projects\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(?:jpg|png|webp|gif|mp4|webm)$/i);
      if (!key || !keyMatch || keyMatch[1] !== current.project_id || keyMatch[2] !== id ||
          !current.preview_url.startsWith("https://raw.githubusercontent.com/prem-pk-dev/PHOTOGRAPHY-MEDIA/") ||
          !current.preview_url.endsWith("/" + key)) {
        return json({ error: "media_repository_file_not_managed" }, 409);
      }
      const encodedPath = key.split("/").map(encodeURIComponent).join("/");
      const githubUrl = "https://api.github.com/repos/prem-pk-dev/PHOTOGRAPHY-MEDIA/contents/" + encodedPath;
      const headers = {
        "accept": "application/vnd.github+json",
        "user-agent": "Photography-Media-Uploader/1.0",
        "authorization": "Bearer " + env.MEDIA_GITHUB_TOKEN,
        "x-github-api-version": "2022-11-28",
      };
      const lookup = await fetch(githubUrl, { method: "GET", headers });
      if (lookup.status !== 404) {
        if (!lookup.ok) return json({ error: "media_repository_lookup_failed", githubStatus: lookup.status }, 503);
        const remote = await lookup.json() as { sha?: string };
        if (!remote.sha) return json({ error: "media_repository_response_invalid" }, 503);
        const removal = await fetch(githubUrl, {
          method: "DELETE",
          headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify({ message: "Permanently delete portfolio media " + id, sha: remote.sha, branch: "main" }),
        });
        if (!removal.ok && removal.status !== 404) {
          return json({ error: "media_repository_delete_failed", githubStatus: removal.status }, 503);
        }
      }
      // A retry after GitHub deletion but before D1 cleanup sees 404 and safely
      // completes metadata cleanup. The path is bound to this exact project/media ID.
      const results = await env.DB.batch([
        env.DB.prepare(
          "DELETE FROM project_media WHERE id = ? AND NOT EXISTS (" +
          "SELECT 1 FROM projects WHERE id = ? AND cover_image_url = ?)"
        ).bind(id, current.project_id, current.preview_url),
        env.DB.prepare(
          "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) " +
          "SELECT ?, ?, 'media_permanently_deleted', 'media', ? WHERE changes() = 1"
        ).bind(crypto.randomUUID(), admin.id, id),
      ]);
      if ((results[0]?.meta?.changes ?? 0) !== 1) {
        return json({ error: "replace_cover_before_deleting" }, 409);
      }
      return json({ ok: true, id, deletedFromRepository: true });
    } catch {
      return json({ error: "media_delete_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/media/alt-text" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 4096);
    const id = cleanText(body?.id, 80);
    const altEn = cleanText(body?.altEn, 250);
    const altHi = cleanText(body?.altHi, 250);
    if (!id) return json({ error: "validation_failed" }, 400);
    try {
      const current = await env.DB.prepare("SELECT id FROM project_media WHERE id = ?").bind(id).first<{ id: string }>();
      if (!current) return json({ error: "media_not_found" }, 404);
      const results = await env.DB.batch([
        env.DB.prepare("UPDATE project_media SET alt_en = ?, alt_hi = ? WHERE id = ?").bind(altEn, altHi, id),
        env.DB.prepare("INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'media_alt_text_updated', 'media', ?)").bind(crypto.randomUUID(), admin.id, id),
      ]);
      if ((results[0]?.meta?.changes ?? 0) !== 1) return json({ error: "media_not_found" }, 404);
      return json({ ok: true, id });
    } catch {
      return json({ error: "media_alt_text_update_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/media" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 4096);
    const projectId = cleanText(body?.projectId, 80);
    const mediaType = cleanText(body?.mediaType, 10);
    const previewUrl = cleanText(body?.previewUrl, 1000);
    const altEn = cleanText(body?.altEn, 250);
    const altHi = cleanText(body?.altHi, 250);
    const sortOrder = Number(body?.sortOrder ?? 0);
    if (!projectId || !["image", "video"].includes(mediaType) || !isSafeExternalMediaUrl(previewUrl) ||
        !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
      return json({ error: "validation_failed" }, 400);
    }
    if (body?.isPublic === true && admin.role !== "owner") return json({ error: "forbidden" }, 403);
    try {
      const project = await env.DB.prepare("SELECT id FROM projects WHERE id = ?").bind(projectId).first<{ id: string }>();
      if (!project) return json({ error: "project_not_found" }, 404);
      const id = crypto.randomUUID();
      const inserted = await env.DB.prepare(insertProjectMediaSql)
        .bind(id, projectId, mediaType, previewUrl, null, altEn, altHi, sortOrder, body?.isPublic === true ? 1 : 0, mediaType, projectId, CATEGORY_IMAGE_LIMIT).run();
      if (inserted.meta?.changes === 0) return categoryImageLimitResponse();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, ?, 'media', ?)"
      ).bind(crypto.randomUUID(), admin.id, body?.isPublic === true ? "media_added_public" : "media_added_draft", id).run();
      return json({ ok: true, id, isPublic: body?.isPublic === true }, 201);
    } catch {
      return json({ error: "media_save_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/media/replace" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    const body = await readAdminJson(request, 4096);
    const id = cleanText(body?.id, 80);
    const previewUrl = cleanText(body?.previewUrl, 1000);
    const altEn = cleanText(body?.altEn, 250);
    const altHi = cleanText(body?.altHi, 250);
    if (!id || !isSafeExternalMediaUrl(previewUrl)) return json({ error: "validation_failed" }, 400);
    try {
      const current = await env.DB.prepare(
        "SELECT m.project_id, m.preview_url, m.is_public, p.cover_image_url FROM project_media m JOIN projects p ON p.id = m.project_id WHERE m.id = ?"
      ).bind(id).first<{ project_id: string; preview_url: string; is_public: number; cover_image_url: string }>();
      if (!current) return json({ error: "media_not_found" }, 404);
      if (admin.role !== "owner" && (current.is_public === 1 || current.cover_image_url === current.preview_url)) return json({ error: "forbidden" }, 403);
      const result = await env.DB.prepare(
        "UPDATE project_media SET preview_url = ?, original_key = NULL, alt_en = ?, alt_hi = ? WHERE id = ?"
      ).bind(previewUrl, altEn, altHi, id).run();
      if ((result.meta?.changes ?? 0) !== 1) return json({ error: "media_not_found" }, 404);
      await env.DB.prepare(
        "UPDATE projects SET cover_image_url = ?, updated_at = datetime('now') WHERE id = ? AND cover_image_url = ?"
      ).bind(previewUrl, current.project_id, current.preview_url).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'media_replaced', 'media', ?)"
      ).bind(crypto.randomUUID(), admin.id, id).run();
      return json({ ok: true, id });
    } catch {
      return json({ error: "media_replace_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/projects/media/hide" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    const body = await readAdminJson(request);
    const id = cleanText(body?.id, 80);
    if (!id) return json({ error: "validation_failed" }, 400);
    try {
      const current = await env.DB.prepare(
        "SELECT m.preview_url, p.cover_image_url FROM project_media m JOIN projects p ON p.id = m.project_id WHERE m.id = ?"
      ).bind(id).first<{ preview_url: string; cover_image_url: string }>();
      if (!current) return json({ error: "media_not_found" }, 404);
      if (current.preview_url === current.cover_image_url) return json({ error: "replace_cover_before_hiding" }, 409);
      const result = await env.DB.prepare("UPDATE project_media SET is_public = 0 WHERE id = ?").bind(id).run();
      if ((result.meta?.changes ?? 0) !== 1) return json({ error: "media_not_found" }, 404);
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'media_hidden', 'media', ?)"
      ).bind(crypto.randomUUID(), admin.id, id).run();
      return json({ ok: true, id, isPublic: false });
    } catch {
      return json({ error: "media_hide_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/users" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    try {
      const result = await env.DB.prepare(
        "SELECT id, email, role, is_active, created_at, last_login_at FROM admin_users ORDER BY created_at DESC LIMIT 100"
      ).all();
      return json({ users: result.results ?? [] });
    } catch {
      return json({ error: "admin_users_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/users/create" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    if (await authRateLimited(request, env, "create-admin")) return json({ error: "temporarily_unavailable" }, 429);
    const body = await readAdminJson(request);
    const email = cleanText(body?.email, 254).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14 || password.length > 128) {
      return json({ error: "validation_failed", requirements: "Use a valid email and a 14–128 character password." }, 400);
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    try {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO admin_users (id, email, password_hash, password_salt, role, is_active) VALUES (?, ?, ?, ?, 'editor', 1)"
      ).bind(id, email, await deriveAdminPassword(password, salt), toBase64Url(salt)).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'admin_editor_created', 'admin', ?)"
      ).bind(crypto.randomUUID(), admin.id, id).run();
      return json({ ok: true, user: { id, email, role: "editor" } }, 201);
    } catch {
      return json({ error: "admin_user_create_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/users/disable" && request.method === "POST") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    const body = await readAdminJson(request);
    const id = cleanText(body?.id, 80);
    if (!id || id === admin.id) return json({ error: "invalid_target" }, 400);
    try {
      const target = await env.DB.prepare("SELECT id, role FROM admin_users WHERE id = ?").bind(id).first<{ id: string; role: string }>();
      if (!target) return json({ error: "admin_user_not_found" }, 404);
      if (target.role !== "editor") return json({ error: "owner_cannot_be_disabled" }, 403);
      await env.DB.prepare("UPDATE admin_users SET is_active = 0 WHERE id = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_user_id = ?").bind(id).run();
      await env.DB.prepare(
        "INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id) VALUES (?, ?, 'admin_editor_disabled', 'admin', ?)"
      ).bind(crypto.randomUUID(), admin.id, id).run();
      return json({ ok: true, id, is_active: false });
    } catch {
      return json({ error: "admin_user_disable_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/system-status" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!await currentAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    try {
      const tableRows = await env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf_%'"
      ).all<{ name: string }>();
      const tables = new Set((tableRows.results ?? []).map(row => row.name));
      const enquiryInfo = await env.DB.prepare("PRAGMA table_info(enquiries)").all<{ name: string }>();
      const enquiryColumns = new Set((enquiryInfo.results ?? []).map(column => column.name));
      const projectInfo = await env.DB.prepare("PRAGMA table_info(projects)").all<{ name: string }>();
      const projectColumns = new Set((projectInfo.results ?? []).map(column => column.name));
      const categoryInfo = await env.DB.prepare("PRAGMA table_info(categories)").all<{ name: string }>();
      const categoryColumns = new Set((categoryInfo.results ?? []).map(column => column.name));
      const adminInfo = await env.DB.prepare("PRAGMA table_info(admin_users)").all<{ name: string }>();
      const adminColumns = new Set((adminInfo.results ?? []).map(column => column.name));
      const adminRoleSchemaReady = adminColumns.has("role");
      const adminCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM admin_users").first<{ count: number }>();
      const setup = await env.DB.prepare("SELECT completed_at FROM admin_setup WHERE id = 1").first<{ completed_at: string | null }>();
      const contentTablesReady = tables.has("site_content") && tables.has("site_content_revisions");
      const bookingTablesReady = ["customer_accounts","customer_sessions","booking_slots","bookings","booking_rate_limits"].every(table => tables.has(table));

      const portfolioSchemaReady =
        ["id", "slug", "category_slug", "cover_image_url", "status", "is_featured"].every(column => projectColumns.has(column)) &&
        ["id", "slug", "title_en", "title_hi"].every(column => categoryColumns.has(column));
      const enquirySchemaReady =
        ["id", "name", "email", "phone", "service", "consent", "status", "created_at", "updated_at"].every(column => enquiryColumns.has(column)) &&
        tables.has("enquiry_rate_limits");
      return json({
        status: "ok",
        databaseConfigured: true,
        adminSetupSecretConfigured: Boolean(env.ADMIN_SETUP_SECRET),
        adminSetupComplete: Boolean(setup?.completed_at) || (adminCount?.count ?? 0) > 0,
        adminRoleSchemaReady,
        adminCount: adminCount?.count ?? 0,
        enquirySchemaReady,
        portfolioSchemaReady,
        contentTablesReady,
        mediaStorageConfigured: Boolean(env.MEDIA_GITHUB_TOKEN),
        blockers: [
          ...(!env.ADMIN_SETUP_SECRET ? ["ADMIN_SETUP_SECRET is not configured"] : []),
          ...(!adminRoleSchemaReady ? ["Owner/editor role migration is pending"] : []),
          ...(!enquirySchemaReady ? ["Enquiry consent/schema migration is pending"] : []),
          ...(!portfolioSchemaReady ? ["Portfolio schema is incompatible"] : []),
          ...(!contentTablesReady ? ["CMS content tables are missing"] : []),
          ...(!bookingTablesReady ? ["Customer booking schema migration is pending"] : []),
          ...(!env.MEDIA_GITHUB_TOKEN ? ["MEDIA_GITHUB_TOKEN is not configured"] : []),
        ],
      });
    } catch {
      return json({ error: "system_status_unavailable" }, 503);
    }
  }

  if (url.pathname === "/api/admin/audit" && request.method === "GET") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    const admin = await currentAdmin(request, env);
    if (!admin) return json({ error: "unauthorized" }, 401);
    if (admin.role !== "owner") return json({ error: "forbidden" }, 403);
    try {
      const result = await env.DB.prepare(
        "SELECT a.id, a.action, a.target_type, a.target_id, a.created_at, u.email AS admin_email " +
        "FROM audit_logs a LEFT JOIN admin_users u ON u.id = a.admin_user_id " +
        "ORDER BY a.created_at DESC LIMIT 100"
      ).all();
      return json({ events: result.results ?? [] });
    } catch {
      return json({ error: "audit_log_unavailable" }, 503);
    }
  }

  if (url.pathname.startsWith("/api/")) return json({ error: "not_found" }, 404);
  return new Response("Not found.", { status: 404 });
}

function applySecurityHeaders(response: Response, request: Request): Response {
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-frame-options", "DENY");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (new URL(request.url).protocol === "https:") {
    headers.set("strict-transport-security", "max-age=31536000");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    let response: Response;
    if (url.pathname.startsWith("/api/")) {
      response = await handleApi(request, env);
    } else if (env.ASSETS) {
      response = await env.ASSETS.fetch(request);
    } else {
      response = new Response("Golden Films API is running. Static assets are not configured yet.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    return applySecurityHeaders(response, request);
  },
};
