"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getAdminSession, logoutAdmin } from "@/lib/api";
import { useHub } from "./HubProvider";
import { AdminSignIn } from "./AdminSignIn";

export function StaffAccessGate({ children }: { children: ReactNode }) {
  const { demo, refresh, clearPrivateRecords: clearDispatchRecords } = useHub();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const clearPrivateRecords = useCallback(() => {
    if (!demo) clearDispatchRecords();
  }, [clearDispatchRecords, demo]);

  const checkSession = useCallback(async () => {
    setChecking(true);
    try {
      const session = await getAdminSession();
      setAuthenticated(session.authenticated);
      if (session.authenticated) {
        await refresh().catch((failure) => {
          setError(failure instanceof Error ? failure.message : "Unable to load dispatch data.");
        });
      } else {
        clearPrivateRecords();
      }
    } catch (failure) {
      setAuthenticated(false);
      clearPrivateRecords();
      setError(failure instanceof Error ? failure.message : "Unable to verify staff session.");
    } finally {
      setChecking(false);
    }
  }, [clearPrivateRecords, refresh]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const signOut = async () => {
    setBusy(true);
    setAuthenticated(false);
    clearPrivateRecords();
    try {
      await logoutAdmin();
      await refresh();
      setError("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-out failed.");
    } finally {
      setBusy(false);
    }
  };

  const signedIn = () => {
    setError("");
    setAuthenticated(true);
    void refresh().catch((failure) => {
      setError(failure instanceof Error ? failure.message : "Unable to load dispatch data.");
    });
  };

  if (checking) return <div className="staff-access-area"><div className="loading-card">Checking staff access…</div></div>;

  if (!authenticated) {
    return <div className="staff-access-area">
      <AdminSignIn onSignedIn={signedIn}/>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>;
  }

  return <div className="staff-access-area">
    <div className="sign-out-row">
      <span>Signed in as authorized responder</span>
      <button className="secondary" disabled={busy} onClick={() => void signOut()}>
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {children}
  </div>;
}
