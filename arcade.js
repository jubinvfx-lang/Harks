/* HARKS Studio Mini Arcade — 3 self-contained canvas games + Web Audio SFX */
(() => {
  'use strict';

  const modal = document.getElementById('arcade-modal');
  const openBtn = document.getElementById('arcade-open-btn');
  const closeBtn = document.getElementById('arcade-close-btn');
  const sfxBtn = document.getElementById('arcade-sfx-btn');
  const dialog = modal?.querySelector('.arcade-dialog');
  const shareBtn = document.getElementById('arcade-share-btn');
  const footerSummary = document.getElementById('arcade-footer-summary');
  const tabs = Array.from(document.querySelectorAll('.arcade-tab'));
  const panels = Array.from(document.querySelectorAll('[data-game-panel]'));

  if (!modal || !openBtn || !dialog) return;

  const COLORS = {
    bg: '#07120E',
    bg2: '#0E221B',
    panel: '#0C1C16',
    cream: '#F2EFE7',
    muted: '#9DB0A8',
    gold: '#C9B98A',
    emerald: '#2CE58A',
    red: '#FF6B63',
    line: 'rgba(242, 239, 231, 0.14)'
  };

  // Safe localStorage wrapper
  const STORAGE_KEY = 'harks_arcade_scores_v1';
  const scores = { dial: 0, catch: 0, beat: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (typeof saved.dial === 'number') scores.dial = saved.dial;
    if (typeof saved.catch === 'number') scores.catch = saved.catch;
    if (typeof saved.beat === 'number') scores.beat = saved.beat;
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }

  function saveScores() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    } catch {
      // Ignore quota/privacy errors
    }
    updateScoreSummary();
  }

  function updateScoreSummary() {
    const dialBestEl = document.getElementById('dial-best');
    const catchBestEl = document.getElementById('catch-best');
    const beatBestEl = document.getElementById('beat-best');
    if (dialBestEl) dialBestEl.textContent = String(scores.dial);
    if (catchBestEl) catchBestEl.textContent = String(scores.catch);
    if (beatBestEl) beatBestEl.textContent = String(scores.beat);

    const anyScore = scores.dial > 0 || scores.catch > 0 || scores.beat > 0;
    if (footerSummary) {
      footerSummary.textContent = anyScore
        ? `Best — Dial: ${scores.dial} streak · Catch: ${scores.catch} · Beat: ${scores.beat}`
        : 'High scores save locally in your browser.';
    }
    if (shareBtn) {
      const msg = anyScore
        ? `Hi HARKS! I just played the Studio Arcade — Dial best: ${scores.dial} streak, Catch best: ${scores.catch} pts, Beat best: ${scores.beat} pts. Let's talk about my Reels!`
        : `Hi HARKS! I just checked out your Studio Arcade — I'd love to discuss a project.`;
      shareBtn.href = `https://wa.me/916374915615?text=${encodeURIComponent(msg)}`;
    }
  }

  // Lightweight Web Audio API synthesizer (zero external assets)
  let sfxEnabled = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!sfxEnabled) return null;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.08, slideTo = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    click: () => playTone(520, 0.045, 'triangle', 0.06, 260),
    hit: () => {
      playTone(523.25, 0.09, 'triangle', 0.09, 659.25);
      setTimeout(() => playTone(783.99, 0.14, 'sine', 0.07), 55);
    },
    gold: () => {
      playTone(659.25, 0.08, 'triangle', 0.09);
      setTimeout(() => playTone(987.77, 0.11, 'sine', 0.09), 50);
      setTimeout(() => playTone(1318.5, 0.16, 'sine', 0.07), 105);
    },
    close: () => playTone(380, 0.08, 'triangle', 0.06, 440),
    miss: () => playTone(185, 0.18, 'sawtooth', 0.06, 85),
    kick: () => playTone(135, 0.11, 'sine', 0.11, 46),
    hat: () => playTone(1800, 0.03, 'square', 0.018, 900),
    cut: (perfect) => {
      playTone(perfect ? 880 : 620, 0.075, 'triangle', 0.09, perfect ? 1174 : 520);
    }
  };

  if (sfxBtn) {
    sfxBtn.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
      sfxBtn.textContent = sfxEnabled ? 'SFX ON' : 'SFX OFF';
      if (sfxEnabled) sfx.click();
    });
  }

  // Helper for crisp HiDPI canvas setup
  function setupHiDPI(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function setFeedback(el, text, cls = '') {
    if (!el) return;
    el.textContent = text;
    el.className = cls ? `dial-feedback ${cls}` : 'dial-feedback';
  }

  // Modal state & game switcher
  let activeGame = 'dial';
  let lastFocused = null;
  let isOpen = false;

  const gameControllers = {};

  function stopAllGames() {
    Object.values(gameControllers).forEach(ctrl => ctrl?.stop?.());
  }

  function selectGame(name) {
    if (!gameControllers[name]) return;
    stopAllGames();
    activeGame = name;
    tabs.forEach(btn => {
      const selected = btn.dataset.game === name;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
    });
    panels.forEach(panel => {
      panel.classList.toggle('hidden', panel.dataset.gamePanel !== name);
    });
    gameControllers[name].renderIdle();
  }

  function openModal() {
    if (isOpen) return;
    isOpen = true;
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    updateScoreSummary();
    selectGame(activeGame);
    requestAnimationFrame(() => dialog.focus());
  }

  function closeModal() {
    if (!isOpen) return;
    isOpen = false;
    stopAllGames();
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  openBtn.addEventListener('click', () => {
    ensureAudio();
    sfx.click();
    openModal();
  });
  closeBtn?.addEventListener('click', closeModal);
  modal.querySelectorAll('[data-arcade-close]').forEach(el => {
    el.addEventListener('click', closeModal);
  });
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      sfx.click();
      selectGame(tab.dataset.game);
    });
  });

  // =========================================================================
  // GAME 1: STOP THE DIAL (Inspired by @harks.agency interactive Reel)
  // =========================================================================
  (() => {
    const canvas = document.getElementById('dial-canvas');
    const actionBtn = document.getElementById('dial-action-btn');
    const streakEl = document.getElementById('dial-streak');
    const levelEl = document.getElementById('dial-level');
    const feedbackEl = document.getElementById('dial-feedback');
    if (!canvas || !actionBtn) return;

    const W = 320;
    const H = 320;
    const CX = W / 2;
    const CY = H / 2;
    const R = 114;
    const ctx = setupHiDPI(canvas, W, H);
    const LABELS = ['HOOKS', 'SHOOT', 'EDIT', 'COLOR', 'SFX', 'ADS'];

    let running = false;
    let rafId = null;
    let lastTs = 0;
    let angle = -Math.PI / 2;
    let direction = 1;
    let targetCenter = 0.25;
    let targetSpan = 1.0; // radians (~57 deg)
    let streak = 0;
    let level = 1;
    let speed = 2.05; // rad/s
    let flashType = '';
    let flashTimer = 0;
    let particles = [];
    let pendingReset = false;

    function normAngle(a) {
      const twoPi = Math.PI * 2;
      return ((a % twoPi) + twoPi) % twoPi;
    }

    function angularDist(a, b) {
      const diff = Math.abs(normAngle(a) - normAngle(b));
      return Math.min(diff, Math.PI * 2 - diff);
    }

    function updateDialStats() {
      if (streakEl) streakEl.textContent = String(streak);
      if (levelEl) levelEl.textContent = String(level);
    }

    function pickNextTarget(minJump = 1.35) {
      let next = Math.random() * Math.PI * 2;
      for (let i = 0; i < 10 && angularDist(next, targetCenter) < minJump; i++) {
        next = Math.random() * Math.PI * 2;
      }
      targetCenter = next;
    }

    function spawnSparks(ang, color, count = 14) {
      const x = CX + Math.cos(ang) * R;
      const y = CY + Math.sin(ang) * R;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          r: 2 + Math.random() * 2.5,
          color
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      // Subtle outer decorative ring
      ctx.beginPath();
      ctx.arc(CX, CY, R + 22, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(201, 185, 138, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Service labels around perimeter
      ctx.font = '500 10px "DM Mono", monospace';
      ctx.fillStyle = 'rgba(157, 176, 168, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      LABELS.forEach((label, i) => {
        const a = (i / LABELS.length) * Math.PI * 2 - Math.PI / 2;
        ctx.fillText(label, CX + Math.cos(a) * (R + 36), CY + Math.sin(a) * (R + 36));
      });

      // Base track
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242, 239, 231, 0.1)';
      ctx.lineWidth = 20;
      ctx.stroke();

      // Tick marks
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const major = i % 6 === 0;
        const r1 = R - (major ? 18 : 14);
        const r2 = R - 10;
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(a) * r1, CY + Math.sin(a) * r1);
        ctx.lineTo(CX + Math.cos(a) * r2, CY + Math.sin(a) * r2);
        ctx.strokeStyle = major ? 'rgba(201, 185, 138, 0.5)' : 'rgba(242, 239, 231, 0.15)';
        ctx.lineWidth = major ? 1.8 : 1;
        ctx.stroke();
      }

      // Target sweet spot arc
      const startA = targetCenter - targetSpan / 2;
      const endA = targetCenter + targetSpan / 2;
      ctx.beginPath();
      ctx.arc(CX, CY, R, startA, endA);
      ctx.strokeStyle = flashTimer > 0 && flashType === 'hit' ? '#6BFFC0' : COLORS.emerald;
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Narrow gold center bullseye inside target arc
      ctx.beginPath();
      ctx.arc(CX, CY, R, targetCenter - 0.08, targetCenter + 0.08);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 22;
      ctx.lineCap = 'butt';
      ctx.stroke();

      // Flash halo ring
      if (flashTimer > 0) {
        ctx.beginPath();
        ctx.arc(CX, CY, R + 6 + (1 - flashTimer / 0.35) * 14, 0, Math.PI * 2);
        ctx.strokeStyle = flashType === 'hit'
          ? `rgba(44, 229, 138, ${flashTimer * 1.4})`
          : flashType === 'close'
            ? `rgba(201, 185, 138, ${flashTimer * 1.4})`
            : `rgba(255, 107, 99, ${flashTimer * 1.4})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Center studio disc
      ctx.beginPath();
      ctx.arc(CX, CY, 62, 0, Math.PI * 2);
      ctx.fillStyle = '#0B1914';
      ctx.fill();
      ctx.strokeStyle = flashTimer > 0 && flashType === 'miss'
        ? COLORS.red
        : 'rgba(201, 185, 138, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Needle
      const nx = CX + Math.cos(angle) * (R + 10);
      const ny = CY + Math.sin(angle) * (R + 10);
      const bx = CX + Math.cos(angle) * 52;
      const by = CY + Math.sin(angle) * 52;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = COLORS.cream;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Needle tip dot
      ctx.beginPath();
      ctx.arc(CX + Math.cos(angle) * R, CY + Math.sin(angle) * R, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.gold;
      ctx.fill();
      ctx.strokeStyle = COLORS.bg;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Center readout
      ctx.fillStyle = COLORS.cream;
      ctx.font = '800 32px "Manrope", sans-serif';
      ctx.fillText(String(streak), CX, CY - 4);
      ctx.fillStyle = COLORS.gold;
      ctx.font = '500 9.5px "DM Mono", monospace';
      ctx.fillText(running ? 'TAP TO STOP' : 'STREAK', CX, CY + 22);

      // Particles
      particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    function step(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (running) {
        angle = normAngle(angle + direction * speed * dt);
      }
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
      }
      if (particles.length > 0) {
        particles.forEach(p => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= dt;
        });
        particles = particles.filter(p => p.life > 0);
      }

      draw();

      if (running || flashTimer > 0 || particles.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
        lastTs = 0;
      }
    }

    function ensureLoop() {
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(step);
      }
    }

    function startDial() {
      if (pendingReset) {
        streak = 0;
        level = 1;
        speed = 2.05;
        targetSpan = 1.0;
        direction = 1;
        pendingReset = false;
        pickNextTarget(0.8);
      }
      running = true;
      updateDialStats();
      actionBtn.innerHTML = 'STOP DIAL <span>■</span>';
      setFeedback(feedbackEl, 'Freeze the gold needle inside the emerald arc!');
      sfx.click();
      ensureLoop();
    }

    function triggerDial() {
      if (!running) {
        startDial();
        return;
      }
      const dist = angularDist(angle, targetCenter);
      const halfSpan = targetSpan / 2;

      if (dist <= halfSpan) {
        streak += 1;
        level = Math.min(12, 1 + Math.floor(streak / 2));
        const bullseye = dist <= 0.1;
        if (streak > scores.dial) {
          scores.dial = streak;
          saveScores();
        }
        flashType = 'hit';
        flashTimer = 0.35;
        spawnSparks(angle, bullseye ? COLORS.gold : COLORS.emerald, bullseye ? 20 : 12);
        sfx[bullseye ? 'gold' : 'hit']();
        setFeedback(
          feedbackEl,
          bullseye ? `BULLSEYE! Streak ×${streak}` : `LOCKED IN! Streak ×${streak}`,
          'hit'
        );
        direction *= -1;
        speed = Math.min(5.2, 2.05 + streak * 0.28);
        targetSpan = Math.max(0.36, 1.0 - streak * 0.055);
        pickNextTarget(1.4);
        updateDialStats();
        ensureLoop();
      } else {
        running = false;
        pendingReset = true;
        const degOff = Math.round(((dist - halfSpan) * 180) / Math.PI);
        if (degOff <= 16) {
          flashType = 'close';
          flashTimer = 0.35;
          sfx.close();
          setFeedback(feedbackEl, `So close! Missed by ${degOff}° — best: ${scores.dial}`, 'close');
        } else {
          flashType = 'miss';
          flashTimer = 0.35;
          sfx.miss();
          setFeedback(feedbackEl, `Missed by ${degOff}°! Final streak: ${streak}`, 'miss');
        }
        spawnSparks(angle, COLORS.red, 10);
        actionBtn.innerHTML = 'Play Again <span>↻</span>';
        ensureLoop();
      }
    }

    actionBtn.addEventListener('click', triggerDial);
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      triggerDial();
    });

    gameControllers.dial = {
      stop() {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        actionBtn.innerHTML = pendingReset ? 'Play Again <span>↻</span>' : 'Start Dial <span>▶</span>';
      },
      renderIdle() {
        updateDialStats();
        draw();
      },
      onSpace() {
        triggerDial();
      }
    };

    draw();
  })();

  // =========================================================================
  // GAME 2: CATCH THE FRAME (25s 9:16 Reel reflex arcade)
  // =========================================================================
  (() => {
    const canvas = document.getElementById('catch-canvas');
    const overlay = document.getElementById('catch-overlay');
    const overlayTitle = document.getElementById('catch-overlay-title');
    const overlayDesc = document.getElementById('catch-overlay-desc');
    const startBtn = document.getElementById('catch-start-btn');
    const scoreEl = document.getElementById('catch-score');
    const timeEl = document.getElementById('catch-time');
    const livesEl = document.getElementById('catch-lives');
    const comboEl = document.getElementById('catch-combo');
    if (!canvas || !overlay || !startBtn) return;

    const W = 640;
    const H = 340;
    const ctx = setupHiDPI(canvas, W, H);

    let running = false;
    let rafId = null;
    let lastTs = 0;
    let timeLeft = 25;
    let score = 0;
    let lives = 3;
    let combo = 0;
    let spawnTimer = 0;
    let shakeTimer = 0;

    const catcher = { x: W / 2, y: H - 44, w: 96, h: 24, targetX: W / 2 };
    const keys = { left: false, right: false };
    let items = [];
    let popups = [];
    let particles = [];

    function updateHUD() {
      if (scoreEl) scoreEl.textContent = String(score);
      if (timeEl) timeEl.textContent = `${Math.ceil(timeLeft)}s`;
      if (livesEl) livesEl.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
      const mult = combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
      if (comboEl) comboEl.textContent = combo >= 3 ? `${combo} streak · ${mult}×` : '';
    }

    function roundedRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function drawBackground() {
      ctx.clearRect(0, 0, W, H);
      // Subtle studio framing lines
      ctx.strokeStyle = 'rgba(201, 185, 138, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 80; x < W; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(201, 185, 138, 0.25)';
      ctx.font = '500 10px "DM Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('REC ● 9:16', 16, 20);
      ctx.textAlign = 'right';
      ctx.fillText('24 FPS · CHN', W - 16, 20);
    }

    function drawCatcher() {
      const x = catcher.x - catcher.w / 2;
      const y = catcher.y - catcher.h / 2;
      roundedRect(x, y, catcher.w, catcher.h, 8);
      ctx.fillStyle = 'rgba(44, 229, 138, 0.14)';
      ctx.fill();
      ctx.strokeStyle = COLORS.emerald;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Viewfinder corner brackets
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.5;
      const b = 10;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + b); ctx.lineTo(x - 4, y - 4); ctx.lineTo(x + b, y - 4);
      ctx.moveTo(x + catcher.w - b, y - 4); ctx.lineTo(x + catcher.w + 4, y - 4); ctx.lineTo(x + catcher.w + 4, y + b);
      ctx.stroke();

      ctx.fillStyle = COLORS.cream;
      ctx.font = '600 9.5px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LENS', catcher.x, catcher.y + 0.5);
    }

    function drawItem(it) {
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);
      const hw = it.w / 2;
      const hh = it.h / 2;
      roundedRect(-hw, -hh, it.w, it.h, 7);
      if (it.kind === 'reel') {
        ctx.fillStyle = '#0F3325';
        ctx.fill();
        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = COLORS.emerald;
        ctx.beginPath();
        ctx.moveTo(-5, -8); ctx.lineTo(8, 0); ctx.lineTo(-5, 8); ctx.closePath();
        ctx.fill();
      } else if (it.kind === 'hook') {
        ctx.fillStyle = '#332914';
        ctx.fill();
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = COLORS.gold;
        ctx.font = '800 18px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      } else {
        ctx.fillStyle = '#341313';
        ctx.fill();
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, -7); ctx.lineTo(7, 7);
        ctx.moveTo(7, -7); ctx.lineTo(-7, 7);
        ctx.stroke();
      }
      ctx.restore();
    }

    function render() {
      ctx.save();
      if (shakeTimer > 0) {
        const mag = shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      drawBackground();
      items.forEach(drawItem);
      drawCatcher();

      particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      popups.forEach(pop => {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = '800 15px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function spawnItem() {
      const r = Math.random();
      const progress = 1 - timeLeft / 25;
      const kind = r < 0.24 + progress * 0.14 ? 'skip' : r < 0.42 ? 'hook' : 'reel';
      const w = kind === 'hook' ? 30 : 34;
      const h = kind === 'hook' ? 44 : 46;
      const speedBase = 165 + progress * 145;
      items.push({
        kind,
        x: 34 + Math.random() * (W - 68),
        y: -36,
        w,
        h,
        vy: speedBase + Math.random() * 55 + (kind === 'hook' ? 40 : 0),
        rot: (Math.random() - 0.5) * 0.28,
        vrot: (Math.random() - 0.5) * 0.9
      });
    }

    function addBurst(x, y, color, text) {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 100;
        particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 30,
          r: 2 + Math.random() * 2, life: 0.45, maxLife: 0.45, color
        });
      }
      popups.push({ x, y: y - 10, vy: -52, text, color, life: 0.65, maxLife: 0.65 });
    }

    function endRun(reason) {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      const isNew = score > scores.catch;
      if (isNew) {
        scores.catch = score;
        saveScores();
      }
      if (overlayTitle) {
        overlayTitle.textContent = isNew ? `New Best: ${score}!` : `Score: ${score}`;
      }
      if (overlayDesc) {
        overlayDesc.textContent = `${reason} Best score: ${scores.catch} pts.`;
      }
      startBtn.innerHTML = 'Play Again <span>↻</span>';
      overlay.classList.remove('hidden');
      updateHUD();
      render();
    }

    function step(ts) {
      if (!running) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        endRun('25s cut complete!');
        return;
      }

      // Keyboard movement
      const keySpeed = 460;
      if (keys.left) catcher.targetX -= keySpeed * dt;
      if (keys.right) catcher.targetX += keySpeed * dt;
      catcher.targetX = Math.max(catcher.w / 2 + 8, Math.min(W - catcher.w / 2 - 8, catcher.targetX));
      catcher.x += (catcher.targetX - catcher.x) * Math.min(1, dt * 18);

      // Spawner
      spawnTimer -= dt;
      const progress = 1 - timeLeft / 25;
      if (spawnTimer <= 0) {
        spawnItem();
        spawnTimer = Math.max(0.32, 0.72 - progress * 0.34);
      }

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      // Update items & check collisions
      const catchTop = catcher.y - catcher.h / 2;
      const catchBot = catcher.y + catcher.h / 2;
      items = items.filter(it => {
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;

        const hitX = Math.abs(it.x - catcher.x) < (catcher.w / 2 + it.w / 2 - 6);
        const hitY = it.y + it.h / 2 >= catchTop && it.y - it.h / 2 <= catchBot;
        if (hitX && hitY) {
          if (it.kind === 'skip') {
            lives -= 1;
            combo = 0;
            shakeTimer = 0.25;
            sfx.miss();
            addBurst(it.x, catchTop, COLORS.red, 'SKIP −1');
            if (lives <= 0) {
              updateHUD();
              endRun('Out of lives!');
              return false;
            }
          } else {
            combo += 1;
            const mult = combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
            const base = it.kind === 'hook' ? 25 : 10;
            const gain = base * mult;
            score += gain;
            if (it.kind === 'hook') sfx.gold();
            else sfx.hit();
            addBurst(
              it.x,
              catchTop,
              it.kind === 'hook' ? COLORS.gold : COLORS.emerald,
              `+${gain}${mult > 1 ? ` (${mult}×)` : ''}`
            );
          }
          updateHUD();
          return false;
        }
        return it.y < H + 50;
      });

      particles.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.life -= dt;
      });
      particles = particles.filter(p => p.life > 0);

      popups.forEach(pop => {
        pop.y += pop.vy * dt;
        pop.life -= dt;
      });
      popups = popups.filter(pop => pop.life > 0);

      updateHUD();
      render();
      rafId = requestAnimationFrame(step);
    }

    function startRun() {
      score = 0;
      lives = 3;
      combo = 0;
      timeLeft = 25;
      items = [];
      popups = [];
      particles = [];
      spawnTimer = 0.15;
      shakeTimer = 0;
      catcher.x = W / 2;
      catcher.targetX = W / 2;
      overlay.classList.add('hidden');
      running = true;
      lastTs = 0;
      updateHUD();
      sfx.click();
      rafId = requestAnimationFrame(step);
    }

    function moveCatcherFromClientX(clientX) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const nx = ((clientX - rect.left) / rect.width) * W;
      catcher.targetX = Math.max(catcher.w / 2 + 8, Math.min(W - catcher.w / 2 - 8, nx));
    }

    canvas.addEventListener('pointermove', e => {
      if (running) moveCatcherFromClientX(e.clientX);
    });
    canvas.addEventListener('pointerdown', e => {
      if (running) moveCatcherFromClientX(e.clientX);
    });
    startBtn.addEventListener('click', startRun);

    window.addEventListener('keydown', e => {
      if (!isOpen || activeGame !== 'catch') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = true;
      }
    });
    window.addEventListener('keyup', e => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    });

    gameControllers.catch = {
      stop() {
        running = false;
        keys.left = false;
        keys.right = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        overlay.classList.remove('hidden');
      },
      renderIdle() {
        updateHUD();
        render();
      },
      onSpace() {
        if (!running) startRun();
      }
    };

    render();
  })();

  // =========================================================================
  // GAME 3: CUT TO THE BEAT (120 BPM editing timeline rhythm game)
  // =========================================================================
  (() => {
    const canvas = document.getElementById('beat-canvas');
    const actionBtn = document.getElementById('beat-action-btn');
    const scoreEl = document.getElementById('beat-score');
    const comboEl = document.getElementById('beat-combo');
    const gradeEl = document.getElementById('beat-grade');
    const feedbackEl = document.getElementById('beat-feedback');
    if (!canvas || !actionBtn) return;

    const W = 640;
    const H = 220;
    const RAZOR_X = 176;
    const PIXELS_PER_SEC = 280;
    const BEAT_SEC = 0.5; // 120 BPM
    const PERFECT_WINDOW = 0.085;
    const GOOD_WINDOW = 0.165;
    const ctx = setupHiDPI(canvas, W, H);

    // 16-beat Reels edit chart (beat indices in seconds offset from track start)
    const CHART_BEATS = [
      2, 3, 4, 5, 6, 7, 8, 9,
      10, 10.5, 11, 12,
      13, 13.5, 14, 15
    ];

    let running = false;
    let rafId = null;
    let startTs = 0;
    let elapsed = 0;
    let lastMetronomeBeat = -1;
    let score = 0;
    let combo = 0;
    let hits = 0;
    let perfects = 0;
    let razorFlash = 0;
    let razorColor = COLORS.emerald;
    let callout = { text: '', color: COLORS.emerald, life: 0 };
    let notes = [];

    function updateBeatStats() {
      if (scoreEl) scoreEl.textContent = String(score);
      if (comboEl) comboEl.textContent = `${combo}×`;
      if (gradeEl) {
        const done = notes.filter(n => n.state !== 'pending').length;
        if (!done) {
          gradeEl.textContent = '—';
        } else {
          const acc = (perfects + (hits - perfects) * 0.6) / done;
          gradeEl.textContent = acc >= 0.9 ? 'S' : acc >= 0.75 ? 'A' : acc >= 0.55 ? 'B' : 'C';
        }
      }
    }

    function drawTimeline() {
      ctx.clearRect(0, 0, W, H);

      // Track background
      ctx.fillStyle = '#081510';
      ctx.fillRect(0, 0, W, H);

      // Timecode ruler
      ctx.fillStyle = 'rgba(201, 185, 138, 0.08)';
      ctx.fillRect(0, 0, W, 32);
      ctx.strokeStyle = 'rgba(242, 239, 231, 0.1)';
      ctx.beginPath();
      ctx.moveTo(0, 32);
      ctx.lineTo(W, 32);
      ctx.stroke();

      // Scrolling ruler ticks every 0.5s beat
      const startBeat = Math.floor((elapsed - 1) / BEAT_SEC);
      const endBeat = startBeat + 10;
      ctx.font = '500 9.5px "DM Mono", monospace';
      ctx.textAlign = 'left';
      for (let b = startBeat; b <= endBeat; b++) {
        if (b < 0) continue;
        const bt = b * BEAT_SEC;
        const x = RAZOR_X + (bt - elapsed) * PIXELS_PER_SEC;
        if (x < -10 || x > W + 10) continue;
        ctx.strokeStyle = b % 2 === 0 ? 'rgba(201, 185, 138, 0.35)' : 'rgba(242, 239, 231, 0.12)';
        ctx.beginPath();
        ctx.moveTo(x, b % 2 === 0 ? 12 : 20);
        ctx.lineTo(x, H - 24);
        ctx.stroke();
        if (b % 2 === 0) {
          ctx.fillStyle = 'rgba(157, 176, 168, 0.65)';
          const sec = Math.floor(bt);
          const f = Math.round((bt - sec) * 24);
          ctx.fillText(`00:${String(sec).padStart(2, '0')}:${String(f).padStart(2, '0')}`, x + 4, 15);
        }
      }

      // Main video track lane
      const laneY = 58;
      const laneH = 68;
      ctx.fillStyle = 'rgba(18, 41, 33, 0.85)';
      ctx.fillRect(0, laneY, W, laneH);
      ctx.strokeStyle = 'rgba(44, 229, 138, 0.22)';
      ctx.strokeRect(0, laneY, W, laneH);

      // Audio waveform decoration lane
      const waveY = 142;
      const waveH = 40;
      ctx.fillStyle = 'rgba(201, 185, 138, 0.06)';
      ctx.fillRect(0, waveY, W, waveH);
      ctx.fillStyle = 'rgba(201, 185, 138, 0.32)';
      for (let i = 0; i < 64; i++) {
        const bx = i * 10;
        const phase = (bx - RAZOR_X) * 0.09 + elapsed * 7;
        const h = 6 + Math.abs(Math.sin(phase) * Math.cos(phase * 0.43)) * 28;
        ctx.fillRect(bx + 2, waveY + waveH / 2 - h / 2, 4, h);
      }

      // Sweet-spot target zone highlight around razor
      const goodW = GOOD_WINDOW * PIXELS_PER_SEC;
      ctx.fillStyle = 'rgba(44, 229, 138, 0.09)';
      ctx.fillRect(RAZOR_X - goodW, laneY, goodW * 2, laneH);

      // Scrolling beat cut markers
      notes.forEach(n => {
        const x = RAZOR_X + (n.time - elapsed) * PIXELS_PER_SEC;
        if (x < -40 || x > W + 40) return;

        const isDone = n.state !== 'pending';
        const color = n.state === 'perfect'
          ? COLORS.emerald
          : n.state === 'good'
            ? COLORS.gold
            : n.state === 'miss'
              ? COLORS.red
              : COLORS.cream;

        ctx.globalAlpha = isDone ? 0.38 : 1;
        // Clip card block
        ctx.fillStyle = n.state === 'miss' ? 'rgba(255,107,99,0.2)' : 'rgba(44,229,138,0.16)';
        ctx.fillRect(x - 14, laneY + 8, 28, laneH - 16);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x - 14, laneY + 8, 28, laneH - 16);

        // Diamond beat marker
        ctx.beginPath();
        ctx.moveTo(x, laneY + laneH / 2 - 11);
        ctx.lineTo(x + 11, laneY + laneH / 2);
        ctx.lineTo(x, laneY + laneH / 2 + 11);
        ctx.lineTo(x - 11, laneY + laneH / 2);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Fixed central razor playhead line
      ctx.save();
      ctx.strokeStyle = razorFlash > 0 ? razorColor : COLORS.emerald;
      ctx.lineWidth = razorFlash > 0 ? 4.5 : 3;
      ctx.shadowColor = razorFlash > 0 ? razorColor : COLORS.emerald;
      ctx.shadowBlur = razorFlash > 0 ? 18 : 8;
      ctx.beginPath();
      ctx.moveTo(RAZOR_X, 0);
      ctx.lineTo(RAZOR_X, H);
      ctx.stroke();
      ctx.restore();

      // Playhead cap triangle
      ctx.fillStyle = razorFlash > 0 ? razorColor : COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(RAZOR_X - 9, 0);
      ctx.lineTo(RAZOR_X + 9, 0);
      ctx.lineTo(RAZOR_X, 14);
      ctx.closePath();
      ctx.fill();

      // Floating callout text
      if (callout.life > 0) {
        ctx.globalAlpha = Math.min(1, callout.life * 2.2);
        ctx.font = '800 18px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = callout.color;
        ctx.fillText(callout.text, RAZOR_X, 49);
        ctx.globalAlpha = 1;
      }

      // Bottom label
      ctx.fillStyle = 'rgba(157, 176, 168, 0.72)';
      ctx.font = '500 10px "DM Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('120 BPM · REEL TIMELINE', 14, H - 8);
      ctx.textAlign = 'right';
      const remaining = notes.filter(n => n.state === 'pending').length;
      ctx.fillText(running ? `${remaining} ${remaining === 1 ? 'CUT' : 'CUTS'} LEFT` : 'READY', W - 14, H - 8);
    }

    function finishTrack() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      const acc = (perfects + (hits - perfects) * 0.6) / notes.length;
      const gradeLabel = acc >= 0.9
        ? 'S — Viral Editor'
        : acc >= 0.75
          ? 'A — Sharp Cut'
          : acc >= 0.55
            ? 'B — Clean Timeline'
            : 'C — Keep Trimming';
      const isNew = score > scores.beat;
      if (isNew) {
        scores.beat = score;
        saveScores();
      }
      actionBtn.innerHTML = 'Play Again <span>↻</span>';
      setFeedback(
        feedbackEl,
        `${gradeLabel} · ${score} pts (${perfects}/${notes.length} perfect)`,
        acc >= 0.75 ? 'hit' : 'close'
      );
      updateBeatStats();
      drawTimeline();
    }

    function step(ts) {
      if (!running) return;
      if (!startTs) startTs = ts;
      const nextElapsed = (ts - startTs) / 1000;
      const dt = Math.min(0.05, Math.max(0, nextElapsed - elapsed));
      elapsed = nextElapsed;

      // Subtle 120 BPM audio metronome pulse
      const beatIndex = Math.floor(elapsed / BEAT_SEC);
      if (beatIndex > lastMetronomeBeat && beatIndex <= 16) {
        lastMetronomeBeat = beatIndex;
        if (beatIndex % 2 === 0) sfx.kick();
        else sfx.hat();
      }

      // Mark missed notes that passed the razor
      notes.forEach(n => {
        if (n.state === 'pending' && elapsed - n.time > GOOD_WINDOW) {
          n.state = 'miss';
          combo = 0;
          callout = { text: 'MISS', color: COLORS.red, life: 0.45 };
          razorFlash = 0.2;
          razorColor = COLORS.red;
          updateBeatStats();
        }
      });

      if (razorFlash > 0) razorFlash = Math.max(0, razorFlash - dt);
      if (callout.life > 0) callout.life = Math.max(0, callout.life - dt);

      drawTimeline();

      const lastBeatTime = CHART_BEATS[CHART_BEATS.length - 1] * BEAT_SEC;
      if (elapsed > lastBeatTime + 0.65) {
        finishTrack();
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    function startBeat() {
      notes = CHART_BEATS.map(b => ({ time: b * BEAT_SEC, state: 'pending' }));
      score = 0;
      combo = 0;
      hits = 0;
      perfects = 0;
      elapsed = 0;
      lastMetronomeBeat = -1;
      startTs = 0;
      razorFlash = 0;
      callout = { text: '', color: COLORS.emerald, life: 0 };
      running = true;
      actionBtn.innerHTML = 'CUT! <span>|</span>';
      setFeedback(feedbackEl, 'Stay on the 120 BPM groove — hit CUT at the razor line!');
      updateBeatStats();
      ensureAudio();
      rafId = requestAnimationFrame(step);
    }

    function triggerBeat() {
      if (!running) {
        startBeat();
        return;
      }
      // Find closest pending note
      let best = null;
      let bestDiff = Infinity;
      for (const n of notes) {
        if (n.state !== 'pending') continue;
        const d = Math.abs(n.time - elapsed);
        if (d < bestDiff) {
          bestDiff = d;
          best = n;
        }
      }

      if (best && bestDiff <= GOOD_WINDOW) {
        combo += 1;
        hits += 1;
        const isPerfect = bestDiff <= PERFECT_WINDOW;
        best.state = isPerfect ? 'perfect' : 'good';
        if (isPerfect) perfects += 1;
        const pts = (isPerfect ? 100 : 50) * Math.min(4, 1 + Math.floor(combo / 4));
        score += pts;
        razorFlash = 0.25;
        razorColor = isPerfect ? COLORS.emerald : COLORS.gold;
        callout = {
          text: isPerfect ? `PERFECT +${pts}` : `GOOD +${pts}`,
          color: razorColor,
          life: 0.55
        };
        sfx.cut(isPerfect);
      } else {
        combo = 0;
        razorFlash = 0.2;
        razorColor = COLORS.red;
        callout = { text: 'EARLY / MISS', color: COLORS.red, life: 0.4 };
        sfx.miss();
      }
      updateBeatStats();
    }

    actionBtn.addEventListener('click', triggerBeat);
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      triggerBeat();
    });

    gameControllers.beat = {
      stop() {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        actionBtn.innerHTML = 'Start 120 BPM Edit <span>▶</span>';
      },
      renderIdle() {
        if (!notes.length) {
          notes = CHART_BEATS.map(b => ({ time: b * BEAT_SEC, state: 'pending' }));
        }
        updateBeatStats();
        drawTimeline();
      },
      onSpace() {
        triggerBeat();
      }
    };

    notes = CHART_BEATS.map(b => ({ time: b * BEAT_SEC, state: 'pending' }));
    drawTimeline();
  })();

  // Global keyboard shortcuts when modal is open
  window.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      gameControllers[activeGame]?.onSpace?.();
    }
  });

  updateScoreSummary();
})();
