from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, strict=True)


class AdminLogin(StrictModel):
    password: str = Field(min_length=1, max_length=256)

class VerificationRequest(StrictModel):
    phone: str = Field(min_length=7, max_length=30)

class VerificationConfirm(StrictModel):
    phone: str = Field(min_length=7, max_length=30)
    code: str = Field(min_length=4, max_length=8)

class VerificationStatus(StrictModel):
    verified: bool
    token: str | None = None
    demo_code: str | None = None

class SessionStatus(StrictModel):
    authenticated: bool


class Coordinate(StrictModel):
    lat: float = Field(ge=15.0, le=16.5)
    lng: float = Field(ge=74.0, le=76.0)


class ShelterOut(StrictModel):
    id: str
    name: str
    address: str
    lat: float
    lng: float
    capacity: int
    occupied: int
    accessible: bool
    contact: str
    available: int


class CapacityUpdate(StrictModel):
    occupied: int = Field(ge=0)


class HazardCreate(Coordinate):
    kind: Literal["flood", "blocked_road", "landslide", "other"]
    description: str = Field(min_length=3, max_length=500)
    severity: int = Field(ge=1, le=5)
    reported_by: str = Field(min_length=2, max_length=100)
    verification_token: str | None = Field(default=None, max_length=128)


class HazardOut(HazardCreate):
    id: str
    verified: bool
    created_at: datetime


class VerifyUpdate(StrictModel):
    verified: bool


class RouteRequest(StrictModel):
    origin: Coordinate
    destination: Coordinate | None = None
    mode: Literal["pedestrian", "vehicle"] = "pedestrian"
    avoid_hazards: bool = True
    shelter_only: bool = False


class RouteOut(StrictModel):
    coordinates: list[Coordinate]
    distance_m: float
    duration_min: float
    shelter: ShelterOut | None = None
    warning: str | None = None


class SOSCreate(Coordinate):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=7, max_length=30)
    people: int = Field(ge=1, le=100)
    details: str = Field(default="", max_length=500)
    verification_token: str | None = Field(default=None, max_length=128)


class SOSOut(SOSCreate):
    id: str
    status: Literal["open", "assigned", "resolved"]
    created_at: datetime


class VolunteerCreate(Coordinate):
    volunteer: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=7, max_length=30)
    task: str = Field(min_length=3, max_length=220)
    status: Literal["available", "assigned", "en_route", "complete"] = "available"


class VolunteerOut(VolunteerCreate):
    id: str
    created_at: datetime


class VolunteerStatusUpdate(StrictModel):
    status: Literal["available", "assigned", "en_route", "complete"]


class RoadNodeOut(StrictModel):
    id: str
    name: str
    lat: float
    lng: float


class RoadEdgeOut(StrictModel):
    source_id: str
    target_id: str
    distance_m: float
    pedestrian: bool
    vehicle: bool


class BootstrapOut(StrictModel):
    shelters: list[ShelterOut]
    hazards: list[HazardOut]
    nodes: list[RoadNodeOut]
    edges: list[RoadEdgeOut]
    emergency_contacts: dict[str, str]
    sos: list[SOSOut]
    volunteers: list[VolunteerOut]
