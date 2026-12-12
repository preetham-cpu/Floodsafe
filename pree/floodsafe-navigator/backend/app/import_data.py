import argparse
import json
from pathlib import Path

from alembic import command
from alembic.config import Config
from pydantic import Field, ValidationError
from sqlalchemy import or_, select

from .main import SessionLocal
from .models import RoadEdge, RoadNode, Shelter
from .schemas import Coordinate, StrictModel
from .settings import DEMO_MODE
from .routing import haversine


class DatasetNode(Coordinate):
    id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)


class DatasetEdge(StrictModel):
    source_id: str = Field(min_length=1, max_length=40)
    target_id: str = Field(min_length=1, max_length=40)
    distance_m: float = Field(gt=0, le=100_000)
    pedestrian: bool = True
    vehicle: bool = True


class DatasetShelter(Coordinate):
    id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=140)
    address: str = Field(min_length=1, max_length=220)
    capacity: int = Field(ge=1, le=100_000)
    occupied: int = Field(ge=0)
    accessible: bool = True
    contact: str = Field(min_length=3, max_length=40)


class OperationalDataset(StrictModel):
    nodes: list[DatasetNode] = Field(min_length=2)
    edges: list[DatasetEdge] = Field(min_length=1)
    shelters: list[DatasetShelter] = Field(min_length=1)


def import_dataset(path: Path, replace_graph: bool = False) -> tuple[int, int, int]:
    if DEMO_MODE:
        raise RuntimeError("Set DEMO_MODE=false before importing verified operational data.")
    try:
        dataset = OperationalDataset.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValidationError) as exc:
        raise RuntimeError(f"Dataset file is missing or invalid: {exc}") from exc

    node_ids = {node.id for node in dataset.nodes}
    if len(node_ids) != len(dataset.nodes):
        raise RuntimeError("Node IDs must be unique.")
    shelter_ids = [shelter.id for shelter in dataset.shelters]
    if len(set(shelter_ids)) != len(shelter_ids):
        raise RuntimeError("Shelter IDs must be unique.")
    for shelter in dataset.shelters:
        if shelter.occupied > shelter.capacity:
            raise RuntimeError(f"Shelter {shelter.id} occupancy cannot exceed capacity.")
    pairs: set[tuple[str, str]] = set()
    coordinates = {node.id: (node.lat, node.lng) for node in dataset.nodes}
    for edge in dataset.edges:
        if edge.source_id == edge.target_id:
            raise RuntimeError("Road edges cannot point to the same node twice.")
        if edge.source_id not in node_ids or edge.target_id not in node_ids:
            raise RuntimeError(f"Road edge references missing node: {edge.source_id} -> {edge.target_id}")
        minimum_distance = haversine(coordinates[edge.source_id], coordinates[edge.target_id])
        if edge.distance_m < minimum_distance * 0.99:
            raise RuntimeError(f"Road edge {edge.source_id} -> {edge.target_id} is shorter than its geographic distance.")
        pair = tuple(sorted((edge.source_id, edge.target_id)))
        if pair in pairs:
            raise RuntimeError(f"Duplicate road edge: {pair[0]} <-> {pair[1]}")
        pairs.add(pair)

    alembic_config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    command.upgrade(alembic_config, "head")
    with SessionLocal.begin() as db:
        expected_pairs = {tuple(sorted((edge.source_id, edge.target_id))) for edge in dataset.edges}
        if replace_graph:
            for existing in db.scalars(select(RoadEdge)):
                pair = tuple(sorted((existing.source_id, existing.target_id)))
                if pair not in expected_pairs:
                    db.delete(existing)
            for existing in db.scalars(select(RoadNode)):
                if existing.id not in node_ids:
                    db.delete(existing)
        for node in dataset.nodes:
            current = db.get(RoadNode, node.id)
            values = node.model_dump()
            if current is None:
                db.add(RoadNode(**values))
            else:
                for key, value in values.items():
                    setattr(current, key, value)
        db.flush()
        for edge in dataset.edges:
            current = db.scalar(select(RoadEdge).where(or_(
                (RoadEdge.source_id == edge.source_id) & (RoadEdge.target_id == edge.target_id),
                (RoadEdge.source_id == edge.target_id) & (RoadEdge.target_id == edge.source_id),
            )))
            values = edge.model_dump()
            if current is None:
                db.add(RoadEdge(**values))
            else:
                for key, value in values.items():
                    setattr(current, key, value)
        for shelter in dataset.shelters:
            current = db.get(Shelter, shelter.id)
            values = shelter.model_dump()
            if current is None:
                db.add(Shelter(**values))
            else:
                for key, value in values.items():
                    setattr(current, key, value)
    return len(dataset.nodes), len(dataset.edges), len(dataset.shelters)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Import verified Hubballi-Dharwad road graph and shelter data.")
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--replace-graph", action="store_true", help="Remove road nodes and edges omitted from the dataset.")
    args = parser.parse_args()
    try:
        counts = import_dataset(args.dataset, replace_graph=args.replace_graph)
    except RuntimeError as exc:
        raise SystemExit(str(exc)) from exc
    print(f"Imported {counts[0]} road nodes, {counts[1]} road edges, and {counts[2]} shelters.")
