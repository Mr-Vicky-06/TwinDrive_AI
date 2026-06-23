import { create } from 'zustand';

interface Vector3 { x: number; y: number; z: number; }

export interface SimulationState {
  engineState: string;
  engineMode: string;
  vehicleSpeedMps: number;
  vehiclePosition: Vector3;
  steeringAngleRad: number;
  brakePct: number;
  throttlePct: number;
  brakeLights: boolean;
  pedestrianAnimation: 'idle' | 'walk';
  pedestrianPosition: Vector3;
  pedestrianDetected: boolean;
  metrics: any;
  
  connect: () => void;
  sendCommand: (cmd: string, payload?: any) => void;
}

const INITIAL_VEHICLE_POS = { x: -3.5, y: 0.0, z: 60 }; 
const INITIAL_PEDESTRIAN_POS = { x: -12, y: 0.2, z: -10 }; 

let ws: WebSocket | null = null;

export const useSimulationStore = create<SimulationState>((set) => ({
  engineState: 'IDLE',
  engineMode: 'SIMULATION',
  vehicleSpeedMps: 0,
  vehiclePosition: INITIAL_VEHICLE_POS,
  steeringAngleRad: 0.0,
  brakePct: 0.0,
  throttlePct: 0.0,
  brakeLights: false,
  pedestrianAnimation: 'idle',
  pedestrianPosition: INITIAL_PEDESTRIAN_POS,
  pedestrianDetected: false,
  metrics: null,

  connect: () => {
    ws = new WebSocket('ws://localhost:8001/ws/twin');
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      set({
        engineState: data.state,
        engineMode: data.engine_mode || 'SIMULATION',
        vehiclePosition: data.vehicle.position,
        vehicleSpeedMps: data.vehicle.speed_mps,
        steeringAngleRad: data.vehicle.steering_angle_rad || 0.0,
        brakePct: data.vehicle.brake_pct || 0.0,
        throttlePct: data.vehicle.throttle_pct || 0.0,
        brakeLights: data.vehicle.brake_lights || false,
        pedestrianPosition: data.pedestrian.position,
        pedestrianAnimation: data.pedestrian.anim,
        pedestrianDetected: data.perception.detected,
        metrics: data.metrics,
      });
    };
    ws.onclose = () => {
      setTimeout(useSimulationStore.getState().connect, 1000);
    };
  },

  sendCommand: (cmd: string, payload: any = {}) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ command: cmd, ...payload }));
    }
  }
}));

useSimulationStore.getState().connect();
