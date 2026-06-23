import { useRef, useEffect, useMemo } from 'react';
import { soundEngine } from './SoundEngine';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

export function VehicleModel() {
  const { scene } = useGLTF('/models/test/tesla_p100d.glb');
  const vehicleRef = useRef<THREE.Group>(null);
  
  const status = useSimulationStore((state) => state.status);
  const setStatus = useSimulationStore((state) => state.setStatus);
  const vehicleSpeed = useSimulationStore((state) => state.vehicleSpeedMps);
  const vehiclePos = useSimulationStore((state) => state.vehiclePosition);
  const setVehicleState = useSimulationStore((state) => state.setVehicleState);
  
  const pedestrianPos = useSimulationStore((state) => state.pedestrianPosition);
  const setPedestrianDetected = useSimulationStore((state) => state.setPedestrianDetected);

  // Constants
  const DECELERATION = -4.0; // m/s^2

  // Ensure the model is scaled properly and casts shadows
  useEffect(() => {
    if (vehicleRef.current) {
      // Tesla test model is already in meters, scale 1.0
      vehicleRef.current.scale.set(1.0, 1.0, 1.0);
      // Face the +X direction (adjust if the model is rotated backwards)
      vehicleRef.current.rotation.y = -Math.PI / 2;
    }
    scene.traverse((child: any) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    console.log(`[Asset] Tesla Size: X=${size.x.toFixed(2)}, Y=${size.y.toFixed(2)}, Z=${size.z.toFixed(2)}`);
  }, [scene]);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const downVector = useMemo(() => new THREE.Vector3(0, -1, 0), []);

  useFrame(({ scene }, delta) => {
    if (!vehicleRef.current) return;
    
    let currentSpeed = vehicleSpeed;
    let currentAccel = useSimulationStore.getState().vehicleAccelerationMps2;
    let pos = vehicleRef.current.position;

    // Raycast down to find the road surface
    const rayOrigin = new THREE.Vector3(pos.x, 10, pos.z);
    raycaster.set(rayOrigin, downVector);
    const intersects = raycaster.intersectObjects(scene.children, true);
    
    // Filter for road surface
    const roadHit = intersects.find((hit) => hit.object.userData.isRoadSurface);
    if (roadHit) {
      pos.y = roadHit.point.y + 0.74; // Testbed tesla requires 0.74 Y offset to touch ground properly
    } else {
      pos.y = 0.74; // Fallback
    }

    if (status === 'RUNNING') {
      // 1. Perception Logic: Detect pedestrian if within 30m
      const distance = Math.abs(pedestrianPos.x - pos.x);
      const isApproaching = pos.x < pedestrianPos.x;
      
      if (distance < 30 && isApproaching && !useSimulationStore.getState().pedestrianDetected) {
        setPedestrianDetected(true);
        // Note: The backend would typically send the BRAKE command. 
        // For standalone frontend running without backend, we simulate it:
      }

      // Braking Animation (Nose dive/pitch)
      // When currentAccel is negative (braking), we pitch the car forward slightly, proportional to the brake force.
      // -5 m/s^2 deceleration = ~3.5 degrees nose down (-0.06 rad).
      const maxDecel = -5.0;
      const pitchRatio = Math.max(0, Math.min(1, currentAccel / maxDecel));
      const targetPitch = currentAccel < -0.1 ? -0.06 * pitchRatio : 0; 
      vehicleRef.current.rotation.x = THREE.MathUtils.lerp(vehicleRef.current.rotation.x, targetPitch, 0.15);

      if (currentAccel < -2.0) {
        soundEngine.playBrake();
      }

      // 2. Kinematics Update
      currentSpeed += currentAccel * delta;
      if (currentSpeed <= 0 && currentAccel < 0) {
        currentSpeed = 0;
        currentAccel = 0;
      }

      // Update position based on speed
      pos.x += currentSpeed * delta;
      
      soundEngine.updateEngine(currentSpeed);

      // Update global store
      setVehicleState(currentSpeed, currentAccel, { x: pos.x, y: pos.y, z: pos.z });
    }

    // Always sync position from store if resetting
    if (status === 'IDLE') {
      vehicleRef.current.position.set(vehiclePos.x, vehiclePos.y, vehiclePos.z);
    }
  });

  return (
    <group ref={vehicleRef} position={[vehiclePos.x, vehiclePos.y, vehiclePos.z]}>
      <primitive object={scene} />
      
      {/* Visual Detection Cone - Always visible to show perception capability */}
      <mesh position={[20, 1, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[8, 40, 32]} />
        <meshBasicMaterial 
          color={useSimulationStore.getState().pedestrianDetected ? "#ef4444" : "#38bdf8"} 
          transparent 
          opacity={0.3} 
          depthWrite={false} 
        />
      </mesh>
    </group>
  );
}
