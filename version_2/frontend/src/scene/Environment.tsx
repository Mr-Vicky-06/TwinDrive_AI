import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface AssetNodeProps {
  url: string;
  scale?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

function AssetNode({ url, scale = 1, position = [0, 0, 0], rotation = [0, 0, 0] }: AssetNodeProps) {
  const { scene } = useGLTF(url);
  const clonedScene = useMemo(() => scene.clone(), [scene]);

  useEffect(() => {
    clonedScene.traverse((node: THREE.Object3D) => {
      if ((node as THREE.Mesh).isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        // Tag road surface for raycaster snapping
        if (url.includes('road')) {
          node.userData.isRoadSurface = true;
        }
      }
    });
  }, [clonedScene, url]);

  return <primitive object={clonedScene} scale={scale} position={position} rotation={rotation} />;
}

export function Environment() {
  const SIDEWALK_X_LEFT = -12;
  const SIDEWALK_X_RIGHT = 12;

  // We rotate the entire environment by -90 degrees around Y axis
  // so that the road aligns with the X axis for the simulation kinematics.
  return (
    <group rotation={[0, -Math.PI / 2, 0]}>
      {/* Foundational Road */}
      <AssetNode url="/models/test/road.glb" scale={1} position={[0, 0, 0]} />

      {/* School Building (Background) */}
      <AssetNode url="/models/test/school_building.glb" scale={1} position={[25, 0, -20]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Crosswalk area & Sidewalk Props */}
      <AssetNode url="/models/test/bus_stop.glb" scale={1} position={[SIDEWALK_X_LEFT, 0, -10]} rotation={[0, Math.PI / 2, 0]} />
      <AssetNode url="/models/test/school_zone_sign.glb" scale={0.23} position={[SIDEWALK_X_RIGHT, 1.0, 10]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Distribute Trees and Streetlights */}
      {Array.from({ length: 10 }).map((_, i) => {
        const zPos = 50 - i * 15;
        // School building is roughly at z = -20. Remove props on the right side from z=0 to z=-40
        const nearSchool = zPos <= 0 && zPos >= -40;
        
        return (
          <group key={`prop-${i}`}>
            <AssetNode url="/models/test/tree.glb" scale={12.5} position={[SIDEWALK_X_LEFT - 3, 0, zPos]} rotation={[0, Math.random() * Math.PI, 0]} />
            {!nearSchool && (
              <AssetNode url="/models/test/tree.glb" scale={12.5} position={[SIDEWALK_X_RIGHT + 3, 0, zPos + 5]} rotation={[0, Math.random() * Math.PI, 0]} />
            )}
            
            {/* Street lights rotated to overhang/face the road */}
            {i % 2 === 0 && !nearSchool && (
              <AssetNode url="/models/test/street_light.glb" scale={0.018} position={[SIDEWALK_X_RIGHT + 1, 0, zPos]} rotation={[0, Math.PI, 0]} />
            )}
            {i % 2 === 1 && (
              <AssetNode url="/models/test/street_light.glb" scale={0.018} position={[SIDEWALK_X_LEFT - 1, 0, zPos]} rotation={[0, 0, 0]} />
            )}
          </group>
        );
      })}
    </group>
  );
}