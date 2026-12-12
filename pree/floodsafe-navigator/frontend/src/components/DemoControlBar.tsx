"use client";

import { FlaskConical, Wifi, WifiOff } from "lucide-react";

export function DemoControlBar({ demo, offline, setDemo, setOffline }: {
  demo: boolean; offline: boolean; setDemo: (value: boolean) => void; setOffline: (value: boolean) => void;
}) {
  return <div className="control-bar">
    <span className="control-label"><FlaskConical size={16}/> Live simulation controls</span>
    <button className={demo ? "control active" : "control"} onClick={() => setDemo(!demo)} aria-pressed={demo}>
      Demo mode {demo ? "ON" : "OFF"}
    </button>
    <button className={offline ? "control warning active" : "control"} onClick={() => setOffline(!offline)} aria-pressed={offline}>
      {offline ? <WifiOff size={15}/> : <Wifi size={15}/>} Offline simulator {offline ? "ON" : "OFF"}
    </button>
  </div>;
}
