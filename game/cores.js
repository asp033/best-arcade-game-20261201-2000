// CoreField — golden energy cores the player collects. Spawn positions come
// from the seeded rng and always keep a safe distance from the ship.

export class EnergyCore {
  constructor(x, y, rng) {
    this.x = x;
    this.y = y;
    this.radius = 13;
    this.phase = rng() * Math.PI * 2;
    this.pulse = 0;
    this.dead = false;
    this.age = 0;
  }

  update(dt) {
    this.age += dt;
    this.pulse += dt * 4;
  }

  draw(ctx) {
    const glow = 0.55 + Math.sin(this.pulse) * 0.3;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.phase + this.age * 0.8);
    ctx.globalAlpha = glow * 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd75e';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 13;
      const py = Math.sin(a) * 13;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd75e';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff3c4';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
    ctx.restore();
  }
}

export class CoreField {
  constructor(rng) {
    this.rng = rng;
    this.list = [];
    this.spawnTimer = 0.8;
  }

  clear() {
    this.list = [];
    this.spawnTimer = 0.8;
  }

  update(dt, ship) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.list.length < 4) {
      this.spawnOne(ship);
      this.spawnTimer = 1.6 + this.rng() * 1.2;
    }
    for (const c of this.list) c.update(dt);
    this.list = this.list.filter((c) => !c.dead);
  }

  spawnOne(ship) {
    const rng = this.rng;
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = 50 + rng() * 860;
      const y = 70 + rng() * 460;
      if (Math.hypot(x - ship.x, y - ship.y) > 130) {
        this.list.push(new EnergyCore(x, y, rng));
        return;
      }
    }
    this.list.push(new EnergyCore(60 + rng() * 840, 80 + rng() * 440, rng));
  }

  // Place one core exactly (used by the staged screenshot scenes).
  placeAt(x, y) {
    this.list.push(new EnergyCore(x, y, this.rng));
  }

  draw(ctx) {
    for (const c of this.list) c.draw(ctx);
  }
}
