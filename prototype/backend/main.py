from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import uvicorn
import asyncio
import time
import json

from engine.simulation import SimulationEngine
from engine.flight_recorder import FlightDataRecorder
from engine.replay_manager import ReplayEngine
from engine.verification import VerificationEngine
from engine.analytics import AnalyticsEngine

app = FastAPI(title="TwinDrive AI Backend Engine")

class ServerManager:
    def __init__(self):
        self.clients = []
        self._running = False
        self._task = None
        
        # Modular Engines
        self.sim = SimulationEngine()
        self.fdr = FlightDataRecorder()
        self.replay = ReplayEngine(self.fdr)
        self.verification = VerificationEngine()
        self.analytics = AnalyticsEngine()
        
        # Cached Reports
        self.last_analytics_report = {}
        self.last_verification_report = []

    def start_scenario(self):
        self.sim.reset()
        self.replay.stop_replay()
        self.fdr.start_recording()
        
        self.last_analytics_report = {}
        self.last_verification_report = []
        
        self.sim.start_scenario()
        if not self._running:
            self._running = True
            self._task = asyncio.create_task(self.game_loop())

    async def game_loop(self):
        dt = 1.0 / 60.0  # 60 FPS target
        while self._running:
            start_time = time.time()
            
            state_dict = None
            
            if self.replay.is_replaying:
                # REPLAY MODE
                self.replay.update(dt)
                state_dict = self.replay.get_current_frame()
                if not state_dict:
                    self.replay.stop_replay() # Fallback if empty
            else:
                # LIVE SIMULATION MODE
                self.sim.update(dt)
                state_dict = self.sim.get_state_dict()
                
                # Check for scenario completion to trigger analytics
                if self.sim.state == "SCENARIO_COMPLETED" and self.fdr.is_recording:
                    self.fdr.record_frame(state_dict) # Record final frame
                    self.fdr.stop_recording()
                    
                    # Generate engineering reports
                    self.last_analytics_report = self.analytics.generate_report(self.fdr)
                    self.last_verification_report = self.verification.run_verification(self.fdr)
                    
                    # Optionally export data
                    self.fdr.export_json()
                    self.fdr.export_csv()
                    
                elif self.fdr.is_recording:
                    self.fdr.record_frame(state_dict)
            
            if state_dict:
                # Attach latest reports if available
                state_dict["analytics_report"] = self.last_analytics_report
                state_dict["verification_report"] = self.last_verification_report
                await self.broadcast_state(state_dict)
                
            elapsed = time.time() - start_time
            sleep_time = max(0.0, dt - elapsed)
            await asyncio.sleep(sleep_time)

    async def broadcast_state(self, state_dict):
        dead_clients = []
        for client in self.clients:
            try:
                await client.send_json(state_dict)
            except Exception as e:
                dead_clients.append(client)
                
        for client in dead_clients:
            self.clients.remove(client)

server = ServerManager()

@app.websocket("/ws/twin")
async def twin_endpoint(websocket: WebSocket):
    await websocket.accept()
    server.clients.append(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            cmd = msg.get("command")
            
            if cmd == "START_SCENARIO":
                server.start_scenario()
            elif cmd == "RESET":
                server.sim.reset()
                server.replay.stop_replay()
                server.fdr.stop_recording()
                await server.broadcast_state(server.sim.get_state_dict())
            
            # Replay Commands
            elif cmd == "REPLAY_START":
                server.replay.start_replay()
            elif cmd == "REPLAY_STOP":
                server.replay.stop_replay()
            elif cmd == "REPLAY_PAUSE":
                server.replay.pause()
            elif cmd == "REPLAY_PLAY":
                server.replay.play()
            elif cmd == "REPLAY_SCRUB":
                server.replay.scrub(msg.get("frame", 0))
                # Force a broadcast immediately so scrubbing while paused updates UI
                if server.replay.is_paused:
                    frame = server.replay.get_current_frame()
                    if frame:
                        frame["analytics_report"] = server.last_analytics_report
                        frame["verification_report"] = server.last_verification_report
                        await server.broadcast_state(frame)
            elif cmd == "REPLAY_SPEED":
                server.replay.set_speed(msg.get("speed", 1.0))
                
    except WebSocketDisconnect:
        if websocket in server.clients:
            server.clients.remove(websocket)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
