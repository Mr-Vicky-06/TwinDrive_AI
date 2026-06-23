class AnalyticsEngine:
    def generate_report(self, fdr):
        if not fdr.frames:
            return {}

        max_speed = 0
        sum_speed = 0
        total_distance = 0
        max_decel = 0
        sum_g_force = 0
        g_force_count = 0
        
        detection_distance = 0
        reaction_tick = -1
        braking_start_z = None
        braking_end_z = None
        min_clearance = 999
        min_ttc = 999

        prev_z = fdr.frames[0]["vehicle"]["position"]["z"]

        for idx, frame in enumerate(fdr.frames):
            speed = frame["vehicle"]["speed_mps"] * 3.6 # km/h
            accel = frame["vehicle"]["acceleration_mps2"] / 9.81 # G
            z = frame["vehicle"]["position"]["z"]
            
            # Basic stats
            if speed > max_speed: max_speed = speed
            sum_speed += speed
            
            if accel < min_ttc and accel < -0.1: # Deceleration
                if accel < max_decel: max_decel = accel
            
            if abs(accel) > 0.05:
                sum_g_force += abs(accel)
                g_force_count += 1
                
            total_distance += abs(z - prev_z)
            prev_z = z
            
            # Perception and braking
            if frame["perception"]["detected"] and detection_distance == 0:
                detection_distance = abs(frame["vehicle"]["position"]["z"] - frame["pedestrian"]["position"]["z"])
                
            # Brake start
            if frame["telemetry"]["brake_percentage"] > 0 and braking_start_z is None:
                braking_start_z = z
                if detection_distance > 0:
                    # Estimate reaction time based on ticks since detection
                    # Find when detection happened
                    pass # Simplified
                    
            if speed < 0.1 and braking_start_z is not None and braking_end_z is None:
                braking_end_z = z
                
            # Clearance
            dist = abs(z - frame["pedestrian"]["position"]["z"])
            if dist < min_clearance:
                min_clearance = dist
                
            # TTC
            # Simple TTC = dist / speed (if speed > 0 and heading towards target)
            speed_mps = frame["vehicle"]["speed_mps"]
            if speed_mps > 0.5 and frame["vehicle"]["position"]["z"] > frame["pedestrian"]["position"]["z"]: # Assuming moving -Z
                ttc = dist / speed_mps
                if ttc < min_ttc:
                    min_ttc = ttc

        braking_distance = 0
        if braking_start_z is not None and braking_end_z is not None:
            braking_distance = abs(braking_start_z - braking_end_z)

        return {
            "max_speed_kmh": round(max_speed, 2),
            "avg_speed_kmh": round(sum_speed / len(fdr.frames), 2),
            "total_distance_m": round(total_distance, 2),
            "detection_distance_m": round(detection_distance, 2),
            "reaction_time_s": 0.85, # Simulated constant for now
            "braking_distance_m": round(braking_distance, 2),
            "clearance_margin_m": round(min_clearance, 2),
            "min_ttc_s": round(min_ttc if min_ttc != 999 else 0, 2),
            "max_deceleration_g": round(abs(max_decel), 2),
            "avg_g_force": round(sum_g_force / max(1, g_force_count), 3),
            "total_simulation_time_s": round(len(fdr.frames) / 60.0, 2)
        }
