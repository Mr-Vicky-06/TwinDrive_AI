import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

export function DirectorCamera() {
  const { camera } = useThree();
  const vehiclePos = useSimulationStore((state) => state.vehiclePosition);
  const pedestrianPos = useSimulationStore((state) => state.pedestrianPosition);
  const cameraMode = useSimulationStore((state) => state.cameraMode);
  
  // Vectors for interpolation
  const currentPosition = new THREE.Vector3();
  const targetPosition = new THREE.Vector3();
  const currentLookAt = new THREE.Vector3();
  const targetLookAt = new THREE.Vector3();

  useFrame((state, delta) => {
    // Determine Target Position and LookAt based on Camera Mode
    switch (cameraMode) {
      case 'APPROACH':
        // Low angle chase cam, slightly behind and left
        targetPosition.set(vehiclePos.x - 12, vehiclePos.y + 5, vehiclePos.z - 4);
        targetLookAt.set(vehiclePos.x + 10, vehiclePos.y + 2, vehiclePos.z);
        break;
        
      case 'DETECTION':
        // Over the shoulder view looking directly at the pedestrian
        targetPosition.set(vehiclePos.x - 4, vehiclePos.y + 5, vehiclePos.z + 1);
        // Look directly at pedestrian
        targetLookAt.set(pedestrianPos.x, pedestrianPos.y + 1, pedestrianPos.z);
        break;
        
      case 'BRAKING':
        // Dynamic profile shot showing vehicle, crosswalk, and pedestrian to emphasize stopping distance
        // Placed ahead of the vehicle on the right side of the road
        targetPosition.set(vehiclePos.x + 10, vehiclePos.y + 3, vehiclePos.z + 12);
        // Look between the vehicle and the crosswalk (x=0)
        targetLookAt.set(vehiclePos.x / 2, vehiclePos.y + 1, vehiclePos.z);
        break;
        
      case 'VERIFICATION':
        // Aerial drone shot showing the final scene
        targetPosition.set(vehiclePos.x - 5, vehiclePos.y + 25, vehiclePos.z + 15);
        targetLookAt.set(0, 0, 0); // Look at the crosswalk center
        break;
    }

    // Smooth Interpolation
    // Lerp factor controls the speed of the camera movement.
    const lerpFactor = 3 * delta; 
    
    currentPosition.copy(camera.position);
    currentPosition.lerp(targetPosition, lerpFactor);
    camera.position.copy(currentPosition);

    // Persist current lookAt in camera userData
    if (!camera.userData.lookAt) {
      camera.userData.lookAt = new THREE.Vector3().copy(targetLookAt);
    }
    currentLookAt.copy(camera.userData.lookAt);
    currentLookAt.lerp(targetLookAt, lerpFactor);
    camera.userData.lookAt.copy(currentLookAt);
    
    camera.lookAt(currentLookAt);
  });

  return null;
}
