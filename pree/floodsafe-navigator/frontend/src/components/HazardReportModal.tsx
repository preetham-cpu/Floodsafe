"use client";

import { useState } from "react";
import { z } from "zod";
import { sendHazard } from "@/lib/api";
import { enqueueReport } from "@/lib/offlineCache";
import { HazardSchema, type Hazard } from "@/lib/schemas";
import { CitizenVerification } from "./CitizenVerification";

const FormSchema = z.object({
  kind: z.enum(["flood", "blocked_road", "landslide", "other"]),
  description: z.string().min(3).max(500), lat: z.coerce.number().min(15).max(16.5),
  lng: z.coerce.number().min(74).max(76), severity: z.coerce.number().int().min(1).max(5),
  reported_by: z.string().min(2).max(100),
});
export function HazardReportModal({ offline, onClose, onCreated }: {
  offline: boolean; onClose: () => void; onCreated: (hazard: Hazard) => void;
}) {
  const [error, setError] = useState("");
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [verification, setVerification] = useState<{ phone: string; token: string } | null>(null);
  const [pendingPayload, setPendingPayload] = useState<z.infer<typeof FormSchema> | null>(null);
  const submitPayload = async (payload: z.infer<typeof FormSchema>, phone?: string, token?: string) => {
    if (offline) {
      enqueueReport({ type: "hazard", payload: { ...payload, verification_token: token, reported_by: phone ?? payload.reported_by } });
      onCreated({
        ...payload, id: `queued-${crypto.randomUUID()}`, verified: false,
        created_at: new Date().toISOString(), reported_by: phone ?? payload.reported_by,
      });
      onClose();
      return;
    }
    const created = await sendHazard({ ...payload, reported_by: phone ?? payload.reported_by, verification_token: token });
    onCreated(created); onClose();
  };
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const parsed = FormSchema.safeParse(values);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the report fields."); return; }
    try {
      if (offline) {
        await submitPayload(parsed.data);
        return;
      }
      setPendingPayload(parsed.data);
      setVerificationOpen(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Report submission failed."); }
  };
  return <>
  <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="hazard-title">
      <div className="section-title"><div><span className="eyebrow">COMMUNITY REPORT</span><h2 id="hazard-title">Report a hazard</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
      <form className="form-grid" onSubmit={(event) => void submit(event)}>
        <label className="full">Hazard type<select name="kind"><option value="flood">Flood / waterlogging</option><option value="blocked_road">Blocked road</option><option value="landslide">Landslide</option><option value="other">Other</option></select></label>
        <label className="full">What is happening?<textarea name="description" required minLength={3} maxLength={500}/></label>
        <label>Latitude<input name="lat" defaultValue="15.3500" type="number" step="any" required/></label>
        <label>Longitude<input name="lng" defaultValue="75.1372" type="number" step="any" required/></label>
        <label>Severity<select name="severity" defaultValue="3"><option value="1">1 · Low</option><option value="2">2</option><option value="3">3 · Moderate</option><option value="4">4</option><option value="5">5 · Critical</option></select></label>
        <label>Reporter<input name="reported_by" defaultValue="Community volunteer" required minLength={2}/></label>
        {error && <p className="form-error full" role="alert">{error}</p>}
        <button className="primary full" type="submit">{offline ? "Queue report for sync" : "Submit hazard report"}</button>
      </form>
    </section>
  </div>
  <CitizenVerification open={verificationOpen} onClose={() => setVerificationOpen(false)} onVerified={(phone, token) => {
    setVerification({ phone, token });
    if (pendingPayload) void submitPayload(pendingPayload, phone, token).catch((failure) => setError(failure instanceof Error ? failure.message : "Report submission failed."));
  }}/>
  </>;
}
