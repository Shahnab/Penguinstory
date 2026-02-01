import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars, Environment, Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Penguin, Coordinate } from '../types';
import PenguinModel, { PenguinModelRef } from './PenguinModel';
import { getTerrainHeight } from '../services/mockData';

interface MapSceneProps {
  penguins: Penguin[];
  selectedPenguinIds: string[];
  isPlaying: boolean;
  progress: number; // 0 to 1
  playbackSpeed: number;
}

const WATER_LEVEL = -1.5;

// Calculate surface normal for realistic orientation on slopes
const getTerrainNormal = (x: number, z: number) => {
  const offset = 0.5; // Sampling distance
  const hL = getTerrainHeight(x - offset, z);
  const hR = getTerrainHeight(x + offset, z);
  const hD = getTerrainHeight(x, z - offset);
  const hU = getTerrainHeight(x, z + offset);
  
  // Tangent vectors
  const vecX = new THREE.Vector3(2 * offset, hR - hL, 0).normalize();
  const vecZ = new THREE.Vector3(0, hU - hD, 2 * offset).normalize();
  
  // Normal is Cross(Z, X) 
  const normal = new THREE.Vector3().crossVectors(vecZ, vecX).normalize();
  return normal;
};

const Terrain = () => {
  // Procedural Ice Terrain
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(300, 300, 256, 256);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Height at World(x, z) maps to Plane(x, -y) due to -90 X rotation
      const z = getTerrainHeight(x, -y); 
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <group>
      {/* Land/Ice */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
        <primitive object={geometry} />
        <meshStandardMaterial 
          color="#f1f5f9" 
          roughness={0.7} 
          metalness={0.1}
          flatShading={false} 
        />
      </mesh>
      
      {/* Water Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_LEVEL, 0]}>
        <planeGeometry args={[1000, 1000]} />
        <meshPhysicalMaterial 
          color="#0ea5e9" 
          transmission={0.6}
          opacity={0.8}
          roughness={0.05} 
          metalness={0.1}
          reflectivity={0.9}
          transparent
        />
      </mesh>
    </group>
  );
};

const PathLine = ({ points, color, isSelected }: { points: Coordinate[], color: string, isSelected: boolean }) => {
  const curve = useMemo(() => {
    if (points.length < 2) return null;
    // Map points to Vector3, ensuring they sit on the terrain or surface
    const vectors = points.map(p => {
       const terrainH = getTerrainHeight(p.x, p.z);
       // Visual path should float slightly above terrain or water
       const h = Math.max(terrainH, WATER_LEVEL) + 0.2;
       return new THREE.Vector3(p.x, h, p.z);
    });
    return new THREE.CatmullRomCurve3(vectors);
  }, [points]);

  const curvePoints = useMemo(() => {
    if (!curve) return [];
    return curve.getPoints(points.length * 2); // Resolution
  }, [curve, points]);

  if (!curve) return null;

  return (
    <Line
      points={curvePoints}
      color={color}
      lineWidth={isSelected ? 3 : 1}
      dashed
      dashScale={0.4}
      gapSize={0.2}
      opacity={isSelected ? 0.8 : 0.05} 
      transparent
      depthWrite={false} 
    />
  );
};

const MovingMarker = ({ 
  points, 
  progress, 
  penguin, 
  isPlaying,
  isSelected,
  playbackSpeed
}: { 
  points: Coordinate[], 
  progress: number, 
  penguin: Penguin, 
  isPlaying: boolean, 
  isSelected: boolean,
  playbackSpeed: number
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const penguinModelRef = useRef<PenguinModelRef>(null);
  
  // Physics / Smoothing Refs
  const currentLookAt = useRef(new THREE.Vector3(0, 0, 1)); 
  const currentUp = useRef(new THREE.Vector3(0, 1, 0));
  const isSwimmingRef = useRef(false);
  const wasSwimmingRef = useRef(false);
  
  // Physics transition state
  const transitionState = useRef({ type: 'NONE', time: 0 }); // type: 'ENTER' | 'EXIT' | 'NONE'

  const MODEL_OFFSET_Y = 0.05;

  // Create Smooth Curve from Points
  const curve = useMemo(() => {
    if (points.length < 2) return null;
    const vectors = points.map(p => new THREE.Vector3(p.x, p.y, p.z));
    return new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.1);
  }, [points]);

  useFrame((state, delta) => {
    if (!groupRef.current || !curve) return;

    // --- 1. Position from Spline ---
    const targetPos = curve.getPointAt(progress);
    
    // Check Terrain vs Water height
    const terrainH = getTerrainHeight(targetPos.x, targetPos.z);
    const waterH = WATER_LEVEL;
    
    // Determine if Swimming: Should trigger while slightly on land to jump IN
    const isSwimming = terrainH < (waterH + 0.2);
    isSwimmingRef.current = isSwimming;

    // Detect State Change (Walk <-> Swim)
    if (isSwimming !== wasSwimmingRef.current) {
        transitionState.current = {
            type: isSwimming ? 'ENTER' : 'EXIT',
            time: 1.0 // Duration of transition effect
        };
        wasSwimmingRef.current = isSwimming;
    }

    // Adjust Y position (Base)
    if (isSwimming) {
      targetPos.y = waterH - 0.4; 
      // Prevent snap-down: blend land height out during jump
      if (transitionState.current.type === 'ENTER' && transitionState.current.time > 0) {
          targetPos.y += 0.6 * transitionState.current.time;
      }
    } else {
      targetPos.y = terrainH + MODEL_OFFSET_Y;
    }

    // Process Transition Effects (Physics Simulation)
    let transitionRotX = 0;
    
    if (transitionState.current.time > 0) {
        // Fast decay for the physics impulse
        transitionState.current.time = Math.max(0, transitionState.current.time - delta * 3.0);
        
        // Normalized progress 0 -> 1 -> 0 roughly
        const t = 1.0 - transitionState.current.time;
        const impulse = Math.sin(t * Math.PI); 

        if (transitionState.current.type === 'ENTER') {
             // PLUNGE: Slight hop up then dive deep
             // Pitch forward (negative X rotation)
             transitionRotX = -impulse * 0.8;
             targetPos.y += impulse * 1.5; 
        } else if (transitionState.current.type === 'EXIT') {
             // PUSH OFF: Hop out of water onto land
             // Slight pitch up or neutral
             transitionRotX = -impulse * 0.3;
             targetPos.y += impulse * 2.0;
        }
    }

    // Apply Sway when Swimming (Water Currents)
    let swayRoll = 0;
    let swayYaw = 0;
    let swayPitch = 0;
    
    if (isSwimming && transitionState.current.time <= 0) {
        const time = state.clock.elapsedTime;
        // Random seed from name/id
        const seed = penguin.id.charCodeAt(0);
        
        // Refined Buoyancy: Complex wave superposition
        const waveFrequency = 2.0;
        const waveAmplitude = 0.12; 
        const secondaryWave = Math.sin(time * 1.3 + seed * 2.0) * 0.05;
        
        // Bobbing on surface
        targetPos.y += Math.sin(time * waveFrequency + seed) * waveAmplitude + secondaryWave;
        
        // Stronger Water Current Influence on Rotation
        
        // Roll (Z-axis): Rocking side to side
        swayRoll = Math.sin(time * 1.5 + seed) * 0.3; 
        
        // Yaw (Y-axis): Drifting off course slightly
        swayYaw = Math.cos(time * 0.7 + seed) * 0.2; 
        
        // Pitch (X-axis): Bobbing forward/backward with waves (swimming into swells)
        swayPitch = Math.sin(time * 1.1 + seed * 0.5) * 0.15;
    }

    groupRef.current.position.copy(targetPos);

    // --- 2. Orientation (Tangent) ---
    const tangent = curve.getTangentAt(progress).normalize();
    
    // Smoothly interpolate look direction
    currentLookAt.current.lerp(tangent, delta * 5);
    
    // Determine Up Vector
    const targetUp = new THREE.Vector3(0, 1, 0);
    if (!isSwimming) {
       // Align to terrain normal when walking
       const terrainNormal = getTerrainNormal(targetPos.x, targetPos.z);
       targetUp.copy(terrainNormal);
    } 
    
    currentUp.current.lerp(targetUp, delta * 3);

    const lookAtPos = targetPos.clone().add(currentLookAt.current);
    const tempObj = new THREE.Object3D();
    tempObj.position.copy(targetPos);
    tempObj.up.copy(currentUp.current);
    tempObj.lookAt(lookAtPos);
    
    // Apply Sway & Transition Rotations to the target orientation
    if (swayRoll !== 0) tempObj.rotateZ(swayRoll);
    if (swayYaw !== 0) tempObj.rotateY(swayYaw);
    
    // Combine transition pitch (diving) with swimming pitch (waves)
    const totalPitch = transitionRotX + swayPitch;
    if (totalPitch !== 0) tempObj.rotateX(totalPitch);
    
    groupRef.current.quaternion.slerp(tempObj.quaternion, delta * 5);

    // --- 3. Animation Control ---
    if (penguinModelRef.current) {
       const animSpeed = isPlaying ? Math.max(1, playbackSpeed * 0.8) : 0;
       penguinModelRef.current.setSpeed(animSpeed);
       penguinModelRef.current.setSwimming(isSwimming);
    }
  });

  return (
    <group ref={groupRef}>
      <PenguinModel 
        ref={penguinModelRef}
        color={penguin.color} 
        scale={isSelected ? 0.7 : 0.6} 
      />
      
      {/* Floating Tag */}
      <Html position={[0, 3.5, 0]} center distanceFactor={15} zIndexRange={isSelected ? [100, 0] : [50, 0]}>
        <div className={`flex flex-col items-center pointer-events-none transition-all duration-300 ${isSelected ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}>
           <div className={`backdrop-blur-sm text-white text-[10px] px-2 py-0.5 rounded-md border border-white/10 whitespace-nowrap shadow-sm font-medium tracking-wide ${isSelected ? 'bg-black/60' : 'bg-black/20'}`}>
            {penguin.name}
          </div>
          <div className="w-px h-4 bg-white/30"></div>
        </div>
      </Html>
      
      {/* Shadow Blob - Hide when swimming deep */}
      <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.05, 0]}>
        <circleGeometry args={[0.8, 32]} />
        <meshBasicMaterial color="#000" opacity={isSelected ? 0.3 : 0.1} transparent depthWrite={false} />
      </mesh>
    </group>
  );
};

const SceneContent: React.FC<MapSceneProps> = ({ penguins, selectedPenguinIds, isPlaying, progress, playbackSpeed }) => {
  return (
    <>
      <ambientLight intensity={0.8} color="#e0f2fe" />
      <directionalLight 
        position={[50, 80, 20]} 
        intensity={1.5} 
        castShadow 
        shadow-mapSize={[2048, 2048]} 
        shadow-bias={-0.0001}
        color="#fff7ed"
      />
      
      <Stars radius={400} depth={100} count={8000} factor={4} saturation={0} fade speed={0.5} />
      <Environment preset="dawn" background blur={0.6} />
      
      <Terrain />
      
      {penguins.map((p) => {
        const isSelected = selectedPenguinIds.includes(p.id);
        return (
          <React.Fragment key={p.id}>
            <PathLine 
              points={p.path} 
              color={p.color} 
              isSelected={isSelected}
            />
            <MovingMarker 
              points={p.path} 
              progress={progress} 
              penguin={p} 
              isPlaying={isPlaying} 
              isSelected={isSelected}
              playbackSpeed={playbackSpeed}
            />
          </React.Fragment>
        );
      })}
    </>
  );
};

export default function MapScene(props: MapSceneProps) {
  return (
    <div className="w-full h-full bg-slate-900">
      <Canvas shadows camera={{ position: [20, 30, 50], fov: 35 }} dpr={[1, 2]}>
        <SceneContent {...props} />
        <OrbitControls 
          makeDefault
          enablePan={true} 
          enableZoom={true} 
          enableRotate={true}
          minDistance={3}
          maxDistance={300}
          minPolarAngle={0} 
          maxPolarAngle={Math.PI / 2.05}
          target={[0, 0, 0]}
          enableDamping={true}
          dampingFactor={0.05}
          rotateSpeed={0.6}
          zoomSpeed={0.8}
          panSpeed={0.8}
        />
        <fog attach="fog" args={['#0f172a', 100, 600]} />
      </Canvas>
    </div>
  );
}