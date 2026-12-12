import { CloudOff } from "lucide-react";

export function OfflineBanner({ offline, queued }: { offline: boolean; queued: number }) {
  if (!offline && queued === 0) return null;
  return <div className="offline-banner"><CloudOff size={17}/><span>{offline ? "Offline simulation active — saved road graph and reports are available. OSM tiles need internet or a configured offline tile source." : `${queued} report${queued === 1 ? "" : "s"} queued for sync.`}</span></div>;
}
