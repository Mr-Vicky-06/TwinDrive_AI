import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky, OrbitControls } from '@react-three/drei';
import { Suspense } from 'react';
import { VehicleModel } from './scene/VehicleModel';
import { PedestrianModel } from './scene/PedestrianModel';
import { Environment } from './scene/Environment';
import { DirectorCamera } from './scene/DirectorCamera';
import { useSimulationStore, pushTwinState } from './store/useSimulationStore';
import './index.css';
import { useEffect } from 'react';

function CameraExposer() {
  const { camera } = useThree();
  useEffect(() => {
    (window as any).camera = camera;
  }, [camera]);
  return null;
}

function SimulationOrchestrator() {
  useFrame(() => {
    pushTwinState();
    
    // Director Camera Logic
    const state = useSimulationStore.getState();
    if (state.status === 'STOPPED' && state.cameraMode !== 'VERIFICATION') {
      state.setCameraMode('VERIFICATION');
    } else if (state.vehicleAccelerationMps2 < 0 && state.vehicleSpeedMps > 0 && state.cameraMode !== 'BRAKING' && state.cameraMode !== 'VERIFICATION') {
      state.setCameraMode('BRAKING');
    } else if (state.pedestrianDetected && state.vehicleAccelerationMps2 >= 0 && state.cameraMode === 'APPROACH') {
      state.setCameraMode('DETECTION');
    }

    // Timeline Logic
    let newStage = state.timelineStage;
    if (state.status === 'STOPPED') newStage = 'VERIFICATION';
    else if (state.vehicleSpeedMps === 0 && state.pedestrianDetected) newStage = 'STOPPED';
    else if (state.vehicleAccelerationMps2 < 0) newStage = 'BRAKING';
    else if (state.pedestrianDetected) newStage = 'DETECTION';
    else if (state.pedestrianAnimation === 'WALKING') newStage = 'PEDESTRIAN_APPEARS';
    else if (state.vehiclePosition.x > -80) newStage = 'SCHOOL_ZONE';
    else newStage = 'APPROACH';

    if (newStage !== state.timelineStage) {
      if (newStage === 'VERIFICATION') {
        soundEngine.playChime(state.safetyScore === 100);
      }
      state.setTimelineStage(newStage);
    }
  });
  return null;
}

import { soundEngine } from './scene/SoundEngine';

function App() {
  const status = useSimulationStore((state) => state.status);
  const setStatus = useSimulationStore((state) => state.setStatus);
  const resetSimulation = useSimulationStore((state) => state.resetSimulation);
  const speedMps = useSimulationStore((state) => state.vehicleSpeedMps);
  const speedKmh = (speedMps * 3.6).toFixed(1);
  const isDetected = useSimulationStore((state) => state.pedestrianDetected);
  const vrResults = useSimulationStore((state) => state.verificationResults);

  const handleStart = () => {
    soundEngine.init();
    if (status === 'IDLE' || status === 'STOPPED') {
      if (status === 'STOPPED') resetSimulation();
      useSimulationStore.getState().setVehicleState(6.0, 0, useSimulationStore.getState().vehiclePosition);
      setStatus('RUNNING');
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex' }}>
      {/* 3D Viewport - 60% Width */}
      <div style={{ width: '60%', height: '100%', position: 'relative' }}>
        <Canvas shadows camera={{ position: [0, 80, 0], fov: 45 }}>
          <CameraExposer />
          <OrbitControls />
          
          <color attach="background" args={['#87CEEB']} />
          <Sky distance={450000} sunPosition={[10, 20, 20]} inclination={0.1} azimuth={0.25} />
          
          <ambientLight intensity={0.4} />
          <directionalLight 
            position={[50, 50, 20]} 
            intensity={1.5} 
            castShadow 
            shadow-mapSize-width={2048} 
            shadow-mapSize-height={2048}
            shadow-camera-far={150}
            shadow-camera-left={-50}
            shadow-camera-right={50}
            shadow-camera-top={50}
            shadow-camera-bottom={-50}
          />
          <hemisphereLight skyColor="#87CEEB" groundColor="#4ade80" intensity={0.3} />
          
          <Suspense fallback={null}>
            <SimulationOrchestrator />
            <Environment />
            <VehicleModel />
            <PedestrianModel />
          </Suspense>
        </Canvas>
      </div>

      {/* Dashboard Viewport - 40% Width */}
      <div style={{ width: '40%', height: '100%', backgroundColor: '#0f172a', padding: '30px', boxSizing: 'border-box', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: status === 'RUNNING' ? '#22c55e' : (status === 'STOPPED' ? '#ef4444' : '#38bdf8'), marginRight: '10px', boxShadow: status === 'RUNNING' ? '0 0 10px #22c55e' : 'none' }}></div>
          <h2 style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.5px' }}>TwinDrive AI Prototype</h2>
        </div>

        <div className="glass-panel" style={{ marginBottom: '25px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Simulation Control</h3>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: status === 'RUNNING' ? '#22c55e' : (status === 'STOPPED' ? '#ef4444' : '#38bdf8'), backgroundColor: 'rgba(255,255,255,0.05)', padding: '4px 8px', borderRadius: '4px' }}>
              {status}
            </span>
          </div>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              className="btn btn-primary"
              onClick={handleStart}
              disabled={status === 'RUNNING'}
              style={{ flex: 1 }}
            >
              {status === 'STOPPED' ? 'RESTART SCENARIO' : 'START SCENARIO'}
            </button>
            <button 
              className="btn btn-danger"
              onClick={resetSimulation}
              style={{ flex: '0 0 auto' }}
            >
              RESET
            </button>
          </div>
        </div>

        <div className="metric-grid" style={{ marginBottom: '25px' }}>
          <div className="metric-card">
            <div className="metric-label">Vehicle Speed</div>
            <div className="metric-value">{speedKmh} <span style={{fontSize: '14px', color: '#94a3b8'}}>km/h</span></div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Perception AI</div>
            <div className="metric-value" style={{ color: isDetected ? '#22c55e' : '#94a3b8', fontSize: '18px', marginTop: '6px' }}>
              {isDetected ? 'DETECTED' : 'CLEAR'}
            </div>
          </div>
        </div>

        <div className="glass-panel" style={{ marginBottom: '25px' }}>
          <h3 style={{ margin: 0, fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '20px' }}>Scenario Timeline</h3>
          <div className="timeline-container">
            {[
              { id: 'APPROACH', label: 'Approach' },
              { id: 'SCHOOL_ZONE', label: 'School Zone' },
              { id: 'PEDESTRIAN_APPEARS', label: 'Pedestrian Appears' },
              { id: 'DETECTION', label: 'Detection' },
              { id: 'BRAKING', label: 'Braking' },
              { id: 'STOPPED', label: 'Stopped' },
              { id: 'VERIFICATION', label: 'Verification' }
            ].map((stage, index, arr) => {
              const currentStageIndex = arr.findIndex(s => s.id === useSimulationStore.getState().timelineStage);
              let stepClass = '';
              if (index < currentStageIndex) stepClass = 'complete';
              else if (index === currentStageIndex) stepClass = 'active';
              
              return (
                <div key={stage.id} className={`timeline-step ${stepClass}`} style={index === arr.length - 1 ? { paddingBottom: 0 } : {}}>
                  {stage.label}
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel" style={{ marginBottom: '25px' }}>
          <h3 style={{ margin: 0, fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '15px' }}>Verification Rules (VR)</h3>
          {vrResults.length === 0 ? (
            <p style={{ color: '#64748b', fontStyle: 'italic', margin: 0, fontSize: '13px' }}>Waiting for verification payload from Digital Twin backend...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {vrResults.map((vr, i) => (
                <div key={vr.id} className="verification-log" style={{ animationDelay: `${i * 0.1}s`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', backgroundColor: 'rgba(15, 23, 42, 0.8)', borderRadius: '6px', borderLeft: `3px solid ${vr.pass ? '#22c55e' : '#ef4444'}` }}>
                  <span style={{ fontSize: '13px' }}><strong style={{ color: '#cbd5e1' }}>{vr.id}</strong> <span style={{ color: '#94a3b8' }}>- {vr.name}</span></span>
                  <span style={{ fontSize: '11px', fontWeight: 'bold', color: vr.pass ? '#22c55e' : '#ef4444', backgroundColor: vr.pass ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', padding: '4px 8px', borderRadius: '4px' }}>
                    {vr.pass ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {status === 'STOPPED' && (
          <div className="verification-log" style={{ padding: '25px', backgroundColor: 'rgba(15, 23, 42, 0.9)', border: `1px solid ${useSimulationStore.getState().safetyScore === 100 ? '#22c55e' : '#ef4444'}`, borderRadius: '12px', boxShadow: `0 0 20px ${useSimulationStore.getState().safetyScore === 100 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)'}` }}>
            <h3 style={{ margin: '0 0 20px 0', fontSize: '16px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
              Scenario Report
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Safety Score</div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: useSimulationStore.getState().safetyScore === 100 ? '#22c55e' : '#ef4444' }}>{useSimulationStore.getState().safetyScore}<span style={{fontSize: '14px', color: '#64748b'}}>/100</span></div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Risk Score</div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: useSimulationStore.getState().riskScore > 20 ? '#ef4444' : '#f59e0b' }}>{useSimulationStore.getState().riskScore}<span style={{fontSize: '14px', color: '#64748b'}}>/100</span></div>
              </div>
            </div>
            
            <div style={{ padding: '12px 15px', backgroundColor: useSimulationStore.getState().safetyScore === 100 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0' }}>Validation Decision:</span>
              <span style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '1px', color: useSimulationStore.getState().safetyScore === 100 ? '#22c55e' : '#ef4444' }}>
                {useSimulationStore.getState().safetyScore === 100 ? 'CERTIFIED SAFE' : 'UNSAFE'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;