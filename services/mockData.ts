import { Penguin, Coordinate } from '../types';

// Terrain constants
const WATER_LEVEL = -1.5;
const CENTER_LAT = -77.85;
const CENTER_LON = 166.67;

// Helpers to convert roughly between Lat/Lon and Cartesian X/Z (simplified planar projection for 3D)
const vectorToLatLon = (x: number, z: number) => {
  const scale = 50; 
  const lon = (x / scale) + CENTER_LON;
  const lat = (z / (scale * 2)) + CENTER_LAT;
  return { lat, lon };
};

// Deterministic terrain height function to be shared between Map and Logic
export const getTerrainHeight = (x: number, z: number): number => {
  const dist = Math.sqrt(x*x + z*z);
  
  // Base undulation (Ice sheets)
  let y = (Math.sin(x * 0.05) + Math.cos(z * 0.05)) * 5;
  
  // Detail (Snow drifts/Ridges)
  y += (Math.sin(x * 0.2) + Math.cos(z * 0.15)) * 1.5;
  
  // Continent shape
  const continentFalloff = Math.max(0, dist - 40) * 0.45;
  
  return y - continentFalloff + 6; 
};

// Simple Linear Interpolation
const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

// Generate the specific story choreography
const generateChoreographedPath = (penguinIndex: number, totalPenguins: number): Coordinate[] => {
  const points: Coordinate[] = [];
  const TOTAL_POINTS = 600;
  
  // --- DEFINING KEYPOINTS PER PENGUIN TO ENSURE SEPARATION ---
  
  // 1. HOME HUDDLE POSITION (Circle Formation)
  const HUDDLE_CENTER = { x: 0, z: -10 };
  const huddleRadius = 4.0;
  // Orient so they face somewhat towards the march direction initially? 
  // Just distribute evenly.
  const huddleAngle = (penguinIndex / totalPenguins) * Math.PI * 2;
  const POS_HUDDLE = {
      x: HUDDLE_CENTER.x + Math.cos(huddleAngle) * huddleRadius,
      z: HUDDLE_CENTER.z + Math.sin(huddleAngle) * huddleRadius
  };

  // 2. SHORE ENTRY (Formation Line/Lanes)
  const SHORE_ENTRY_BASE = { x: 35, z: 20 };
  // Offset penguins perpendicular to travel to create "lanes"
  // Travel is roughly diagonal (+X, +Z). Normal is roughly (-1, 1).
  const laneOffset = (penguinIndex - (totalPenguins - 1) / 2) * 2.5;
  const POS_SHORE_ENTRY = {
      x: SHORE_ENTRY_BASE.x + laneOffset,
      z: SHORE_ENTRY_BASE.z - laneOffset * 0.5 // Slight stagger
  };

  // 3. OCEAN TARGET (Fan spread)
  const OCEAN_BASE = { x: 5, z: 60 };
  // Spread them out in a wide arc
  const spreadAngle = (penguinIndex - (totalPenguins - 1) / 2) * 0.4; // Radians spread
  const swimDist = 30 + (penguinIndex % 2) * 10; // Variable distance
  const POS_OCEAN = {
      x: OCEAN_BASE.x + Math.sin(spreadAngle) * swimDist,
      z: OCEAN_BASE.z + Math.cos(spreadAngle) * swimDist
  };

  // 4. SHORE EXIT (Formation Line)
  const SHORE_EXIT_BASE = { x: -25, z: 35 };
  const POS_SHORE_EXIT = {
      x: SHORE_EXIT_BASE.x + laneOffset,
      z: SHORE_EXIT_BASE.z - laneOffset * 0.5
  };

  const now = Date.now();
  const startTime = now - 24 * 60 * 60 * 1000; // 24 hour loop

  for (let i = 0; i < TOTAL_POINTS; i++) {
    const t = i / (TOTAL_POINTS - 1);
    let x = 0, z = 0;
    
    // --- PHASE 1: HUDDLE (0% - 10%) ---
    if (t < 0.1) {
       // Gentle idling in spot
       const idleT = t * 10; // 0 to 1 scaling for noise
       x = POS_HUDDLE.x + Math.sin(idleT * 2 + penguinIndex) * 0.2;
       z = POS_HUDDLE.z + Math.cos(idleT * 1.5 + penguinIndex) * 0.2;
    } 
    // --- PHASE 2: THE MARCH (10% - 30%) ---
    // Smooth transition from Huddle spot to Shore Entry spot
    else if (t < 0.3) {
       const marchT = (t - 0.1) / 0.2;
       // Smoothstep easing
       const easeT = marchT * marchT * (3 - 2 * marchT);
       
       x = lerp(POS_HUDDLE.x, POS_SHORE_ENTRY.x, easeT);
       z = lerp(POS_HUDDLE.z, POS_SHORE_ENTRY.z, easeT);
    }
    // --- PHASE 3: THE PLUNGE (SWIMMING) (30% - 70%) ---
    // Bezier curve: Shore Entry -> Ocean Target -> Shore Exit
    else if (t < 0.7) {
       const swimT = (t - 0.3) / 0.4;
       const invT = 1 - swimT;
       
       // Quadratic Bezier
       x = invT * invT * POS_SHORE_ENTRY.x + 2 * invT * swimT * POS_OCEAN.x + swimT * swimT * POS_SHORE_EXIT.x;
       z = invT * invT * POS_SHORE_ENTRY.z + 2 * invT * swimT * POS_OCEAN.z + swimT * swimT * POS_SHORE_EXIT.z;
       
       // Minimal drift (no chaotic noise)
       const drift = Math.sin(swimT * Math.PI * 2) * 2.0;
       x += drift * 0.5;
    }
    // --- PHASE 4: THE RETURN (70% - 90%) ---
    // Walk back from Shore Exit to Huddle spot
    else if (t < 0.9) {
       const returnT = (t - 0.7) / 0.2;
       const easeT = returnT * returnT * (3 - 2 * returnT);
       
       x = lerp(POS_SHORE_EXIT.x, POS_HUDDLE.x, easeT);
       z = lerp(POS_SHORE_EXIT.z, POS_HUDDLE.z, easeT);
    }
    // --- PHASE 5: REGROUP (90% - 100%) ---
    else {
       const idleT = (t - 0.9) * 10;
       // Match phase 1 idle
       x = POS_HUDDLE.x + Math.sin(idleT * 2 + penguinIndex) * 0.2;
       z = POS_HUDDLE.z + Math.cos(idleT * 1.5 + penguinIndex) * 0.2;
    }

    // Determine Y (Height)
    let terrainY = getTerrainHeight(x, z);
    
    // Check if swimming based on phase and location (terrain height check)
    // We treat Phase 3 as predominantly swimming
    const isSwimmingPhase = (t > 0.3 && t < 0.7);
    
    let y = terrainY;
    if (isSwimmingPhase) {
        // Smooth entry into water: clamp to water level if terrain dips below
        y = Math.max(terrainY, WATER_LEVEL); 
    }

    const { lat, lon } = vectorToLatLon(x, z);
    const timestamp = startTime + t * (now - startTime);

    points.push({ x, y, z, lat, lon, timestamp });
  }

  return points;
};

export const penguins: Penguin[] = [
  {
    id: 'p1',
    name: 'Skipper',
    color: '#38bdf8',
    stats: {
      species: 'Emperor Penguin',
      age: 6,
      weight: 32.5,
      status: 'Leader',
      lastSeen: 'Live Signal',
      heartRate: 72,
      depth: 0,
    },
    path: generateChoreographedPath(0, 4)
  },
  {
    id: 'p2',
    name: 'Kowalski',
    color: '#a3e635',
    stats: {
      species: 'Emperor Penguin',
      age: 4,
      weight: 35.2,
      status: 'Tracker Active',
      lastSeen: 'Live Signal',
      heartRate: 85,
      depth: 0,
    },
    path: generateChoreographedPath(1, 4)
  },
  {
    id: 'p3',
    name: 'Rico',
    color: '#f472b6',
    stats: {
      species: 'Emperor Penguin',
      age: 3,
      weight: 34.1,
      status: 'Tracker Active',
      lastSeen: 'Live Signal',
      heartRate: 90,
      depth: 12,
    },
    path: generateChoreographedPath(2, 4)
  },
  {
    id: 'p4',
    name: 'Private',
    color: '#fbbf24',
    stats: {
      species: 'Emperor Penguin',
      age: 2,
      weight: 28.8,
      status: 'Tracker Active',
      lastSeen: 'Live Signal',
      heartRate: 65,
      depth: 0,
    },
    path: generateChoreographedPath(3, 4)
  },
];