// Hud — the DOM overlay: score top centre, lives top left, wave top right,
// centre banners, and the title / pause / game-over panels.

export class Hud {
  constructor() {
    this.scoreEl = document.getElementById('score');
    this.comboEl = document.getElementById('combo');
    this.livesEl = document.getElementById('lives');
    this.waveEl = document.getElementById('wave');
    this.bannerEl = document.getElementById('banner');
    this.overlayEl = document.getElementById('overlay');
    this.titleEl = document.getElementById('title-screen');
    this.pauseEl = document.getElementById('pause-screen');
    this.gameoverEl = document.getElementById('gameover-screen');
    this.deathCauseEl = document.getElementById('death-cause');
    this.finalScoreEl = document.getElementById('final-score');
    this.finalWaveEl = document.getElementById('final-wave');
    this.bannerTimer = null;
    this.maxLives = 5;
  }

  update(state) {
    this.scoreEl.textContent = String(state.score);
    const mult = state.multiplier;
    this.comboEl.textContent = state.combo > 1 ? `连击 ${state.combo} · ×${mult}` : '';
    this.waveEl.textContent = String(state.wave);
    let html = '';
    for (let i = 0; i < this.maxLives; i++) {
      html += `<span class="life${i < state.lives ? '' : ' lost'}"></span>`;
    }
    this.livesEl.innerHTML = html;
  }

  showBanner(main, sub) {
    this.bannerEl.innerHTML = sub ? `${main}<small>${sub}</small>` : main;
    this.bannerEl.classList.remove('hidden');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.classList.add('hidden');
    }, 1900);
  }

  hideBanner() {
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerEl.classList.add('hidden');
  }

  showTitle() {
    this.overlayEl.classList.remove('off');
    this.titleEl.classList.remove('hidden');
    this.pauseEl.classList.add('hidden');
    this.gameoverEl.classList.add('hidden');
  }

  showPause() {
    this.overlayEl.classList.remove('off');
    this.titleEl.classList.add('hidden');
    this.pauseEl.classList.remove('hidden');
    this.gameoverEl.classList.add('hidden');
  }

  hideOverlay() {
    this.overlayEl.classList.add('off');
    this.titleEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.gameoverEl.classList.add('hidden');
  }

  showGameOver(stats) {
    this.deathCauseEl.textContent = `死因：${stats.deathCause}`;
    this.finalScoreEl.textContent = String(stats.score);
    this.finalWaveEl.textContent = `最高波次 WAVE ${stats.wave} · ${stats.wavesCleared} 波已完成`;
    document.getElementById('stat-cores').textContent = String(stats.cores);
    document.getElementById('stat-combo').textContent = String(stats.maxCombo);
    document.getElementById('stat-graze').textContent = String(stats.grazes);
    document.getElementById('stat-dare').textContent = String(stats.dare);
    document.getElementById('stat-wave').textContent = String(stats.wave);
    document.getElementById('stat-time').textContent = `${Math.floor(stats.timeSurvived)}s`;
    this.overlayEl.classList.remove('off');
    this.titleEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.gameoverEl.classList.remove('hidden');
  }
}
