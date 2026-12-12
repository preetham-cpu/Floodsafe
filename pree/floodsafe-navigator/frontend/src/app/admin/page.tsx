"use client";

import Link from "next/link";
import { ConsoleErrorBoundary } from "@/components/ConsoleErrorBoundary";
import { DemoControlBar } from "@/components/DemoControlBar";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ShelterConsole } from "@/components/ShelterConsole";
import { StaffAccessGate } from "@/components/StaffAccessGate";
import { useHub } from "@/components/HubProvider";

export default function AdminPage() {
  const { offline, demo, setOffline, setDemo, queued } = useHub();
  return <main className="page-shell">
    <DemoControlBar demo={demo} offline={offline} setDemo={setDemo} setOffline={setOffline}/>
    <OfflineBanner offline={offline} queued={queued}/>
    <div className="page-heading"><div><span className="eyebrow">COORDINATION DESK</span><h1>Operations console</h1><p>Verify community reports and keep shelter capacity current.</p></div><Link className="secondary link-button" href="/dispatch">Go to dispatch</Link></div>
    <StaffAccessGate><ConsoleErrorBoundary><ShelterConsole/></ConsoleErrorBoundary></StaffAccessGate>
  </main>;
}
