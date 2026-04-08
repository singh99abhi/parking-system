# Parking Lot System (Node + React(Vite) + SQLite)

A simple parking lot system with fixed slots:
- **BIKE**: 5
- **CAR**: 5
- **TRUCK**: 2

Pricing:
- Up to **3 hours** → **₹30**
- **3 to 6 hours** → **₹85**
- More than **6 hours** → **₹120**

---

## How to run (2 terminals)

### 1) Start Backend (Node + SQLite)

```bash
cd server
npm install
node index.js
```

Backend runs at `http://localhost:4000`

### 2) Start Frontend (Vite + React)

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at the URL Vite prints (usually `http://localhost:5173`).

Note: `frontend/vite.config.js` proxies `/api` to the backend, so the frontend can call backend APIs without CORS issues.

---

## Features

- **Park a vehicle** (vehicle number + type) → generates a **ticketId**
- **Exit a vehicle** (by ticketId or vehicle number) → calculates **time stayed** + **fee**
- **Show available slots**
- Stores **entry time** and **exit time** in SQLite

---

## API Endpoints

### Get available slots
`GET /api/slots`

### Park a vehicle
`POST /api/park`

Body:
```json
{ "vehicleNumber": "DL01AB1234", "vehicleType": "CAR" }
```

### Exit a vehicle
`POST /api/exit`

Body (either one works):
```json
{ "ticketId": 1 }
```
or
```json
{ "vehicleNumber": "DL01AB1234" }
```

### List currently parked vehicles
`GET /api/tickets/active`

---

## Database

Backend uses **SQLite** file: `server/parking.db` (ignored by `.gitignore`).

