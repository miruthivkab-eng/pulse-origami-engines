// Pulse Origami Engines — Tactile Washi Atelier 2D Canvas Renderer
import { GRID_COLS, GRID_ROWS, DIRS } from './engine.js';

const PALETTE = {
  desk: '#1b1815',
  paperLight: '#f6f0e4',
  paperMid: '#ece2cf',
  paperEdge: '#dfd1b8',
  ink: '#201e1c',
  inkSoft: 'rgba(42, 36, 29, 0.56)',
  inkFaint: 'rgba(72, 58, 42, 0.14)',
  brass: '#b8832a',
  brassLight: '#e0b354',
  brassDark: '#6e4b14',
  vermilion: '#d64527',
  vermilionGlow: 'rgba(214, 69, 39, 0.42)',
  cobalt: '#2161a8',
  cobaltGlow: 'rgba(33, 97, 168, 0.42)',
  jade: '#1d7a5b',
  jadeGlow: 'rgba(29, 122, 91, 0.35)',
  obsidian: '#292e36',
  obsidianEdge: '#47505c',
  gold: '#e8b948',
};

function colorHex(c) {
  if (c === 'vermilion') return PALETTE.vermilion;
  if (c === 'cobalt') return PALETTE.cobalt;
  if (c === 'jade') return PALETTE.jade;
  if (c === 'gold') return PALETTE.gold;
  if (c === 'ink') return '#4b453e';
  return PALETTE.brass;
}

function colorGlow(c) {
  if (c === 'vermilion') return PALETTE.vermilionGlow;
  if (c === 'cobalt') return PALETTE.cobaltGlow;
  if (c === 'jade') return PALETTE.jadeGlow;
  return 'rgba(212, 162, 56, 0.36)';
}

export class OrigamiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.board = { x: 0, y: 0, w: 0, h: 0, tile: 64 };
    this.paperPattern = null;
    this.hoverKey = null;
    this.buildPaperTexture();
  }

  buildPaperTexture() {
    const off = document.createElement('canvas');
    off.width = 240;
    off.height = 240;
    const octx = off.getContext('2d');
    octx.fillStyle = PALETTE.paperLight;
    octx.fillRect(0, 0, 240, 240);

    // Subtle organic washi fibers
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 240;
      const y = Math.random() * 240;
      const len = 4 + Math.random() * 14;
      const ang = Math.random() * Math.PI * 2;
      octx.strokeStyle = i % 3 === 0 ? 'rgba(255,252,244,0.55)' : 'rgba(130,108,78,0.06)';
      octx.lineWidth = Math.random() * 1.1 + 0.3;
      octx.beginPath();
      octx.moveTo(x, y);
      octx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      octx.stroke();
    }
    // Fine speckles
    for (let i = 0; i < 280; i++) {
      octx.fillStyle = i % 4 === 0 ? 'rgba(110,88,60,0.05)' : 'rgba(255,255,255,0.22)';
      octx.fillRect(Math.random() * 240, Math.random() * 240, 1.2, 1.2);
    }
    this.paperPattern = this.ctx.createPattern(off, 'repeat');
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(240, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);

    const padX = Math.max(18, w * 0.04);
    const padY = Math.max(14, h * 0.045);
    const tile = Math.floor(Math.min((w - padX * 2) / GRID_COLS, (h - padY * 2) / GRID_ROWS));
    const bw = tile * GRID_COLS;
    const bh = tile * GRID_ROWS;
    this.board = {
      x: Math.round((w - bw) / 2),
      y: Math.round((h - bh) / 2),
      w: bw,
      h: bh,
      tile,
      cw: w,
      ch: h,
    };
  }

  screenToGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const col = Math.floor((x - this.board.x) / this.board.tile);
    const row = Math.floor((y - this.board.y) / this.board.tile);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return { col, row, key: `${col},${row}` };
  }

  gridToPx(gx, gy) {
    return {
      x: this.board.x + gx * this.board.tile,
      y: this.board.y + gy * this.board.tile,
    };
  }

  render(sim, opts = {}) {
    const { ctx, board } = this;
    const { tile } = board;
    const showHint = Boolean(opts.showHint);
    const time = opts.wallTime || sim.state.simTime;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Warm desk surround
    const bgGrad = ctx.createRadialGradient(
      board.cw * 0.5, board.ch * 0.45, Math.min(board.w, board.h) * 0.1,
      board.cw * 0.5, board.ch * 0.5, Math.max(board.cw, board.ch) * 0.72,
    );
    bgGrad.addColorStop(0, '#2a241e');
    bgGrad.addColorStop(1, '#14110f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, board.cw, board.ch);

    // 2. Washi paper board with soft elevated drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    this.roundRect(ctx, board.x - 10, board.y - 10, board.w + 20, board.h + 20, 12);
    ctx.fillStyle = this.paperPattern || PALETTE.paperLight;
    ctx.fill();
    ctx.restore();

    // Soft vignette on paper
    ctx.save();
    this.roundRect(ctx, board.x - 10, board.y - 10, board.w + 20, board.h + 20, 12);
    ctx.clip();
    const pGrad = ctx.createRadialGradient(
      board.x + board.w * 0.5, board.y + board.h * 0.45, tile * 0.5,
      board.x + board.w * 0.5, board.y + board.h * 0.5, Math.max(board.w, board.h) * 0.75,
    );
    pGrad.addColorStop(0, 'rgba(255,252,245,0.22)');
    pGrad.addColorStop(1, 'rgba(130,98,62,0.18)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(board.x - 10, board.y - 10, board.w + 20, board.h + 20);

    // Decorative architectural compass circles
    ctx.strokeStyle = 'rgba(128, 98, 60, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(board.x + board.w * 0.5, board.y + board.h * 0.5, tile * 2.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(board.x + board.w * 0.5, board.y + board.h * 0.5, tile * 3.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Double brass border frame
    ctx.strokeStyle = 'rgba(122, 92, 50, 0.45)';
    ctx.lineWidth = 1.6;
    this.roundRect(ctx, board.x - 10, board.y - 10, board.w + 20, board.h + 20, 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(184, 131, 42, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(board.x, board.y, board.w, board.h);

    // 3. Crease grid lines & intersection registration marks
    ctx.strokeStyle = PALETTE.inkFaint;
    ctx.lineWidth = 1;
    for (let c = 1; c < GRID_COLS; c++) {
      const x = board.x + c * tile;
      ctx.beginPath();
      ctx.moveTo(x, board.y);
      ctx.lineTo(x, board.y + board.h);
      ctx.stroke();
    }
    for (let r = 1; r < GRID_ROWS; r++) {
      const y = board.y + r * tile;
      ctx.beginPath();
      ctx.moveTo(board.x, y);
      ctx.lineTo(board.x + board.w, y);
      ctx.stroke();
    }

    // Diagonal faint crease cross-marks on empty drafting corners
    ctx.strokeStyle = 'rgba(102, 82, 54, 0.16)';
    for (let c = 1; c < GRID_COLS; c++) {
      for (let r = 1; r < GRID_ROWS; r++) {
        const x = board.x + c * tile;
        const y = board.y + r * tile;
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
        ctx.stroke();
      }
    }

    // Act watermark on bottom-right margin of drafting paper
    ctx.save();
    ctx.font = `600 ${Math.max(10, Math.round(tile * 0.17))}px "Cinzel", Georgia, serif`;
    ctx.fillStyle = 'rgba(92, 72, 48, 0.22)';
    ctx.textAlign = 'right';
    ctx.fillText(
      sim.state.level.act === 1 ? 'I · AWAKENING ROOM' : 'II · KINETIC SANCTUM',
      board.x + board.w - 8,
      board.y + board.h - 7,
    );
    ctx.restore();

    // 4. Relay link dotted brass wires (behind nodes for crisp clarity)
    this.drawRelayLinks(ctx, sim, time);

    // 5. Optional Route Preview overlay (H key / button)
    if (showHint) {
      this.drawHintPaths(ctx, sim, time);
    }

    // 6. Blocker rails (behind nodes/blockers)
    for (const b of sim.state.blockers) {
      if (b.kind === 'sliding') this.drawBlockerRail(ctx, b);
    }

    // 7. Static conduit pipes first
    for (const node of sim.state.nodeMap.values()) {
      if (node.type === 'pipe') this.drawPipeNode(ctx, node, tile);
    }

    // 8. Interactive / Special Nodes
    for (const node of sim.state.nodeMap.values()) {
      const isSelected = sim.state.selectedKey === node.key;
      const isHovered = this.hoverKey === node.key;
      if (node.type === 'fold') this.drawFoldNode(ctx, node, tile, isSelected, isHovered, time);
      else if (node.type === 'splitter') this.drawSplitterNode(ctx, node, tile);
      else if (node.type === 'capacitor') this.drawCapacitorNode(ctx, node, tile);
      else if (node.type === 'inverter') this.drawInverterNode(ctx, node, tile);
      else if (node.type === 'relay') this.drawRelayNode(ctx, node, tile, time);
      else if (node.type === 'emitter') this.drawEmitterNode(ctx, node, tile, isSelected, isHovered, time, sim.state.pulsesLeft);
    }

    // 9. Creatures (rendered slightly larger & expressive!)
    for (const c of sim.state.creatures) {
      this.drawCreatureNode(ctx, c, tile, time, sim.state.creatureAwakenAnim, sim.state.level.creatureType);
    }

    // 10. Active pulse waves & silk trails
    for (const wave of sim.state.waves) {
      this.drawWave(ctx, wave, tile);
    }

    // 11. Moving Blockers & Shutters (foreground hazard!)
    for (const b of sim.state.blockers) {
      if (b.kind === 'sliding') this.drawSlidingBlocker(ctx, b, tile, time);
      else this.drawShutterBlocker(ctx, b, tile, time);
    }

    // 12. Paper & spark particles
    for (const s of sim.state.sparks) {
      const p = this.gridToPx(s.x, s.y);
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colorHex(s.color);
      const sz = s.size * tile;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.7, 0);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 13. Selection reticle ring on active keyboard-selected node
    if (sim.state.selectedKey && sim.state.status === 'playing') {
      const sel = sim.state.nodeMap.get(sim.state.selectedKey);
      if (sel && (sel.type === 'fold' || sel.type === 'emitter')) {
        const cx = board.x + (sel.col + 0.5) * tile;
        const cy = board.y + (sel.row + 0.5) * tile;
        const pulse = 0.5 + 0.5 * Math.sin(time * 5);
        ctx.save();
        ctx.strokeStyle = `rgba(184, 131, 42, ${0.45 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        const r = tile * 0.48 + pulse * 2.5;
        const corner = tile * 0.14;
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(cx + sx * r, cy + sy * (r - corner));
            ctx.lineTo(cx + sx * r, cy + sy * r);
            ctx.lineTo(cx + sx * (r - corner), cy + sy * r);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 14. Phase 1 gentle starter callout above the fold panel when untouched
    if (sim.state.level.id === 1 && sim.state.status === 'playing' && sim.state.foldsUsed === 0) {
      const firstFold = sim.state.folds[0];
      if (firstFold) {
        const fp = this.gridToPx(firstFold.col + 0.5, firstFold.row);
        const bob = Math.sin(time * 4.2) * 4;
        ctx.save();
        ctx.font = `700 ${Math.max(10, Math.round(tile * 0.16))}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.vermilion;
        ctx.fillText('CLICK TO FOLD', fp.x, fp.y - tile * 0.24 + bob);
        ctx.beginPath();
        ctx.moveTo(fp.x - 5, fp.y - tile * 0.15 + bob);
        ctx.lineTo(fp.x + 5, fp.y - tile * 0.15 + bob);
        ctx.lineTo(fp.x, fp.y - tile * 0.05 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 15. Subtle awakening golden wash on win
    if (sim.state.creatureAwakenAnim > 0) {
      ctx.save();
      ctx.globalAlpha = sim.state.creatureAwakenAnim * 0.18;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(board.x - 10, board.y - 10, board.w + 20, board.h + 20);
      ctx.restore();
    }

    ctx.restore();
  }

  drawRelayLinks(ctx, sim, time) {
    for (const node of sim.state.nodeMap.values()) {
      if (node.type !== 'relay' || !node.targets) continue;
      const start = this.gridToPx(node.col + 0.5, node.row + 0.5);
      for (const tid of node.targets) {
        let targetPos = null;
        for (const n of sim.state.nodeMap.values()) {
          if (n.id === tid || n.key === tid) {
            targetPos = this.gridToPx(n.col + 0.5, n.row + 0.5);
            break;
          }
        }
        if (!targetPos) {
          for (const b of sim.state.blockers) {
            if (b.id === tid) {
              targetPos = this.gridToPx(b.col + 0.5, b.row + 0.5);
              break;
            }
          }
        }
        if (!targetPos) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(29, 122, 91, 0.52)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        const mx = (start.x + targetPos.x) * 0.5;
        const my = (start.y + targetPos.y) * 0.5 - 22;
        ctx.quadraticCurveTo(mx, my, targetPos.x, targetPos.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawHintPaths(ctx, sim, time) {
    const segs = sim.computePreviewPaths();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -time * 42;
    for (const s of segs) {
      const p1 = this.gridToPx(s.x1, s.y1);
      const p2 = this.gridToPx(s.x2, s.y2);
      ctx.strokeStyle = colorGlow(s.color);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.strokeStyle = colorHex(s.color);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawConduitPairs(ctx, cx, cy, tile, pairs, stroke = '#4a3d2f', width = null, activeHighlight = 0) {
    const half = tile * 0.5;
    const lw = width ?? Math.max(4, tile * 0.13);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [a, b] of pairs) {
      const da = DIRS[a];
      const db = DIRS[b];
      const x1 = cx + da.dx * half;
      const y1 = cy + da.dy * half;
      const x2 = cx + db.dx * half;
      const y2 = cy + db.dy * half;
      // Outer ink border
      ctx.strokeStyle = 'rgba(32, 28, 22, 0.72)';
      ctx.lineWidth = lw + 3.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      // Inner brass/silk channel
      ctx.strokeStyle = activeHighlight > 0.1 ? PALETTE.gold : stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      // Crisp centerline silk thread
      ctx.strokeStyle = 'rgba(255, 246, 224, 0.5)';
      ctx.lineWidth = Math.max(1.2, lw * 0.24);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPipeNode(ctx, node, tile) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    this.drawConduitPairs(ctx, cx, cy, tile, node.pairs, '#cbb082', tile * 0.13, node.flash);
  }

  drawFoldNode(ctx, node, tile, isSelected, isHovered, time) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const half = tile * 0.4;
    const altPairs = node.states[(node.state + 1) % node.states.length];
    const activePairs = node.states[node.state];
    const anim = node.foldAnim;
    const flipScale = 1 - Math.abs(anim - Math.round(anim)) * 0.28;

    // Ghost dashed alternate routes behind paper
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(92, 74, 52, 0.24)';
    ctx.lineWidth = 2.5;
    for (const [a, b] of altPairs) {
      const da = DIRS[a];
      const db = DIRS[b];
      ctx.beginPath();
      ctx.moveTo(cx + da.dx * tile * 0.48, cy + da.dy * tile * 0.48);
      ctx.quadraticCurveTo(cx, cy, cx + db.dx * tile * 0.48, cy + db.dy * tile * 0.48);
      ctx.stroke();
    }
    ctx.restore();

    // Origami paper square with 2.5D crease shadow
    ctx.save();
    ctx.translate(cx, cy);
    if (isHovered && !node.locked) ctx.scale(1.05, 1.05);
    ctx.scale(flipScale, 1);

    ctx.shadowColor = 'rgba(30, 22, 14, 0.26)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const grad = ctx.createLinearGradient(-half, -half, half, half);
    if (node.locked) {
      grad.addColorStop(0, '#cfd8d5');
      grad.addColorStop(1, '#a9bab4');
    } else if (node.state === 0) {
      grad.addColorStop(0, '#fffaf0');
      grad.addColorStop(1, '#e6d8bd');
    } else {
      grad.addColorStop(0, '#f5e2ba');
      grad.addColorStop(1, '#d9bc86');
    }
    this.roundRect(ctx, -half, -half, half * 2, half * 2, 7);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Crisp crease diagonal shadow facet (changes side on Mountain vs Valley!)
    ctx.save();
    ctx.translate(cx, cy);
    if (isHovered && !node.locked) ctx.scale(1.05, 1.05);
    ctx.scale(flipScale, 1);
    ctx.beginPath();
    if (node.state === 0) {
      ctx.moveTo(-half + 3, -half + 3);
      ctx.lineTo(half - 3, half - 3);
      ctx.lineTo(-half + 3, half - 3);
    } else {
      ctx.moveTo(-half + 3, -half + 3);
      ctx.lineTo(half - 3, -half + 3);
      ctx.lineTo(-half + 3, half - 3);
    }
    ctx.closePath();
    ctx.fillStyle = node.locked ? 'rgba(29, 122, 91, 0.12)' : 'rgba(110, 78, 32, 0.09)';
    ctx.fill();

    // Border ink
    ctx.strokeStyle = node.locked ? PALETTE.jade : (isHovered || isSelected ? PALETTE.vermilion : '#5c4b34');
    ctx.lineWidth = isHovered || isSelected ? 2.4 : 1.7;
    this.roundRect(ctx, -half, -half, half * 2, half * 2, 7);
    ctx.stroke();

    // Crease line across paper
    ctx.strokeStyle = 'rgba(92, 70, 42, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (node.state === 0) {
      ctx.moveTo(-half + 5, -half + 5);
      ctx.lineTo(half - 5, half - 5);
    } else {
      ctx.moveTo(-half + 5, half - 5);
      ctx.lineTo(half - 5, -half + 5);
    }
    ctx.stroke();
    ctx.restore();

    // Active conduit paths on top of folded panel
    this.drawConduitPairs(
      ctx, cx, cy, tile, activePairs,
      node.locked ? '#3e7b68' : PALETTE.brass,
      tile * 0.115,
      node.flash,
    );

    // Center pivot pin
    ctx.save();
    ctx.fillStyle = node.locked ? PALETTE.jade : PALETTE.brassDark;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, tile * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Auto-flip twin-arrow badge
    if (node.autoFlip) {
      ctx.save();
      const bx = cx + half - 7;
      const by = cy - half + 7;
      ctx.fillStyle = PALETTE.brassDark;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(7, tile * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe9b2';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(3.6, tile * 0.055), 0.3, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();
    }

    // Locked wax clasp icon
    if (node.locked) {
      ctx.save();
      const bx = cx - half + 8;
      const by = cy - half + 8;
      ctx.fillStyle = PALETTE.jade;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(6.5, tile * 0.105), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(bx - 2.6, by - 1, 5.2, 4);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by - 1.2, 2, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Pulse ripple
    if (node.pulseRing > 0) {
      ctx.save();
      ctx.strokeStyle = node.locked ? PALETTE.jade : PALETTE.gold;
      ctx.globalAlpha = node.pulseRing * 0.7;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, half + (1 - node.pulseRing) * tile * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawEmitterNode(ctx, node, tile, isSelected, isHovered, time, pulsesLeft) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.4;
    const cHex = colorHex(node.color);
    const breath = 0.5 + 0.5 * Math.sin(time * 3.4);

    // Output stub
    const dirs = Array.isArray(node.dirs) ? node.dirs : [node.dir || 'E'];
    ctx.save();
    for (const dKey of dirs) {
      const d = DIRS[dKey];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = tile * 0.17;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
      ctx.strokeStyle = cHex;
      ctx.lineWidth = tile * 0.105;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Inviting aura ring when pulses remain
    if (pulsesLeft > 0) {
      ctx.save();
      ctx.strokeStyle = cHex;
      ctx.globalAlpha = 0.18 + breath * 0.25 + (isHovered ? 0.25 : 0);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4 + breath * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Folded origami bellows body
    ctx.save();
    ctx.translate(cx, cy);
    if (isHovered && pulsesLeft > 0) ctx.scale(1.07, 1.07);
    const mainDir = DIRS[dirs[0]];
    ctx.rotate(mainDir.angle);

    ctx.shadowColor = 'rgba(0,0,0,0.32)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // Outer octagon/diamond
    ctx.fillStyle = pulsesLeft > 0 ? '#fdf6e7' : '#d6cfc2';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 1.05, 0);
    ctx.lineTo(r * 0.1, -r * 0.88);
    ctx.lineTo(-r * 0.92, -r * 0.52);
    ctx.lineTo(-r * 0.72, 0);
    ctx.lineTo(-r * 0.92, r * 0.52);
    ctx.lineTo(r * 0.1, r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Colored folded inner dart
    ctx.fillStyle = pulsesLeft > 0 ? cHex : '#888176';
    ctx.beginPath();
    ctx.moveTo(r * 0.84, 0);
    ctx.lineTo(0, -r * 0.52);
    ctx.lineTo(-r * 0.45, 0);
    ctx.lineTo(0, r * 0.52);
    ctx.closePath();
    ctx.fill();

    // Highlight upper facet
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(r * 0.84, 0);
    ctx.lineTo(0, -r * 0.52);
    ctx.lineTo(-r * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Key number badge if multi-emitter
    if (node.label) {
      ctx.save();
      const bx = cx - r * 0.72;
      const by = cy - r * 0.72;
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(8, tile * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5dc';
      ctx.font = `700 ${Math.max(10, Math.round(tile * 0.16))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.label, bx, by + 0.5);
      ctx.restore();
    }

    // Pulse launch ring
    if (node.pulseRing > 0) {
      ctx.save();
      ctx.strokeStyle = cHex;
      ctx.globalAlpha = node.pulseRing * 0.8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + (1 - node.pulseRing) * tile * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSplitterNode(ctx, node, tile) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.36;

    // Draw port stubs
    const allPorts = new Set([...(node.ins || ['W']), ...(node.outs || [])]);
    ctx.save();
    for (const p of allPorts) {
      const d = DIRS[p];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = tile * 0.15;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.brassLight;
      ctx.lineWidth = tile * 0.085;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Faceted lotus prism diamond
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = node.flash > 0.2 ? '#fff4cf' : '#fbf6ea';
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner prism star
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.52);
    ctx.lineTo(r * 0.52, 0);
    ctx.lineTo(0, r * 0.52);
    ctx.lineTo(-r * 0.52, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff5da';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCapacitorNode(ctx, node, tile) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.36;

    const allPorts = new Set([...(node.ins || ['W']), ...(node.outs || ['E'])]);
    for (const p of allPorts) {
      const d = DIRS[p];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = tile * 0.15;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#9aa88c';
      ctx.lineWidth = tile * 0.085;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#2d3933';
    ctx.strokeStyle = PALETTE.brassLight;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hourglass icon
    ctx.fillStyle = node.storedWaves.length > 0 ? PALETTE.gold : 'rgba(232,185,72,0.5)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.38, -r * 0.42);
    ctx.lineTo(r * 0.38, -r * 0.42);
    ctx.lineTo(0, 0);
    ctx.lineTo(r * 0.38, r * 0.42);
    ctx.lineTo(-r * 0.38, r * 0.42);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Progress draining arc when storing a wave
    if (node.storedWaves.length > 0) {
      const sw = node.storedWaves[0];
      const frac = Math.max(0, sw.remaining / sw.total);
      ctx.strokeStyle = colorHex(sw.color);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Delay label below ring
    ctx.fillStyle = '#2a241e';
    ctx.font = `700 ${Math.max(9, Math.round(tile * 0.14))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${(node.delay ?? 0.9).toFixed(2)}s`, 0, r + tile * 0.16);
    ctx.restore();
  }

  drawInverterNode(ctx, node, tile) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.34;
    this.drawConduitPairs(ctx, cx, cy, tile, node.pairs || [['W', 'E']], '#9a8c7e', tile * 0.12, node.flash);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;

    // Split diamond: left vermilion, right cobalt
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(-r, 0);
    ctx.lineTo(0, r);
    ctx.closePath();
    ctx.fillStyle = PALETTE.vermilion;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.closePath();
    ctx.fillStyle = PALETTE.cobalt;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Flip arrow emblem
    ctx.strokeStyle = '#fff9ec';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, -Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  drawRelayNode(ctx, node, tile, time) {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.33;
    if (node.pairs) {
      this.drawConduitPairs(ctx, cx, cy, tile, node.pairs, '#609e88', tile * 0.12, node.flash);
    }

    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = PALETTE.jade;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing chime ring
    ctx.strokeStyle = `rgba(255, 244, 210, ${0.65 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3d4';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCreatureNode(ctx, node, tile, time, awakenAnim, creatureType = 'crane') {
    const cx = this.board.x + (node.col + 0.5) * tile;
    const cy = this.board.y + (node.row + 0.5) * tile;
    const r = tile * 0.45;
    const reqColor = node.color === 'any' ? 'gold' : node.color;
    const accent = node.powered ? PALETTE.gold : colorHex(reqColor);
    const charge = node.chargeVisual;
    const breathe = Math.sin(time * (node.powered ? 5.2 : 2.3)) * 0.05;
    const spread = 0.25 + charge * 0.5 + awakenAnim * 0.35 + breathe;

    // Draw accepting port stubs
    const ports = node.ports || ['N', 'E', 'S', 'W'];
    ctx.save();
    for (const p of ports) {
      const d = DIRS[p];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = tile * 0.17;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
      ctx.strokeStyle = node.powered ? PALETTE.gold : (node.color === 'any' ? PALETTE.brassLight : colorHex(node.color));
      ctx.lineWidth = tile * 0.095;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.dx * tile * 0.5, cy + d.dy * tile * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing halo when powered or charging
    if (charge > 0.05 || node.powered) {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * (1.35 + awakenAnim * 0.3));
      grad.addColorStop(0, node.powered ? 'rgba(232,185,72,0.52)' : colorGlow(reqColor));
      grad.addColorStop(1, 'rgba(232,185,72,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Mechanical Creature Pedestal Ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = node.powered ? '#302516' : '#f7f1e5';
    ctx.strokeStyle = accent;
    ctx.lineWidth = node.powered ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Charge arc
    if (charge > 0.005) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, charge));
      ctx.stroke();
    }

    // Draining Sync Window Warning Arc
    if (!node.powered && node.hits > 0 && node.syncWindow > 0 && node.decayTimer > 0) {
      const frac = Math.max(0, node.decayTimer / node.syncWindow);
      ctx.strokeStyle = frac < 0.35 ? PALETTE.vermilion : '#e89d2a';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Expressive Origami Creature Silhouette!
    const wingLen = r * (0.62 + spread * 0.56);
    const wingFill = node.powered ? '#ffe8a3' : '#fffaf0';
    const wingShade = node.powered ? '#d99e2d' : '#d5c7af';

    if (creatureType === 'leviathan') {
      // Triple-fan imperial dragon-phoenix wings
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.scale(side, 1);
          ctx.rotate(-0.45 + k * 0.42 - spread * 0.35);
          ctx.fillStyle = k === 1 ? wingShade : wingFill;
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(wingLen * 1.05, -r * 0.2);
          ctx.lineTo(wingLen * 0.65, r * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    } else if (creatureType === 'beetle') {
      // Opening scarab carapace plates
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(spread * 0.45);
        ctx.fillStyle = wingFill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(r * 0.66, -r * 0.1);
        ctx.lineTo(r * 0.5, r * 0.55);
        ctx.lineTo(0, r * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (creatureType === 'moth') {
      // Wide lunar moth diamond wings
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(-spread * 0.22);
        ctx.fillStyle = wingFill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.1);
        ctx.lineTo(wingLen * 1.02, -r * 0.48);
        ctx.lineTo(wingLen * 0.72, r * 0.28);
        ctx.lineTo(0, r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.globalAlpha = node.powered ? 0.85 : 0.45;
        ctx.beginPath();
        ctx.arc(wingLen * 0.48, -r * 0.08, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Classic Folded Origami Crane!
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(-spread * 0.36);
        ctx.fillStyle = side === -1 ? wingShade : wingFill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.12);
        ctx.lineTo(wingLen, -r * 0.46);
        ctx.lineTo(wingLen * 0.48, r * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Crane neck & tail
      ctx.fillStyle = wingFill;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.1);
      ctx.lineTo(0, -r * 0.76);
      ctx.lineTo(r * 0.22, -r * 0.62);
      ctx.lineTo(r * 0.1, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Inner glowing Core Gem
    ctx.fillStyle = accent;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.28);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.28);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Multi-hit pips below pedestal
    const req = node.required || 1;
    if (req > 1) {
      const gap = 10;
      const startX = -((req - 1) * gap) / 2;
      for (let i = 0; i < req; i++) {
        ctx.fillStyle = i < node.hits ? accent : 'rgba(60, 50, 38, 0.25)';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(startX + i * gap, r * 0.76, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Polarity ring dot if required
    if (node.color !== 'any') {
      ctx.fillStyle = colorHex(node.color);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r * 0.64, -r * 0.64, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  drawBlockerRail(ctx, blocker) {
    const p1 = this.gridToPx(blocker.from[0] + 0.5, blocker.from[1] + 0.5);
    const p2 = this.gridToPx(blocker.to[0] + 0.5, blocker.to[1] + 0.5);
    ctx.save();
    ctx.strokeStyle = 'rgba(41, 46, 54, 0.34)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(184, 131, 42, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // End stoppers
    for (const p of [p1, p2]) {
      ctx.fillStyle = '#3c434d';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSlidingBlocker(ctx, blocker, tile) {
    const pos = this.gridToPx(blocker.state.x, blocker.state.y);
    const r = (blocker.radius ?? 0.34) * tile;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;

    ctx.fillStyle = blocker.hitFlash > 0.1 ? '#b8422b' : PALETTE.obsidian;
    ctx.strokeStyle = '#d4a64c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.92, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.92, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner cross fold lines
    ctx.strokeStyle = 'rgba(232, 185, 72, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, 0);
    ctx.lineTo(r * 0.48, 0);
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(0, r * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  drawShutterBlocker(ctx, blocker, tile) {
    const cx = this.board.x + (blocker.col + 0.5) * tile;
    const cy = this.board.y + (blocker.row + 0.5) * tile;
    const s = tile * 0.38;
    const closedAmt = 1 - blocker.state.openAmt;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer recessed brass shutter frame
    ctx.strokeStyle = blocker.id ? PALETTE.jade : PALETTE.obsidianEdge;
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, -s, -s, s * 2, s * 2, 6);
    ctx.stroke();

    // Sliding shutter doors
    if (closedAmt > 0.04) {
      const doorW = s * closedAmt;
      ctx.fillStyle = blocker.hitFlash > 0.1 ? '#b8422b' : PALETTE.obsidian;
      ctx.fillRect(-s, -s, doorW, s * 2);
      ctx.fillRect(s - doorW, -s, doorW, s * 2);

      // Gold warning chevron
      ctx.strokeStyle = blocker.id ? '#7de0bb' : 'rgba(232,185,72,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s + doorW - 2, -s * 0.65);
      ctx.lineTo(-s + doorW - 2, s * 0.65);
      ctx.moveTo(s - doorW + 2, -s * 0.65);
      ctx.lineTo(s - doorW + 2, s * 0.65);
      ctx.stroke();
    }

    // Cycle countdown ring for rhythmic (non-relay-locked) shutters
    if (!blocker.id && !blocker.relayOpen) {
      const u = blocker.state.cycle || 0;
      ctx.strokeStyle = blocker.state.closed ? PALETTE.vermilion : PALETTE.jade;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, s + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - u));
      ctx.stroke();
    }

    ctx.restore();
  }

  drawWave(ctx, wave, tile) {
    const cHex = colorHex(wave.color);
    const glow = colorGlow(wave.color);

    // Tapered silk ribbon trail
    if (wave.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < wave.trail.length; i++) {
        const a = this.gridToPx(wave.trail[i - 1].x, wave.trail[i - 1].y);
        const b = this.gridToPx(wave.trail[i].x, wave.trail[i].y);
        const t = i / wave.trail.length;
        ctx.strokeStyle = cHex;
        ctx.globalAlpha = t * 0.68;
        ctx.lineWidth = t * tile * 0.19;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const head = wave.trail[wave.trail.length - 1];
    const p = this.gridToPx(head.x, head.y);
    const r = tile * 0.17;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(DIRS[wave.dir].angle);

    // Soft outer glow
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Origami dart head
    ctx.fillStyle = cHex;
    ctx.strokeStyle = '#fff9ec';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0);
    ctx.lineTo(-r * 0.4, -r * 0.8);
    ctx.lineTo(-r * 0.15, 0);
    ctx.lineTo(-r * 0.4, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
