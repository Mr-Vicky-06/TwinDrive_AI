from pydantic import BaseModel, Field
from typing import Dict, Any, Optional

class Vector3(BaseModel):
    x: float
    y: float
    z: float

class VehicleState(BaseModel):
    position: Vector3
    speed_mps: float
    acceleration_mps2: float
    steering_angle_rad: float = 0.0
    brake_pct: float = 0.0
    throttle_pct: float = 0.0
    brake_lights: bool = False

class PedestrianState(BaseModel):
    position: Vector3
    anim: str

class DetectedObject(BaseModel):
    object_id: str
    object_type: str
    position: Vector3
    relative_distance: float
    relative_velocity: float
    ttc: float
    confidence: float
    object_state: str # "STATIC", "DYNAMIC"

class PerceptionState(BaseModel):
    detected: bool
    detected_objects: list[DetectedObject] = []

class TelemetryMetadata(BaseModel):
    protocol_version: str = "1.0"
    scenario_name: str = "scenario_one"
    engine_mode: str
    simulation_timestamp: float
    frame_number: int

class TelemetryPayload(BaseModel):
    metadata: TelemetryMetadata
    state: str
    autonomous_state: str = "IDLE"
    tick: int
    vehicle: VehicleState
    pedestrian: PedestrianState
    perception: PerceptionState
    metrics: Dict[str, Any]
    planner_status: str = "INACTIVE"
    current_ttc: float = 999.0
    target_speed: float = 0.0
    target_acceleration: float = 0.0
    planner_output: Dict[str, Any] = {}
