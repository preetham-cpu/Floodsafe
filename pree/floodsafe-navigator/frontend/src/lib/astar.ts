import type { Bootstrap, Coordinate, Edge, RouteResult } from "./schemas";

function distance(a: Coordinate, b: Coordinate): number {
  const toRad = (v: number) => v * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function findOfflineRoute(
  data: Bootstrap, origin: Coordinate, destination: Coordinate | null, mode: "pedestrian" | "vehicle",
): RouteResult {
  const openShelters = data.shelters.filter((shelter) => shelter.available > 0);
  const selectedShelter = destination
    ? openShelters.find((shelter) => distance(destination, shelter) < 100) ?? null
    : openShelters.sort((a, b) => distance(origin, a) - distance(origin, b))[0];
  if (destination && data.shelters.some((shelter) => distance(destination, shelter) < 100) && !selectedShelter) {
    throw new Error("That shelter is full. Choose a destination with available capacity.");
  }
  if (!destination && !selectedShelter) throw new Error("No shelters have available capacity");
  const target = destination ?? selectedShelter!;
  const nodeById = new Map(data.nodes.map((node) => [node.id, node]));
  const nearest = (point: Coordinate) => data.nodes.reduce((best, node) =>
    distance(point, node) < distance(point, best) ? node : best);
  const start = nearest(origin), end = nearest(target);
  const adjacent = new Map<string, Array<{ id: string; cost: number; distance: number }>>();
  const add = (from: string, to: string, cost: number, edgeDistance: number) => {
    const list = adjacent.get(from) ?? [];
    list.push({ id: to, cost, distance: edgeDistance });
    adjacent.set(from, list);
  };
  const allowed: (edge: Edge) => boolean = (edge) => edge[mode];
  for (const edge of data.edges.filter(allowed)) {
    const a = nodeById.get(edge.source_id), b = nodeById.get(edge.target_id);
    if (!a || !b) continue;
    const midpoint = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
    const nearbyHazards = data.hazards.filter((hazard) => hazard.verified).map((hazard) => ({
      hazard, distance: distance(midpoint, hazard),
    }));
    const blocked = nearbyHazards.some(({ hazard, distance: proximity }) => proximity < 200 && (
      hazard.kind === "blocked_road" || hazard.kind === "landslide" || (hazard.kind === "flood" && hazard.severity >= 4)
    ));
    if (blocked) continue;
    const penalty = nearbyHazards.reduce((sum, { hazard, distance: proximity }) => {
      return sum + (proximity < 350 ? (350 - proximity) * hazard.severity * 2.5 : 0);
    }, 0);
    add(edge.source_id, edge.target_id, edge.distance_m + penalty, edge.distance_m);
    add(edge.target_id, edge.source_id, edge.distance_m + penalty, edge.distance_m);
  }
  const open = new Set([start.id]), score = new Map([[start.id, 0]]), previous = new Map<string, string>();
  const previousDistance = new Map<string, number>();
  while (open.size) {
    const current = [...open].sort((a, b) =>
      score.get(a)! + distance(nodeById.get(a)!, end) - score.get(b)! - distance(nodeById.get(b)!, end)
      || a.localeCompare(b))[0];
    if (current === end.id) break;
    open.delete(current);
    for (const next of (adjacent.get(current) ?? []).sort((a, b) => a.id.localeCompare(b.id))) {
      const candidate = score.get(current)! + next.cost;
      if (candidate < (score.get(next.id) ?? Infinity)) {
        score.set(next.id, candidate);
        previous.set(next.id, current);
        previousDistance.set(next.id, next.distance);
        open.add(next.id);
      }
    }
  }
  if (start.id !== end.id && !previous.has(end.id)) throw new Error("No safe road route is available");
  const path = [end.id];
  while (path[0] !== start.id) path.unshift(previous.get(path[0])!);
  const coordinates = [origin, ...path.map((id) => nodeById.get(id)!), target];
  const roadDistance = path.slice(1).reduce((sum, nodeId) => sum + (previousDistance.get(nodeId) ?? 0), 0);
  const distanceM = distance(origin, start) + roadDistance + distance(end, target);
  return {
    coordinates, distance_m: Math.round(distanceM), duration_min: Math.round(distanceM / (mode === "pedestrian" ? 4_000 : 22_000) * 600) / 10,
    shelter: selectedShelter, warning: "Offline route is advisory; confirm road and water conditions with responders.",
  };
}
