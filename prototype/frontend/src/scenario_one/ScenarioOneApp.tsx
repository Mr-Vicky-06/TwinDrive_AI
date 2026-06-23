import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF, useFBX, useAnimations, Loader } from '@react-three/drei';
import React, { Suspense, useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

// ==========================================
// 3D SCENE COMPONENTS (Driven by Zustand State)
// ==========================================

function AssetNode({ url, scale = 1, position = [0, 0, 0], rotation = [0, 0, 0] }: any) {
  const { scene } = useGLTF(url);
  const clonedScene = useMemo(() => {
    const clone = scene.clone();
    // Explicitly disable shadows on the massive school building to prevent WebGL memory crashes
    if (url.includes('school_building')) {
      clone.traverse((node: any) => {
        if (node.isMesh) {
          node.castShadow = false;
          node.receiveShadow = false;
        }
      });
    }
    return clone;
  }, [scene, url]);
  return <primitive object={clonedScene} scale={scale} position={position} rotation={rotation} />;
}

import { VehicleController } from '../components/vehicle/VehicleController';
import { SimulationCamera } from '../components/vehicle/SimulationCamera';

function PedestrianDummy() {
  const pos = useSimulationStore(state => state.pedestrianPosition);
  const currentAnim = useSimulationStore(state => state.pedestrianAnimation);
  
  const idleFbx = useFBX('/models/scenario_one/idle.fbx');
  const walkFbx = useFBX('/models/scenario_one/walk.fbx');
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

  // Smooth interpolation for pedestrian position
  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.position.lerp(new THREE.Vector3(pos.x, pos.y, pos.z), 0.2);
    }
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
      <AssetNode url="/models/scenario_one/road.glb" scale={1} position={[0, 0, 0]} />
      <AssetNode url="/models/scenario_one/school_building.glb" scale={1} position={[25, 0, -20]} rotation={[0, -Math.PI / 2, 0]} />
      <AssetNode url="/models/scenario_one/bus_stop.glb" scale={1} position={[SIDEWALK_X_LEFT, 0, -10]} rotation={[0, 0, 0]} />
      <AssetNode url="/models/scenario_one/school_zone_sign.glb" scale={0.23} position={[SIDEWALK_X_RIGHT, 1.0, 10]} rotation={[0, -Math.PI / 2, 0]} />

      {Array.from({ length: 10 }).map((_, i) => {
        const zPos = 50 - i * 15;
        const nearSchool = zPos <= 0 && zPos >= -40;
        return (
          <group key={`prop-${i}`}>
            <AssetNode url="/models/scenario_one/tree.glb" scale={12.5} position={[SIDEWALK_X_LEFT - 3, 0, zPos]} rotation={[0, Math.random() * Math.PI, 0]} />
            {!nearSchool && <AssetNode url="/models/scenario_one/tree.glb" scale={12.5} position={[SIDEWALK_X_RIGHT + 3, 0, zPos + 5]} rotation={[0, Math.random() * Math.PI, 0]} />}
            {i % 2 === 0 && !nearSchool && <AssetNode url="/models/scenario_one/street_light.glb" scale={0.018} position={[SIDEWALK_X_RIGHT + 1, 0, zPos]} rotation={[0, Math.PI, 0]} />}
            {i % 2 === 1 && <AssetNode url="/models/scenario_one/street_light.glb" scale={0.018} position={[SIDEWALK_X_LEFT - 1, 0, zPos]} rotation={[0, 0, 0]} />}
          </group>
        );
      })}

      <VehicleController />
      <PedestrianDummy />
    </group>
  );
}

import { Dashboard } from './Dashboard';

// ==========================================
// MAIN APPLICATION ROOT
// ==========================================

export default function ScenarioOneApp() {
  return (
    <div className="dashboard-container">
      {/* 3D Simulation Viewport */}
      <div className="viewport-3d">
        <Canvas shadows camera={{ position: [0, 15, 45], fov: 45 }}>
          <color attach="background" args={['#87CEEB']} />
          <ambientLight intensity={0.6} />
          <directionalLight 
            position={[50, 100, 50]} 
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
          
          <Suspense fallback={null}>
            <SceneLayout />
          </Suspense>

          <SimulationCamera />
        </Canvas>
        <Loader />
      </div>

      {/* Automotive HMI Dashboard */}
      <Dashboard />
    </div>
  );
}
