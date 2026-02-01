import React, { useRef, useImperativeHandle, forwardRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useGraph } from '@react-three/fiber';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

// --- CONFIGURATION ---
// SET THIS TO TRUE after placing 'penguin.glb' in your public folder
const USE_EXTERNAL_GLB = false; 

export interface PenguinModelRef {
  setSpeed: (speed: number) => void;
  setSwimming: (isSwimming: boolean) => void;
}

interface PenguinModelProps {
  color: string;
  scale?: number;
}

// ------------------------------------------------------------------
// 1. REALISTIC GLB PENGUIN LOADER
// ------------------------------------------------------------------
// Note: Requires a file named 'penguin.glb' in the /public folder.
// Recommended: Download the Sketchfab model, convert to GLB, and ensure 
// animations are named 'Walk', 'Swim', 'Idle' (or similar logic will auto-detect).
const RealisticPenguinGLB = forwardRef<PenguinModelRef, PenguinModelProps>(({ color, scale = 1 }, ref) => {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF('/penguin.glb');
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { nodes, materials } = useGraph(clone);
  const { actions, names } = useAnimations(animations, group);
  
  const speedRef = useRef(0);
  const isSwimmingRef = useRef(false);

  // Attempt to find a spine/hip bone to attach the tracker to
  const spineBone = useMemo(() => {
    let bone = clone.getObjectByName('Spine') || clone.getObjectByName('Hips') || clone.getObjectByName('Body');
    // Fallback: search for first Bone type
    if (!bone) {
        clone.traverse((obj) => {
            if (!bone && obj.type === 'Bone') bone = obj;
        });
    }
    return bone;
  }, [clone]);

  useImperativeHandle(ref, () => ({
    setSpeed: (s: number) => { speedRef.current = s; },
    setSwimming: (swim: boolean) => { isSwimmingRef.current = swim; }
  }));

  useFrame((_, delta) => {
    const speed = speedRef.current;
    const isSwimming = isSwimmingRef.current;
    const isMoving = speed > 0.1;

    // Animation Logic
    // Adjust these names based on your specific GLB file's animation names
    const walkAction = actions['Walk'] || actions['walk'] || actions[names[0]];
    const swimAction = actions['Swim'] || actions['swim'] || actions['Dive'] || (names.length > 1 ? actions[names[1]] : walkAction);
    const idleAction = actions['Idle'] || actions['idle'] || actions[names[names.length - 1]];

    if (isSwimming) {
        walkAction?.fadeOut(0.5);
        idleAction?.fadeOut(0.5);
        swimAction?.reset().fadeIn(0.5).play();
    } else if (isMoving) {
        swimAction?.fadeOut(0.5);
        idleAction?.fadeOut(0.5);
        walkAction?.reset().fadeIn(0.2).play();
        if (walkAction) walkAction.timeScale = speed * 1.5; 
    } else {
        walkAction?.fadeOut(0.5);
        swimAction?.fadeOut(0.5);
        idleAction?.reset().fadeIn(0.5).play();
    }

    // Manual orientation adjustments for swimming if the model doesn't rotate itself
    if (group.current) {
        if (isSwimming) {
             group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, Math.PI / 2, 0.1);
             group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, -0.2, 0.1);
        } else {
             group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, 0, 0.1);
             group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, 0, 0.1);
        }
    }
  });

  return (
    <group ref={group} scale={[scale, scale, scale]} dispose={null}>
      <primitive object={clone} />
      
      {/* Attach Tracker to Spine Bone if found, otherwise floating above */}
      {spineBone ? (
          <primitive object={spineBone}>
             <group position={[0, 0.1, 0.1]} rotation={[0, 0, 0]}> 
                <TrackerMesh color={color} />
             </group>
          </primitive>
      ) : (
          <group position={[0, 1, 0]}>
             <TrackerMesh color={color} />
          </group>
      )}
    </group>
  );
});

// ------------------------------------------------------------------
// 2. PROCEDURAL PENGUIN (FALLBACK)
// ------------------------------------------------------------------
const ProceduralPenguin = forwardRef<PenguinModelRef, PenguinModelProps>(({ color, scale = 1 }, ref) => {
  const group = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const torsoGroupRef = useRef<THREE.Group>(null);
  const leftWingGroupRef = useRef<THREE.Group>(null);
  const rightWingGroupRef = useRef<THREE.Group>(null);
  const leftFootGroupRef = useRef<THREE.Group>(null);
  const rightFootGroupRef = useRef<THREE.Group>(null);
  
  const speedRef = useRef(0);
  const isSwimmingRef = useRef(false);
  const waddlePhase = useRef(0);

  const materials = useMemo(() => ({
    blackFeathers: new THREE.MeshStandardMaterial({ color: "#111111", roughness: 0.6, metalness: 0.1 }),
    whiteFeathers: new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.8, metalness: 0.0 }),
    yellowPatch: new THREE.MeshStandardMaterial({ 
      color: "#fbbf24", 
      roughness: 1, 
      emissive: "#f59e0b",
      emissiveIntensity: 0.2
    }),
    beak: new THREE.MeshStandardMaterial({ color: "#000000", roughness: 0.3 }),
    beakLower: new THREE.MeshStandardMaterial({ color: "#ec4899", roughness: 0.4 }),
    feet: new THREE.MeshStandardMaterial({ color: "#171717", roughness: 0.9 })
  }), []);

  useImperativeHandle(ref, () => ({
    setSpeed: (s: number) => { speedRef.current = s; },
    setSwimming: (swim: boolean) => { isSwimmingRef.current = swim; }
  }));

  useFrame((state, delta) => {
    if (!group.current) return;

    const currentSpeed = speedRef.current;
    const isMoving = currentSpeed > 0.1;
    const isSwimming = isSwimmingRef.current;
    
    // Waddle Frequency
    // Scale frequency significantly with speed to match playback speed
    const freq = isSwimming ? (6 + currentSpeed * 2) : (6 + currentSpeed * 3);
    if (isMoving) waddlePhase.current += delta * freq;

    // --- ANIMATION BLENDING ---
    if (isSwimming) {
      // Body horizontal
      group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, Math.PI / 2, 0.1);
      group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, -0.3, 0.1);
      
      // Look forward (relative to horizontal body)
      if(headGroupRef.current) headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, -Math.PI/2.5, 0.1);
      
      // Flap wings
      const flap = Math.sin(waddlePhase.current);
      if(leftWingGroupRef.current) {
          leftWingGroupRef.current.rotation.z = Math.PI/2.5 + flap * 0.4; // More spread out
          leftWingGroupRef.current.rotation.x = 0.2;
      }
      if(rightWingGroupRef.current) {
          rightWingGroupRef.current.rotation.z = -Math.PI/2.5 - flap * 0.4;
          rightWingGroupRef.current.rotation.x = 0.2;
      }
      // Feet trail
      if(leftFootGroupRef.current && rightFootGroupRef.current) {
          leftFootGroupRef.current.rotation.x = Math.PI/2;
          rightFootGroupRef.current.rotation.x = Math.PI/2;
          leftFootGroupRef.current.position.z = 0.8;
          rightFootGroupRef.current.position.z = 0.8;
      }

    } else {
      // Body upright
      // Clamp the forward lean so fast forwarding doesn't make them fall over
      const lean = Math.min(currentSpeed * 0.15, 0.2); // Less lean for dignity
      group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, lean, 0.1);
      
      group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, Math.abs(Math.sin(waddlePhase.current)) * 0.05, 0.1); // Bob
      
      if(headGroupRef.current) headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, 0, 0.1);

      // Walk Waddle
      const waddle = Math.sin(waddlePhase.current);
      group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, waddle * 0.1, 0.1);
      
      // Wings balance - Emperor penguins hold wings lower and flatter against body usually
      const wingIdleAngle = 0.4;
      if(leftWingGroupRef.current) leftWingGroupRef.current.rotation.z = wingIdleAngle + waddle * 0.1;
      if(rightWingGroupRef.current) rightWingGroupRef.current.rotation.z = -wingIdleAngle + waddle * 0.1;

      // Feet steps
      if(leftFootGroupRef.current && rightFootGroupRef.current) {
          const lStep = Math.max(0, -waddle);
          const rStep = Math.max(0, waddle);
          leftFootGroupRef.current.position.y = lStep * 0.2;
          leftFootGroupRef.current.position.z = 0.2 + lStep * 0.4;
          rightFootGroupRef.current.position.y = rStep * 0.2;
          rightFootGroupRef.current.position.z = 0.2 + rStep * 0.4;
      }
    }
  });

  return (
    <group ref={group} scale={[scale, scale, scale]} dispose={null}>
      <group ref={torsoGroupRef} position={[0, 0.7, 0]}>
         {/* Main Body - Fat & Tapered - "The Potato Shape" */}
         <mesh position={[0, 0, 0]} castShadow material={materials.blackFeathers}>
             {/* args: [radiusTop, radiusBottom, height, segments] */}
             <cylinderGeometry args={[0.28, 0.52, 1.35, 24]} />
         </mesh>
         
         {/* White Belly Patch - Oval & Integrated */}
         <mesh position={[0, -0.1, 0.22]} rotation={[-0.1, 0, 0]} scale={[1, 1, 0.6]} material={materials.whiteFeathers}>
             <sphereGeometry args={[0.48, 24, 24]} />
         </mesh>
         
         {/* White Chest Blend */}
         <mesh position={[0, 0.45, 0.18]} rotation={[-0.15, 0, 0]} scale={[0.8, 1, 0.4]} material={materials.whiteFeathers}>
             <capsuleGeometry args={[0.3, 0.4, 4, 16]} />
         </mesh>

         {/* Tail - Stubby & Low */}
         <mesh position={[0, -0.65, -0.35]} rotation={[-1.0, 0, 0]} material={materials.blackFeathers}>
             <coneGeometry args={[0.15, 0.3, 4]} />
         </mesh>
         
         {/* Tracker Device */}
         <group position={[0, 0.2, -0.4]} rotation={[0.2, 0, 0]}>
             <TrackerMesh color={color} />
         </group>
      </group>

      {/* Head Group - Hidden Neck, Sits on Shoulders */}
      <group ref={headGroupRef} position={[0, 1.45, 0.1]}>
         {/* Head Main */}
         <mesh position={[0, 0, 0]} castShadow material={materials.blackFeathers}>
             <sphereGeometry args={[0.24, 24, 24]} />
         </mesh>
         
         {/* Emperor Neck Gradient - Left (Curved fit) */}
         <mesh position={[0.16, -0.1, 0.05]} rotation={[0.2, 0.2, -0.3]} material={materials.yellowPatch}>
              <capsuleGeometry args={[0.08, 0.22, 4, 8]} />
         </mesh>
         {/* Emperor Neck Gradient - Right (Curved fit) */}
         <mesh position={[-0.16, -0.1, 0.05]} rotation={[0.2, -0.2, 0.3]} material={materials.yellowPatch}>
              <capsuleGeometry args={[0.08, 0.22, 4, 8]} />
         </mesh>

         {/* Beak - Curved & Downward */}
         <group position={[0, -0.05, 0.18]} rotation={[0.3, 0, 0]}>
            <mesh position={[0, 0.02, 0.2]} rotation={[1.57, 0, 0]} material={materials.beak}>
                <coneGeometry args={[0.03, 0.45, 8]} />
            </mesh>
            <mesh position={[0, -0.015, 0.2]} rotation={[1.57, 0, 0]} material={materials.beakLower}>
                <coneGeometry args={[0.025, 0.42, 8]} />
            </mesh>
         </group>
      </group>

      {/* Wings - True Flipper Shape (Flat & Rigid) */}
      <group ref={leftWingGroupRef} position={[0.3, 1.05, 0.1]}>
         {/* Shoulder blend */}
         <mesh material={materials.blackFeathers} position={[-0.05, 0.05, 0]} rotation={[0, 0, -0.5]}>
            <capsuleGeometry args={[0.09, 0.2, 4, 8]} />
         </mesh>
         {/* Flipper Blade - angled back */}
         <group rotation={[0.2, -0.2, -0.15]}> 
             <mesh position={[0.05, -0.45, 0]} scale={[0.15, 1, 0.4]} castShadow material={materials.blackFeathers}>
                 <boxGeometry args={[0.5, 1, 0.2]} />
                 {/* Using Box for flatness, smoothed by normal maps usually, but here just thin */}
             </mesh>
             <mesh position={[0.05, -0.45, 0.02]} scale={[0.12, 0.95, 0.1]} material={materials.whiteFeathers}>
                 <boxGeometry args={[0.5, 1, 0.2]} />
             </mesh>
         </group>
      </group>
      
      <group ref={rightWingGroupRef} position={[-0.3, 1.05, 0.1]}>
         <mesh material={materials.blackFeathers} position={[0.05, 0.05, 0]} rotation={[0, 0, 0.5]}>
            <capsuleGeometry args={[0.09, 0.2, 4, 8]} />
         </mesh>
         {/* Flipper Blade - angled back */}
         <group rotation={[0.2, 0.2, 0.15]}>
             <mesh position={[-0.05, -0.45, 0]} scale={[0.15, 1, 0.4]} castShadow material={materials.blackFeathers}>
                 <boxGeometry args={[0.5, 1, 0.2]} />
             </mesh>
             <mesh position={[-0.05, -0.45, 0.02]} scale={[0.12, 0.95, 0.1]} material={materials.whiteFeathers}>
                 <boxGeometry args={[0.5, 1, 0.2]} />
             </mesh>
         </group>
      </group>

      <group ref={leftFootGroupRef} position={[0.15, 0.1, 0.1]}>
         <mesh material={materials.feet} rotation={[0, -0.1, 0]}>
             <boxGeometry args={[0.14, 0.06, 0.22]} />
         </mesh>
      </group>
      <group ref={rightFootGroupRef} position={[-0.15, 0.1, 0.1]}>
         <mesh material={materials.feet} rotation={[0, 0.1, 0]}>
             <boxGeometry args={[0.14, 0.06, 0.22]} />
         </mesh>
      </group>
    </group>
  );
});

// ------------------------------------------------------------------
// 3. TRACKER DEVICE COMPONENT
// ------------------------------------------------------------------
const TrackerMesh = ({ color }: { color: string }) => (
  <group>
    <mesh castShadow>
        <boxGeometry args={[0.12, 0.2, 0.06]} />
        <meshStandardMaterial color="#334155" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.35]} />
        <meshStandardMaterial color="#64748b" />
    </mesh>
    <mesh position={[0, 0.06, 0.035]}>
        <circleGeometry args={[0.015, 16]} />
        <meshBasicMaterial color={color} />
    </mesh>
  </group>
);


// ------------------------------------------------------------------
// 4. MAIN EXPORT
// ------------------------------------------------------------------
const PenguinModel = forwardRef<PenguinModelRef, PenguinModelProps>((props, ref) => {
  // Safe toggle: If useExternalGLB is true, try to render GLB, else fallback
  // In a real app, use Suspense/ErrorBoundary for the GLB
  if (USE_EXTERNAL_GLB) {
      return <RealisticPenguinGLB ref={ref} {...props} />;
  }
  return <ProceduralPenguin ref={ref} {...props} />;
});

export default PenguinModel;