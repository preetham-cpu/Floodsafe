"use client";

import { useState } from "react";
import { loginAdmin } from "@/lib/api";

export function AdminSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await loginAdmin(password);
      setPassword("");
      onSignedIn();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };
  return <section className="panel sign-in-panel">
    <span className="eyebrow">STAFF ACCESS</span>
    <h2>Admin sign-in required</h2>
    <p>Sign in with the responder admin password to access shelter operations, SOS records, and volunteer dispatch.</p>
    <form className="form-grid" onSubmit={(event) => void submit(event)}>
      <label className="full">Admin password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={256}/></label>
      {error && <p className="form-error full" role="alert">{error}</p>}
      <button className="primary full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  </section>;
}
