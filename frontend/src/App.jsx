import { useEffect, useMemo, useState } from "react";
import "./App.css";

function App() {
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("CAR");

  const [exitTicketId, setExitTicketId] = useState("");
  const [exitVehicleNumber, setExitVehicleNumber] = useState("");

  const [slots, setSlots] = useState(null);
  const [active, setActive] = useState([]);
  const [output, setOutput] = useState("Ready.");

  const canExit = useMemo(
    () => exitTicketId.trim() !== "" || exitVehicleNumber.trim() !== "",
    [exitTicketId, exitVehicleNumber]
  );

  async function api(path, body) {
    const res = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
    return data;
  }

  async function refresh() {
    const [s, a] = await Promise.all([api("/api/slots"), api("/api/tickets/active")]);
    setSlots(s);
    setActive(a);
  }

  useEffect(() => {
    refresh().catch((e) => setOutput(e.message));
  }, []);

  async function onPark() {
    try {
      setOutput("Parking...");
      const result = await api("/api/park", { vehicleNumber, vehicleType });
      setOutput("Parked:\n" + JSON.stringify(result, null, 2));
      setVehicleNumber("");
      await refresh();
    } catch (e) {
      setOutput("Error:\n" + e.message);
    }
  }

  async function onExit() {
    try {
      setOutput("Exiting...");
      const body = {};
      if (exitTicketId.trim() !== "") body.ticketId = Number(exitTicketId);
      if (exitVehicleNumber.trim() !== "") body.vehicleNumber = exitVehicleNumber;
      const result = await api("/api/exit", body);
      setOutput("Exited:\n" + JSON.stringify(result, null, 2));
      setExitTicketId("");
      setExitVehicleNumber("");
      await refresh();
    } catch (e) {
      setOutput("Error:\n" + e.message);
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: "24px auto", padding: "0 16px", fontFamily: "system-ui, Arial" }}>
      <h1>Parking Lot</h1>
      <div style={{ color: "#666", marginBottom: 10 }}>
        Pricing: up to 3h ₹30 | 3–6h ₹85 | &gt;6h ₹120
      </div>

      <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 14, marginBottom: 12 }}>
        <h3 style={{ marginTop: 0 }}>Available Slots</h3>
        {!slots ? (
          <div>Loading...</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Type</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Total</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Occupied</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Available</th>
              </tr>
            </thead>
            <tbody>
              {["BIKE", "CAR", "TRUCK"].map((t) => (
                <tr key={t}>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{t}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{slots[t].total}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{slots[t].occupied}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{slots[t].available}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button style={{ marginTop: 10 }} onClick={() => refresh().catch((e) => setOutput(e.message))}>
          Refresh
        </button>
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 14, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Park Vehicle</h3>
          <label style={{ display: "block", fontSize: 13, marginTop: 10 }}>Vehicle Number</label>
          <input
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value)}
            placeholder="e.g. DL01AB1234"
            style={{ width: "100%", padding: 8, marginTop: 6 }}
          />

          <label style={{ display: "block", fontSize: 13, marginTop: 10 }}>Vehicle Type</label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            style={{ width: "100%", padding: 8, marginTop: 6 }}
          >
            <option value="BIKE">BIKE</option>
            <option value="CAR">CAR</option>
            <option value="TRUCK">TRUCK</option>
          </select>

          <button style={{ marginTop: 12 }} onClick={onPark} disabled={vehicleNumber.trim() === ""}>
            Park
          </button>
        </div>

        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 14, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Exit Vehicle</h3>
          <label style={{ display: "block", fontSize: 13, marginTop: 10 }}>Ticket ID (optional)</label>
          <input
            value={exitTicketId}
            onChange={(e) => setExitTicketId(e.target.value)}
            placeholder="e.g. 1"
            style={{ width: "100%", padding: 8, marginTop: 6 }}
          />

          <label style={{ display: "block", fontSize: 13, marginTop: 10 }}>OR Vehicle Number</label>
          <input
            value={exitVehicleNumber}
            onChange={(e) => setExitVehicleNumber(e.target.value)}
            placeholder="e.g. DL01AB1234"
            style={{ width: "100%", padding: 8, marginTop: 6 }}
          />

          <button style={{ marginTop: 12 }} onClick={onExit} disabled={!canExit}>
            Exit
          </button>
        </div>
      </div>

      <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 14, marginTop: 12 }}>
        <h3 style={{ marginTop: 0 }}>Currently Parked</h3>
        {active.length === 0 ? (
          <div>No vehicles parked.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Ticket</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Vehicle</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Type</th>
                <th style={{ border: "1px solid #ddd", padding: 8, textAlign: "left" }}>Entry Time</th>
              </tr>
            </thead>
            <tbody>
              {active.map((t) => (
                <tr key={t.id}>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{t.id}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{t.vehicleNumber}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{t.vehicleType}</td>
                  <td style={{ border: "1px solid #ddd", padding: 8 }}>{t.entryTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 14, marginTop: 12 }}>
        <h3 style={{ marginTop: 0 }}>Output</h3>
        <pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>{output}</pre>
      </div>
    </div>
  );
}

export default App;
