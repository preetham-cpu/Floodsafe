"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import type { Bootstrap, Coordinate, RouteResult } from "@/lib/schemas";
import "leaflet/dist/leaflet.css";

function FitPoints({ points }: { points: Coordinate[] }) {
  const map = useMap();
  if (points.length > 1) map.fitBounds(points.map((point) => [point.lat, point.lng]), { padding: [35, 35] });
  return null;
}

function CenterOnLocation({ location }: { location: Coordinate | null }) {
  const map = useMap();
  useEffect(() => {
    if (location) map.flyTo([location.lat, location.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [location, map]);
  return null;
}

export default function CrisisMap({ data, route, offline, location }: {
  data: Bootstrap; route: RouteResult | null; offline: boolean; location: Coordinate | null;
}) {
  const center: [number, number] = [15.382, 75.105];
  const tileUrl = process.env.NEXT_PUBLIC_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const offlineTileUrl = process.env.NEXT_PUBLIC_OFFLINE_TILE_URL;
  return <MapContainer center={center} zoom={11} scrollWheelZoom className="crisis-map">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url={offline && offlineTileUrl ? offlineTileUrl : tileUrl}/>
    {offline && data.edges.map((edge) => {
      const start = data.nodes.find((node) => node.id === edge.source_id);
      const end = data.nodes.find((node) => node.id === edge.target_id);
      return start && end ? <Polyline key={`${edge.source_id}-${edge.target_id}`} positions={[[start.lat, start.lng], [end.lat, end.lng]]} pathOptions={{ color: "#7e9ca4", weight: 3, opacity: 0.75 }}/> : null;
    })}
    <CenterOnLocation location={location}/>
    {location && <CircleMarker center={[location.lat, location.lng]} radius={10} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#1769aa", fillOpacity: 1 }}>
      <Popup>Your current location</Popup>
    </CircleMarker>}
    {data.shelters.map((shelter) => <CircleMarker key={shelter.id} center={[shelter.lat, shelter.lng]} radius={9} pathOptions={{ color: "#0f9f78", fillColor: "#16a37a", fillOpacity: 0.9 }}>
      <Popup><strong>{shelter.name}</strong><br/>{shelter.available} spaces available<br/>Contact: {shelter.contact}</Popup>
    </CircleMarker>)}
    {data.hazards.filter((hazard) => hazard.verified).map((hazard) => <CircleMarker key={hazard.id} center={[hazard.lat, hazard.lng]} radius={7 + hazard.severity} pathOptions={{ color: "#d33838", fillColor: "#ed5959", fillOpacity: 0.65 }}>
      <Popup><strong>{hazard.kind.replace("_", " ").toUpperCase()} · severity {hazard.severity}/5</strong><br/>{hazard.description}</Popup>
    </CircleMarker>)}
    {data.sos.filter((item) => item.status !== "resolved").map((item) => <CircleMarker key={item.id} center={[item.lat, item.lng]} radius={8} pathOptions={{ color: "#912b78", fillColor: "#be4fa4", fillOpacity: 0.8 }}>
      <Popup><strong>SOS: {item.name}</strong><br/>{item.people} people · {item.status}<br/>{item.details}</Popup>
    </CircleMarker>)}
    {route && <><Polyline positions={route.coordinates.map((point) => [point.lat, point.lng])} pathOptions={{ color: "#087ea4", weight: 5, dashArray: "10 7" }}/><FitPoints points={route.coordinates}/></>}
  </MapContainer>;
}
