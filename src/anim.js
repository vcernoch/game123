// Replays game events as short animations.
// Logic is unchanged: events are applied one by one to a copy of the state from before the action
// (applyEvent from game.js), and in between only the drawn unit positions move.
import { applyEvent, eventTiles, getUnit } from './game.js';
import { tileCenter } from './render.js';
import { UNIT_TYPES, EPITHETS } from './rules.js';

const STEP_MS = 110;    // one movement step
const ATTACK_MS = 300;  // attacker lunge and return
const PAUSE_MS = 160;   // pause on recruit / capture
const FLOAT_MS = 900;   // how long floating text stays

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

// redraw: redraws only the canvas (the HUD isn't rewritten during animation so buttons don't vanish).
// isVisible(state, q, r): whether the player at the screen sees the tile – nothing in fog is animated.
// onShow(ev): called for each visible event when its animation starts (sounds).
export function createAnimator(redraw, isVisible = () => true, onShow = () => {}) {
  const a = {
    display: null,        // state currently being drawn (null = the real state)
    unitPos: new Map(),   // unit id -> {x, y} while moving
    floaters: [],
    speed: 1,             // 0 = no animations
    busy: false,
    skipping: false,
  };
  let loop = null;

  function ensureLoop() {
    if (loop) return;
    const frame = () => {
      redraw();
      if (a.busy || floaterView().length) loop = requestAnimationFrame(frame);
      else { loop = null; redraw(); }
    };
    loop = requestAnimationFrame(frame);
  }

  function floaterView() {
    const now = performance.now();
    const len = FLOAT_MS * Math.max(a.speed, 0.3);
    a.floaters = a.floaters.filter((f) => now - f.start < len);
    return a.floaters.map((f) => ({ ...f, age: (now - f.start) / len }));
  }

  function addFloater(pos, text, color) {
    if (a.speed <= 0 || a.skipping) return;
    a.floaters.push({ x: pos.x, y: pos.y, text, color, start: performance.now() });
  }

  // "🏷 the Slayer" above a unit that has just earned an epithet (see EPITHETS).
  function epithetFloater(pos, id) {
    const kind = EPITHETS.kinds.find((k) => k.id === id);
    if (kind) addFloater({ x: pos.x, y: pos.y - 30 }, `${EPITHETS.icon} ${kind.title}`, '#f0d9ff');
  }

  // Progress 0..1 over ms (scaled by speed); finishes immediately when skipping.
  function tween(ms, onT) {
    const dur = ms * a.speed;
    if (dur <= 0 || a.skipping) { onT(1); return Promise.resolve(); }
    return new Promise((resolve) => {
      const start = performance.now();
      const step = () => {
        const t = a.skipping ? 1 : Math.min(1, (performance.now() - start) / dur);
        onT(t);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  async function animate(ev) {
    const st = a.display;
    if (ev.type === 'move') {
      if (!getUnit(st, ev.unitId)) return;
      for (let i = 1; i < ev.path.length; i++) {
        const from = tileCenter(ev.path[i - 1].q, ev.path[i - 1].r);
        const to = tileCenter(ev.path[i].q, ev.path[i].r);
        await tween(STEP_MS, (t) => a.unitPos.set(ev.unitId, lerp(from, to, ease(t))));
      }
    } else if (ev.type === 'attack') {
      const att = getUnit(st, ev.attackerId);
      const def = getUnit(st, ev.defenderId);
      if (!att || !def) return;
      const ca = tileCenter(att.q, att.r);
      const cd = tileCenter(def.q, def.r);
      let hit = false;
      const onHit = () => {
        hit = true;
        addFloater(cd, ev.killed ? `−${ev.damage} ✖` : `−${ev.damage}`, '#ff6b5b');
        if (ev.counter) addFloater(ca, `−${ev.counter}`, '#ffb347');
        if (ev.breach && ev.breach.fresh) addFloater({ x: cd.x, y: cd.y + 16 }, '🧱 walls breached', '#e0c9a6');
        if (ev.bounty) addFloater({ x: (ev.killed ? cd : ca).x, y: (ev.killed ? cd : ca).y - 16 }, `💰 bounty +${ev.bounty}`, '#ffe27a');
      };
      const promo = (pos) => addFloater({ x: pos.x, y: pos.y - 16 }, '★ promotion', '#ffd34d');
      await tween(ATTACK_MS, (t) => {
        a.unitPos.set(ev.attackerId, lerp(ca, cd, Math.sin(Math.PI * t) * 0.4));
        if (t >= 0.5 && !hit) onHit();
      });
      if (!hit) onHit();
      if (ev.promoted && !ev.died) promo(ca);
      if (ev.defenderPromoted && !ev.killed) promo(cd);
      if (ev.attackerEpithet) epithetFloater(ca, ev.attackerEpithet);
      if (ev.defenderEpithet) epithetFloater(cd, ev.defenderEpithet);
    } else if (ev.type === 'capture') {
      const c = st.cities.find((x) => x.id === ev.cityId);
      if (c) addFloater(tileCenter(c.q, c.r), ev.sack ? `Captured! 💰 sacked ${ev.sack}` : 'Captured!', '#ffe27a');
      if (c && ev.epithet) epithetFloater(tileCenter(c.q, c.r), ev.epithet);
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'spawn') {
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'fortify') {
      const u = getUnit(st, ev.unitId);
      if (u) addFloater(tileCenter(u.q, u.r), '⛨ fortified', '#cfe3ff');
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'upgrade') {
      const u = getUnit(st, ev.unitId);
      if (u) addFloater(tileCenter(u.q, u.r), `⇧ ${UNIT_TYPES[ev.to].name}`, '#ffd34d');
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'mentor') {
      // a quick note over the student; no pause unless it was promoted (many pairs train at once)
      addFloater(tileCenter(ev.q, ev.r), ev.promoted ? '🎓 promoted' : '🎓 +1 XP', '#f2d98b');
      if (ev.promoted) await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'ruin') {
      addFloater(tileCenter(ev.q, ev.r), ruinFloat(ev), '#d9cbff');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'pillage') {
      addFloater(tileCenter(ev.q, ev.r), `🔥 ${ev.stockade ? 'stockade burnt' : ev.beacon ? 'beacon burnt' : ev.farm ? 'farm burnt' : 'pillaged'} +${ev.gold}`, '#ffb36b');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'repair') {
      addFloater(tileCenter(ev.q, ev.r), '🔧 repaired', '#bfe8a6');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'road') {
      addFloater(tileCenter(ev.q, ev.r), '🛤 road built', '#e8d3a6');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'plant') {
      addFloater(tileCenter(ev.q, ev.r), `🌱 saplings −${ev.gold}`, '#a8e08a');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'farm') {
      addFloater(tileCenter(ev.q, ev.r), `🌾 farm −${ev.gold}`, '#f0d98a');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'stockade') {
      addFloater(tileCenter(ev.q, ev.r), `🪵 stockade −${ev.gold}`, '#e0c08a');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'beacon') {
      addFloater(tileCenter(ev.q, ev.r), `🏮 beacon −${ev.gold}`, '#ffcf6b');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'fell') {
      addFloater(tileCenter(ev.q, ev.r), `🪓 timber +${ev.gold}`, '#e8d3a6');
      await tween(PAUSE_MS * 2, () => {});
    } else if (ev.type === 'volley') {
      const c = st.cities.find((x) => x.id === ev.cityId);
      const to = tileCenter(ev.q, ev.r);
      if (c) {
        // a stone flies from the walls to the target
        const from = tileCenter(c.q, c.r);
        await tween(ATTACK_MS, (t) => { a.shot = { ...lerp(from, to, t), lift: Math.sin(Math.PI * t) * 14 }; });
        a.shot = null;
      }
      addFloater(to, `−${ev.damage} ▣`, '#ff8a5b');
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'aim') {
      const u = getUnit(st, ev.unitId);
      if (u) addFloater(tileCenter(u.q, u.r), '🎯 taking aim', '#ffd9a0');
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'overwatch') {
      const archer = getUnit(st, ev.archerId);
      const to = tileCenter(ev.q, ev.r);
      if (archer) {
        // an arrow flies flat and fast from the aiming archer to the tile where it caught the unit
        const from = tileCenter(archer.q, archer.r);
        await tween(ATTACK_MS * 0.7, (t) => { a.shot = { ...lerp(from, to, t), lift: Math.sin(Math.PI * t) * 6, arrow: { dx: to.x - from.x, dy: to.y - from.y } }; });
        a.shot = null;
      }
      addFloater(to, `🎯 −${ev.damage}`, '#ff8a5b');
      await tween(PAUSE_MS, () => {});
    } else if (ev.type === 'march') {
      addFloater(tileCenter(ev.q, ev.r), `🥾 forced march −${ev.hpCost} HP`, '#e8d3a6');
    } else if (ev.type === 'levy') {
      const c = st.cities.find((x) => x.id === ev.cityId);
      if (c) addFloater(tileCenter(c.q, c.r), '⚑ levy −1 size', '#e8d3a6');
    } else if (ev.type === 'disband') {
      addFloater(tileCenter(ev.q, ev.r), ev.refund ? `✖ disbanded +${ev.refund}` : '✖ disbanded', '#e8e2d0');
      await tween(PAUSE_MS, () => {});
    }
  }

  // Replays events on a copy of the `before` state. Returns a Promise that resolves when done.
  a.play = async (before, events) => {
    if (!events.length) return;
    a.display = before;
    a.busy = true;
    ensureLoop();
    for (const ev of events) {
      const shown = eventVisible(a.display, ev);
      // a new unit or capture is shown first, then there's a short wait
      if (ev.type === 'spawn' || ev.type === 'capture') applyEvent(a.display, ev);
      if (shown) {
        onShow(ev);
        await animate(ev);
      }
      if (ev.type !== 'spawn' && ev.type !== 'capture') applyEvent(a.display, ev);
      a.unitPos.clear();
    }
    a.display = null;
    a.busy = false;
    a.skipping = false;
    redraw();
  };

  // An event is worth animating only if it happens at least partly on a visible tile (eventTiles in
  // game.js); turn bookkeeping without a place (null) passes, there's nothing to draw for it anyway.
  function eventVisible(st, ev) {
    const tiles = eventTiles(st, ev);
    return tiles === null || tiles.some((p) => isVisible(st, p.q, p.r));
  }

  // Short text over a looted ruin.
  function ruinFloat(ev) {
    if (ev.kind === 'treasure') return `Ruins: +${ev.gold} gold`;
    if (ev.kind === 'training') return 'Ruins: +XP';
    if (ev.kind === 'map') return 'Ruins: old map';
    return 'Ruins: recruits';
  }

  a.skip = () => { if (a.busy) a.skipping = true; };
  a.view = () => ({ unitPos: a.unitPos, floaters: floaterView(), shot: a.shot || null });
  return a;
}
