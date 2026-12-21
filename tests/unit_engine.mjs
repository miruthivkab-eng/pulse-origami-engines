// Unit tests for Pulse Origami Engines deterministic simulation core
import assert from 'node:assert/strict';
import { createSimulation } from '../js/engine.js';

function runFor(sim, sec) {
  const dt = 1 / 60;
  for (let i = 0; i < Math.ceil(sec / dt); i++) {
    sim.step(dt);
    if (sim.state.status !== 'playing') break;
  }
}

// 1. Fold toggle, locked folds, and auto-flip
{
  const sim = createSimulation({
    id: 901,
    act: 1,
    actLabel: 'TEST',
    title: 'Fold Mechanics',
    maxPulses: 2,
    nodes: [
      { type: 'emitter', col: 0, row: 2, dir: 'E', color: 'vermilion' },
      { type: 'fold', col: 1, row: 2, states: [[['W', 'E']], [['W', 'S']]], initialState: 0, autoFlip: true },
      { type: 'fold', col: 2, row: 2, states: [[['W', 'E']], [['W', 'N']]], initialState: 0, locked: true },
      { type: 'creature', col: 3, row: 2, required: 1, ports: ['W'], color: 'any' },
    ],
    blockers: [],
  });

  const autoNode = sim.getNode(1, 2);
  const lockNode = sim.getNode(2, 2);

  assert.equal(sim.toggleFold(lockNode), false, 'Locked fold must refuse manual toggle');
  assert.equal(lockNode.state, 0);

  assert.equal(sim.toggleFold(autoNode), true, 'Unlocked fold must toggle manually');
  assert.equal(autoNode.state, 1);
  sim.toggleFold(autoNode);
  assert.equal(autoNode.state, 0);

  // Fire wave through auto-flip panel and confirm it snaps to state 1
  assert.equal(sim.fireEmitter(0), true);
  runFor(sim, 2.2);
  assert.equal(autoNode.state, 1, 'Auto-flip fold should switch state after pulse passes');
  assert.equal(sim.state.status, 'won', 'Wave should reach creature and win');
}

// 2. Splitter, capacitor delay, and inverter polarity
{
  const sim = createSimulation({
    id: 902,
    act: 1,
    actLabel: 'TEST',
    title: 'Split Cap Inv',
    maxPulses: 1,
    nodes: [
      { type: 'emitter', col: 0, row: 2, dir: 'E', color: 'vermilion' },
      { type: 'splitter', col: 1, row: 2, ins: ['W'], outs: ['N', 'S'] },
      { type: 'pipe', col: 1, row: 1, pairs: [['S', 'E']] },
      { type: 'capacitor', col: 2, row: 1, ins: ['W'], outs: ['E'], delay: 0.4 },
      { type: 'creature', col: 3, row: 1, required: 1, ports: ['W'], color: 'vermilion' },
      { type: 'pipe', col: 1, row: 3, pairs: [['N', 'E']] },
      { type: 'inverter', col: 2, row: 3, pairs: [['W', 'E']] },
      { type: 'creature', col: 3, row: 3, required: 1, ports: ['W'], color: 'cobalt' },
    ],
    blockers: [],
  });

  sim.fireEmitter(0);
  runFor(sim, 1.38);
  assert.equal(sim.getNode(2, 1).storedWaves.length, 1, 'Capacitor should store incoming wave');
  runFor(sim, 2.2);
  assert.equal(sim.state.status, 'won', 'Inverted cobalt and delayed vermilion waves should win');
}

// Wrong color must NOT power polarized core
{
  const sim = createSimulation({
    id: 903,
    act: 1,
    actLabel: 'TEST',
    title: 'Wrong Color',
    maxPulses: 1,
    nodes: [
      { type: 'emitter', col: 0, row: 2, dir: 'E', color: 'vermilion' },
      { type: 'creature', col: 1, row: 2, required: 1, ports: ['W'], color: 'cobalt' },
    ],
    blockers: [],
  });
  sim.fireEmitter(0);
  runFor(sim, 1.5);
  assert.equal(sim.state.status, 'lost', 'Wrong polarity should fail when pulse depleted');
}

console.log('Unit tests passed (folds, splitter, capacitor, inverter, polarity).');
