const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();

// ---------------- config ----------------
const PORT = 4000;
const TOTAL_SLOTS = { BIKE: 5, CAR: 5, TRUCK: 2 };

// ---------------- app ----------------
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public")); // UI is in server/public/

// ---------------- db ----------------
const db = new sqlite3.Database("./parking.db");

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_number TEXT NOT NULL,
    vehicle_type TEXT NOT NULL,
    entry_time TEXT NOT NULL,
    exit_time TEXT,
    fee INTEGER,
    status TEXT NOT NULL CHECK (status IN ('PARKED','EXITED'))
  )`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_vehicle_parked ON tickets(vehicle_number, status)`);
});

// ---------------- helpers ----------------
function normalizeType(x) {
  const t = String(x || "").trim().toUpperCase();
  return t === "BIKE" || t === "CAR" || t === "TRUCK" ? t : null;
}

function nowIso() {
  return new Date().toISOString();
}

function feeByMinutes(minutes) {
  const hours = minutes / 60;
  if (hours <= 3) return 30;
  if (hours <= 6) return 85;
  return 120;
}

function minutesBetween(entryIso, exitIso) {
  return Math.max(0, Math.ceil((Date.parse(exitIso) - Date.parse(entryIso)) / 60000));
}

function getSlots(cb) {
  // Count PARKED vehicles per type, then compute available = total - occupied
  db.all(
    `SELECT vehicle_type, COUNT(*) AS occupied
     FROM tickets
     WHERE status = 'PARKED'
     GROUP BY vehicle_type`,
    (err, rows) => {
      if (err) return cb(err);

      const occupied = { BIKE: 0, CAR: 0, TRUCK: 0 };
      for (const r of rows || []) {
        const t = String(r.vehicle_type).toUpperCase();
        if (occupied[t] !== undefined) occupied[t] = Number(r.occupied);
      }

      cb(null, {
        BIKE: { total: TOTAL_SLOTS.BIKE, occupied: occupied.BIKE, available: TOTAL_SLOTS.BIKE - occupied.BIKE },
        CAR: { total: TOTAL_SLOTS.CAR, occupied: occupied.CAR, available: TOTAL_SLOTS.CAR - occupied.CAR },
        TRUCK: { total: TOTAL_SLOTS.TRUCK, occupied: occupied.TRUCK, available: TOTAL_SLOTS.TRUCK - occupied.TRUCK },
      });
    }
  );
}

// ---------------- routes ----------------
app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/api/slots", (_req, res) => {
  getSlots((err, slots) => {
    if (err) return res.status(500).json({ error: "Could not load slots" });
    res.json(slots);
  });
});

app.get("/api/tickets/active", (_req, res) => {
  db.all(
    `SELECT id,
            vehicle_number AS vehicleNumber,
            vehicle_type AS vehicleType,
            entry_time AS entryTime
     FROM tickets
     WHERE status = 'PARKED'
     ORDER BY id DESC`,
    (err, rows) => {
      if (err) return res.status(500).json({ error: "Could not load active tickets" });
      res.json(rows || []);
    }
  );
});

// Park: { vehicleNumber, vehicleType }
app.post("/api/park", (req, res) => {
  const vehicleNumber = String(req.body?.vehicleNumber || "").trim();
  const vehicleType = normalizeType(req.body?.vehicleType);

  if (!vehicleNumber) return res.status(400).json({ error: "vehicleNumber is required" });
  if (!vehicleType) return res.status(400).json({ error: "vehicleType must be BIKE/CAR/TRUCK" });

  // 1) Block duplicates (same vehicle already PARKED)
  db.get(
    `SELECT id FROM tickets WHERE vehicle_number = ? AND status = 'PARKED'`,
    [vehicleNumber],
    (err, row) => {
      if (err) return res.status(500).json({ error: "DB error" });
      if (row) return res.status(409).json({ error: "Vehicle already parked", ticketId: row.id });

      // 2) Check slots
      getSlots((err2, slots) => {
        if (err2) return res.status(500).json({ error: "Could not load slots" });
        if (slots[vehicleType].available <= 0) return res.status(409).json({ error: "Parking Full" });

        // 3) Create ticket
        const entryTime = nowIso();
        db.run(
          `INSERT INTO tickets(vehicle_number, vehicle_type, entry_time, status)
           VALUES (?, ?, ?, 'PARKED')`,
          [vehicleNumber, vehicleType, entryTime],
          function (err3) {
            if (err3) return res.status(500).json({ error: "Could not park vehicle" });
            res.json({ ticketId: this.lastID, vehicleNumber, vehicleType, entryTime });
          }
        );
      });
    }
  );
});

// Exit: { ticketId } OR { vehicleNumber }
app.post("/api/exit", (req, res) => {
  const ticketId = req.body?.ticketId ? Number(req.body.ticketId) : null;
  const vehicleNumber = String(req.body?.vehicleNumber || "").trim();

  if (!ticketId && !vehicleNumber) return res.status(400).json({ error: "Provide ticketId or vehicleNumber" });

  const sql = ticketId
    ? `SELECT * FROM tickets WHERE id = ?`
    : `SELECT * FROM tickets WHERE vehicle_number = ? AND status = 'PARKED' ORDER BY id DESC LIMIT 1`;
  const param = ticketId ? ticketId : vehicleNumber;

  db.get(sql, [param], (err, ticket) => {
    if (err) return res.status(500).json({ error: "DB error" });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    if (ticket.status !== "PARKED") return res.status(409).json({ error: "Vehicle already exited" });

    const exitTime = nowIso();
    const totalMinutes = minutesBetween(ticket.entry_time, exitTime);
    const fee = feeByMinutes(totalMinutes);

    db.run(
      `UPDATE tickets SET exit_time = ?, fee = ?, status = 'EXITED' WHERE id = ?`,
      [exitTime, fee, ticket.id],
      (err2) => {
        if (err2) return res.status(500).json({ error: "Could not exit vehicle" });
        res.json({
          ticketId: ticket.id,
          vehicleNumber: ticket.vehicle_number,
          vehicleType: ticket.vehicle_type,
          entryTime: ticket.entry_time,
          exitTime,
          totalMinutes,
          fee,
        });
      }
    );
  });
});

app.listen(PORT, () => {
  console.log(`Server: http://localhost:${PORT}`);
  
});

