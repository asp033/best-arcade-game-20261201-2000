// ParticleSystem — sparks, debris, shockwave rings, floating score text, the
// seeded starfield and nebula backdrop, and a light screen shake.

// Deterministic 32-bit seeded generator (mulberry32). One stream per game run.
export function createSeededRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ParticleSystem {
  constructor() {
    this.sparks = [];
    this.texts = [];
    this.rings = [];
    this.shakeTime = 0;
    this.shakePower = 0;
    this.trailTimer = 0;
  }

  clear() {
    this.sparks = [];
    this.texts = [];
    this.rings = [];
    this.shakeTime = 0;
    this.shakePower = 0;
  }

  burst(x, y, color, count, speed, rng) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const v = speed * (0.3 + rng() * 0.9);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + rng() * 0.5,
        age: 0,
        size: 2 + rng() * 3.5,
        color,
      });
    }
  }

  explosion(x, y, rng) {
    this.burst(x, y, '#ff6a3d', 26, 260, rng);
    this.burst(x, y, '#ffd75e', 14, 170, rng);
    this.burst(x, y, '#ffffff', 8, 120, rng);
    this.rings.push({ x, y, age: 0, life: 0.45, maxRadius: 90 });
    this.shake(0.35, 9);
  }

  collectBurst(x, y, rng) {
    this.burst(x, y, '#ffd75e', 10, 130, rng);
    this.rings.push({ x, y, age: 0, life: 0.3, maxRadius: 42 });
  }

  shatterBurst(x, y, rng) {
    this.burst(x, y, '#ff8a5c', 18, 220, rng);
    this.burst(x, y, '#4ef0ff', 8, 150, rng);
    this.rings.push({ x, y, age: 0, life: 0.3, maxRadius: 60 });
  }

  engineTrail(x, y, angle, rng) {
    this.trailTimer -= 1;
    if (this.trailTimer > 0) return;
    this.trailTimer = 2;
    const back = angle + Math.PI;
    this.sparks.push({
      x: x + Math.cos(back) * 14 + (rng() - 0.5) * 6,
      y: y + Math.sin(back) * 14 + (rng() - 0.5) * 6,
      vx: Math.cos(back) * 60,
      vy: Math.sin(back) * 60,
      life: 0.35,
      age: 0,
      size: 2.5,
      color: '#4ef0ff',
    });
  }

  floatText(x, y, text, color) {
    this.texts.push({ x, y, text, color, age: 0, life: 1.0 });
  }

  shake(time, power) {
    this.shakeTime = Math.max(this.shakeTime, time);
    this.shakePower = Math.max(this.shakePower, power);
  }

  update(dt) {
    for (const s of this.sparks) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.max(0, 1 - 2.4 * dt);
      s.vy *= Math.max(0, 1 - 2.4 * dt);
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
    for (const t of this.texts) {
      t.age += dt;
      t.y -= 34 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
  }

  shakeOffset(rng) {
    if (this.shakeTime <= 0) return [0, 0];
    const p = this.shakePower * (this.shakeTime / 0.35);
    return [(rng() - 0.5) * 2 * p, (rng() - 0.5) * 2 * p];
  }

  draw(ctx) {
    for (const s of this.sparks) {
      ctx.globalAlpha = 1 - s.age / s.life;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    for (const r of this.rings) {
      const t = r.age / r.life;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.maxRadius * t, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = 1 - t.age / t.life;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}

// NebulaBackdrop — a deep-violet starfield with glowing nebula clouds,
// painted once to an offscreen canvas from the seeded rng.
export class NebulaBackdrop {
  constructor(width, height, rng) {
    this.width = width;
    this.height = height;
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const c = off.getContext('2d');

    const grad = c.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0a0524');
    grad.addColorStop(0.55, '#12083a');
    grad.addColorStop(1, '#070312');
    c.fillStyle = grad;
    c.fillRect(0, 0, width, height);

    const clouds = [
      [220, 160, 260, 'rgba(122, 62, 255, 0.20)'],
      [700, 120, 220, 'rgba(38, 120, 255, 0.16)'],
      [480, 430, 300, 'rgba(255, 62, 150, 0.10)'],
      [820, 470, 200, 'rgba(122, 62, 255, 0.16)'],
      [120, 480, 180, 'rgba(38, 200, 255, 0.10)'],
    ];
    for (const [cx, cy, r, color] of clouds) {
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: rng() * width,
        y: rng() * height,
        r: 0.6 + rng() * 1.5,
        phase: rng() * Math.PI * 2,
        speed: 0.6 + rng() * 1.8,
      });
    }
    for (const s of this.stars) {
      c.fillStyle = 'rgba(255, 255, 255, 0.85)';
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fill();
    }
    this.canvas = off;
  }

  draw(ctx, time) {
    ctx.drawImage(this.canvas, 0, 0);
    // Twinkling stars drawn live over the static backdrop.
    for (const s of this.stars) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
