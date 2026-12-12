"use client";

import { DemoControlBar } from "@/components/DemoControlBar";
import { DispatchConsole } from "@/components/DispatchConsole";
import { ConsoleErrorBoundary } from "@/components/ConsoleErrorBoundary";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useHub } from "@/components/HubProvider";

export default function DispatchPage() {
  const { offline, demo, setOffline, setDemo, queued } = useHub();
  return <main className="page-shell">
    <DemoControlBar demo={demo} offline={offline} setOffline={setOffline} setDemo={setDemo}/>
    <OfflineBanner offline={offline} queued={queued}/>
    <div className="page-heading"><div><span className="eyebrow">SOS & VOLUNTEER COORDINATION</span><h1>Dispatch center</h1><p>Anyone can submit an SOS or volunteer registration. Staff sign-in is required to view response records and manage dispatch.</p></div></div>
    <ConsoleErrorBoundary><DispatchConsole/></ConsoleErrorBoundary>
  </main>;
}
