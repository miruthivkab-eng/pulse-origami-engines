# Pulse Origami Engines

A precision single-screen **2D pulse-driven origami simulation game** featuring **2 featured levels** and **30 verified-solvable phases**.

Send timed waves through connected folded surfaces, harmonic prisms, hourglass capacitors, polarity inverters, and jade relays to awaken articulated mechanical origami creatures—while dodging moving obsidian shutters under tight pulse and fold budgets.

---

## Features

- **Genre:** Hard Simulation / Mechanical Timing Puzzle
- **Core Mechanic:** Pulse-driven origami engines — flip hinged Mountain/Valley paper creases and fire timed wave packets across connected conduits.
- **2 Distinct Levels · 30 Playable Phases:**
  - **Level 1 — Awakening Room (Phases 1–15):** Calm starter stage introducing crease folding, auto-flip memory panels, prism splitters, hourglass capacitors, sync windows, polarity inverters (Vermilion/Cobalt), relays, locked folds, and crossover looms.
  - **Level 2 — Kinetic Sanctum (Phases 16–30):** Advanced stage with tighter pulse/fold resource limits, sliding obsidian blockers, rhythmic blinking gatehouses, dual-emitter synchronization, and the **Phase 30 Origami Leviathan** finale.
- **Tactile Washi Atelier Visuals:** Procedural washi paper texture, animated 2.5D crease flips, silk-ribbon pulse trails, relay link wires, and expressive unfolding creatures (Crane, Beetle, Moth, Leviathan).
- **Procedural Web Audio:** Crisp paper folds, brass pulse chimes, inverter harmonics, blocker shatter impacts, and creature awakening chords.
- **Controls & Accessibility:** Full mouse and keyboard support, instant restart (`R`), live path preview (`H`), optional `0.5×` precision slow motion (`S`), and local progress/star persistence (`localStorage`).

---

## Controls

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Fire active emitter | Click Emitter / **Pulse** button | `Space` or `E` |
| Fire specific emitter | Click Emitter | `1`–`4` (`Tab` to cycle) |
| Flip Origami Fold Panel | Click Fold Panel | `WASD` / Arrows + `F` or `Enter` |
| Instant Restart | **Restart** button | `R` |
| Next Phase (on win) | **Next Phase** button | `N` |
| Toggle Live Path Preview | **Path** button | `H` |
| Toggle `0.5×` Slow Motion | **0.5×** button | `S` |
| Open 30-Phase Map | **Phases (30)** button | `P` (`Esc` to close) |
| Toggle Audio | **SFX** button | `M` |

---

## Project Structure

```text
├── index.html            # Single-screen UI shell & overlays
├── styles.css            # Washi Atelier HUD, cards & responsive layout
├── js/
│   ├── engine.js         # Deterministic simulation core (shared with verifier)
│   ├── levels.js         # All 30 phases across Level 1 & Level 2
│   ├── renderer.js       # 2D Canvas renderer & procedural creatures
│   ├── audio.js          # Web Audio procedural sound effects
│   └── main.js           # Game loop, mouse/keyboard input & localStorage save
└── tests/
    └── verify_levels.mjs # Automated Node.js solvability verifier (30/30 + lose state)
```

---

## Run Locally & Verify

Run the full automated verification & unit test suite (uses Node.js):

```bash
npm test
# or individually:
node tests/verify_levels.mjs
node tests/unit_engine.mjs
```

Because the game uses ES modules (`type="module"`), serve the folder over HTTP:

```bash
npx serve .
```

Or deploy directly via **GitHub Pages** from the `main` branch root.

## Documentation
- [Mechanics Reference](docs/MECHANICS.md) — node types, polarity, sync windows, and moving blockers
- [30-Phase Guide](docs/PHASE_GUIDE.md) — stage-by-stage budgets, objectives, and tips
- [Contributing Guide](CONTRIBUTING.md) — how to add or tune phases and run checks

---

## Author

Built for **[miruthivkab-eng/pulse-origami-engines](https://github.com/miruthivkab-eng/pulse-origami-engines)** (`miruthivkab@gmail.com`).
