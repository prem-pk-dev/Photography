import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import {pbkdf2Sync,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import worker from '../worker/index.ts';
import test from 'node:test';

test('booking lifecycle works on an isolated pre-booking fixture', async () => {
const db=new DatabaseSync(':memory:',{enableForeignKeyConstraints:false,allowExtension:false});
for (const name of readdirSync('migrations').filter(name => /^000[1-6]_.*\.sql$/.test(name)).sort()) {
 db.exec(readFileSync('migrations/'+name,'utf8'));
}
db.exec('PRAGMA foreign_keys=ON');
const DB={prepare(sql){let params=[];const stmt=db.prepare(sql);return {bind(...x){params=x;return this},async first(){return stmt.get(...params)??null},async all(){return {success:true,results:stmt.all(...params)}},async run(){return {success:true,meta:{changes:Number(stmt.run(...params).changes)}}}}},async batch(){throw Error('not used during rehearsal')}};
const origin='https://golden-films-rehearsal.example.test';
async function request(path,status,{body,cookie,ip='192.0.2.146'}={}){
 const r=await worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{origin,'content-type':'application/json','cf-connecting-ip':ip,...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
 const data=await r.json();
 if (status) assert.equal(r.status,status,path+' returned '+r.status+' with '+(data.error??''));return {status:r.status,data,cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
assert.equal((await request('/api/ready',200)).data.capabilities.customerBooking,false);
db.exec(readFileSync('docs/forward-migrations/2026-11-18-customer-booking-forward.sql','utf8'));
assert.equal((await request('/api/ready',200)).data.capabilities.customerBooking,true);
const salt=randomBytes(16), pw=randomBytes(25).toString('base64url');
db.prepare('INSERT INTO admin_users(id,email,password_hash,password_salt,role,is_active) VALUES (?,?,?,?,?,1)').run('isolated-gf-fixture','owner-rehearsal@example.test',pbkdf2Sync(pw,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),'owner');
const auth=(await request('/api/admin/login',200,{body:{email:'owner-rehearsal@example.test',password:pw}})).cookie;
assert.ok(auth?.startsWith('__Host-gf_admin='));
await request('/api/admin/slots',400,{cookie:auth,body:{serviceSlug:'photography',date:'2099-01-02',startsAt:'1x:00',endsAt:'11:00'}});
const slot=(await request('/api/admin/slots',201,{cookie:auth,body:{serviceSlug:'photography',date:'2099-01-02',startsAt:'10:00',endsAt:'11:00'}})).data.id;
const list='/api/booking/slots?service=photography&from=2099-01-01&to=2099-01-03';
assert.equal((await request(list,200)).data.slots.some(s=>s.id===slot),true);
const setStatus=(status,code)=>request('/api/admin/slots/status',code,{cookie:auth,body:{id:slot,status}});
await setStatus('blocked',200);
assert.equal((await request(list,200)).data.slots.some(s=>s.id===slot),false);
await setStatus('available',200);
await request('/api/customer/register',400,{body:{email:'customer-rehearsal@example.test',password:pw,fullName:'Synthetic Customer',phone:'---- ----'}});
const customerEmail='customer-rehearsal@example.test';
const profile={email:customerEmail,fullName:'Synthetic Customer',phone:'0000000000'};
await request('/api/customer/register',400,{body:{...profile,password:'Pipal42'}});
const shortPassword='Pipal427';
const signup=(await request('/api/customer/register',201,{body:{...profile,password:shortPassword}})).cookie;
assert.ok(signup?.startsWith('__Host-gf_customer='));
await request('/api/customer/logout',200,{cookie:signup,body:{}});
await request('/api/customer/login',401,{body:{email:customerEmail,password:'Pipal428'}});
const user=(await request('/api/customer/login',200,{body:{email:customerEmail,password:shortPassword}})).cookie;
assert.ok(user?.startsWith('__Host-gf_customer='));
const booking=(await request('/api/bookings',201,{cookie:user,body:{slotId:slot,note:'Synthetic request; this is not a real booking.'}})).data.booking;
assert.equal(booking.status,'pending');
await request('/api/bookings',409,{cookie:user,body:{slotId:slot,note:'Duplicate fixture'}});
await setStatus('blocked',409);
const status=(await request('/api/admin/bookings/status',200,{cookie:auth,body:{id:booking.id,status:'confirmed',adminNote:'Synthetic confirmation'}})).data.status;
assert.equal(status,'confirmed');
await request('/api/admin/bookings/status',409,{cookie:auth,body:{id:booking.id,status:'rejected'}});
await request('/api/admin/bookings/status',409,{cookie:auth,body:{id:booking.id,status:'confirmed'}});
assert.equal((await request('/api/customer/bookings',200,{cookie:user})).data.bookings.find(b=>b.id===booking.id)?.status,'confirmed');

const oldBooking=db.prepare('SELECT * FROM bookings WHERE id=?').get(booking.id);
db.exec(readFileSync('migrations/0009_booking_capacity.sql','utf8'));
assert.deepEqual(db.prepare('SELECT * FROM bookings WHERE id=?').get(booking.id),oldBooking);
assert.equal(db.prepare('SELECT capacity FROM booking_slots WHERE id=?').get(slot)?.capacity,1);
assert.equal((await request(list,200)).data.slots.some(s=>s.id===slot),false);

const newSlot=(await request('/api/admin/slots',201,{cookie:auth,body:{
  serviceSlug:'photography',date:'2099-01-03',startsAt:'10:00',endsAt:'17:00'
}})).data.id;
db.prepare('UPDATE booking_slots SET capacity=4 WHERE id=?').run(newSlot);
const accounts=await Promise.all(Array.from({length:5},(_,i)=>request('/api/customer/register',201,{body:{
  fullName:'Synthetic Customer '+i,email:'capacity-'+i+'@example.test',phone:'0000000000',password:pw
}})));
assert.ok((await request('/api/customer/login',200,{body:{email:'capacity-0@example.test',password:pw}})).cookie?.startsWith('__Host-gf_customer='));
const ask=(cookie,status)=>request('/api/bookings',status,{cookie,body:{slotId:newSlot}});
const first=await ask(accounts[0].cookie,201);
assert.equal((await ask(accounts[0].cookie,409)).data.error,'slot_already_requested');
assert.equal((await request(list,200)).data.slots.some(s=>s.id===newSlot),true);
const parallel=await Promise.all(accounts.slice(1).map(a=>ask(a.cookie,0)));
assert.deepEqual(parallel.map(r=>r.status).sort(),[201,201,201,409]);
assert.equal(parallel.find(r=>r.status===409)?.data.error,'slot_unavailable');
assert.equal((await request(list,200)).data.slots.some(s=>s.id===newSlot),false);
await request('/api/admin/bookings/status',200,{cookie:auth,body:{id:first.data.booking.id,status:'confirmed'}});
assert.throws(()=>db.prepare('UPDATE booking_slots SET capacity=3 WHERE id=?').run(newSlot),/booking_capacity_below_active_requests/);
await request('/api/admin/bookings/status',200,{cookie:auth,body:{id:first.data.booking.id,status:'cancelled'}});
assert.equal((await request(list,200)).data.slots.some(s=>s.id===newSlot),true);
await ask(accounts[parallel.findIndex(r=>r.status===409)+1].cookie,201);
assert.equal((await request(list,200)).data.slots.some(s=>s.id===newSlot),false);
assert.deepEqual(db.prepare('SELECT * FROM bookings WHERE id=?').get(booking.id),oldBooking);
// Rehearse the additive date-request migration (existing legacy booking/slot rows unchanged).
const bookingsBeforeDateMigration = db.prepare('SELECT * FROM bookings ORDER BY id').all();
const slotsBeforeDateMigration = db.prepare('SELECT * FROM booking_slots ORDER BY id').all();
const range = {
  startDate:'2099-03-02',endDate:'2099-03-05',startTime:'10:00',endTime:'22:00',serviceSlug:'photography',
  address:'Studio test venue, Jaipur',contactPhone:'+91 98765 43210',contactEmail:'Event@Example.test',
  note:'Synthetic request; no live booking.',
};
const sendRange=(body,status,cookie=user,ip='192.0.2.180')=>request('/api/bookings',status,{body,cookie,ip});
assert.equal((await request('/api/ready',200)).data.capabilities.bookingDateRange,false);
assert.equal((await sendRange(range,503)).data.error,'booking_date_range_unavailable');
assert.equal((await request('/api/admin/bookings?status=confirmed',200,{cookie:auth})).data.bookings.find(x=>x.id===booking.id)?.request_kind,'slot');
db.exec(readFileSync('migrations/0010_booking_date_requests.sql','utf8'));
assert.equal((await request('/api/ready',200)).data.capabilities.bookingDateRange,true);
assert.deepEqual(db.prepare('SELECT * FROM bookings ORDER BY id').all(),bookingsBeforeDateMigration);
assert.deepEqual(db.prepare('SELECT * FROM booking_slots ORDER BY id').all(),slotsBeforeDateMigration);
await request('/api/bookings',401,{body:range});
await request('/api/admin/bookings',401);
for (const [i,extra] of [
  {startDate:'2099-02-30'},
  {startDate:'2000-01-01'},
  {endDate:'2099-03-01'},
  {endDate:''},
  {startTime:''},
  {startTime:'24:00'},
  {endTime:'9:30'},
  {endTime:'12:61'},
  {endDate:range.startDate,endTime:'08:00'},
  {endDate:range.startDate,endTime:range.startTime},
  {address:' '},
  {contactEmail:'wrong-email'},
  {contactPhone:'000'},
  {serviceSlug:'unknown'},
  {slotId:slot},
].entries()) await sendRange({...range,...extra},400,user,'192.0.2.'+(190+i));
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM booking_date_requests').get()?.n,0);
const dateRequest=(await sendRange(range,201)).data.booking;
assert.deepEqual(dateRequest,{
  id:dateRequest.id,status:'pending',startDate:range.startDate,endDate:range.endDate,startTime:range.startTime,endTime:range.endTime,
});
assert.equal((await sendRange(range,409)).data.error,'booking_already_requested');
// Same-day requests and overlapping ranges are legitimate.
const overlapping=(await sendRange({...range,endDate:range.startDate,endTime:'14:00'},201,accounts[1].cookie)).data.booking;
const crossMidnight=(await sendRange({...range,startTime:'22:00',endTime:'08:00'},201)).data.booking;
assert.equal(crossMidnight.endTime,'08:00');
assert.equal((await request('/api/ready',200)).data.capabilities.bookingServiceOptions,false);
assert.equal((await sendRange({...range,serviceSlug:'pre-wedding'},503,user,'192.0.2.222')).data.error,'booking_service_unavailable');
const oldRequests = db.prepare('SELECT id,service_slug,status FROM booking_date_requests ORDER BY id').all();
db.exec(readFileSync('migrations/0011_booking_service_options.sql','utf8'));
assert.deepEqual(db.prepare('SELECT id,service_slug,status FROM booking_date_requests ORDER BY id').all(),oldRequests);
assert.equal((await request('/api/ready',200)).data.capabilities.bookingServiceOptions,true);
const pre=(await sendRange({...range,serviceSlug:'pre-wedding'},201,user,'192.0.2.223')).data.booking;
const portrait=(await sendRange({...range,serviceSlug:'portrait'},201,user,'192.0.2.223')).data.booking;
assert.equal((await sendRange({...range,serviceSlug:'portrait'},409,user,'192.0.2.223')).data.error,'booking_already_requested');
assert.deepEqual(db.prepare('SELECT service_slug,service_option FROM booking_date_requests WHERE id=?').get(pre.id),
  db.prepare("SELECT 'photography' AS service_slug,'pre-wedding' AS service_option").get());
for (const [path,cookie] of [['/api/admin/bookings?status=pending',auth],['/api/customer/bookings',user]]) {
  const rows=(await request(path,200,{cookie})).data.bookings;
  assert.equal(rows.find(x=>x.id===pre.id)?.service_slug,'pre-wedding');
  assert.equal(rows.find(x=>x.id===portrait.id)?.service_slug,'portrait');
  assert.equal(rows.find(x=>x.id===dateRequest.id)?.service_slug,'photography');
}

const pending=(await request('/api/admin/bookings?status=pending',200,{cookie:auth})).data.bookings;
assert.ok(pending.some(x=>x.id===overlapping.id&&x.start_date===x.end_date));
const adminRange=pending.find(x=>x.id===dateRequest.id);
assert.equal(adminRange.request_kind,'date_range');
assert.equal(adminRange.start_date,range.startDate);
assert.equal(adminRange.end_date,range.endDate);
assert.equal(adminRange.start_time,range.startTime);
assert.equal(adminRange.end_time,range.endTime);
assert.equal(adminRange.address,range.address);
assert.equal(adminRange.contact_phone,range.contactPhone);
assert.equal(adminRange.contact_email,range.contactEmail.toLowerCase());
assert.equal(adminRange.slot_date,null);
assert.equal(adminRange.starts_at,null);
assert.equal(adminRange.ends_at,null);
const otherCustomer=(await request('/api/customer/bookings',200,{cookie:accounts[1].cookie})).data.bookings;
assert.ok(otherCustomer.some(x=>x.id===overlapping.id));
assert.equal(otherCustomer.some(x=>x.id===dateRequest.id),false);
const dateReview=(id,status,code)=>
  request('/api/admin/bookings/status',code,{cookie:auth,body:{id,status,adminNote:'Review fixture only'}});
await dateReview(dateRequest.id,'completed',409);
await dateReview(dateRequest.id,'confirmed',200);
await dateReview(overlapping.id,'rejected',200);
await dateReview(overlapping.id,'confirmed',409);
await dateReview(dateRequest.id,'completed',200);
const customerHistory=(await request('/api/customer/bookings',200,{cookie:user})).data.bookings;
assert.equal(customerHistory.find(x=>x.id===dateRequest.id)?.status,'completed');
assert.equal(customerHistory.find(x=>x.id===dateRequest.id)?.admin_note,'Review fixture only');
assert.equal(customerHistory.find(x=>x.id===dateRequest.id)?.address,range.address);
assert.equal(customerHistory.find(x=>x.id===booking.id)?.request_kind,'slot');
assert.equal(customerHistory.find(x=>x.id===booking.id)?.starts_at,'10:00');
assert.equal(customerHistory.find(x=>x.id===booking.id)?.start_time,'10:00');
assert.equal((await sendRange(range,201)).data.booking.status,'pending');
assert.deepEqual(db.prepare('SELECT * FROM bookings ORDER BY id').all(),bookingsBeforeDateMigration);
assert.deepEqual(db.prepare('SELECT * FROM booking_slots ORDER BY id').all(),slotsBeforeDateMigration);
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
db.close();
});
