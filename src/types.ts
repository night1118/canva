export interface Point {
  x: number;
  y: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  rotation: number;
  rotSpeed: number;
  color: string;
  alpha: number;
  life: number;     // 0 to 1
  decay: number;    // rate of life decreasing
}

export type AppMode = "hand" | "touch";

export interface LogoConfig {
  primaryGradient: string[];
  accentGradient: string[];
}
