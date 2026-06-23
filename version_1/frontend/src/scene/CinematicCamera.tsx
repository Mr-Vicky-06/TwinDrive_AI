import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

export function CinematicCamera() {
  const { camera } = useThree();
  const vehiclePos = useSimulationStore((state) => state.vehiclePosition);
  
  // Create vectors for lerping
  const currentPosition = new THREE.Vector3();
  const targetPosition = new THREE.Vector3();
  const currentLookAt = new THREE.Vector3();
  const targetLookAt = new THREE.Vector3();

  useFrame((state, delta) => {
    // Target position: Always 15m behind (negative X) and 8m above the vehicle
    targetPosition.set(vehiclePos.x - 15, vehiclePos.y + 8, vehiclePos.z);
    
    // Target LookAt: Looking at the vehicle and slightly ahead (positive X)
    targetLookAt.set(vehiclePos.x + 10, vehiclePos.y + 2, vehiclePos.z);

    // Smoothly interpolate current camera position to target position
    currentPosition.copy(camera.position);
    currentPosition.lerp(targetPosition, 5 * delta); // 5 is the lerp speed factor
    camera.position.copy(currentPosition);

    // Smoothly interpolate current lookAt target
    // We store the current lookAt in the camera's userData to persist it across frames
    if (!camera.userData.lookAt) {
      camera.userData.lookAt = new THREE.Vector3().copy(targetLookAt);
    }
    currentLookAt.copy(camera.userData.lookAt);
    currentLookAt.lerp(targetLookAt, 5 * delta);
    camera.userData.lookAt.copy(currentLookAt);
    
    camera.lookAt(currentLookAt);
  });

  return null;
}
