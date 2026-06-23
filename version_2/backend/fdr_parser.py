import csv
import os
import logging

logger = logging.getLogger("FDRParser")

class FDRParser:
    REQUIRED_COLUMNS = [
        "tick", "timestamp_real", "state", "vehicle_x", "vehicle_z",
        "vehicle_speed_mps", "vehicle_accel", "pedestrian_x", "pedestrian_z",
        "ped_anim", "perception_detected"
    ]

    @staticmethod
    def load_csv(filepath: str) -> list:
        if not os.path.exists(filepath):
            logger.error(f"FDR CSV file not found at {filepath}")
            raise FileNotFoundError(f"FDR CSV file not found at {filepath}")
            
        records = []
        try:
            with open(filepath, mode='r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                headers = reader.fieldnames
                
                # Validate
                if not headers:
                    raise ValueError("CSV is empty or missing headers.")
                for col in FDRParser.REQUIRED_COLUMNS:
                    if col not in headers:
                        raise ValueError(f"Missing required column in CSV: {col}")
                        
                for row in reader:
                    # Type conversions
                    parsed_row = {
                        "tick": int(row["tick"]),
                        "timestamp_real": float(row["timestamp_real"]),
                        "state": row["state"],
                        "vehicle_x": float(row["vehicle_x"]),
                        "vehicle_z": float(row["vehicle_z"]),
                        "vehicle_speed_mps": float(row["vehicle_speed_mps"]),
                        "vehicle_accel": float(row["vehicle_accel"]),
                        "pedestrian_x": float(row["pedestrian_x"]),
                        "pedestrian_z": float(row["pedestrian_z"]),
                        "ped_anim": row["ped_anim"],
                        "perception_detected": row["perception_detected"].lower() == "true",
                        
                        # Optional advanced telemetry
                        "steering_angle_rad": float(row.get("steering_angle_rad", 0.0)),
                        "brake_pct": float(row.get("brake_pct", 0.0)),
                        "throttle_pct": float(row.get("throttle_pct", 0.0)),
                        "brake_lights": row.get("brake_lights", "False").lower() == "true",
                    }
                    records.append(parsed_row)
            
            logger.info(f"Successfully loaded {len(records)} FDR records.")
            return records
            
        except Exception as e:
            logger.error(f"Failed to parse FDR CSV: {e}")
            raise
