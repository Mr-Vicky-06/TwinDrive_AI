class PlaybackEngine:
    def __init__(self, records: list):
        self.records = records
        self.total_frames = len(records)
        self.current_index = 0
        self.accumulated_time = 0.0
        self.is_finished = self.total_frames == 0

    def reset(self):
        self.current_index = 0
        self.accumulated_time = 0.0
        self.is_finished = self.total_frames == 0

    def advance(self, dt: float):
        if self.is_finished or self.current_index >= self.total_frames - 1:
            self.is_finished = True
            return

        self.accumulated_time += dt
        
        # Advance frames based on real elapsed time from the CSV timestamps
        while self.current_index < self.total_frames - 1:
            current_frame = self.records[self.current_index]
            next_frame = self.records[self.current_index + 1]
            
            time_diff = next_frame["timestamp_real"] - current_frame["timestamp_real"]
            
            if self.accumulated_time >= time_diff:
                self.accumulated_time -= time_diff
                self.current_index += 1
            else:
                break
                
        if self.current_index >= self.total_frames - 1:
            self.is_finished = True

    def get_current_frame(self) -> dict:
        if self.total_frames == 0:
            return None
        return self.records[self.current_index]
