import type { D1Binding } from "./index.ts";

export interface BookingPaymentEnv {
  DB?: D1Binding;
  BOOKING_PAYMENTS_ENABLED?: string;
}

type Actor = { id: string; role?: string };
type PaymentHelpers = {
  currentAdmin(request: Request): Promise<Actor | null>;
  currentCustomer(request: Request): Promise<Actor | null>;
  readJson(request: Request): Promise<Record<string, unknown> | null>;
};
type PaymentRow = {
  status: "awaiting_payment" | "proof_submitted" | "verified";
  total_paise: number;
  deposit_paise: number;
  payee_name: string;
  upi_id: string | null;
  bank_name: string | null;
  account_number: string | null;
  ifsc: string | null;
  quote_version: string;
  method: "upi" | "bank" | null;
  reference: string | null;
  proof_key: string | null;
  proof_type: string | null;
};

const MAX_PROOF_BYTES = 512 * 1024;
const MAX_TOTAL_PAISE = 1_000_000_000;
const PAYMENT_TABLE = "booking_deposit_payments";
export const BOOKING_PAYMENT_PROFILE_PATH = "/api/admin/booking-payment-profile";
const PROOF_TYPE = new Set(["image/png", "image/jpeg", "image/webp"]);
const json = (data: unknown, status = 200) => Response.json(data, {
  status,
  headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
});

export function bookingPaymentsEnabled(env: BookingPaymentEnv): boolean {
  return env.BOOKING_PAYMENTS_ENABLED === "1";
}

type PaymentDestinations = {
  payeeName: string;
  upiId?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
};

function readDestinations(raw: unknown): PaymentDestinations | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const form = raw as Record<string, unknown>;
  const validKeys = ["payeeName","upiId","bankName","accountNumber","ifsc"];
  if (Object.entries(form).some(([key, value]) => !validKeys.includes(key) || typeof value !== "string")) return null;
  const clean = (key: string) => (form[key] as string | undefined)?.trim() ?? "";
  const payeeName = clean("payeeName");
  const upiId = clean("upiId").toLowerCase();
  const bankName = clean("bankName");
  const accountNumber = clean("accountNumber");
  const ifsc = clean("ifsc").toUpperCase();
  const hasBank = !!(bankName || accountNumber || ifsc);
  if (!payeeName || payeeName.length > 100 || /[\x00-\x1f\x7f]/.test(payeeName) ||
      (!upiId && !hasBank) || (upiId && !/^[a-z0-9._-]{1,120}@[a-z0-9]{1,64}$/.test(upiId)) ||
      (hasBank && (!bankName || bankName.length > 100 || /[\x00-\x1f\x7f]/.test(bankName) ||
        !/^\d{6,22}$/.test(accountNumber) || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)))) return null;
  return { payeeName, ...(upiId ? {upiId} : {}), ...(hasBank ? {bankName, accountNumber, ifsc} : {}) };
}

type DestinationRow = Pick<PaymentRow, "payee_name" | "upi_id" | "bank_name" | "account_number" | "ifsc">;

function quotedDestinations(payment: DestinationRow): PaymentDestinations {
  return {
    payeeName: payment.payee_name,
    ...(payment.upi_id ? { upiId: payment.upi_id } : {}),
    ...(payment.bank_name && payment.account_number && payment.ifsc ? {
      bankName: payment.bank_name, accountNumber: payment.account_number, ifsc: payment.ifsc,
    } : {}),
  };
}

export async function bookingPaymentSchemaReady(db: D1Binding, dateRequestColumns?: Set<string>): Promise<boolean> {
  const columns = dateRequestColumns ?? new Set((await db.prepare("PRAGMA table_info(booking_date_requests)")
    .all<{ name: string }>()).results?.map(row => row.name));
  if (!columns.has("requires_deposit")) return false;
  const profiles = new Set((await db.prepare("PRAGMA table_info(booking_payment_profiles)")
    .all<{ name: string }>()).results?.map(row => row.name));
  if (!["admin_user_id","payee_name","upi_id","bank_name","account_number","ifsc","updated_at"]
    .every(column => profiles.has(column))) return false;
  const paymentColumns = new Set((await db.prepare("PRAGMA table_info(" + PAYMENT_TABLE + ")")
    .all<{ name: string }>()).results?.map(row => row.name));
  if (!["booking_id","total_paise","deposit_paise","payee_name","upi_id","bank_name","account_number","ifsc",
    "status","quote_version","method","reference","proof_key","proof_type","proof_image","verification_id","quoted_by","verified_by","updated_at","verified_at"].every(name => paymentColumns.has(name))) return false;
  const guards = await db.prepare(
    "SELECT COUNT(*) AS n FROM sqlite_schema WHERE (type='trigger' AND name IN " +
    "('prevent_unverified_booking_deposit','mark_booking_deposit_quoted','reserve_booking_proof_capacity','cap_booking_proof_storage')) " +
    "OR (type='index' AND name='idx_booking_deposit_reference')"
  ).first<{ n: number }>();
  return guards?.n === 5;
}

async function readProof(request: Request): Promise<ArrayBuffer | Response> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_PROOF_BYTES) return json({ error: "proof_too_large", maxBytes: MAX_PROOF_BYTES }, 413);
  if (!request.body) return json({ error: "invalid_proof" }, 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_PROOF_BYTES) {
        await reader.cancel().catch(() => undefined);
        return json({ error: "proof_too_large", maxBytes: MAX_PROOF_BYTES }, 413);
      }
      chunks.push(value);
    }
  } catch {
    return json({ error: "invalid_proof" }, 400);
  } finally { reader.releaseLock(); }
  const buffer = new ArrayBuffer(length);
  const data = new Uint8Array(buffer);
  let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
  return buffer;
}

function matchesImageSignature(bytes: Uint8Array, type: string): boolean {
  const begins = (signature: number[], offset = 0) => signature.every((byte, i) => bytes[i + offset] === byte);
  if (type === "image/png") return begins([137,80,78,71,13,10,26,10]);
  if (type === "image/jpeg") return begins([255,216,255]);
  if (type === "image/webp") return begins([82,73,70,70]) && begins([87,69,66,80], 8);
  return false;
}

const findPayment = (db: D1Binding, id: string) =>
  db.prepare("SELECT status,total_paise,deposit_paise,payee_name,upi_id,bank_name,account_number,ifsc," +
    "quote_version,method,reference,proof_key,proof_type " +
    "FROM booking_deposit_payments WHERE booking_id=?").bind(id).first<PaymentRow>();

function publicPayment(row: PaymentRow) {
  return {
    status: row.status, totalPaise: row.total_paise, depositPaise: row.deposit_paise,
    ...(row.method ? { method: row.method } : {}), ...(row.reference ? { reference: row.reference } : {}),
  };
}

async function handleBookingPaymentProfile(request: Request, env: BookingPaymentEnv, url: URL, helpers: PaymentHelpers): Promise<Response> {
  if (!env.DB) return json({ error: "database_not_configured" }, 503);
  const owner = await helpers.currentAdmin(request);
  if (!owner) return json({ error: "unauthorized" }, 401);
  if (owner.role !== "owner") return json({ error: "forbidden" }, 403);
  if (request.method !== "GET" && request.method !== "PUT") {
    const response = json({ error: "method_not_allowed" }, 405);
    response.headers.set("Allow", "GET, PUT, OPTIONS");
    return response;
  }
  if (request.method === "PUT" && request.headers.get("origin") !== url.origin) {
    return json({ error: "invalid_origin" }, 403);
  }
  if (!bookingPaymentsEnabled(env)) return json({ error: "booking_payments_unavailable" }, 503);
  const db = env.DB;
  try {
    if (!await bookingPaymentSchemaReady(db)) return json({ error: "booking_payments_unavailable" }, 503);
    if (request.method === "GET") {
      const profile = await db.prepare(
        "SELECT payee_name,upi_id,bank_name,account_number,ifsc FROM booking_payment_profiles WHERE admin_user_id=?"
      ).bind(owner.id).first<DestinationRow>();
      return json({ destinations: profile ? quotedDestinations(profile) : null });
    }
    const body = await helpers.readJson(request);
    const destinations = readDestinations(body?.destinations);
    if (!destinations) return json({ error: "invalid_payment_destinations" }, 400);
    const saved = await db.prepare(
      "INSERT INTO booking_payment_profiles (admin_user_id,payee_name,upi_id,bank_name,account_number,ifsc) " +
      "VALUES (?,?,?,?,?,?) ON CONFLICT(admin_user_id) DO UPDATE SET payee_name=excluded.payee_name," +
      "upi_id=excluded.upi_id,bank_name=excluded.bank_name,account_number=excluded.account_number," +
      "ifsc=excluded.ifsc,updated_at=datetime('now') RETURNING payee_name,upi_id,bank_name,account_number,ifsc"
    ).bind(owner.id,destinations.payeeName,destinations.upiId ?? null,
      destinations.bankName ?? null,destinations.accountNumber ?? null,destinations.ifsc ?? null).first<DestinationRow>();
    return saved ? json({ destinations: quotedDestinations(saved) }) : json({ error: "payment_profile_unavailable" }, 503);
  } catch {
    return json({ error: "payment_profile_unavailable" }, 503);
  }
}

export async function handleBookingPayments(request: Request, env: BookingPaymentEnv, url: URL, helpers: PaymentHelpers): Promise<Response | null> {
  if (url.pathname === BOOKING_PAYMENT_PROFILE_PATH) return handleBookingPaymentProfile(request,env,url,helpers);
  const match = /^\/api\/(customer|admin)\/bookings\/([A-Za-z0-9_-]{1,80})\/payment(?:\/(quote|proof|verify|reopen))?$/.exec(url.pathname);
  if (!match) return null;
  if (!env.DB) return json({ error: "database_not_configured" }, 503);
  const [, audience, id, action] = match;
  const isAdmin = audience === "admin";
  const actor = await (isAdmin ? helpers.currentAdmin(request) : helpers.currentCustomer(request));
  if (!actor) return json({ error: isAdmin ? "unauthorized" : "customer_login_required" }, 401);
  if (isAdmin && actor.role !== "owner") return json({ error: "forbidden" }, 403);
  const db = env.DB;

  if (!bookingPaymentsEnabled(env)) return json({ error: "booking_payments_unavailable" }, 503);
  const inputsAllowed = !action ? request.method === "GET" : action === "proof"
    ? (isAdmin ? request.method === "GET" : request.method === "POST")
    : isAdmin && request.method === "POST";
  if (!inputsAllowed) return json({ error: "method_not_allowed" }, 405);
  if (request.method === "POST" && request.headers.get("origin") !== url.origin) {
    return json({ error: "invalid_origin" }, 403);
  }

  try {
    if (!await bookingPaymentSchemaReady(db)) return json({ error: "booking_payments_unavailable" }, 503);
    const booking = await db.prepare(
      "SELECT status FROM booking_date_requests WHERE id=?" + (isAdmin ? "" : " AND customer_id=?")
    ).bind(id, ...(isAdmin ? [] : [actor.id])).first<{status: string}>();
    if (!booking) return json({ error: "booking_not_found" }, 404);
    const payment = await findPayment(db, id);
    if (!action) {
      const payable = booking.status === "pending" && payment?.status === "awaiting_payment";
      return json({
        payment: payment ? { ...publicPayment(payment), ...(isAdmin && payment.proof_key ? { revision:payment.quote_version } : {}) } : null,
        ...(payment && (isAdmin || payable) ? { destinations: quotedDestinations(payment) } : {}),
      });
    }
    if (action === "proof" && isAdmin) {
      if (!payment?.proof_key || !payment.proof_type || !PROOF_TYPE.has(payment.proof_type)) return json({ error: "proof_not_found" }, 404);
      if (request.headers.get("X-Payment-Revision") !== payment.quote_version) return json({ error: "payment_state_conflict" }, 409);
      // The only blob-read query is owner-only and pinned to the viewed revision.
      const proof = await db.prepare(
        "SELECT proof_image FROM booking_deposit_payments WHERE booking_id=? AND quote_version=? AND proof_key=?"
      ).bind(id,payment.quote_version,payment.proof_key).first<{ proof_image: ArrayBuffer | Uint8Array | number[] }>();
      if (!proof?.proof_image) return json({ error: "proof_not_found" }, 404);
      const bytes = proof.proof_image instanceof ArrayBuffer ? proof.proof_image : Uint8Array.from(proof.proof_image).buffer;
      return new Response(bytes, { headers: {
        "content-type": payment.proof_type, "cache-control": "private, no-store", "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox", "cross-origin-resource-policy": "same-origin",
      } });
    }
    if (booking.status !== "pending") return json({ error: "booking_not_pending" }, 409);

    if (action === "quote") {
      const body = await helpers.readJson(request);
      const amount = body?.totalPaise;
      const deposit = body?.depositPaise;
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1 || amount > MAX_TOTAL_PAISE) {
        return json({ error: "invalid_payment_total" }, 400);
      }
      if (typeof deposit !== "number" || !Number.isSafeInteger(deposit) || deposit < 1 || deposit > amount) {
        return json({ error: "invalid_deposit_amount" }, 400);
      }
      const destinations = readDestinations(body?.destinations);
      if (!destinations) return json({ error: "invalid_payment_destinations" }, 400);
      if (payment) {
        // A sent quote is immutable: the customer may already have transferred
        // exactly the displayed deposit before providing their screenshot.
        if (payment.total_paise === amount && payment.deposit_paise === deposit &&
            JSON.stringify(quotedDestinations(payment)) === JSON.stringify(destinations)) {
          return json({ ok: true, payment: publicPayment(payment), destinations });
        }
        return json({ error: "payment_quote_locked" }, 409);
      }
      const version = crypto.randomUUID();
      const inserted = await db.prepare(
        "INSERT INTO booking_deposit_payments (booking_id,total_paise,deposit_paise,payee_name,upi_id,bank_name,account_number,ifsc,quote_version,quoted_by) " +
        "SELECT id,?,?,?,?,?,?,?,?,? FROM booking_date_requests WHERE id=? AND status='pending' ON CONFLICT(booking_id) DO NOTHING RETURNING booking_id"
      ).bind(amount,deposit,destinations.payeeName,destinations.upiId ?? null,
        destinations.bankName ?? null,destinations.accountNumber ?? null,destinations.ifsc ?? null,
        version,actor.id,id).first<{booking_id:string}>();
      if (inserted?.booking_id !== id) return json({ error: "payment_quote_locked" }, 409);
      return json({ ok: true, payment: { status: "awaiting_payment", totalPaise: amount, depositPaise: deposit }, destinations });
    }
    if (action === "proof") {
      if (payment?.status !== "awaiting_payment") return json({ error: "payment_not_awaiting_proof" }, 409);
      const method = request.headers.get("X-Payment-Method");
      const reference = (request.headers.get("X-Payment-Reference") ?? "").trim().toUpperCase();
      const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
      if ((method !== "upi" && method !== "bank") || !/^[A-Z0-9-]{6,40}$/.test(reference) || !/[A-Z0-9]/.test(reference)) {
        return json({ error: "invalid_payment_reference" }, 400);
      }
      if ((method === "upi" && !payment.upi_id) || (method === "bank" && !payment.bank_name)) {
        return json({ error: "payment_method_not_enabled" }, 400);
      }
      if (!PROOF_TYPE.has(type)) return json({ error: "proof_type_not_allowed" }, 415);
      const duplicate = await db.prepare("SELECT 1 FROM booking_deposit_payments WHERE reference=?")
        .bind(reference).first();
      if (duplicate) return json({ error: "payment_reference_in_use" }, 409);
      const bytes = await readProof(request);
      if (bytes instanceof Response) return bytes;
      if (!matchesImageSignature(new Uint8Array(bytes),type)) return json({ error: "invalid_proof_signature" }, 415);
      const proofKey = crypto.randomUUID();
      const updated = await db.prepare(
        "UPDATE booking_deposit_payments SET status='proof_submitted',method=?,reference=?,proof_key=?,proof_type=?,proof_image=?,updated_at=datetime('now') " +
        "WHERE booking_id=? AND status='awaiting_payment' AND quote_version=? " +
        "AND EXISTS (SELECT 1 FROM booking_date_requests WHERE id=? AND customer_id=? AND status='pending')"
      ).bind(method,reference,proofKey,type,bytes,id,payment.quote_version,id,actor.id).run();
      if (updated.meta?.changes !== 1) return json({ error: "payment_state_conflict" }, 409);
      return json({ ok: true, payment: publicPayment({ ...payment, status: "proof_submitted", method, reference }) }, 201);
    }
    if (payment?.status !== "proof_submitted" || !payment.proof_key) return json({ error: "payment_proof_not_submitted" }, 409);
    if (request.headers.get("X-Payment-Revision") !== payment.quote_version) return json({ error: "payment_state_conflict" }, 409);
    if (action === "reopen") {
      const reset = await db.prepare(
        "UPDATE booking_deposit_payments SET status='awaiting_payment',quote_version=?,method=NULL,reference=NULL,proof_key=NULL,proof_type=NULL,proof_image=NULL,updated_at=datetime('now') " +
        "WHERE booking_id=? AND status='proof_submitted' AND proof_key=? " +
        "AND EXISTS (SELECT 1 FROM booking_date_requests WHERE id=? AND status='pending')"
      ).bind(crypto.randomUUID(),id,payment.proof_key,id).run();
      if (reset.meta?.changes !== 1) return json({ error: "payment_state_conflict" }, 409);
      return json({ ok: true, payment: { status: "awaiting_payment", totalPaise: payment.total_paise, depositPaise: payment.deposit_paise } });
    }

    // Only the owner invokes this after checking the real transfer. A D1 batch
    // commits or rolls back verification, confirmation, and the audit together.
    const event = crypto.randomUUID();
    const verified = "SELECT 1 FROM booking_deposit_payments WHERE booking_id=? AND verification_id=?";
    const results = await db.batch([
      db.prepare(
        "UPDATE booking_deposit_payments SET status='verified',verification_id=?,verified_by=?,verified_at=datetime('now'),updated_at=datetime('now') " +
        "WHERE booking_id=? AND status='proof_submitted' AND proof_key=? " +
        "AND EXISTS (SELECT 1 FROM booking_date_requests WHERE id=? AND status='pending')"
      ).bind(event,actor.id,id,payment.proof_key,id),
      db.prepare(
        "UPDATE booking_date_requests SET status='confirmed',reviewed_by=?,reviewed_at=datetime('now'),updated_at=datetime('now') " +
        "WHERE id=? AND status='pending' AND EXISTS (" + verified + ")"
      ).bind(actor.id,id,id,event),
      db.prepare(
        "INSERT INTO audit_logs (id,admin_user_id,action,target_type,target_id) " +
        "SELECT ?,?,'booking_deposit_verified','booking',? WHERE EXISTS (" + verified + ")"
      ).bind(event,actor.id,id,id,event),
    ]);
    if (results[0]?.meta?.changes !== 1 || results[1]?.meta?.changes !== 1) return json({ error: "payment_state_conflict" }, 409);
    return json({ ok: true, id, status: "confirmed", payment: publicPayment({ ...payment, status: "verified" }) });
  } catch (error) {
    if (error instanceof Error && /payment_proof_storage_full/.test(error.message)) {
      return json({ error: "payment_proof_storage_full" }, 409);
    }
    if (error instanceof Error && /booking_deposit_payments\.reference/.test(error.message)) {
      return json({ error: "payment_reference_in_use" }, 409);
    }
    return json({ error: "booking_payments_unavailable" }, 503);
  }
}
