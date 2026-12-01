// AsteroidField — tumbling rock hazards. Shapes and spawn picks come from the
// seeded rng, so a wave always plays the same way from the same seed.

export class Asteroid {
  constructor(x, y, vx, vy, radius, rng) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.rotation = rng() * Math.PI * 2;
    this.spin = (rng() - 0.5) * 1.6;
    this.grazed = false;
    this.dead = false;
    // Irregular polygon outline, fixed at spawn from the seeded rng.
    const points = 9;
    this.vertices = [];
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const r = radius * (0.72 + rng() * 0.5);
      this.vertices.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    // Craters, also fixed at spawn.
    this.craters = [];
    const craterCount = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < craterCount; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * radius * 0.45;
      this.craters.push([Math.cos(a) * d, Math.sin(a) * d, radius * (0.14 + rng() * 0.12)]);
    }
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.spin * dt;
  }

  get offscreen() {
    const m = 70;
    return this.x < -m || this.x > 960 + m || this.y < -m || this.y > 600 + m;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.beginPath();
    this.vertices.forEach(([vx, vy], i) => {
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
    ctx.fillStyle = '#b3401f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ff6a3d';
    ctx.stroke();
    ctx.fillStyle = 'rgba(60, 12, 4, 0.55)';
    for (const [cx, cy, cr] of this.craters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class AsteroidField {
  constructor(rng) {
    this.rng = rng;
    this.list = [];
    this.spawnTimer = 0;
    this.spawnedThisWave = 0;
    this.quota = 0;
  }

  clear() {
    this.list = [];
    this.spawnTimer = 0;
    this.spawnedThisWave = 0;
    this.quota = 0;
  }

  beginWave(wave) {
    this.clear();
    this.quota = 8 + wave * 3;
    this.spawnTimer = 0.4;
  }

  get done() {
    return this.spawnedThisWave >= this.quota && this.list.length === 0;
  }

  // One edge spawn: pick a side, enter from outside, aim across the field.
  spawnOne(wave) {
    const rng = this.rng;
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) { x = -40; y = rng() * 600; }
    else if (side === 1) { x = 1000; y = rng() * 600; }
    else if (side === 2) { x = rng() * 960; y = -40; }
    else { x = rng() * 960; y = 640; }
    const tx = 120 + rng() * 720;
    const ty = 90 + rng() * 420;
    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.hypot(dx, dy) || 1;
    const sizeRoll = rng();
    const radius = sizeRoll < 0.45 ? 14 + rng() * 5 : sizeRoll < 0.85 ? 21 + rng() * 6 : 30 + rng() * 7;
    const speed = (46 + wave * 9 + rng() * 26) * (34 / radius) * 0.9;
    this.list.push(new Asteroid(x, y, (dx / dist) * speed, (dy / dist) * speed, radius, rng));
    this.spawnedThisWave += 1;
  }

  update(dt, wave) {
    if (this.spawnedThisWave < this.quota) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnOne(wave);
        const gap = Math.max(0.35, 1.15 - wave * 0.07);
        this.spawnTimer = gap * (0.7 + this.rng() * 0.6);
      }
    }
    for (const a of this.list) a.update(dt);
    this.list = this.list.filter((a) => !a.dead && !a.offscreen);
  }

  draw(ctx) {
    for (const a of this.list) a.draw(ctx);
  }

  // Asteroids close enough to threaten the ship right now.
  nearCount(x, y, radius) {
    let n = 0;
    for (const a of this.list) {
      if (Math.hypot(a.x - x, a.y - y) < radius + a.radius) n += 1;
    }
    return n;
  }
}
