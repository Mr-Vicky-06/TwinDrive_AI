import json
import csv
import time
import os

class FlightDataRecorder:
    def __init__(self):
        self.frames = []
        self.is_recording = False
        self.start_time = 0

    def start_recording(self):
        self.frames = []
        self.is_recording = True
        self.start_time = time.time()

    def stop_recording(self):
        self.is_recording = False

    def record_frame(self, state_dict):
        if self.is_recording:
            # We copy the dict to avoid reference mutation issues
            frame = json.loads(json.dumps(state_dict))
            frame["timestamp_real"] = time.time()
            self.frames.append(frame)

    def get_frames(self):
        return self.frames

    def export_json(self, filepath="fdr_export.json"):
        with open(filepath, 'w') as f:
            json.dump(self.frames, f, indent=2)
        return filepath

    def export_csv(self, filepath="fdr_export.csv"):
        if not self.frames:
            return None
            
        with open(filepath, 'w', newline='') as f:
            writer = csv.writer(f)
            # Flatten the dictionary for CSV
            headers = ["tick", "timestamp_real", "state", 
                       "vehicle_x", "vehicle_z", "vehicle_speed_mps", "vehicle_accel", "heading_rad",
                       "pedestrian_x", "pedestrian_z", "ped_anim", "perception_detected",
                       "wheel_rotation_rad", "steering_angle_rad", "chassis_pitch_rad", "chassis_roll_rad",
                       "suspension_front", "suspension_rear", "brake_lights", "headlights",
                       "throttle_pct", "brake_pct"]
            writer.writerow(headers)
            
            for frame in self.frames:
                writer.writerow([
                    frame["tick"],
                    frame["timestamp_real"],
                    frame["state"],
                    frame["vehicle"]["position"]["x"],
                    frame["vehicle"]["position"]["z"],
                    frame["vehicle"]["speed_mps"],
                    frame["vehicle"]["acceleration_mps2"],
                    frame["vehicle"]["heading_rad"],
                    frame["pedestrian"]["position"]["x"],
                    frame["pedestrian"]["position"]["z"],
                    frame["pedestrian"]["anim"],
                    frame["perception"]["detected"],
                    frame["telemetry"]["wheel_rotation_rad"],
                    frame["telemetry"]["steering_angle_rad"],
                    frame["telemetry"]["chassis_pitch_rad"],
                    frame["telemetry"]["chassis_roll_rad"],
                    frame["telemetry"]["suspension_compression_front"],
                    frame["telemetry"]["suspension_compression_rear"],
                    frame["telemetry"]["brake_lights_active"],
                    frame["telemetry"]["headlights_active"],
                    frame["telemetry"]["throttle_percentage"],
                    frame["telemetry"]["brake_percentage"]
                ])
        return filepath
