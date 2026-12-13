#!/usr/bin/env python3
"""Rehearse the exact capacity migration and simultaneous writes in disposable SQLite."""
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier

ROOT = Path(__file__).resolve().parents[1]
WORKERS = 12
with TemporaryDirectory(prefix="gf-booking-capacity-") as directory:
    path = Path(directory) / "booking.sqlite"
    with sqlite3.connect(path) as db:
        db.execute("PRAGMA foreign_keys=ON")
        for migration in sorted((ROOT / "migrations").glob("*.sql")):
            if migration.name != "0006_worker_schema_compat.sql":
                db.executescript(migration.read_text())
        db.executescript((ROOT / "migrations/0006_worker_schema_compat.sql").read_text())
        db.executemany(
            "INSERT INTO customer_accounts(id,email,password_hash,password_salt,full_name,phone) VALUES(?,?, 'synthetic','synthetic','Synthetic Customer','0000000000')",
            [(str(i), f"customer-{i}@example.test") for i in range(WORKERS)],
        )
        db.execute(
            "INSERT INTO booking_slots(id,service_slug,slot_date,starts_at,ends_at,capacity) VALUES('future','photography','2099-01-03','10:00','17:00',4)"
        )

    barrier = Barrier(WORKERS)

    def try_booking(number):
        with sqlite3.connect(path, timeout=30) as connection:
            connection.execute("PRAGMA foreign_keys=ON")
            barrier.wait(timeout=15)
            try:
                connection.execute(
                    "INSERT INTO bookings(id,customer_id,slot_id,service_slug) VALUES(?,?,'future','photography')",
                    (f"request-{number}", str(number)),
                )
                return "accepted"
            except sqlite3.IntegrityError as rejected:
                assert str(rejected) == "booking_capacity_reached", rejected
                return "full"

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        results = list(pool.map(try_booking, range(WORKERS)))
    assert results.count("accepted") == 4 and results.count("full") == 8, results
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT COUNT(*) FROM bookings").fetchone()[0] == 4
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    print("PASS: 12 simultaneous connections, 4 accepted, 8 rejected, integrity and foreign keys clean")
