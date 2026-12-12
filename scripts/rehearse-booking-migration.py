#!/usr/bin/env python3
"""Rehearse the exact booking-forward SQL on synthetic, in-memory SQLite only.

This cannot connect to Cloudflare or accept real data, a database path, or credentials.
It does not replace an approved Cloudflare export and isolated D1 restore.
"""
from collections import Counter
from pathlib import Path
import re
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
BOOKING_TABLES = {"customer_accounts", "customer_sessions", "booking_slots", "bookings", "booking_rate_limits"}
INDEXES = {"idx_customer_sessions_expiry", "idx_booking_slots_available", "idx_bookings_one_active_per_slot",
           "idx_bookings_customer_created", "idx_bookings_status_created"}

def check(condition, message):
    if not condition:
        raise RuntimeError(message)

def quoted(name):
    return '"' + name.replace('"', '""') + '"'

def snapshot(db, tables=None):
    schema = tuple(row for row in db.execute("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name")
                   if tables is None or row[2] in tables)
    data = {row[1]: Counter(db.execute(f"SELECT * FROM {quoted(row[1])}"))
            for row in schema if row[0] == "table"}
    return schema, data

def contract(source, key):
    route = source.split('if (url.pathname === "/api/ready"', 1)[1]
    block = re.search(r"const " + key + r": Record<string, string\[\]>\s*=\s*\{(.*?)\};", route, re.S)
    check(block is not None, f"Cannot find Worker readiness contract: {key}")
    fields = {table: set(re.findall(r'"([^"]+)"', values))
              for table, values in re.findall(r"(\w+):\s*\[([^\]]+)\]", block[1])}
    check(bool(fields), f"Empty readiness contract: {key}")
    return fields

def ready(db, fields):
    return all(expected <= {row[1] for row in db.execute(f"PRAGMA table_info({quoted(table)})")}
               for table, expected in fields.items())

def integrity(db):
    check(not list(db.execute("PRAGMA foreign_key_check")), "Foreign-key errors")
    check(db.execute("PRAGMA integrity_check").fetchone() == ("ok",), "SQLite integrity error")

def run():
    base = [p.read_text(encoding="utf-8") for p in sorted((ROOT / "migrations").glob("000[1-6]_*.sql"))]
    check(len(base) == 6, "Expected six pre-booking schema files")
    forward = (ROOT / "docs/forward-migrations/2026-11-18-customer-booking-forward.sql").read_text(encoding="utf-8")
    worker = (ROOT / "worker/index.ts").read_text(encoding="utf-8")
    core = contract(worker, "required")
    booking = contract(worker, "bookingRequired")
    check(set(booking) == BOOKING_TABLES, "Booking table list changed")
    for has_history in (False, True):
        with sqlite3.connect(":memory:") as db:
            db.set_authorizer(lambda action, *_: sqlite3.SQLITE_DENY if action in
                              (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH) else sqlite3.SQLITE_OK)
            db.execute("PRAGMA foreign_keys = ON")
            for sql in base[:5]:
                db.executescript(sql)
            db.executescript("""
                INSERT INTO admin_users (id,email,password_hash,password_salt,role)
                VALUES ('fixture-admin','fixture@example.test','synthetic-hash','synthetic-salt','editor');
                INSERT INTO enquiries (id,name,service,message,consent,created_at)
                VALUES ('fixture-enquiry','Synthetic visitor','wedding','Synthetic enquiry',1,'2026-11-21T10:00:00Z');
                INSERT INTO site_content (page_slug,draft_json,updated_by)
                VALUES ('home','{"fixture":true}','fixture-admin');
                INSERT INTO site_content_revisions (id,page_slug,content_json,revision_status,changed_by)
                VALUES ('fixture-revision','home','{"fixture":true}','draft','fixture-admin');
                INSERT INTO projects (id,slug,category_id,cover_object_key,status)
                VALUES ('fixture-project','fixture-project','wedding-photography','fixture.jpg','published');
                INSERT INTO project_translations (project_id,language,title,description)
                VALUES ('fixture-project','en','Synthetic project','Rehearsal only');
            """)
            db.executescript(base[5])
            if has_history:
                db.executescript("""
                    CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
                    INSERT INTO d1_migrations VALUES (1, 'synthetic-history');
                """)
            check(ready(db, core) and not ready(db, booking), "Unexpected fixture readiness")
            before = snapshot(db)
            db.executescript(forward)
            after = snapshot(db)
            check(snapshot(db, set(before[1])) == before, "Pre-existing schema, indexes, or rows changed")
            check(set(after[1]) - set(before[1]) == BOOKING_TABLES, "Unexpected table changes")
            check(not any(after[1][t] for t in BOOKING_TABLES), "Migration inserted booking rows")
            check({r[1] for r in after[0] if r[0] == "index"} >= INDEXES, "Missing booking indexes")
            check(ready(db, core) and ready(db, booking), "Readiness did not become complete")
            integrity(db)
            db.executescript("""
                INSERT INTO customer_accounts (id,email,password_hash,password_salt,full_name,phone)
                VALUES ('fixture-customer','customer@example.test','synthetic','synthetic','Synthetic customer','0000000000');
                INSERT INTO booking_slots (id,service_slug,slot_date,starts_at,ends_at,created_by)
                VALUES ('fixture-slot','wedding-photography','2099-01-01','10:00','11:00','fixture-admin');
                INSERT INTO bookings (id,customer_id,slot_id,service_slug)
                VALUES ('fixture-booking','fixture-customer','fixture-slot','wedding-photography');
            """)
            before_repeat = snapshot(db)
            db.executescript(forward)
            check(snapshot(db) == before_repeat, "Reapplying changed existing data or schema")
            check(ready(db, core) and ready(db, booking), "Reapply changed readiness")
            integrity(db)
            print(f"PASS: synthetic history {'present' if has_history else 'absent'}; booking ready; original data and schema preserved; second apply unchanged")

if __name__ == "__main__":
    run()
