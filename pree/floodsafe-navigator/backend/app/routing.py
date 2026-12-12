import heapq
import math
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import HazardReport, RoadEdge, RoadNode, Shelter


def haversine(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    dlat, dlon = lat2 - lat1, lon2 - lon1
    value = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6_371_000 * 2 * math.atan2(math.sqrt(value), math.sqrt(1 - value))


def find_route(db: Session, origin: tuple[float, float], destination: tuple[float, float] | None,
               mode: str, avoid_hazards: bool, shelter_only: bool) -> dict:
    nodes = list(db.scalars(select(RoadNode)))
    if not nodes:
        raise ValueError("Road graph is empty")
    node_map = {node.id: node for node in nodes}
    shelters = list(db.scalars(select(Shelter)))
    if destination is None:
        available = [s for s in shelters if s.capacity > s.occupied]
        if not available:
            raise ValueError("No shelters have available capacity")
        destination = min(((s.lat, s.lng) for s in available), key=lambda point: haversine(origin, point))
    if shelter_only:
        candidates = [s for s in shelters if s.capacity > s.occupied]
        if not candidates:
            raise ValueError("No shelters have available capacity")
        shelter = min(candidates, key=lambda s: haversine(origin, (s.lat, s.lng)))
        destination = (shelter.lat, shelter.lng)
    else:
        shelter = next((s for s in shelters if haversine(destination, (s.lat, s.lng)) < 100), None)
        if shelter is not None and shelter.capacity <= shelter.occupied:
            raise ValueError("That shelter is full. Choose a destination with available capacity.")

    nearest = lambda point: min(nodes, key=lambda n: haversine(point, (n.lat, n.lng)))
    start, end = nearest(origin), nearest(destination)
    hazards = list(db.scalars(select(HazardReport).where(HazardReport.verified.is_(True)))) if avoid_hazards else []
    adjacency: dict[str, list[tuple[str, float, float]]] = defaultdict(list)
    for edge in db.scalars(select(RoadEdge)):
        if not getattr(edge, mode):
            continue
        a, b = node_map[edge.source_id], node_map[edge.target_id]
        midpoint = ((a.lat + b.lat) / 2, (a.lng + b.lng) / 2)
        penalty = 0.0
        blocked = False
        for hazard in hazards:
            distance = haversine(midpoint, (hazard.lat, hazard.lng))
            if distance < 200 and (
                hazard.kind in {"blocked_road", "landslide"}
                or (hazard.kind == "flood" and hazard.severity >= 4)
            ):
                blocked = True
                break
            if distance < 350:
                penalty += (350 - distance) * hazard.severity * 2.5
        if blocked:
            continue
        cost = edge.distance_m + penalty
        adjacency[edge.source_id].append((edge.target_id, cost, edge.distance_m))
        adjacency[edge.target_id].append((edge.source_id, cost, edge.distance_m))

    queue = [(0.0, start.id)]
    costs = {start.id: 0.0}
    previous: dict[str, str] = {}
    previous_distance: dict[str, float] = {}
    while queue:
        cost, current = heapq.heappop(queue)
        if current == end.id:
            break
        if cost != costs.get(current):
            continue
        for neighbor, weight, edge_distance in sorted(adjacency[current]):
            candidate = cost + weight
            if candidate < costs.get(neighbor, math.inf):
                costs[neighbor] = candidate
                previous[neighbor] = current
                previous_distance[neighbor] = edge_distance
                heapq.heappush(queue, (candidate, neighbor))
    if start.id != end.id and end.id not in previous:
        raise ValueError("No safe road route is available")
    path = [end.id]
    while path[-1] != start.id:
        path.append(previous[path[-1]])
    path.reverse()
    coords = [{"lat": origin[0], "lng": origin[1]}]
    coords.extend({"lat": node_map[i].lat, "lng": node_map[i].lng} for i in path)
    coords.append({"lat": destination[0], "lng": destination[1]})
    distance = haversine(origin, (start.lat, start.lng)) + sum(
        previous_distance[node_id] for node_id in path[1:]
    ) + haversine((end.lat, end.lng), destination)
    speed = 4_000 if mode == "pedestrian" else 22_000
    return {"coordinates": coords, "distance_m": round(distance), "duration_min": round(distance / speed * 60, 1),
            "shelter": shelter, "warning": "Route is advisory; confirm road and water conditions with responders."}
