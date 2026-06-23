from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import uvicorn
import asyncio
import time
import math
import json

app = FastAPI(title="TwinDrive AI Backend Engine")

class SimulationEngine:
    def __init__(self):
        self.clients = []
        self._running = False
        self._task = None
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
        
        self.tick = 0
        self.perception_detected = False
        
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

    def start_scenario(self):
        self.reset()
        self.state = "ENGINE_START"
        if not self._running:
            self._running = True
            self._task = asyncio.create_task(self.game_loop())

    async def game_loop(self):
        dt = 1.0 / 60.0  # 60 FPS target
        while self._running:
            start_time = time.time()
            self.update(dt)
            await self.broadcast_state()
            
            elapsed = time.time() - start_time
            sleep_time = max(0.0, dt - elapsed)
            await asyncio.sleep(sleep_time)
            self.tick += 1

    def update(self, dt):
        # State Machine Logic
        if self.state == "IDLE":
            pass
            
        elif self.state == "ENGINE_START":
            self.state = "ACCELERATING"
            
        elif self.state == "ACCELERATING":
            # Accelerate up to 12 m/s (43 km/h)
            self.vehicle_accel = 2.5
            self.vehicle_speed += self.vehicle_accel * dt
            if self.vehicle_speed >= 12.0:
                self.vehicle_speed = 12.0
                self.vehicle_accel = 0.0
                if self.vehicle_z < -30:
                    self.state = "CRUISING" # After crossing
                else:
                    self.state = "CRUISING"
                    
        elif self.state == "CRUISING":
            # Check if approaching school zone
            if self.vehicle_z <= 25.0 and self.vehicle_z > 15.0:
                self.state = "APPROACHING_SCHOOL_ZONE"
                
            # Stop at the end point (z = -40)
            if self.vehicle_z <= -40.0:
                self.state = "SCENARIO_COMPLETED"
                self.vehicle_accel = 0.0
                self.vehicle_speed = 0.0
                
        elif self.state == "APPROACHING_SCHOOL_ZONE":
            # Pedestrian is at Z = -10
            # Detect at 25m distance
            dist = self.vehicle_z - self.pedestrian_z
            if dist <= 25.0:
                self.state = "PEDESTRIAN_DETECTED"
                self.perception_detected = True
                self.metrics["detection_distance_m"] = dist
                self._detect_time = time.time()
                
        elif self.state == "PEDESTRIAN_DETECTED":
            # Artificial reaction time of 0.4s
            if time.time() - self._detect_time >= 0.4:
                self.state = "BRAKING"
                self._brake_time = time.time()
                self._brake_start_z = self.vehicle_z
                self.metrics["reaction_time_s"] = 0.4
                
        elif self.state == "BRAKING":
            # Perfect deterministic stop 4 meters before pedestrian
            target_stop_z = self.pedestrian_z + 4.0
            dist_to_target = self.vehicle_z - target_stop_z
            
            if dist_to_target > 0.1 and self.vehicle_speed > 0:
                # Decelerate perfectly to stop exactly at target_stop_z
                req_accel = -(self.vehicle_speed ** 2) / (2 * dist_to_target)
                self.vehicle_accel = min(req_accel, -2.0) # at least -2m/s^2 braking
            else:
                self.vehicle_accel = -4.5
                
            self.vehicle_speed += self.vehicle_accel * dt
            if self.vehicle_speed <= 0.0 or dist_to_target <= 0.0:
                self.vehicle_speed = 0.0
                self.vehicle_accel = 0.0
                self.vehicle_z = target_stop_z # Lock exactly to the stop position
                self.state = "STOPPED"
                self.metrics["braking_distance_m"] = self._brake_start_z - self.vehicle_z
                self.metrics["braking_time_s"] = time.time() - self._brake_time
                self.metrics["remaining_stopping_distance_m"] = self.vehicle_z - self.pedestrian_z
                
        elif self.state == "STOPPED":
            # Tell pedestrian to start crossing
            self.state = "PEDESTRIAN_CROSSING"
            self.pedestrian_anim = "walk"
            
        elif self.state == "PEDESTRIAN_CROSSING":
            # Move pedestrian across the road at 1.4 m/s
            self.pedestrian_x += 1.4 * dt
            
            # Calculate clearance margin
            dist_to_ped = math.sqrt((self.vehicle_x - self.pedestrian_x)**2 + (self.vehicle_z - self.pedestrian_z)**2)
            if dist_to_ped < self._closest_clearance:
                self._closest_clearance = dist_to_ped
                self.metrics["clearance_distance_m"] = self._closest_clearance
            
            # If pedestrian cleared the left lane (x > 0)
            if self.pedestrian_x >= 0.0:
                self.state = "SAFE_TO_PROCEED"
                
            # Stop pedestrian at right sidewalk
            if self.pedestrian_x >= 12.0:
                self.pedestrian_x = 12.0
                self.pedestrian_anim = "idle"
                
        elif self.state == "SAFE_TO_PROCEED":
            # Stop pedestrian at right sidewalk if not there yet
            if self.pedestrian_x < 12.0:
                self.pedestrian_x += 1.4 * dt
                if self.pedestrian_x >= 12.0:
                    self.pedestrian_x = 12.0
                    self.pedestrian_anim = "idle"
                    
            self.state = "ACCELERATING"
            
        elif self.state == "SCENARIO_COMPLETED":
            self.metrics["verification_status"] = "PASSED"
            self._running = False

        # Apply Kinematics
        if self.state not in ["STOPPED", "PEDESTRIAN_CROSSING", "IDLE"]:
            self.vehicle_z -= self.vehicle_speed * dt
        
        # Update dynamic metrics
        self.metrics["speed_kmh"] = self.vehicle_speed * 3.6
        self.metrics["acceleration_g"] = self.vehicle_accel / 9.81
        if self.vehicle_speed > 0 and self.state in ["PEDESTRIAN_DETECTED", "BRAKING"]:
            self.metrics["ttc_s"] = (self.vehicle_z - self.pedestrian_z) / self.vehicle_speed
        
        # Calculate Scores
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

    async def broadcast_state(self):
        state_dict = {
            "state": self.state,
            "tick": self.tick,
            "vehicle": {
                "position": {"x": self.vehicle_x, "y": 0.74, "z": self.vehicle_z},
                "speed_mps": self.vehicle_speed,
                "acceleration_mps2": self.vehicle_accel
            },
            "pedestrian": {
                "position": {"x": self.pedestrian_x, "y": 0.2, "z": self.pedestrian_z},
                "anim": self.pedestrian_anim
            },
            "perception": {
                "detected": self.perception_detected
            },
            "metrics": self.metrics
        }
        
        dead_clients = []
        for client in self.clients:
            try:
                await client.send_json(state_dict)
            except Exception as e:
                dead_clients.append(client)
                
        for client in dead_clients:
            self.clients.remove(client)


engine = SimulationEngine()

@app.websocket("/ws/twin")
async def twin_endpoint(websocket: WebSocket):
    await websocket.accept()
    engine.clients.append(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            if msg.get("command") == "START_SCENARIO":
                engine.start_scenario()
            elif msg.get("command") == "RESET":
                engine.reset()
                await engine.broadcast_state()
    except WebSocketDisconnect:
        if websocket in engine.clients:
            engine.clients.remove(websocket)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
