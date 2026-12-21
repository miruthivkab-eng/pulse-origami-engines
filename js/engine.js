// Pulse Origami Engines — Deterministic Simulation Core
// Shared between browser runtime and Node.js automated level verifier.

export const GRID_COLS = 9;
export const GRID_ROWS = 6;

export const DIRS = {
  N: { dx: 0, dy: -1, opp: 'S', angle: -Math.PI / 2 },
  E: { dx: 1, dy: 0, opp: 'W', angle: 0 },
  S: { dx: 0, dy: 1, opp: 'N', angle: Math.PI / 2 },
  W: { dx: -1, dy: 0, opp: 'E', angle: Math.PI },
};

export const DIR_LIST = ['N', 'E', 'S', 'W'];

export const COLORS = {
  neutral: 'neutral',
  vermilion: 'vermilion',
  cobalt: 'cobalt',
};

function keyOf(col, row) {
  return `${col},${row}`;
}

export function cloneLevel(level) {
  return JSON.parse(JSON.stringify(level));
}

export function computeBlockerState(blocker, simTime) {
  if (blocker.kind === 'shutter') {
    if (blocker.relayOpen) {
      return { x: blocker.col + 0.5, y: blocker.row + 0.5, closed: false, openAmt: 1 };
    }
    const period = blocker.period || 2.8;
    const phase = blocker.phase || 0;
    const duty = blocker.duty ?? 0.52; // fraction closed
    const u = ((simTime / period) + phase) % 1;
    const wrapped = u < 0 ? u + 1 : u;
    const closed = wrapped < duty;
    // Smooth openAmt for visuals
    let openAmt = closed ? 0 : 1;
    const edge = 0.08;
    if (wrapped < edge) openAmt = 1 - wrapped / edge;
    else if (Math.abs(wrapped - duty) < edge) openAmt = closed ? 0.5 - (duty - wrapped) / (2 * edge) : 0.5 + (wrapped - duty) / (2 * edge);
    else if (wrapped > 1 - edge) openAmt = (1 - wrapped) / edge;
    return {
      x: blocker.col + 0.5,
      y: blocker.row + 0.5,
      closed,
      openAmt: Math.max(0, Math.min(1, openAmt)),
      cycle: wrapped,
    };
  }

  // Sliding blocker along a track from (x1, y1) to (x2, y2) in grid-cell coordinates (tile centers are +0.5)
  const period = blocker.period || 3.0;
  const phase = blocker.phase || 0;
  const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * ((simTime / period) + phase));
  const x1 = blocker.from[0] + 0.5;
  const y1 = blocker.from[1] + 0.5;
  const x2 = blocker.to[0] + 0.5;
  const y2 = blocker.to[1] + 0.5;
  return {
    x: x1 + (x2 - x1) * wave,
    y: y1 + (y2 - y1) * wave,
    x1, y1, x2, y2,
    closed: !blocker.relayOpen,
    openAmt: blocker.relayOpen ? 1 : 0,
    cycle: wave,
  };
}

export function resolvePairsOutput(pairs, enterDir) {
  const outs = [];
  if (!pairs) return outs;
  for (const [a, b] of pairs) {
    if (a === enterDir) outs.push(b);
    else if (b === enterDir) outs.push(a);
  }
  return outs;
}

export function createSimulation(levelDef, hooks = {}) {
  const level = cloneLevel(levelDef);
  const nodeMap = new Map();
  const emitters = [];
  const creatures = [];
  const folds = [];

  for (const node of level.nodes) {
    const k = keyOf(node.col, node.row);
    const runtime = {
      ...node,
      key: k,
      state: node.initialState ?? 0,
      foldAnim: node.initialState ?? 0, // visual 0..1 interpolation
      flash: 0,
      cooldown: 0,
      hits: 0,
      decayTimer: 0,
      chargeVisual: 0,
      storedWaves: [], // for capacitor
      powered: false,
      pulseRing: 0,
    };
    nodeMap.set(k, runtime);
    if (node.type === 'emitter') emitters.push(runtime);
    if (node.type === 'creature') creatures.push(runtime);
    if (node.type === 'fold') folds.push(runtime);
  }

  const blockers = (level.blockers || []).map((b, idx) => ({
    ...b,
    id: b.id || `b${idx}`,
    relayOpen: Boolean(b.startOpen),
    hitFlash: 0,
    state: null,
  }));

  const state = {
    level,
    nodeMap,
    emitters,
    creatures,
    folds,
    blockers,
    waves: [],
    sparks: [],
    nextWaveId: 1,
    simTime: 0,
    pulsesLeft: level.maxPulses,
    pulsesUsed: 0,
    foldsLeft: level.maxFolds ?? null, // null = unlimited
    foldsUsed: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    loseReason: '',
    loseDelay: 0,
    winDelay: 0,
    waveSpeed: level.waveSpeed ?? 2.35, // grid tiles per second
    creatureAwakenAnim: 0,
    lastEvent: null,
    selectedKey: emitters[0] ? emitters[0].key : (folds[0] ? folds[0].key : null),
    activeEmitterIdx: 0,
  };

  for (const b of state.blockers) {
    b.state = computeBlockerState(b, 0);
  }

  const emit = (type, payload) => {
    if (hooks.onEvent) hooks.onEvent(type, payload);
  };

  function getNode(col, row) {
    return nodeMap.get(keyOf(col, row)) || null;
  }

  function spawnWave(col, row, dir, color = 'neutral', sourceId = null, progress = 0) {
    const d = DIRS[dir];
    if (!d) return;
    const wave = {
      id: state.nextWaveId++,
      fromCol: col,
      fromRow: row,
      toCol: col + d.dx,
      toRow: row + d.dy,
      dir,
      progress, // 0..1 between from and to
      color,
      sourceId,
      trail: [{ x: col + 0.5, y: row + 0.5 }],
      alive: true,
    };
    state.waves.push(wave);
    return wave;
  }

  function spawnSparks(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.2;
      state.sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
        size: 0.04 + Math.random() * 0.055,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
      });
    }
  }

  function fireEmitter(emitterOrIdx) {
    if (state.status !== 'playing') return false;
    let emitter = null;
    if (typeof emitterOrIdx === 'number') emitter = emitters[emitterOrIdx];
    else if (typeof emitterOrIdx === 'string') emitter = nodeMap.get(emitterOrIdx);
    else emitter = emitterOrIdx;

    if (!emitter || emitter.type !== 'emitter') return false;
    if (state.pulsesLeft <= 0) {
      emit('empty', { emitter });
      return false;
    }
    if (emitter.cooldown > 0.001) return false;

    const dirs = Array.isArray(emitter.dirs) ? emitter.dirs : [emitter.dir || 'E'];
    state.pulsesLeft -= 1;
    state.pulsesUsed += 1;
    emitter.cooldown = emitter.reload ?? 0.32;
    emitter.flash = 1;
    emitter.pulseRing = 1;

    for (const dir of dirs) {
      spawnWave(emitter.col, emitter.row, dir, emitter.color || 'vermilion', emitter.key, 0.02);
    }
    spawnSparks(emitter.col + 0.5, emitter.row + 0.5, emitter.color || 'vermilion', 8);
    emit('pulse', { emitter, pulsesLeft: state.pulsesLeft });
    return true;
  }

  function toggleFold(nodeOrKey, byRelay = false) {
    if (state.status !== 'playing') return false;
    const node = typeof nodeOrKey === 'string' ? nodeMap.get(nodeOrKey) : nodeOrKey;
    if (!node || node.type !== 'fold') return false;
    if (!byRelay && node.locked) {
      node.flash = 0.55;
      emit('locked', { node });
      return false;
    }
    if (!byRelay && state.foldsLeft !== null && state.foldsLeft <= 0) {
      emit('foldEmpty', { node });
      return false;
    }

    const numStates = node.states ? node.states.length : 2;
    node.state = (node.state + 1) % numStates;
    node.flash = 0.9;
    node.pulseRing = 0.85;
    if (!byRelay) {
      state.foldsUsed += 1;
      if (state.foldsLeft !== null) state.foldsLeft -= 1;
    }
    spawnSparks(node.col + 0.5, node.row + 0.5, byRelay ? 'cobalt' : 'gold', 5);
    emit('fold', { node, byRelay });
    return true;
  }

  function triggerRelay(node) {
    node.flash = 1;
    node.pulseRing = 1;
    const targets = node.targets || [];
    for (const tid of targets) {
      // Check node id or key
      for (const n of nodeMap.values()) {
        if ((n.id === tid || n.key === tid) && n.type === 'fold') {
          toggleFold(n, true);
        }
      }
      // Check blocker id
      for (const b of blockers) {
        if (b.id === tid) {
          b.relayOpen = !b.relayOpen;
          b.hitFlash = 1;
          spawnSparks(b.state.x, b.state.y, 'jade', 8);
        }
      }
    }
    emit('relay', { node });
  }

  function handleWaveArrival(wave) {
    const node = getNode(wave.toCol, wave.toRow);
    const hitX = wave.toCol + 0.5;
    const hitY = wave.toRow + 0.5;

    if (!node) {
      spawnSparks(hitX, hitY, 'ink', 7);
      emit('dissipate', { x: hitX, y: hitY });
      wave.alive = false;
      return;
    }

    const enterDir = DIRS[wave.dir].opp;
    wave.alive = false;

    if (node.type === 'pipe') {
      const outs = resolvePairsOutput(node.pairs, enterDir);
      if (outs.length === 0) {
        spawnSparks(hitX, hitY, 'ink', 7);
        emit('dissipate', { x: hitX, y: hitY });
        return;
      }
      node.flash = 0.6;
      for (const outDir of outs) {
        spawnWave(node.col, node.row, outDir, wave.color, wave.sourceId, 0);
      }
      return;
    }

    if (node.type === 'fold') {
      const pairs = node.states[node.state];
      const outs = resolvePairsOutput(pairs, enterDir);
      if (outs.length === 0) {
        node.flash = 0.45;
        spawnSparks(hitX, hitY, 'ink', 8);
        emit('dissipate', { x: hitX, y: hitY });
        return;
      }
      node.flash = 0.85;
      node.pulseRing = 0.65;
      for (const outDir of outs) {
        spawnWave(node.col, node.row, outDir, wave.color, wave.sourceId, 0);
      }
      if (node.autoFlip) {
        const numStates = node.states.length;
        node.state = (node.state + 1) % numStates;
        spawnSparks(hitX, hitY, 'gold', 5);
        emit('autoFlip', { node });
      }
      return;
    }

    if (node.type === 'splitter') {
      const allowedIn = node.ins || ['N', 'E', 'S', 'W'];
      if (!allowedIn.includes(enterDir)) {
        spawnSparks(hitX, hitY, 'ink', 6);
        return;
      }
      node.flash = 1;
      node.pulseRing = 0.9;
      let outs = [];
      if (node.map && node.map[enterDir]) {
        outs = node.map[enterDir];
      } else {
        outs = (node.outs || []).filter((d) => d !== enterDir);
      }
      for (const outDir of outs) {
        spawnWave(node.col, node.row, outDir, wave.color, wave.sourceId, 0);
      }
      spawnSparks(hitX, hitY, wave.color, 7);
      emit('split', { node });
      return;
    }

    if (node.type === 'inverter') {
      const outs = resolvePairsOutput(node.pairs || [['W', 'E'], ['N', 'S']], enterDir);
      if (outs.length === 0) {
        spawnSparks(hitX, hitY, 'ink', 6);
        return;
      }
      let nextColor = wave.color;
      if (node.setColor) {
        nextColor = node.setColor;
      } else {
        nextColor = wave.color === 'vermilion' ? 'cobalt' : wave.color === 'cobalt' ? 'vermilion' : 'cobalt';
      }
      node.flash = 1;
      node.pulseRing = 0.95;
      for (const outDir of outs) {
        spawnWave(node.col, node.row, outDir, nextColor, wave.sourceId, 0);
      }
      spawnSparks(hitX, hitY, nextColor, 9);
      emit('invert', { node, color: nextColor });
      return;
    }

    if (node.type === 'capacitor') {
      const allowedIn = node.ins || ['N', 'E', 'S', 'W'];
      if (!allowedIn.includes(enterDir)) {
        spawnSparks(hitX, hitY, 'ink', 6);
        return;
      }
      const outs = node.outs || [node.out || 'E'];
      node.storedWaves.push({
        remaining: node.delay ?? 0.9,
        total: node.delay ?? 0.9,
        color: wave.color,
        outs: outs.filter((d) => d !== enterDir || node.allowBack),
        sourceId: wave.sourceId,
      });
      node.flash = 0.95;
      node.pulseRing = 0.7;
      spawnSparks(hitX, hitY, 'jade', 6);
      emit('charge', { node });
      return;
    }

    if (node.type === 'relay') {
      const outs = node.pairs ? resolvePairsOutput(node.pairs, enterDir) : [];
      triggerRelay(node);
      for (const outDir of outs) {
        spawnWave(node.col, node.row, outDir, wave.color, wave.sourceId, 0);
      }
      return;
    }

    if (node.type === 'creature') {
      const acceptPorts = node.ports || ['N', 'E', 'S', 'W'];
      if (!acceptPorts.includes(enterDir)) {
        spawnSparks(hitX, hitY, 'ink', 8);
        emit('dissipate', { x: hitX, y: hitY });
        return;
      }
      const reqColor = node.color || 'any';
      if (reqColor !== 'any' && wave.color !== reqColor) {
        node.flash = 0.9;
        spawnSparks(hitX, hitY, 'ink', 14);
        emit('wrongColor', { node, expected: reqColor, got: wave.color });
        return;
      }
      const req = node.required || 1;
      node.hits = Math.min(req, node.hits + 1);
      node.flash = 1.2;
      node.pulseRing = 1.2;
      if (node.hits >= req) {
        node.powered = true;
        node.decayTimer = 0;
        spawnSparks(hitX, hitY, 'gold', 18);
        emit('creaturePowered', { node });
      } else {
        node.decayTimer = node.syncWindow || 0;
        spawnSparks(hitX, hitY, wave.color, 12);
        emit('creatureHit', { node, hits: node.hits, required: req });
      }
      return;
    }

    // Any other node (e.g., emitter hit) dissipates wave
    spawnSparks(hitX, hitY, 'ink', 6);
  }

  function hasPendingEnergy() {
    if (state.waves.some((w) => w.alive)) return true;
    for (const n of state.nodeMap.values()) {
      if (n.type === 'capacitor' && n.storedWaves.length > 0) return true;
    }
    return false;
  }

  function checkEndConditions(dt) {
    if (state.status !== 'playing') {
      if (state.status === 'won') {
        state.creatureAwakenAnim = Math.min(1, state.creatureAwakenAnim + dt * 1.45);
      }
      return;
    }

    // Check WIN
    const allPowered = creatures.length > 0 && creatures.every((c) => c.powered);
    if (allPowered) {
      state.winDelay += dt;
      state.creatureAwakenAnim = Math.min(1, state.creatureAwakenAnim + dt * 1.6);
      if (state.winDelay >= 0.48) {
        state.status = 'won';
        emit('win', {
          pulsesUsed: state.pulsesUsed,
          pulsesLeft: state.pulsesLeft,
          maxPulses: level.maxPulses,
          foldsUsed: state.foldsUsed,
          stars: computeStars(),
        });
      }
      return;
    }

    // Check LOSE: no pulses left AND no waves in flight or stored in capacitors
    if (state.pulsesLeft <= 0 && !hasPendingEnergy()) {
      // Wait for any remaining sync-window decay? No, if no waves remain and not all powered,
      // additional hits cannot arrive!
      state.loseDelay += dt;
      if (state.loseDelay >= 0.45) {
        state.status = 'lost';
        const hadWrongHit = state.lastEvent === 'wrongColor';
        const hadBlocked = state.lastEvent === 'blocked';
        const hadDecay = creatures.some((c) => !c.powered && c.hits > 0 && c.syncWindow > 0);
        if (hadDecay) {
          state.loseReason = 'Sync window missed — creature charge decayed.';
        } else if (hadBlocked) {
          state.loseReason = 'Pulse depleted — wave shattered by moving blocker.';
        } else if (hadWrongHit) {
          state.loseReason = 'Pulse depleted — wrong wave polarity reached core.';
        } else {
          state.loseReason = 'Pulse depleted — creature core remains underpowered.';
        }
        emit('lose', { reason: state.loseReason });
      }
    } else {
      state.loseDelay = 0;
    }
  }

  function computeStars() {
    const spare = state.pulsesLeft;
    if (spare >= (level.threeStarSpare ?? 1)) return 3;
    if (state.pulsesUsed <= level.maxPulses - 1) return 2;
    return level.maxPulses === 1 ? 3 : 2;
  }

  function step(dt) {
    const clamped = Math.min(Math.max(dt, 0), 0.05);
    state.simTime += clamped;

    // Update blockers first
    for (const b of blockers) {
      b.state = computeBlockerState(b, state.simTime);
      b.hitFlash = Math.max(0, b.hitFlash - clamped * 3);
    }

    // Update node animations, cooldowns, capacitors, and creature decay
    for (const node of state.nodeMap.values()) {
      node.flash = Math.max(0, node.flash - clamped * 2.8);
      node.pulseRing = Math.max(0, node.pulseRing - clamped * 2.0);
      node.cooldown = Math.max(0, node.cooldown - clamped);
      if (node.type === 'fold') {
        const diff = node.state - node.foldAnim;
        node.foldAnim += diff * Math.min(1, clamped * 16);
      }
      if (node.type === 'capacitor' && node.storedWaves.length > 0 && state.status === 'playing') {
        const keep = [];
        for (const sw of node.storedWaves) {
          sw.remaining -= clamped;
          if (sw.remaining <= 0) {
            node.flash = 1;
            node.pulseRing = 0.9;
            for (const outDir of sw.outs) {
              spawnWave(node.col, node.row, outDir, sw.color, sw.sourceId, 0);
            }
            spawnSparks(node.col + 0.5, node.row + 0.5, sw.color, 7);
            emit('release', { node });
          } else {
            keep.push(sw);
          }
        }
        node.storedWaves = keep;
      }
      if (node.type === 'creature') {
        const req = node.required || 1;
        const target = node.hits / req;
        node.chargeVisual += (target - node.chargeVisual) * Math.min(1, clamped * 10);
        if (!node.powered && node.hits > 0 && node.syncWindow > 0 && state.status === 'playing') {
          node.decayTimer -= clamped;
          if (node.decayTimer <= 0) {
            node.hits = Math.max(0, node.hits - 1);
            node.decayTimer = node.hits > 0 ? node.syncWindow : 0;
            node.flash = 0.85;
            spawnSparks(node.col + 0.5, node.row + 0.5, 'ink', 8);
            emit('decay', { node });
          }
        }
      }
    }

    // Move waves & check moving blocker collisions
    if (state.status === 'playing') {
      const ds = state.waveSpeed * clamped;
      for (const wave of state.waves) {
        if (!wave.alive) continue;
        wave.progress += ds;
        const wx = wave.fromCol + 0.5 + (wave.toCol - wave.fromCol) * Math.min(wave.progress, 1);
        const wy = wave.fromRow + 0.5 + (wave.toRow - wave.fromRow) * Math.min(wave.progress, 1);
        wave.trail.push({ x: wx, y: wy });
        if (wave.trail.length > 16) wave.trail.shift();

        // Check bounds
        if (wave.toCol < 0 || wave.toCol >= GRID_COLS || wave.toRow < 0 || wave.toRow >= GRID_ROWS) {
          if (wave.progress >= 0.55) {
            wave.alive = false;
            spawnSparks(wx, wy, 'ink', 7);
            emit('dissipate', { x: wx, y: wy });
          }
          continue;
        }

        // Check blocker collision
        let blocked = false;
        for (const b of blockers) {
          if (!b.state.closed) continue;
          const rad = b.radius ?? 0.34;
          const dx = wx - b.state.x;
          const dy = wy - b.state.y;
          if (dx * dx + dy * dy <= rad * rad) {
            wave.alive = false;
            b.hitFlash = 1;
            state.lastEvent = 'blocked';
            spawnSparks(wx, wy, 'vermilion', 14);
            emit('blocked', { blocker: b, x: wx, y: wy });
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        if (wave.progress >= 1) {
          handleWaveArrival(wave);
        }
      }
    }

    // Filter dead waves
    state.waves = state.waves.filter((w) => w.alive);

    // Update sparks
    for (const s of state.sparks) {
      s.x += s.vx * clamped;
      s.y += s.vy * clamped;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.life -= clamped;
      s.rot += s.vrot * clamped;
    }
    state.sparks = state.sparks.filter((s) => s.life > 0);

    checkEndConditions(clamped);
  }

  // Compute live static path preview for hint overlay (ignores timing of moving blockers)
  function computePreviewPaths(maxSteps = 42) {
    const paths = [];
    for (const em of emitters) {
      const dirs = Array.isArray(em.dirs) ? em.dirs : [em.dir || 'E'];
      for (const dir of dirs) {
        const queue = [{ col: em.col, row: em.row, dir, color: em.color || 'vermilion', steps: 0 }];
        const visited = new Set();
        while (queue.length > 0) {
          const cur = queue.shift();
          if (cur.steps > maxSteps) continue;
          const vk = `${cur.col},${cur.row},${cur.dir},${cur.color}`;
          if (visited.has(vk)) continue;
          visited.add(vk);
          const d = DIRS[cur.dir];
          const nc = cur.col + d.dx;
          const nr = cur.row + d.dy;
          if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
          paths.push({ x1: cur.col + 0.5, y1: cur.row + 0.5, x2: nc + 0.5, y2: nr + 0.5, color: cur.color });
          const nextNode = getNode(nc, nr);
          if (!nextNode) continue;
          const enterDir = d.opp;
          if (nextNode.type === 'pipe') {
            for (const o of resolvePairsOutput(nextNode.pairs, enterDir)) {
              queue.push({ col: nc, row: nr, dir: o, color: cur.color, steps: cur.steps + 1 });
            }
          } else if (nextNode.type === 'fold') {
            for (const o of resolvePairsOutput(nextNode.states[nextNode.state], enterDir)) {
              queue.push({ col: nc, row: nr, dir: o, color: cur.color, steps: cur.steps + 1 });
            }
          } else if (nextNode.type === 'splitter') {
            const outs = (nextNode.map && nextNode.map[enterDir]) || (nextNode.outs || []).filter((od) => od !== enterDir);
            for (const o of outs) {
              queue.push({ col: nc, row: nr, dir: o, color: cur.color, steps: cur.steps + 1 });
            }
          } else if (nextNode.type === 'inverter') {
            const nextColor = nextNode.setColor || (cur.color === 'vermilion' ? 'cobalt' : 'vermilion');
            for (const o of resolvePairsOutput(nextNode.pairs || [['W', 'E'], ['N', 'S']], enterDir)) {
              queue.push({ col: nc, row: nr, dir: o, color: nextColor, steps: cur.steps + 1 });
            }
          } else if (nextNode.type === 'capacitor') {
            const allowedIn = nextNode.ins || ['N', 'E', 'S', 'W'];
            if (allowedIn.includes(enterDir)) {
              const outs = nextNode.outs || [nextNode.out || 'E'];
              for (const o of outs) {
                queue.push({ col: nc, row: nr, dir: o, color: cur.color, steps: cur.steps + 1 });
              }
            }
          } else if (nextNode.type === 'relay' && nextNode.pairs) {
            for (const o of resolvePairsOutput(nextNode.pairs, enterDir)) {
              queue.push({ col: nc, row: nr, dir: o, color: cur.color, steps: cur.steps + 1 });
            }
          }
        }
      }
    }
    return paths;
  }

  return {
    state,
    step,
    fireEmitter,
    toggleFold,
    getNode,
    computePreviewPaths,
  };
}
