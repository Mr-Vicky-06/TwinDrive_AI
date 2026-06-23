import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../../store/useSimulationStore';

export function useVehicleLighting(scene: THREE.Group) {
  const brakeLightMaterials = useRef<THREE.MeshStandardMaterial[]>([]);

  useEffect(() => {
    const materials: THREE.MeshStandardMaterial[] = [];
    
    // Traverse the scene and find all brakelight materials
    scene.traverse((node: any) => {
      if (node.isMesh && node.material) {
        const mat = node.material;
        const nodeName = node.name.toLowerCase();
        
        if (nodeName.includes('brakelight') || nodeName.includes('taillight')) {
          // Clone material so we don't mutate shared GLTF materials globally
          const clonedMat = mat.clone();
          node.material = clonedMat;
          materials.push(clonedMat as THREE.MeshStandardMaterial);
        }
      }
    });
    
    brakeLightMaterials.current = materials;
  }, [scene]);

  // Hook into the render loop to update lighting state deterministically
  return () => {
    const { brake_lights_active } = useSimulationStore.getState().telemetry;
    
    brakeLightMaterials.current.forEach(mat => {
      if (brake_lights_active) {
        mat.emissive = new THREE.Color('#ff0000');
        mat.emissiveIntensity = 5.0; // High intensity for braking
      } else {
        mat.emissive = new THREE.Color('#440000');
        mat.emissiveIntensity = 0.5; // Low intensity for standard taillights
      }
    });
  };
}
