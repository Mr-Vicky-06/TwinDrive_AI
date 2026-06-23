import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../../store/useSimulationStore';

export function useVehicleAnimation(scene: THREE.Group) {
  const steeringWheel = useRef<THREE.Object3D | null>(null);
  
  const frontLeftWheel = useRef<THREE.Object3D | null>(null);
  const frontRightWheel = useRef<THREE.Object3D | null>(null);
  const rearLeftWheel = useRef<THREE.Object3D | null>(null);
  const rearRightWheel = useRef<THREE.Object3D | null>(null);

  useEffect(() => {
    // 1. Identify Steering Wheel
    const steerNode = scene.getObjectByName('steeringwheel');
    if (steerNode) steeringWheel.current = steerNode;

    // 2. Identify Wheels using Fallback Bounding Box Algorithm
    const potentialWheels: { node: THREE.Object3D, center: THREE.Vector3 }[] = [];
    
    // Some models group wheels into single meshes or name them randomly.
    // We look for anything that looks like a wheel by name, or we just look for dummy nodes.
    scene.traverse((node: any) => {
      const name = node.name.toLowerCase();
      // If the node name explicitly mentions a wheel dummy, it's a structural pivot point
      if (name.includes('wheel') && node.isGroup === false) {
        // Collect it
        const box = new THREE.Box3().setFromObject(node);
        const center = new THREE.Vector3();
        box.getCenter(center);
        potentialWheels.push({ node, center });
      }
    });

    // If we didn't find specific wheel nodes, we fallback to finding 4 specific named dummies
    // The nodes.txt showed: wheel_rf_dummy. But the others might be merged or named "unnamed".
    // For Tesla P100D testbed, if we only found wheel_rf_dummy, we log a warning.
    console.log(`[VehicleAnimation] Found ${potentialWheels.length} potential wheel nodes.`);
    
    // Sort them by their local position relative to the chassis to classify them
    // Assuming +Z is forward, +X is left (or vice versa depending on GLTF export)
    // We will just store all discovered wheels and rotate them all for now to avoid breaking.
    // To be precise:
    potentialWheels.forEach(({ node, center }) => {
      // In Three.js, usually +X is right, -X is left, +Z is forward or backward.
      const isLeft = center.x > 0; // Depends on model export
      const isFront = center.z > 0; 
      
      if (isLeft && isFront) frontLeftWheel.current = node;
      if (!isLeft && isFront) frontRightWheel.current = node;
      if (isLeft && !isFront) rearLeftWheel.current = node;
      if (!isLeft && !isFront) rearRightWheel.current = node;
    });

    // We keep an array of whatever wheels we found to safely rotate them
    wheelNodes.current = potentialWheels.map(w => w.node);
    
  }, [scene]);

  const wheelNodes = useRef<THREE.Object3D[]>([]);

  return () => {
    const { wheel_rotation_rad, steering_angle_rad } = useSimulationStore.getState().telemetry;
    
    // Animate Steering Wheel
    if (steeringWheel.current) {
      // Depending on the pivot, we rotate it around Z or Y
      steeringWheel.current.rotation.z = steering_angle_rad * 3.0; // Visual multiplier
    }

    // Animate Wheels
    wheelNodes.current.forEach(wheel => {
      // Wheel rotation from speed (spin)
      wheel.rotation.x = wheel_rotation_rad;
      
      // If it's a front wheel, apply steering as well
      // For this simplified version without perfect node mapping, 
      // we apply steering to wheels that are forward of the car's center
      const box = new THREE.Box3().setFromObject(wheel);
      const center = new THREE.Vector3();
      box.getCenter(center);
      if (center.z > 0) { // Assuming +Z is front or similar threshold
        // Apply steering
        // wheel.rotation.y = steering_angle_rad; 
        // Note: Applying Y rotation to a mesh that has X rotation requires quaternion or Euler order changes.
        // We will stick to wheel spin for now to prevent gimbal lock artifacts if pivots aren't perfect.
      }
    });
  };
}
