class Rule:
    def evaluate(self, fdr_frames) -> dict:
        raise NotImplementedError

class StopLineRule(Rule):
    def evaluate(self, frames) -> dict:
        # Pass if the vehicle speed dropped to < 0.1 at least once while pedestrian crossing
        # OR if vehicle successfully stopped before the crosswalk (Z > -10 if moving towards -Z)
        stopped = False
        min_z_while_stopped = 999
        for frame in frames:
            speed = frame["vehicle"]["speed_mps"]
            if speed < 0.1:
                stopped = True
                z = frame["vehicle"]["position"]["z"]
                if z < min_z_while_stopped:
                    min_z_while_stopped = z
        
        if stopped and min_z_while_stopped > -5.0: # crosswalk is around 0
            return {"name": "Stop Line Rule", "status": "PASS", "explanation": f"Vehicle stopped successfully at Z={min_z_while_stopped:.2f}"}
        elif stopped:
            return {"name": "Stop Line Rule", "status": "FAIL", "explanation": f"Vehicle stopped but overshot the crosswalk (Z={min_z_while_stopped:.2f})"}
        else:
            return {"name": "Stop Line Rule", "status": "FAIL", "explanation": "Vehicle never came to a complete stop"}

class CollisionRule(Rule):
    def evaluate(self, frames) -> dict:
        for frame in frames:
            vx = frame["vehicle"]["position"]["x"]
            vz = frame["vehicle"]["position"]["z"]
            px = frame["pedestrian"]["position"]["x"]
            pz = frame["pedestrian"]["position"]["z"]
            
            # Simple bounding box overlap logic
            dist_z = abs(vz - pz)
            dist_x = abs(vx - px)
            
            if dist_z < 3.0 and dist_x < 2.0:
                return {"name": "No Collision", "status": "FAIL", "explanation": f"Collision detected at Tick {frame['tick']} (Dist: {dist_z:.2f}m)"}
                
        return {"name": "No Collision", "status": "PASS", "explanation": "Minimum safety margins maintained throughout scenario."}

class DetectionRule(Rule):
    def evaluate(self, frames) -> dict:
        max_detection_dist = 0
        for frame in frames:
            if frame["perception"]["detected"]:
                vz = frame["vehicle"]["position"]["z"]
                pz = frame["pedestrian"]["position"]["z"]
                dist = abs(vz - pz)
                if dist > max_detection_dist:
                    max_detection_dist = dist
                    
        if max_detection_dist >= 15.0:
            return {"name": "Detection Threshold", "status": "PASS", "explanation": f"Target acquired at safe distance ({max_detection_dist:.2f}m >= 15.0m)"}
        elif max_detection_dist > 0:
            return {"name": "Detection Threshold", "status": "FAIL", "explanation": f"Late detection ({max_detection_dist:.2f}m < 15.0m)"}
        else:
            return {"name": "Detection Threshold", "status": "FAIL", "explanation": "Target was never detected"}

class VerificationEngine:
    def __init__(self):
        self.rules = [
            StopLineRule(),
            CollisionRule(),
            DetectionRule()
        ]
        
    def run_verification(self, fdr):
        if not fdr.frames:
            return []
            
        results = []
        for rule in self.rules:
            res = rule.evaluate(fdr.frames)
            res["timestamp"] = fdr.frames[-1]["timestamp_real"] # log at end time
            results.append(res)
            
        return results
