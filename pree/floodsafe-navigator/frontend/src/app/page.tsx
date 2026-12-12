"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowRight, Users, Warehouse } from "lucide-react";
import { DemoControlBar } from "@/components/DemoControlBar";
import { HazardReportModal } from "@/components/HazardReportModal";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import { ConsoleErrorBoundary } from "@/components/ConsoleErrorBoundary";
import { OfflineBanner } from "@/components/OfflineBanner";
import { RoutePanel } from "@/components/RoutePanel";
import { useHub } from "@/components/HubProvider";
import { type Coordinate, type Hazard, type RouteResult } from "@/lib/schemas";

const CrisisMap = dynamic(() => import("@/components/CrisisMap"), { ssr: false, loading: () => <div className="map-loading">Loading live incident map…</div> });

export default function HomePage() {
  const { data, offline, demo, connected, queued, setOffline, setDemo, refresh, setData } = useHub();
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [location, setLocation] = useState<Coordinate | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState("");
  const locateMe = () => new Promise<Coordinate>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser does not support device location."));
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      const current = { lat: position.coords.latitude, lng: position.coords.longitude };
      setLocation(current);
      resolve(current);
    }, (failure) => {
      const message = failure.code === failure.PERMISSION_DENIED
        ? "Location permission was denied. Allow location access in your browser settings."
        : failure.code === failure.POSITION_UNAVAILABLE
          ? "Device location is unavailable. Enable location services and try again."
          : "Location request timed out. Try again.";
      reject(new Error(message));
    }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
  });
  const addHazard = (hazard: Hazard) => {
    if (data) setData({ ...data, hazards: [hazard, ...data.hazards] });
  };
  return <main className="page-shell">
    <DemoControlBar demo={demo} offline={offline} setDemo={setDemo} setOffline={setOffline}/>
    <OfflineBanner offline={offline} queued={queued}/>
    <section className="hero-row">
      <div><span className="eyebrow">DISTRICT RESPONSE OVERVIEW</span><h1>Know what’s safe.<br/><em>Get help moving.</em></h1>
        <p>Real-time shelter capacity, community hazard reports, and safer routes across Hubballi–Dharwad.</p></div>
      <div className="hero-actions"><button className="primary" onClick={() => setReportOpen(true)}><AlertTriangle size={17}/> Report a hazard</button><Link className="secondary link-button" href="/dispatch">Request help <ArrowRight size={16}/></Link>
        <small>{demo ? "Demo scenario · changes stay in this browser" : offline ? "Using your saved offline map" : connected ? "Live updates connected" : "Connecting to live updates…"} {message}</small></div>
    </section>
    <section className="stat-grid" aria-label="Situation summary">
      <div className="stat-card"><span className="stat-icon mint"><Warehouse size={18}/></span><span>Open shelter places<strong>{data?.shelters.reduce((sum, shelter) => sum + shelter.available, 0) ?? "—"}</strong></span></div>
      <div className="stat-card"><span className="stat-icon rose"><AlertTriangle size={18}/></span><span>Verified active hazards<strong>{data?.hazards.filter((hazard) => hazard.verified).length ?? "—"}</strong></span></div>
      <div className="stat-card"><span className="stat-icon blue"><Users size={18}/></span><span>Open SOS calls<strong>{data?.sos.filter((item) => item.status !== "resolved").length ?? "—"}</strong></span></div>
    </section>
    <div className="dashboard-grid">
      <section className="map-panel panel">
        <div className="section-title map-heading"><div><span className="eyebrow">LIVE SITUATION</span><h2>Hubballi–Dharwad response map</h2></div><div className="map-legend"><span><i className="legend-shelter"/> Shelter</span><span><i className="legend-hazard"/> Hazard</span><span><i className="legend-sos"/> SOS</span></div></div>
        <ConsoleErrorBoundary><MapErrorBoundary>{data ? <CrisisMap data={data} route={route} offline={offline} location={location}/> : <div className="map-loading">Loading the district response map…</div>}</MapErrorBoundary></ConsoleErrorBoundary>
        <div className="map-footnote">Map markers reflect reports and shelter updates; confirm local conditions before travel.</div>
      </section>
      <aside className="right-rail">
        {data ? <RoutePanel data={data} offline={offline} demo={demo} location={location} onLocate={locateMe} onRoute={setRoute}/> : <section className="panel loading-card">Preparing route network…</section>}
        <section className="panel activity-panel">
          <div className="section-title"><div><span className="eyebrow">FIELD REPORTS</span><h2>Recent hazards</h2></div><button className="text-button" onClick={() => void refresh().catch((error) => setMessage(error.message))}>Refresh</button></div>
          {!data && <p>Loading reports…</p>}
          {data?.hazards.slice(0, 4).map((hazard) => <article className="activity-item" key={hazard.id}><span className={hazard.verified ? "activity-dot verified-dot" : "activity-dot"}/><div><strong>{hazard.kind.replace("_", " ")} · {hazard.severity}/5</strong><p>{hazard.description}</p><small>{hazard.verified ? "Verified" : "Awaiting verification"} · {hazard.reported_by}</small></div></article>)}
          <Link className="rail-link" href="/admin">Open operations console <ArrowRight size={15}/></Link>
        </section>
      </aside>
    </div>
    {reportOpen && <HazardReportModal offline={offline || demo} onClose={() => setReportOpen(false)} onCreated={addHazard}/>}
  </main>;
}
