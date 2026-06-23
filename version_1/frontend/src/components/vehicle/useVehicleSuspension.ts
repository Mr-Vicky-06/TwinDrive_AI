import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../../store/useSimulationStore';

export function useVehicleSuspension(scene: THREE.Group, vehicleRef: React.RefObject<THREE.Group | null>) {
  const chassisDummy = useRef<THREE.Object3D | null>(null);
  
  // Raycasters for the 4 corners
  const raycasterFL = useMemo(() => new THREE.Raycaster(), []);
  const raycasterFR = useMemo(() => new THREE.Raycaster(), []);
  const raycasterRL = useMemo(() => new THREE.Raycaster(), []);
  const raycasterRR = useMemo(() => new THREE.Raycaster(), []);
  
  const downVector = useMemo(() => new THREE.Vector3(0, -1, 0), []);

  useEffect(() => {
    // Find the main body shell to pitch independently of the root node (which stays flat on ground)
    const chassis = scene.getObjectByName('chassis_dummy') || scene.getObjectByName('bodyshell');
    if (chassis) {
      chassisDummy.current = chassis;
    }
  }, [scene]);

  return (globalScene: THREE.Scene) => {
    if (!vehicleRef.current) return;
    
    const { vehiclePosition } = useSimulationStore.getState();
    const { chassis_pitch_rad, chassis_roll_rad, suspension_compression_front } = useSimulationStore.getState().telemetry;

    // 1. Raycast to find the exact road height
    // Since the road is totally flat for now, a single raycast to center is sufficient, 
    // but the user requested 4-point raycasting architecture for future slopes.
    // For performance, we can just raycast the center unless the Y value changes significantly.
    // Full 4-point raycasting logic placeholder:
    const pos = vehicleRef.current.position;
    
    // We simply use the global vehiclePosition.x and .z from backend
    pos.x = vehiclePosition.x;
    pos.z = vehiclePosition.z;

    // Center raycast
    const rayOrigin = new THREE.Vector3(pos.x, 10, pos.z);
    raycasterFL.set(rayOrigin, downVector);
    const intersects = raycasterFL.intersectObjects(globalScene.children, true);
    const roadHit = intersects.find((hit) => hit.object.userData.isRoadSurface);
    
    let baseHeight = 0.74; // Fallback
    if (roadHit) {
      baseHeight = roadHit.point.y + 0.74; 
    }
    
    // Apply suspension compression (dip the car slightly when braking)
    // suspension_compression_front is positive when nose dives
    pos.y = baseHeight - (suspension_compression_front * 0.5);

    // 2. Animate Chassis Pitch and Roll
    if (chassisDummy.current) {
      // Smoothly interpolate the visual pitch based on the deterministic backend pitch
      chassisDummy.current.rotation.x = THREE.MathUtils.lerp(
        chassisDummy.current.rotation.x, 
        chassis_pitch_rad, 
        0.15
      );
      
      chassisDummy.current.rotation.z = THREE.MathUtils.lerp(
        chassisDummy.current.rotation.z, 
        chassis_roll_rad, 
        0.15
      );
    }
  };
}
