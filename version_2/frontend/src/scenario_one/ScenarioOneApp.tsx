import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useFBX, useAnimations, Loader } from '@react-three/drei';
import React, { Suspense, useMemo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

function AssetNode({ url, scale = 1, position = [0, 0, 0], rotation = [0, 0, 0] }: any) {
  const { scene } = useGLTF(url);
  const clonedScene = useMemo(() => {
    const clone = scene.clone();
    if (url.includes('school_building')) {
      clone.traverse((node: any) => { if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; } });
    }
    return clone;
  }, [scene, url]);
  return <primitive object={clonedScene} scale={scale} position={position} rotation={rotation} />;
}

function SimpleCamera() {
  const { camera } = useThree();
  const vehiclePosition = useSimulationStore(state => state.vehiclePosition);
  
  useFrame(() => {
    const idealPosition = new THREE.Vector3(vehiclePosition.x, vehiclePosition.y + 4.0, vehiclePosition.z + 15.0);
    camera.position.lerp(idealPosition, 0.1);
    camera.lookAt(new THREE.Vector3(vehiclePosition.x, vehiclePosition.y + 1.5, vehiclePosition.z - 5.0));
  });
  return null;
}

function VehicleController() {
  const { scene } = useGLTF('./models/scenario_one/tesla_p100d.glb');
  const vehiclePosition = useSimulationStore(state => state.vehiclePosition);
  const groupRef = useRef<THREE.Group>(null);
  
  useEffect(() => {
    scene.traverse((child: any) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
  }, [scene]);

  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.position.lerp(new THREE.Vector3(vehiclePosition.x, vehiclePosition.y, vehiclePosition.z), 0.2);
    }
  });

  return (
    <group ref={groupRef} rotation={[0, 0, 0]}>
      <primitive object={scene} scale={[1, 1, 1]} />
    </group>
  );
}

function PedestrianDummy() {
  const pos = useSimulationStore(state => state.pedestrianPosition);
  const currentAnim = useSimulationStore(state => state.pedestrianAnimation);
  
  const idleFbx = useFBX('./models/scenario_one/idle.fbx');
  const walkFbx = useFBX('./models/scenario_one/walk.fbx');
  const groupRef = useRef<THREE.Group>(null);
  
  const animations = useMemo(() => {
    if (idleFbx.animations.length > 0) idleFbx.animations[0].name = 'idle';
    if (walkFbx.animations.length > 0) walkFbx.animations[0].name = 'walk';
    return [idleFbx.animations[0], walkFbx.animations[0]].filter(Boolean);
  }, [idleFbx, walkFbx]);

  const { actions } = useAnimations(animations, walkFbx);

  useEffect(() => {
    if (actions && actions[currentAnim]) {
      Object.values(actions).forEach(action => action?.stop());
      actions[currentAnim].reset().play();
    }
  }, [currentAnim, actions]);

  useFrame(() => {
    if (groupRef.current) groupRef.current.position.lerp(new THREE.Vector3(pos.x, pos.y, pos.z), 0.2);
  });

  return (
    <group ref={groupRef} rotation={[0, Math.PI / 2, 0]} scale={0.01}>
      <primitive object={walkFbx} />
    </group>
  );
}

function SceneLayout() {
  const SIDEWALK_X_LEFT = -12;
  const SIDEWALK_X_RIGHT = 12;

  return (
    <group>
      <AssetNode url="./models/scenario_one/road.glb" scale={1} position={[0, 0, 0]} />
      <AssetNode url="./models/scenario_one/school_building.glb" scale={1} position={[25, 0, -20]} rotation={[0, -Math.PI / 2, 0]} />
      <AssetNode url="./models/scenario_one/bus_stop.glb" scale={1} position={[SIDEWALK_X_LEFT, 0, -10]} rotation={[0, 0, 0]} />
      <AssetNode url="./models/scenario_one/school_zone_sign.glb" scale={0.23} position={[SIDEWALK_X_RIGHT, 1.0, 10]} rotation={[0, -Math.PI / 2, 0]} />

      {Array.from({ length: 10 }).map((_, i) => {
        const zPos = 50 - i * 15;
        const nearSchool = zPos <= 0 && zPos >= -40;
        return (
          <group key={`prop-${i}`}>
            <AssetNode url="./models/scenario_one/tree.glb" scale={12.5} position={[SIDEWALK_X_LEFT - 3, 0, zPos]} rotation={[0, Math.random() * Math.PI, 0]} />
            {!nearSchool && <AssetNode url="./models/scenario_one/tree.glb" scale={12.5} position={[SIDEWALK_X_RIGHT + 3, 0, zPos + 5]} rotation={[0, Math.random() * Math.PI, 0]} />}
            {i % 2 === 0 && !nearSchool && <AssetNode url="./models/scenario_one/street_light.glb" scale={0.018} position={[SIDEWALK_X_RIGHT + 1, 0, zPos]} rotation={[0, Math.PI, 0]} />}
            {i % 2 === 1 && <AssetNode url="./models/scenario_one/street_light.glb" scale={0.018} position={[SIDEWALK_X_LEFT - 1, 0, zPos]} rotation={[0, 0, 0]} />}
          </group>
        );
      })}
      <VehicleController />
      <PedestrianDummy />
    </group>
  );
}

function SimpleDashboard() {
  const engineState = useSimulationStore(state => state.engineState);
  const engineMode = useSimulationStore(state => state.engineMode);
  const speed = useSimulationStore(state => state.vehicleSpeedMps);
  const sendCommand = useSimulationStore(state => state.sendCommand);
  const metrics = useSimulationStore(state => state.metrics);

  const [modeWarning, setModeWarning] = useState<string | null>(null);

  const handleModeSwitch = (mode: string) => {
    if (engineState !== 'IDLE') {
      setModeWarning('Engine must be reset to IDLE to switch modes.');
      setTimeout(() => setModeWarning(null), 3000);
      return;
    }
    sendCommand('SET_MODE', { mode });
  };

  const speedKmh = (speed * 3.6).toFixed(1);
  const isComplete = ['SCENARIO_COMPLETED', 'SAFE_TO_PROCEED'].includes(engineState);

  return (
    <div style={{
      width: '380px',
      height: '100vh',
      backgroundColor: '#0b1120',
      borderLeft: '1px solid #1e293b',
      padding: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: '24px',
      boxShadow: '-10px 0 25px rgba(0,0,0,0.5)',
      color: '#f8fafc',
      fontFamily: "'Inter', sans-serif"
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #1e293b', paddingBottom: '16px' }}>
        <div style={{ width: '8px', height: '24px', backgroundColor: '#38bdf8', borderRadius: '4px', boxShadow: '0 0 10px #38bdf8' }}></div>
        <h2 style={{ fontSize: '20px', fontWeight: 'bold', margin: 0, letterSpacing: '1px' }}>TWINDRIVE <span style={{ color: '#94a3b8', fontWeight: 'normal' }}>PRO</span></h2>
      </div>

      {/* Engine Mode Panel */}
      <div style={{ background: '#111827', borderRadius: '8px', padding: '12px', border: '1px solid #334155' }}>
        <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
          <span>Engine Mode</span>
          {modeWarning && <span style={{ color: '#ef4444', fontSize: '10px' }}>{modeWarning}</span>}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={() => handleModeSwitch('SIMULATION')}
            style={{
              flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px', transition: 'all 0.2s',
              background: engineMode === 'SIMULATION' ? 'rgba(56, 189, 248, 0.1)' : '#1e293b',
              color: engineMode === 'SIMULATION' ? '#38bdf8' : '#94a3b8',
              borderColor: engineMode === 'SIMULATION' ? '#38bdf8' : '#334155'
            }}
          >
            SIMULATION
          </button>
          <button 
            onClick={() => handleModeSwitch('PLAYBACK')}
            style={{
              flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px', transition: 'all 0.2s',
              background: engineMode === 'PLAYBACK' ? 'rgba(16, 185, 129, 0.1)' : '#1e293b',
              color: engineMode === 'PLAYBACK' ? '#10b981' : '#94a3b8',
              borderColor: engineMode === 'PLAYBACK' ? '#10b981' : '#334155'
            }}
          >
            FDR PLAYBACK
          </button>
        </div>
      </div>

      {/* Main Status Panel */}
      <div style={{
        background: 'linear-gradient(145deg, #111827, #0f172a)',
        borderRadius: '12px',
        padding: '20px',
        border: '1px solid #334155',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 4px 6px rgba(0,0,0,0.3)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Decorative background glow */}
        <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '100px', height: '100px', background: isComplete ? '#10b981' : '#38bdf8', filter: 'blur(50px)', opacity: 0.2 }}></div>

        <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1.5px', color: '#64748b', marginBottom: '8px' }}>System Status</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: isComplete ? '#10b981' : '#38bdf8', boxShadow: `0 0 8px ${isComplete ? '#10b981' : '#38bdf8'}` }}></div>
          <div style={{ fontSize: '14px', fontWeight: '500', color: isComplete ? '#10b981' : '#e2e8f0', letterSpacing: '0.5px' }}>{engineState.replace(/_/g, ' ')}</div>
        </div>

        <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1.5px', color: '#64748b', marginBottom: '4px' }}>Current Speed</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
          <div style={{ fontSize: '48px', fontWeight: '800', fontFamily: 'monospace', color: '#f8fafc', textShadow: '0 2px 10px rgba(255,255,255,0.1)' }}>{speedKmh}</div>
          <div style={{ fontSize: '16px', color: '#94a3b8', fontWeight: '600' }}>km/h</div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <button 
          onClick={() => sendCommand('START_SCENARIO')} 
          disabled={engineState !== 'IDLE' && !isComplete}
          style={{
            background: engineState !== 'IDLE' && !isComplete ? '#1e293b' : 'linear-gradient(to bottom, #0284c7, #0369a1)',
            color: engineState !== 'IDLE' && !isComplete ? '#64748b' : '#ffffff',
            border: engineState !== 'IDLE' && !isComplete ? '1px solid #334155' : '1px solid #0ea5e9',
            padding: '14px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 'bold',
            letterSpacing: '1px',
            cursor: engineState !== 'IDLE' && !isComplete ? 'not-allowed' : 'pointer',
            boxShadow: engineState !== 'IDLE' && !isComplete ? 'none' : '0 4px 12px rgba(2, 132, 199, 0.4)',
            transition: 'all 0.2s',
            textTransform: 'uppercase'
          }}
        >
          Initialize Run
        </button>
        <button 
          onClick={() => sendCommand('RESET')}
          style={{
            background: 'linear-gradient(to bottom, #1e293b, #0f172a)',
            color: '#cbd5e1',
            border: '1px solid #334155',
            padding: '14px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 'bold',
            letterSpacing: '1px',
            cursor: 'pointer',
            transition: 'all 0.2s',
            textTransform: 'uppercase'
          }}
        >
          Reset Scene
        </button>
      </div>

      {/* Analytics Panel */}
      <div style={{
        background: 'linear-gradient(145deg, #111827, #0f172a)',
        borderRadius: '12px',
        padding: '20px',
        border: '1px solid #334155',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 4px 6px rgba(0,0,0,0.3)',
        flexGrow: 1,
        opacity: (isComplete && metrics) ? 1 : 0.4,
        pointerEvents: (isComplete && metrics) ? 'auto' : 'none',
        transition: 'opacity 0.5s ease',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1.5px', color: '#64748b', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Post-Run Analytics</span>
          {(isComplete && metrics) && (
            <span style={{ color: '#10b981', fontSize: '10px', background: 'rgba(16, 185, 129, 0.1)', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>DATA READY</span>
          )}
        </div>
        
        {metrics ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px' }}>
              <span style={{ color: '#94a3b8' }}>Braking Distance</span>
              <span style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '14px' }}>{metrics.braking_distance_m?.toFixed(2)} m</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px' }}>
              <span style={{ color: '#94a3b8' }}>Reaction Time</span>
              <span style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '14px' }}>{metrics.reaction_time_s?.toFixed(2)} s</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px' }}>
              <span style={{ color: '#94a3b8' }}>Clearance Margin</span>
              <span style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '14px' }}>{metrics.clearance_distance_m?.toFixed(2)} m</span>
            </div>
            
            <div style={{ margin: '12px 0 4px 0', height: '1px', background: 'linear-gradient(90deg, transparent, #334155, transparent)' }}></div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#94a3b8' }}>Safety Score</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '60px', height: '4px', background: '#334155', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${metrics.safety_score}%`, height: '100%', background: metrics.safety_score > 90 ? '#10b981' : '#f59e0b' }}></div>
                </div>
                <span style={{ color: metrics.safety_score > 90 ? '#10b981' : '#f59e0b', fontWeight: 'bold', fontFamily: 'monospace', width: '35px', textAlign: 'right' }}>{metrics.safety_score?.toFixed(0)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#94a3b8' }}>Comfort Score</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '60px', height: '4px', background: '#334155', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${metrics.comfort_score}%`, height: '100%', background: metrics.comfort_score > 90 ? '#10b981' : '#f59e0b' }}></div>
                </div>
                <span style={{ color: metrics.comfort_score > 90 ? '#10b981' : '#f59e0b', fontWeight: 'bold', fontFamily: 'monospace', width: '35px', textAlign: 'right' }}>{metrics.comfort_score?.toFixed(0)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
              <span style={{ color: '#e2e8f0', fontWeight: '600' }}>Overall Score</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '80px', height: '6px', background: '#334155', borderRadius: '3px', overflow: 'hidden', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.5)' }}>
                  <div style={{ width: `${metrics.scenario_score}%`, height: '100%', background: 'linear-gradient(90deg, #0ea5e9, #38bdf8)', boxShadow: '0 0 10px rgba(56, 189, 248, 0.5)' }}></div>
                </div>
                <span style={{ color: '#38bdf8', fontWeight: '900', fontSize: '16px', fontFamily: 'monospace', width: '40px', textAlign: 'right', textShadow: '0 0 10px rgba(56, 189, 248, 0.4)' }}>{metrics.scenario_score?.toFixed(0)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '12px', textAlign: 'center', padding: '0 20px', fontStyle: 'italic' }}>
            Analytics module standing by.<br/>Data will populate after run completes.
          </div>
        )}
      </div>
    </div>
  );
}

export default function ScenarioOneApp() {
  return (
    <div className="dashboard-container">
      <div className="viewport-3d">
        <Canvas shadows camera={{ position: [0, 15, 45], fov: 45 }}>
          <color attach="background" args={['#87CEEB']} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[50, 100, 50]} intensity={1.5} castShadow />
          <Suspense fallback={null}><SceneLayout /></Suspense>
          <SimpleCamera />
        </Canvas>
        <Loader />
      </div>
      <SimpleDashboard />
    </div>
  );
}
