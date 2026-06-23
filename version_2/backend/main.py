from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import uvicorn
import asyncio
import time
import math
import json

from providers import SimulationProvider, PlaybackProvider
from models import TelemetryPayload

app = FastAPI(title="TwinDrive AI Backend Engine")

class SimulationEngine:
    def __init__(self):
        self.clients = []
        self._running = False
        self._task = None
        self.engine_mode = "SIMULATION" # SIMULATION, PLAYBACK
        
        self.providers = {
            "SIMULATION": SimulationProvider(),
            "PLAYBACK": PlaybackProvider("fdr_export.csv")
        }
        
        self.tick = 0
        self.provider = self.providers[self.engine_mode]
        self.reset()

    def set_mode(self, mode: str) -> bool:
        if self.provider.get_telemetry(0).state != "IDLE":
            print(f"Cannot switch mode to {mode} while engine is not IDLE.")
            return False
            
        if mode not in self.providers:
            print(f"Invalid mode: {mode}")
            return False
            
        if mode == "PLAYBACK" and getattr(self.providers[mode], 'engine', None) is None:
            print("Cannot switch to PLAYBACK mode. No FDR data loaded.")
            return False
            
        self.engine_mode = mode
        self.provider = self.providers[self.engine_mode]
        self.reset()
        return True

    def reset(self):
        self.tick = 0
        self.provider.reset()

    def start_scenario(self):
        self.reset()
        self.provider.start_scenario()
            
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
        is_active = self.provider.update(dt)
        if not is_active:
            self._running = False

    async def broadcast_state(self):
        telemetry = self.provider.get_telemetry(self.tick)
        if not telemetry:
            return
            
        # Serialize the Pydantic model directly to dict
        # then rename top-level keys to match frontend if needed,
        # but the schema already matches the expected output closely!
        state_dict = telemetry.model_dump()
        
        # Flatten engine_mode so frontend doesn't need to look in metadata
        # (Alternatively, we could update frontend, but let's keep frontend unchanged)
        state_dict["engine_mode"] = state_dict["metadata"]["engine_mode"]
        # Convert state object to the format frontend is parsing:
        # e.g. state_dict["vehicle"]["speed_mps"] is natively handled by model_dump()
        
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
            elif msg.get("command") == "SET_MODE":
                new_mode = msg.get("mode")
                success = engine.set_mode(new_mode)
                if not success:
                    # Notify frontend about failure (optional, but engine state will naturally not change mode)
                    pass
                await engine.broadcast_state()
    except WebSocketDisconnect:
        if websocket in engine.clients:
            engine.clients.remove(websocket)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
