# TwinDrive AI: Digital Twin Platform

TwinDrive AI is a next-generation Digital Twin simulation platform designed for advanced autonomous vehicle testing and validation.

## Version 2

Version 2 evolves TwinDrive AI from a scripted, static scenario simulator into an intelligent, dynamic autonomous driving stack. It maintains full backward compatibility with Version 1 via a modular Provider architecture.

### Current Progress

#### Phase 1: Real Data Integration (Completed)
- **FDR Parser Module**: Robustly parses, validates, and structurally casts CSV telemetry data.
- **Playback Engine**: A decoupled, deterministic frame-synchronization subsystem that accurately replays real-world telemetry using continuous delta-time processing.
- **Modular Provider Architecture**: Introduced a `BaseDataProvider` interface. The engine core seamlessly transitions between `SimulationProvider` and `PlaybackProvider` dynamically.
- **Enhanced Telemetry Schema**: Extended the WebSocket payload with comprehensive data fields including `steering_angle_rad`, `brake_pct`, `throttle_pct`, and extensive `metrics`.

#### Phase 2: Enhanced Vehicle Intelligence (In Progress)
- Transitioning from coordinate-based triggers to dynamic **Time-To-Collision (TTC)** physics.
- **Perception System**: Dynamic tracking of object distance, relative velocity, and TTC.
- **Trajectory Planner**: Implementation of Adaptive Cruise Control (ACC) and configurable Automatic Emergency Braking (AEB).

## Getting Started

### Prerequisites
- Node.js (for frontend)
- Python 3.10+ (for backend)
- Uvicorn & FastAPI

### Running the Platform
Simply execute the provided batch script to launch both the backend Python engine and the React/Electron frontend dashboard simultaneously:

```bash
run_version_2.bat
```

## Architecture
- **Backend**: Python (FastAPI/WebSockets) handling kinematics, simulation logic, data provision, and state machines.
- **Frontend**: React (Vite) + Three.js (@react-three/fiber) inside Electron, rendering a 3D visualization alongside real-time metrics dashboards.
