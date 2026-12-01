// SalvageShip — the player's craft: movement, dash, drawing, engine trail.
export const SHIP_RADIUS = 16;
export const SHIP_ACCEL = 1500;
export const SHIP_MAX_SPEED = 330;
export const SHIP_FRICTION = 4.2;
export const DASH_SPEED = 860;
export const DASH_TIME = 0.28;
export const DASH_COOLDOWN = 1.8;

export class SalvageShip {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = SHIP_RADIUS;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirectionX = 0;
    this.dashDirectionY = -1;
    this.invulnerableTimer = 0;
    this.thrustPhase = 0;
    this.moveTarget = null;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnerableTimer = 0;
    this.moveTarget = null;
  }

  get dashing() {
    return this.dashTimer > 0;
  }

  get invulnerable() {
    return this.invulnerableTimer > 0 || this.dashing;
  }

  get dashReady() {
    return this.dashCooldown <= 0;
  }

  startDash() {
    if (!this.dashReady) return false;
    let dx = this.vx;
    let dy = this.vy;
    const len = Math.hypot(dx, dy);
    if (len < 1) {
      dx = Math.cos(this.angle);
      dy = Math.sin(this.angle);
    } else {
      dx /= len;
      dy /= len;
    }
    this.dashDirectionX = dx;
    this.dashDirectionY = dy;
    this.dashTimer = DASH_TIME;
    this.dashCooldown = DASH_COOLDOWN;
    this.invulnerableTimer = Math.max(this.invulnerableTimer, DASH_TIME + 0.05);
    return true;
  }

  // Same-frame input: keys are read straight from the live key set, so a
  // press moves the ship in the very frame it is sampled.
  update(dt, keys, width, height) {
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    this.thrustPhase += dt * 22;

    let ax = 0;
    let ay = 0;
    if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
    if (keys.has('arrowright') || keys.has('d')) ax += 1;
    if (keys.has('arrowup') || keys.has('w')) ay -= 1;
    if (keys.has('arrowdown') || keys.has('s')) ay += 1;

    if (ax === 0 && ay === 0 && this.moveTarget) {
      const dx = this.moveTarget.x - this.x;
      const dy = this.moveTarget.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        this.moveTarget = null;
      } else {
        ax = dx / dist;
        ay = dy / dist;
      }
    }

    if (this.dashing) {
      this.vx = this.dashDirectionX * DASH_SPEED;
      this.vy = this.dashDirectionY * DASH_SPEED;
    } else {
      if (ax !== 0 || ay !== 0) {
        const len = Math.hypot(ax, ay);
        this.vx += (ax / len) * SHIP_ACCEL * dt;
        this.vy += (ay / len) * SHIP_ACCEL * dt;
        this.angle = Math.atan2(ay, ax);
      }
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > SHIP_MAX_SPEED) {
        this.vx = (this.vx / speed) * SHIP_MAX_SPEED;
        this.vy = (this.vy / speed) * SHIP_MAX_SPEED;
      }
      const drag = Math.max(0, 1 - SHIP_FRICTION * dt);
      this.vx *= drag;
      this.vy *= drag;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const m = this.radius + 2;
    if (this.x < m) { this.x = m; this.vx = Math.max(0, this.vx); }
    if (this.x > width - m) { this.x = width - m; this.vx = Math.min(0, this.vx); }
    if (this.y < m) { this.y = m; this.vy = Math.max(0, this.vy); }
    if (this.y > height - m) { this.y = height - m; this.vy = Math.min(0, this.vy); }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.invulnerable && Math.floor(this.thrustPhase * 2) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.rotate(this.angle + Math.PI / 2);

    // Engine flame, flickering with the thrust phase.
    const flame = 12 + Math.sin(this.thrustPhase) * 5;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fillStyle = '#ffb347';
    ctx.fill();

    // Hull: bright cyan dart with a darker spine.
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(0, 12);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fillStyle = '#4ef0ff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0b5f7a';
    ctx.stroke();

    // Salvage claws at the nose.
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(-13, -22);
    ctx.lineTo(-9, -24);
    ctx.moveTo(7, -14);
    ctx.lineTo(13, -22);
    ctx.lineTo(9, -24);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd75e';
    ctx.stroke();

    // Cockpit.
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();

    // Dash cooldown arc under the ship.
    if (!this.dashReady) {
      ctx.save();
      ctx.translate(this.x, this.y + 26);
      ctx.beginPath();
      ctx.arc(0, 0, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - this.dashCooldown / DASH_COOLDOWN));
      ctx.strokeStyle = 'rgba(78, 240, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }
}
