from abc import ABC, abstractmethod
import time
import math
from typing import Optional, Dict, Any

from models import TelemetryPayload, TelemetryMetadata, VehicleState, PedestrianState, PerceptionState, Vector3
from fdr_parser import FDRParser
from playback_engine import PlaybackEngine

class BaseDataProvider(ABC):
    @abstractmethod
    def reset(self):
        pass

    @abstractmethod
    def start_scenario(self):
        pass

    @abstractmethod
    def update(self, dt: float) -> bool:
        """Returns True if the scenario is still active, False if completed."""
        pass

    @abstractmethod
    def get_telemetry(self, tick: int) -> TelemetryPayload:
        pass


class PlaybackProvider(BaseDataProvider):
    def __init__(self, csv_path: str):
        try:
            records = FDRParser.load_csv(csv_path)
            self.engine = PlaybackEngine(records)
        except Exception as e:
            print(f"Warning: Failed to load FDR data: {e}")
            self.engine = None
        self.reset()

    def reset(self):
        if self.engine:
            self.engine.reset()
        self.metrics = {
            "speed_kmh": 0.0,
            "acceleration_g": 0.0,
            "braking_distance_m": 0.0,
            "braking_time_s": 0.0,
            "reaction_time_s": 0.0,
            "detection_distance_m": 0.0,
            "ttc_s": 0.0,
            "clearance_distance_m": 0.0,
            "remaining_stopping_distance_m": 0.0,
            "risk_score": 0.0,
            "safety_score": 100.0,
            "comfort_score": 100.0,
            "scenario_score": 100.0,
            "verification_status": "PENDING"
        }
        self.current_frame = None

    def start_scenario(self):
        self.reset()

    def update(self, dt: float) -> bool:
        if not self.engine or self.engine.is_finished:
            return False
            
        self.engine.advance(dt)
        self.current_frame = self.engine.get_current_frame()
        
        if self.current_frame:
            self.metrics["speed_kmh"] = self.current_frame["vehicle_speed_mps"] * 3.6
            self.metrics["acceleration_g"] = self.current_frame["vehicle_accel"] / 9.81
            if self.engine.is_finished:
                self.metrics["verification_status"] = "PASSED"
                
        return not self.engine.is_finished

    def get_telemetry(self, tick: int) -> TelemetryPayload:
        if not self.current_frame:
            return None
            
        f = self.current_frame
        
        metadata = TelemetryMetadata(
            engine_mode="PLAYBACK",
            simulation_timestamp=time.time(),
            frame_number=tick
        )
        
        vehicle = VehicleState(
            position=Vector3(x=f["vehicle_x"], y=0.74, z=f["vehicle_z"]),
            speed_mps=f["vehicle_speed_mps"],
            acceleration_mps2=f["vehicle_accel"],
            steering_angle_rad=f.get("steering_angle_rad", 0.0),
            brake_pct=f.get("brake_pct", 0.0),
            throttle_pct=f.get("throttle_pct", 0.0),
            brake_lights=f.get("brake_lights", False)
        )
        
        pedestrian = PedestrianState(
            position=Vector3(x=f["pedestrian_x"], y=0.2, z=f["pedestrian_z"]),
            anim=f["ped_anim"]
        )
        
        perception = PerceptionState(detected=f["perception_detected"])
        
        return TelemetryPayload(
            metadata=metadata,
            state=f["state"],
            tick=f["tick"],
            vehicle=vehicle,
            pedestrian=pedestrian,
            perception=perception,
            metrics=self.metrics
        )


class SimulationProvider(BaseDataProvider):
    def __init__(self):
        self.reset()

    def reset(self):
        self.state = "IDLE"
        self.vehicle_z = 60.0
        self.vehicle_x = -3.5
        self.vehicle_speed = 0.0
        self.vehicle_accel = 0.0
        
        self.pedestrian_x = -12.0
        self.pedestrian_z = -10.0
        self.pedestrian_anim = "idle"
        
        self.perception_detected = False
        
        self.steering_angle_rad = 0.0
        self.brake_pct = 0.0
        self.throttle_pct = 0.0
        self.brake_lights = False
        
        self.metrics = {
            "speed_kmh": 0.0,
            "acceleration_g": 0.0,
            "braking_distance_m": 0.0,
            "braking_time_s": 0.0,
            "reaction_time_s": 0.0,
            "detection_distance_m": 0.0,
            "ttc_s": 0.0,
            "clearance_distance_m": 0.0,
            "remaining_stopping_distance_m": 0.0,
            "risk_score": 0.0,
            "safety_score": 100.0,
            "comfort_score": 100.0,
            "scenario_score": 100.0,
            "verification_status": "PENDING"
        }
        
        self._detect_time = 0.0
        self._brake_time = 0.0
        self._brake_start_z = 0.0
        self._closest_clearance = 999.0

    def start_scenario(self):
        self.reset()
        self.state = "ENGINE_START"

    def update(self, dt: float) -> bool:
        if self.state == "IDLE":
            pass
            
        elif self.state == "ENGINE_START":
            self.state = "ACCELERATING"
            
        elif self.state == "ACCELERATING":
            self.vehicle_accel = 2.5
            self.vehicle_speed += self.vehicle_accel * dt
            if self.vehicle_speed >= 12.0:
                self.vehicle_speed = 12.0
                self.vehicle_accel = 0.0
                if self.vehicle_z < -30:
                    self.state = "CRUISING"
                else:
                    self.state = "CRUISING"
                    
        elif self.state == "CRUISING":
            if self.vehicle_z <= 25.0 and self.vehicle_z > 15.0:
                self.state = "APPROACHING_SCHOOL_ZONE"
                
            if self.vehicle_z <= -40.0:
                self.state = "SCENARIO_COMPLETED"
                self.vehicle_accel = 0.0
                self.vehicle_speed = 0.0
                
        elif self.state == "APPROACHING_SCHOOL_ZONE":
            dist = self.vehicle_z - self.pedestrian_z
            if dist <= 25.0:
                self.state = "PEDESTRIAN_DETECTED"
                self.perception_detected = True
                self.metrics["detection_distance_m"] = dist
                self._detect_time = time.time()
                
        elif self.state == "PEDESTRIAN_DETECTED":
            if time.time() - self._detect_time >= 0.4:
                self.state = "BRAKING"
                self._brake_time = time.time()
                self._brake_start_z = self.vehicle_z
                self.metrics["reaction_time_s"] = 0.4
                
        elif self.state == "BRAKING":
            target_stop_z = self.pedestrian_z + 4.0
            dist_to_target = self.vehicle_z - target_stop_z
            
            if dist_to_target > 0.1 and self.vehicle_speed > 0:
                req_accel = -(self.vehicle_speed ** 2) / (2 * dist_to_target)
                self.vehicle_accel = min(req_accel, -2.0)
                self.brake_pct = 100.0
                self.brake_lights = True
            else:
                self.vehicle_accel = -4.5
                self.brake_pct = 100.0
                self.brake_lights = True
                
            self.vehicle_speed += self.vehicle_accel * dt
            if self.vehicle_speed <= 0.0 or dist_to_target <= 0.0:
                self.vehicle_speed = 0.0
                self.vehicle_accel = 0.0
                self.vehicle_z = target_stop_z
                self.state = "STOPPED"
                self.brake_pct = 100.0
                self.brake_lights = True
                self.metrics["braking_distance_m"] = self._brake_start_z - self.vehicle_z
                self.metrics["braking_time_s"] = time.time() - self._brake_time
                self.metrics["remaining_stopping_distance_m"] = self.vehicle_z - self.pedestrian_z
                
        elif self.state == "STOPPED":
            self.state = "PEDESTRIAN_CROSSING"
            self.pedestrian_anim = "walk"
            self.brake_pct = 100.0
            self.brake_lights = True
            
        elif self.state == "PEDESTRIAN_CROSSING":
            self.pedestrian_x += 1.4 * dt
            self.brake_pct = 100.0
            self.brake_lights = True
            
            dist_to_ped = math.sqrt((self.vehicle_x - self.pedestrian_x)**2 + (self.vehicle_z - self.pedestrian_z)**2)
            if dist_to_ped < self._closest_clearance:
                self._closest_clearance = dist_to_ped
                self.metrics["clearance_distance_m"] = self._closest_clearance
            
            if self.pedestrian_x >= 0.0:
                self.state = "SAFE_TO_PROCEED"
                
            if self.pedestrian_x >= 12.0:
                self.pedestrian_x = 12.0
                self.pedestrian_anim = "idle"
                
        elif self.state == "SAFE_TO_PROCEED":
            if self.pedestrian_x < 12.0:
                self.pedestrian_x += 1.4 * dt
                if self.pedestrian_x >= 12.0:
                    self.pedestrian_x = 12.0
                    self.pedestrian_anim = "idle"
                    
            self.state = "ACCELERATING"
            self.brake_pct = 0.0
            self.brake_lights = False
            
        elif self.state == "SCENARIO_COMPLETED":
            self.metrics["verification_status"] = "PASSED"
            
        # Kinematics
        if self.state not in ["STOPPED", "PEDESTRIAN_CROSSING", "IDLE"]:
            self.vehicle_z -= self.vehicle_speed * dt
        
        # Metrics
        self.metrics["speed_kmh"] = self.vehicle_speed * 3.6
        self.metrics["acceleration_g"] = self.vehicle_accel / 9.81
        if self.vehicle_speed > 0 and self.state in ["PEDESTRIAN_DETECTED", "BRAKING"]:
            self.metrics["ttc_s"] = (self.vehicle_z - self.pedestrian_z) / self.vehicle_speed
        
        if self.state in ["STOPPED", "PEDESTRIAN_CROSSING", "SAFE_TO_PROCEED", "SCENARIO_COMPLETED"]:
            if self.metrics["clearance_distance_m"] > 2.0:
                self.metrics["safety_score"] = 100.0
            else:
                self.metrics["safety_score"] = max(0.0, self.metrics["clearance_distance_m"] * 50.0)
                
            if abs(self.metrics["acceleration_g"]) > 0.5:
                self.metrics["comfort_score"] = 60.0
            else:
                self.metrics["comfort_score"] = 95.0
                
            self.metrics["scenario_score"] = (self.metrics["safety_score"] * 0.7) + (self.metrics["comfort_score"] * 0.3)
            self.metrics["risk_score"] = 100.0 - self.metrics["safety_score"]

        return self.state != "SCENARIO_COMPLETED"

    def get_telemetry(self, tick: int) -> TelemetryPayload:
        metadata = TelemetryMetadata(
            engine_mode="SIMULATION",
            simulation_timestamp=time.time(),
            frame_number=tick
        )
        
        vehicle = VehicleState(
            position=Vector3(x=self.vehicle_x, y=0.74, z=self.vehicle_z),
            speed_mps=self.vehicle_speed,
            acceleration_mps2=self.vehicle_accel,
            steering_angle_rad=self.steering_angle_rad,
            brake_pct=self.brake_pct,
            throttle_pct=self.throttle_pct,
            brake_lights=self.brake_lights
        )
        
        pedestrian = PedestrianState(
            position=Vector3(x=self.pedestrian_x, y=0.2, z=self.pedestrian_z),
            anim=self.pedestrian_anim
        )
        
        perception = PerceptionState(detected=self.perception_detected)
        
        return TelemetryPayload(
            metadata=metadata,
            state=self.state,
            tick=tick,
            vehicle=vehicle,
            pedestrian=pedestrian,
            perception=perception,
            metrics=self.metrics
        )
