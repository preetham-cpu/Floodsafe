from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import HazardReport, RoadEdge, RoadNode, Shelter, SOSPin, VolunteerTask


EMERGENCY_CONTACTS = {
    "Karnataka State Emergency": "112",
    "Hubballi-Dharwad Control Room": "0836-2213888",
    "Fire & Emergency Services": "101",
    "Ambulance": "108",
    "Disaster Response": "1077",
}

# Approximate public-road intersections around Hubballi-Dharwad; verify locally before dispatch.
NODE_DATA = [
    ("hubballi_bus", "Old Bus Stand", 15.3470, 75.1370),
    ("koppikar", "Koppikar Road", 15.3502, 75.1330),
    ("station", "Hubballi Railway Station", 15.3610, 75.1240),
    ("hosur", "Hosur Cross", 15.3562, 75.1415),
    ("bvb", "BVB Campus", 15.3720, 75.1230),
    ("vidyanagar", "Vidya Nagar", 15.3690, 75.1320),
    ("university", "Karnataka University Dharwad", 15.4580, 75.0070),
    ("dharwad_bus", "Dharwad New Bus Stand", 15.4620, 75.0080),
    ("navanagar", "Navanagar", 15.3600, 75.0860),
    ("gokul", "Gokul Road", 15.3660, 75.1070),
    ("rayapur", "Rayapur", 15.4450, 75.0130),
    ("old_dharwad", "Dharwad Jubilee Circle", 15.4580, 75.0100),
]
SHELTER_DATA = [
    ("s1", "KLE Society's S. Nijalingappa College", "Vidya Nagar, Hubballi", 15.3678, 75.1302, 180, 76, True, "0836-2372727"),
    ("s2", "BVB Engineering College Hall", "Vidya Nagar, Hubballi", 15.3725, 75.1235, 220, 130, True, "0836-2378555"),
    ("s3", "Hubballi-Dharwad Municipal School", "Hosur, Hubballi", 15.3548, 75.1430, 140, 62, True, "0836-2213888"),
    ("s4", "Karnataka University Community Hall", "Pavate Nagar, Dharwad", 15.4588, 75.0065, 260, 145, True, "0836-2215310"),
    ("s5", "Government High School", "Navanagar, Hubballi", 15.3620, 75.0875, 120, 41, False, "0836-2213888"),
    ("s6", "Dharwad New Bus Stand Relief Centre", "Dharwad", 15.4623, 75.0084, 160, 95, True, "0836-2213888"),
]
HAZARD_DATA = [
    ("flood", "Waterlogging reported near the underpass; avoid low-lying lane.", 15.3500, 75.1372, 4),
    ("blocked_road", "Tree debris partially blocking the road.", 15.3600, 75.1260, 3),
    ("flood", "Standing water at the junction, passable only on foot.", 15.3660, 75.1350, 3),
    ("blocked_road", "Road closure reported near Gokul Road.", 15.3660, 75.1080, 4),
    ("flood", "Water rising near Rayapur; use elevated main road.", 15.4440, 75.0120, 5),
    ("other", "Power outage reported; shelter generator active.", 15.4590, 75.0090, 2),
]


def seed_if_empty(db: Session) -> None:
    if db.scalar(select(func.count()).select_from(RoadNode)):
        return
    nodes = [RoadNode(id=i, name=n, lat=lat, lng=lng) for i, n, lat, lng in NODE_DATA]
    db.add_all(nodes)
    db.flush()
    links = [
        ("hubballi_bus", "koppikar"), ("hubballi_bus", "hosur"), ("koppikar", "station"),
        ("station", "bvb"), ("station", "vidyanagar"), ("hosur", "vidyanagar"),
        ("vidyanagar", "bvb"), ("vidyanagar", "gokul"), ("gokul", "navanagar"),
        ("gokul", "rayapur"), ("rayapur", "old_dharwad"), ("old_dharwad", "university"),
        ("old_dharwad", "dharwad_bus"), ("university", "dharwad_bus"), ("navanagar", "rayapur"),
    ]
    by_id = {node.id: node for node in nodes}
    for source, target in links:
        a, b = by_id[source], by_id[target]
        distance = ((a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2) ** 0.5 * 111_000
        db.add(RoadEdge(source_id=source, target_id=target, distance_m=distance, pedestrian=True, vehicle=True))
    for row in SHELTER_DATA:
        db.add(Shelter(id=row[0], name=row[1], address=row[2], lat=row[3], lng=row[4], capacity=row[5],
                       occupied=row[6], accessible=row[7], contact=row[8]))
    for kind, desc, lat, lng, severity in HAZARD_DATA:
        db.add(HazardReport(id=str(uuid4()), kind=kind, description=desc, lat=lat, lng=lng,
                            severity=severity, verified=True, reported_by="Hubballi Control Room"))
    db.add_all([
        SOSPin(id="sos-demo-1", name="Meera K.", phone="98XXXXXX12", lat=15.3520, lng=75.1390, people=3,
               details="Elderly person with family; needs transport.", status="open"),
        SOSPin(id="sos-demo-2", name="Ravi H.", phone="98XXXXXX34", lat=15.4585, lng=75.0102, people=2,
               details="Stranded near market; water entering ground floor.", status="assigned"),
        VolunteerTask(id="vol-demo-1", volunteer="Asha Patil", phone="98XXXXXX56", task="Deliver drinking water to Hosur Cross",
                      lat=15.3550, lng=75.1420, status="available"),
        VolunteerTask(id="vol-demo-2", volunteer="Imran Shaikh", phone="98XXXXXX78", task="First aid support at Dharwad relief centre",
                      lat=15.4620, lng=75.0085, status="en_route"),
    ])
    db.commit()
