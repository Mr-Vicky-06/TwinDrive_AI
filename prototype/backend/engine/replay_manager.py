import time

class ReplayEngine:
    def __init__(self, fdr):
        self.fdr = fdr
        self.is_replaying = False
        self.is_paused = False
        self.current_frame_idx = 0
        self.playback_speed = 1.0  # 0.25, 0.5, 1.0, 2.0
        self.accumulator = 0.0

    def start_replay(self):
        if not self.fdr.frames:
            return False
        self.is_replaying = True
        self.is_paused = False
        self.current_frame_idx = 0
        self.accumulator = 0.0
        return True

    def stop_replay(self):
        self.is_replaying = False
        self.is_paused = False
        self.current_frame_idx = 0

    def pause(self):
        self.is_paused = True

    def play(self):
        self.is_paused = False

    def set_speed(self, speed):
        self.playback_speed = speed

    def scrub(self, frame_idx):
        if not self.fdr.frames:
            return
        self.current_frame_idx = max(0, min(frame_idx, len(self.fdr.frames) - 1))

    def step_forward(self):
        self.scrub(self.current_frame_idx + 1)

    def step_backward(self):
        self.scrub(self.current_frame_idx - 1)

    def update(self, dt):
        if not self.is_replaying or self.is_paused or not self.fdr.frames:
            return

        # At 60 FPS standard
        target_fps = 60.0
        frame_time = 1.0 / target_fps
        
        self.accumulator += dt * self.playback_speed
        
        while self.accumulator >= frame_time:
            self.accumulator -= frame_time
            if self.current_frame_idx < len(self.fdr.frames) - 1:
                self.current_frame_idx += 1
            else:
                self.is_paused = True # Auto-pause at end of playback
                break

    def get_current_frame(self):
        if not self.fdr.frames:
            return None
            
        frame = self.fdr.frames[self.current_frame_idx]
        # Inject replay metadata so frontend knows we are in replay mode
        frame["replay"] = {
            "is_replaying": True,
            "is_paused": self.is_paused,
            "current_frame": self.current_frame_idx,
            "total_frames": len(self.fdr.frames),
            "playback_speed": self.playback_speed
        }
        return frame
