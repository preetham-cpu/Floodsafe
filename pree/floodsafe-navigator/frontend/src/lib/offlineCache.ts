import { BootstrapSchema, type Bootstrap } from "./schemas";

const DB_NAME = "floodsafe-hubballi";
const STORE = "snapshots";
const QUEUE_KEY = "floodsafe-report-queue";
const SNAPSHOT_KEY = "bootstrap";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to open offline cache"));
  });
}

export async function saveSnapshot(data: Bootstrap): Promise<void> {
  const parsed = BootstrapSchema.parse({ ...data, sos: [], volunteers: [] });
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(parsed));
  if (typeof indexedDB === "undefined") return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(parsed, SNAPSHOT_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Unable to persist offline snapshot"));
  });
  db.close();
}

export async function loadSnapshot(): Promise<Bootstrap | null> {
  const local = localStorage.getItem(SNAPSHOT_KEY);
  if (local) {
    try {
      const parsed = BootstrapSchema.parse(JSON.parse(local));
      const safe = BootstrapSchema.parse({ ...parsed, sos: [], volunteers: [] });
      if (parsed.sos.length || parsed.volunteers.length) localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(safe));
      return safe;
    } catch (error) {
      console.warn("Discarding invalid cached snapshot", error);
    }
  }
  if (typeof indexedDB === "undefined") return null;
  const db = await openDb();
  const result = await new Promise<unknown>((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(SNAPSHOT_KEY);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to read offline cache"));
  });
  if (!result) {
    db.close();
    return null;
  }
  const parsed = BootstrapSchema.parse(result);
  const safe = BootstrapSchema.parse({ ...parsed, sos: [], volunteers: [] });
  if (parsed.sos.length || parsed.volunteers.length) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(safe, SNAPSHOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Unable to sanitize offline snapshot"));
    });
  }
  db.close();
  return safe;
}

export type QueuedReport = { type: "hazard" | "sos"; payload: Record<string, unknown> };
export function enqueueReport(report: QueuedReport): void {
  const current = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as QueuedReport[];
  current.push(report);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(current));
  window.dispatchEvent(new Event("floodsafe-queue"));
}
export function queuedReports(): QueuedReport[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as QueuedReport[]; }
  catch { return []; }
}
export function removeQueuedReport(index: number): void {
  const current = queuedReports();
  current.splice(index, 1);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(current));
}
