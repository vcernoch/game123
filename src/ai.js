// Simple AI: attacks when it pays off, otherwise moves toward the nearest goal and recruits.
import { distance, key, neighbors } from './hex.js';
import {
  reachable, attackTargets, previewAttack, rangeAt, moveUnit, attack, buyUnit,
  unitAt, getUnit, tileAt, fortify, difficultyOf, visibleTiles, exploredTiles, build, hasBuilding, unitCost, buildingCost, factionOf,
  threatTiles, cityAt, upgradeOptions, upgradeUnit, ruinBelieved, canPillage, pillage, isPillaged, repair, pillageTurnsLeft, territoryOwner,
  swapPartners, swapUnits, canBuildRoad, buildRoad, roadLinks, canFell, fellForest, canPlant, plantForest, canFarm, buildFarm, farmCities, growthRate, citySize, tradeTargets, cutsAt, cityUnrest,
  focusOf, setFocus, citySieged, gateSpots, encirclers, cityEncircled, isPassable, canLevy, levy, marchReach, forceMarch, canWithdraw, pursuitTile, perkOptions, learnPerk, frostBound, campSaves, bountyFor, restHp, wallsStand, canStockade, buildStockade, canBeacon, lightBeacon, beaconReveals,
  canAim, takeAim, killsLeft, tangledIn, focusTarget, carryOutStrikes, gangUpRisk, moveExposure, wallRepairCost, repairWalls, escortSpot, screenable,
} from './game.js';
export { gateSpots }; // the siege planner shares it with the player's view
import { UNIT_TYPES, TERRAIN, ROADWORK, TIMBER, PLANTING, FARMS, GROWTH, FOCUS, LEVY, FORCED_MARCH, PURSUIT, PERKS, SEASONS, SIEGE, BREACH, STOCKADE, BEACON, TERRITORY, OVERWATCH, AI_FOCUS, AI_ESCORT } from './rules.js';

// The terrain defense a unit would get on a tile, as the AI weighs it (none for a horseman in forest).
function shelter(state, unit, q, r) {
  const tile = tileAt(state, q, r);
  return tangledIn(state, unit, tile) ? 0 : TERRAIN[tile.terrain].defBonus;
}

// What the AI knows about the map. On hard it sees everything, otherwise only what it has explored and sees.
export function aiKnowledge(state, me) {
  if (difficultyOf(state, me).seesAll) return { sees: () => true, knows: () => true, all: true };
  const vis = visibleTiles(state, me);
  const exp = exploredTiles(state, me);
  return { sees: (q, r) => vis.has(key(q, r)), knows: (q, r) => exp.has(key(q, r)) };
}

export function runAITurn(state) {
  const me = state.current;
  learnPerks(state, me); // units promoted while defending during the player's turn
  recruit(state, me);
  const know = aiKnowledge(state, me);
  upgradeSomething(state, me, know);
  const garrisons = assignGarrisons(state, me, know);
  fellTimber(state, me, know, garrisons); // a unit that walked onto own forest last turn cuts it before it moves on
  layFarm(state, me, know, garrisons); // … and one that walked onto a farm spot lays it out
  const danger = dangerMap(state, me, know);
  focusFire(state, me, know, garrisons);
  if (state.winner !== null) return;
  takeOpenGates(state, me, know, garrisons); // empty foreign cities in reach – before anyone strikes elsewhere
  if (state.winner !== null) return;
  const escorts = escortPairs(state, me, know, garrisons); // escort id -> charge id
  // archers and catapults go first so melee units can finish weakened targets (focus fire)
  const ids = state.units
    .filter((u) => u.owner === me)
    .sort((a, b) => UNIT_TYPES[b.type].range - UNIT_TYPES[a.type].range || a.id - b.id)
    .map((u) => u.id);
  // melee strikes are lined up first and struck afterwards, so every attacker gets the flank bonus of the others
  const lined = [];
  for (const id of ids) {
    if (state.winner !== null) return;
    const unit = getUnit(state, id);
    if (!unit) continue;
    if (garrisons.has(id)) {
      holdCity(state, unit, garrisons.get(id), garrisons.marches.has(id), know);
    } else if (isWounded(unit) && enemiesNear(state, unit, know, 3).length) {
      relieveWounded(state, unit, know, garrisons);
      const u = getUnit(state, id);
      if (u) retreat(state, u, know, danger.get());
    } else {
      const melee = UNIT_TYPES[unit.type].range === 1;
      const plan = planStrike(state, unit, know, danger.get(), melee ? { lineUp: lined } : {});
      if (plan && typeof plan === 'object') { lined.push(plan); continue; }
      if (plan) continue;
      if (tryBestAttack(state, unit)) continue;
      if (pillage(state, unit.id) || repair(state, unit.id)) continue; // already standing on an enemy / own pillaged resource
      const charge = escorts.has(id) && getUnit(state, escorts.get(id));
      if (charge) guardCharge(state, unit, charge, know); // an escort keeps by its catapult or archer instead
      else moveTowardsGoal(state, unit, danger.get());
      const after = getUnit(state, id);
      if (after && !tryBestAttack(state, after) && !pillage(state, after.id)) repair(state, after.id);
    }
  }
  strikeLinedUp(state, lined);
  if (state.winner !== null) return;
  mopUp(state, me, garrisons); // sure kills nobody took on the way
  if (state.winner !== null) return;
  // hit and run: skirmishers that struck this turn pull back out of reach
  for (const u of state.units.filter((x) => x.owner === me && x.raided)) withdraw(state, u, danger.get());
  // pursuit: foot soldiers that destroyed a defender advance when it is safe or presses an enemy city
  for (const u of state.units.filter((x) => x.owner === me && x.pursuit)) pursue(state, u, know, danger.get());
  evadeGangUps(state, me, know, garrisons); // units left where the enemy could destroy them together step back
  raiseStockade(state, me, know);
  lightBeacons(state, me, know);
  makeCamp(state, me); // a winter camp first – it keeps a unit alive in the cold
  takeAims(state, me, know);
  fellTimber(state, me, know); // before recruiting, so the timber gold can buy a unit
  recruit(state, me);
  buildSomething(state, me);
  layRoad(state, me, know);
  plantSaplings(state, me, know);
  layFarm(state, me, know);
  setFocuses(state, me, know);
  learnPerks(state, me); // units promoted in this turn's fights
}

// ---------- escorts ----------
// Catapults and archers near a visible enemy get a melee bodyguard that screens them (AI_ESCORT, SCREEN).
// Returns a Map escort id -> charge id; empty on Easy, on the other player's turn or after the game. Pure.
export function escortPairs(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  const pairs = new Map();
  if (!difficultyOf(state, me).escort || state.current !== me || state.winner !== null) return pairs;
  const mine = state.units.filter((u) => u.owner === me);
  const enemies = state.units.filter((u) => u.owner !== me && know.sees(u.q, u.r));
  if (!enemies.length) return pairs;
  const nearest = (u) => Math.min(...enemies.map((e) => distance(e, u)));
  const inOwnCity = (u) => { const c = cityAt(state, u.q, u.r); return !!c && c.owner === me; };
  const charges = mine
    .filter((u) => screenable(u) && !garrisons.has(u.id) && !inOwnCity(u) && nearest(u) <= AI_ESCORT.danger)
    .sort((a, b) => (b.type === 'catapult') - (a.type === 'catapult') || nearest(a) - nearest(b) || a.id - b.id);
  for (const charge of charges) {
    if (pairs.size >= AI_ESCORT.max) break;
    let best = null;
    for (const u of mine) {
      const t = UNIT_TYPES[u.type];
      if (t.range !== 1 || t.noCapture || pairs.has(u.id) || garrisons.has(u.id) || isWounded(u)) continue;
      const d = distance(u, charge);
      if (d > AI_ESCORT.reach) continue;
      const bd = best && UNIT_TYPES[best.u.type].def;
      if (!best || d < best.d || (d === best.d && (t.def > bd || (t.def === bd && u.id < best.u.id)))) best = { u, d };
    }
    if (best) pairs.set(best.u.id, charge.id);
  }
  return pairs;
}

// Where the escort should go this turn: the free tile next to its charge that is closest to the nearest visible
// enemy (staying wins a tie), else the farthest reachable step of the way there. { q, r }, or null to stay.
// Foreign cities are never entered – an escort doesn't wander off to capture. Pure.
export function escortTile(state, unit, charge, know = aiKnowledge(state, unit.owner)) {
  const enemies = state.units.filter((u) => u.owner !== unit.owner && know.sees(u.q, u.r));
  const near = (p) => (enemies.length ? Math.min(...enemies.map((e) => distance(e, p))) : 0);
  const foreign = (p) => { const c = cityAt(state, p.q, p.r); return !!c && c.owner !== unit.owner; };
  const reach = unit.movesLeft > 0 ? reachable(state, unit) : new Map();
  let best = distance(unit, charge) === 1 ? { q: unit.q, r: unit.r, d: near(unit), cost: 0, stay: true } : null;
  for (const n of neighbors(charge.q, charge.r)) {
    const k = key(n.q, n.r);
    if (!reach.has(k) || foreign(n)) continue;
    const d = near(n);
    const cost = reach.get(k);
    if (!best || d < best.d || (d === best.d && !best.stay && cost < best.cost)) best = { q: n.q, r: n.r, d, cost };
  }
  if (best) return best.stay ? null : { q: best.q, r: best.r };
  if (!reach.size) return null;
  const spot = escortSpot(state, unit, charge);
  if (!spot || !spot.path) return null;
  for (let i = spot.path.length - 1; i > 0; i--) {
    const p = spot.path[i];
    if (reach.has(key(p.q, p.r)) && !foreign(p)) return { q: p.q, r: p.r };
  }
  return null;
}

// The escort's move (when it had no strike to make): step into place next to its charge.
function guardCharge(state, unit, charge, know) {
  const to = escortTile(state, unit, charge, know);
  if (to) moveUnit(state, unit.id, to.q, to.r);
}

// Units that keep out of focus fire: garrisons (they hold their city) and wounded units with an enemy near
// (they fall back).
export function focusExclude(state, me, know, garrisons = new Map()) {
  const out = new Set(garrisons.keys());
  for (const u of state.units) {
    if (u.owner === me && isWounded(u) && enemiesNear(state, u, know, 3).length) out.add(u.id);
  }
  return out;
}

// Focus fire: destroys visible enemy units that several AI units can only destroy together, with the same strike
// planner the player's advisor uses (everyone moves into place first, then the strikes follow in order). Up to
// AI_FOCUS.maxKills plans per turn, only on difficulties with `focusFire`. Returns the number of units destroyed.
export function focusFire(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (!difficultyOf(state, me).focusFire) return 0;
  const exclude = focusExclude(state, me, know, garrisons);
  let kills = 0;
  const tried = new Set();
  for (let i = 0; i < AI_FOCUS.maxKills && state.winner === null; i++) {
    const visible = know.all ? null : visibleTiles(state, me); // moves reveal more, so asked again each time
    const enemies = state.units.filter((u) => u.owner !== me && !tried.has(u.id) && know.sees(u.q, u.r)
      && (!visible || visible.has(key(u.q, u.r))));
    const f = focusTarget(state, me, enemies, visible, new Set(), exclude);
    if (!f) break;
    tried.add(f.target.id);
    const res = carryOutStrikes(state, f.target.id, me, visible, exclude);
    if (res && res.destroyed) kills++;
  }
  return kills;
}

// Mop-up: the player's "sure kills left" check (killsLeft) from the AI's side, after its units acted. Up to
// AI_FOCUS.maxMopUps times the first sure kill left is carried out – the unit moves to the tile first if needed
// (garrisons and wounded units never move for it) and strikes only if the blow back still can't destroy it there
// (an aimed shot on the way may have changed that). Asked again after every strike, since each changes the board.
// Returns the number of enemy units destroyed.
export function mopUp(state, me, garrisons = new Map()) {
  if (!difficultyOf(state, me).mopUp || state.winner !== null || state.current !== me) return 0;
  const tried = new Set();
  let kills = 0;
  for (let i = 0; i < AI_FOCUS.maxMopUps && state.winner === null; i++) {
    const k = killsLeft(state, me).find((x) => !tried.has(x.unitId)
      && !(x.moved && (garrisons.has(x.unitId) || isWounded(getUnit(state, x.unitId)))));
    if (!k) break;
    tried.add(k.unitId);
    if (k.moved && !moveUnit(state, k.unitId, k.q, k.r)) continue;
    const u = getUnit(state, k.unitId);
    const foe = getUnit(state, k.targetId);
    if (!u || !foe || !attackTargets(state, u).includes(foe) || previewAttack(state, u, foe).dies) continue;
    if (attack(state, u.id, foe.id) && !getUnit(state, foe.id)) kills++;
  }
  return kills;
}

// The foreign cities in sight with nobody inside that an AI unit can walk into this turn – the player's open-gate
// warning seen from the other side. Capitals first, then enemy cities, then neutral ones, then the lowest id; for
// each the unit with the cheapest way in (then the cheaper unit type, then the lowest id), every unit once:
// [{ cityId, unitId, cost }]. Garrisons (`garrisons`) stay home, scouts can't capture. Fog-safe: only cities the AI
// sees now. Changes nothing.
export function openGateTargets(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (state.winner !== null || state.current !== me) return [];
  const cities = state.cities.filter((c) => c.owner !== me && know.sees(c.q, c.r) && !unitAt(state, c.q, c.r))
    .sort((a, b) => (b.owner !== null && !!b.capital) - (a.owner !== null && !!a.capital)
      || (b.owner !== null) - (a.owner !== null) || a.id - b.id);
  if (!cities.length) return [];
  const walkers = state.units.filter((u) => u.owner === me && !garrisons.has(u.id) && !UNIT_TYPES[u.type].noCapture && u.movesLeft > 0)
    .map((u) => ({ u, reach: reachable(state, u) }));
  const used = new Set();
  const out = [];
  for (const c of cities) {
    const k = key(c.q, c.r);
    let best = null;
    for (const { u, reach } of walkers) {
      if (used.has(u.id) || !reach.has(k)) continue;
      const cand = { u, cost: reach.get(k), price: UNIT_TYPES[u.type].cost };
      if (!best || cand.cost < best.cost || (cand.cost === best.cost && (cand.price < best.price || (cand.price === best.price && u.id < best.u.id)))) best = cand;
    }
    if (!best) continue;
    used.add(best.u.id);
    out.push({ cityId: c.id, unitId: best.u.id, cost: best.cost });
  }
  return out;
}

// AI open gates: up to AI_FOCUS.maxGates of openGateTargets are walked into. The new holder then acts as usual with
// the moves it has left (measured: keeping it in the city for the turn played worse than letting it go on). The
// targets are asked again after every capture, since a move changes the board (a capital taken may even end the
// game). Returns how many cities were taken. Off on Easy and on the other side's turn.
export function takeOpenGates(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (!difficultyOf(state, me).gates || state.winner !== null || state.current !== me) return 0;
  let taken = 0;
  const tried = new Set();
  for (let i = 0; i < AI_FOCUS.maxGates && state.winner === null; i++) {
    const t = openGateTargets(state, me, know, garrisons).find((x) => !tried.has(x.cityId));
    if (!t) break;
    tried.add(t.cityId);
    const city = state.cities.find((c) => c.id === t.cityId);
    if (!moveUnit(state, t.unitId, city.q, city.r) || city.owner !== me) continue;
    taken++;
  }
  return taken;
}

// Evading a gang-up: the player's gang-up warning from the AI's side. Up to AI_FOCUS.maxEvades times, the priciest
// AI unit outside an own city that can still move and that 2+ visible enemies could destroy together next turn
// steps back to the warning's refuge tile (out of their reach, or where they deal the least), or fortifies when
// that alone is enough. Garrisons hold their city. A unit with no way out is left alone. Returns how many acted.
export function evadeGangUps(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (!difficultyOf(state, me).evade || state.winner !== null || state.current !== me) return 0;
  const skip = new Set(garrisons.keys());
  let acted = 0;
  for (let i = 0; i < AI_FOCUS.maxEvades; i++) {
    const visible = know.all ? null : visibleTiles(state, me);
    const explored = know.all ? null : exploredTiles(state, me);
    const risk = gangUpRisk(state, me, visible, explored, skip);
    if (!risk) break;
    const u = risk.unit;
    skip.add(u.id);
    // fortifying keeps the unit where it is (a gate, a road block); a refuge only when that isn't enough
    if (risk.fortify && fortify(state, u.id)) acted++;
    else if (risk.refuge && moveUnit(state, u.id, risk.refuge.q, risk.refuge.r)) acted++;
  }
  return acted;
}

// The perk the AI picks for a unit: the first free one of its type's preference (PERKS.aiOrder), else
// the first free one at all; null when the unit has nothing to choose.
export function pickPerk(unit) {
  const options = perkOptions(unit);
  if (!options.length) return null;
  return (PERKS.aiOrder[unit.type] || []).find((p) => options.includes(p)) || options[0];
}

// Lets every own unit with a choice learn its perks. Returns how many were learned.
export function learnPerks(state, me) {
  let learned = 0;
  for (const u of state.units.filter((x) => x.owner === me)) {
    for (let p = pickPerk(u); p && learnPerk(state, u.id, p); p = pickPerk(u)) learned++;
  }
  return learned;
}

// The focus the AI wants for an own city: a fortress when a visible enemy is near, a granary while the
// city can still grow (not restless, not besieged), commerce once it is fully grown; balanced otherwise.
export function pickFocus(state, me, city, know = aiKnowledge(state, me)) {
  const threatened = state.units.some((u) => u.owner !== me && know.sees(u.q, u.r) && distance(u, city) <= FOCUS.aiThreat);
  if (threatened) return 'fortress';
  if (cityUnrest(city)) return 'balanced';
  if (citySize(city) >= GROWTH.maxSize) return 'commerce';
  return citySieged(state, city) ? 'balanced' : 'granary';
}

// Sets the focus of every own city at the end of the AI's turn (that's when it counts). Returns the
// number of cities whose focus changed.
export function setFocuses(state, me, know = aiKnowledge(state, me)) {
  let changed = 0;
  for (const city of state.cities.filter((c) => c.owner === me)) {
    const want = pickFocus(state, me, city, know);
    if (want !== focusOf(city) && setFocus(state, city.id, want)) changed++;
  }
  return changed;
}

// Road building: with spare gold, one idle unit a turn lays a road in own territory where it joins the
// network (next to a road or an own city), preferring tiles that link two pieces; never with a visible enemy
// within 2 tiles. Returns the 'road' event or null.
export function layRoad(state, me, know = aiKnowledge(state, me)) {
  if (state.gold[me] < ROADWORK.aiReserve + ROADWORK.gold) return null;
  let best = null;
  let bestScore = 0;
  for (const u of state.units) {
    if (u.owner !== me || !canBuildRoad(state, u) || enemiesNear(state, u, know, 2).length) continue;
    const links = roadLinks(state, u.q, u.r);
    if (!links) continue;
    // cost-2 terrain gains the most from a road
    const score = Math.min(links, 2) * 2 + TERRAIN[tileAt(state, u.q, u.r).terrain].cost;
    if (score > bestScore || (score === bestScore && u.id < best.id)) { best = u; bestScore = score; }
  }
  return best ? buildRoad(state, best.id) : null;
}

// Woodcutting: short of gold, one unit fells the own forest it stands on (called before the units move and
// again before recruiting), never with a visible enemy within TIMBER.aiSafe tiles (the forest cover may still
// be needed there); fortified units and city garrisons keep their posts. Returns the 'fell' event or null.
export function fellTimber(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (state.gold[me] >= TIMBER.aiBelow) return null;
  const u = state.units
    .filter((x) => x.owner === me && !x.fortified && !garrisons.has(x.id) && canFell(state, x) && !enemiesNear(state, x, know, TIMBER.aiSafe).length)
    .sort((a, b) => a.id - b.id)[0];
  return u ? fellForest(state, u.id) : null;
}

// Planting: with spare gold, one idle unit a turn replants a felled forest of its own territory it stands on
// (or plains next to an own forest – timber for later), never with a visible enemy within TIMBER.aiSafe tiles;
// fortified units keep their posts. Returns the 'plant' event or null.
export function plantSaplings(state, me, know = aiKnowledge(state, me)) {
  if (state.gold[me] < PLANTING.aiReserve + PLANTING.gold) return null;
  let best = null;
  let bestScore = 0;
  for (const u of state.units) {
    if (u.owner !== me || u.fortified || !canPlant(state, u) || enemiesNear(state, u, know, TIMBER.aiSafe).length) continue;
    const tile = tileAt(state, u.q, u.r);
    const woods = neighbors(u.q, u.r).some((n) => { const t = tileAt(state, n.q, n.r); return t && t.terrain === 'forest'; });
    const score = tile.felled ? 2 : woods ? 1 : 0;
    if (score > bestScore || (score && score === bestScore && u.id < best.id)) { best = u; bestScore = score; }
  }
  return best ? plantForest(state, best.id) : null;
}

// Farms: with spare gold, one idle unit a turn lays out a farm on the plains it stands on next to an own city
// that still grows (not fully grown, its focus lets it grow), never with a visible enemy within TIMBER.aiSafe
// tiles; fortified units keep their posts. The smallest city first. Returns the 'farm' event or null.
export function layFarm(state, me, know = aiKnowledge(state, me), garrisons = new Map()) {
  if (state.gold[me] < FARMS.aiReserve + FARMS.gold) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const u of state.units) {
    if (u.owner !== me || u.fortified || garrisons.has(u.id) || !canFarm(state, u) || enemiesNear(state, u, know, TIMBER.aiSafe).length) continue;
    const growing = farmCities(state, tileAt(state, u.q, u.r), me)
      .filter((c) => citySize(c) < GROWTH.maxSize && growthRate(state, c) > 0);
    if (!growing.length) continue;
    const score = -Math.min(...growing.map(citySize));
    if (score > bestScore || (score === bestScore && u.id < best.id)) { best = u; bestScore = score; }
  }
  return best ? buildFarm(state, best.id) : null;
}

// Beacons: with spare gold, one unit a turn that stays put in its own land (not fortified, no visible enemy within
// TIMBER.aiSafe tiles), on the edge of it (TERRITORY.radius from every own city) and at least BEACON.aiSpacing
// tiles from every own beacon, lights a watch fire where it
// would show the most land the AI doesn't see now (at least BEACON.aiMinNew tiles). The all-seeing AI doesn't
// bother. Returns the 'beacon' event or null.
export function lightBeacons(state, me, know = aiKnowledge(state, me)) {
  if (know.all || !state.fog || state.gold[me] < BEACON.aiReserve + BEACON.gold) return null;
  const cities = state.cities.filter((c) => c.owner === me);
  const posts = Object.values(state.tiles).filter((t) => t.beacon && territoryOwner(state, t.q, t.r) === me);
  let best = null;
  let bestScore = BEACON.aiMinNew - 1;
  for (const u of state.units) {
    if (u.owner !== me || u.fortified || !canBeacon(state, u)) continue;
    if (cities.some((c) => distance(c, u) < TERRITORY.radius) || posts.some((p) => distance(p, u) < BEACON.aiSpacing)) continue;
    if (enemiesNear(state, u, know, TIMBER.aiSafe).length) continue;
    const score = beaconReveals(state, u).size;
    if (score > bestScore || (score === bestScore && best && u.id < best.id)) { best = u; bestScore = score; }
  }
  return best ? lightBeacon(state, best.id) : null;
}

// Stockades: with spare gold, one unit a turn that stays put in its own land (hasn't attacked, moves left)
// with a visible enemy within STOCKADE.aiThreat tiles raises a palisade where it stands – the unit facing the
// most enemies first, then the one on the better cover. Returns the 'stockade' event or null.
export function raiseStockade(state, me, know = aiKnowledge(state, me)) {
  if (state.gold[me] < STOCKADE.aiReserve + STOCKADE.gold) return null;
  let best = null;
  let bestScore = 0;
  for (const u of state.units) {
    if (u.owner !== me || !canStockade(state, u)) continue;
    const foes = enemiesNear(state, u, know, STOCKADE.aiThreat).length;
    if (!foes) continue;
    const score = foes * 10 + TERRAIN[tileAt(state, u.q, u.r).terrain].defBonus;
    if (score > bestScore || (score === bestScore && u.id < best.id)) { best = u; bestScore = score; }
  }
  return best ? buildStockade(state, best.id) : null;
}

// Carries out lined-up melee strikes in the order they were planned (later plans assume the earlier hits);
// if the planned target has fallen or the attack no longer pays off, the unit takes the best other attack.
export function strikeLinedUp(state, plans) {
  for (const p of plans) {
    if (state.winner !== null) return;
    const u = getUnit(state, p.unitId);
    if (!u || u.hasAttacked) continue;
    const t = getUnit(state, p.targetId);
    if (t && attackTargets(state, u).includes(t) && scoreAttack(state, u, t) > 0) attack(state, u.id, t.id);
    else tryBestAttack(state, u);
  }
}

// Damage the lined-up strikes are expected to deal, per target id.
function pendingDamage(plans) {
  const m = new Map();
  for (const p of plans) m.set(p.targetId, (m.get(p.targetId) || 0) + p.damage);
  return m;
}

// Finds the best "move to a tile and attack" combination. The attacker's position affects the counterattack
// (terrain) and range, so the attack is tentatively evaluated from every reachable tile.
// With lineUp (the list of strikes lined up so far) the unit only moves into position and returns its planned
// strike { unitId, targetId, damage } – the attack is made later by strikeLinedUp, when the other attackers stand
// next to the target too and add their flank bonus. Targets are judged by the HP left after the lined-up hits.
// A strike that kills on its own is made right away. Without lineUp it attacks at once and returns true/false.
export function planStrike(state, unit, know = aiKnowledge(state, unit.owner), danger = new Map(), { lineUp = null } = {}) {
  const pending = pendingDamage(lineUp || []);
  const targets = state.units.filter((u) => u.owner !== unit.owner && know.sees(u.q, u.r)
    && (pending.get(u.id) || 0) < u.hp); // already doomed by the lined-up strikes
  if (!targets.length || unit.hasAttacked) return false;
  const spots = [[key(unit.q, unit.r), 0], ...reachable(state, unit)];
  const home = { q: unit.q, r: unit.r };
  let best = null;
  const homeMoves = unit.movesLeft;
  for (const [k, cost] of spots) {
    const [q, r] = k.split(',').map(Number);
    const range = rangeAt(state, unit, { q, r });
    const near = targets.filter((t) => distance(t, { q, r }) <= range);
    if (!near.length) continue;
    // tentatively – restored right away; the spent moves count for a cavalry charge
    unit.q = q; unit.r = r; unit.movesLeft = homeMoves - cost;
    for (const t of near) {
      const hp = t.hp;
      t.hp -= pending.get(t.id) || 0; // tentatively – restored right away
      const s = scoreAttack(state, unit, t) + shelter(state, unit, q, r)
        - DANGER.strike * dangerPenalty(state, unit, q, r, danger.get(k) || 0);
      t.hp = hp;
      if (s > 0 && (!best || s > best.s)) best = { s, q, r, t };
    }
    unit.q = home.q; unit.r = home.r; unit.movesLeft = homeMoves;
  }
  if (!best) return false;
  if (best.q !== unit.q || best.r !== unit.r) moveUnit(state, unit.id, best.q, best.r);
  const u = getUnit(state, unit.id);
  if (!u) return false;
  // a strike that kills anyway needs no flank: done now, so the others plan around the fallen target
  if (lineUp && u.q === best.q && u.r === best.r) {
    const p = previewAttack(state, u, best.t);
    if (!p.kills) return { unitId: u.id, targetId: best.t.id, damage: p.damage };
  }
  return attack(state, u.id, best.t.id);
}

const WOUNDED = 0.25; // below this HP fraction the unit retreats
const THREAT_RADIUS = 2; // an enemy this close to a city = the city needs a garrison

export const isWounded = (u) => u.hp / UNIT_TYPES[u.type].hp <= WOUNDED;

function enemiesNear(state, unit, know, radius) {
  return state.units.filter((u) => u.owner !== unit.owner && know.sees(u.q, u.r) && distance(u, unit) <= radius);
}

// Threatened own cities (a visible enemy within THREAT_RADIUS tiles) get a garrison:
// either a unit already standing there, or the nearest unit that can get there this turn.
// Returns a Map unit id -> city.
// `result.marches` holds the ids of garrisons that only get there with a forced march.
export function assignGarrisons(state, me, know = aiKnowledge(state, me)) {
  const result = new Map();
  result.marches = new Set();
  const taken = new Set();
  for (const city of state.cities.filter((c) => c.owner === me)) {
    const threat = state.units.some((u) => u.owner !== me && know.sees(u.q, u.r) && distance(u, city) <= THREAT_RADIUS);
    const here = unitAt(state, city.q, city.r);
    // a unit already inside a restless city stays as its garrison, so the city calms faster
    const unrest = cityUnrest(city) > 0 && here && here.owner === me;
    if (!threat && !unrest) continue;
    if (here && here.owner === me) {
      result.set(here.id, city);
      taken.add(here.id);
      continue;
    }
    if (here) continue; // the enemy holds the city
    let best = null;
    let bestCost = Infinity;
    for (const u of state.units) {
      if (u.owner !== me || taken.has(u.id) || UNIT_TYPES[u.type].siege) continue;
      const cost = reachable(state, u).get(key(city.q, city.r));
      if (cost !== undefined && cost < bestCost) { bestCost = cost; best = u; }
    }
    if (!best) {
      // nobody gets there in time – a healthy unit may force-march into the city instead
      for (const u of state.units) {
        if (u.owner !== me || taken.has(u.id) || UNIT_TYPES[u.type].siege) continue;
        if (u.hp < UNIT_TYPES[u.type].hp * FORCED_MARCH.aiHpShare) continue;
        const cost = marchReach(state, u).get(key(city.q, city.r));
        if (cost !== undefined && cost < bestCost) { bestCost = cost; best = u; }
      }
      if (best) result.marches.add(best.id);
    }
    if (best) {
      result.set(best.id, city);
      taken.add(best.id);
    }
  }
  return result;
}

// Garrison: moves into the city and stays; attacks from the city as usual (measured: a passive garrison played worse).
// A garrison archer that has nothing to hit but sees an enemy coming takes aim instead of digging in.
function holdCity(state, unit, city, march = false, know = aiKnowledge(state, unit.owner)) {
  if (march) forceMarch(state, unit.id);
  if (unit.q !== city.q || unit.r !== city.r) moveUnit(state, unit.id, city.q, city.r);
  const u = getUnit(state, unit.id);
  if (!u || tryBestAttack(state, u)) return;
  if (wantsAim(state, u, know)) takeAim(state, u.id);
  else fortify(state, u.id); // nothing to hit – dig in (only works if it hasn't moved)
}

// Take aim: an archer that can still aim (it didn't move or attack) and sees an enemy within OVERWATCH.aiRadius.
export function wantsAim(state, unit, know = aiKnowledge(state, unit.owner)) {
  return canAim(state, unit) && enemiesNear(state, unit, know, OVERWATCH.aiRadius).length > 0;
}

// End of the AI's turn: archers that stood still with an enemy in sight aim at whoever comes closer.
export function takeAims(state, me, know = aiKnowledge(state, me)) {
  for (const u of state.units.filter((x) => x.owner === me && wantsAim(state, x, know))) takeAim(state, u.id);
}

// Fear of aiming enemy archers the unit can see: the share of its HP a shot would take for each one whose range
// covers the tile (an approximation – only the end of the move is checked, not the tiles on the way).
export function aimPenalty(state, unit, q, r, aimers) {
  let p = 0;
  for (const a of aimers) {
    if (distance(a, { q, r }) > rangeAt(state, a)) continue;
    const dmg = previewAttack(state, a, { ...unit, q, r, fortified: false }).damage;
    p += AIM_FEAR * Math.min(dmg, unit.hp) / UNIT_TYPES[unit.type].hp;
  }
  return p;
}
export const AIM_FEAR = 2;

// Danger: how many visible enemies could strike each tile next turn (threatTiles from the AI's point of view).
// Computed lazily and recomputed only after an enemy unit falls, so a turn costs one or a few searches.
export function dangerMap(state, me, know = aiKnowledge(state, me)) {
  let cached = null;
  let enemies = -1;
  return {
    get() {
      const n = state.units.filter((u) => u.owner !== me).length;
      if (!cached || n !== enemies) {
        cached = threatTiles(state, me, { sees: know.sees, knows: () => true });
        enemies = n;
      }
      return cached;
    },
  };
}

// How much the unit should fear ending its move on a tile that `attackers` enemies can reach.
// Ranged units and siege engines are fragile up front, wounded units more so; an own city protects.
export function dangerPenalty(state, unit, q, r, attackers) {
  if (!attackers) return 0;
  const type = UNIT_TYPES[unit.type];
  const city = cityAt(state, q, r);
  if (city && city.owner === unit.owner) return 0;
  const fragile = type.range > 1 || type.noCapture ? DANGER.ranged : DANGER.melee;
  const hurt = 1 + (1 - unit.hp / type.hp);
  // one attacker is a fair fight for melee units; each extra one is a pile-on
  const extra = type.range > 1 || type.noCapture ? attackers : attackers - 1;
  // a famous hero is worth more alive: losing it pays the enemy a bounty
  const fame = 1 + bountyFor(unit) * DANGER.bounty;
  return extra > 0 ? extra * fragile * hurt * fame : 0;
}
export const DANGER = { ranged: 1.2, melee: 0.6, strike: 1, bounty: 0.05 };

// A wounded unit pressed by an adjacent enemy swaps places with a healthy melee neighbour standing on a
// quieter tile, so the fresh unit takes the front and the wounded one gets out from behind it.
// Returns the partner it swapped with, or null.
export const RELIEF_MIN_HP = 0.6;
export function relieveWounded(state, unit, know = aiKnowledge(state, unit.owner), garrisons = new Map()) {
  const pressure = (q, r) => state.units.filter((e) => e.owner !== unit.owner && know.sees(e.q, e.r) && distance(e, { q, r }) === 1).length;
  const here = pressure(unit.q, unit.r);
  if (!here) return null;
  let best = null;
  for (const o of swapPartners(state, unit)) {
    const t = UNIT_TYPES[o.type];
    if (garrisons.has(o.id) || t.range !== 1 || t.noCapture || o.hp / t.hp < RELIEF_MIN_HP) continue;
    if (pressure(o.q, o.r) >= here) continue;
    if (!best || o.hp > best.hp || (o.hp === best.hp && o.id < best.id)) best = o;
  }
  return best && swapUnits(state, unit.id, best.id) ? best : null;
}

// Healing on the retreat: the HP a tile gives back over the next `turns` own turns counts `weight` points per HP,
// so a wounded unit prefers its own territory (+2) over the wild (+1) and an infirmary city, and in winter
// keeps out of the frost.
export const HEAL_RETREAT = { turns: 2, weight: 1.5 };

// A wounded unit retreats to an own city, or as far from enemies as possible (where it heals best). It attacks
// only when it's safe.
function retreat(state, unit, know, danger = new Map()) {
  const here = state.cities.find((c) => c.q === unit.q && c.r === unit.r && c.owner === unit.owner);
  if (!here) {
    const bestKey = retreatTile(state, unit, know, danger);
    if (bestKey) {
      const [q, r] = bestKey.split(',').map(Number);
      moveUnit(state, unit.id, q, r);
    }
  }
  const u = getUnit(state, unit.id);
  if (u) tryBestAttack(state, u, { safeOnly: true });
}

// How good a tile is for a wounded unit to fall back to: far from the enemies it knows of, good terrain,
// an own city, the healing it gets there over the next turns (HEAL_RETREAT), minus the danger map.
export function retreatScore(state, unit, q, r, enemies, danger = new Map()) {
  const city = state.cities.find((c) => c.q === q && c.r === r);
  const minDist = Math.min(...enemies.map((e) => distance(e, { q, r })), 9);
  let s = minDist + shelter(state, unit, q, r) * 2;
  if (city) s += 10; // an own city heals and protects
  s += (restHp(state, unit, q, r, HEAL_RETREAT.turns) - unit.hp) * HEAL_RETREAT.weight; // heal there, not freeze
  s -= (danger.get(key(q, r)) || 0) * 1.5;
  return s;
}

// The tile in reach a wounded unit retreats to (a key), never a foreign city; null when it can't move.
export function retreatTile(state, unit, know, danger = new Map()) {
  const enemies = enemiesNear(state, unit, know, 6);
  let bestKey = null;
  let bestScore = -Infinity;
  for (const k of reachable(state, unit).keys()) {
    const [q, r] = k.split(',').map(Number);
    const city = state.cities.find((c) => c.q === q && c.r === r);
    if (city && city.owner !== unit.owner) continue; // don't retreat into a foreign city
    const s = retreatScore(state, unit, q, r, enemies, danger);
    if (s > bestScore) { bestScore = s; bestKey = k; }
  }
  return bestKey;
}

// How exposed a unit would be on a tile: the enemies that could attack it there next turn, weighed by its wounds,
// minus the shelter of the terrain; an own city is safe.
function exposure(state, unit, q, r, danger) {
  const city = cityAt(state, q, r);
  if (city && city.owner === unit.owner) return -1;
  const hurt = 1 + (1 - unit.hp / UNIT_TYPES[unit.type].hp);
  return (danger.get(key(q, r)) || 0) * hurt - shelter(state, unit, q, r);
}

// Hit and run: a skirmisher that attacked and kept some moves pulls back to the least exposed tile it can
// reach (an own city first), but only when that is clearly safer than where it stands. Returns true if it moved.
export const WITHDRAW_MARGIN = 0.25;
export function withdraw(state, unit, danger = new Map()) {
  if (!canWithdraw(state, unit)) return false;
  const stay = exposure(state, unit, unit.q, unit.r, danger);
  let best = null;
  for (const [k, cost] of reachable(state, unit)) {
    const [q, r] = k.split(',').map(Number);
    const s = exposure(state, unit, q, r, danger) + cost * 0.01; // the shorter way on a tie
    if (!best || s < best.s) best = { s, q, r };
  }
  if (!best || best.s > stay - WITHDRAW_MARGIN) return false;
  return moveUnit(state, unit.id, best.q, best.r);
}

// Pursuit: advance into the freed tile when it is no more exposed than staying, or when it brings a healthy
// unit next to a known enemy city (which halts that city's growth). A garrison never leaves its own city.
export function pursue(state, unit, know = aiKnowledge(state, unit.owner), danger = new Map()) {
  const p = pursuitTile(state, unit);
  if (!p) return false;
  const here = cityAt(state, unit.q, unit.r);
  if (here && here.owner === unit.owner) return false;
  const safer = exposure(state, unit, p.q, p.r, danger) <= exposure(state, unit, unit.q, unit.r, danger);
  const healthy = unit.hp >= UNIT_TYPES[unit.type].hp * PURSUIT.aiHpShare;
  const presses = state.cities.some((c) => c.owner !== null && c.owner !== unit.owner && know.knows(c.q, c.r)
    && distance(c, p) === 1 && distance(c, unit) > 1);
  if (!safer && !(healthy && presses)) return false;
  return moveUnit(state, unit.id, p.q, p.r);
}

// Buildings from surplus gold: a threatened city gets walls, otherwise market and barracks (capital first).
const RESERVE = 12;
// Masons: a breached city with a visible enemy close by gets its walls mended at once when the gold allows
// (capital first, then the nearest threat first). Returns the mended cities.
export function repairBreaches(state, me, know = aiKnowledge(state, me)) {
  const near = (city) => Math.min(Infinity, ...state.units.filter((u) => u.owner !== me && know.sees(u.q, u.r)).map((u) => distance(u, city)));
  const want = state.cities.filter((c) => c.owner === me && wallRepairCost(c) > 0 && near(c) <= BREACH.aiRepairRange)
    .sort((a, b) => b.capital - a.capital || near(a) - near(b));
  const done = [];
  for (const city of want) {
    if (state.gold[me] < wallRepairCost(city) + BREACH.aiRepairReserve) continue;
    if (repairWalls(state, city.id)) done.push(city);
  }
  return done;
}

export function buildSomething(state, me) {
  const know = aiKnowledge(state, me);
  const mine = state.cities.filter((c) => c.owner === me).sort((a, b) => b.capital - a.capital);
  repairBreaches(state, me, know);
  for (const city of mine) {
    const threatened = state.units.some((u) => u.owner !== me && know.sees(u.q, u.r) && distance(u, city) <= 3);
    if (threatened && !hasBuilding(city, 'walls') && state.gold[me] >= buildingCost(state, me, 'walls')) {
      build(state, city.id, 'walls');
    }
  }
  for (const b of ['market', 'barracks']) {
    for (const city of mine) {
      if (!hasBuilding(city, b) && state.gold[me] >= buildingCost(state, me, b) + RESERVE) build(state, city.id, b);
    }
  }
  // the later buildings only with plenty of gold to spare, where they make most sense
  const rich = (b) => state.gold[me] >= buildingCost(state, me, b) + 2 * RESERVE;
  const capital = mine.find((c) => c.capital);
  if (capital && !hasBuilding(capital, 'academy') && rich('academy')) build(state, capital.id, 'academy');
  for (const city of mine) {
    if (!city.capital && !hasBuilding(city, 'temple') && rich('temple')) build(state, city.id, 'temple');
  }
  for (const city of mine) {
    if (!hasBuilding(city, 'infirmary') && rich('infirmary')) build(state, city.id, 'infirmary');
  }
}

// Upgrades from surplus gold, only where they clearly help (an upgrade ends the unit's turn):
// a warrior in a city with enemy horsemen in sight nearby becomes a spearman,
// and a scout that has nothing left to explore becomes a horseman.
export const UPGRADE_HORSE_RADIUS = 4;
export function upgradeSomething(state, me, know = aiKnowledge(state, me)) {
  const explored = () => unexploredLand(state, know) <= SCOUT_WHEN_UNKNOWN;
  for (const u of state.units.filter((x) => x.owner === me)) {
    const opts = upgradeOptions(state, u);
    if (!opts.length) continue;
    let want = null;
    if (u.type === 'warrior') {
      const horse = state.units.some((e) => e.owner !== me && e.type === 'horseman' && know.sees(e.q, e.r)
        && distance(e, u) <= UPGRADE_HORSE_RADIUS);
      if (horse) want = 'spearman';
    } else if (u.type === 'scout' && explored()) {
      want = 'horseman';
    }
    const opt = opts.find((o) => o.type === want);
    if (opt && state.gold[me] >= opt.cost + RESERVE) upgradeUnit(state, u.id, want);
  }
}

export function scoreAttack(state, unit, target) {
  const p = previewAttack(state, unit, target);
  if (p.dies && !p.kills) return -Infinity;
  let s = p.damage * 2 - p.counter * 1.5 * difficultyOf(state, unit.owner).caution;
  if (p.kills) s += 10;
  s += p.bounty * 0.75; // a named hero is a prized target (worth more the more it has killed)
  if (p.sortie) s += SIEGE.aiSortie; // a garrison breaking out of a ring frees the city's gold and healing
  if (p.breach && wallsStand(cityAt(state, target.q, target.r))) s += BREACH.aiBreach; // open standing walls for the others
  // focus: prefer finishing weakened targets and more valuable units
  s += (1 - target.hp / UNIT_TYPES[target.type].hp) * 3;
  s += UNIT_TYPES[target.type].cost / 10;
  return s;
}

// safeOnly: only attacks that destroy the target or take no counterattack.
function tryBestAttack(state, unit, { safeOnly = false } = {}) {
  const targets = attackTargets(state, unit);
  let best = null;
  let bestScore = 0;
  for (const t of targets) {
    if (safeOnly) {
      const p = previewAttack(state, unit, t);
      if (!p.kills && p.counter > 0) continue;
    }
    const s = scoreAttack(state, unit, t);
    if (s > bestScore) {
      bestScore = s;
      best = t;
    }
  }
  if (!best) return false;
  return attack(state, unit.id, best.id);
}

// Movement goals: known foreign cities and visible enemies. If there are none, the AI explores.
// Scouts can't capture, so they only ever explore (and stay put once everything is known).
export function goalsFor(state, unit, know = aiKnowledge(state, unit.owner)) {
  const home = frostGoals(state, unit);
  if (home.length) return home;
  const goals = [...ruinGoals(state, unit, know), ...repairGoals(state, unit), ...timberGoals(state, unit, know)];
  if (UNIT_TYPES[unit.type].noCapture) return [...goals, ...exploreGoals(state, know)];
  goals.push(...farmGoals(state, unit, know), ...pillageGoals(state, unit, know), ...blockadeGoals(state, unit, know));
  goals.push(...siegeGoals(state, unit, know), ...reliefGoals(state, unit, know));
  for (const c of state.cities) {
    if (c.owner !== unit.owner && know.knows(c.q, c.r)) goals.push({ q: c.q, r: c.r, w: (c.owner === null ? 1 : 1.3) + (citySize(c) - 1) * GROWTH.aiGoalBonus });
  }
  for (const u of state.units) if (u.owner !== unit.owner && know.sees(u.q, u.r)) goals.push({ q: u.q, r: u.r, w: 1.1, enemy: true });
  return goals.some((g) => !g.ruin && !g.pillage && !g.repair && !g.blockade && !g.timber && !g.farm && !g.siege) ? goals : [...goals, ...exploreGoals(state, know)];
}

// Winter camp: units that stayed put outside their land in winter fortify instead of losing HP to the frost.
export function makeCamp(state, me) {
  for (const u of state.units.filter((x) => x.owner === me && campSaves(state, x))) fortify(state, u.id);
}

// Winter: a unit freezing outside its own territory with at most aiFrostHp of its HP left heads for the
// nearest own city instead of its usual goals (an empty list otherwise).
export function frostGoals(state, unit) {
  if (!frostBound(state, unit) || unit.hp / UNIT_TYPES[unit.type].hp > SEASONS.aiFrostHp) return [];
  const own = state.cities.filter((c) => c.owner === unit.owner);
  if (!own.length) return [];
  const d = Math.min(...own.map((c) => distance(c, unit)));
  return own.filter((c) => distance(c, unit) === d).map((c) => ({ q: c.q, r: c.r, w: 1.5, home: true }));
}

// Known unexplored ruins within a few turns' walk are worth a detour (scouts are made for this).
export const RUIN_DETOUR = 6; // tiles
function ruinGoals(state, unit, know) {
  const believes = (t) => (know.all ? !!t.ruin : ruinBelieved(state, t.q, t.r, unit.owner));
  return Object.values(state.tiles)
    .filter((t) => (t.ruin || t.ruinGone) && know.knows(t.q, t.r) && believes(t) && distance(t, unit) <= RUIN_DETOUR)
    .map((t) => ({ q: t.q, r: t.r, w: 0.9, ruin: true }));
}

// Working enemy resources and farms the AI knows of, close by, are worth plundering (gold for it, lost income or
// growth for the enemy). A farm is a little less tempting than a resource and must be in sight (it may have been laid
// out since the AI last saw the tile). An empty enemy stockade in sight is the most tempting: burning it takes the
// shelter away before the enemy's units can use it (one that a unit stands behind is attacked, not raided); an
// empty enemy beacon in sight comes next – putting it out blinds the enemy there.
export const PILLAGE_DETOUR = 4; // tiles
export function pillageGoals(state, unit, know) {
  return Object.values(state.tiles)
    .filter((t) => ((t.resource && !isPillaged(state, t) && know.knows(t.q, t.r)) || (t.farm && know.sees(t.q, t.r))
        || ((t.stockade || t.beacon) && know.sees(t.q, t.r) && !state.units.some((u) => u.id !== unit.id && u.q === t.q && u.r === t.r)))
      && distance(t, unit) <= PILLAGE_DETOUR
      && !cityAt(state, t.q, t.r))
    .filter((t) => { const o = territoryOwner(state, t.q, t.r); return o !== undefined && o !== null && o !== unit.owner; })
    .map((t) => ({ q: t.q, r: t.r, w: t.stockade ? STOCKADE.aiRaid : t.beacon ? BEACON.aiRaid : t.farm ? 0.9 : 0.95, pillage: true }));
}

// Known enemy road tiles close by where the unit would cut a working trade route (one blockader per route
// is enough: a route another unit already cuts offers no goal). Melee units only – archers and catapults
// standing alone on a road are easy prey.
export const BLOCKADE_DETOUR = 3; // tiles
export function blockadeGoals(state, unit, know) {
  if (UNIT_TYPES[unit.type].range > 1) return [];
  const targets = tradeTargets(state, unit);
  if (!targets.length) return [];
  return Object.values(state.tiles)
    .filter((t) => t.road && distance(t, unit) <= BLOCKADE_DETOUR && know.knows(t.q, t.r)
      && targets.some((x) => x.seen.has(key(t.q, t.r)) && cutsAt(state, x, t.q, t.r)))
    .map((t) => ({ q: t.q, r: t.r, w: 0.85, blockade: true }));
}

// Sieges: a known enemy city with a garrison the AI can see (an empty one is simply taken) is worth encircling.
// Melee units close by get goals on the free tiles around it that leave the fewest gaps once they stand there
// (so the ring closes with as few units as possible), and a unit already next to the city is asked to hold its
// tile. A little above the city itself (1.3), and standing on such a tile earns SIEGE_BONUS – every tile next to
// the garrison is already as good as any other for attacking it, so the bonus is what picks the right gate.
export const SIEGE_DETOUR = 5; // tiles
export const SIEGE_GOAL = 1.35;
export const SIEGE_BONUS = 0.3;
export function siegeGoals(state, unit, know) {
  if (UNIT_TYPES[unit.type].range > 1) return [];
  const goals = [];
  for (const c of state.cities) {
    if (c.owner === null || c.owner === unit.owner || distance(c, unit) > SIEGE_DETOUR || !know.sees(c.q, c.r)) continue;
    const g = unitAt(state, c.q, c.r);
    if (!g || g.owner !== c.owner || cityEncircled(state, c)) continue;
    if (distance(c, unit) === 1) { goals.push({ q: unit.q, r: unit.r, w: SIEGE_GOAL, bonus: SIEGE_BONUS, siege: true }); continue; }
    const spots = gateSpots(state, c, unit.owner);
    for (const t of spots) goals.push({ q: t.q, r: t.r, w: SIEGE_GOAL, bonus: SIEGE_BONUS, siege: true });
  }
  return goals;
}

// Relief: the besiegers of an own encircled city and the free tiles around it draw nearby units (a step onto any
// free tile next to the city opens a gate, striking a besieger may break the ring).
export const RELIEF_DETOUR = 5; // tiles
export const RELIEF_GOAL = 1.4;
export function reliefGoals(state, unit, know) {
  const goals = [];
  for (const c of state.cities) {
    if (c.owner !== unit.owner || distance(c, unit) > RELIEF_DETOUR) continue;
    const ring = encirclers(state, c);
    if (!ring.length) continue;
    for (const e of ring) if (know.sees(e.q, e.r)) goals.push({ q: e.q, r: e.r, w: RELIEF_GOAL, enemy: true, relief: true });
    for (const n of neighbors(c.q, c.r)) {
      if (isPassable(state, n.q, n.r) && !unitAt(state, n.q, n.r)) goals.push({ q: n.q, r: n.r, w: RELIEF_GOAL, bonus: SIEGE_BONUS, relief: true });
    }
  }
  return goals;
}

// Own pillaged resources close by that would stay out of use for a while are worth walking back to and repairing.
export const REPAIR_DETOUR = 3; // tiles
export function repairGoals(state, unit) {
  return Object.values(state.tiles)
    .filter((t) => t.resource && pillageTurnsLeft(state, t) >= 2 && distance(t, unit) <= REPAIR_DETOUR
      && territoryOwner(state, t.q, t.r) === unit.owner)
    .map((t) => ({ q: t.q, r: t.r, w: 0.9, repair: true }));
}

// Short of gold, a unit that is in its own land with no enemy near steps onto an own forest right next to it
// (it fells the timber at the start of its next turn, see fellTimber).
export function timberGoals(state, unit, know) {
  if (state.gold[unit.owner] >= TIMBER.aiBelow || territoryOwner(state, unit.q, unit.r) !== unit.owner) return [];
  if (enemiesNear(state, unit, know, TIMBER.aiSafe).length) return [];
  return neighbors(unit.q, unit.r)
    .map((n) => tileAt(state, n.q, n.r))
    .filter((t) => t && t.terrain === 'forest' && !t.resource && !t.ruin && !cityAt(state, t.q, t.r)
      && territoryOwner(state, t.q, t.r) === unit.owner && !unitAt(state, t.q, t.r))
    .map((t) => ({ q: t.q, r: t.r, w: 0.85, timber: true }));
}

// Farms: with gold to spare, a unit in its own land with no enemy near is drawn to a free farm spot right
// next to it (plains by an own growing city with room for a farm).
export function farmGoals(state, unit, know) {
  if (state.gold[unit.owner] < FARMS.aiReserve + FARMS.gold || territoryOwner(state, unit.q, unit.r) !== unit.owner) return [];
  if (enemiesNear(state, unit, know, TIMBER.aiSafe).length) return [];
  return neighbors(unit.q, unit.r)
    .map((n) => tileAt(state, n.q, n.r))
    .filter((t) => t && t.terrain === 'plains' && !t.farm && t.sapling === undefined && !t.resource && !t.ruin
      && !cityAt(state, t.q, t.r) && territoryOwner(state, t.q, t.r) === unit.owner && !unitAt(state, t.q, t.r)
      && farmCities(state, t, unit.owner).some((c) => citySize(c) < GROWTH.maxSize && growthRate(state, c) > 0))
    .map((t) => ({ q: t.q, r: t.r, w: 0.85, farm: true }));
}

function exploreGoals(state, know) {
  return Object.values(state.tiles)
    .filter((t) => !know.knows(t.q, t.r) && TERRAIN[t.terrain].passable)
    .map((t) => ({ q: t.q, r: t.r, w: 0.8, explore: true }));
}

// Number of passable tiles the AI hasn't explored yet (0 when it sees everything).
export function unexploredLand(state, know) {
  return Object.values(state.tiles).filter((t) => TERRAIN[t.terrain].passable && !know.knows(t.q, t.r)).length;
}

export function moveTowardsGoal(state, unit, danger = new Map()) {
  const options = reachable(state, unit);
  if (!options.size) return;
  const know = aiKnowledge(state, unit.owner);
  const goals = goalsFor(state, unit, know);
  if (!goals.length) return;
  const range = UNIT_TYPES[unit.type].range;
  let bestKey = null;
  const aimers = state.units.filter((a) => a.overwatch && a.owner !== unit.owner && know.sees(a.q, a.r));
  const score = (q, r) => evalPos(state, unit, q, r, goals, range, know)
    - dangerPenalty(state, unit, q, r, danger.get(key(q, r)) || 0)
    - (aimers.length && (q !== unit.q || r !== unit.r) ? aimPenalty(state, unit, q, r, aimers) : 0); // staying isn't shot at
  // staying first, so on a tie the unit stays (the stable sort keeps the order of equal scores)
  const ranked = [{ k: null, q: unit.q, r: unit.r, s: score(unit.q, unit.r) }];
  for (const k of options.keys()) {
    const [q, r] = k.split(',').map(Number);
    ranked.push({ k, q, r, s: score(q, r) });
  }
  ranked.sort((a, b) => b.s - a.s);
  bestKey = (difficultyOf(state, unit.owner).evade ? safeChoice(state, unit, ranked, danger, know) : ranked[0]).k;
  if (bestKey) {
    const [q, r] = bestKey.split(',').map(Number);
    moveUnit(state, unit.id, q, r);
  }
}

// Of the best-scored tiles (`ranked`, best first), the first one where the visible enemies couldn't destroy the
// unit together next turn – the player's gang-up warning, priced only for tiles the danger map says 2+ enemies
// reach, at most AI_FOCUS.evadeTries of them. Walking into a foreign city is always worth it. When every tried
// tile is deadly, the best one stays the choice.
export function safeChoice(state, unit, ranked, danger, know = aiKnowledge(state, unit.owner)) {
  let visible = null;
  let explored = null;
  for (const c of ranked.slice(0, AI_FOCUS.evadeTries)) {
    if ((danger.get(key(c.q, c.r)) || 0) < 2) return c;
    const city = cityAt(state, c.q, c.r);
    if (city && city.owner !== unit.owner) return c;
    if (!know.all && !visible) {
      visible = visibleTiles(state, unit.owner);
      explored = exploredTiles(state, unit.owner);
    }
    const exp = moveExposure(state, unit, c.q, c.r, visible, explored);
    if (!exp.fatal || exp.attackers.length < 2) return c;
  }
  return ranked[0];
}

function evalPos(state, unit, q, r, goals, range, know) {
  const reach = rangeAt(state, unit, { q, r }); // a shooter on a hilltop keeps one more tile away
  let score = -Infinity;
  for (const g of goals) {
    const d = distance({ q, r }, g);
    const wantDist = g.enemy ? reach : 0;
    const s = -Math.abs(d - wantDist) * g.w + (d === wantDist && g.bonus ? g.bonus : 0);
    if (s > score) score = s;
  }
  score += shelter(state, unit, q, r) * 0.5;
  // archers dislike being adjacent to (visible) enemies
  if (range > 1) {
    for (const u of state.units) {
      if (u.owner !== unit.owner && know.sees(u.q, u.r) && distance({ q, r }, u) === 1) score -= 1.5;
    }
  }
  return score;
}

export const SCOUT_WHEN_UNKNOWN = 100; // unexplored passable tiles

// Which unit the AI wants: tops up the army toward a target type ratio.
// If it sees enemy horsemen it wants more spearmen; catapults only from turn 8.
export function pickRecruit(state, me, city) {
  const know = aiKnowledge(state, me);
  const enemyHorse = state.units.filter((u) => u.owner !== me && u.type === 'horseman' && know.sees(u.q, u.r)).length;
  // one scout while a lot of land is still unknown – on big maps (never on Hard, which sees everything)
  const scout = unexploredLand(state, know) > SCOUT_WHEN_UNKNOWN ? 1 : 0;
  const ratio = { warrior: 3, archer: 2, horseman: 2, spearman: 1 + 2 * enemyHorse, catapult: state.turn >= 8 ? 1 : 0, scout };
  // own faction's strengths: wants more of the discounted units
  const favored = factionOf(state, me).unitDiscount || {};
  for (const type of Object.keys(favored)) ratio[type] += 2;
  const count = {};
  for (const u of state.units) if (u.owner === me) count[u.type] = (count[u.type] || 0) + 1;
  let best = null;
  let bestNeed = Infinity;
  let bestWant = 0;
  for (const [type, want] of Object.entries(ratio)) {
    if (!want || state.gold[me] < unitCost(state, city, type)) continue;
    if (type === 'scout' && count.scout) continue; // one is enough
    const need = (count[type] || 0) / want;
    // on a tie, the type we want more of wins
    if (need < bestNeed || (need === bestNeed && want > bestWant)) { bestNeed = need; best = type; bestWant = want; }
  }
  return best;
}

function recruit(state, me) {
  let know = null;
  for (const city of state.cities.filter((c) => c.owner === me)) {
    if (unitAt(state, city.q, city.r)) continue;
    const type = pickRecruit(state, me, city);
    if (type) buyUnit(state, city.id, type);
    else if (shouldLevy(state, me, city, know || (know = aiKnowledge(state, me)))) levy(state, city.id);
  }
}

// Levy only in an emergency: an empty grown city, a visible enemy close by and no gold for any recruit.
export function shouldLevy(state, me, city, know = aiKnowledge(state, me)) {
  if (!canLevy(state, city) || city.owner !== me) return false;
  if (Object.keys(UNIT_TYPES).some((t) => state.gold[me] >= unitCost(state, city, t))) return false;
  return state.units.some((u) => u.owner !== me && know.sees(u.q, u.r) && distance(u, city) <= LEVY.aiThreat);
}

