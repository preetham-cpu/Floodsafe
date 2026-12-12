import { API_URL } from "./api";

export function connectLive(onMessage: (event: unknown) => void, onState: (connected: boolean) => void): () => void {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout>;
  let poll: ReturnType<typeof setInterval>;
  let stopped = false;
  const pollOnce = async () => {
    try {
      const response = await fetch(`${API_URL}/api/bootstrap`);
      if (!response.ok) throw new Error(`Polling failed (${response.status})`);
      onMessage(await response.json());
    } catch { onState(false); }
  };
  const connect = () => {
    if (stopped) return;
    const url = new URL(API_URL);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = "/ws/live";
    socket = new WebSocket(url);
    socket.onopen = () => { onState(true); clearInterval(poll); };
    socket.onmessage = (event) => {
      try { onMessage(JSON.parse(event.data)); } catch (error) { console.error("Invalid live update", error); }
    };
    socket.onerror = () => { onState(false); };
    socket.onclose = () => {
      onState(false);
      if (stopped) return;
      void pollOnce();
      poll = setInterval(() => { void pollOnce(); }, 15_000);
      retry = setTimeout(connect, 3_000);
    };
  };
  connect();
  return () => { stopped = true; clearTimeout(retry); clearInterval(poll); socket?.close(); };
}
