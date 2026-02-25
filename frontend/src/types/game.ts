export type GameState = 'START' | 'PLAYING' | 'GAME_OVER';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Vehicle extends Rect {
  speed: number;
}

export interface Player extends Vehicle {
  targetX: number;
}

export type TrafficType = 'ambassador' | 'maruti800' | 'autorickshaw';

export interface TrafficVehicle extends Vehicle {
  type: TrafficType;
  imageSrc: string;
}

export interface SceneryItem {
  x: number;
  y: number;
  type: 'tree' | 'stall';
  speed: number;
}

export interface GameConfig {
  playerSpeed: number;
  initialTrafficSpeed: number;
  speedIncrementRate: number;
  spawnInterval: number;
  lanePositions: number[];
}
