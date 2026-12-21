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
  runFor(sim, 1.5);
  assert.equal(autoNode.state, 1, 'Auto-flip fold should switch state after pulse passes');
  assert.equal(sim.state.status, 'won', 'Wave should reach creature and win');
}

console.log('Unit tests passed (folds, locked, auto-flip).');
