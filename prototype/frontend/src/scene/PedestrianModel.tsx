import { useRef, useEffect, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useFBX } from '@react-three/drei';
import * as THREE from 'three';
import { useSimulationStore } from '../store/useSimulationStore';

export function PedestrianModel() {
  const idleFbx = useFBX('/models/test/idle.fbx');
  const walkFbx = useFBX('/models/test/walk.fbx');
  const clonedScene = useMemo(() => walkFbx.clone(), [walkFbx]);
  
  const animations = useMemo(() => {
    idleFbx.animations[0].name = 'idle';
    walkFbx.animations[0].name = 'walk';
    return [idleFbx.animations[0], walkFbx.animations[0]];
  }, [idleFbx, walkFbx]);

  const group = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, group);

  const status = useSimulationStore((state) => state.status);
  const pedAnim = useSimulationStore((state) => state.pedestrianAnimation);
  const pedPos = useSimulationStore((state) => state.pedestrianPosition);
  const vehiclePos = useSimulationStore((state) => state.vehiclePosition);
  const isDetected = useSimulationStore((state) => state.pedestrianDetected);
  const setPedState = useSimulationStore((state) => state.setPedestrianState);

  const [prevAnim, setPrevAnim] = useState(pedAnim);

  // Play animation based on store state and enable shadows
  useEffect(() => {
    clonedScene.traverse((child: any) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    if (!actions) return;
    
    const currentActionName = pedAnim === 'IDLE' ? 'idle' : 'walk';
    const prevActionName = prevAnim === 'IDLE' ? 'idle' : 'walk';
    
    const currentAction = actions[currentActionName];
    const prevAction = actions[prevActionName];

    if (currentActionName !== prevActionName && currentAction && prevAction) {
      currentAction.reset().fadeIn(0.5).play();
      prevAction.fadeOut(0.5);
    } else if (currentAction && !currentAction.isRunning()) {
      currentAction.play();
    }

    setPrevAnim(pedAnim);
  }, [pedAnim, actions, clonedScene, prevAnim]);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const downVector = useMemo(() => new THREE.Vector3(0, -1, 0), []);

  useFrame(({ scene: globalScene }, delta) => {
    if (!group.current) return;
    let pos = group.current.position;

    // Raycast down to find the road surface
    const rayOrigin = new THREE.Vector3(pos.x, 10, pos.z);
    raycaster.set(rayOrigin, downVector);
    const intersects = raycaster.intersectObjects(globalScene.children, true);
    
    // Filter for road surface
    const roadHit = intersects.find((hit) => hit.object.userData.isRoadSurface);
    if (roadHit) {
      pos.y = roadHit.point.y; 
    } else {
      pos.y = 0; 
    }
    
    if (status === 'RUNNING') {
      // Trigger walking when vehicle gets close (e.g., 60 meters)
      const distToVehicle = Math.abs(vehiclePos.x - pos.x);
      
      if (pedAnim === 'IDLE' && distToVehicle < 60) {
        setPedState('WALKING', { x: pos.x, y: pos.y, z: pos.z });
      }

      // Move across the crosswalk
      // Note: The pedestrian is walking towards the right side of the road.
      // Since the environment is rotated -90deg, the road is along X.
      // Left side is Z = -10, Right side is Z = 10.
      if (pedAnim === 'WALKING') {
        pos.z += 1.2 * delta; // 1.2 m/s walking speed, moving towards positive Z
        
        // Stop walking once across
        if (pos.z >= 8) {
          pos.z = 8;
          setPedState('IDLE', { x: pos.x, y: pos.y, z: pos.z });
        } else {
          setPedState('WALKING', { x: pos.x, y: pos.y, z: pos.z });
        }
      }
    }

    if (status === 'IDLE') {
      group.current.position.set(pedPos.x, pedPos.y, pedPos.z);
    }
  });

  return (
    // We scale down by 0.01 because Mixamo FBX uses cm instead of meters
    // Original pedestrian was rotated [0, -Math.PI / 2, 0]. 
    // Since environment is rotated by -90, we don't need additional rotation relative to world to cross the street
    // But let's check: +Z is across the street. The FBX faces +Z by default.
    // So rotation [0, 0, 0] makes them walk towards +Z!
    <group ref={group} position={[pedPos.x, pedPos.y, pedPos.z]} rotation={[0, 0, 0]}>
      {/* Visual Bounding Box for Detection Visibility */}
      {isDetected && (
        <mesh position={[0, 100, 0]}>
          <boxGeometry args={[150, 200, 150]} />
          <meshBasicMaterial color="#ef4444" wireframe opacity={0.6} transparent />
        </mesh>
      )}
      <primitive object={clonedScene} scale={0.01} />
    </group>
  );
}
