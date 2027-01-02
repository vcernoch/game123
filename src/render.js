// Canvas rendering. No game logic, only drawing the state.
import { hexToPixel, hexCorners, pixelToHex, key, neighbors, DIRS } from './hex.js';
import { TERRAIN, UNIT_TYPES, PLAYERS, NEUTRAL_COLOR, RANKS, GROWTH, OUTLOOK, EXPOSURE, VANTAGE, COVER_SPOT, MINIMAP, PINS, WRAP_UP } from './rules.js';
import { territoryMap, ruinBelieved, isPillaged, citySize, cityUnrest, focusOf, seasonAt, cityEncircled, cityViews } from './game.js';

export const HEX_SIZE = 32;
const PAD = 8;

export function canvasSize(state) {
  const w = Math.sqrt(3) * HEX_SIZE * (state.cols + 0.5) + PAD * 2;
  const h = 1.5 * HEX_SIZE * (state.rows - 1) + 2 * HEX_SIZE + PAD * 2;
  return { w: Math.ceil(w), h: Math.ceil(h) };
}

// How much larger than its natural size the board is shown (displayed CSS width / natural width), for a sharp
// backing store: never below 1, at most BOARD_MAX_SCALE, in quarter steps so small window changes don't redraw.
export const BOARD_MAX_SCALE = 2.5;
export function boardScale(displayed, natural) {
  if (!(displayed > 0) || !(natural > 0)) return 1;
  const k = Math.ceil((displayed / natural) * 4) / 4;
  return Math.min(BOARD_MAX_SCALE, Math.max(1, k));
}

function origin() {
  return { x: (Math.sqrt(3) / 2) * HEX_SIZE + PAD, y: HEX_SIZE + PAD };
}

export function tileCenter(q, r) {
  const o = origin();
  const p = hexToPixel(q, r, HEX_SIZE);
  return { x: p.x + o.x, y: p.y + o.y };
}

export function pickHex(x, y) {
  const o = origin();
  return pixelToHex(x - o.x, y - o.y, HEX_SIZE);
}

// Minimap: the whole board shrunk to the ctx's width (w × h CSS pixels) – terrain, territory tint, cities,
// seen units, last-seen markers – and a white frame around the part of the big map in view.
// info = minimapInfo(); frame = { x, y, w, h } in big-map pixels (or null).
export function renderMinimap(ctx, state, info, w, h, frame) {
  const big = canvasSize(state);
  const k = w / big.w;
  const kh = h / big.h;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, w, h);
  const size = HEX_SIZE * k;
  for (const c of info.cells) {
    const p = tileCenter(c.q, c.r);
    const x = p.x * k;
    const y = p.y * kh;
    hexPath(ctx, x, y, size + 0.3);
    ctx.fillStyle = c.terrain ? TERRAIN[c.terrain].color : '#2a2f3a';
    ctx.fill();
    if (c.land !== undefined) {
      ctx.fillStyle = c.land === null ? 'rgba(232,226,208,0.25)' : PLAYERS[c.land].color + '44';
      ctx.fill();
    }
    if (c.terrain && c.fog) {
      ctx.fillStyle = `rgba(12,14,22,${MINIMAP.fogDim})`;
      ctx.fill();
    }
  }
  for (const c of info.cells) {
    if (c.city === undefined && c.unit === undefined && !c.ghost) continue;
    const p = tileCenter(c.q, c.r);
    const x = p.x * k;
    const y = p.y * kh;
    if (c.city !== undefined) {
      const s = Math.max(4, size * 1.3);
      ctx.fillStyle = c.city === null ? NEUTRAL_COLOR : PLAYERS[c.city].color;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - s / 2, y - s / 2, s, s);
    }
    if (c.unit !== undefined || c.ghost) {
      const owner = c.unit !== undefined ? c.unit : null;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.8, size * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = owner === null ? 'rgba(200,200,200,0.7)' : PLAYERS[owner].light;
      ctx.fill();
      ctx.strokeStyle = owner === null ? '#555' : PLAYERS[owner].color;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // the player's map pins on top, so they are easy to find and tap
  for (const c of info.cells) {
    if (!c.pin) continue;
    const p = tileCenter(c.q, c.r);
    drawPin(ctx, c.pin, p.x * k, p.y * kh + Math.max(2, size * 0.4), Math.max(0.42, size / 14));
  }
  if (frame) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(frame.x * k + 0.75, frame.y * kh + 0.75, Math.max(4, frame.w * k - 1.5), Math.max(4, frame.h * kh - 1.5));
  }
}

function hexPath(ctx, cx, cy, size) {
  const pts = hexCorners(cx, cy, size);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

// view = { selectedId, reachable: Map, targets: Set(unitId), hover: {q,r}, cursor: {q,r} (keyboard), path: [{q,r}],
//          unitPos: Map(unitId -> {x,y}) for animations, floaters: [{x,y,text,color,age}],
//          swaps: Set(unitId) of own units the selected unit can swap places with (while picking),
//          inspired: Set(unitId) of own units inspired by the selected hero (small gold chevron badge),
//          exposure: { q, r, kind, count } badge at the end of a move (see EXPOSURE),
//          alarms: [{ q, r }] own beacons that see an enemy (red dashed outline and a "!" by the fire),
//          siegeSpots: [{ q, r }] the best gate tiles to encircle a selected enemy city (steel outline + chain link),
//          vantage: [{ q, r, kind }] reachable tiles with an ambush, high-ground or hilltop-reach strike (badge bottom-left, see VANTAGE),
//          restSpot: { q, r } the best tile in reach for a wounded selected unit to heal (green outline + cross),
//          coverSpot: { q, r } the wood or hill in reach where an exposed selected unit takes the lightest blows (blue outline + shield),
//          killSpot: { q, r } the tile the selected unit has to move to for its sure kill left (gold outline + blade),
//          outlook: Map(unitId -> 'kill'|'win'|'even'|'lose'|'die') expected result of attacking that target,
//          flankers: Set(unitId) of own units flanking the hovered target (marked with a small ⚔ badge),
//          visible/explored: Set of keys for fog of war (missing = everything visible), viewer: player at the screen }
export function render(ctx, state, view = {}) {
  const { w, h } = canvasSize(state);
  ctx.clearRect(0, 0, w, h);

  const seen = (q, r) => !view.visible || view.visible.has(key(q, r));
  const known = (q, r) => !view.explored || view.explored.has(key(q, r));
  const zocStops = [];
  const season = seasonAt(state);
  // cities as the viewer knows them: out of sight, what they looked like when last seen
  const cities = view.visible ? cityViews(state, view.viewer ?? 0, view.visible) : state.cities;

  for (const t of Object.values(state.tiles)) {
    const c = tileCenter(t.q, t.r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
    if (known(t.q, t.r)) {
      ctx.fillStyle = TERRAIN[t.terrain].color;
      ctx.fill();
      drawTerrainDetail(ctx, t.terrain, c.x, c.y);
      if (t.felled && t.terrain !== 'forest') drawStumps(ctx, c.x, c.y);
      if (t.sapling !== undefined) drawSaplings(ctx, c.x, c.y);
      if (t.farm) drawFarm(ctx, c.x, c.y);
      if (t.road) drawRoad(ctx, state, t, c);
      if (t.stockade) drawStockade(ctx, c.x, c.y);
      if (t.beacon) drawBeacon(ctx, c.x, c.y);
      if (t.resource) drawResource(ctx, t.resource, c.x + 13, c.y - 12);
      if (t.resource && isPillaged(state, t)) drawPillaged(ctx, c.x + 13, c.y - 12);
      if ((t.ruin || t.ruinGone) && ruinBelieved(state, t.q, t.r, view.viewer ?? 0)) drawRuin(ctx, c.x - 13, c.y - 12);
      // terrain detail draws its own paths – the hex outline must be rebuilt
      hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
      if (season === 'winter' && t.terrain !== 'water') drawSnow(ctx, c.x, c.y, Math.abs(t.q * 7 + t.r * 13));
      else if (season === 'autumn' && t.terrain === 'forest') { ctx.fillStyle = 'rgba(214,120,30,0.28)'; ctx.fill(); }
      if (season) hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
      if (!seen(t.q, t.r)) {
        ctx.fillStyle = 'rgba(12,14,22,0.5)';
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#2a2f3a';
      ctx.fill();
    }
    const canReach = view.reachable && view.reachable.has(key(t.q, t.r));
    if (canReach) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // reachable tile in an enemy zone of control: the move ends here
    if (canReach && view.zoc && view.zoc.has(key(t.q, t.r))) zocStops.push(c);
  }

  drawBorders(ctx, state, known, cities);
  drawRivers(ctx, state, known, seen);
  if (view.threats) drawThreats(ctx, view.threats);
  if (view.enemyReach) drawEnemyReach(ctx, view.enemyReach);
  if (view.aimZones) drawAimZones(ctx, view.aimZones);
  for (const c of zocStops) drawZocStop(ctx, c.x, c.y + HEX_SIZE * 0.45);

  if (view.hover && state.tiles[key(view.hover.q, view.hover.r)]) {
    const c = tileCenter(view.hover.q, view.hover.r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // the keyboard cursor: a gold dashed ring, easy to follow while stepping with the arrows
  if (view.cursor && state.tiles[key(view.cursor.q, view.cursor.r)]) {
    const c = tileCenter(view.cursor.q, view.cursor.r);
    ctx.save();
    hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ffd45e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  for (const city of cities) if (known(city.q, city.r)) drawCity(ctx, city);
  // chains around encircled cities – only when the whole ring is in sight (a gap in the fog stays a secret)
  for (const city of state.cities) {
    const ringSeen = seen(city.q, city.r) && neighbors(city.q, city.r).every((n) => seen(n.q, n.r));
    if (ringSeen && cityEncircled(state, city)) drawSiege(ctx, tileCenter(city.q, city.r));
  }

  if (view.orders) drawOrders(ctx, view.orders);
  if (view.path && view.path.length > 1) drawPath(ctx, view.path, view.pathTurns, view.pathFaint);
  for (const v of view.vantage || []) drawVantageBadge(ctx, v);
  if (view.exposure) drawExposureBadge(ctx, view.exposure);
  if (view.restSpot) drawRestSpot(ctx, view.restSpot);
  if (view.coverSpot) drawCoverSpot(ctx, view.coverSpot);
  if (view.killSpot) drawKillSpot(ctx, view.killSpot);
  for (const t of view.siegeSpots || []) drawGateSpot(ctx, t);

  // rally points of own cities: a dashed line to the selected city's flag (or the tile being picked)
  if (view.rallyLine && view.rallyLine.length > 1) drawRallyLine(ctx, view.rallyLine);
  for (const f of view.rallies || []) {
    const c = tileCenter(f.q, f.r);
    drawRallyFlag(ctx, c.x - HEX_SIZE * 0.05, c.y + HEX_SIZE * 0.05, f.selected || !view.rallyPicking ? 1 : 0.5);
  }
  if (view.rallyPicking && view.rallyLine && view.rallyLine.length > 1) {
    const end = view.rallyLine[view.rallyLine.length - 1];
    const c = tileCenter(end.q, end.r);
    drawRallyFlag(ctx, c.x - HEX_SIZE * 0.05, c.y + HEX_SIZE * 0.05, 0.8);
  }

  // where enemy units were seen walking in the last enemy turn: faint red trails with an arrow
  if (view.tracks) drawTracks(ctx, view.tracks);

  // where the hovered last-seen enemy could be by the end of the enemy's next turn
  if (view.ghostRange) drawGhostRange(ctx, view.ghostRange);

  // last-seen markers of enemy units that went into the fog
  for (const g of view.ghosts || []) {
    const c = tileCenter(g.q, g.r);
    drawGhost(ctx, g, c.x, c.y);
  }

  // animated units are drawn last so they sit on top
  const moving = view.unitPos || new Map();
  const units = [...state.units].sort((a, b) => moving.has(a.id) - moving.has(b.id));
  for (const u of units) {
    const c = moving.get(u.id) || tileCenter(u.q, u.r);
    // enemy units in fog are not drawn (when animating, by the tile they are on right now)
    if (view.visible && u.owner !== view.viewer) {
      const at = moving.has(u.id) ? pickHex(c.x, c.y) : u;
      if (!seen(at.q, at.r)) continue;
    }
    drawUnit(ctx, u, c.x, c.y, u.id === view.selectedId, state.current === u.owner && state.winner === null);
    if (view.targets && view.targets.has(u.id)) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, HEX_SIZE * 0.72, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffdd33';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (view.enemyReach && view.enemyReach.targets.has(u.id)) drawReachTarget(ctx, c.x, c.y);
    if (view.outlook && view.outlook.has(u.id)) drawOutlookBadge(ctx, view.outlook.get(u.id), c.x, c.y);
    if (view.flankers && view.flankers.has(u.id)) drawFlankBadge(ctx, c.x, c.y);
    if (view.strikers && view.strikers.has(u.id)) drawStrikeBadge(ctx, view.strikers.get(u.id), c.x, c.y);
    if (view.swaps && view.swaps.has(u.id)) drawSwapRing(ctx, c.x, c.y);
    if (view.inspired && view.inspired.has(u.id)) drawInspireBadge(ctx, c.x, c.y);
  }

  // the player's map pins in the top-left corner of their tiles (a faint one where a pin would go in pin mode)
  for (const p of view.pins || []) {
    const c = tileCenter(p.q, p.r);
    drawPin(ctx, p.kind, c.x - HEX_SIZE * 0.42, c.y - HEX_SIZE * 0.22, 1);
  }
  if (view.pinHover) {
    const c = tileCenter(view.pinHover.q, view.pinHover.r);
    drawPin(ctx, view.pinHover.kind, c.x - HEX_SIZE * 0.42, c.y - HEX_SIZE * 0.22, 1, 0.5);
  }

  // own beacons that see an enemy right now: a red ring around the tile and a "!" by the fire
  for (const a of view.alarms || []) drawAlarm(ctx, tileCenter(a.q, a.r));

  // where the player lost units or cities in the last enemy turn (until the player ends the turn)
  for (const m of view.lossMarks || []) {
    const c = tileCenter(m.q, m.r);
    drawLossMark(ctx, c.x + HEX_SIZE * 0.42, c.y - HEX_SIZE * 0.5);
  }

  // enemy units that came into sight in the last enemy turn: a small yellow eye above the unit
  for (const m of view.sightMarks || []) {
    const c = tileCenter(m.q, m.r);
    drawSightMark(ctx, c.x, c.y - HEX_SIZE * 0.66);
  }

  // a chronicle entry points at its tile: a ring that pulses twice and fades (age 0..1)
  if (view.ping) {
    const c = tileCenter(view.ping.q, view.ping.r);
    const a = view.ping.age;
    const pulse = (a * 2) % 1;
    ctx.save();
    ctx.globalAlpha = 1 - a * 0.7;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(c.x, c.y, HEX_SIZE * (0.55 + pulse * 0.6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, HEX_SIZE * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // wall volley in flight: a stone on an arc
  if (view.shot && view.shot.arrow) {
    // an aimed arrow: a short dark shaft with a light head, pointing where it flies
    const len = Math.hypot(view.shot.arrow.dx, view.shot.arrow.dy) || 1;
    const ux = view.shot.arrow.dx / len;
    const uy = view.shot.arrow.dy / len;
    const x = view.shot.x;
    const y = view.shot.y - view.shot.lift;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3a2a18';
    ctx.beginPath();
    ctx.moveTo(x - ux * 10, y - uy * 10);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d0';
    ctx.beginPath();
    ctx.moveTo(x + ux * 4, y + uy * 4);
    ctx.lineTo(x - uy * 3, y + ux * 3);
    ctx.lineTo(x + uy * 3, y - ux * 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (view.shot) {
    ctx.beginPath();
    ctx.arc(view.shot.x, view.shot.y - view.shot.lift, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d8d2c4';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.stroke();
  }

  for (const f of view.floaters || []) drawFloater(ctx, f);
}

// A map pin: a coloured drop with its tip at (x, y) and a white sign in the head – a cross (attack),
// a shield (hold), a star (note) or "!" (danger). Drawn with shapes, so no font is needed.
export function drawPin(ctx, kind, x, y, scale = 1, alpha = 1) {
  const pin = PINS.kinds[kind];
  if (!pin) return;
  const r = 7.5 * scale;
  const cy = y - r * 1.9;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - r * 0.35, y - r * 0.6, x - r, cy + r * 0.55, x - r, cy);
  ctx.arc(x, cy, r, Math.PI, 0);
  ctx.bezierCurveTo(x + r, cy + r * 0.55, x + r * 0.35, y - r * 0.6, x, y);
  ctx.closePath();
  ctx.fillStyle = pin.color;
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, 1.4 * scale);
  ctx.strokeStyle = 'rgba(20,16,12,0.85)';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(0.8, 1.6 * scale);
  ctx.lineCap = 'round';
  const g = r * 0.5;
  ctx.beginPath();
  if (pin.glyph === 'cross') {
    ctx.moveTo(x - g, cy - g); ctx.lineTo(x + g, cy + g);
    ctx.moveTo(x + g, cy - g); ctx.lineTo(x - g, cy + g);
    ctx.stroke();
  } else if (pin.glyph === 'shield') {
    ctx.moveTo(x - g, cy - g * 0.9);
    ctx.lineTo(x + g, cy - g * 0.9);
    ctx.lineTo(x + g, cy);
    ctx.quadraticCurveTo(x + g * 0.8, cy + g * 0.8, x, cy + g * 1.15);
    ctx.quadraticCurveTo(x - g * 0.8, cy + g * 0.8, x - g, cy);
    ctx.closePath();
    ctx.fill();
  } else if (pin.glyph === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? g * 0.45 : g * 1.1;
      ctx.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.moveTo(x, cy - g * 1.05); ctx.lineTo(x, cy + g * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, cy + g * 0.8, Math.max(0.6, 1.1 * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Faded, dashed copy of an enemy unit where it was last seen, with a small "?" badge.
// Ancient ruin: broken stone columns on a violet disc (violet so it can't be mistaken for a resource).
function drawRuin(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(58,44,96,0.92)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#c9b8f0';
  ctx.stroke();
  ctx.fillStyle = '#f3ecd9';
  ctx.strokeStyle = '#3a2c60';
  ctx.lineWidth = 0.8;
  const block = (bx, by, bw, bh) => { ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh); };
  block(x - 7.5, y + 4.5, 15, 2.5); // base
  block(x - 6.5, y - 4, 3, 8.5);    // left column, full height
  block(x + 3.5, y - 4, 3, 8.5);    // right column, full height
  block(x - 1.5, y + 0.5, 3, 4);    // middle column, broken off
  block(x - 7.5, y - 6.5, 6, 2.5);  // what is left of the lintel
  block(x + 2.5, y - 6.5, 5, 2.5);
  ctx.restore();
}

function drawGhost(ctx, g, x, y) {
  const t = UNIT_TYPES[g.type];
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(x, y + 3, 13, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,22,30,0.55)';
  ctx.fill();
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PLAYERS[g.owner].light;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PLAYERS[g.owner].light;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.symbol, x, y + 4);
  ctx.globalAlpha = 0.9;
  const bx = x + 11;
  const by = y - 8;
  ctx.beginPath();
  ctx.arc(bx, by, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,22,30,0.9)';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('?', bx, by + 0.5);
  ctx.restore();
}

// A small red cross in a dark disc at the top-right of a tile: "you lost something here".
function drawLossMark(ctx, x, y) {
  const r = Math.max(5, HEX_SIZE * 0.2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,22,30,0.85)';
  ctx.fill();
  ctx.strokeStyle = '#ff6b5a';
  ctx.lineWidth = Math.max(2, r * 0.35);
  ctx.lineCap = 'round';
  const d = r * 0.5;
  ctx.beginPath();
  ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
  ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d);
  ctx.stroke();
  ctx.restore();
}

// Enemy trails: a thin dashed dark-red line along each seen stretch and a small arrowhead where it ends.
// The trail of the selected or hovered enemy unit (`focus`) is drawn stronger.
function drawTracks(ctx, tracks) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const t of tracks) {
    ctx.globalAlpha = t.focus ? 0.95 : 0.55;
    for (const seg of t.segments) {
      const pts = seg.map((p) => tileCenter(p.q, p.r));
      if (pts.length < 2) continue;
      const end = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
      // stop short of the centre so the unit itself stays clear
      const stop = HEX_SIZE * 0.62;
      const tip = { x: end.x - Math.cos(ang) * stop, y: end.y - Math.sin(ang) * stop };
      ctx.setLineDash([4, 4]);
      for (const [stroke, width] of [['rgba(0,0,0,0.45)', t.focus ? 5 : 4], ['#e0524a', t.focus ? 3.5 : 2.5]]) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1, -1)) ctx.lineTo(p.x, p.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const a = Math.max(5, HEX_SIZE * 0.17);
      ctx.beginPath();
      ctx.moveTo(tip.x + Math.cos(ang) * a, tip.y + Math.sin(ang) * a);
      ctx.lineTo(tip.x + Math.cos(ang + 2.4) * a, tip.y + Math.sin(ang + 2.4) * a);
      ctx.lineTo(tip.x + Math.cos(ang - 2.4) * a, tip.y + Math.sin(ang - 2.4) * a);
      ctx.closePath();
      ctx.fillStyle = '#e0524a';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A newly sighted enemy: a dark disc with a yellow eye (almond outline and pupil).
function drawSightMark(ctx, x, y) {
  const r = Math.max(5, HEX_SIZE * 0.2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,22,30,0.85)';
  ctx.fill();
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = Math.max(1.5, r * 0.22);
  const w = r * 0.72;
  const h = r * 0.5;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x, y - h * 1.6, x + w, y);
  ctx.quadraticCurveTo(x, y + h * 1.6, x - w, y);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Small gold badge with an upward chevron at the bottom-left of a unit inspired by the selected hero.
function drawInspireBadge(ctx, x, y) {
  const bx = x - HEX_SIZE * 0.5;
  const by = y + HEX_SIZE * 0.42;
  const r = HEX_SIZE * 0.2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c94c';
  ctx.fill();
  ctx.strokeStyle = '#3a2a00';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const d = r * 0.55;
  ctx.beginPath();
  ctx.moveTo(bx - d, by + d * 0.6); ctx.lineTo(bx, by - d * 0.6); ctx.lineTo(bx + d, by + d * 0.6);
  ctx.stroke();
  ctx.restore();
}

// Attack outlook badge at the top-right of an enemy the selected unit can attack: a coloured disc
// (OUTLOOK colours) with a sign – crosshair = sure kill, ^ = favourable, = = even, v = costly, ! = fatal.
function drawOutlookBadge(ctx, kind, x, y) {
  const info = OUTLOOK.kinds[kind];
  if (!info) return;
  const bx = x + HEX_SIZE * 0.5;
  const by = y - HEX_SIZE * 0.5;
  const r = HEX_SIZE * 0.22;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = info.color;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const ink = kind === 'kill' ? '#3a2a00' : '#ffffff';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const d = r * 0.55;
  ctx.beginPath();
  if (kind === 'kill') {
    ctx.arc(bx, by, d * 0.75, 0, Math.PI * 2);
    ctx.moveTo(bx - d * 1.25, by); ctx.lineTo(bx + d * 1.25, by);
    ctx.moveTo(bx, by - d * 1.25); ctx.lineTo(bx, by + d * 1.25);
  } else if (kind === 'win') {
    ctx.moveTo(bx - d, by + d * 0.5); ctx.lineTo(bx, by - d * 0.5); ctx.lineTo(bx + d, by + d * 0.5);
  } else if (kind === 'even') {
    ctx.moveTo(bx - d, by - d * 0.4); ctx.lineTo(bx + d, by - d * 0.4);
    ctx.moveTo(bx - d, by + d * 0.4); ctx.lineTo(bx + d, by + d * 0.4);
  } else if (kind === 'lose') {
    ctx.moveTo(bx - d, by - d * 0.5); ctx.lineTo(bx, by + d * 0.5); ctx.lineTo(bx + d, by - d * 0.5);
  } else {
    ctx.moveTo(bx, by - d); ctx.lineTo(bx, by + d * 0.25);
  }
  ctx.stroke();
  if (kind === 'die') {
    ctx.beginPath();
    ctx.arc(bx, by + d * 0.8, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Small badge with crossed swords at the top-left of a unit that helps a flanking attack.
function drawFlankBadge(ctx, x, y) {
  const bx = x - HEX_SIZE * 0.5;
  const by = y - HEX_SIZE * 0.5;
  const r = HEX_SIZE * 0.22;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffdd33';
  ctx.fill();
  ctx.strokeStyle = '#3a2a00';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // two crossed blades
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const d = r * 0.6;
  ctx.beginPath();
  ctx.moveTo(bx - d, by + d); ctx.lineTo(bx + d, by - d);
  ctx.moveTo(bx + d, by + d); ctx.lineTo(bx - d, by - d);
  ctx.stroke();
  ctx.restore();
}

// Strike planner: a pill above an own unit that could attack the selected enemy this turn, with the damage
// it would deal, coloured by the outlook of the trade; a small arrow when it would have to move first and
// the strike's place in the suggested order ("2·") when several are needed.
function drawStrikeBadge(ctx, s, x, y) {
  const info = OUTLOOK.kinds[s.kind] || OUTLOOK.kinds.even;
  const text = `${s.order ? `${s.order}·` : ''}${s.moved ? '→' : ''}−${s.damage}`;
  const h = Math.max(12, HEX_SIZE * 0.36);
  ctx.save();
  ctx.font = `bold ${Math.round(h * 0.78)}px sans-serif`;
  const w = ctx.measureText(text).width + h * 0.6;
  const bx = x - HEX_SIZE * 0.62;
  const by = y - HEX_SIZE * 0.72;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, h / 2);
  ctx.fillStyle = info.color;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = s.kind === 'kill' ? '#3a2a00' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + w / 2, by + h / 2 + 1);
  ctx.restore();
}

// Floating text (damage, capture): rises and fades, age is 0..1.
function drawFloater(ctx, f) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - f.age);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = f.y - 14 - f.age * 22;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(f.text, f.x, y);
  ctx.fillStyle = f.color;
  ctx.fillText(f.text, f.x, y);
  ctx.restore();
}

// Move exposure at the end of a move: a small disc at the bottom-right of the target tile – green ✓
// when no visible enemy can strike there next turn, else orange/red with the number of attackers.
function drawExposureBadge(ctx, { q, r, kind, count }) {
  const info = EXPOSURE.kinds[kind];
  if (!info) return;
  const c = tileCenter(q, r);
  const bx = c.x + HEX_SIZE * 0.48;
  const by = c.y + HEX_SIZE * 0.42;
  const rad = HEX_SIZE * 0.22;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, rad, 0, Math.PI * 2);
  ctx.fillStyle = info.color;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  if (kind === 'safe') {
    const d = rad * 0.5;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - d, by);
    ctx.lineTo(bx - d * 0.2, by + d * 0.7);
    ctx.lineTo(bx + d, by - d * 0.7);
    ctx.stroke();
  } else {
    ctx.font = `bold ${Math.round(rad * 1.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(count), bx, by + 1);
  }
  ctx.restore();
}

// Movement path: polyline through tile centers with an arrow at the end.
// turns = set for a multi-turn order: the line is dashed and the arrow shows the number of turns;
// faint = the selected unit's current order (drawn lighter).
// Orders overlay: every standing order of the player's units – a thin dashed line along the known route to
// its target in the order's colour, with a dot at the end (a shield when it digs in there, a ring on a
// patrol's other post); a follower's dotted link to its leader. Orders without a route draw nothing here –
// their badges on the units already say it.
export const ORDER_COLORS = { march: '#ffe27a', patrol: '#7ec8ff', heal: '#8be08b', follow: '#e8c08a' };
function drawOrders(ctx, orders) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const o of orders) {
    const color = ORDER_COLORS[o.kind];
    if (!color || !o.path || o.path.length < 2) continue;
    const pts = o.path.map((p) => tileCenter(p.q, p.r));
    ctx.setLineDash(o.kind === 'follow' ? [2, 5] : [6, 5]);
    for (const [stroke, width] of [['rgba(0,0,0,0.4)', 4.5], [color, 2.5]]) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const end = pts[pts.length - 1];
    if (o.kind === 'follow') continue; // the leader itself marks the end
    if (o.hold) drawShield(ctx, end.x, end.y);
    else {
      ctx.beginPath();
      ctx.arc(end.x, end.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    }
    if (o.post) {
      const c = tileCenter(o.post.q, o.post.r);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPath(ctx, path, turns = null, faint = false) {
  const pts = path.map((p) => tileCenter(p.q, p.r));
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  // the line stops just short of the center so the arrow tip stays sharp
  const tip = { x: end.x - Math.cos(ang) * 4, y: end.y - Math.sin(ang) * 4 };
  const base = { x: tip.x - Math.cos(ang) * 12, y: tip.y - Math.sin(ang) * 12 };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (faint) ctx.globalAlpha = 0.6;
  if (turns) ctx.setLineDash([8, 6]);
  for (const [color, width] of [['rgba(0,0,0,0.45)', 7], ['#ffe27a', 4]]) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(base.x, base.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(tip.x + Math.cos(ang) * 2, tip.y + Math.sin(ang) * 2);
  ctx.lineTo(base.x + Math.cos(ang + Math.PI / 2) * 8, base.y + Math.sin(ang + Math.PI / 2) * 8);
  ctx.lineTo(base.x + Math.cos(ang - Math.PI / 2) * 8, base.y + Math.sin(ang - Math.PI / 2) * 8);
  ctx.closePath();
  ctx.fillStyle = '#ffe27a';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  ctx.fill();
  ctx.stroke();
  if (turns) {
    // number of turns in a badge next to the target
    const label = `${turns} turn${turns === 1 ? '' : 's'}`;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bx = end.x;
    const by = end.y - 20;
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(20,22,30,0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - 9, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.fillText(label, bx, by + 1);
  } else {
    // dots on intermediate tiles
    ctx.fillStyle = '#ffe27a';
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Swap partner while picking: a light-blue dashed ring with two small arrows chasing each other.
function drawSwapRing(ctx, x, y) {
  const rad = HEX_SIZE * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7fd8ff';
  for (const a of [-Math.PI / 4, (3 * Math.PI) / 4]) {
    // arrow head on the ring pointing clockwise
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    const tx = -Math.sin(a);
    const ty = Math.cos(a);
    ctx.beginPath();
    ctx.moveTo(px + tx * 6, py + ty * 6);
    ctx.lineTo(px - tx * 3 + Math.cos(a) * 5, py - ty * 3 + Math.sin(a) * 5);
    ctx.lineTo(px - tx * 3 - Math.cos(a) * 5, py - ty * 3 - Math.sin(a) * 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Rally route: a thin dashed white line from the city to its flag.
function drawRallyLine(ctx, path) {
  const pts = path.map((p) => tileCenter(p.q, p.r));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([3, 6]);
  for (const [color, width] of [['rgba(0,0,0,0.4)', 5], ['rgba(255,255,255,0.85)', 2.5]]) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

// Rally flag: a pole with a red pennant, its foot at (x, y).
function drawRallyFlag(ctx, x, y, alpha = 1) {
  const h = HEX_SIZE * 0.75;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(x, y, HEX_SIZE * 0.16, HEX_SIZE * 0.06, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.strokeStyle = '#3b2a1a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#e8d9b5';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1, y - h);
  ctx.quadraticCurveTo(x + h * 0.35, y - h * 0.92, x + h * 0.6, y - h * 0.78);
  ctx.quadraticCurveTo(x + h * 0.35, y - h * 0.66, x + 1, y - h * 0.5);
  ctx.closePath();
  ctx.fillStyle = '#e04a3a';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Pillaged resource: the marker is dimmed with ash and a small flame burns over it.
function drawPillaged(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,36,34,0.62)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#e0662a';
  ctx.setLineDash([3, 2]);
  ctx.stroke();
  ctx.setLineDash([]);
  // flame: an outer orange drop with a yellow core
  const flame = (h, w, color) => {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.bezierCurveTo(x + w, y - h * 0.3, x + w, y + 4, x, y + 5);
    ctx.bezierCurveTo(x - w, y + 4, x - w, y - h * 0.3, x, y - h);
    ctx.fillStyle = color;
    ctx.fill();
  };
  flame(8, 5.5, '#ff7a1f');
  flame(3.5, 3, '#ffd34d');
  ctx.restore();
}

// Resource marker in the upper right of the tile: gold nuggets or a horseshoe.
function drawResource(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.35, 1.35);
  ctx.translate(-x, -y);
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,22,30,0.8)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = kind === 'gold' ? '#f2c94c' : '#e8e2d0';
  ctx.stroke();
  if (kind === 'gold') {
    ctx.fillStyle = '#f2c94c';
    ctx.strokeStyle = '#7a5a10';
    ctx.lineWidth = 0.8;
    for (const [dx, dy, r] of [[-2.5, 1.5, 2.6], [2.5, 1.8, 2.3], [0, -2, 2.4]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy - r);
      ctx.lineTo(x + dx + r, y + dy + r * 0.7);
      ctx.lineTo(x + dx - r, y + dy + r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (kind === 'horses') {
    // horseshoe: a thick U opening downwards
    ctx.strokeStyle = '#d9d4c7';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + 0.5, 3.6, Math.PI * 0.95, Math.PI * 2.05);
    ctx.moveTo(x - 3.6, y + 0.8);
    ctx.lineTo(x - 3.2, y + 4);
    ctx.moveTo(x + 3.6, y + 0.8);
    ctx.lineTo(x + 3.2, y + 4);
    ctx.stroke();
  }
  ctx.restore();
}

// Roads: from each road tile, half a segment towards every neighboring road tile.
function drawRoad(ctx, state, t, c) {
  const ends = [];
  for (const n of neighbors(t.q, t.r)) {
    const nt = state.tiles[key(n.q, n.r)];
    if (!nt || !nt.road) continue;
    const nc = tileCenter(n.q, n.r);
    ends.push({ x: (c.x + nc.x) / 2, y: (c.y + nc.y) / 2 });
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (const [color, width] of [['#6b4f2a', 6], ['#c9a66b', 3]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const e of ends) {
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(e.x, e.y);
    }
    if (!ends.length) ctx.arc(c.x, c.y, width / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Rivers along hex edges. Each edge is drawn once (from the tile with the smaller key, or
// when the neighbor is off the map). Bridge = road on both sides of the edge.
// City borders: on each territory tile, the edges towards a different territory (or none) are drawn
// slightly inset in the colour of the city's owner, so neighbouring borders sit side by side.
// Threat overlay: red shade on tiles enemies could attack next turn, stronger with more attackers.
function drawThreats(ctx, threats) {
  ctx.save();
  for (const [k, n] of threats) {
    const [q, r] = k.split(',').map(Number);
    const c = tileCenter(q, r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
    ctx.fillStyle = `rgba(225,40,40,${Math.min(0.5, 0.22 + 0.12 * (n - 1))})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,90,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

// Aim zones: a dashed inner outline with a small crosshair on tiles an aiming archer covers – red for the
// enemy's (a move through them gets shot at), light amber for the selected own archer's.
function drawAimZones(ctx, zones) {
  ctx.save();
  for (const [k, kind] of zones) {
    const [q, r] = k.split(',').map(Number);
    const c = tileCenter(q, r);
    const color = kind === 'enemy' ? 'rgba(255,110,80,0.9)' : 'rgba(255,214,140,0.9)';
    hexPath(ctx, c.x, c.y, HEX_SIZE - 6);
    ctx.fillStyle = kind === 'enemy' ? 'rgba(230,70,40,0.12)' : 'rgba(255,210,120,0.12)';
    ctx.fill();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    drawCrosshair(ctx, c.x + HEX_SIZE * 0.42, c.y - HEX_SIZE * 0.42, color, 3.5);
  }
  ctx.restore();
}

// A crosshair: a ring with four ticks.
function drawCrosshair(ctx, x, y, color, r) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.moveTo(x - r - 2, y); ctx.lineTo(x - r + 1.5, y);
  ctx.moveTo(x + r + 2, y); ctx.lineTo(x + r - 1.5, y);
  ctx.moveTo(x, y - r - 2); ctx.lineTo(x, y - r + 1.5);
  ctx.moveTo(x, y + r + 2); ctx.lineTo(x, y + r - 1.5);
  ctx.stroke();
  ctx.restore();
}

// Aiming unit: a dark disc with a light crosshair at the top right.
function drawAimBadge(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#3a1f14';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.stroke();
  drawCrosshair(ctx, x, y, '#ffd9a0', 2.4);
}

// Enemy reach: orange tiles the selected enemy could move to next turn, red edge on the tiles it could
// only strike from there.
function drawEnemyReach(ctx, reach) {
  ctx.save();
  for (const k of reach.strikes) {
    if (reach.moves.has(k)) continue;
    const [q, r] = k.split(',').map(Number);
    const c = tileCenter(q, r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
    ctx.fillStyle = 'rgba(225,50,50,0.16)';
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(255,100,90,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const k of reach.moves) {
    const [q, r] = k.split(',').map(Number);
    const c = tileCenter(q, r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
    ctx.fillStyle = 'rgba(255,160,50,0.3)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,110,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

// Ghost range of a last-seen enemy: a faint violet wash over every known tile it could be on by the end of
// the enemy's next turn (lighter the more turns it needs), own cities it could reach get a red dashed ring.
function drawGhostRange(ctx, range) {
  ctx.save();
  for (const [k, t] of range.tiles) {
    const [q, r] = k.split(',').map(Number);
    const c = tileCenter(q, r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
    ctx.fillStyle = `rgba(150,120,230,${t === 1 ? 0.32 : 0.2})`;
    ctx.fill();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(190,170,255,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const city of range.cities) {
    const c = tileCenter(city.q, city.r);
    hexPath(ctx, c.x, c.y, HEX_SIZE - 2);
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = 'rgba(255,80,70,0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

// Vantage point: a small disc at the bottom-left of the tile in the kind's colour with a drawn glyph – a fir tree
// for an ambush from the woods, two hill tops for high ground, a hill with an arrow for hilltop reach (shapes only,
// no font needed).
function drawVantageBadge(ctx, { q, r, kind }) {
  const info = VANTAGE.kinds[kind];
  if (!info) return;
  const c = tileCenter(q, r);
  const bx = c.x - HEX_SIZE * 0.48;
  const by = c.y + HEX_SIZE * 0.42;
  const rad = HEX_SIZE * 0.2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, rad, 0, Math.PI * 2);
  ctx.fillStyle = info.color;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  if (kind === 'ambush') {
    ctx.moveTo(bx, by - rad * 0.7);
    ctx.lineTo(bx + rad * 0.5, by + rad * 0.35);
    ctx.lineTo(bx - rad * 0.5, by + rad * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(bx - rad * 0.1, by + rad * 0.3, rad * 0.2, rad * 0.35);
  } else if (kind === 'reach') {
    // one hill top on the left with an arrow flying off it to the right
    ctx.moveTo(bx - rad * 0.75, by + rad * 0.5);
    ctx.lineTo(bx - rad * 0.3, by - rad * 0.2);
    ctx.lineTo(bx + rad * 0.15, by + rad * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - rad * 0.3, by - rad * 0.35);
    ctx.lineTo(bx + rad * 0.55, by - rad * 0.35);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, rad * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + rad * 0.8, by - rad * 0.35);
    ctx.lineTo(bx + rad * 0.45, by - rad * 0.6);
    ctx.lineTo(bx + rad * 0.45, by - rad * 0.1);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.moveTo(bx - rad * 0.7, by + rad * 0.45);
    ctx.lineTo(bx - rad * 0.25, by - rad * 0.45);
    ctx.lineTo(bx + rad * 0.05, by + rad * 0.05);
    ctx.lineTo(bx + rad * 0.3, by - rad * 0.25);
    ctx.lineTo(bx + rad * 0.7, by + rad * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Rest spot of a wounded selected unit: a green outline on the tile and a green disc with a white cross
// at its top-left (clear of the outlook badge at the top-right and the exposure badge at the bottom-right).
function drawRestSpot(ctx, spot) {
  const c = tileCenter(spot.q, spot.r);
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
  ctx.strokeStyle = '#5fd47a';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  const bx = c.x - HEX_SIZE * 0.5;
  const by = c.y - HEX_SIZE * 0.5;
  const r = HEX_SIZE * 0.22;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2f9e4f';
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const d = r * 0.6;
  const w = r * 0.28;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx - w / 2, by - d, w, d * 2);
  ctx.fillRect(bx - d, by - w / 2, d * 2, w);
  ctx.restore();
}

// Cover spot of an exposed selected unit: a blue dashed outline just inside the tile and a small blue shield at
// its top centre (clear of the rest spot's cross at the top-left and the outlook badge at the top-right).
// Sure kill left: a gold dashed inner outline with a small blade at the top on the tile to strike from.
function drawKillSpot(ctx, spot) {
  const c = tileCenter(spot.q, spot.r);
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 6);
  ctx.strokeStyle = WRAP_UP.killColor;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  const s = HEX_SIZE * 0.2;
  const x = c.x;
  const y = c.y - HEX_SIZE * 0.62;
  ctx.beginPath(); // the blade, point up
  ctx.moveTo(x, y - s * 1.3);
  ctx.lineTo(x + s * 0.35, y + s * 0.3);
  ctx.lineTo(x - s * 0.35, y + s * 0.3);
  ctx.closePath();
  ctx.fillStyle = WRAP_UP.killColor;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath(); // cross guard and grip
  ctx.moveTo(x - s * 0.8, y + s * 0.45);
  ctx.lineTo(x + s * 0.8, y + s * 0.45);
  ctx.moveTo(x, y + s * 0.45);
  ctx.lineTo(x, y + s * 1.1);
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = WRAP_UP.killColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawCoverSpot(ctx, spot) {
  const c = tileCenter(spot.q, spot.r);
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 6);
  ctx.strokeStyle = COVER_SPOT.color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  const s = HEX_SIZE * 0.2;
  const x = c.x;
  const y = c.y - HEX_SIZE * 0.62;
  ctx.beginPath();
  ctx.moveTo(x - s, y - s);
  ctx.lineTo(x + s, y - s);
  ctx.lineTo(x + s, y);
  ctx.quadraticCurveTo(x + s, y + s * 0.9, x, y + s * 1.3);
  ctx.quadraticCurveTo(x - s, y + s * 0.9, x - s, y);
  ctx.closePath();
  ctx.fillStyle = COVER_SPOT.color;
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath(); // a white bar down the middle
  ctx.moveTo(x, y - s * 0.7);
  ctx.lineTo(x, y + s * 0.9);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// Siege planner: a gate tile worth standing on – a dashed steel outline with a chain link badge at the top.
function drawGateSpot(ctx, spot) {
  const c = tileCenter(spot.q, spot.r);
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 3);
  ctx.strokeStyle = '#d4d8e0';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  const bx = c.x + HEX_SIZE * 0.5;
  const by = c.y - HEX_SIZE * 0.5;
  ctx.beginPath();
  ctx.arc(bx, by, HEX_SIZE * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#3b4150';
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // two interlocked links
  ctx.strokeStyle = '#e6e9ef';
  ctx.lineWidth = 1.6;
  for (const dx of [-2.2, 2.2]) {
    ctx.beginPath();
    ctx.ellipse(bx + dx, by, 3, 1.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// An own unit the selected enemy could attack next turn: a red dashed ring.
function drawReachTarget(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, HEX_SIZE * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = '#ff4d4d';
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.restore();
}

// A small stop sign (octagon with a white bar) low in the tile: "the move ends here".
function drawZocStop(ctx, x, y) {
  const r = Math.max(5, HEX_SIZE * 0.2);
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = '#c62f2f';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - r * 0.55, y - r * 0.15, r * 1.1, r * 0.3);
  ctx.restore();
}

function drawBorders(ctx, state, known, cities = state.cities) {
  const terr = territoryMap(state);
  const owner = new Map(cities.map((c) => [c.id, c.owner]));
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 3]); // dashed, so borders can't be mistaken for rivers (solid double lines)
  for (const [k, cityId] of terr) {
    const t = state.tiles[k];
    if (!known(t.q, t.r)) continue;
    const who = owner.get(cityId);
    const c = tileCenter(t.q, t.r);
    if (who !== null) {
      // a light tint of the owner's colour over the whole realm
      hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = PLAYERS[who].color;
      ctx.fill();
    }
    const corners = hexCorners(c.x, c.y, HEX_SIZE - 3);
    ctx.strokeStyle = who === null ? NEUTRAL_COLOR : PLAYERS[who].color;
    ctx.globalAlpha = who === null ? 0.7 : 0.95;
    for (let d = 0; d < 6; d++) {
      const nId = terr.get(key(t.q + DIRS[d][0], t.r + DIRS[d][1]));
      if (nId !== undefined && owner.get(nId) === who) continue; // same owner – no border inside the realm
      // direction d points at angle −60·d°, the edge lies between corners (6−d)%6 and (7−d)%6
      const p1 = corners[(6 - d) % 6];
      const p2 = corners[(7 - d) % 6];
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRivers(ctx, state, known, seen) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const t of Object.values(state.tiles)) {
    if (!t.rivers) continue;
    const c = tileCenter(t.q, t.r);
    const corners = hexCorners(c.x, c.y, HEX_SIZE);
    for (const d of t.rivers) {
      const n = { q: t.q + DIRS[d][0], r: t.r + DIRS[d][1] };
      const nk = key(n.q, n.r);
      const nt = state.tiles[nk];
      if (nt && nk < key(t.q, t.r)) continue;
      if (!known(t.q, t.r) && !(nt && known(n.q, n.r))) continue;
      const lit = seen(t.q, t.r) || (nt && seen(n.q, n.r));
      // direction d points at angle −60·d°, the edge lies between corners (6−d)%6 and (7−d)%6
      const p1 = corners[(6 - d) % 6];
      const p2 = corners[(7 - d) % 6];
      ctx.globalAlpha = lit ? 1 : 0.55;
      for (const [color, width] of riverStyle(state)) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      if (t.road && nt && nt.road) drawBridge(ctx, p1, p2);
    }
  }
  ctx.restore();
}

// River colours and widths by season: swollen in spring, ice in winter.
function riverStyle(state) {
  const season = seasonAt(state);
  if (season === 'winter') return [['#7d9fb8', 6], ['#e4f2fb', 3.5]];
  if (season === 'spring') return [['#1f4f86', 8.5], ['#6cb4ef', 5]];
  return [['#1f4f86', 6], ['#5fa8e8', 3.5]];
}

// Winter: a pale veil of snow on the tile plus a few flakes at fixed spots (seeded by the tile, so they don't flicker).
function drawSnow(ctx, x, y, seed) {
  ctx.fillStyle = 'rgba(236,244,252,0.32)';
  ctx.fill();
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const a = ((seed * 37 + i * 97) % 360) * Math.PI / 180;
    const d = 6 + ((seed * 11 + i * 23) % 16);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBridge(ctx, p1, p2) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang);
  ctx.fillStyle = '#8a6a3c';
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = 1;
  ctx.fillRect(-5, -7, 10, 14);
  ctx.strokeRect(-5, -7, 10, 14);
  ctx.restore();
}

// Saplings: four small green sprouts on plains that will be a forest in a few rounds.
function drawSaplings(ctx, x, y) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [dx, dy] of [[-12, 9], [-3, 1], [6, 9], [12, -1]]) {
    ctx.strokeStyle = '#5b3d1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy + 3);
    ctx.lineTo(x + dx, y + dy - 2);
    ctx.stroke();
    ctx.fillStyle = '#3f9a3a';
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy - 8);
    ctx.lineTo(x + dx - 3.5, y + dy - 1);
    ctx.lineTo(x + dx + 3.5, y + dy - 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// A farm: a few furrowed field strips in wheat and green, slanted like ploughed land.
function drawFarm(ctx, x, y) {
  ctx.save();
  const strips = [['#d9b54a', -14], ['#8fb04a', -5], ['#d9b54a', 4], ['#b9a04a', 13]];
  for (const [color, dx] of strips) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + dx - 5, y + 12);
    ctx.lineTo(x + dx + 1, y + 12);
    ctx.lineTo(x + dx + 5, y - 4);
    ctx.lineTo(x + dx - 1, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 60, 20, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x + dx - 2, y + 12);
    ctx.lineTo(x + dx + 2, y - 4);
    ctx.stroke();
  }
  ctx.restore();
}

// A stockade: a ring of sharpened wooden stakes around the tile, open towards the bottom like a gate, so the
// unit standing in it stays readable.
function drawStockade(ctx, x, y) {
  ctx.save();
  const R = HEX_SIZE - 8;
  const gate = (a) => Math.abs(a - Math.PI / 2) < 0.45; // the gap at the bottom
  // a rail binding the stakes together
  ctx.strokeStyle = 'rgba(60, 35, 12, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, R, R * 0.92, 0, Math.PI / 2 + 0.45, Math.PI / 2 - 0.45 + Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI * 2;
    if (gate(a)) continue;
    const sx = x + Math.cos(a) * R;
    const sy = y + Math.sin(a) * R * 0.92;
    ctx.fillStyle = i % 2 ? '#c48c4c' : '#a87038';
    ctx.strokeStyle = 'rgba(45, 25, 8, 0.9)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx - 2.6, sy + 4);
    ctx.lineTo(sx - 2.6, sy - 3.5);
    ctx.lineTo(sx, sy - 7.5);
    ctx.lineTo(sx + 2.6, sy - 3.5);
    ctx.lineTo(sx + 2.6, sy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Beacon alarm: a dashed red hex outline and a small red "!" disc next to the fire basket (see drawBeacon).
function drawAlarm(ctx, c) {
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 4);
  ctx.setLineDash([5, 3]);
  ctx.strokeStyle = 'rgba(230, 50, 40, 0.9)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.setLineDash([]);
  const x = c.x - 15 + 9;
  const y = c.y - 23;
  ctx.fillStyle = '#d8342a';
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', x, y + 0.5);
  ctx.restore();
}

// A beacon: a tall pole at the left edge of the tile with an iron fire basket and a flame on top, so the unit
// standing on the tile stays readable.
function drawBeacon(ctx, x, y) {
  ctx.save();
  const px = x - 15;
  const top = y - 17;
  // the pole with two braces
  ctx.strokeStyle = 'rgba(45, 25, 8, 0.95)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(px, y + 12);
  ctx.lineTo(px, top + 3);
  ctx.stroke();
  ctx.strokeStyle = '#9a6a36';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(px, y + 12);
  ctx.lineTo(px, top + 3);
  ctx.moveTo(px - 5, y + 12);
  ctx.lineTo(px, y + 2);
  ctx.lineTo(px + 5, y + 12);
  ctx.stroke();
  // the fire basket
  ctx.fillStyle = '#3a3a40';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(px - 5, top);
  ctx.lineTo(px + 5, top);
  ctx.lineTo(px + 3, top + 4);
  ctx.lineTo(px - 3, top + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // a glow and the flame
  const glow = ctx.createRadialGradient(px, top - 3, 1, px, top - 3, 10);
  glow.addColorStop(0, 'rgba(255, 210, 90, 0.75)');
  glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, top - 3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a1e';
  ctx.beginPath();
  ctx.moveTo(px - 4, top);
  ctx.quadraticCurveTo(px - 5, top - 6, px, top - 11);
  ctx.quadraticCurveTo(px + 5, top - 6, px + 4, top);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe07a';
  ctx.beginPath();
  ctx.moveTo(px - 2, top);
  ctx.quadraticCurveTo(px - 2.5, top - 4, px, top - 7);
  ctx.quadraticCurveTo(px + 2.5, top - 4, px + 2, top);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Stumps of a felled forest: three small cut trunks where the trees stood.
function drawStumps(ctx, x, y) {
  ctx.save();
  for (const [dx, dy] of [[-9, 6], [0, -3], [9, 6]]) {
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(x + dx - 3, y + dy - 2, 6, 5);
    ctx.fillStyle = '#d9b77e';
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy - 2, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTerrainDetail(ctx, terrain, x, y) {
  ctx.save();
  if (terrain === 'forest') {
    ctx.fillStyle = 'rgba(20,50,20,0.55)';
    for (const [dx, dy] of [[-9, 4], [0, -6], [9, 4]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy - 8);
      ctx.lineTo(x + dx - 6, y + dy + 4);
      ctx.lineTo(x + dx + 6, y + dy + 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (terrain === 'hills') {
    ctx.strokeStyle = 'rgba(80,60,30,0.6)';
    ctx.lineWidth = 2;
    for (const dx of [-8, 8]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + 6, 8, Math.PI, 0);
      ctx.stroke();
    }
  } else if (terrain === 'mountain') {
    ctx.fillStyle = 'rgba(60,55,55,0.8)';
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 10);
    ctx.lineTo(x - 3, y - 12);
    ctx.lineTo(x + 3, y - 2);
    ctx.lineTo(x + 7, y - 8);
    ctx.lineTo(x + 15, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 6);
    ctx.lineTo(x - 3, y - 12);
    ctx.lineTo(x, y - 7);
    ctx.closePath();
    ctx.fill();
  } else if (terrain === 'water') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    for (const dy of [-5, 5]) {
      ctx.beginPath();
      ctx.moveTo(x - 10, y + dy);
      ctx.quadraticCurveTo(x - 5, y + dy - 4, x, y + dy);
      ctx.quadraticCurveTo(x + 5, y + dy + 4, x + 10, y + dy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCity(ctx, city) {
  const c = tileCenter(city.q, city.r);
  const color = city.owner === null ? NEUTRAL_COLOR : PLAYERS[city.owner].color;
  ctx.save();
  hexPath(ctx, c.x, c.y, HEX_SIZE - 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  // houses
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  const houses = city.capital ? [[-10, -14], [0, -18], [10, -14]] : [[-6, -14], [6, -14]];
  for (const [dx, dy] of houses) {
    const x = c.x + dx;
    const y = c.y + dy;
    ctx.beginPath();
    ctx.rect(x - 4, y, 8, 6);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y - 5);
    ctx.lineTo(x + 5, y);
    ctx.fill();
    ctx.stroke();
  }
  drawBuildings(ctx, city, c.x, c.y);
  drawSize(ctx, city, c.x, c.y);
  if (cityUnrest(city)) drawUnrest(ctx, c.x + houses[0][0], c.y + houses[0][1] - 5);
  if (city.owner === 0) drawFocus(ctx, focusOf(city), c.x + 15, c.y + 25); // the AI's focus stays its secret
  if (city.owner === 0 && city.order) drawOrder(ctx, c.x - 15, c.y + 25);
  if (city.owner === 0 && city.buildOrder) drawBuildOrder(ctx, c.x + 24, c.y + 17);
  ctx.restore();
}

// City focus badge right of the size dots (nothing for balanced): commerce = gold coin,
// granary = green disc with an ear of grain, fortress = small grey tower.
function drawFocus(ctx, focus, x, y) {
  if (focus === 'balanced') return;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  if (focus === 'fortress') {
    ctx.fillStyle = '#b9b4a8';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.lineTo(x - 4, y - 4);
    for (const dx of [-4, -1.5, 1.5]) { ctx.lineTo(x + dx, y - 6); ctx.lineTo(x + dx + 1.3, y - 6); ctx.lineTo(x + dx + 1.3, y - 4); ctx.lineTo(x + dx + 2.5, y - 4); }
    ctx.lineTo(x + 4, y - 6);
    ctx.lineTo(x + 4, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = focus === 'commerce' ? '#f2c84b' : '#7fbf4d';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = focus === 'commerce' ? 'rgba(120,80,0,0.9)' : '#f4e7a1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (focus === 'commerce') {
      ctx.arc(x, y, 2.3, 0, Math.PI * 2);
    } else {
      ctx.moveTo(x, y + 3); ctx.lineTo(x, y - 3);
      for (const dy of [-2, 0, 2]) { ctx.moveTo(x, y + dy); ctx.lineTo(x - 2, y + dy - 1.5); ctx.moveTo(x, y + dy); ctx.lineTo(x + 2, y + dy - 1.5); }
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Recruit order waiting: a small hourglass left of the size dots.
// Build order badge: a small gold brick stack (three bricks) – the city is saving up for a building.
function drawBuildOrder(ctx, x, y) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.fillStyle = '#ffe27a';
  for (const [dx, dy] of [[-5, 0], [1, 0], [-2, -4.5]]) {
    ctx.fillRect(x + dx, y + dy, 5.5, 4);
    ctx.strokeRect(x + dx, y + dy, 5.5, 4);
  }
  ctx.restore();
}

function drawOrder(ctx, x, y) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath();
  ctx.moveTo(x - 3.5, y - 5); ctx.lineTo(x + 3.5, y - 5); ctx.lineTo(x, y);
  ctx.closePath();
  ctx.moveTo(x - 3.5, y + 5); ctx.lineTo(x + 3.5, y + 5); ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(x - 4.5, y - 6, 9, 1.5);
  ctx.fillRect(x - 4.5, y + 4.5, 9, 1.5);
  ctx.restore();
}

// Encirclement: a ring of dark iron chain links around the city tile.
function drawSiege(ctx, c) {
  ctx.save();
  const R = HEX_SIZE * 0.78;
  const links = 12;
  for (let i = 0; i < links; i++) {
    const a = (i / links) * Math.PI * 2;
    ctx.save();
    ctx.translate(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    // links alternate: face-on (an oval) and edge-on (a short bar)
    if (i % 2 === 0) ctx.ellipse(0, 0, 4.6, 2.7, 0, 0, Math.PI * 2);
    else { ctx.moveTo(-4, 0); ctx.lineTo(4, 0); }
    ctx.strokeStyle = 'rgba(15,15,18,0.95)';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = '#c9cdd4';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// Unrest: a small flame on the roof of the first house (x, y = the roof top).
function drawUnrest(ctx, x0, y0) {
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(1.3, 1.3);
  const x = 0;
  const y = 0;
  ctx.beginPath();
  ctx.moveTo(x, y + 1);
  ctx.bezierCurveTo(x - 6, y - 2, x - 3, y - 7, x - 1, y - 11);
  ctx.bezierCurveTo(x, y - 7, x + 3, y - 8, x + 2, y - 12);
  ctx.bezierCurveTo(x + 6, y - 7, x + 6, y - 2, x, y + 1);
  ctx.fillStyle = '#ff7a1a';
  ctx.strokeStyle = 'rgba(90,20,0,0.85)';
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + 0.5, y - 3, 1.6, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe066';
  ctx.fill();
  ctx.restore();
}

// City size: one small dot per size along the bottom edge (filled = reached, hollow = still to grow).
function drawSize(ctx, city, x, y) {
  const size = citySize(city);
  const color = city.owner === null ? NEUTRAL_COLOR : PLAYERS[city.owner].color;
  ctx.lineWidth = 1;
  for (let i = 0; i < GROWTH.maxSize; i++) {
    ctx.beginPath();
    ctx.arc(x + (i - (GROWTH.maxSize - 1) / 2) * 6, y + 26, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = i < size ? '#fff6d8' : 'rgba(0,0,0,0.35)';
    ctx.strokeStyle = i < size ? 'rgba(0,0,0,0.7)' : color;
    ctx.fill();
    ctx.stroke();
  }
}

// Breached walls: the stone rim with its upper right side knocked out – rubble in the gap and a dark crack.
function drawBreachedWalls(ctx, x, y) {
  const pts = hexCorners(x, y, HEX_SIZE - 8);
  ctx.beginPath();
  // corners 0..5 of a pointy-top hex start at the upper right; leave out the edge from corner 5 to corner 0
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= 5; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#a89f8d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  const gap = { x: (pts[5].x + pts[0].x) / 2, y: (pts[5].y + pts[0].y) / 2 };
  ctx.fillStyle = '#c2b59a';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1;
  for (const [dx, dy, r] of [[-7, -2, 3], [0, -1, 3.4], [6, 3, 2.6], [-2, 5, 2.4]]) {
    ctx.beginPath();
    ctx.arc(gap.x + dx, gap.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(gap.x - 9, gap.y - 5);
  ctx.lineTo(gap.x - 4, gap.y - 1);
  ctx.lineTo(gap.x - 7, gap.y + 3);
  ctx.lineTo(gap.x - 2, gap.y + 8);
  ctx.strokeStyle = '#2a1c10';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Small building markers: walls = stone rim, market = coin, barracks = flag, watchtower = tower,
// temple = sun, infirmary = red cross, academy = blue star.
function drawBuildings(ctx, city, x, y) {
  const has = (b) => city.buildings && city.buildings.includes(b);
  if (has('walls') && city.breach) drawBreachedWalls(ctx, x, y);
  else if (has('walls')) {
    hexPath(ctx, x, y, HEX_SIZE - 8);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#d9d4c7';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (has('market')) {
    ctx.beginPath();
    ctx.arc(x - 19, y + 9, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c94c';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }
  if (has('barracks')) {
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 17, y + 14);
    ctx.lineTo(x + 17, y + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 17, y + 2);
    ctx.lineTo(x + 25, y + 5);
    ctx.lineTo(x + 17, y + 8);
    ctx.closePath();
    ctx.fillStyle = '#e04848';
    ctx.fill();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  if (has('watchtower')) {
    // a narrow stone tower with battlements, left of the houses
    const tx = x - 23;
    const ty = y - 4;
    ctx.fillStyle = '#c9c2b2';
    ctx.beginPath();
    ctx.rect(tx - 2.5, ty - 6, 5, 11);
    ctx.rect(tx - 4, ty - 9, 8, 3);
    ctx.fill();
    ctx.stroke();
  }
  if (has('temple')) {
    // a small sun
    const tx = x + 23;
    const ty = y - 4;
    ctx.beginPath();
    ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd34d';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a) * 5, ty + Math.sin(a) * 5);
      ctx.lineTo(tx + Math.cos(a) * 7, ty + Math.sin(a) * 7);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  }
  if (has('infirmary')) {
    // a red cross on white
    const tx = x - 17;
    const ty = y + 21;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tx - 4.5, ty - 4.5, 9, 9);
    ctx.strokeRect(tx - 4.5, ty - 4.5, 9, 9);
    ctx.fillStyle = '#d83a3a';
    ctx.fillRect(tx - 1.2, ty - 3.5, 2.4, 7);
    ctx.fillRect(tx - 3.5, ty - 1.2, 7, 2.4);
  }
  if (has('academy')) {
    // a blue star (veterans are trained here)
    const tx = x + 17;
    const ty = y + 21;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 2.2 : 5;
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      ctx.lineTo(tx + Math.cos(a) * r, ty + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#7fb2ff';
    ctx.fill();
    ctx.stroke();
  }
}

// A small boot (forced march): shaft, then the foot pointing right.
function drawBoot(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 6);
  ctx.lineTo(x + 1, y - 6);
  ctx.lineTo(x + 1, y);
  ctx.lineTo(x + 5, y + 1);
  ctx.quadraticCurveTo(x + 6, y + 4, x + 4, y + 5);
  ctx.lineTo(x - 4, y + 5);
  ctx.closePath();
  ctx.fillStyle = '#c79a5b';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
}

function drawShield(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 5);
  ctx.lineTo(x + 5, y - 5);
  ctx.lineTo(x + 5, y);
  ctx.quadraticCurveTo(x + 4, y + 4, x, y + 6);
  ctx.quadraticCurveTo(x - 4, y + 4, x - 5, y);
  ctx.closePath();
  ctx.fillStyle = '#d9e4f2';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
}

// Small compass (explore order): a light disc with a red/white needle.
function drawCompass(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f3ecd2';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 4.5); ctx.lineTo(x + 2, y); ctx.lineTo(x - 2, y); ctx.closePath();
  ctx.fillStyle = '#d23c3c';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y + 4.5); ctx.lineTo(x + 2, y); ctx.lineTo(x - 2, y); ctx.closePath();
  ctx.fillStyle = '#555';
  ctx.fill();
}

// Small patrol badge: a light disc with two arrows chasing each other round.
function drawPatrol(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e4eefc';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
  ctx.strokeStyle = '#2f5fa8';
  ctx.fillStyle = '#2f5fa8';
  ctx.lineWidth = 1.2;
  for (const turn of [0, Math.PI]) {
    ctx.beginPath();
    ctx.arc(x, y, 3, turn + 0.3, turn + Math.PI - 0.5);
    ctx.stroke();
    const a = turn + Math.PI - 0.5;
    const ex = x + 3 * Math.cos(a);
    const ey = y + 3 * Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(ex - 1.6 * Math.cos(a - 0.9), ey - 1.6 * Math.sin(a - 0.9));
    ctx.lineTo(ex + 1.8 * Math.cos(a + Math.PI / 2), ey + 1.8 * Math.sin(a + Math.PI / 2));
    ctx.lineTo(ex + 1.6 * Math.cos(a - 0.9 + Math.PI), ey + 1.6 * Math.sin(a - 0.9 + Math.PI));
    ctx.closePath();
    ctx.fill();
  }
}

// Small follow badge: a light disc with two footprints one behind the other.
function drawFollow(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f3e7cf';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
  ctx.fillStyle = '#7a4f1d';
  for (const [dx, dy] of [[-1.7, 1.4], [1.7, -1.4]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy, 1.2, 2, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Small eye (sentry): a light disc with a dark eye; green-tinted while resting until healed.
function drawEye(ctx, x, y, heal) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = heal ? '#c9f2d8' : '#eef2f6';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, y);
  ctx.quadraticCurveTo(x, y - 3.6, x + 4, y);
  ctx.quadraticCurveTo(x, y + 3.6, x - 4, y);
  ctx.closePath();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#2a3340';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#2a3340';
  ctx.fill();
}

// Vengeance mark: a dashed orange ring just outside the unit's disc with two ticks pointing in, like a reticle.
function drawWantedRing(ctx, x, y) {
  const r = 16.5;
  ctx.save();
  ctx.strokeStyle = '#ffab40';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const a of [0, 1]) { // left and right: the badges sit at the corners, rank and HP above and below
    const dx = Math.cos(a * Math.PI);
    const dy = Math.sin(a * Math.PI);
    ctx.moveTo(x + dx * (r + 3), y + dy * (r + 3));
    ctx.lineTo(x + dx * (r - 2), y + dy * (r - 2));
  }
  ctx.stroke();
  ctx.restore();
}

function drawUnit(ctx, u, x, y, selected, active) {
  const t = UNIT_TYPES[u.type];
  const p = PLAYERS[u.owner];
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y + 3, 13, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.strokeStyle = selected ? '#ffffff' : 'rgba(0,0,0,0.6)';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.symbol, x, y + 4);
  // rank: gold stars above the unit
  let rank = 0;
  RANKS.forEach((r, i) => { if ((u.xp || 0) >= r.xp) rank = i; });
  if (rank > 0) {
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(RANKS[rank].symbol, x, y - 13);
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(RANKS[rank].symbol, x, y - 13);
  }
  // fortified: a small shield at the bottom right
  if (u.fortified) drawShield(ctx, x + 11, y + 10);
  // forced march: a small boot at the bottom right (a marching unit can't be fortified)
  if (u.marched) drawBoot(ctx, x + 11, y + 10);
  // exploring: a small compass at the bottom left
  if (u.explore) drawCompass(ctx, x - 11, y + 10);
  // on patrol: two curved arrows at the bottom left (a patrol has no explore or watch order)
  if (u.goto && u.goto.patrol) drawPatrol(ctx, x - 11, y + 10);
  // following another unit: footprints at the bottom left (a follow order is a move order of its own)
  if (u.goto && u.goto.follow !== undefined) drawFollow(ctx, x - 11, y + 10);
  // taking aim: a crosshair at the top right
  if (u.overwatch) drawAimBadge(ctx, x + 11, y - 9);
  // on watch: a small eye at the bottom left (a unit on watch has no explore order)
  // digging in: a faded shield at the top left – it fortifies at the start of the next turn
  if (u.sentry === 'dig') {
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawShield(ctx, x - 11, y - 9);
    ctx.restore();
  } else if (u.sentry) drawEye(ctx, x - 11, y + 10, u.sentry === 'heal');
  // marked for vengeance: an orange reticle around the unit (see VENGEANCE)
  if (u.wanted) drawWantedRing(ctx, x, y + 3);
  // HP bar
  const frac = u.hp / t.hp;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 13, y + 18, 26, 4);
  ctx.fillStyle = frac > 0.5 ? '#5ad65a' : frac > 0.25 ? '#e5c33a' : '#e04848';
  ctx.fillRect(x - 13, y + 18, 26 * frac, 4);
  // exhausted unit of the active player
  if (active && u.movesLeft === 0 && u.hasAttacked) {
    ctx.beginPath();
    ctx.arc(x, y + 3, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
  }
  ctx.restore();
}

// Map key (🗺 panel): one sample tile of a kind of map thing (MAP_KEY in rules.js), drawn with the same
// pictures as the big map, scaled into a size × size canvas (CSS pixels; the ctx already carries the pixel ratio).
export function drawKeySample(ctx, id, size) {
  const c = { x: HEX_SIZE, y: HEX_SIZE };
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.scale(size / (HEX_SIZE * 2), size / (HEX_SIZE * 2));
  const terrain = TERRAIN[id] ? id : 'plains';
  hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
  ctx.fillStyle = TERRAIN[terrain].color;
  ctx.fill();
  drawTerrainDetail(ctx, terrain, c.x, c.y);
  const corners = hexCorners(c.x, c.y, HEX_SIZE - 1);
  const road = () => {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [color, width] of [['#6b4f2a', 6], ['#c9a66b', 3]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(c.x - HEX_SIZE * 0.86, c.y);
      ctx.lineTo(c.x + HEX_SIZE * 0.86, c.y);
      ctx.stroke();
    }
    ctx.restore();
  };
  const river = () => {
    // the right-hand edge of the hex (between the corners at −30° and 30°)
    const [p1, p2] = [corners[0], corners[1]];
    ctx.save();
    ctx.lineCap = 'round';
    for (const [color, width] of [['#1f4f86', 6], ['#5fa8e8', 3.5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
    return [p1, p2];
  };
  switch (id) {
    case 'river': river(); break;
    case 'bridge': { road(); const [p1, p2] = river(); drawBridge(ctx, p1, p2); break; }
    case 'road': road(); break;
    case 'gold': case 'horses': drawResource(ctx, id, c.x, c.y); break;
    case 'pillaged': drawResource(ctx, 'gold', c.x, c.y); drawPillaged(ctx, c.x, c.y); break;
    case 'ruin': drawRuin(ctx, c.x, c.y); break;
    case 'farm': drawFarm(ctx, c.x, c.y); break;
    case 'sapling': drawSaplings(ctx, c.x, c.y); break;
    case 'stumps': drawStumps(ctx, c.x, c.y); break;
    case 'stockade': drawStockade(ctx, c.x, c.y); break;
    case 'beacon': drawBeacon(ctx, c.x, c.y); break;
    case 'sighting': drawGhost(ctx, { type: 'warrior', owner: 1 }, c.x, c.y - 2); break;
    default: break;
  }
  hexPath(ctx, c.x, c.y, HEX_SIZE - 1);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  ctx.restore();
}
