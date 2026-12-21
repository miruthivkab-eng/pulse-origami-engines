// Pulse Origami Engines — Game Loop, Input Controller, HUD & Local Progress
import { createSimulation } from './engine.js';
import { LEVELS } from './levels.js';
import { OrigamiRenderer } from './renderer.js';
import { sound } from './audio.js';

const STORAGE_KEY = 'pulse_origami_engines_v1';

const canvas = document.getElementById('gameCanvas');
const renderer = new OrigamiRenderer(canvas);

const els = {
  hudPhaseBadge: document.getElementById('hudPhaseBadge'),
  pulsePips: document.getElementById('pulsePips'),
  pulsesCount: document.getElementById('pulsesCount'),
  foldsChip: document.getElementById('foldsChip'),
  foldsCount: document.getElementById('foldsCount'),
  chargeFill: document.getElementById('chargeFill'),
  chargeText: document.getElementById('chargeText'),
  footerCreature: document.getElementById('footerCreature'),
  footerTitle: document.getElementById('footerTitle'),
  footerHint: document.getElementById('footerHint'),
  btnPulse: document.getElementById('btnPulse'),
  btnHint: document.getElementById('btnHint'),
  btnSlow: document.getElementById('btnSlow'),
  btnMute: document.getElementById('btnMute'),
  btnHelp: document.getElementById('btnHelp'),
  btnPhases: document.getElementById('btnPhases'),
  btnRestart: document.getElementById('btnRestart'),
  titleOverlay: document.getElementById('titleOverlay'),
  winOverlay: document.getElementById('winOverlay'),
  loseOverlay: document.getElementById('loseOverlay'),
  helpOverlay: document.getElementById('helpOverlay'),
  mapOverlay: document.getElementById('mapOverlay'),
  winKicker: document.getElementById('winKicker'),
  winTitle: document.getElementById('winTitle'),
  winStars: document.getElementById('winStars'),
  winNote: document.getElementById('winNote'),
  winPulses: document.getElementById('winPulses'),
  winFolds: document.getElementById('winFolds'),
  winCleared: document.getElementById('winCleared'),
  loseReason: document.getElementById('loseReason'),
  phaseMapContainer: document.getElementById('phaseMapContainer'),
  btnStartL1: document.getElementById('btnStartL1'),
  btnStartL2: document.getElementById('btnStartL2'),
  btnOpenMapFromTitle: document.getElementById('btnOpenMapFromTitle'),
  btnNextPhase: document.getElementById('btnNextPhase'),
  btnWinReplay: document.getElementById('btnWinReplay'),
  btnWinMap: document.getElementById('btnWinMap'),
  btnLoseRetry: document.getElementById('btnLoseRetry'),
  btnLoseMap: document.getElementById('btnLoseMap'),
  btnJumpL1: document.getElementById('btnJumpL1'),
  btnJumpL2: document.getElementById('btnJumpL2'),
  btnResetProgress: document.getElementById('btnResetProgress'),
  btnCloseHelp: document.getElementById('btnCloseHelp'),
  btnCloseMap: document.getElementById('btnCloseMap'),
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { stars: {}, bestPulses: {} };
  } catch {
    return { stars: {}, bestPulses: {} };
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

const app = {
  phaseIndex: 0,
  sim: null,
  showHint: true,
  slowMo: false,
  started: false,
  wallTime: 0,
  lastFrame: 0,
  progress: loadProgress(),
};

function handleSimEvent(type, payload) {
  switch (type) {
    case 'pulse':
      sound.pulse();
      break;
    case 'fold':
      sound.fold(Boolean(payload?.byRelay));
      break;
    case 'autoFlip':
      sound.fold(true);
      break;
    case 'locked':
    case 'foldEmpty':
      sound.locked();
      break;
    case 'split':
      sound.split();
      break;
    case 'invert':
      sound.invert();
      break;
    case 'charge':
      sound.charge();
      break;
    case 'release':
      sound.release();
      break;
    case 'relay':
      sound.relay();
      break;
    case 'blocked':
      sound.blocked();
      break;
    case 'wrongColor':
      sound.wrongColor();
      break;
    case 'creatureHit':
      sound.creatureHit(payload.hits / Math.max(1, payload.required));
      break;
    case 'creaturePowered':
      sound.creaturePowered();
      break;
    case 'decay':
      sound.decay();
      break;
    case 'win':
      sound.win();
      onPhaseWin(payload);
      break;
    case 'lose':
      sound.lose();
      onPhaseLose(payload);
      break;
    default:
      break;
  }
  updateHud();
}

function loadPhase(index) {
  app.phaseIndex = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
  const level = LEVELS[app.phaseIndex];
  app.sim = createSimulation(level, { onEvent: handleSimEvent });
  // Auto-turn on subtle route preview for early Level 1 starter phases
  if (level.id <= 4) app.showHint = true;
  els.btnHint.classList.toggle('active', app.showHint);
  hideEndOverlays();
  updateHud();
}

function hideEndOverlays() {
  els.winOverlay.classList.add('hidden');
  els.loseOverlay.classList.add('hidden');
}

function updateHud() {
  const { sim } = app;
  if (!sim) return;
  const lvl = sim.state.level;

  els.hudPhaseBadge.textContent = `${lvl.actLabel} · ${lvl.id} / ${LEVELS.length}`;
  els.btnPhases.textContent = `Phases (${Object.keys(app.progress.stars).length}/${LEVELS.length})`;
  els.footerCreature.textContent = (lvl.creatureType || 'crane').toUpperCase();
  els.footerTitle.textContent = `Phase ${lvl.id} · ${lvl.title}`;
  els.footerHint.textContent = lvl.hint || lvl.subtitle;

  // Pulse pips
  els.pulsesCount.textContent = `${sim.state.pulsesLeft}`;
  const maxP = lvl.maxPulses;
  if (els.pulsePips.children.length !== maxP) {
    els.pulsePips.innerHTML = '';
    for (let i = 0; i < maxP; i++) {
      const pip = document.createElement('span');
      pip.className = 'pulse-pip';
      els.pulsePips.appendChild(pip);
    }
  }
  for (let i = 0; i < maxP; i++) {
    els.pulsePips.children[i].classList.toggle('spent', i >= sim.state.pulsesLeft);
  }

  // Fold limit chip
  if (sim.state.foldsLeft !== null) {
    els.foldsChip.style.display = 'flex';
    els.foldsCount.textContent = `${sim.state.foldsLeft} / ${lvl.maxFolds}`;
  } else {
    els.foldsChip.style.display = 'none';
  }

  // Core charge aggregate
  let hits = 0;
  let req = 0;
  for (const c of sim.state.creatures) {
    hits += c.hits;
    req += c.required || 1;
  }
  const pct = req > 0 ? Math.round((hits / req) * 100) : 0;
  els.chargeFill.style.width = `${pct}%`;
  els.chargeText.textContent = `${pct}%`;
}

function onPhaseWin(info) {
  const lvl = app.sim.state.level;
  const prevStars = app.progress.stars[lvl.id] || 0;
  app.progress.stars[lvl.id] = Math.max(prevStars, info.stars);
  const prevBest = app.progress.bestPulses[lvl.id];
  if (prevBest === undefined || info.pulsesUsed < prevBest) {
    app.progress.bestPulses[lvl.id] = info.pulsesUsed;
  }
  saveProgress(app.progress);

  const clearedCount = Object.keys(app.progress.stars).length;
  els.winKicker.textContent = lvl.id === 30 ? 'GRAND AUTOMATON AWAKENED' : `PHASE ${lvl.id} / 30 CLEARED`;
  els.winTitle.textContent = lvl.id === 30 ? 'Origami Leviathan Powered!' : `${lvl.title} Complete`;
  els.winStars.textContent = '★'.repeat(info.stars) + '☆'.repeat(3 - info.stars);
  els.winNote.textContent = info.stars === 3
    ? `Perfect efficiency — ${info.pulsesLeft} pulse${info.pulsesLeft === 1 ? '' : 's'} spared!`
    : `Finish with ${lvl.threeStarSpare ?? 1}+ spare pulse(s) for 3 stars.`;
  els.winPulses.textContent = `${info.pulsesUsed} / ${info.maxPulses}`;
  els.winFolds.textContent = `${info.foldsUsed}`;
  els.winCleared.textContent = `${clearedCount} / ${LEVELS.length}`;
  els.btnNextPhase.textContent = lvl.id < LEVELS.length ? 'Next Phase (N)' : 'Play Again (Phase 1)';
  els.winOverlay.classList.remove('hidden');
}

function onPhaseLose(info) {
  els.loseReason.textContent = info.reason || 'Pulse depleted — creature core remains underpowered.';
  els.loseOverlay.classList.remove('hidden');
}

function openPhaseMap() {
  const container = els.phaseMapContainer;
  container.innerHTML = '';

  const groups = [
    { label: 'LEVEL 1 · AWAKENING ROOM (PHASES 1–15) — FOLDING, PRISMS, POLARITY & RELAYS', items: LEVELS.slice(0, 15) },
    { label: 'LEVEL 2 · KINETIC SANCTUM (PHASES 16–30) — MOVING BLOCKERS & TIGHT LIMITS', items: LEVELS.slice(15, 30) },
  ];

  for (const g of groups) {
    const h = document.createElement('div');
    h.className = 'act-heading';
    h.textContent = g.label;
    container.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'phase-grid';
    for (const lvl of g.items) {
      const idx = lvl.id - 1;
      const st = app.progress.stars[lvl.id] || 0;
      const tile = document.createElement('button');
      tile.className = 'phase-tile';
      if (idx === app.phaseIndex) tile.classList.add('current');
      if (st > 0) tile.classList.add('cleared');
      const best = app.progress.bestPulses[lvl.id];
      tile.innerHTML = `
        <div class="num">
          <span>#${lvl.id}</span>
          <span class="tstars">${st > 0 ? '★'.repeat(st) : '·'}</span>
        </div>
        <div class="tname">${lvl.title}</div>
        ${best !== undefined ? `<div class="tmeta">Best: ${best}/${lvl.maxPulses}p</div>` : ''}
      `;
      tile.addEventListener('click', () => {
        app.started = true;
        els.titleOverlay.classList.add('hidden');
        els.mapOverlay.classList.add('hidden');
        loadPhase(idx);
      });
      grid.appendChild(tile);
    }
    container.appendChild(grid);
  }
  els.mapOverlay.classList.remove('hidden');
}

function closeAllDrawers() {
  els.mapOverlay.classList.add('hidden');
  els.helpOverlay.classList.add('hidden');
}

function getInteractiveNodes() {
  const list = [];
  for (const node of app.sim.state.nodeMap.values()) {
    if (node.type === 'emitter' || (node.type === 'fold' && !node.locked)) {
      list.push(node);
    }
  }
  return list;
}

function moveSelection(dx, dy) {
  const nodes = getInteractiveNodes();
  if (nodes.length === 0) return;
  const cur = app.sim.state.nodeMap.get(app.sim.state.selectedKey) || nodes[0];
  let best = null;
  let bestScore = Infinity;
  for (const n of nodes) {
    if (n.key === cur.key) continue;
    const vx = n.col - cur.col;
    const vy = n.row - cur.row;
    const proj = vx * dx + vy * dy;
    if (proj <= 0.1) continue;
    const perp = Math.abs(vx * dy - vy * dx);
    const score = proj + perp * 2.1;
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  if (best) {
    app.sim.state.selectedKey = best.key;
  }
}

function interactSelected() {
  const node = app.sim.state.nodeMap.get(app.sim.state.selectedKey);
  if (!node) {
    app.sim.fireEmitter(0);
    return;
  }
  if (node.type === 'fold') app.sim.toggleFold(node);
  else if (node.type === 'emitter') app.sim.fireEmitter(node);
}

// Pointer Input
canvas.addEventListener('pointermove', (e) => {
  const g = renderer.screenToGrid(e.clientX, e.clientY);
  if (!g || !app.sim) {
    renderer.hoverKey = null;
    canvas.style.cursor = 'default';
    return;
  }
  const node = app.sim.state.nodeMap.get(g.key);
  if (node && (node.type === 'fold' || node.type === 'emitter')) {
    renderer.hoverKey = g.key;
    canvas.style.cursor = node.locked ? 'not-allowed' : 'pointer';
  } else {
    renderer.hoverKey = null;
    canvas.style.cursor = 'default';
  }
});

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (!app.started || !app.sim) return;
  if (!els.mapOverlay.classList.contains('hidden')) return;
  if (app.sim.state.status !== 'playing') return;

  const g = renderer.screenToGrid(e.clientX, e.clientY);
  if (!g) return;
  const node = app.sim.state.nodeMap.get(g.key);
  if (!node) return;

  if (node.type === 'fold') {
    app.sim.state.selectedKey = node.key;
    app.sim.toggleFold(node);
    updateHud();
  } else if (node.type === 'emitter') {
    app.sim.state.selectedKey = node.key;
    app.sim.fireEmitter(node);
    updateHud();
  }
});

// Keyboard Input
window.addEventListener('keydown', (e) => {
  sound.unlock();
  const key = e.key.toLowerCase();

  if (key === 'escape') {
    closeAllDrawers();
    return;
  }

  if (key === 'p') {
    if (els.mapOverlay.classList.contains('hidden')) openPhaseMap();
    else closeAllDrawers();
    return;
  }

  if (key === '?') {
    els.helpOverlay.classList.toggle('hidden');
    return;
  }

  if (key === 'm') {
    sound.setMuted(!sound.muted);
    els.btnMute.classList.toggle('active', sound.muted);
    els.btnMute.textContent = sound.muted ? 'Muted' : 'SFX';
    return;
  }

  if (!app.started) {
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      app.started = true;
      els.titleOverlay.classList.add('hidden');
    }
    return;
  }

  if (!els.mapOverlay.classList.contains('hidden')) return;

  if (key === 'r') {
    e.preventDefault();
    loadPhase(app.phaseIndex);
    return;
  }

  if (key === 'n' && app.sim.state.status === 'won') {
    loadPhase(app.phaseIndex + 1);
    return;
  }

  if (key === 'h') {
    app.showHint = !app.showHint;
    els.btnHint.classList.toggle('active', app.showHint);
    return;
  }

  if (key === 's') {
    app.slowMo = !app.slowMo;
    els.btnSlow.classList.toggle('active', app.slowMo);
    return;
  }

  if (app.sim.state.status !== 'playing') {
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      if (app.sim.state.status === 'won') loadPhase(app.phaseIndex + 1);
      else loadPhase(app.phaseIndex);
    }
    return;
  }

  if (key === ' ' || key === 'e') {
    e.preventDefault();
    app.sim.fireEmitter(app.sim.state.activeEmitterIdx || 0);
    updateHud();
  } else if (key === '1' || key === '2' || key === '3' || key === '4') {
    const idx = Number(key) - 1;
    if (app.sim.emitters[idx]) {
      app.sim.state.activeEmitterIdx = idx;
      app.sim.state.selectedKey = app.sim.emitters[idx].key;
      app.sim.fireEmitter(idx);
      updateHud();
    }
  } else if (key === 'tab') {
    e.preventDefault();
    const ems = app.sim.emitters;
    if (ems.length > 0) {
      app.sim.state.activeEmitterIdx = (app.sim.state.activeEmitterIdx + 1) % ems.length;
      app.sim.state.selectedKey = ems[app.sim.state.activeEmitterIdx].key;
    }
  } else if (key === 'f' || key === 'enter') {
    e.preventDefault();
    interactSelected();
    updateHud();
  } else if (key === 'arrowleft' || key === 'a') {
    e.preventDefault();
    moveSelection(-1, 0);
  } else if (key === 'arrowright' || key === 'd') {
    e.preventDefault();
    moveSelection(1, 0);
  } else if (key === 'arrowup' || key === 'w') {
    e.preventDefault();
    moveSelection(0, -1);
  } else if (key === 'arrowdown') {
    e.preventDefault();
    moveSelection(0, 1);
  }
});

// UI Buttons
els.btnStartL1.addEventListener('click', () => {
  sound.unlock();
  app.started = true;
  els.titleOverlay.classList.add('hidden');
  loadPhase(0);
});
els.btnStartL2.addEventListener('click', () => {
  sound.unlock();
  app.started = true;
  els.titleOverlay.classList.add('hidden');
  loadPhase(15); // Phase 16 = Level 2 Advanced Stage
});
els.btnOpenMapFromTitle.addEventListener('click', openPhaseMap);
els.btnHelp.addEventListener('click', () => {
  els.mapOverlay.classList.add('hidden');
  els.helpOverlay.classList.toggle('hidden');
});
els.btnCloseHelp.addEventListener('click', () => els.helpOverlay.classList.add('hidden'));
els.btnPhases.addEventListener('click', openPhaseMap);
els.btnJumpL1.addEventListener('click', () => {
  app.started = true;
  els.titleOverlay.classList.add('hidden');
  closeAllDrawers();
  loadPhase(0);
});
els.btnJumpL2.addEventListener('click', () => {
  app.started = true;
  els.titleOverlay.classList.add('hidden');
  closeAllDrawers();
  loadPhase(15);
});
els.btnResetProgress.addEventListener('click', () => {
  app.progress = { stars: {}, bestPulses: {} };
  saveProgress(app.progress);
  openPhaseMap();
});
els.btnCloseMap.addEventListener('click', closeAllDrawers);
els.btnRestart.addEventListener('click', () => loadPhase(app.phaseIndex));
els.btnPulse.addEventListener('click', () => {
  if (!app.started) return;
  app.sim.fireEmitter(app.sim.state.activeEmitterIdx || 0);
  updateHud();
});
els.btnHint.addEventListener('click', () => {
  app.showHint = !app.showHint;
  els.btnHint.classList.toggle('active', app.showHint);
});
els.btnSlow.addEventListener('click', () => {
  app.slowMo = !app.slowMo;
  els.btnSlow.classList.toggle('active', app.slowMo);
});
els.btnMute.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  els.btnMute.classList.toggle('active', sound.muted);
  els.btnMute.textContent = sound.muted ? 'Muted' : 'SFX';
});
els.btnNextPhase.addEventListener('click', () => loadPhase(app.phaseIndex + 1));
els.btnWinReplay.addEventListener('click', () => loadPhase(app.phaseIndex));
els.btnWinMap.addEventListener('click', () => {
  hideEndOverlays();
  openPhaseMap();
});
els.btnLoseRetry.addEventListener('click', () => loadPhase(app.phaseIndex));
els.btnLoseMap.addEventListener('click', () => {
  hideEndOverlays();
  openPhaseMap();
});

// Animation Loop
function frame(now) {
  if (!app.lastFrame) app.lastFrame = now;
  const rawDt = Math.min((now - app.lastFrame) / 1000, 0.05);
  app.lastFrame = now;
  app.wallTime += rawDt;

  const simScale = app.slowMo ? 0.5 : 1;
  if (app.sim && els.mapOverlay.classList.contains('hidden')) {
    app.sim.step(rawDt * simScale);
    if (app.sim.state.status === 'playing') {
      updateHud();
    }
  }

  renderer.render(app.sim, { showHint: app.showHint, wallTime: app.wallTime });
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());

// Boot
renderer.resize();
loadPhase(0);
requestAnimationFrame(frame);
