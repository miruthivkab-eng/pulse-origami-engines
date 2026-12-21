// Automated headless verifier for all 30 Pulse Origami Engines phases
import { createSimulation, GRID_COLS, GRID_ROWS } from '../js/engine.js';
import { LEVELS } from '../js/levels.js';

function checkLayout(level) {
  const seen = new Set();
  const issues = [];
  for (const n of level.nodes) {
    if (n.col < 0 || n.col >= GRID_COLS || n.row < 0 || n.row >= GRID_ROWS) {
      issues.push(`Out of bounds node ${n.type} at (${n.col},${n.row})`);
    }
    const k = `${n.col},${n.row}`;
    if (seen.has(k)) {
      issues.push(`Duplicate node at (${n.col},${n.row})`);
    }
    seen.add(k);
  }
  const hasEm = level.nodes.some((n) => n.type === 'emitter');
  const hasCr = level.nodes.some((n) => n.type === 'creature');
  if (!hasEm) issues.push('Missing emitter');
  if (!hasCr) issues.push('Missing creature');
  return issues;
}

// Advance simulation by `sec` seconds in fixed 1/60s ticks
function runTicks(sim, sec) {
  const dt = 1 / 60;
  const steps = Math.ceil(sec / dt);
  for (let i = 0; i < steps; i++) {
    sim.step(dt);
    if (sim.state.status !== 'playing') break;
  }
}

// Search fold combinations (for all unlocked folds) and firing timings!
function solveLevel(level) {
  const unlockedIndices = level.nodes
    .map((n, i) => (n.type === 'fold' && !n.locked ? i : -1))
    .filter((i) => i >= 0);

  const numCombos = 1 << unlockedIndices.length;
  const emitterCount = level.nodes.filter((n) => n.type === 'emitter').length;
  const maxFolds = level.maxFolds ?? 99;

  for (let mask = 0; mask < numCombos; mask++) {
    // Count how many flips from initial state
    let flips = 0;
    const targetStates = new Map();
    for (let b = 0; b < unlockedIndices.length; b++) {
      const idx = unlockedIndices[b];
      const n = level.nodes[idx];
      const desired = (mask >> b) & 1;
      targetStates.set(`${n.col},${n.row}`, desired);
      if (desired !== (n.initialState ?? 0)) flips++;
    }
    if (flips > maxFolds) continue;

    // Candidate start times to test moving blockers
    const t0List = level.blockers.length === 0 ? [0] : [];
    if (level.blockers.length > 0) {
      for (let t = 0; t < 3.0; t += 0.1) t0List.push(Number(t.toFixed(2)));
    }

    for (const t0 of t0List) {
      const sim = createSimulation(level);
      // Apply manual folds
      for (const [key, desired] of targetStates.entries()) {
        const node = sim.state.nodeMap.get(key);
        if (node.state !== desired) sim.toggleFold(node);
      }
      runTicks(sim, t0);

      if (emitterCount === 1) {
        // Fire pulse 1
        sim.fireEmitter(0);
        runTicks(sim, 6.0);
        if (sim.state.status === 'won') {
          return { ok: true, pulses: sim.state.pulsesUsed, flips, t0 };
        }
        // If needs 2nd pulse, try firing at several delays!
        if (level.maxPulses >= 2) {
          const delays = level.blockers.length === 0 ? [0.45, 1.0, 2.0] : [0.45, 0.7, 0.95, 1.2, 1.45, 1.7, 1.95, 2.2, 2.45, 2.7];
          for (const d1 of delays) {
            const sim2 = createSimulation(level);
            for (const [key, desired] of targetStates.entries()) {
              const node = sim2.state.nodeMap.get(key);
              if (node.state !== desired) sim2.toggleFold(node);
            }
            runTicks(sim2, t0);
            sim2.fireEmitter(0);
            runTicks(sim2, d1);
            if (sim2.state.status === 'playing' && sim2.state.pulsesLeft > 0) {
              sim2.fireEmitter(0);
              runTicks(sim2, 4.2);
              if (sim2.state.status === 'won') {
                return { ok: true, pulses: sim2.state.pulsesUsed, flips, t0, d1 };
              }
            }
          }
        }
      } else {
        // 2 emitters: try firing e0 at t0 and e1 at t0 + d1
        const delays = level.blockers.length === 0 ? [0, 0.4, 1.4] : [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4];
        for (const d1 of delays) {
          const sim2 = createSimulation(level);
          for (const [key, desired] of targetStates.entries()) {
            const node = sim2.state.nodeMap.get(key);
            if (node.state !== desired) sim2.toggleFold(node);
          }
          runTicks(sim2, t0);
          sim2.fireEmitter(0);
          runTicks(sim2, d1);
          if (sim2.state.status === 'playing' && sim2.state.pulsesLeft > 0) {
            sim2.fireEmitter(1);
            runTicks(sim2, 4.2);
            if (sim2.state.status === 'won') {
              return { ok: true, pulses: sim2.state.pulsesUsed, flips, t0, d1 };
            }
          }
        }
      }
    }
  }
  return { ok: false };
}

console.log(`Verifying ${LEVELS.length} phases...`);
let allOk = true;
for (const level of LEVELS) {
  const layoutIssues = checkLayout(level);
  if (layoutIssues.length > 0) {
    console.error(`Phase ${level.id} (${level.title}) LAYOUT ERROR:`, layoutIssues);
    allOk = false;
    continue;
  }
  const res = solveLevel(level);
  if (res.ok) {
    console.log(`  PASS  Phase ${String(level.id).padStart(2, ' ')} [Act ${level.act}] ${level.title.padEnd(22)} pulses=${res.pulses}/${level.maxPulses} folds=${res.flips}${level.maxFolds !== undefined ? '/' + level.maxFolds : ''} t0=${res.t0}${res.d1 !== undefined ? ' d1=' + res.d1 : ''}`);
  } else {
    console.error(`  FAIL  Phase ${String(level.id).padStart(2, ' ')} [Act ${level.act}] ${level.title} — NO WINNING SOLUTION FOUND`);
    allOk = false;
  }
}

// Verify LOSE state triggers on Phase 1 when pulses are fired into dead-end
const loseSim = createSimulation(LEVELS[0]);
loseSim.fireEmitter(0);
runTicks(loseSim, 1.5);
loseSim.fireEmitter(0);
runTicks(loseSim, 1.5);
loseSim.fireEmitter(0);
runTicks(loseSim, 2.5);
if (loseSim.state.status === 'lost') {
  console.log(`  PASS  Lose-state check: "${loseSim.state.loseReason}"`);
} else {
  console.error(`  FAIL  Lose-state check: status=${loseSim.state.status}`);
  allOk = false;
}

if (!allOk) {
  process.exit(1);
}
console.log('\nALL 30 PHASES + LOSE STATE VERIFIED 100%!');
