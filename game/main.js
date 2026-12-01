// Nebula Salvage — game loop, state machine, waves, collisions, scoring,
// and the staged screenshot scenes (window.NEBULA.setScene).
import { SalvageShip } from './player.js';
import { Asteroid, AsteroidField } from './asteroids.js';
import { CoreField } from './cores.js';
import { ParticleSystem, NebulaBackdrop, createSeededRng } from './particles.js';
import { SoundEngine } from './audio.js';
import { Hud } from './hud.js';

export const WIDTH = 960;
export const HEIGHT = 600;
export const GAME_SEED = 20261201;
export const MAX_LIVES = 5;
export const START_LIVES = 3;
export const WAVE_TIME_LIMIT = 45;
export const WAVEBREAK_TIME = 3;
export const EXTRA_LIFE_EVERY = 5000;

export class NebulaGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hud = new Hud();
    this.sound = new SoundEngine();
    this.particles = new ParticleSystem();
    this.rng = createSeededRng(GAME_SEED);
    this.backdrop = new NebulaBackdrop(WIDTH, HEIGHT, this.rng);
    this.ship = new SalvageShip(WIDTH / 2, HEIGHT / 2 + 60);
    this.asteroids = new AsteroidField(this.rng);
    this.cores = new CoreField(this.rng);
    this.state = 'title';
    this.pausedFrom = 'playing';
    this.frozen = false;
    this.keys = new Set();
    this.lastTime = 0;
    this.time = 0;
    this.lastHud = '';
    this.resetRun();
    this.asteroids.beginWave(1);
    this.bindInput();
    this.hud.showTitle();
    this.hud.update(this.hudState());
    requestAnimationFrame((t) => this.frame(t));
  }

  resetRun() {
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.coresCollected = 0;
    this.grazes = 0;
    this.dareShatters = 0;
    this.wavesCleared = 0;
    this.timeSurvived = 0;
    this.nextLifeAt = EXTRA_LIFE_EVERY;
    this.waveClock = 0;
    this.wavebreakTimer = 0;
    this.deathCause = '';
    this.rng = createSeededRng(GAME_SEED);
    this.asteroids = new AsteroidField(this.rng);
    this.cores = new CoreField(this.rng);
    this.particles.clear();
    this.ship.reset(WIDTH / 2, HEIGHT / 2 + 60);
    this.frozen = false;
  }

  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.combo / 4));
  }

  hudState() {
    return {
      score: this.score,
      lives: this.lives,
      wave: this.wave,
      combo: this.combo,
      multiplier: this.multiplier,
    };
  }

  runStats() {
    return {
      score: this.score,
      wave: this.wave,
      wavesCleared: this.wavesCleared,
      cores: this.coresCollected,
      maxCombo: this.maxCombo,
      grazes: this.grazes,
      dare: this.dareShatters,
      timeSurvived: this.timeSurvived,
      deathCause: this.deathCause,
    };
  }

  // ---- flow ----
  startGame() {
    this.resetRun();
    this.asteroids.beginWave(1);
    this.state = 'playing';
    this.hud.hideOverlay();
    this.hud.hideBanner();
    this.hud.showBanner('WAVE 1', '回收核心 · 躲开陨石');
    this.sound.ensure();
    this.sound.start();
    this.refreshHud(true);
  }

  togglePause() {
    if (this.state === 'playing' || this.state === 'wavebreak') {
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.hud.showPause();
    } else if (this.state === 'paused') {
      this.state = this.pausedFrom;
      this.hud.hideOverlay();
    }
  }

  gameOver() {
    this.state = 'gameover';
    this.sound.gameOver();
    this.hud.showGameOver(this.runStats());
    this.refreshHud(true);
  }

  waveClear() {
    const bonus = 200 + this.wave * 50;
    this.score += bonus;
    this.wavesCleared += 1;
    this.particles.floatText(WIDTH / 2, HEIGHT / 2 - 60, `波次奖励 +${bonus}`, '#ffd75e');
    this.sound.waveClear();
    this.checkExtraLife();
    this.state = 'wavebreak';
    this.wavebreakTimer = WAVEBREAK_TIME;
    this.hud.showBanner(`WAVE ${this.wave + 1}`, `波次奖励 +${bonus}`);
    this.refreshHud(true);
  }

  nextWave() {
    this.wave += 1;
    this.waveClock = 0;
    this.asteroids.beginWave(this.wave);
    this.state = 'playing';
  }

  checkExtraLife() {
    while (this.score >= this.nextLifeAt) {
      if (this.lives < MAX_LIVES) {
        this.lives += 1;
        this.particles.floatText(this.ship.x, this.ship.y - 40, '+1 LIFE', '#4ef0ff');
        this.sound.extraLife();
      }
      this.nextLifeAt += EXTRA_LIFE_EVERY;
    }
  }

  // ---- combat ----
  handleHit(asteroid) {
    if (this.ship.invulnerable) return;
    const near = this.asteroids.nearCount(this.ship.x, this.ship.y, 150);
    this.deathCause = near >= 3 ? '被陨石群包围' : '撞上陨石';
    this.lives -= 1;
    this.combo = 0;
    this.particles.explosion(this.ship.x, this.ship.y, this.rng);
    this.sound.hit();
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    // Clear the immediate neighbourhood so the player is not hit twice at once.
    for (const a of this.asteroids.list) {
      if (Math.hypot(a.x - this.ship.x, a.y - this.ship.y) < 130) {
        a.dead = true;
        this.particles.shatterBurst(a.x, a.y, this.rng);
      }
    }
    this.ship.reset(WIDTH / 2, HEIGHT / 2 + 60);
    this.ship.invulnerableTimer = 2.0;
    this.refreshHud(true);
  }

  collectCore(core) {
    core.dead = true;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const gain = 50 * this.multiplier;
    this.score += gain;
    this.coresCollected += 1;
    this.particles.collectBurst(core.x, core.y, this.rng);
    this.particles.floatText(core.x, core.y - 18, `+${gain}`, '#ffd75e');
    this.sound.collect(this.combo);
    this.checkExtraLife();
    this.refreshHud(true);
  }

  checkCollisions() {
    const ship = this.ship;
    for (const a of this.asteroids.list) {
      if (a.dead) continue;
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      const touch = a.radius + ship.radius - 4;
      if (ship.dashing && d < a.radius + ship.radius + 6) {
        a.dead = true;
        this.dareShatters += 1;
        this.score += 25;
        this.particles.shatterBurst(a.x, a.y, this.rng);
        this.particles.floatText(a.x, a.y - 16, '冒险 +25', '#4ef0ff');
        this.sound.shatter();
        this.refreshHud(true);
        continue;
      }
      if (d < touch) {
        this.handleHit(a);
        if (this.state !== 'playing') return;
        continue;
      }
      if (!a.grazed && d < a.radius + ship.radius + 26) {
        a.grazed = true;
        this.grazes += 1;
        this.score += 10;
        this.particles.floatText(ship.x, ship.y - 30, '擦弹 +10', '#9fd8ff');
        this.sound.graze();
        this.refreshHud(true);
      }
    }
    for (const c of this.cores.list) {
      if (c.dead) continue;
      if (Math.hypot(c.x - ship.x, c.y - ship.y) < c.radius + ship.radius + 4) {
        this.collectCore(c);
      }
    }
  }

  // ---- update ----
  update(dt) {
    this.particles.update(dt);
    if (this.state === 'title') {
      this.asteroids.update(dt, 1);
      if (this.asteroids.done) this.asteroids.beginWave(1);
      return;
    }
    if (this.state === 'wavebreak') {
      this.wavebreakTimer -= dt;
      if (this.wavebreakTimer <= 0) this.nextWave();
      return;
    }
    if (this.state !== 'playing') return;

    this.timeSurvived += dt;
    this.waveClock += dt;
    this.ship.update(dt, this.keys, WIDTH, HEIGHT);
    const moving = Math.hypot(this.ship.vx, this.ship.vy) > 60;
    if (moving) this.particles.engineTrail(this.ship.x, this.ship.y, this.ship.angle, this.rng);
    this.asteroids.update(dt, this.wave);
    this.cores.update(dt, this.ship);
    this.checkCollisions();
    if (this.state !== 'playing') return;

    if (this.asteroids.done) {
      this.waveClear();
      return;
    }
    if (this.waveClock >= WAVE_TIME_LIMIT && this.asteroids.list.length > 0) {
      // The wave has dragged on: sweep the stragglers away and move on.
      for (const a of this.asteroids.list) {
        this.particles.shatterBurst(a.x, a.y, this.rng);
        a.dead = true;
      }
      this.waveClear();
    }
  }

  // ---- render ----
  render() {
    const ctx = this.ctx;
    ctx.save();
    const [sx, sy] = this.particles.shakeOffset(this.rng);
    ctx.translate(sx, sy);
    this.backdrop.draw(ctx, this.time);
    this.cores.draw(ctx);
    this.asteroids.draw(ctx);
    if (this.state !== 'gameover') {
      this.ship.draw(ctx);
    }
    this.particles.draw(ctx);
    ctx.restore();
  }

  frame(now) {
    const dt = Math.min(0.033, Math.max(0, (now - this.lastTime) / 1000 || 0.016));
    this.lastTime = now;
    this.time += dt;
    if (!this.frozen) this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  refreshHud(force) {
    const s = JSON.stringify(this.hudState());
    if (force || s !== this.lastHud) {
      this.lastHud = s;
      this.hud.update(this.hudState());
    }
  }

  // ---- input ----
  bindInput() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === ' ' || key.startsWith('arrow')) e.preventDefault();
      this.sound.ensure();
      if (e.repeat) return;
      this.keys.add(key);
      if (key === 'enter') {
        if (this.state === 'title' || this.state === 'gameover') this.startGame();
        else if (this.state === 'paused') this.togglePause();
      } else if (key === 'p') {
        this.togglePause();
      } else if (key === 'r') {
        if (this.state !== 'title') this.startGame();
      } else if (key === ' ') {
        if (this.state === 'playing' && this.ship.startDash()) this.sound.dash();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    this.canvas.addEventListener('mousedown', (e) => {
      this.sound.ensure();
      if (this.state === 'title') {
        this.startGame();
        return;
      }
      if (this.state !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = WIDTH / rect.width;
      const scaleY = HEIGHT / rect.height;
      this.ship.moveTarget = {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    });
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.addEventListener('click', () => this.startGame());
    const retryBtn = document.getElementById('retry-btn');
    if (retryBtn) retryBtn.addEventListener('click', () => this.startGame());
  }

  // ---- staged scenes for screenshots (window.NEBULA.setScene) ----
  // Each scene freezes the game on a composed frame: the loop keeps drawing
  // but stops advancing, so the shot stays exactly as staged.
  setScene(name) {
    const rng = createSeededRng(GAME_SEED + 7);
    this.resetRun();
    this.rng = rng;
    this.asteroids = new AsteroidField(rng);
    this.cores = new CoreField(rng);
    this.hud.hideBanner();
    this.hud.hideOverlay();
    this.frozen = true;

    const placeRock = (x, y, vx, vy, radius) => {
      this.asteroids.list.push(new Asteroid(x, y, vx, vy, radius, rng));
    };

    if (name === 'cover') {
      this.state = 'playing';
      this.wave = 2;
      this.score = 1250;
      this.combo = 6;
      this.lives = 3;
      this.ship.reset(480, 340);
      placeRock(180, 150, 30, 42, 24);
      placeRock(760, 180, -36, 50, 30);
      placeRock(300, 480, 44, -30, 18);
      placeRock(680, 470, -28, -38, 22);
      placeRock(880, 320, -52, 12, 15);
      this.cores.placeAt(560, 260);
      this.cores.placeAt(380, 420);
      this.cores.placeAt(700, 380);
    } else if (name === 'intense') {
      this.state = 'playing';
      this.wave = 4;
      this.score = 4860;
      this.combo = 12;
      this.lives = 3;
      this.ship.reset(480, 300);
      this.ship.dashTimer = 0.2;
      this.ship.dashDirectionX = 1;
      this.ship.dashDirectionY = 0;
      placeRock(240, 180, 60, 70, 32);
      placeRock(330, 250, 55, 60, 24);
      placeRock(620, 170, -58, 66, 28);
      placeRock(700, 300, -70, 20, 22);
      placeRock(560, 420, -40, -55, 30);
      placeRock(380, 430, 48, -60, 18);
      placeRock(180, 380, 66, -30, 20);
      placeRock(830, 430, -62, -44, 26);
      placeRock(480, 120, 10, 80, 16);
      this.cores.placeAt(540, 240);
      this.cores.placeAt(420, 360);
      this.cores.placeAt(660, 330);
      this.cores.placeAt(300, 300);
      this.particles.shatterBurst(640, 260, rng);
      this.particles.burst(350, 210, '#ffd75e', 12, 160, rng);
    } else if (name === 'danger') {
      this.state = 'playing';
      this.wave = 3;
      this.score = 3120;
      this.combo = 2;
      this.lives = 1;
      this.ship.reset(480, 300);
      placeRock(560, 240, -40, 35, 26);
      placeRock(400, 210, 45, 40, 22);
      placeRock(600, 400, -50, -42, 30);
      placeRock(360, 420, 38, -48, 18);
      placeRock(480, 130, 12, 60, 20);
      this.cores.placeAt(700, 480);
      this.cores.placeAt(240, 480);
    } else if (name === 'gameover') {
      this.state = 'gameover';
      this.score = 7340;
      this.lives = 0;
      this.wave = 5;
      this.wavesCleared = 4;
      this.coresCollected = 27;
      this.maxCombo = 14;
      this.grazes = 9;
      this.dareShatters = 6;
      this.timeSurvived = 187;
      this.deathCause = '被陨石群包围';
      this.particles.explosion(480, 300, rng);
      this.hud.showGameOver(this.runStats());
    } else {
      throw new Error(`unknown scene: ${name}`);
    }
    this.refreshHud(true);
  }

  snapshot() {
    return {
      state: this.state,
      score: this.score,
      lives: this.lives,
      wave: this.wave,
      combo: this.combo,
      asteroids: this.asteroids.list.length,
      cores: this.cores.list.length,
      frozen: this.frozen,
    };
  }
}

const game = new NebulaGame(document.getElementById('game'));
window.NEBULA = {
  game,
  setScene: (name) => game.setScene(name),
  snapshot: () => game.snapshot(),
};
