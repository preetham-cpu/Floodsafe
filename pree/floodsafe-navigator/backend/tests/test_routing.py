import unittest

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.models import Base, HazardReport, RoadEdge, RoadNode, Shelter
from app.routing import find_route


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.nodes = {
            "a": RoadNode(id="a", name="Start", lat=15.1, lng=75.1),
            "b": RoadNode(id="b", name="Flooded junction", lat=15.101, lng=75.1),
            "c": RoadNode(id="c", name="Detour junction", lat=15.1, lng=75.105),
            "d": RoadNode(id="d", name="Destination", lat=15.102, lng=75.1),
        }
        self.db.add_all(self.nodes.values())
        self.db.flush()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_distance_uses_road_edge_length(self):
        self.db.add(RoadEdge(source_id="a", target_id="d", distance_m=500, pedestrian=True, vehicle=True))
        self.db.commit()
        result = find_route(self.db, (15.1, 75.1), (15.102, 75.1), "pedestrian", False, False)
        self.assertEqual(result["distance_m"], 500)

    def test_verified_blocked_road_uses_available_detour(self):
        self.db.add_all([
            RoadEdge(source_id="a", target_id="b", distance_m=150, pedestrian=True, vehicle=True),
            RoadEdge(source_id="b", target_id="d", distance_m=150, pedestrian=True, vehicle=True),
            RoadEdge(source_id="a", target_id="c", distance_m=550, pedestrian=True, vehicle=True),
            RoadEdge(source_id="c", target_id="d", distance_m=550, pedestrian=True, vehicle=True),
            HazardReport(id="closure", kind="blocked_road", description="Verified closure", lat=15.1005,
                         lng=75.1, severity=5, verified=True, reported_by="Responder"),
        ])
        self.db.commit()
        result = find_route(self.db, (15.1, 75.1), (15.102, 75.1), "pedestrian", True, False)
        self.assertEqual([point["lng"] for point in result["coordinates"]], [75.1, 75.1, 75.105, 75.1, 75.1])
        self.assertEqual(result["distance_m"], 1100)

    def test_explicit_full_shelter_destination_is_rejected(self):
        self.db.add(Shelter(id="full", name="Full shelter", address="Test", lat=15.102, lng=75.1,
                            capacity=10, occupied=10, accessible=True, contact="112"))
        self.db.add(RoadEdge(source_id="a", target_id="d", distance_m=500, pedestrian=True, vehicle=True))
        self.db.commit()
        with self.assertRaisesRegex(ValueError, "shelter is full"):
            find_route(self.db, (15.1, 75.1), (15.102, 75.1), "pedestrian", False, False)


if __name__ == "__main__":
    unittest.main()
