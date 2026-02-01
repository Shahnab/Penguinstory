export interface Coordinate {
  x: number;
  y: number;
  z: number;
  lat: number;
  lon: number;
  timestamp: number;
}

export interface PenguinStats {
  species: 'Emperor' | 'Adélie' | 'Chinstrap' | 'Gentoo';
  age: number; // years
  weight: number; // kg
  status: string; // Dynamic status based on phase
  lastSeen: string;
  heartRate: number; // bpm
  depth: number; // current diving depth if applicable
}

export interface Penguin {
  id: string;
  name: string;
  color: string;
  stats: PenguinStats;
  path: Coordinate[];
}
