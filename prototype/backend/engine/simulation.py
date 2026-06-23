import time
import math

class SimulationEngine:
    def __init__(self):
        self.reset()

    def reset(self):
        self.state = "IDLE"
        self.vehicle_z = 60.0
        self.vehicle_x = -3.5
        self.vehicle_speed = 0.0
        self.vehicle_accel = 0.0
        self.vehicle_heading = 0.0
        
        self.pedestrian_x = -12.0
        self.pedestrian_z = -10.0
        self.pedestrian_anim = "idle"
        
        self.tick = 0
        self.perception_detected = False
        
        # Advanced Telemetry Data
        self.wheel_rotation_rad = 0.0
        self.steering_angle_rad = 0.0
        self.chassis_pitch_rad = 0.0
        self.chassis_roll_rad = 0.0
        self.suspension_compression_front = 0.0
        self.suspension_compression_rear = 0.0
        self.brake_lights_active = False
        self.headlights_active = True
        self.vehicle_yaw_rate = 0.0
        self.distance_travelled = 0.0
        self.odometer = 12450.0  # Base odometer reading
        self.wheel_speed = 0.0
        self.throttle_percentage = 0.0
        self.brake_percentage = 0.0
        
        # Metrics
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
        
        # Internal tracking
        self._detect_time = 0.0
        self._brake_time = 0.0
        self._brake_start_z = 0.0
        self._closest_clearance = 999.0
        self._start_time_offset = time.time()

    def start_scenario(self):
        self.reset()
        self.state = "ENGINE_START"
        self._start_time_offset = time.time()

    def update(self, dt):
        current_time = time.time() - self._start_time_offset
        self.tick += 1
        
        # 1. State Machine Logic (Longitudinal Control)
        if self.state == "IDLE":
            pass
            
        elif self.state == "ENGINE_START":
            self.state = "ACCELERATING"
            
        elif self.state == "ACCELERATING":
            # Smooth jerk-limited acceleration curve
            target_accel = 2.5
            self.vehicle_accel += (target_accel - self.vehicle_accel) * 2.0 * dt
            self.vehicle_speed += self.vehicle_accel * dt
            
            if self.vehicle_speed >= 12.0:
                self.vehicle_speed = 12.0
                self.vehicle_accel = 0.0
                if self.vehicle_z < -30:
                    self.state = "CRUISING"
                else:
                    self.state = "CRUISING"
                    
        elif self.state == "CRUISING":
            # Check if approaching school zone
            if self.vehicle_z <= 25.0 and self.vehicle_z > 15.0:
                self.state = "APPROACHING_SCHOOL_ZONE"
                
            # If after crossing
            if self.vehicle_z <= -40.0:
                self.state = "SCENARIO_COMPLETED"
                # Gentle stop at end
                target_accel = -2.0
                self.vehicle_accel += (target_accel - self.vehicle_accel) * 2.0 * dt
                self.vehicle_speed += self.vehicle_accel * dt
                if self.vehicle_speed < 0:
                    self.vehicle_speed = 0
                    self.vehicle_accel = 0
                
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
            target_accel = -4.5 
            self.vehicle_accel += (target_accel - self.vehicle_accel) * 4.0 * dt
            self.vehicle_speed += self.vehicle_accel * dt
            
            # Distance from vehicle nose to crosswalk center
            dist_to_crosswalk = self.vehicle_z - self.pedestrian_z
            
            if self.vehicle_speed <= 0.0:
                self.vehicle_speed = 0.0
                self.vehicle_accel = 0.0
                self.state = "STOPPED"
                self.metrics["braking_distance_m"] = self._brake_start_z - self.vehicle_z
                self.metrics["braking_time_s"] = time.time() - self._brake_time
                self.metrics["remaining_stopping_distance_m"] = dist_to_crosswalk
                
        elif self.state == "STOPPED":
            if self.vehicle_speed == 0.0:
                self.state = "PEDESTRIAN_CROSSING"
                self.pedestrian_anim = "walk"
            
        elif self.state == "PEDESTRIAN_CROSSING":
            self.pedestrian_x += 1.4 * dt
            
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
            
        elif self.state == "SCENARIO_COMPLETED":
            self.metrics["verification_status"] = "PASSED"

        # 2. Perfect Line Kinematics (No Lateral Drift)
        if self.state not in ["STOPPED", "PEDESTRIAN_CROSSING", "IDLE"]:
            # Hard lock to lane center
            self.vehicle_x = -3.5
            self.vehicle_heading = 0.0
            self.steering_angle_rad = 0.0
            self.vehicle_yaw_rate = 0.0
            
            # Apply velocity perfectly along the Z axis (negative direction)
            vz = -self.vehicle_speed
            self.vehicle_z += vz * dt
            
            # Distance Tracking
            dist_step = self.vehicle_speed * dt
            self.distance_travelled += dist_step
            self.odometer += (dist_step / 1000.0)
            
            # Wheel Rotation (Radius ~ 0.35m)
            self.wheel_rotation_rad += (dist_step / 0.35)

        # 3. Chassis Pitch & Roll calculations
        pitch_stiffness = 0.012
        target_pitch = -self.vehicle_accel * pitch_stiffness
        self.chassis_pitch_rad += (target_pitch - self.chassis_pitch_rad) * 10.0 * dt
        
        roll_stiffness = 0.05
        target_roll = -self.vehicle_yaw_rate * self.vehicle_speed * roll_stiffness
        self.chassis_roll_rad += (target_roll - self.chassis_roll_rad) * 10.0 * dt

        self.suspension_compression_front = self.chassis_pitch_rad * 1.5
        self.suspension_compression_rear = -self.chassis_pitch_rad * 1.5

        # 4. Inputs & Lighting State
        self.throttle_percentage = max(0.0, min(100.0, (self.vehicle_accel / 2.5) * 100.0)) if self.vehicle_accel > 0 else 0.0
        self.brake_percentage = max(0.0, min(100.0, (self.vehicle_accel / -5.0) * 100.0)) if self.vehicle_accel < 0 else 0.0
        
        if self.state in ["STOPPED", "PEDESTRIAN_CROSSING"]:
            self.brake_percentage = 100.0
            
        self.brake_lights_active = self.brake_percentage > 5.0
        self.headlights_active = True
        self.wheel_speed = self.vehicle_speed

        # 5. Core Dashboard Metrics Update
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

    def get_state_dict(self):
        return {
            "state": self.state,
            "tick": self.tick,
            "vehicle": {
                "position": {"x": self.vehicle_x, "y": 0.0, "z": self.vehicle_z},
                "speed_mps": self.vehicle_speed,
                "acceleration_mps2": self.vehicle_accel,
                "heading_rad": self.vehicle_heading,
            },
            "pedestrian": {
                "position": {"x": self.pedestrian_x, "y": 0.2, "z": self.pedestrian_z},
                "anim": self.pedestrian_anim
            },
            "perception": {
                "detected": self.perception_detected
            },
            "telemetry": {
                "wheel_rotation_rad": self.wheel_rotation_rad,
                "steering_angle_rad": self.steering_angle_rad,
                "chassis_pitch_rad": self.chassis_pitch_rad,
                "chassis_roll_rad": self.chassis_roll_rad,
                "suspension_compression_front": self.suspension_compression_front,
                "suspension_compression_rear": self.suspension_compression_rear,
                "brake_lights_active": self.brake_lights_active,
                "headlights_active": self.headlights_active,
                "vehicle_yaw_rate": self.vehicle_yaw_rate,
                "distance_travelled": self.distance_travelled,
                "odometer": self.odometer,
                "wheel_speed": self.wheel_speed,
                "throttle_percentage": self.throttle_percentage,
                "brake_percentage": self.brake_percentage
            },
            "metrics": self.metrics
        }
