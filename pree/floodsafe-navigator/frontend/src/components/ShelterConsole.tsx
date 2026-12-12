"use client";

import { useState } from "react";
import { updateCapacity, updateSosStatus, updateVolunteerStatus, verifyHazard } from "@/lib/api";
import { useHub } from "./HubProvider";
import type { Shelter } from "@/lib/schemas";

export function ShelterConsole() {
  const { data, offline, demo, refresh, setData } = useHub();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  if (!data) return <div className="loading-card">Loading verified shelter data…</div>;
  const updateShelter = async (shelter: Shelter, occupied: number) => {
    if (offline && !demo) { setMessage("Capacity edits require a live connection."); return; }
    if (occupied < 0 || occupied > shelter.capacity) { setMessage(`Enter between 0 and ${shelter.capacity}.`); return; }
    setBusy(shelter.id); setMessage("");
    try {
      const updated = demo ? { ...shelter, occupied, available: shelter.capacity - occupied } : await updateCapacity(shelter.id, occupied);
      setData({ ...data, shelters: data.shelters.map((item) => item.id === updated.id ? updated : item) });
      setMessage(`${updated.name} capacity updated.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Capacity update failed."); }
    finally { setBusy(""); }
  };
  const setHazardVerification = async (id: string, verified: boolean) => {
    if (offline && !demo) { setMessage("Hazard verification requires a live connection."); return; }
    setBusy(id); setMessage("");
    try {
      const hazard = data.hazards.find((item) => item.id === id);
      if (!hazard) return;
      const updated = demo ? { ...hazard, verified } : await verifyHazard(id, verified);
      setData({ ...data, hazards: data.hazards.map((item) => item.id === updated.id ? updated : item) });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Verification update failed."); }
    finally { setBusy(""); }
  };
  const updateSos = async (id: string, status: string) => {
    if (offline && !demo) { setMessage("SOS assignment requires a live connection."); return; }
    try {
      const current = data.sos.find((record) => record.id === id);
      if (!current) return;
      const item = demo ? { ...current, status: status as typeof current.status } : await updateSosStatus(id, status);
      setData({ ...data, sos: data.sos.map((record) => record.id === id ? item : record) });
    } catch (error) { setMessage(error instanceof Error ? error.message : "SOS update failed."); }
  };
  const updateVolunteer = async (id: string, status: string) => {
    if (offline && !demo) { setMessage("Volunteer dispatch requires a live connection."); return; }
    try {
      const current = data.volunteers.find((record) => record.id === id);
      if (!current) return;
      const item = demo ? { ...current, status: status as typeof current.status } : await updateVolunteerStatus(id, status);
      setData({ ...data, volunteers: data.volunteers.map((record) => record.id === id ? item : record) });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Volunteer update failed."); }
  };
  return <div className="console-stack">
    <section className="panel">
      <div className="section-title"><div><span className="eyebrow">OPERATIONS</span><h2>Shelter capacity</h2></div><button className="text-button" disabled={offline || demo} onClick={() => void refresh().catch((error) => setMessage(error.message))}>Refresh live data</button></div>
      {message && <p className="inline-message" role="status">{message}</p>}
      <div className="table-wrap"><table><thead><tr><th>Shelter</th><th>Occupancy</th><th>Accessible</th><th>Contact</th><th>Update</th></tr></thead>
        <tbody>{data.shelters.map((shelter) => <tr key={shelter.id}><td><strong>{shelter.name}</strong><small>{shelter.address}</small></td>
          <td>{shelter.occupied}/{shelter.capacity}<small>{shelter.available} spaces free</small></td><td>{shelter.accessible ? "Yes" : "No"}</td><td><a href={`tel:${shelter.contact}`}>{shelter.contact}</a></td>
          <td><form className="inline-form" onSubmit={(event) => { event.preventDefault(); const value = Number(new FormData(event.currentTarget).get("occupied")); void updateShelter(shelter, value); }}>
            <input aria-label={`Occupied count for ${shelter.name}`} name="occupied" type="number" min="0" max={shelter.capacity} defaultValue={shelter.occupied}/><button disabled={busy === shelter.id || (offline && !demo)}>Save</button>
          </form></td></tr>)}</tbody></table></div>
    </section>
    <section className="panel">
      <div className="section-title"><div><span className="eyebrow">COMMUNITY REPORTS</span><h2>Hazard verification</h2></div></div>
      <div className="report-list">{data.hazards.map((hazard) => <article className="report-row" key={hazard.id}>
        <div><span className={hazard.verified ? "status verified" : "status pending"}>{hazard.verified ? "Verified" : "Pending"}</span><strong>{hazard.kind.replace("_", " ")} · severity {hazard.severity}</strong><p>{hazard.description}</p><small>{hazard.reported_by}</small></div>
        <button className={hazard.verified ? "secondary" : "primary"} disabled={(offline && !demo) || busy === hazard.id} onClick={() => void setHazardVerification(hazard.id, !hazard.verified)}>{hazard.verified ? "Unverify" : "Verify"}</button>
      </article>)}</div>
    </section>
    <section className="panel">
      <div className="section-title"><div><span className="eyebrow">EMERGENCY INTAKE</span><h2>SOS queue</h2></div></div>
      {data.sos.map((item) => <article className="report-row" key={item.id}><div><strong>{item.name} · {item.people} people</strong><p>{item.details || "No additional details"}</p><small>{item.phone} · {item.status}</small></div>
        <select aria-label={`SOS status for ${item.name}`} disabled={offline && !demo} value={item.status} onChange={(event) => void updateSos(item.id, event.target.value)}>
          <option value="open">Open</option><option value="assigned">Assigned</option><option value="resolved">Resolved</option>
        </select></article>)}
      {data.volunteers.map((volunteer) => <article className="report-row" key={volunteer.id}><div><strong>{volunteer.volunteer}</strong><p>{volunteer.task}</p><small>{volunteer.phone} · {volunteer.status}</small></div>
        <select aria-label={`Volunteer status for ${volunteer.volunteer}`} disabled={offline && !demo} value={volunteer.status} onChange={(event) => void updateVolunteer(volunteer.id, event.target.value)}>
          <option value="available">Available</option><option value="assigned">Assigned</option><option value="en_route">En route</option><option value="complete">Complete</option>
        </select></article>)}
    </section>
  </div>;
}
