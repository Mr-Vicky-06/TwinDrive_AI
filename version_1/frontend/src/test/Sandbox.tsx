import { Canvas } from '@react-three/fiber';
import { OrbitControls, useFBX, useAnimations } from '@react-three/drei';
import { useEffect, useState } from 'react';

function SandboxModel() {
  const baseFbx = useFBX('/models/active/Pedestrian/idle.fbx');
  const walkFbx = useFBX('/models/active/Pedestrian/walk.fbx');

  const animations = [];
  if (baseFbx.animations.length > 0) {
    const anim = baseFbx.animations[0].clone();
    anim.name = 'Idle';
    animations.push(anim);
  }
  if (walkFbx.animations.length > 0) {
    const anim = walkFbx.animations[0].clone();
    anim.name = 'Walk';
    animations.push(anim);
  }

  const { actions } = useAnimations(animations, baseFbx);
  const [currentAnim, setCurrentAnim] = useState('Idle');

  useEffect(() => {
    const action = actions[currentAnim];
    if (action) {
      action.reset().fadeIn(0.5).play();
      return () => { action.fadeOut(0.5); };
    }
  }, [actions, currentAnim]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentAnim(prev => prev === 'Idle' ? 'Walk' : 'Idle');
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <group>
      <primitive object={baseFbx} scale={0.01} />
    </group>
  );
}

export function Sandbox() {
  return (
    <div style={{ width: '100vw', height: '100vh', position: 'absolute', top: 0, left: 0, zIndex: 9999, background: 'black' }}>
      <Canvas camera={{ position: [0, 1.5, 4] }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[10, 10, 10]} intensity={1.5} />
        <SandboxModel />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[20, 20]} />
          <meshStandardMaterial color="#4ade80" />
        </mesh>
        <gridHelper args={[20, 20]} />
        <OrbitControls />
      </Canvas>
      
      <div style={{ position: 'absolute', top: 20, left: 20, color: 'white', background: 'rgba(0,0,0,0.7)', padding: '10px 20px', borderRadius: '8px', fontSize: '24px', fontFamily: 'monospace' }}>
        SANDBOX TEST: Idle & Walk Crossfade
      </div>
    </div>
  );
}
