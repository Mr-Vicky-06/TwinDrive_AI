import React, { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useSimulationStore } from '../../store/useSimulationStore';
import { soundEngine } from '../../scene/SoundEngine';

import { useVehicleLighting } from './useVehicleLighting';
import { useVehicleAnimation } from './useVehicleAnimation';
import { useVehicleSuspension } from './useVehicleSuspension';

export function VehicleController() {
  const { scene } = useGLTF('/models/scenario_one/tesla_p100d.glb');
  const vehicleRef = useRef<THREE.Group>(null);
  const { scene: globalScene } = useThree();
  
  // Apply modular systems
  const updateLighting = useVehicleLighting(scene);
  const updateAnimation = useVehicleAnimation(scene);
  const updateSuspension = useVehicleSuspension(scene, vehicleRef);

  useEffect(() => {
    if (vehicleRef.current) {
      // Base orientation
      vehicleRef.current.scale.set(1.0, 1.0, 1.0);
      vehicleRef.current.rotation.y = -Math.PI / 2;
    }
    
    // Enable shadows
    scene.traverse((child: any) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  useFrame((state, delta) => {
    const status = useSimulationStore.getState().engineState;
    if (status === 'IDLE') return;

    // 1. Core Physics & Mesh updates driven by modular hooks
    updateSuspension(globalScene);
    updateAnimation();
    updateLighting();

    // 2. Sound Updates
    const { speed_kmh, acceleration_g } = useSimulationStore.getState().metrics;
    soundEngine.updateEngine(speed_kmh / 3.6);
    
    // Slight brake squeal if deceleration is high
    if (acceleration_g < -0.3) {
      soundEngine.playBrake();
    }
  });

  // Check if pedestrian is detected for the UI Cone
  const pedestrianDetected = useSimulationStore((state) => state.pedestrianDetected);

  return (
    <group ref={vehicleRef}>
      <primitive object={scene} />
      
      {/* Headlights (Spotlights) */}
      <spotLight
        position={[2, 0.5, 0.8]}
        target-position={[20, 0, 0.8]}
        angle={0.4}
        penumbra={0.5}
        intensity={2.0}
        color="#ffffff"
        castShadow
      />
      <spotLight
        position={[2, 0.5, -0.8]}
        target-position={[20, 0, -0.8]}
        angle={0.4}
        penumbra={0.5}
        intensity={2.0}
        color="#ffffff"
        castShadow
      />

      {/* Visual Perception Cone */}
      <mesh position={[20, 1, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[8, 40, 32]} />
        <meshBasicMaterial 
          color={pedestrianDetected ? "#ef4444" : "#38bdf8"} 
          transparent 
          opacity={0.3} 
          depthWrite={false} 
        />
      </mesh>
    </group>
  );
}
