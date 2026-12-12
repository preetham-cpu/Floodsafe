"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getBootstrap } from "@/lib/api";
import { loadSnapshot, queuedReports, removeQueuedReport, saveSnapshot } from "@/lib/offlineCache";
import { demoSnapshot } from "@/lib/demoData";
import { connectLive } from "@/lib/wsClient";
import { BootstrapSchema, type Bootstrap } from "@/lib/schemas";

type HubContextValue = {
  data: Bootstrap | null; offline: boolean; demo: boolean; connected: boolean; queued: number;
  setOffline: (value: boolean) => void; setDemo: (value: boolean) => void;
  refresh: () => Promise<void>; setData: (data: Bootstrap) => void; clearPrivateRecords: () => void;
};
const HubContext = createContext<HubContextValue | null>(null);

export function HubProvider({ children }: { children: React.ReactNode }) {
  const [data, setDataState] = useState<Bootstrap | null>(null);
  const [offline, setOfflineState] = useState(false);
  const [demo, setDemoState] = useState(process.env.NEXT_PUBLIC_DEMO_MODE === "true");
  const [connected, setConnected] = useState(false);
  const [queued, setQueued] = useState(0);
  const setData = useCallback((next: Bootstrap) => setDataState(next), []);
  const clearPrivateRecords = useCallback(() => {
    setDataState((current) => {
      if (!current || (!current.sos.length && !current.volunteers.length)) return current;
      return { ...current, sos: [], volunteers: [] };
    });
  }, []);
  useEffect(() => {
    if (data) void saveSnapshot(data).catch((error) => console.error("Could not save offline snapshot", error));
  }, [data]);
  const refresh = useCallback(async () => {
    if (offline || demo) return;
    const snapshot = await getBootstrap();
    setData(snapshot);
  }, [offline, demo, setData]);
  useEffect(() => {
    const savedOffline = localStorage.getItem("floodsafe-offline") === "true";
    const savedDemo = localStorage.getItem("floodsafe-demo");
    const useDemo = savedDemo === null ? process.env.NEXT_PUBLIC_DEMO_MODE === "true" : savedDemo === "true";
    setOfflineState(savedOffline);
    setDemoState(useDemo);
    setQueued(queuedReports().length);
    let active = true;
    if (useDemo) setDataState(demoSnapshot);
    else void loadSnapshot().then((cached) => { if (active && cached) setDataState(cached); })
      .catch((error) => console.error("Offline snapshot could not be loaded", error));
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (offline || demo) {
      setConnected(false);
      if (demo) setDataState(demoSnapshot);
      return;
    }
    let active = true;
    void getBootstrap().then((snapshot) => { if (active) setData(snapshot); })
      .catch(async (error) => {
        console.error("Initial API request failed; loading cached data", error);
        try {
          const cached = await loadSnapshot();
          if (active && cached) setDataState(cached);
        } catch (cacheError) { console.error("Offline snapshot could not be loaded", cacheError); }
      });
    const disconnect = connectLive((message) => {
      if (message && typeof message === "object" && "shelters" in message) {
        try { setData(BootstrapSchema.parse(message)); } catch (error) { console.error("Rejected live snapshot", error); }
      } else void refresh().catch((error) => console.error("Live refresh failed", error));
    }, setConnected);
    return () => { active = false; disconnect(); };
  }, [offline, demo, refresh, setData]);
  useEffect(() => {
    if (offline || demo) return;
    let cancelled = false;
    const flush = async () => {
      if (!navigator.onLine) return;
      const reports = queuedReports();
      for (let i = 0; i < reports.length; i++) {
        if (cancelled) return;
        const report = reports[i];
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/${report.type === "hazard" ? "hazards" : "sos"}`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report.payload),
          });
          if (!response.ok) throw new Error(`Queue replay failed (${response.status})`);
          removeQueuedReport(0);
          setQueued((count) => Math.max(0, count - 1));
        } catch (error) { console.error("Queued report will be retried", error); break; }
      }
    };
    void flush();
    window.addEventListener("online", flush);
    return () => { cancelled = true; window.removeEventListener("online", flush); };
  }, [offline, demo]);
  useEffect(() => {
    const updateCount = () => setQueued(queuedReports().length);
    window.addEventListener("floodsafe-queue", updateCount);
    return () => window.removeEventListener("floodsafe-queue", updateCount);
  }, []);
  const value = useMemo<HubContextValue>(() => ({
    data, offline, demo, connected, queued,
    setOffline: (next) => { setOfflineState(next); localStorage.setItem("floodsafe-offline", String(next)); },
    setDemo: (next) => {
      setDemoState(next);
      localStorage.setItem("floodsafe-demo", String(next));
      if (next) setDataState(demoSnapshot);
    },
    refresh, setData, clearPrivateRecords,
  }), [data, offline, demo, connected, queued, refresh, setData, clearPrivateRecords]);
  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
}
export function useHub() {
  const context = useContext(HubContext);
  if (!context) throw new Error("useHub must be used inside HubProvider");
  return context;
}
