"use client";

import { useState } from "react";
import { findOfflineRoute } from "@/lib/astar";
import { getRoute } from "@/lib/api";
import type { Bootstrap, Coordinate, RouteResult } from "@/lib/schemas";

const CURRENT_LOCATION = "My current location";

export function RoutePanel({ data, offline, demo, location, onLocate, onRoute }: {
  data: Bootstrap; offline: boolean; demo: boolean; location: Coordinate | null;
  onLocate: () => Promise<Coordinate>; onRoute: (route: RouteResult) => void;
}) {
  const [originName, setOriginName] = useState(() => data.nodes.find((node) => node.id === "hubballi_bus")?.name ?? data.nodes[0]?.name ?? "");
  const [destinationName, setDestinationName] = useState(() => data.shelters.find((shelter) => shelter.available > 0)?.name ?? "");
  const [mode, setMode] = useState<"pedestrian" | "vehicle">("pedestrian");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RouteResult | null>(null);
  const [resultDestination, setResultDestination] = useState("");
  const places = [
    ...data.nodes.map((node) => ({ name: node.name, point: { lat: node.lat, lng: node.lng } })),
    ...data.shelters.map((shelter) => ({ name: shelter.name, point: { lat: shelter.lat, lng: shelter.lng } })),
  ];
  const resolvePlace = (query: string): { name: string; point: Coordinate } | null => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return null;
    const exact = places.find((place) => place.name.toLocaleLowerCase() === normalized);
    if (exact) return exact;
    const matches = places.filter((place) => place.name.toLocaleLowerCase().includes(normalized));
    return matches.length === 1 ? matches[0] : null;
  };
  const run = async () => {
    setError("");
    const origin = originName.trim().toLocaleLowerCase() === CURRENT_LOCATION.toLocaleLowerCase()
      ? location ? { name: CURRENT_LOCATION, point: location } : null
      : resolvePlace(originName);
    const destination = resolvePlace(destinationName);
    if (!origin) { setError("Choose a starting place from the suggestions."); return; }
    if (origin.name === CURRENT_LOCATION && (
      origin.point.lat < 15 || origin.point.lat > 16.5 || origin.point.lng < 74 || origin.point.lng > 76
    )) { setError("Your location is outside the supported Hubballi-Dharwad routing area."); return; }
    if (!destination) { setError("Choose a destination from the suggestions."); return; }
    setBusy(true);
    try {
      const route = offline || demo ? findOfflineRoute(data, origin.point, destination.point, mode)
        : await getRoute({ origin: origin.point, destination: destination.point, mode, avoid_hazards: true, shelter_only: false });
      setResult(route); onRoute(route);
      setResultDestination(destination.name);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Route could not be calculated."); }
    finally { setBusy(false); }
  };
  const useMyLocation = async () => {
    setError("");
    setLocating(true);
    try {
      await onLocate();
      setOriginName(CURRENT_LOCATION);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to get your location.");
    } finally {
      setLocating(false);
    }
  };
  return <section className="panel route-panel">
    <div className="section-title"><div><span className="eyebrow">SAFE ROUTING</span><h2>Plan a route</h2></div><span className="pill">Flood aware</span></div>
    <div className="form-grid">
      <label className="full">Starting place<div className="location-input"><input list="floodsafe-origin-places" value={originName} onChange={(event) => setOriginName(event.target.value)} placeholder="Type a Hubballi-Dharwad place" autoComplete="off"/><button className="secondary" type="button" disabled={locating} onClick={() => void useMyLocation()}>{locating ? "Finding you…" : "Use my location"}</button></div><datalist id="floodsafe-origin-places">{places.map((place, index) => <option key={`${place.name}-${index}`} value={place.name}/>)}</datalist></label>
      <label className="full">Destination place<input list="floodsafe-destination-places" value={destinationName} onChange={(event) => setDestinationName(event.target.value)} placeholder="Type a destination" autoComplete="off"/><datalist id="floodsafe-destination-places">{places.map((place, index) => <option key={`${place.name}-${index}`} value={place.name}/>)}</datalist></label>
      <label className="full">Travel mode<select value={mode} onChange={(event) => setMode(event.target.value as "pedestrian" | "vehicle")}><option value="pedestrian">Pedestrian</option><option value="vehicle">Vehicle</option></select></label>
      <button className="primary full" disabled={busy} onClick={() => void run()}>{busy ? "Finding route…" : "Calculate safe route"}</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {result && <div className="route-result"><strong>{result.shelter?.name ?? resultDestination}</strong><span>{(result.distance_m / 1000).toFixed(1)} km · {result.duration_min} min</span>{result.warning && <small>{result.warning}</small>}</div>}
    <p className="route-help">Choose a saved place or use your device location. GPS location can work offline; allow browser location access. Offline routing uses the saved Hubballi-Dharwad road graph.</p>
  </section>;
}
