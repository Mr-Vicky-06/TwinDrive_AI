import { create } from 'zustand';

interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface SimulationState {
  // Backend State Machine
  engineState: string;
  tick: number;
  
  // Vehicle Kinematics
  vehicleSpeedMps: number;
  vehicleAccelerationMps2: number;
  vehiclePosition: Vector3;
  vehicleHeadingRad: number;
  
  // Pedestrian State
  pedestrianAnimation: 'idle' | 'walk';
  pedestrianPosition: Vector3;
  
  // Perception
  pedestrianDetected: boolean;
  
  // Advanced Telemetry (Driven exactly by backend math)
  telemetry: {
    wheel_rotation_rad: number;
    steering_angle_rad: number;
    chassis_pitch_rad: number;
    chassis_roll_rad: number;
    suspension_compression_front: number;
    suspension_compression_rear: number;
    brake_lights_active: boolean;
    headlights_active: boolean;
    vehicle_yaw_rate: number;
    distance_travelled: number;
    odometer: number;
    wheel_speed: number;
    throttle_percentage: number;
    brake_percentage: number;
  };

  // Metrics (Live from Python)
  metrics: {
    speed_kmh: number;
    acceleration_g: number;
    braking_distance_m: number;
    braking_time_s: number;
    reaction_time_s: number;
    detection_distance_m: number;
    ttc_s: number;
    clearance_distance_m: number;
    remaining_stopping_distance_m: number;
    risk_score: number;
    safety_score: number;
    comfort_score: number;
    scenario_score: number;
    verification_status: string;
  };

  // Extended State
  replayState: {
    is_replaying: boolean;
    is_paused: boolean;
    current_frame: number;
    total_frames: number;
    playback_speed: number;
  };
  analyticsReport: any;
  verificationReport: any[];

  // Cinematic Presentation Layer
  cameraMode: 'APPROACH' | 'DETECTION' | 'BRAKING' | 'VERIFICATION' | 'CROSSING' | 'RESUMING';
  setCameraMode: (mode: 'APPROACH' | 'DETECTION' | 'BRAKING' | 'VERIFICATION' | 'CROSSING' | 'RESUMING') => void;
  
  // Store Update from Backend
  ingestBackendState: (data: any) => void;
  connect: () => void;
  sendCommand: (cmd: string, payload?: any) => void;
}

const INITIAL_VEHICLE_POS = { x: -3.5, y: 0.0, z: 60 }; 
const INITIAL_PEDESTRIAN_POS = { x: -12, y: 0.2, z: -10 }; 

let ws: WebSocket | null = null;

export const useSimulationStore = create<SimulationState>((set) => ({
  engineState: 'IDLE',
  tick: 0,
  
  vehicleSpeedMps: 0,
  vehicleAccelerationMps2: 0,
  vehiclePosition: INITIAL_VEHICLE_POS,
  vehicleHeadingRad: 0,
  
  pedestrianAnimation: 'idle',
  pedestrianPosition: INITIAL_PEDESTRIAN_POS,
  pedestrianDetected: false,

  telemetry: {
    wheel_rotation_rad: 0,
    steering_angle_rad: 0,
    chassis_pitch_rad: 0,
    chassis_roll_rad: 0,
    suspension_compression_front: 0,
    suspension_compression_rear: 0,
    brake_lights_active: false,
    headlights_active: true,
    vehicle_yaw_rate: 0,
    distance_travelled: 0,
    odometer: 12450.0,
    wheel_speed: 0,
    throttle_percentage: 0,
    brake_percentage: 0,
  },
  
  metrics: {
    speed_kmh: 0,
    acceleration_g: 0,
    braking_distance_m: 0,
    braking_time_s: 0,
    reaction_time_s: 0,
    detection_distance_m: 0,
    ttc_s: 0,
    clearance_distance_m: 0,
    remaining_stopping_distance_m: 0,
    risk_score: 0,
    safety_score: 100,
    comfort_score: 100,
    scenario_score: 100,
    verification_status: 'PENDING'
  },

  replayState: {
    is_replaying: false,
    is_paused: false,
    current_frame: 0,
    total_frames: 0,
    playback_speed: 1.0
  },
  analyticsReport: {},
  verificationReport: [],

  cameraMode: 'APPROACH',
  setCameraMode: (mode) => set({ cameraMode: mode }),
  
  ingestBackendState: (data) => {
    set({
      engineState: data.state,
      tick: data.tick,
      vehiclePosition: data.vehicle.position,
      vehicleSpeedMps: data.vehicle.speed_mps,
      vehicleAccelerationMps2: data.vehicle.acceleration_mps2,
      vehicleHeadingRad: data.vehicle.heading_rad,
      pedestrianPosition: data.pedestrian.position,
      pedestrianAnimation: data.pedestrian.anim,
      pedestrianDetected: data.perception.detected,
      telemetry: data.telemetry,
      metrics: data.metrics,
      replayState: data.replay || { is_replaying: false, is_paused: false, current_frame: 0, total_frames: 0, playback_speed: 1.0 },
      analyticsReport: data.analytics_report || {},
      verificationReport: data.verification_report || []
    });
  },

  connect: () => {
    ws = new WebSocket('ws://localhost:8000/ws/twin');
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      useSimulationStore.getState().ingestBackendState(data);
    };
    ws.onclose = () => {
      console.log("WebSocket disconnected. Reconnecting in 1s...");
      setTimeout(useSimulationStore.getState().connect, 1000);
    };
  },

  sendCommand: (cmd: string, payload: any = {}) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ command: cmd, ...payload }));
    }
  }
}));

// Auto-connect on load
useSimulationStore.getState().connect();
