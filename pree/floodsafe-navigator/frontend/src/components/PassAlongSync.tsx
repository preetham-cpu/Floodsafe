"use client";

import { useEffect, useState } from "react";
import { Bluetooth, Radio } from "lucide-react";
import { enqueueReport, queuedReports } from "@/lib/offlineCache";

const BLE_SERVICE = "fdfc4f3d-7cda-4c1e-bb1d-5c83a1ef5e91";
type BluetoothDeviceWithServer = { name?: string; gatt?: { connect: () => Promise<unknown> } };
type BluetoothNavigator = Navigator & {
  bluetooth?: {
    requestDevice: (options: { filters: Array<{ services: string[] }>; optionalServices?: string[] }) => Promise<BluetoothDeviceWithServer>;
  };
};

export function PassAlongSync() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("Ready for nearby sync");
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(queuedReports().length);
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("floodsafe-pass-along");
    channel?.addEventListener("message", (event) => {
      const reports = event.data?.reports;
      if (!Array.isArray(reports)) return;
      let added = 0;
      const existing = JSON.stringify(queuedReports());
      for (const report of reports) {
        if (!report?.type || !report?.payload) continue;
        if (!existing.includes(JSON.stringify(report.payload))) {
          enqueueReport(report);
          added++;
        }
      }
      setCount(queuedReports().length);
      if (added) setStatus(`${added} report(s) received from a nearby tab`);
    });
    return () => channel?.close();
  }, []);

  const shareToTabs = () => {
    if (typeof BroadcastChannel === "undefined") {
      setStatus("Local pass-along is not supported by this browser.");
      return;
    }
    const channel = new BroadcastChannel("floodsafe-pass-along");
    const reports = queuedReports();
    channel.postMessage({ reports });
    setStatus(`Shared ${reports.length} queued report(s) locally`);
    setTimeout(() => channel.close(), 100);
  };
  const startBluetooth = async () => {
    const bluetooth = (navigator as BluetoothNavigator).bluetooth;
    if (!bluetooth?.requestDevice) {
      setStatus("Web Bluetooth is unavailable. Use Chrome/Edge on HTTPS or localhost.");
      return;
    }
    try {
      const device = await bluetooth.requestDevice({
        filters: [{ services: [BLE_SERVICE] }],
        optionalServices: [BLE_SERVICE],
      }) as BluetoothDeviceWithServer;
      setStatus(`Nearby BLE device found: ${device.name ?? "unnamed device"}`);
      await device.gatt?.connect();
      setStatus("BLE companion connected. Transfer support requires a compatible FloodSafe BLE peripheral.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Bluetooth sync was cancelled.");
    }
  };

  return <>
    {open && <section className="sync-panel" aria-label="Pass-along sync">
      <header><strong><Radio size={16}/> Pass-along sync</strong><button onClick={() => setOpen(false)} aria-label="Close sync">×</button></header>
      <p>{status}</p>
      <div className="sync-actions"><button onClick={shareToTabs}>Share to nearby tabs</button><button onClick={() => void startBluetooth()}><Bluetooth size={15}/> Choose BLE device</button></div>
      <small>Browser limits: Web Bluetooth needs user permission and a compatible peripheral. Wi-Fi Direct is not available to ordinary websites. Queued reports: {count}</small>
    </section>}
    <button className="sync-fab" onClick={() => setOpen((current) => !current)} aria-label="Open pass-along sync"><Radio size={21}/></button>
  </>;
}
