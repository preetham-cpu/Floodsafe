"use client";

import { useState } from "react";
import { confirmVerification, requestVerification } from "@/lib/api";

export function CitizenVerification({ open, onClose, onVerified }: {
  open: boolean; onClose: () => void; onVerified: (phone: string, token: string) => void;
}) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const requestCode = async () => {
    setError(""); setBusy(true);
    try {
      const result = await requestVerification(phone);
      setStage("code");
      setDemoCode(result.demo_code ?? "");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not send verification code."); }
    finally { setBusy(false); }
  };
  const confirmCode = async () => {
    setError(""); setBusy(true);
    try {
      const result = await confirmVerification(phone, code);
      if (!result.token) throw new Error("Verification did not return a token.");
      onVerified(phone, result.token);
      onClose();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Verification failed."); }
    finally { setBusy(false); }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <div className="section-title"><div><span className="eyebrow">SPAM PREVENTION</span><h2 id="verify-title">Verify before submitting</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
      {stage === "phone" ? <div className="form-grid">
        <label className="full">Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} minLength={7} maxLength={30} placeholder="+91 98765 43210"/></label>
        {error && <p className="form-error full" role="alert">{error}</p>}
        <button className="primary full" disabled={busy || phone.length < 7} onClick={() => void requestCode()}>{busy ? "Requesting…" : "Send demo code"}</button>
      </div> : <div className="form-grid">
        {demoCode && <p className="inline-message full">Demo code: <strong>{demoCode}</strong></p>}
        <label className="full">Verification code<input inputMode="numeric" value={code} onChange={(event) => setCode(event.target.value)} minLength={4} maxLength={8}/></label>
        {error && <p className="form-error full" role="alert">{error}</p>}
        <button className="secondary" onClick={() => setStage("phone")}>Change number</button>
        <button className="primary" disabled={busy || code.length < 4} onClick={() => void confirmCode()}>{busy ? "Verifying…" : "Verify"}</button>
      </div>}
    </section>
  </div>;
}
