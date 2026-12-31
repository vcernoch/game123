// Decides what a tap/click on a tile means. Pure function without DOM so it can be tested.
// On a touch screen (confirm = true) the first tap on a target only shows a preview
// and only a second tap on the same tile performs the action.
import { key, axialToOffset, offsetToAxial } from './hex.js';
import {
  getUnit, unitAt, cityAt, reachable, attackTargets, visibleTiles, exploredTiles, planRoute, canRally, canSwap, patrolProblem, followProblem,
} from './game.js';

// ctx = { selectedId, pending: {q,r}|null, viewer, confirm, rallyCityId, swapUnitId }
// rallyCityId: the player is picking a rally point for that city – a valid tile sets it
// ({ type: 'rally', cityId, q, r }), any other tap leaves the picking ({ type: 'rallyCancel' }).
// swapUnitId: the player is picking a unit to swap places with – a tap on a neighbour that can swap
// does it ({ type: 'swap', unitId, otherId }), any other tap leaves the picking ({ type: 'swapCancel' }).
// Picking is an explicit mode, so the swap needs no touch confirmation.
// patrolUnitId: the player is picking the far end of that unit's patrol – a tile it can patrol to gives
// { type: 'patrol', unitId, q, r }, any other tap leaves the picking ({ type: 'patrolCancel', reason }).
// followUnitId: the player is picking the unit that one should follow – a tap on an own unit it can follow
// gives { type: 'follow', unitId, leaderId }, any other tap leaves the picking ({ type: 'followCancel', reason }).
// pinKind: pin mode is on with that pin kind chosen – every tap is { type: 'pin', q, r, kind } (placing,
// changing or taking away a pin needs no confirmation: it is only a note and another tap undoes it).
// Returns one of these actions:
//   { type: 'move', unitId, q, r } | { type: 'attack', unitId, targetId }
//   { type: 'goto', unitId, q, r } – a multi-turn move order to a known tile out of reach this turn
//   { type: 'preview', kind: 'move'|'attack'|'goto', q, r, targetId? }
//   { type: 'select', unitId|null, cityId|null } | { type: 'none' }
export function decideTap(state, ctx, q, r) {
  if (!state.tiles[key(q, r)] || state.winner !== null) return { type: 'none' };
  const { selectedId, pending, viewer = 0, confirm = false, rallyCityId = null, swapUnitId = null, pinKind = null, patrolUnitId = null, followUnitId = null } = ctx;
  if (pinKind !== null) return { type: 'pin', q, r, kind: pinKind };
  if (rallyCityId !== null) {
    const rc = state.cities.find((c) => c.id === rallyCityId);
    return canRally(state, rc, q, r) ? { type: 'rally', cityId: rallyCityId, q, r } : { type: 'rallyCancel' };
  }
  if (patrolUnitId !== null) {
    const pu = getUnit(state, patrolUnitId);
    const reason = pu && pu.owner === viewer ? patrolProblem(state, pu, q, r) : 'not now';
    return reason ? { type: 'patrolCancel', reason } : { type: 'patrol', unitId: pu.id, q, r };
  }
  if (followUnitId !== null) {
    const fu = getUnit(state, followUnitId);
    const leader = unitAt(state, q, r);
    const reason = !fu || fu.owner !== viewer ? 'not now'
      : !leader || leader.owner !== viewer ? 'tap a unit of yours' : followProblem(state, fu, leader);
    return reason ? { type: 'followCancel', reason } : { type: 'follow', unitId: fu.id, leaderId: leader.id };
  }
  if (swapUnitId !== null) {
    const su = getUnit(state, swapUnitId);
    const other = unitAt(state, q, r);
    return su && su.owner === viewer && canSwap(state, su, other)
      ? { type: 'swap', unitId: su.id, otherId: other.id } : { type: 'swapCancel' };
  }
  const visible = visibleTiles(state, viewer);
  const explored = exploredTiles(state, viewer);
  const other = unitAt(state, q, r);
  const seen = other && (other.owner === viewer || visible.has(key(q, r))) ? other : null;
  const city = explored.has(key(q, r)) ? cityAt(state, q, r) : null;
  const confirmed = !confirm || (pending && pending.q === q && pending.r === r);

  const sel = selectedId ? getUnit(state, selectedId) : null;
  if (sel && sel.owner === viewer && state.current === viewer) {
    if (seen && seen.owner !== sel.owner && attackTargets(state, sel).includes(seen)) {
      return confirmed
        ? { type: 'attack', unitId: sel.id, targetId: seen.id }
        : { type: 'preview', kind: 'attack', q, r, targetId: seen.id };
    }
    if (!seen && reachable(state, sel).has(key(q, r))) {
      return confirmed ? { type: 'move', unitId: sel.id, q, r } : { type: 'preview', kind: 'move', q, r };
    }
    // clicking a far own city still selects it (recruiting); foreign cities can be marched to
    if (!seen && !(city && city.owner === viewer) && planRoute(state, sel, q, r)) {
      return confirmed ? { type: 'goto', unitId: sel.id, q, r } : { type: 'preview', kind: 'goto', q, r };
    }
  }
  return { type: 'select', unitId: seen ? seen.id : null, cityId: city ? city.id : null };
}

// ---------- keyboard cursor ----------
// The arrow keys move a cursor over the board one tile at a time; Space then acts on it like a click.
// Steps go along the offset grid (the rows the player sees), so Up / Down keep to the same column.
export const CURSOR_DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
// Shift + arrow jumps this many tiles at once, so crossing a large map takes a few presses.
export const CURSOR_JUMP = 3;

// The tile one step from `from` in direction dir ('left' | 'right' | 'up' | 'down'); at the map edge
// the cursor stays where it is. With steps > 1 it walks that many tiles and stops at the edge.
export function cursorStep(state, from, dir, steps = 1) {
  const d = CURSOR_DIRS[dir];
  if (!d || !from) return from;
  let at = { q: from.q, r: from.r };
  for (let i = 0; i < Math.max(1, Math.floor(steps) || 1); i++) {
    const { col, row } = axialToOffset(at.q, at.r);
    const to = offsetToAxial(col + d[0], row + d[1]);
    if (!state.tiles[key(to.q, to.r)]) break;
    at = to;
  }
  return at;
}

// Home: where the cursor goes back to. To the selection (unit, else city) – or, when it is already
// there or nothing is selected, to the viewer's capital (as cursorStart without a selection), so a
// second press goes home. Pure.
export function cursorHome(state, cursor, { selectedId = null, selectedCityId = null, viewer = 0 } = {}) {
  const sel = cursorStart(state, { selectedId, selectedCityId, viewer });
  const there = cursor && cursor.q === sel.q && cursor.r === sel.r;
  return there ? cursorStart(state, { viewer }) : sel;
}

// Where the cursor appears on the first arrow press: on the selected unit, else on the selected city,
// else on the viewer's capital (or any city of theirs, or a unit of theirs), else in the middle of the map.
export function cursorStart(state, { selectedId = null, selectedCityId = null, viewer = 0 } = {}) {
  const at = (o) => ({ q: o.q, r: o.r });
  const sel = selectedId !== null ? getUnit(state, selectedId) : null;
  if (sel) return at(sel);
  const city = selectedCityId !== null ? state.cities.find((c) => c.id === selectedCityId) : null;
  if (city) return at(city);
  const own = state.cities.filter((c) => c.owner === viewer);
  const home = own.find((c) => c.capital) || own[0] || state.units.find((u) => u.owner === viewer);
  if (home) return at(home);
  const tiles = Object.values(state.tiles);
  const rows = Math.max(...tiles.map((t) => t.r)) + 1;
  const cols = Math.max(...tiles.map((t) => axialToOffset(t.q, t.r).col)) + 1;
  const mid = offsetToAxial(Math.floor(cols / 2), Math.floor(rows / 2));
  return state.tiles[key(mid.q, mid.r)] ? mid : at(tiles[0]);
}
