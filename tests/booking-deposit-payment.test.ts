import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import worker from "../worker/index.ts";

const fixtureOrigin = "https://deposit-fixture.example.test";
const jpeg = Uint8Array.of(255,216,255,217);
const png = Uint8Array.of(137,80,78,71,13,10,26,10);
const allDestinations = {
  upiId:"studio@fixture",payeeName:"Synthetic payee",bankName:"Synthetic bank",accountNumber:"00000000001",ifsc:"TEST0000001",
};

function fixture() {
  const sqlite = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  for (const file of readdirSync("migrations").filter(f => /^000[1-6]_.*\.sql$/.test(f)).sort()) {
    sqlite.exec(readFileSync("migrations/" + file, "utf8"));
  }
  sqlite.exec("PRAGMA foreign_keys = ON");
  sqlite.exec(readFileSync("docs/forward-migrations/2026-11-18-customer-booking-forward.sql", "utf8"));
  for (const file of ["0010_booking_date_requests.sql", "0011_booking_service_options.sql"]) {
    sqlite.exec(readFileSync("migrations/" + file, "utf8"));
  }
  const key = (s: string) => createHash("sha256").update(s).digest("hex");
  for (const [id, role] of [["owner","owner"],["editor","editor"],["owner2","owner"]]) {
    sqlite.prepare("INSERT INTO admin_users (id,email,password_hash,password_salt,role,is_active) VALUES (?,?,?,?,?,1)")
      .run(id,id+"@example.test","unused","unused",role);
    sqlite.prepare("INSERT INTO admin_sessions(id,admin_user_id,token_hash,expires_at) VALUES (?,?,?,'2099-12-20')")
      .run(id,id,key(id));
  }
  for (const id of ["first","second"]) {
    sqlite.prepare("INSERT INTO customer_accounts (id,email,password_hash,password_salt,full_name,phone) VALUES (?,?, 'unused', 'unused','Test account','0123456789')")
      .run(id,id+"@example.test");
    sqlite.prepare("INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at) VALUES (?,?,?,'2099-12-20')")
      .run(id,id,key(id));
  }
  function prepare(sql: string) {
    const stmt=sqlite.prepare(sql);
    let params: Parameters<typeof stmt.run> = [];
    return {
      bind(...args: unknown[]) { params = args.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value) as typeof params; return this; },
      async first<T>() { return (stmt.get(...params) ?? null) as T | null; },
      async all<T>() { return { success: true, results: stmt.all(...params) as T[] }; },
      runSync() { return { success: true, meta: { changes: Number(stmt.run(...params).changes) } }; },
      async run() { return this.runSync(); },
    };
  }
  const db = {
    prepare,
    async batch(statements: ReturnType<typeof prepare>[]) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map(s => s.runSync());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const proofCount = () => Number(sqlite.prepare(
    "SELECT COUNT(*) AS n FROM booking_deposit_payments WHERE proof_image IS NOT NULL"
  ).get()?.n ?? 0);
  let paymentEnabled = true;
  let ipEnd = 10;
  const request = (path: string, options: { cookie?: string; method?: string; json?: unknown; image?: Uint8Array; mime?: string; transferMethod?: string; reference?: string; revision?: string; origin?: string | null; body?: ReadableStream<Uint8Array> } = {}) => {
    const headers = new Headers({ "cf-connecting-ip": "192.0.2." + ipEnd++ });
    if (options.origin !== null) headers.set("origin",options.origin ?? fixtureOrigin);
    if (options.cookie) headers.set("cookie",options.cookie);
    if (options.transferMethod) headers.set("X-Payment-Method",options.transferMethod);
    if (options.reference) headers.set("X-Payment-Reference",options.reference);
    const match=/^\/api\/admin\/bookings\/([^/]+)\/payment\/(?:verify|proof|reopen)$/.exec(path);
    const revision=options.revision ?? (match ? sqlite.prepare("SELECT quote_version FROM booking_deposit_payments WHERE booking_id=?").get(match[1])?.quote_version : null);
    if (typeof revision==="string") headers.set("X-Payment-Revision",revision);
    if (options.json) headers.set("content-type","application/json");
    if (options.image || options.body) headers.set("content-type", options.mime ?? "image/png");
    const init = {
      method: options.method ?? (options.json || options.image || options.body ? "POST" : "GET"), headers,
      ...(options.json ? {body:JSON.stringify(options.json)} : options.image || options.body ? {body:options.image ?? options.body, duplex:"half"} : {}),
    } as RequestInit;
    return worker.fetch(new Request(fixtureOrigin + path,init), { DB: db, BOOKING_PAYMENTS_ENABLED: paymentEnabled ? "1" : "0" });
  };
  const deploy = () => sqlite.exec(readFileSync("migrations/0012_booking_deposit_payments.sql", "utf8"));
  const customer = "__Host-gf_customer=first";
  const other = "__Host-gf_customer=second";
  const owner = "__Host-gf_admin=owner";
  const editor = "__Host-gf_admin=editor";
  const book = (cookie: string, serviceSlug = "photography", startTime = "10:00") => request("/api/bookings",{cookie,json:{
    startDate:"2099-03-02",endDate:"2099-03-04",startTime,endTime:"22:00",serviceSlug,address:"Synthetic event venue, Jaipur",
    contactPhone:"+91 01234 56789",contactEmail:"synthetic@example.test",
  }});
  const quote = (id: string, totalPaise: number, cookie = owner, depositPaise = 35_001, destinations: unknown = allDestinations) =>
    request("/api/admin/bookings/"+id+"/payment/quote",{cookie,json:{totalPaise,depositPaise,destinations}});
  const update = (id: string, status: string) =>
    request("/api/admin/bookings/status",{cookie:owner,json:{id,status}});
  const upload = (id: string, reference: string, cookie = customer, image = png, mime = "image/png", transferMethod = "upi") =>
    request("/api/customer/bookings/"+id+"/payment/proof",{cookie,image,mime,transferMethod,reference});
  const verify = (id: string, cookie=owner) => request("/api/admin/bookings/"+id+"/payment/verify",{cookie,method:"POST"});
  return { sqlite, deploy, book, request, customer, other, owner, editor, quote, update, upload, verify, proofCount,
    disablePayment() { paymentEnabled = false; } };
}

async function state(response: Response, expected: number) {
  const body = await response.json();
  assert.equal(response.status,expected,JSON.stringify(body));
  return body;
}

test("booking deposit rollout is inert before migration and when feature is disabled", async t => {
  const f=fixture(); t.after(()=>f.sqlite.close());
  assert.equal((await state(await f.request("/api/ready"),200)).capabilities.bookingPayments,false);
  const legacy=(await state(await f.book(f.customer),201)).booking;
  const before=f.sqlite.prepare("SELECT * FROM booking_date_requests WHERE id=?").get(legacy.id);
  assert.equal((await state(await f.quote(legacy.id,100_000),503)).error,"booking_payments_unavailable");
  f.deploy();
  const after=f.sqlite.prepare("SELECT * FROM booking_date_requests WHERE id=?").get(legacy.id);
  assert.deepEqual({...after},{...before,requires_deposit:0});
  const ready=await state(await f.request("/api/ready"),200);
  assert.equal(ready.capabilities.bookingPayments,true);
  assert.doesNotMatch(JSON.stringify(ready), /studio@fixture|Synthetic bank|TEST0000001/);
  assert.equal((await state(await f.update(legacy.id,"confirmed"),200)).status,"confirmed");
  f.disablePayment();
  const second=(await state(await f.book(f.customer,"videography"),201)).booking;
  assert.equal(f.sqlite.prepare("SELECT requires_deposit FROM booking_date_requests WHERE id=?").get(second.id)?.requires_deposit,0);
  assert.equal((await state(await f.update(second.id,"confirmed"),200)).status,"confirmed");
  assert.equal((await state(await f.request("/api/ready"),200)).capabilities.bookingPayments,false);
  assert.equal(f.sqlite.prepare("PRAGMA foreign_key_check").all().length,0);
});

test("only the booking customer sees payment instructions and only the owner verifies and confirms", async t => {
  const f=fixture();t.after(()=>f.sqlite.close());f.deploy();
  const { id } = (await state(await f.book(f.customer),201)).booking;
  const customerPath="/api/customer/bookings/"+id+"/payment";
  const adminPath="/api/admin/bookings/"+id+"/payment";
  assert.deepEqual(await state(await f.request(customerPath,{cookie:f.customer}),200),{payment:null});
  const history=await state(await f.request("/api/customer/bookings",{cookie:f.customer}),200);
  assert.equal(history.bookings.find((x:{id:string})=>x.id===id).requires_deposit,1);
  assert.equal((await state(await f.request(customerPath,{cookie:f.other}),404)).error,"booking_not_found");
  await state(await f.request(customerPath),401);
  await state(await f.quote(id,100_001,f.editor),403);
  assert.equal((await state(await f.quote(id,0),400)).error,"invalid_payment_total");
  for (const amount of [0, -1, 100_002, 12.5]) {
    assert.equal((await state(await f.quote(id,100_001,f.owner,amount),400)).error,"invalid_deposit_amount");
  }
  for (const badDestination of [
    { payeeName:"Synthetic payee" }, { ...allDestinations, upiId:"upi://not-an-id" },
    { payeeName:"Synthetic payee", bankName:"Incomplete bank" }, { ...allDestinations, qrImage:"ignored-url" },
  ]) assert.equal((await state(await f.quote(id,100_001,f.owner,35_001,badDestination),400)).error,"invalid_payment_destinations");
  assert.equal((await state(await f.update(id,"confirmed"),409)).error,"booking_deposit_not_verified");
  const offer=(await state(await f.quote(id,100_001),200)).payment;
  assert.deepEqual(offer,{status:"awaiting_payment",totalPaise:100_001,depositPaise:35_001});
  assert.equal((await state(await f.quote(id,100_000),409)).error,"payment_quote_locked");
  assert.equal((await state(await f.quote(id,100_001,f.owner,65_000),409)).error,"payment_quote_locked");
  assert.equal((await state(await f.quote(id,100_001,f.owner,35_001,{ ...allDestinations, upiId:"new@fixture" }),409)).error,"payment_quote_locked");
  assert.deepEqual((await state(await f.quote(id,100_001),200)).payment,offer);
  const offered=await f.request(customerPath,{cookie:f.customer});
  assert.match(offered.headers.get("cache-control")??"",/no-store/);
  assert.deepEqual((await state(offered,200)).destinations,allDestinations);
  assert.deepEqual(await state(await f.request(adminPath,{cookie:f.owner}),200),{payment:offer,destinations:allDestinations});
  await state(await f.verify(id),409);
  await state(await f.upload(id,"GA00000001",f.other),404);
  await state(await f.upload(id,"GA00000001",f.customer,jpeg,"image/png"),415);
  await state(await f.upload(id,"GA00000001",f.customer,jpeg,"image/svg+xml"),415);
  await state(await f.upload(id,"!",f.customer),400);
  const over=new ReadableStream({start(controller) {
    controller.enqueue(new Uint8Array(262_144));
    controller.enqueue(new Uint8Array(262_144));
    controller.enqueue(new Uint8Array(1));
    controller.close();
  }});
  await state(await f.request(customerPath+"/proof",{
    cookie:f.customer,body:over,method:"POST",mime:"image/png",transferMethod:"bank",reference:"GA00000001",
  }),413);
  assert.equal(f.proofCount(),0);
  const submitted=await state(await f.upload(id,"ga00000001"),201);
  assert.deepEqual(submitted.payment,{...offer,status:"proof_submitted",method:"upi",reference:"GA00000001"});
  const proofKey=f.sqlite.prepare("SELECT proof_key FROM booking_deposit_payments WHERE booking_id=?").get(id)?.proof_key as string;
  assert.match(proofKey,/^[0-9a-f-]{36}$/i);
  assert.equal(f.proofCount(),1);
  await state(await f.request(adminPath+"/proof"),401);
  await state(await f.request(adminPath+"/proof",{cookie:f.editor}),403);
  await state(await f.request(customerPath+"/proof",{cookie:f.customer}),405);
  const proof = await f.request(adminPath+"/proof",{cookie:f.owner});
  assert.equal(proof.status,200);
  assert.match(proof.headers.get("cache-control")??"",/private, no-store/);
  assert.equal(proof.headers.get("content-type"),"image/png");
  assert.deepEqual(new Uint8Array(await proof.arrayBuffer()),png);
  assert.equal((await state(await f.request(customerPath,{cookie:f.customer}),200)).destinations,undefined);
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_date_requests WHERE id=?").get(id)?.status,"pending");
  const {id: otherId} = (await state(await f.book(f.other),201)).booking;
  const bankOnly = { payeeName:"Second synthetic payee", bankName:"Transfer bank", accountNumber:"00000000002", ifsc:"TEST0000002" };
  const secondOffer=await state(await f.quote(otherId,200_000,f.owner,130_123,bankOnly),200);
  assert.deepEqual(secondOffer.payment,{status:"awaiting_payment",totalPaise:200_000,depositPaise:130_123});
  const otherPath="/api/customer/bookings/"+otherId+"/payment";
  assert.deepEqual(await state(await f.request(otherPath,{cookie:f.other}),200),{payment:secondOffer.payment,destinations:bankOnly});
  await state(await f.request(otherPath,{cookie:f.customer}),404);
  assert.equal((await state(await f.upload(otherId,"BANK000001",f.other),400)).error,"payment_method_not_enabled");
  assert.equal((await state(await f.upload(otherId,"GA00000001",f.other,png,"image/png","bank"),409)).error,"payment_reference_in_use");
  assert.equal(f.proofCount(),1);
  assert.equal((await state(await f.upload(otherId,"BANK000001",f.other,png,"image/png","bank"),201)).payment.method,"bank");
  await state(await f.verify(id,f.editor),403);
  await state(await f.request(adminPath+"/verify",{cookie:f.owner,method:"POST",revision:"stale"}),409);
  await state(await f.request(adminPath+"/proof",{cookie:f.owner,revision:"stale"}),409);
  assert.equal((await state(await f.verify(id),200)).status,"confirmed");
  await state(await f.verify(id),409);
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_date_requests WHERE id=?").get(id)?.status,"confirmed");
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_deposit_payments WHERE booking_id=?").get(id)?.status,"verified");
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE target_id=? AND action='booking_deposit_verified'").get(id)?.n,1);
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_date_requests WHERE id=?").get(otherId)?.status,"pending");
});

test("parallel proof requests keep one winner, reopen supports correction, and verification rolls back on audit failure", async t => {
  const f=fixture();t.after(()=>f.sqlite.close());f.deploy();
  const { id } = (await state(await f.book(f.customer),201)).booking;
  const upiOnly={payeeName:"Third synthetic payee",upiId:"third@fixture"};
  const quote=await state(await f.quote(id,100_000,f.owner,1000,upiOnly),200);
  assert.equal(quote.payment.depositPaise,1000);
  assert.deepEqual(quote.destinations,upiOnly);
  assert.equal((await state(await f.upload(id,"BANK000003",f.customer,png,"image/png","bank"),400)).error,"payment_method_not_enabled");
  const responses=await Promise.all([f.upload(id,"RR00000001"),f.upload(id,"RR00000002",f.customer,jpeg,"image/jpeg")]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
  assert.equal(f.proofCount(),1);
  const adminPath="/api/admin/bookings/"+id+"/payment";
  await state(await f.request(adminPath+"/reopen",{cookie:f.owner,method:"POST"}),200);
  assert.equal(f.proofCount(),0);
  await state(await f.request(adminPath+"/proof",{cookie:f.owner}),404);
  await state(await f.upload(id,"RR00000003"),201);
  f.sqlite.exec(`CREATE TRIGGER synthetic_audit_failure BEFORE INSERT ON audit_logs
    WHEN NEW.action='booking_deposit_verified' BEGIN SELECT RAISE(ABORT,'fixture'); END;`);
  await state(await f.verify(id),503);
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_date_requests WHERE id=?").get(id)?.status,"pending");
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_deposit_payments WHERE booking_id=?").get(id)?.status,"proof_submitted");
  f.sqlite.exec("DROP TRIGGER synthetic_audit_failure");
  await state(await f.verify(id),200);
});

test("proof budget reserves room atomically before 64 simultaneous quotes and releases closed empty reservations", async t => {
  const f=fixture();t.after(()=>f.sqlite.close());f.deploy();
  const ids: string[] = [];
  for (let i=0;i<65;i++) {
    const startTime = (i<60 ? "10:" : "11:") + String(i%60).padStart(2,"0");
    ids.push((await state(await f.book(f.customer,"photography",startTime),201)).booking.id);
  }
  const quotes=await Promise.all(ids.map(id=>f.quote(id,100_000)));
  assert.equal(quotes.filter(result=>result.status===200).length,64);
  assert.equal(quotes.filter(result=>result.status===409).length,1);
  const failed=quotes.findIndex(result=>result.status===409);
  assert.equal((await state(quotes[failed],409)).error,"payment_proof_storage_full");
  assert.equal(f.proofCount(),0);
  await state(await f.update(ids[(failed+1)%65],"rejected"),200);
  await state(await f.quote(ids[failed],100_000),200);
});

test("owner-only saved receiving profiles normalize details, reject foreign origins and never rewrite sent quotes", async t => {
  const f=fixture();t.after(()=>f.sqlite.close());
  const path="/api/admin/booking-payment-profile";
  const owner2="__Host-gf_admin=owner2";
  const set = (destinations: unknown, cookie=f.owner, origin?: string | null) => f.request(path,{
    method:"PUT",cookie,origin,json:{destinations},
  });
  await state(await f.request(path,{cookie:f.owner}),503);
  f.deploy();
  await state(await f.request(path,{cookie:f.customer}),401);
  await state(await set(allDestinations,f.editor),403);
  await state(await f.request(path,{cookie:f.editor}),403);
  await state(await set(allDestinations,f.customer),401);
  await state(await set(allDestinations,f.owner,"https://other.example.test"),403);
  assert.equal((await state(await set(allDestinations,f.owner,null),403)).error,"invalid_origin");
  assert.equal((await state(await set({payeeName:"Venue",bankName:"incomplete"}),400)).error,"invalid_payment_destinations");
  assert.equal((await state(await set({...allDestinations,qrUrl:"https://example.test/not-stored"}),400)).error,"invalid_payment_destinations");
  assert.deepEqual(await state(await f.request(path,{cookie:f.owner}),200),{destinations:null});
  const initial=await state(await set({...allDestinations,upiId:"STUDIO@FIXTURE",ifsc:"test0000001"}),200);
  assert.deepEqual(initial.destinations,allDestinations);
  const saved=await f.request(path,{cookie:f.owner});
  assert.match(saved.headers.get("cache-control")??"",/private, no-store/);
  assert.deepEqual((await state(saved,200)).destinations,allDestinations);
  assert.deepEqual(await state(await f.request(path,{cookie:owner2}),200),{destinations:null});
  const independent={payeeName:"Another owner",upiId:"other@fixture"};
  await state(await set(independent,owner2),200);
  const { id }=(await state(await f.book(f.customer),201)).booking;
  await state(await f.quote(id,100_001,f.owner,35_001,initial.destinations),200);
  const newProfile={payeeName:"New name",bankName:"New test bank",accountNumber:"00000000002",ifsc:"TEST0000002"};
  assert.deepEqual(await state(await set(newProfile),200),{destinations:newProfile});
  assert.deepEqual(await state(await f.request(path,{cookie:owner2}),200),{destinations:independent});
  assert.deepEqual((await state(await f.request("/api/customer/bookings/"+id+"/payment",{cookie:f.customer}),200)).destinations,allDestinations);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM booking_payment_profiles").get()?.n,2);
  await state(await f.request("/api/health",{cookie:f.owner,method:"PUT",json:{destinations:newProfile}}),405);
  f.disablePayment();
  await state(await f.request(path,{cookie:f.owner}),503);
});
