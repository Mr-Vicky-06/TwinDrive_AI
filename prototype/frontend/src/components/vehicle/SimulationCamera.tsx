import React, { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore } from '../../store/useSimulationStore';

export function SimulationCamera() {
  const { camera } = useThree();
  const currentFov = useRef(45);
  const targetOffset = useRef(new THREE.Vector3(0, 0, 0));
  
  useEffect(() => {
    // Initial setup for the trailing perspective
    camera.position.set(0, 15, 45);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
  }, [camera]);

  useFrame((state, delta) => {
    const { vehiclePosition, engineState } = useSimulationStore.getState();
    const { pedestrianPosition } = useSimulationStore.getState();
    
    let targetPos = new THREE.Vector3();
    let targetLookAt = new THREE.Vector3();
    
    // Smooth trailing view for most of the drive
    if (['IDLE', 'ENGINE_START', 'ACCELERATING', 'CRUISING', 'SAFE_TO_PROCEED', 'SCENARIO_COMPLETED'].includes(engineState)) {
      targetPos.set(vehiclePosition.x, vehiclePosition.y + 4.0, vehiclePosition.z + 15.0);
      targetLookAt.set(vehiclePosition.x, vehiclePosition.y + 1.5, vehiclePosition.z - 5.0);
    } 
    // Side angle when detecting and braking to show the context of the environment
    else if (['APPROACHING_SCHOOL_ZONE', 'PEDESTRIAN_DETECTED', 'BRAKING'].includes(engineState)) {
      targetPos.set(vehiclePosition.x + 8.0, vehiclePosition.y + 3.0, vehiclePosition.z + 5.0);
      targetLookAt.set(vehiclePosition.x, vehiclePosition.y + 1.0, vehiclePosition.z - 10.0);
    }
    // Crosswalk focus during the stop
    else if (['STOPPED', 'PEDESTRIAN_CROSSING'].includes(engineState)) {
      // Focus exactly halfway between the car's nose and the pedestrian
      const focusZ = (vehiclePosition.z + pedestrianPosition.z) / 2;
      targetPos.set(vehiclePosition.x + 10.0, vehiclePosition.y + 2.0, vehiclePosition.z - 2.0);
      targetLookAt.set(0, 1.0, focusZ);
    }

    // Very smooth lerp for cinematic feel
    camera.position.lerp(targetPos, 0.05);
    
    // Smooth lookAt transition requires lerping a proxy target vector
    targetOffset.current.lerp(targetLookAt, 0.05);
    camera.lookAt(targetOffset.current);
    
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 45) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, 45, 0.05);
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
