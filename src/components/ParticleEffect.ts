import { Particle } from "../types";

// Standard Canva color theme palette for magical star particles
export const CANVA_PARTICLE_COLORS = [
  "#00C4CC", // Canva Cyan / Turquoise
  "#7D2AE8", // Canva Violet / Purple
  "#FF4B91", // Canva Magenta / Hot Pink
  "#FFD700", // Bright Gold
  "#FFFFFF", // Pure Sparkle Silver
];

export function spawnSparkles(
  particles: Particle[],
  x: number,
  y: number,
  count: number = 3
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 2.8;
    const size = 6 + Math.random() * 12;
    
    // Choose a random brilliant Canva brand color
    const color = CANVA_PARTICLE_COLORS[Math.floor(Math.random() * CANVA_PARTICLE_COLORS.length)];
    
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5, // slightly drifting upwards under buoyancy
      size,
      maxSize: size,
      rotation: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.12,
      color,
      alpha: 1,
      life: 1,
      decay: 0.015 + Math.random() * 0.018, // alive for about 40-60 frames
    });
  }
}

// Function to draw a 4-pointed glowing sparkle star
export function draw4PointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotation: number,
  opacity: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.globalAlpha = opacity;
  
  // Create outer neon glow
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 0.6;
  
  ctx.fillStyle = color;
  ctx.beginPath();
  
  // Starting position at top spike
  const points = 4;
  const innerRadius = size * 0.22; // very slim inner radius for star sparkle shape
  const outerRadius = size;
  
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const currAngle = (i * Math.PI) / points;
    const x = Math.cos(currAngle) * r;
    const y = Math.sin(currAngle) * r;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function updateAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[]
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    
    // Update velocities and position
    p.x += p.vx;
    p.y += p.vy;
    
    // Apply gravity/damping inertia
    p.vx *= 0.96;
    p.vy *= 0.96;
    
    // Update rotation and lifespan
    p.rotation += p.rotSpeed;
    p.life -= p.decay;
    p.alpha = Math.max(0, p.life);
    
    // Decay size dynamically
    p.size = p.maxSize * p.life;
    
    // Delete particle if fully decayed
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    
    // Draw Sparkle
    draw4PointStar(ctx, p.x, p.y, p.size, p.rotation, p.alpha, p.color);
  }
}
