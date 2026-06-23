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
    const { vehiclePosition } = useSimulationStore.getState();
    const { acceleration_g } = useSimulationStore.getState().metrics;
    
    // 1. Dynamic FOV based on acceleration (Professional Sim style)
    // Hard acceleration increases FOV slightly to simulate speed tunnel vision
    // Heavy braking decreases FOV slightly
    let targetFov = 45;
    if (acceleration_g > 0) {
      targetFov = 45 + (acceleration_g * 2.0); // Subtle increase
    } else if (acceleration_g < -0.2) {
      targetFov = 45 + (acceleration_g * 1.5); // Subtle compression (negative accel)
    }
    
    currentFov.current = THREE.MathUtils.lerp(currentFov.current, targetFov, 0.1);
    
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = currentFov.current;
      camera.updateProjectionMatrix();
    }

    // 2. Camera Tracking with Subtle Elasticity
    // The camera trails behind the car
    const idealPosition = new THREE.Vector3(
      vehiclePosition.x, 
      vehiclePosition.y + 4.0, 
      vehiclePosition.z + 15.0
    );
    
    // Smooth trailing
    camera.position.lerp(idealPosition, 0.1);
    
    // 3. Subtle LookAt Offset (Braking compression)
    // When braking hard, the camera looks slightly lower to emphasize the nose dive
    const targetYOffset = acceleration_g < -0.2 ? acceleration_g * 0.5 : 0;
    targetOffset.current.y = THREE.MathUtils.lerp(targetOffset.current.y, targetYOffset, 0.1);
    
    const lookTarget = new THREE.Vector3(
      vehiclePosition.x,
      vehiclePosition.y + 1.5 + targetOffset.current.y,
      vehiclePosition.z - 5.0
    );
    
    camera.lookAt(lookTarget);
  });

  return null;
}
