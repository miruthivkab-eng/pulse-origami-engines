# Origami Engine Mechanics Reference

This document summarizes the deterministic node and blocker rules implemented in [`js/engine.js`](../js/engine.js).

## Grid & Wave Speed
- Logical drafting board: **9 columns × 6 rows** (`col` 0–8, `row` 0–5).
- Default wave propagation speed: **2.35 tiles/second** (Phase 27 runs faster at **2.85 tiles/second**).
- Win condition: all creature cores powered simultaneously, held for `0.48s` awakening delay.
- Lose condition: `pulsesLeft === 0` with zero waves in flight and zero waves stored inside capacitors.

## Connected Object Types
1. **Emitter (`emitter`)** — Fires a timed wave along its output direction(s), consuming **1 pulse**. Supports polarity (`vermilion` / `cobalt`) and keyboard shortcuts `1`–`4`.
2. **Fold Panel (`fold`)** — Hinged Mountain/Valley paper tile with two routing states. Can be **auto-flip** (snaps to alternate fold after a wave passes) or **locked** (toggled only by a linked relay).
3. **Splitter (`splitter`)** — Divides an incoming wave into multiple simultaneous outgoing waves.
4. **Capacitor (`capacitor`)** — Holds an incoming wave for `delay` seconds before re-emitting it to synchronize uneven paths.
5. **Inverter (`inverter`)** — Flips wave polarity between **Vermilion** and **Cobalt**.
6. **Relay (`relay`)** — Sends a mechanical snap along dotted brass links to toggle locked fold panels or raise sealed shutters.
7. **Creature Core (`creature`)** — Requires `required` matching-polarity wave hits. Optional `syncWindow` decays partial charge if waves arrive too far apart.

## Moving Blockers
- **Sliding Blocker (`sliding`)** — Smoothly oscillates sinusoidally between `from` and `to` grid coordinates with `period` and `phase`. Shatters any wave within `radius`.
- **Rhythmic Shutter (`shutter`)** — Opens and closes in place according to `period`, `phase`, and `duty` fraction (or stays sealed until toggled by a `relay`).
