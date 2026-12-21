# Contributing to Pulse Origami Engines

Thank you for helping refine **Pulse Origami Engines**!

## Adding or Tuning a Phase
1. Edit [`js/levels.js`](js/levels.js) using the compact grid helpers (`em`, `pipe`, `fold`, `split`, `cap`, `inv`, `relay`, `cr`, `slide`, `shut`).
2. Keep all nodes inside the `9 × 6` grid (`col` `0..8`, `row` `0..5`) with no overlapping coordinates.
3. Run the automated verification suite before opening a pull request:
   ```bash
   node tests/verify_levels.mjs
   node tests/unit_engine.mjs
   ```
4. Ensure every phase solves cleanly within its `maxPulses` and optional `maxFolds` limits, and confirm `js/*.js` pass `node --check`.
5. Update [`docs/PHASE_GUIDE.md`](docs/PHASE_GUIDE.md) if any phase title, budget, or hint changes.

## Design Guidelines
- Level 1 (**Phases 1–15**) introduces folding, splitters, capacitors, polarity inverters, and relays without moving blockers.
- Level 2 (**Phases 16–30**) layers moving obsidian shutters, rhythmic gatehouses, and tighter resource caps.
