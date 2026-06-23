import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

// CC0-style Low Poly Tree using InstancedMesh for performance
export function Trees({ count = 10, positions }: { count?: number, positions: [number, number, number][] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    if (trunkRef.current && leavesRef.current) {
      positions.forEach((pos, i) => {
        dummy.position.set(pos[0], pos[1], pos[2]);
        
        // Randomize scale and rotation slightly based on index
        const scale = 0.8 + (Math.sin(i * 123) * 0.4);
        dummy.scale.set(scale, scale, scale);
        dummy.rotation.y = i * Math.PI / 4;
        
        dummy.updateMatrix();
        
        trunkRef.current.setMatrixAt(i, dummy.matrix);
        
        // Move leaves up
        dummy.position.set(pos[0], pos[1] + 2.5 * scale, pos[2]);
        dummy.updateMatrix();
        leavesRef.current.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      leavesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Trunks */}
      <instancedMesh ref={trunkRef} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.3, 2, 5]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </instancedMesh>
      
      {/* Leaves */}
      <instancedMesh ref={leavesRef} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1.5, 0]} />
        <meshStandardMaterial color="#166534" roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

export function BusStop({ position, rotation }: { position: [number, number, number], rotation: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      {/* Base concrete pad */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[4, 0.1, 2]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>

      {/* Back glass panel */}
      <mesh position={[0, 1.5, -0.9]} castShadow receiveShadow>
        <boxGeometry args={[3.8, 2.8, 0.1]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.4} roughness={0.1} metalness={0.8} />
      </mesh>

      {/* Side glass panels */}
      <mesh position={[-1.9, 1.5, 0]} rotation={[0, Math.PI/2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 2.8, 0.1]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.4} roughness={0.1} metalness={0.8} />
      </mesh>
      <mesh position={[1.9, 1.5, 0]} rotation={[0, Math.PI/2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 2.8, 0.1]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.4} roughness={0.1} metalness={0.8} />
      </mesh>

      {/* Roof */}
      <mesh position={[0, 3, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.2, 2.2]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      {/* Bench */}
      <mesh position={[0, 0.6, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.1, 0.6]} />
        <meshStandardMaterial color="#ea580c" />
      </mesh>
      <mesh position={[-1.1, 0.3, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 0.6, 0.4]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
      <mesh position={[1.1, 0.3, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 0.6, 0.4]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
    </group>
  );
}

export function StreetLamps({ positions }: { positions: [number, number, number][] }) {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    if (poleRef.current && headRef.current) {
      positions.forEach((pos, i) => {
        // Main vertical pole
        dummy.position.set(pos[0], pos[1] + 3, pos[2]);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poleRef.current.setMatrixAt(i, dummy.matrix);
        
        // Lamp head (overhanging the road)
        // Assume pos[2] > 0 means right sidewalk, so overhang negative Z
        const isRight = pos[2] > 0;
        dummy.position.set(pos[0], pos[1] + 6, isRight ? pos[2] - 1 : pos[2] + 1);
        dummy.scale.set(1, 1, 1);
        // Point the light slightly down and towards the road
        dummy.rotation.set(isRight ? Math.PI/12 : -Math.PI/12, 0, 0);
        dummy.updateMatrix();
        headRef.current.setMatrixAt(i, dummy.matrix);
      });
      poleRef.current.instanceMatrix.needsUpdate = true;
      headRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.15, 6, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
      </instancedMesh>
      
      <instancedMesh ref={headRef} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.2, 1.5]} />
        <meshStandardMaterial color="#94a3b8" />
      </instancedMesh>
      
      {/* Dynamic Lights attached to the lamps */}
      {positions.map((pos, i) => {
        const isRight = pos[2] > 0;
        return (
          <spotLight 
            key={i}
            position={[pos[0], pos[1] + 5.8, isRight ? pos[2] - 1 : pos[2] + 1]} 
            angle={Math.PI / 4} 
            penumbra={0.5} 
            intensity={2} 
            color="#fef08a"
            castShadow
            distance={25}
          />
        );
      })}
    </group>
  );
}
