"use client";

import { useState } from "react";
import { z } from "zod";
import { sendSos, sendVolunteer } from "@/lib/api";
import { enqueueReport } from "@/lib/offlineCache";
import { SosCreateSchema, VolunteerCreateSchema } from "@/lib/schemas";
import { useHub } from "./HubProvider";
import { StaffAccessGate } from "./StaffAccessGate";
import { CitizenVerification } from "./CitizenVerification";

export function DispatchConsole() {
  const { data, offline, demo, setData } = useHub();
  const [kind, setKind] = useState<"sos" | "volunteer">("sos");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [pendingSos, setPendingSos] = useState<z.infer<typeof SosCreateSchema> | null>(null);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    if (kind === "sos") {
      const parsed = SosCreateSchema.safeParse({
        name: values.name, phone: values.phone, people: Number(values.people), details: values.details,
        lat: Number(values.lat), lng: Number(values.lng),
      });
      if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? "Check the form fields."); return; }
      const payload = parsed.data;
      if (offline || demo) {
        enqueueReport({ type: "sos", payload });
        if (data) setData({ ...data, sos: [{
          ...payload, id: `queued-${crypto.randomUUID()}`, status: "open", created_at: new Date().toISOString(),
        }, ...data.sos] });
        setMessage("SOS saved locally and queued for delivery when the connection returns.");
        form.reset();
        return;
      }
      setPendingSos(parsed.data);
      setVerificationOpen(true);
      return;
    }

    const parsed = VolunteerCreateSchema.safeParse({
      volunteer: values.name, phone: values.phone, task: values.task,
      lat: Number(values.lat), lng: Number(values.lng), status: "available",
    });
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? "Check the form fields."); return; }
    const payload = parsed.data;
    if (offline && !demo) { setMessage("New volunteer registrations need a live connection."); return; }
    if (demo) {
      if (data) setData({ ...data, volunteers: [{
        ...payload, id: `demo-vol-${crypto.randomUUID()}`, created_at: new Date().toISOString(),
      }, ...data.volunteers] });
      form.reset(); setMessage("Volunteer registered in the local demo scenario.");
      return;
    }
    setBusy(true);
    try {
      const item = await sendVolunteer(payload);
      if (data) setData({ ...data, volunteers: [item, ...data.volunteers] });
      form.reset(); setMessage("Volunteer registered and available for dispatch.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Volunteer registration failed."); }
    finally { setBusy(false); }
  };
  return <>
  <div className="dispatch-layout">
    <section className="panel">
      <div className="section-title"><div><span className="eyebrow">FIELD OPERATIONS</span><h2>Dispatch intake</h2></div></div>
      <div className="segmented"><button className={kind === "sos" ? "selected" : ""} onClick={() => setKind("sos")}>Request help (SOS)</button><button className={kind === "volunteer" ? "selected" : ""} onClick={() => setKind("volunteer")}>Register volunteer</button></div>
      <form className="form-grid dispatch-form" onSubmit={(event) => void submit(event)}>
        <label className="full">{kind === "sos" ? "Contact name" : "Volunteer name"}<input name="name" required minLength={2} maxLength={100}/></label>
        <label className="full">Phone number<input name="phone" type="tel" required minLength={7} maxLength={30}/></label>
        {kind === "sos" ? <>
          <label>People needing help<input name="people" type="number" min="1" max="100" defaultValue="1" required/></label>
          <label className="full">Situation details<textarea name="details" maxLength={500}/></label>
        </> : <label className="full">Skills / task available<input name="task" required minLength={3} maxLength={220} placeholder="First aid, transport, food distribution…"/></label>}
        <label>Latitude<input name="lat" type="number" step="any" min="15" max="16.5" defaultValue="15.3470" required/></label>
        <label>Longitude<input name="lng" type="number" step="any" min="74" max="76" defaultValue="75.1370" required/></label>
        <button className="primary full" disabled={busy}>{busy ? "Sending…" : kind === "sos" ? "Send SOS" : "Register volunteer"}</button>
      </form>
      {message && <p className="inline-message" role="status">{message}</p>}
      <div className="emergency-card"><strong>Immediate danger?</strong><span>Call local emergency services</span>
        {Object.entries(data?.emergency_contacts ?? { "Emergency services": "112", Ambulance: "108" }).map(([label, number]) =>
          <a key={label} href={`tel:${number}`}>{number} · {label}</a>)}
      </div>
    </section>
    <StaffAccessGate><section className="panel">
      <span className="eyebrow">CURRENT RESPONSE</span><h2>Active SOS and volunteer teams</h2>
      {!data && <p>Loading dispatch records…</p>}
      {data?.sos.filter((item) => item.status !== "resolved").map((item) => <article className="dispatch-record" key={item.id}><span className="status pending">{item.status}</span><strong>{item.name} · {item.people} people</strong><p>{item.details || "No additional details provided"}</p><small>{item.lat.toFixed(4)}, {item.lng.toFixed(4)} · {item.phone}</small></article>)}
      {data?.volunteers.map((volunteer) => <article className="dispatch-record" key={volunteer.id}><span className="status verified">{volunteer.status.replace("_", " ")}</span><strong>{volunteer.volunteer}</strong><p>{volunteer.task}</p><small>{volunteer.lat.toFixed(4)}, {volunteer.lng.toFixed(4)} · {volunteer.phone}</small></article>)}
    </section></StaffAccessGate>
  </div>
  <CitizenVerification open={verificationOpen} onClose={() => setVerificationOpen(false)} onVerified={(phone, token) => {
    if (!pendingSos) return;
    const payload = { ...pendingSos, phone, verification_token: token };
    setBusy(true);
    void sendSos(payload).then((item) => {
      if (data) setData({ ...data, sos: [item, ...data.sos] });
      setMessage("SOS sent to the dispatch queue.");
    }).catch((error) => setMessage(error instanceof Error ? error.message : "SOS submission failed."))
      .finally(() => setBusy(false));
  }}/>
  </>;
}
