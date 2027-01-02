import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, spawnUnit, updateExplored, reachable, moveUnit, attack, buyUnit, endTurn, unitAt, isPassable,
  previewAttack, cloneState, pathTo, nextActiveUnit, tileAt, cityInfo, incomeOf, defenseValue,
  drainEvents, applyEvent, migrateState, STATE_VERSION,
  visibleTiles, exploredTiles, build, unitCost, rankOf, stepCost, getUnit,
  buildingCost, unitMove, factionOf, armyPower, riverBetween, riverDefense, flankers, flankBonus, highGroundBonus, chargeBonus, chargeReady, movesSpent,
  rollHappening, applyHappening, cityIncome, logFor, isUndoableMove, canFortify, fortify, activeUnits, territoryMap, territoryOwner, planRoute, setOrder, runOrders, cancelOrder, cityHeal, citySight, cityResources, unitSummary, zocTiles,
  gameScore, scorePar, scoreLines, gameKey, recordEntry, cleanRecords, addRecord, recordText, recordBannerText,
  earnedMedals, cleanMedals, addMedals, medalRows, medalSummary, medalBannerText,
  careerEntry, cleanCareer, addCareer, careerSummary, careerLines, careerBannerText,
  minimapInfo, minimapText, minimapTarget, mapKey, mapKeyText, mapKeySummary, cityList, cityReach, cityRowText, cityListText,
  exportGame, importGame, saveFileName, saveSummary, slotRecord, readSlot, slotText, slotKey, turnCheckpoint, restartCheck, restartText, turnHistory, historyEntries, rewindCheck, historyText, stateProblem, SAVE_FORMAT, threatTiles, parseSeed, restartOptions, MAX_SEED,
  upgradeOptions, upgradeUnit, upgradeCost, canDisband, disbandRefund, disbandUnit,
  turnReport, reportText, reportIsBad, updateSightings, lastSeen, lastSeenAt, lastSeenText,
  armyOverview, unitStatus, unitWhere, ARMY_STATUS, ruinBelieved, ruinKind, exploreRuin,
  exploreTarget, canExplore, setExplore, followExplore, canPillage, pillageKind, pillage, isPillaged, pillageTurnsLeft, cityAt, canRepair, repair,
  rallyPath, rallyTarget, canRally, setRally, clearRally, canSwap, swapPartners, swapUnits,
  canBuildRoad, buildRoad, roadLinks, canFell, fellForest, canPlant, plantForest, saplingRoundsLeft, canFarm, buildFarm, cityFarms, workingFarms, growthRate, farmCities, canSentry, sentry, checkSentries, canSkip, skipUnit, SENTRY_TEXT, volleyTarget, cityVolleys, animSpeedOf, nextAnimSpeed,
  unitTitle, heroName, hallOfFame, inspiredBy, inspireBonus, inspiredUnits, timelineFor, leadChanges, whose, adviseTurn, suggestRecruit,
  citySize, growthLeft, citySieged, growthText, growCities, tradeRoute, tradeText, cutRoutes, routesCutBy,
  cityUnrest, unrestCalm, unrestTurnsLeft, unrestText, calmCities, focusOf, cityFocus, setFocus, focusText,
  levy, canLevy, levyProblem,
  recruitOrderProblem, setRecruitOrder, clearRecruitOrder, recruitOrderBlocker, recruitOrderText, fillRecruitOrders,
  forcedMarchProblem, canForceMarch, forceMarch, marchReach, attackTargets,
  isSkirmisher, movesAfterAttack, canWithdraw, isPursuer, pursuitTile, pursuesInto,
  eventTiles, eventSeen, enemyTurnReplay,
  perksOf, hasPerk, perkChoices, perkOptions, perkProblem, learnPerk, medicBonus, perkText, perkAttackMult,
  raidThreat, cityIncomeParts, cityLostIncome, incomeLedger, lostText, sackGold, sackRisk, bountyFor, championAtRisk,
} from '../src/game.js';
import {
  runAITurn, goalsFor, buildSomething, pickRecruit, assignGarrisons, isWounded, planStrike,
  dangerMap, dangerPenalty, moveTowardsGoal, DANGER, unexploredLand, SCOUT_WHEN_UNKNOWN, aiKnowledge,
  upgradeSomething, UPGRADE_HORSE_RADIUS, strikeLinedUp, pillageGoals, PILLAGE_DETOUR, repairGoals, REPAIR_DETOUR,
  relieveWounded, RELIEF_MIN_HP, layRoad, blockadeGoals, BLOCKADE_DETOUR, pickFocus, setFocuses, shouldLevy, withdraw, pursue,
  pickPerk, learnPerks, fellTimber, plantSaplings, layFarm, farmGoals,
} from '../src/ai.js';
import { axialToOffset as cursorOffset } from '../src/hex.js';
import { decideTap, cursorStep, cursorStart, cursorHome, CURSOR_DIRS, CURSOR_JUMP } from '../src/input.js';
import { setPatrol, patrolProblem, onPatrol } from '../src/game.js';
import { digInProblem, canDigIn, digIn, setHold, plainMarch } from '../src/game.js';
import { setFollow, followProblem, followingId, followersOf, escortSpot, followLeader, moveFollowers } from '../src/game.js';
import { FOLLOW } from '../src/rules.js';
import { PATROL } from '../src/rules.js';
import { SHORTCUTS, keyAction, recruitKey } from '../src/keys.js';
import { chartSvg, summaryRows, hallOfFameHtml, timelineHtml } from '../src/stats.js';
import { soundFor, createLimiter, createSound, SOUND_NAMES } from '../src/sound.js';
import { readFileSync } from 'node:fs';
import { TIMBER as TIMBER_RULES, PLANTING as PLANTING_RULES, FARMS as FARM_RULES, MAP_KEY } from '../src/rules.js';
import { GAME_VERSION, GAME_DATE } from '../src/version.js';
import { pathExists, generateMap, dirTo } from '../src/map.js';
import { seasonAt, seasonKind, seasonInfo, seasonStarted, riverCrossCost, frostLoss, frostBound, harvestGold, outsideHome, winterNear, winterCamp, campSaves } from '../src/game.js';
import { frostGoals, makeCamp } from '../src/ai.js';
import { SEASONS, ROAD_COST } from '../src/rules.js';
import { distance, key, neighbors, DIRS } from '../src/hex.js';
import { enemyIntel, intelText, intelSummary, intelRowText, newSightings, sightingText, nearestOwnCity } from '../src/game.js';
import { INTEL } from '../src/rules.js';
import { encirclers, cityEncircled, siegeGaps, siegeTurns, starveIn, siegeText, starveCities, siegePlan, siegePlanText, gateSpots as gateSpotsG, turnHeal as turnHealS, healForecast as healForecastS, healText as healTextS } from '../src/game.js';
import { SIEGE } from '../src/rules.js';
import { dailyDay, dailyChallenge, dailyKey, dailyOf, dailyDate, dailyText, dailyResult, dailyResultText } from '../src/game.js';
import { dailyWeekday, dailyStatus, dailyWeek, dailyWeekTip, dailyStreak, dailyStreakText } from '../src/game.js';
import { DAILY, DIFFICULTY } from '../src/rules.js';
import { strengthStrip, shareText } from '../src/game.js';
import { challengeOf, challengeCode, parseChallenge, challengeLink, challengeText } from '../src/game.js';
import { cleanRival, parseRival, rivalText, rivalOutcome, rivalLine, rivalShareLine } from '../src/game.js';
import { CHALLENGE } from '../src/rules.js';
import { SHARE, SCORE } from '../src/rules.js';
import { sortieBonus } from '../src/game.js';
import { scoreAttack } from '../src/ai.js';
import { siegeGoals, gateSpots, reliefGoals, SIEGE_GOAL, SIEGE_BONUS, SIEGE_DETOUR } from '../src/ai.js';
import { repairBreaches } from '../src/ai.js';
import { wallRepairCost, wallRepairProblem, repairWalls } from '../src/game.js';
import {
  RESOURCES, FORTIFY, TERRITORY, ECONOMY, UNIT_TYPES, TERRAIN, BUILDINGS, BUILDING_EFFECTS, RANKS, XP, FACTIONS, MAP_SIZES, RIVER, HAPPENINGS, FLANK, HIGH_GROUND, CHARGE, REPAIR,
  UPGRADES, UPGRADE, DISBAND, RUINS, EXPLORE, PILLAGE,
  SIGHTINGS, ROADWORK, SENTRY, VOLLEY, ANIM_SPEEDS, HEROES, INSPIRE, MILESTONES, ADVISOR, GROWTH, TRADE, UNREST, FOCUS, LEVY, FORCED_MARCH, SKIRMISH, PURSUIT, PERKS, PLAYERS, LEDGER, SACK, BOUNTY,
} from '../src/rules.js';

test('map is deterministic and starting cities are connected', () => {
  for (const seed of [1, 2, 3, 42, 999]) {
    const a = createGame({ seed });
    const b = createGame({ seed });
    assert.deepEqual(a.tiles, b.tiles);
    const [c0, c1] = a.cities;
    assert.ok(pathExists(a.tiles, c0, c1), `seed ${seed}`);
    assert.equal(a.cities.length, 6);
  }
});

test('each side starts with two units and the player can move', () => {
  const s = createGame({ seed: 5 });
  assert.equal(s.units.filter((u) => u.owner === 0).length, 2);
  assert.equal(s.units.filter((u) => u.owner === 1).length, 2);
  for (const u of s.units.filter((x) => x.owner === 0)) assert.ok(reachable(s, u).size > 0);
});

test('movement does not exceed move points or enter impassable tiles', () => {
  const s = createGame({ seed: 7 });
  const u = s.units.find((x) => x.owner === 0);
  for (const [k, cost] of reachable(s, u)) {
    const [q, r] = k.split(',').map(Number);
    assert.ok(isPassable(s, q, r));
    assert.ok(cost <= UNIT_TYPES[u.type].move);
    assert.ok(!unitAt(s, q, r));
  }
  const [k] = reachable(s, u).keys();
  const [q, r] = k.split(',').map(Number);
  assert.ok(moveUnit(s, u.id, q, r));
  assert.equal(u.q, q);
  assert.ok(!moveUnit(s, u.id, 999, 999));
});

test('attack reduces HP and a destroyed unit disappears', () => {
  const s = createGame({ seed: 11 });
  const a = s.units.find((x) => x.owner === 0 && x.type === 'warrior');
  const d = s.units.find((x) => x.owner === 1);
  // move the defender next to the attacker onto a passable tile
  const spot = Object.values(s.tiles).find(
    (t) => distance(t, a) === 1 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r),
  );
  d.q = spot.q;
  d.r = spot.r;
  const before = d.hp;
  const p = previewAttack(s, a, d);
  assert.ok(attack(s, a.id, d.id));
  if (p.kills) assert.ok(!s.units.includes(d));
  else assert.equal(d.hp, before - p.damage);
  assert.ok(!attack(s, a.id, d.id), 'no second attack in the same turn');
});

test('recruiting costs gold and requires a free city', () => {
  const s = createGame({ seed: 3 });
  const city = s.cities.find((c) => c.owner === 0);
  const u = unitAt(s, city.q, city.r);
  assert.ok(!buyUnit(s, city.id, 'warrior'), 'the city is occupied');
  const [k] = reachable(s, u).keys();
  const [q, r] = k.split(',').map(Number);
  moveUnit(s, u.id, q, r);
  const gold = s.gold[0];
  assert.ok(buyUnit(s, city.id, 'warrior'));
  assert.equal(s.gold[0], gold - UNIT_TYPES.warrior.cost);
});

test('ending the turn gives income and restores movement', () => {
  const s = createGame({ seed: 4 });
  const gold1 = s.gold[1];
  endTurn(s);
  assert.equal(s.current, 1);
  assert.ok(s.gold[1] > gold1);
  for (const u of s.units.filter((x) => x.owner === 1)) assert.equal(u.movesLeft, UNIT_TYPES[u.type].move);
  endTurn(s);
  assert.equal(s.turn, 2);
});

test('AI vs AI plays 120 turns without errors or rule violations', () => {
  let finished = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = createGame({ seed });
    for (let i = 0; i < 240 && s.winner === null; i++) {
      runAITurn(s);
      endTurn(s);
      const seen = new Set();
      for (const u of s.units) {
        const k = key(u.q, u.r);
        assert.ok(!seen.has(k), `two units on ${k} (seed ${seed})`);
        seen.add(k);
        assert.ok(isPassable(s, u.q, u.r));
        assert.ok(u.hp > 0);
      }
      assert.ok(s.gold.every((g) => g >= 0));
    }
    if (s.winner !== null) finished++;
    JSON.parse(JSON.stringify(cloneState(s)));
  }
  assert.ok(finished >= 1, 'at least one AI vs AI game should finish');
});

test('path runs over neighboring tiles and its cost matches reachability', () => {
  for (const seed of [3, 7, 11, 21]) {
    const s = createGame({ seed });
    for (const u of s.units.filter((x) => x.owner === 0)) {
      const reach = reachable(s, u);
      for (const [k, cost] of reach) {
        const [q, r] = k.split(',').map(Number);
        const path = pathTo(s, u, q, r);
        assert.ok(path, `path to ${k}`);
        assert.deepEqual(path[0], { q: u.q, r: u.r });
        assert.deepEqual(path[path.length - 1], { q, r });
        let sum = 0;
        for (let i = 1; i < path.length; i++) {
          assert.equal(distance(path[i - 1], path[i]), 1);
          assert.ok(isPassable(s, path[i].q, path[i].r));
          sum += stepCost(s, path[i - 1], path[i], u);
        }
        // the cost is either the terrain sum, or capped to the remaining points (big first step)
        assert.ok(cost === sum || (path.length === 2 && cost === u.movesLeft), `seed ${seed} ${k}`);
      }
      assert.equal(pathTo(s, u, u.q, u.r), null);
    }
  }
});

test('Tab cycles through units that can still act', () => {
  const s = createGame({ seed: 5 });
  const [a, b] = s.units.filter((u) => u.owner === 0).sort((x, y) => x.id - y.id);
  assert.equal(nextActiveUnit(s, 0).id, a.id);
  assert.equal(nextActiveUnit(s, 0, a.id).id, b.id);
  assert.equal(nextActiveUnit(s, 0, b.id).id, a.id);
  a.movesLeft = 0;
  a.hasAttacked = true;
  assert.equal(nextActiveUnit(s, 0, b.id).id, b.id);
  b.movesLeft = 0;
  b.hasAttacked = true;
  assert.equal(nextActiveUnit(s, 0), null);
});

test('Shift + Tab cycles backwards through units that can still act', () => {
  assert.deepEqual(keyAction('Tab', true), { type: 'nextUnit', dir: -1 });
  assert.deepEqual(keyAction('Tab', false), { type: 'nextUnit' });
  for (const shift of [false, true]) assert.equal(SHORTCUTS.filter((sc) => sc.match('Tab', shift)).length, 1, `Tab${shift ? '+shift' : ''}`);
  const s = createGame({ seed: 5 });
  const base = s.units.find((u) => u.owner === 0);
  // three own units with ids 10, 20, 30 on the same tile is fine for cycling (only ids and moves matter)
  s.units = s.units.filter((u) => u.owner !== 0);
  const [a, b, c] = [10, 20, 30].map((id) => { const u = { ...base, id }; s.units.push(u); return u; });
  const snapshot = JSON.stringify(s);
  // nothing selected: backwards starts at the highest id
  assert.equal(nextActiveUnit(s, 0, null, -1).id, c.id);
  // a full walk backwards is the reverse of forwards and wraps
  const back = []; let id = null;
  for (let i = 0; i < 3; i++) { id = nextActiveUnit(s, 0, id, -1).id; back.push(id); }
  assert.deepEqual(back, [30, 20, 10]);
  assert.equal(nextActiveUnit(s, 0, a.id, -1).id, c.id);
  // forward then back returns to the start
  assert.equal(nextActiveUnit(s, 0, nextActiveUnit(s, 0, a.id).id, -1).id, a.id);
  // a unit that can no longer act still counts by its id: back from it is the one before
  b.movesLeft = 0; b.hasAttacked = true;
  assert.equal(nextActiveUnit(s, 0, b.id, -1).id, a.id);
  assert.equal(nextActiveUnit(s, 0, c.id, -1).id, a.id, 'skips the unit that is done');
  // an id between or beyond the units works too
  assert.equal(nextActiveUnit(s, 0, 25, -1).id, a.id);
  assert.equal(nextActiveUnit(s, 0, 5, -1).id, c.id);
  // a single active unit: always itself
  a.movesLeft = 0; a.hasAttacked = true;
  assert.equal(nextActiveUnit(s, 0, c.id, -1).id, c.id);
  // nobody can act: null
  c.movesLeft = 0; c.hasAttacked = true;
  assert.equal(nextActiveUnit(s, 0, null, -1), null);
  a.movesLeft = b.movesLeft = c.movesLeft = base.movesLeft; a.hasAttacked = b.hasAttacked = c.hasAttacked = base.hasAttacked;
  assert.equal(JSON.stringify(s), snapshot, 'cycling changes nothing');
});

test('city info matches income and defense', () => {
  const s = createGame({ seed: 9 });
  const sum = s.cities.filter((c) => c.owner === 0).reduce((a, c) => a + cityInfo(s, c).income, 0);
  assert.equal(sum, incomeOf(s, 0));
  const capital = s.cities.find((c) => c.owner === 0 && c.capital);
  const info = cityInfo(s, capital);
  const u = unitAt(s, capital.q, capital.r);
  assert.ok(u && u.owner === 0, 'an own unit stands in the capital');
  assert.equal(info.garrison.id, u.id);
  const mult = defenseValue(s, u) / UNIT_TYPES[u.type].def;
  assert.equal(Math.round((mult - 1) * 100), info.defensePct);
  const neutral = s.cities.find((c) => c.owner === null);
  assert.equal(cityInfo(s, neutral).garrison, null);
});

// summary that must match after replaying events
const snapshot = (s) => ({
  units: s.units.map((u) => [u.id, u.type, u.owner, u.q, u.r, u.hp, u.xp, !!u.fortified]).sort((a, b) => a[0] - b[0]),
  cities: s.cities.map((c) => [c.id, c.owner]),
});

test('replaying AI turn events gives the same state as the real turn', () => {
  for (const seed of [1, 4, 8, 15]) {
    const s = createGame({ seed });
    let checkedAttack = false;
    for (let i = 0; i < 60 && s.winner === null; i++) {
      drainEvents(s);
      const before = cloneState(s);
      runAITurn(s);
      const evs = drainEvents(s);
      for (const ev of evs) applyEvent(before, ev);
      assert.deepEqual(snapshot(before), snapshot(s), `seed ${seed}, step ${i}`);
      if (evs.some((e) => e.type === 'attack')) checkedAttack = true;
      assert.doesNotThrow(() => JSON.stringify(evs));
      endTurn(s);
    }
    assert.ok(checkedAttack, `seed ${seed}: no attack in the simulation`);
  }
});

test('movement records the path in the event and the state stays serializable', () => {
  const s = createGame({ seed: 7 });
  assert.equal(s.version, STATE_VERSION);
  assert.deepEqual(s.events, []);
  const u = s.units.find((x) => x.owner === 0);
  const [k] = reachable(s, u).keys();
  const [q, r] = k.split(',').map(Number);
  moveUnit(s, u.id, q, r);
  const [ev] = drainEvents(s);
  assert.equal(ev.type, 'move');
  assert.deepEqual(ev.path[ev.path.length - 1], { q, r });
  assert.deepEqual(s.events, []);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test('old saved state (version 1) is migrated, unknown is discarded', () => {
  const old = createGame({ seed: 2 });
  old.version = 1;
  delete old.events;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.events, []);
  assert.ok(m.fog && m.explored[0].length > 0, 'migration computes explored tiles');
  assert.equal(migrateState({ version: 99 }), null);
  assert.equal(migrateState(null), null);
});

test('fog of war: you see around your units and cities, explored tiles are remembered', () => {
  const s = createGame({ seed: 6 });
  const vis = visibleTiles(s, 0);
  for (const u of s.units.filter((x) => x.owner === 0)) {
    assert.ok(vis.has(key(u.q, u.r)));
    const sight = UNIT_TYPES[u.type].sight;
    for (const k of Object.keys(s.tiles)) {
      const [q, r] = k.split(',').map(Number);
      if (distance(u, { q, r }) <= sight) assert.ok(vis.has(k), `tile ${k} in sight`);
    }
  }
  // the enemy capital is far away at the start and you can't see it
  const enemyCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.ok(!vis.has(key(enemyCap.q, enemyCap.r)));
  assert.ok(vis.size < Object.keys(s.tiles).length);
  // explored ⊇ visible and doesn't shrink after moving
  const before = exploredTiles(s, 0);
  for (const k of vis) assert.ok(before.has(k));
  const u = s.units.find((x) => x.owner === 0);
  let far = null;
  for (const [k] of reachable(s, u)) {
    const [q, r] = k.split(',').map(Number);
    if (!far || distance(u, { q, r }) > distance(u, far)) far = { q, r };
  }
  moveUnit(s, u.id, far.q, far.r);
  const after = exploredTiles(s, 0);
  for (const k of before) assert.ok(after.has(k));
  assert.ok(after.size >= before.size);
  // without fog or after game over everything is visible
  const open = createGame({ seed: 6, fog: false });
  assert.equal(visibleTiles(open, 0).size, Object.keys(open.tiles).length);
  s.winner = 0;
  assert.equal(visibleTiles(s, 0).size, Object.keys(s.tiles).length);
});

test('game version matches package.json and has a valid format', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(GAME_VERSION, pkg.version);
  assert.match(GAME_VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(GAME_DATE, /^\d{4}-\d{2}-\d{2}$/);
});

test('difficulty: normal AI cannot see through fog, hard AI can and has more gold', () => {
  const normal = createGame({ seed: 4 });
  const hard = createGame({ seed: 4, difficulty: 'hard' });
  const easy = createGame({ seed: 4, difficulty: 'easy' });
  assert.equal(normal.difficulty, 'normal');
  assert.equal(createGame({ seed: 4, difficulty: 'nesmysl' }).difficulty, 'normal');
  assert.ok(hard.gold[1] > normal.gold[1] && normal.gold[1] > easy.gold[1]);
  assert.equal(hard.gold[0], easy.gold[0], 'the player always has the same starting gold');
  assert.ok(incomeOf(hard, 1) > incomeOf(normal, 1) && incomeOf(normal, 1) > incomeOf(easy, 1));
  assert.equal(incomeOf(hard, 0), incomeOf(easy, 0));

  const myCap = normal.cities.find((c) => c.owner === 0 && c.capital);
  const aiUnit = normal.units.find((u) => u.owner === 1);
  const goalsN = goalsFor(normal, aiUnit);
  assert.ok(!goalsN.some((g) => g.q === myCap.q && g.r === myCap.r && !g.explore), 'normal AI does not know the player capital');
  assert.ok(goalsN.every((g) => g.explore), 'at the start normal AI only explores');
  const aiUnitH = hard.units.find((u) => u.owner === 1);
  assert.ok(goalsFor(hard, aiUnitH).some((g) => g.q === myCap.q && g.r === myCap.r), 'hard AI sees everything');
});

test('difficulty matters: hard AI does better than easy', () => {
  const score = (difficulty) => {
    let total = 0;
    for (const seed of [11, 12, 13, 14, 15, 16]) {
      const s = createGame({ seed, difficulty });
      for (let i = 0; i < 80 && s.winner === null; i++) { runAITurn(s); endTurn(s); }
      total += s.winner === 1 ? 10 : s.winner === 0 ? -10 : s.cities.filter((c) => c.owner === 1).length;
    }
    return total;
  };
  const easy = score('easy');
  const hard = score('hard');
  assert.ok(hard > easy, `hard ${hard} > easy ${easy}`);
});

test('touch: first tap shows a preview, second tap on the same tile performs the action', () => {
  const s = createGame({ seed: 7 });
  const u = s.units.find((x) => x.owner === 0);
  const [k] = reachable(s, u).keys();
  const [q, r] = k.split(',').map(Number);
  // mouse: move right away
  assert.deepEqual(decideTap(s, { selectedId: u.id }, q, r), { type: 'move', unitId: u.id, q, r });
  // touch: preview first, then move
  const first = decideTap(s, { selectedId: u.id, confirm: true }, q, r);
  assert.equal(first.type, 'preview');
  assert.equal(first.kind, 'move');
  const second = decideTap(s, { selectedId: u.id, confirm: true, pending: { q: first.q, r: first.r } }, q, r);
  assert.equal(second.type, 'move');
  // tapping elsewhere cancels the preview (select), tapping off the map does nothing
  const elsewhere = decideTap(s, { selectedId: u.id, confirm: true, pending: { q, r } }, u.q, u.r);
  assert.equal(elsewhere.type, 'select');
  assert.equal(elsewhere.unitId, u.id);
  assert.equal(decideTap(s, { selectedId: u.id }, 999, 999).type, 'none');
});

test('touch: attack needs confirmation and a unit hidden in fog cannot be selected', () => {
  const s = createGame({ seed: 7 });
  const u = s.units.find((x) => x.owner === 0);
  const enemy = s.units.find((x) => x.owner === 1);
  // enemy far away in fog: tapping it does not select it
  assert.equal(decideTap(s, { selectedId: null }, enemy.q, enemy.r).unitId, null);
  // move the enemy next to our unit (tile free and passable)
  const spot = neighbors(u.q, u.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  enemy.q = spot.q;
  enemy.r = spot.r;
  const first = decideTap(s, { selectedId: u.id, confirm: true }, spot.q, spot.r);
  assert.equal(first.type, 'preview');
  assert.equal(first.kind, 'attack');
  assert.equal(first.targetId, enemy.id);
  const second = decideTap(s, { selectedId: u.id, confirm: true, pending: spot }, spot.q, spot.r);
  assert.deepEqual(second, { type: 'attack', unitId: u.id, targetId: enemy.id });
});

test('buildings: cost gold, cannot be built twice and have an effect', () => {
  const s = createGame({ seed: 3 });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const neutral = s.cities.find((c) => c.owner === null);
  s.gold[0] = 100;
  const incomeBefore = incomeOf(s, 0);
  assert.ok(build(s, cap.id, 'market'));
  assert.equal(s.gold[0], 100 - BUILDINGS.market.cost);
  assert.ok(!build(s, cap.id, 'market'), 'no second market');
  assert.ok(!build(s, neutral.id, 'walls'), 'not in a foreign city');
  assert.equal(incomeOf(s, 0), incomeBefore + BUILDING_EFFECTS.marketIncome);

  const u = unitAt(s, cap.q, cap.r);
  const defBefore = defenseValue(s, u);
  const pctBefore = cityInfo(s, cap).defensePct;
  assert.ok(build(s, cap.id, 'walls'));
  assert.ok(Math.abs(defenseValue(s, u) - defBefore * (1 + BUILDING_EFFECTS.wallsDefense)) < 1e-9);
  assert.ok(cityInfo(s, cap).defensePct > pctBefore);
  const mult = defenseValue(s, u) / UNIT_TYPES[u.type].def;
  assert.equal(Math.round((mult - 1) * 100), cityInfo(s, cap).defensePct);

  assert.ok(build(s, cap.id, 'barracks'));
  assert.equal(unitCost(s, cap, 'warrior'), UNIT_TYPES.warrior.cost - BUILDING_EFFECTS.barracksDiscount);
  // recruiting with barracks costs less
  const moveAway = [...reachable(s, u).keys()][0].split(',').map(Number);
  moveUnit(s, u.id, moveAway[0], moveAway[1]);
  const g = s.gold[0];
  assert.ok(buyUnit(s, cap.id, 'warrior'));
  assert.equal(s.gold[0], g - unitCost(s, cap, 'warrior'));
  s.gold[0] = 0;
  assert.ok(!build(s, cap.id, 'nesmysl'));
});

test('buildings: AI builds from surplus and an old game gets empty buildings', () => {
  const s = createGame({ seed: 5 });
  s.current = 1;
  s.gold[1] = 200;
  buildSomething(s, 1);
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.ok(aiCap.buildings.includes('market'));
  assert.ok(s.gold[1] >= 0);
  const old = createGame({ seed: 5 });
  old.version = 4;
  for (const c of old.cities) delete c.buildings;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.ok(m.cities.every((c) => Array.isArray(c.buildings)));
  assert.ok(m.units.every((u) => u.xp === 0));
});

// Sets up a fight: our unit of type `type` and an `enemyType` enemy next to it on plains.
function duel(seed, type = 'warrior', enemyType = 'warrior') {
  const s = createGame({ seed, fog: false });
  s.units = [];
  const free = Object.values(s.tiles).filter((t) => t.terrain === 'plains' && !s.cities.some((c) => c.q === t.q && c.r === t.r));
  const a = free.find((t) => neighbors(t.q, t.r).some((n) => free.some((f) => f.q === n.q && f.r === n.r)));
  const b = free.find((f) => distance(f, a) === 1);
  const me = { id: 900, type, owner: 0, q: a.q, r: a.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 };
  const foe = { id: 901, type: enemyType, owner: 1, q: b.q, r: b.r, hp: UNIT_TYPES[enemyType].hp, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(me, foe);
  return { s, me, foe };
}

test('experience: attack and defense give XP, a kill gives more', () => {
  const { s, me, foe } = duel(3);
  attack(s, me.id, foe.id);
  assert.equal(me.xp, XP.attack);
  assert.equal(foe.xp, XP.defend);
  const d2 = duel(3);
  d2.foe.hp = 1;
  attack(d2.s, d2.me.id, d2.foe.id);
  assert.equal(d2.me.xp, XP.attack + XP.kill);
});

test('experience: promotion raises strength and heals, ranks follow thresholds', () => {
  assert.equal(rankOf({ xp: 0 }), 0);
  assert.equal(rankOf({ xp: RANKS[1].xp }), 1);
  assert.equal(rankOf({ xp: RANKS[2].xp + 5 }), 2);
  assert.equal(rankOf({}), 0);
  const { s, me, foe } = duel(4);
  const base = previewAttack(s, me, foe);
  const baseDef = defenseValue(s, me);
  me.xp = RANKS[2].xp;
  const elite = previewAttack(s, me, foe);
  assert.ok(elite.damage >= base.damage);
  assert.ok(Math.abs(defenseValue(s, me) - baseDef * (1 + 2 * XP.rankBonus)) < 1e-9);
  // promotion during an attack: just below the threshold + weakened
  const p = duel(4);
  p.me.xp = RANKS[1].xp - XP.attack;
  p.me.hp = 4;
  p.foe.hp = 1;
  attack(p.s, p.me.id, p.foe.id);
  assert.equal(rankOf(p.me), 1);
  assert.equal(p.me.hp, 4 + XP.promotionHeal);
  assert.ok(p.s.log.some((l) => l.msg.includes('promoted')));
});

test('spearman is strong against horsemen in attack and defense', () => {
  const asWarrior = duel(6, 'warrior', 'horseman');
  const asSpear = duel(6, 'spearman', 'horseman');
  const w = previewAttack(asWarrior.s, asWarrior.me, asWarrior.foe);
  const k = previewAttack(asSpear.s, asSpear.me, asSpear.foe);
  assert.ok(k.damage > w.damage, `spearman ${k.damage} > warrior ${w.damage}`);
  // a horseman attacking a spearman takes a stronger counter than from a warrior
  const hw = previewAttack(asWarrior.s, asWarrior.foe, asWarrior.me);
  const hk = previewAttack(asSpear.s, asSpear.foe, asSpear.me);
  assert.ok(hk.damage < hw.damage, 'spearman defends better against a horseman');
  assert.ok(hk.counter > hw.counter, 'and strikes back harder');
  // no bonus against a warrior
  const plain = duel(6, 'spearman', 'warrior');
  assert.equal(defenseValue(plain.s, plain.me, plain.foe), defenseValue(plain.s, plain.me));
});

test('catapult is strong against city garrisons and ignores walls', () => {
  const { s, me, foe } = duel(8, 'catapult', 'warrior');
  const field = previewAttack(s, me, foe);
  // put the enemy into a city with walls
  const city = s.cities.find((c) => c.owner === 1);
  foe.q = city.q;
  foe.r = city.r;
  city.buildings = ['walls'];
  // catapult at range 2
  const spot = Object.values(s.tiles).find((t) => distance(t, city) === 2 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  me.q = spot.q;
  me.r = spot.r;
  const catVsCity = previewAttack(s, me, foe);
  const archer = { ...me, id: 902, type: 'archer', hp: UNIT_TYPES.archer.hp };
  s.units.push(archer);
  const archVsCity = previewAttack(s, archer, foe);
  assert.ok(defenseValue(s, foe, me) < defenseValue(s, foe, archer), 'walls do not apply against a catapult');
  assert.ok(catVsCity.damage > archVsCity.damage * 1.5, `catapult ${catVsCity.damage} vs archer ${archVsCity.damage}`);
  assert.ok(catVsCity.damage >= field.damage * 0.8);
});

test('AI recruits new units too and answers horsemen with spearmen', () => {
  const s = createGame({ seed: 2, fog: false });
  const cap = s.cities.find((c) => c.owner === 1 && c.capital);
  s.current = 1;
  s.gold[1] = 100;
  for (let i = 0; i < 3; i++) {
    const u = s.units.find((x) => x.owner === 0);
    s.units.push({ ...u, id: 800 + i, type: 'horseman' });
  }
  assert.equal(pickRecruit(s, 1, cap), 'spearman');
  const seen = new Set();
  for (const seed of [1, 2, 3]) {
    const g = createGame({ seed });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      endTurn(g);
      for (const u of g.units) seen.add(u.type);
    }
  }
  assert.ok(seen.has('spearman') && seen.has('catapult'), [...seen].join(','));
});

test('roads connect all cities and speed up movement', () => {
  for (const seed of [1, 2, 3, 9, 77]) {
    const s = createGame({ seed });
    const roads = Object.values(s.tiles).filter((t) => t.road);
    assert.ok(roads.length >= s.cities.length, `seed ${seed}: too few roads`);
    for (const c of s.cities) assert.ok(s.tiles[key(c.q, c.r)].road, `city ${c.name} without a road`);
    // roads lead from the first city to all the others
    const start = key(s.cities[0].q, s.cities[0].r);
    const seen = new Set([start]);
    const queue = [s.cities[0]];
    while (queue.length) {
      const cur = queue.shift();
      for (const n of neighbors(cur.q, cur.r)) {
        const k = key(n.q, n.r);
        if (!seen.has(k) && s.tiles[k] && s.tiles[k].road) { seen.add(k); queue.push(n); }
      }
    }
    for (const c of s.cities) assert.ok(seen.has(key(c.q, c.r)), `seed ${seed}: ${c.name} off the network`);
    assert.ok(roads.every((t) => isPassable(s, t.q, t.r)));
  }
  // a step along a road is cheaper than over terrain
  const s = createGame({ seed: 1 });
  const a = Object.values(s.tiles).find((t) => t.road && neighbors(t.q, t.r).some((n) => s.tiles[key(n.q, n.r)]?.road));
  const b = neighbors(a.q, a.r).map((n) => s.tiles[key(n.q, n.r)]).find((t) => t && t.road);
  assert.ok(stepCost(s, a, b) < TERRAIN[b.terrain].cost);
  // an old game (version 6) loads without roads
  const old = createGame({ seed: 1 });
  old.version = 6;
  for (const t of Object.values(old.tiles)) delete t.road;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('rivers: flow along edges, are symmetric and do not change the map layout', () => {
  for (const [size, cfg] of Object.entries(MAP_SIZES)) {
    let total = 0;
    for (const seed of [1, 2, 3, 9, 77]) {
      const m = generateMap(seed, cfg.cols, cfg.rows, cfg.neutralCities);
      for (const t of Object.values(m.tiles)) {
        for (const d of t.rivers || []) {
          total++;
          assert.ok(d >= 0 && d < 6);
          const n = m.tiles[key(t.q + [1, 1, 0, -1, -1, 0][d], t.r + [0, -1, -1, 0, 1, 1][d])];
          if (!n) continue; // edge at the map border
          assert.ok(n.rivers && n.rivers.includes(dirTo(n, t)), `${size}/${seed}: asymmetric edge`);
          assert.ok(t.terrain !== 'water' && n.terrain !== 'water', 'river does not run over water');
        }
        assert.equal(new Set(t.rivers || []).size, (t.rivers || []).length, 'edge twice');
      }
      // same seed = same rivers
      assert.deepEqual(generateMap(seed, cfg.cols, cfg.rows, cfg.neutralCities).tiles, m.tiles);
    }
    assert.ok(total / 2 >= RIVER.minLength * 5, `${size}: too few rivers`);
  }
});

test('rivers: crossing costs extra movement, a bridge does not, a defender behind a river gets a bonus', () => {
  const s = createGame({ seed: 1, fog: false, seasons: false }); // the base rule – seasons have their own test
  const tiles = Object.values(s.tiles);
  // without a river between a, b the cost is unchanged; with a river crossCost is added
  const a = tiles.find((t) => t.terrain === 'plains' && !t.road);
  const b = neighbors(a.q, a.r).map((n) => s.tiles[key(n.q, n.r)]).find((t) => t && t.terrain === 'plains' && !t.road);
  const plain = stepCost(s, a, b);
  delete a.rivers; delete b.rivers;
  a.rivers = [dirTo(a, b)];
  b.rivers = [dirTo(b, a)];
  assert.ok(riverBetween(s, a, b) && riverBetween(s, b, a));
  assert.equal(stepCost(s, a, b), plain + RIVER.crossCost);
  // bridge: road on both sides
  a.road = true; b.road = true;
  assert.ok(stepCost(s, a, b) < plain);
  delete a.road; delete b.road;
  // fighting across a river: only the defender gets the bonus, not the counterattack
  s.units = [];
  const me = { id: 900, type: 'warrior', owner: 0, q: a.q, r: a.r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 };
  const foe = { id: 901, type: 'warrior', owner: 1, q: b.q, r: b.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(me, foe);
  const across = previewAttack(s, me, foe);
  assert.equal(riverDefense(s, me, foe), RIVER.defBonus);
  a.rivers = []; b.rivers = [];
  const dry = previewAttack(s, me, foe);
  assert.equal(riverDefense(s, me, foe), 0);
  assert.ok(across.damage < dry.damage, `across river ${across.damage} < without ${dry.damage}`);
  // reach: a neighboring tile across a river is reachable only with enough movement
  a.rivers = [dirTo(a, b)]; b.rivers = [dirTo(b, a)];
  s.units = [me];
  me.movesLeft = 2;
  assert.equal(reachable(s, me).get(key(b.q, b.r)), plain + RIVER.crossCost);
  // an old game (version 9) loads without rivers
  const old = createGame({ seed: 1 });
  old.version = 9;
  for (const t of Object.values(old.tiles)) delete t.rivers;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('random events: harvest, plague and revolt have the right effect', () => {
  const s = createGame({ seed: 5, fog: false });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  // harvest
  const gold = s.gold[0];
  const h = applyHappening(s, 0, 'harvest', cap);
  assert.equal(s.gold[0], gold + HAPPENINGS.kinds.harvest.gold);
  assert.equal(h.gold, HAPPENINGS.kinds.harvest.gold);
  // plague: units in and next to the city (foreign too) lose HP but don't die; distant ones don't
  const far = { id: 950, type: 'warrior', owner: 1, q: cap.q, r: cap.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  const spot = Object.values(s.tiles).find((t) => distance(t, cap) >= 3 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  far.q = spot.q; far.r = spot.r;
  s.units.push(far);
  const near = s.units.filter((u) => distance(u, cap) <= 1);
  assert.ok(near.length >= 1);
  near[0].hp = 2;
  const before = new Map(s.units.map((u) => [u.id, u.hp]));
  const p = applyHappening(s, 0, 'plague', cap);
  for (const u of near) assert.equal(u.hp, Math.max(1, before.get(u.id) - HAPPENINGS.kinds.plague.damage));
  assert.equal(far.hp, 10);
  assert.equal(p.hits.length, near.length);
  // revolt: a city without a garrison loses its taxes, with a garrison it doesn't
  const town = s.cities.find((c) => c.owner === null);
  town.owner = 0;
  s.units = s.units.filter((u) => u.q !== town.q || u.r !== town.r);
  s.gold[0] = 30;
  const r1 = applyHappening(s, 0, 'revolt', town);
  assert.equal(s.gold[0], 30 - cityIncome(town, s));
  assert.equal(r1.suppressed, false);
  s.units.push({ id: 951, type: 'warrior', owner: 0, q: town.q, r: town.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const r2 = applyHappening(s, 0, 'revolt', town);
  assert.ok(r2.suppressed);
  assert.equal(s.gold[0], 30 - cityIncome(town, s));
  // a revolt never takes more gold than the player has
  s.units.pop();
  s.gold[0] = 1;
  applyHappening(s, 0, 'revolt', town);
  assert.equal(s.gold[0], 0);
  // replaying the event gives the same state
  const a = createGame({ seed: 5, fog: false });
  const b = cloneState(a);
  const c = a.cities.find((x) => x.owner === 0);
  drainEvents(a);
  applyHappening(a, 0, 'plague', c);
  applyHappening(a, 0, 'harvest', c);
  for (const ev of drainEvents(a)) applyEvent(b, ev);
  assert.deepEqual(b.units, a.units);
  assert.deepEqual(b.gold, a.gold);
});

test('random events: deterministic, can be disabled, frequency matches', () => {
  // same seed = same events; with events off nothing happens
  const run = (happenings) => {
    const s = createGame({ seed: 21, happenings });
    const kinds = [];
    for (let i = 0; i < 80 && s.winner === null; i++) {
      runAITurn(s);
      endTurn(s);
      for (const ev of drainEvents(s)) if (ev.type === 'happening') kinds.push(`${s.turn}:${ev.kind}`);
    }
    return kinds;
  };
  assert.deepEqual(run(true), run(true));
  assert.equal(run(false).length, 0);
  // nothing happens before turn fromTurn; frequency roughly per chance
  let hits = 0;
  let tries = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame({ seed, fog: false });
    assert.equal(rollHappening(s, 0), null, 'no event in turn 1');
    for (let turn = HAPPENINGS.fromTurn; turn < HAPPENINGS.fromTurn + 10; turn++) {
      const t = cloneState(s);
      t.turn = turn;
      tries++;
      if (rollHappening(t, 0)) hits++;
    }
  }
  const rate = hits / tries;
  assert.ok(rate > HAPPENINGS.chance * 0.5 && rate < HAPPENINGS.chance * 1.6, `frequency ${rate}`);
  // an old game (version 10) continues without events
  const old = createGame({ seed: 1 });
  old.version = 10;
  delete old.happenings;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.happenings, false);
});

test('better AI: a threatened empty city gets a garrison', () => {
  const s = createGame({ seed: 3, fog: false, difficulty: 'hard' });
  endTurn(s); // it's the AI's turn and its units have move points
  const city = s.cities.find((c) => c.owner === 1 && c.capital);
  const inCity = unitAt(s, city.q, city.r);
  // empty the city: move the unit to a free neighboring tile
  const out = neighbors(city.q, city.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  inCity.q = out.q; inCity.r = out.r;
  // enemy two tiles from the city
  const spot = Object.values(s.tiles).find((t) => distance(t, city) === 2 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r) && !s.cities.some((c) => c.q === t.q && c.r === t.r));
  s.units.push({ id: 700, type: 'warrior', owner: 0, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const g = assignGarrisons(s, 1);
  assert.ok([...g.values()].some((c) => c.id === city.id), 'the city has an assigned garrison');
  runAITurn(s);
  const holder = unitAt(s, city.q, city.r);
  assert.ok(holder && holder.owner === 1, 'after the AI turn its unit stands in the city');
});

test('better AI: a badly wounded unit retreats instead of attacking', () => {
  const { s, me, foe } = duel(5, 'warrior', 'warrior');
  // AI is player 1 => swap roles: foe belongs to the AI and is nearly dead
  s.current = 1;
  s.difficulty = 'hard';
  foe.hp = 2;
  foe.movesLeft = 2;
  foe.hasAttacked = false;
  me.hp = 10;
  assert.ok(isWounded(foe));
  const before = distance(foe, me);
  runAITurn(s);
  const after = getUnit(s, foe.id);
  assert.ok(after, 'the wounded unit survived the turn');
  assert.equal(me.hp, 10, 'it did not attack suicidally');
  assert.ok(distance(after, me) >= before, 'odstoupila');
});

test('better AI: moves to a good tile and finishes a weakened enemy', () => {
  const { s, me, foe } = duel(5, 'warrior', 'horseman');
  s.current = 1;
  s.difficulty = 'hard';
  // the AI horseman (foe) stands farther away; our warrior is weakened – the AI should ride up and destroy it
  me.hp = 2;
  const far = Object.values(s.tiles).find((t) => distance(t, me) === 3 && isPassable(s, t.q, t.r) && reachableFrom(s, foe, t));
  foe.q = far.q; foe.r = far.r;
  foe.movesLeft = UNIT_TYPES.horseman.move;
  foe.hasAttacked = false;
  assert.ok(planStrike(s, foe));
  assert.equal(getUnit(s, me.id), undefined, 'weakened warrior destroyed');
});

// helper: can tile t be reached (regardless of whose turn it is)
function reachableFrom(s, unit, t) {
  const saved = { q: unit.q, r: unit.r };
  unit.q = t.q; unit.r = t.r;
  const ok = isPassable(s, t.q, t.r) && !s.units.some((u) => u !== unit && u.q === t.q && u.r === t.r);
  unit.q = saved.q; unit.r = saved.r;
  return ok;
}

test('factions: each has its bonuses and the AI gets a different one than the player', () => {
  for (const f of Object.keys(FACTIONS)) {
    const s = createGame({ seed: 10, faction: f });
    assert.equal(s.factions[0], f);
    assert.ok(FACTIONS[s.factions[1]] && s.factions[1] !== f, `AI has a different faction than ${f}`);
  }
  assert.equal(createGame({ seed: 10, faction: 'nesmysl' }).factions[0], 'kingdom');
  assert.equal(createGame({ seed: 10, faction: 'horde', aiFaction: 'forest' }).factions[1], 'forest');

  // Kingdom: +1 gold per city, cheaper walls
  const k = createGame({ seed: 10, faction: 'kingdom', aiFaction: 'horde' });
  const h = createGame({ seed: 10, faction: 'horde', aiFaction: 'kingdom' });
  assert.equal(incomeOf(k, 0), incomeOf(h, 0) + 1);
  assert.ok(buildingCost(k, 0, 'walls') < buildingCost(h, 0, 'walls'));

  // Horde: cheaper and faster horsemen
  const hCap = h.cities.find((c) => c.owner === 0);
  const kCap = k.cities.find((c) => c.owner === 0);
  assert.ok(unitCost(h, hCap, 'horseman') < unitCost(k, kCap, 'horseman'));
  const rider = { type: 'horseman', owner: 0 };
  assert.equal(unitMove(h, rider), UNIT_TYPES.horseman.move + 1);
  assert.equal(unitMove(k, rider), UNIT_TYPES.horseman.move);

  // Forest Folk: forest costs 1 and extra defense in forest
  const fo = createGame({ seed: 10, faction: 'forest', aiFaction: 'kingdom' });
  const forest = Object.values(fo.tiles).find((t) => t.terrain === 'forest' && !t.road);
  const from = neighbors(forest.q, forest.r).map((n) => fo.tiles[key(n.q, n.r)]).find((t) => t && !t.road);
  const elf = { type: 'warrior', owner: 0, q: forest.q, r: forest.r, xp: 0 };
  const man = { ...elf, owner: 1 };
  assert.equal(stepCost(fo, from, forest, elf), 1);
  assert.equal(stepCost(fo, from, forest, man), TERRAIN.forest.cost);
  assert.ok(defenseValue(fo, elf) > defenseValue(fo, man));

  // Horde: loot for capturing a neutral city
  for (const [faction, loot] of [['horde', FACTIONS.horde.captureGold], ['kingdom', 0]]) {
    const g = createGame({ seed: 10, faction, fog: false });
    const city = g.cities.find((c) => c.owner === null);
    const u = g.units.find((x) => x.owner === 0);
    const spot = neighbors(city.q, city.r).find((n) => isPassable(g, n.q, n.r) && !unitAt(g, n.q, n.r));
    u.q = spot.q; u.r = spot.r; u.movesLeft = 9;
    const gold = g.gold[0];
    assert.ok(moveUnit(g, u.id, city.q, city.r));
    assert.equal(g.gold[0], gold + loot, faction);
  }
});

test('factions: an old game has no factions and AI vs AI with factions finishes', () => {
  const old = createGame({ seed: 4 });
  old.version = 7;
  delete old.factions;
  const m = migrateState(old);
  assert.deepEqual(m.factions, [null, null]);
  assert.equal(factionOf(m, 0).name, '—');
  for (const faction of Object.keys(FACTIONS)) {
    const s = createGame({ seed: 21, faction });
    for (let i = 0; i < 120 && s.winner === null; i++) { runAITurn(s); endTurn(s); }
    for (const u of s.units) assert.ok(u.movesLeft <= unitMove(s, u));
  }
});

test('map sizes: all generate connected and a game on them finishes', () => {
  for (const [size, m] of Object.entries(MAP_SIZES)) {
    for (const seed of [1, 2, 3]) {
      const s = createGame({ seed, size });
      assert.equal(s.cols, m.cols);
      assert.equal(s.rows, m.rows);
      assert.equal(Object.keys(s.tiles).length, m.cols * m.rows);
      assert.equal(s.cities.length, m.neutralCities + 2);
      for (const c of s.cities) assert.ok(pathExists(s.tiles, s.cities[0], c), `${size}/${seed}: ${c.name}`);
    }
    const g = createGame({ seed: 5, size });
    for (let i = 0; i < 400 && g.winner === null; i++) { runAITurn(g); endTurn(g); }
    assert.ok(g.winner !== null || g.turn > 150, `${size}: game got stuck`);
  }
  assert.equal(createGame({ seed: 1, size: 'nesmysl' }).cols, 14);
});

test('sounds: every event has a sound and the limiter prevents cacophony', () => {
  assert.equal(soundFor({ type: 'move' }), 'step');
  assert.equal(soundFor({ type: 'attack', killed: true }), 'kill');
  assert.equal(soundFor({ type: 'attack' }), 'hit');
  assert.equal(soundFor({ type: 'attack', promoted: true }), 'promote');
  assert.equal(soundFor({ type: 'capture', owner: 0 }, 0), 'capture');
  assert.equal(soundFor({ type: 'capture', owner: 1 }, 0), 'lose');
  assert.equal(soundFor({ type: 'nic' }), null);
  // all events the game produces have an existing sound
  const s = createGame({ seed: 4, fog: false });
  for (let i = 0; i < 40 && s.winner === null; i++) {
    runAITurn(s);
    for (const ev of drainEvents(s)) {
      if (['levy', 'order'].includes(ev.type)) { assert.equal(soundFor(ev), null, 'the spawn right after it plays'); continue; }
      const name = soundFor(ev);
      assert.ok(name && SOUND_NAMES.includes(name), `event ${ev.type} has no sound`);
    }
    endTurn(s);
  }
  const limit = createLimiter(100);
  assert.ok(limit('hit', 0));
  assert.ok(!limit('hit', 50), 'not the same sound again right away');
  assert.ok(limit('step', 50), 'a different sound is fine');
  assert.ok(limit('hit', 150));
  // Node has no AudioContext – playback must not crash
  const snd = createSound();
  assert.doesNotThrow(() => snd.play('hit'));
});

test('statistics: per-turn history, counters and chart', () => {
  const s = createGame({ seed: 4, fog: false });
  assert.equal(s.history.length, 1);
  assert.equal(s.history[0].turn, 1);
  assert.equal(armyPower(s, 0), s.history[0].power[0]);
  for (let i = 0; i < 400 && s.winner === null; i++) { runAITurn(s); endTurn(s); }
  assert.ok(s.winner !== null);
  const turns = s.history.map((e) => e.turn);
  assert.deepEqual(turns, [...new Set(turns)], 'each turn only once');
  assert.equal(turns[turns.length - 1], s.turn, 'the last record is from game over');
  assert.equal(s.history[s.history.length - 1].cities[1 - s.winner], 0, 'the loser has no cities');
  const total = s.stats.kills[0] + s.stats.kills[1];
  assert.equal(total, s.stats.losses[0] + s.stats.losses[1], 'what one destroyed, the other lost');
  assert.ok(total > 0 && s.stats.captures[s.winner] > 0);
  const svg = chartSvg(s.history);
  assert.equal((svg.match(/<polyline/g) || []).length, 2);
  assert.ok(!svg.includes('NaN'));
  assert.ok(!chartSvg([s.history[0]]).includes('NaN'), 'chart with a single point');
  assert.ok(!chartSvg([]).includes('NaN'), 'empty chart');
  assert.equal(summaryRows(s).length, 4);
  // the state stays JSON and an old game gets empty statistics
  assert.deepEqual(JSON.parse(JSON.stringify(s)).stats, s.stats);
  const old = createGame({ seed: 4 });
  old.version = 8;
  delete old.history;
  delete old.stats;
  const m = migrateState(old);
  assert.deepEqual(m.history, []);
  assert.deepEqual(m.stats.kills, [0, 0]);
});

test('chronicle: the player does not see enemy actions in fog, but sees own and visible ones', () => {
  const s = createGame({ seed: 7 });
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.ok(!visibleTiles(s, 0).has(key(aiCap.q, aiCap.r)), 'the enemy capital is in fog at the start');
  // the AI recruits and builds in fog
  s.current = 1;
  s.gold[1] = 200;
  const g = unitAt(s, aiCap.q, aiCap.r);
  if (g) s.units = s.units.filter((u) => u !== g);
  assert.ok(buyUnit(s, aiCap.id, 'warrior'));
  assert.ok(build(s, aiCap.id, 'market'));
  const mine = logFor(s, 1).slice(-2);
  assert.ok(mine.every((l) => !l.hidden), 'the AI sees its own actions');
  const hidden = logFor(s, 0);
  const last = hidden[hidden.length - 1];
  assert.ok(last.hidden, 'the player does not see actions in fog');
  assert.equal(last.count, 2, 'consecutive hidden actions merge into one line');
  assert.ok(!hidden.some((l) => l.msg.includes('recruited')));
  // a fight where the player is attacked is always visible (even if the attacker is in fog and the defender dies)
  const victim = s.units.find((u) => u.owner === 0);
  const spot = neighbors(victim.q, victim.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  const archer = { id: 999, type: 'archer', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: false, xp: 0 };
  s.units.push(archer);
  victim.hp = 1;
  assert.ok(attack(s, archer.id, victim.id));
  const after = logFor(s, 0);
  assert.ok(after[after.length - 1].msg.includes('destroyed'), 'the player sees the loss of their own unit');
  // non-public entries go into JSON and everything is revealed after game over
  const copy = JSON.parse(JSON.stringify(s));
  copy.winner = 1;
  assert.ok(logFor(copy, 0).every((l) => !l.hidden));
  // without fog nothing is hidden
  const open = createGame({ seed: 7, fog: false });
  open.current = 1;
  open.gold[1] = 200;
  const cap2 = open.cities.find((c) => c.owner === 1 && c.capital);
  build(open, cap2.id, 'market');
  assert.ok(logFor(open, 0).every((l) => !l.hidden));
  // an old game (version 11) loads and its entries stay public
  const old = createGame({ seed: 3 });
  old.version = 11;
  old.log = [{ turn: 1, msg: 'AI: something' }];
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(logFor(m, 0)[0].msg, 'AI: something');
});

test('undo move: only a move that revealed nothing', () => {
  // tries a move and returns whether it can be undone (the pre-move state stays untouched)
  const tryMove = (s, unit, q, r) => {
    const before = cloneState(s);
    assert.ok(moveUnit(s, unit.id, q, r));
    const ok = isUndoableMove(before, s, s.events, 0);
    drainEvents(s);
    return { ok, before };
  };
  const s = createGame({ seed: 21 });
  const u = s.units.find((x) => x.owner === 0 && x.type === 'warrior');
  const explored = exploredTiles(s, 0);
  const dests = [...reachable(s, u).keys()].map((k) => s.tiles[k]);
  let safe = null;
  let revealing = null;
  for (const t of dests) {
    const trial = cloneState(s);
    const tu = getUnit(trial, u.id);
    const { ok } = tryMove(trial, tu, t.q, t.r);
    const grew = exploredTiles(trial, 0).size > explored.size;
    if (grew) assert.equal(ok, false, 'a move that explores a new tile cannot be undone');
    if (ok && !safe) safe = t;
    if (grew && !revealing) revealing = t;
  }
  assert.ok(safe, 'at least one move inside explored territory can be undone');
  assert.ok(revealing, 'at least one move reveals a new tile');
  const orig = JSON.parse(JSON.stringify(s));
  const { ok, before } = tryMove(s, u, safe.q, safe.r);
  assert.ok(ok);
  assert.deepEqual(JSON.parse(JSON.stringify(before)), orig, 'the pre-move state can be restored unchanged');

  // a newly visible enemy (even on an already explored tile) locks the move
  const e = createGame({ seed: 21 });
  e.explored[0] = Object.keys(e.tiles).sort();
  const eu = e.units.find((x) => x.owner === 0 && x.type === 'warrior');
  const vis0 = visibleTiles(e, 0);
  let spot = null;
  for (const k of reachable(e, eu).keys()) {
    const t = e.tiles[k];
    const trial = cloneState(e);
    getUnit(trial, eu.id).q = t.q;
    getUnit(trial, eu.id).r = t.r;
    const extra = [...visibleTiles(trial, 0)].find((v) => !vis0.has(v) && isPassable(e, e.tiles[v].q, e.tiles[v].r)
      && !unitAt(e, e.tiles[v].q, e.tiles[v].r) && !e.cities.some((c) => c.q === e.tiles[v].q && c.r === e.tiles[v].r));
    if (extra) { spot = { dest: t, enemy: e.tiles[extra] }; break; }
  }
  assert.ok(spot);
  const clean = cloneState(e);
  assert.equal(tryMove(clean, getUnit(clean, eu.id), spot.dest.q, spot.dest.r).ok, true, 'without an enemy it can be undone');
  e.units.push({ id: 900, type: 'warrior', owner: 1, q: spot.enemy.q, r: spot.enemy.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  assert.equal(tryMove(e, eu, spot.dest.q, spot.dest.r).ok, false, 'a revealed enemy locks the move');

  // capturing a city cannot be undone
  const c = createGame({ seed: 21, fog: false });
  const city = c.cities.find((x) => x.owner === null);
  const cu = c.units.find((x) => x.owner === 0);
  const near = neighbors(city.q, city.r).find((n) => isPassable(c, n.q, n.r) && !unitAt(c, n.q, n.r));
  cu.q = near.q;
  cu.r = near.r;
  cu.movesLeft = 5;
  assert.equal(tryMove(c, cu, city.q, city.r).ok, false);
  // an action other than a move (attack) cannot be undone
  const p = duel(4);
  const pb = cloneState(p.s);
  assert.ok(attack(p.s, p.me.id, p.foe.id));
  assert.equal(isUndoableMove(pb, p.s, p.s.events, 0), false);
});

test('fortify: +defense until the unit moves or attacks, Tab skips it', () => {
  const { s, me, foe } = duel(6);
  const base = defenseValue(s, me, foe);
  const before = previewAttack(s, foe, me).damage;
  assert.ok(canFortify(s, me));
  assert.ok(fortify(s, me.id));
  assert.equal(me.movesLeft, 0);
  assert.ok(me.hasAttacked, 'fortifying ends the unit\'s turn');
  assert.ok(!fortify(s, me.id), 'cannot fortify twice');
  assert.ok(Math.abs(defenseValue(s, me, foe) - base * (1 + FORTIFY.defBonus)) < 1e-9);
  assert.ok(previewAttack(s, foe, me).damage <= before);
  assert.deepEqual(drainEvents(s).map((e) => e.type), ['fortify']);
  // the fortification lasts into the next turns
  endTurn(s);
  endTurn(s);
  assert.ok(me.fortified);
  assert.equal(nextActiveUnit(s, 0, null)?.id === me.id, false, 'Tab skips fortified units');
  // moving breaks it
  const to = [...reachable(s, me).keys()][0].split(',').map(Number);
  assert.ok(moveUnit(s, me.id, to[0], to[1]));
  assert.ok(!me.fortified);
  assert.ok(!canFortify(s, me), 'a unit that moved this turn cannot fortify');
  // attacking breaks it too (and the attacker does not keep the bonus for the counter)
  const d2 = duel(6);
  d2.me.fortified = true;
  assert.ok(attack(d2.s, d2.me.id, d2.foe.id));
  assert.ok(!d2.me.fortified);
  // only the current player's units; replaying the event sets the flag
  const d3 = duel(6);
  assert.ok(!canFortify(d3.s, d3.foe));
  const copy = cloneState(d3.s);
  fortify(d3.s, d3.me.id);
  for (const ev of drainEvents(d3.s)) applyEvent(copy, ev);
  assert.ok(getUnit(copy, d3.me.id).fortified);
  // JSON round-trip and migration
  assert.ok(JSON.parse(JSON.stringify(d3.s)).units.find((u) => u.id === d3.me.id).fortified);
  const old = createGame({ seed: 2 });
  old.version = 12;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('fortify: an AI garrison with nothing to attack digs in', () => {
  const s = createGame({ seed: 11, fog: false });
  const cap = s.cities.find((c) => c.owner === 1 && c.capital);
  s.units = s.units.filter((u) => u.owner !== 1 || (u.q === cap.q && u.r === cap.r));
  if (!unitAt(s, cap.q, cap.r)) s.units.push({ id: 500, type: 'warrior', owner: 1, q: cap.q, r: cap.r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 });
  const g = unitAt(s, cap.q, cap.r);
  // an enemy two tiles away triggers the garrison but is out of reach of an attack
  const far = Object.values(s.tiles).find((t) => distance(t, cap) === 2 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  s.units.push({ id: 501, type: 'warrior', owner: 0, q: far.q, r: far.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  s.current = 1;
  g.movesLeft = 2; g.hasAttacked = false; g.moved = false;
  runAITurn(s);
  const after = getUnit(s, g.id);
  assert.ok(after && after.q === cap.q && after.r === cap.r);
  assert.ok(after.fortified, 'the garrison fortified');
});

test('active units: who can still act (end-turn reminder and Tab)', () => {
  const { s, me } = duel(9);
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [me.id]);
  me.movesLeft = 0;
  assert.equal(activeUnits(s, 0).length, 1, 'an attack is still possible');
  me.hasAttacked = true;
  assert.equal(activeUnits(s, 0).length, 0);
  assert.equal(nextActiveUnit(s, 0), null);
  me.hasAttacked = false;
  me.movesLeft = 2;
  me.fortified = true;
  assert.equal(activeUnits(s, 0).length, 0, 'fortified units are not nagged about');
  assert.equal(activeUnits(s, 1).length, 0, 'not the AI\'s turn: its units have no moves');
});

test('territory: nearest city within the radius, no water, resting heals more', () => {
  for (const size of ['small', 'medium', 'large']) {
    const s = createGame({ seed: 13, size });
    const terr = territoryMap(s);
    for (const [k, id] of terr) {
      const t = s.tiles[k];
      assert.notEqual(t.terrain, 'water');
      const c = s.cities.find((x) => x.id === id);
      const d = distance(t, c);
      assert.ok(d <= TERRITORY.radius);
      for (const o of s.cities) assert.ok(distance(t, o) > d || (distance(t, o) === d && o.id >= id), 'nearest city wins');
    }
    for (const c of s.cities) assert.equal(terr.get(key(c.q, c.r)), c.id, 'a city tile belongs to its city');
    for (const t of Object.values(s.tiles)) {
      const inside = s.cities.some((c) => distance(t, c) <= TERRITORY.radius) && t.terrain !== 'water';
      assert.equal(terr.has(key(t.q, t.r)), inside);
    }
  }
  // owner follows the city; healing of a resting unit
  const s = createGame({ seed: 13, fog: false });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const near = Object.values(s.tiles).find((t) => distance(t, cap) === 1 && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  assert.equal(territoryOwner(s, near.q, near.r), 0);
  const outside = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && territoryOwner(s, t.q, t.r) === undefined && !unitAt(s, t.q, t.r));
  s.units = [];
  const a = { id: 1, type: 'warrior', owner: 0, q: near.q, r: near.r, hp: 4, movesLeft: 2, hasAttacked: false, xp: 0, moved: false };
  const b = { id: 2, type: 'warrior', owner: 0, q: outside.q, r: outside.r, hp: 4, movesLeft: 2, hasAttacked: false, xp: 0, moved: false };
  s.units.push(a, b);
  endTurn(s);
  assert.equal(a.hp, 4 + TERRITORY.healIdle);
  assert.equal(b.hp, 4 + ECONOMY.healIdle);
  const neutral = s.cities.find((c) => c.owner === null);
  assert.equal(territoryOwner(s, neutral.q, neutral.r), null);
  neutral.owner = 1;
  assert.equal(territoryOwner(s, neutral.q, neutral.r), 1);
});

test('move orders: a far target is walked over several turns', () => {
  const s = createGame({ seed: 31, fog: false });
  s.units = s.units.filter((u) => u.owner === 0);
  const u = s.units.find((x) => x.type === 'warrior');
  // the farthest passable free tile with a route
  let target = null;
  for (const t of Object.values(s.tiles)) {
    if (!isPassable(s, t.q, t.r) || unitAt(s, t.q, t.r) || s.cities.some((c) => c.q === t.q && c.r === t.r)) continue;
    const r = planRoute(s, u, t.q, t.r);
    if (r && (!target || r.turns > target.route.turns)) target = { t, route: r };
  }
  assert.ok(target && target.route.turns >= 3, 'a target at least 3 turns away');
  const { path } = target.route;
  for (let i = 1; i < path.length; i++) assert.equal(distance(path[i - 1], path[i]), 1);
  assert.equal(setOrder(s, u.id, target.t.q, target.t.r), 'moved');
  assert.ok(u.goto, 'the order stays on the unit');
  assert.equal(u.movesLeft, 0, 'it walked as far as it could this turn');
  let turns = 1;
  let result = 'moved';
  while (result === 'moved' && turns < 20) {
    endTurn(s); endTurn(s); // AI does nothing
    result = runOrders(s, 0)[0].result;
    turns++;
  }
  assert.equal(result, 'arrived');
  assert.equal(turns, target.route.turns, 'the turn estimate was right');
  assert.ok(u.q === target.t.q && u.r === target.t.r && !u.goto);
  assert.equal(runOrders(s, 0).length, 0);
  assert.ok(JSON.parse(JSON.stringify(s)));
});

test('move orders: interrupted by an enemy, cancelled by manual actions, no route through the unknown', () => {
  const base = createGame({ seed: 31, fog: false });
  base.units = base.units.filter((x) => x.owner === 0);
  const pick = (s) => {
    const u = s.units.find((x) => x.type === 'warrior');
    const t = Object.values(s.tiles).find((x) => {
      const r = isPassable(s, x.q, x.r) && !unitAt(s, x.q, x.r) && planRoute(s, u, x.q, x.r);
      return r && r.turns >= 3;
    });
    return { u, t };
  };
  // an enemy comes into sight → the order stops at the start of the turn without moving
  let s = cloneState(base);
  let { u, t } = pick(s);
  setOrder(s, u.id, t.q, t.r);
  endTurn(s); endTurn(s);
  const spot = neighbors(u.q, u.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const at = { q: u.q, r: u.r };
  assert.equal(runOrders(s, 0)[0].result, 'interrupted');
  assert.ok(!u.goto && u.q === at.q && u.r === at.r);
  // a manual move, an attack or fortify cancels the order; cancelOrder too
  s = cloneState(base);
  ({ u, t } = pick(s));
  setOrder(s, u.id, t.q, t.r);
  endTurn(s); endTurn(s);
  const [k] = reachable(s, u).keys();
  const [mq, mr] = k.split(',').map(Number);
  moveUnit(s, u.id, mq, mr);
  assert.ok(!u.goto);
  setOrder(s, u.id, t.q, t.r);
  cancelOrder(s, u.id);
  assert.ok(!u.goto);
  // with fog: an unexplored tile can't be a target, the route only uses explored tiles
  const f = createGame({ seed: 31 });
  const fu = f.units.find((x) => x.owner === 0);
  const known = exploredTiles(f, 0);
  const unknown = Object.values(f.tiles).find((x) => !known.has(key(x.q, x.r)) && isPassable(f, x.q, x.r));
  assert.equal(planRoute(f, fu, unknown.q, unknown.r), null);
  assert.equal(setOrder(f, fu.id, unknown.q, unknown.r), null);
  for (const x of Object.values(f.tiles)) {
    const r = known.has(key(x.q, x.r)) && planRoute(f, fu, x.q, x.r);
    if (r) assert.ok(r.path.every((p) => known.has(key(p.q, p.r))));
  }
  // migration
  const old = createGame({ seed: 2 });
  old.version = 13;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('follow: a unit keeps next to its leader, catches up after its moves and each turn, ends on sightings and loss', () => {
  const base = createGame({ seed: 31, fog: false });
  base.units = base.units.filter((x) => x.owner === 0);
  const fresh = () => {
    const s = cloneState(base);
    const lead = s.units.find((x) => x.type === 'warrior');
    const tail = s.units.find((x) => x.type === 'archer');
    return { s, lead, tail };
  };
  // a far target for the leader: two turns away, not a city
  const far = (s, u) => Object.values(s.tiles).find((x) => !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && isPassable(s, x.q, x.r)
    && planRoute(s, u, x.q, x.r) && planRoute(s, u, x.q, x.r).turns === 3);
  let { s, lead, tail } = fresh();
  assert.equal(distance(lead, tail), 1);
  assert.equal(followProblem(s, tail, lead), '');
  assert.equal(setFollow(s, tail.id, lead.id), 'with', 'already next to it: stays put');
  assert.equal(followingId(tail), lead.id);
  assert.deepEqual(followersOf(s, lead).map((u) => u.id), [tail.id]);
  assert.equal(unitStatus(s, tail), 'follow');
  assert.ok(!activeUnits(s, 0).includes(tail), 'Tab skips a follower');
  assert.equal(unitSummary(s, tail).following, lead.id);
  assert.equal(unitSummary(s, tail).marching, false);
  drainEvents(s);
  // the leader moves → the follower rides along at once, and the move stays undoable
  const before = cloneState(s);
  const [k] = [...reachable(s, lead).entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0])
    .filter((kk) => { const [q, r] = kk.split(',').map(Number); return !cityAt(s, q, r); });
  const [mq, mr] = k.split(',').map(Number);
  moveUnit(s, lead.id, mq, mr);
  const rode = moveFollowers(s, lead.id);
  assert.deepEqual(rode.map((o) => o.result), ['moved']);
  assert.ok(distance(tail, lead) <= 1, 'caught up');
  assert.equal(followingId(tail), lead.id, 'still following after its own move');
  assert.ok(state_events_ok(s.events, tail.id));
  assert.ok(isUndoableMove(before, s, s.events, 0), 'a move with its column riding along can be undone');
  // a long march: the leader walks on its order, the follower comes after at the start of each turn
  ({ s, lead, tail } = fresh());
  setFollow(s, tail.id, lead.id);
  const t = far(s, lead);
  setOrder(s, lead.id, t.q, t.r);
  moveFollowers(s, lead.id);
  for (let i = 0; i < 4; i++) {
    endTurn(s); endTurn(s);
    const out = runOrders(s, 0);
    assert.equal(out[out.length - 1].unitId, tail.id, 'followers go after the other orders');
    assert.equal(out[out.length - 1].follow, true);
    assert.ok(distance(tail, lead) <= 2, 'the follower keeps up');
  }
  assert.ok(lead.q === t.q && lead.r === t.r);
  assert.ok(distance(tail, lead) <= 1);
  assert.equal(followingId(tail), lead.id);
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a follow order survives a save');
  // an enemy in sight at the start of a turn ends it where the follower stands
  ({ s, lead, tail } = fresh());
  setFollow(s, tail.id, lead.id);
  endTurn(s); endTurn(s);
  const spot = neighbors(tail.q, tail.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const at = { q: tail.q, r: tail.r };
  assert.deepEqual(runOrders(s, 0).find((o) => o.unitId === tail.id), { unitId: tail.id, result: 'interrupted', follow: true });
  assert.ok(followingId(tail) === null && tail.q === at.q && tail.r === at.r);
  // the leader falls → 'lost'
  ({ s, lead, tail } = fresh());
  setFollow(s, tail.id, lead.id);
  s.units = s.units.filter((x) => x.id !== lead.id);
  assert.equal(followLeader(s, tail), 'lost');
  assert.equal(tail.goto, undefined);
  // a manual move, fortify or cancelOrder ends it; a fortified or watching unit leaves its post when told
  ({ s, lead, tail } = fresh());
  tail.fortified = true;
  setFollow(s, tail.id, lead.id);
  assert.ok(!tail.fortified);
  const [tk] = reachable(s, tail).keys();
  const [tq, tr] = tk.split(',').map(Number);
  moveUnit(s, tail.id, tq, tr);
  assert.equal(followingId(tail), null);
  setFollow(s, tail.id, lead.id);
  cancelOrder(s, tail.id);
  assert.equal(followingId(tail), null);
  // refusals: itself, an enemy, a follower can't lead, a leader can't follow, the column is full, not now
  ({ s, lead, tail } = fresh());
  assert.equal(followProblem(s, tail, tail), 'a unit can\'t follow itself');
  const foe = { id: 701, type: 'warrior', owner: 1, q: 5, r: 0, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(foe);
  assert.equal(followProblem(s, tail, foe), 'pick a unit of yours to follow');
  assert.equal(followProblem(s, tail, null), 'pick a unit of yours to follow');
  setFollow(s, tail.id, lead.id);
  const third = spawnUnit(s, 'warrior', 0, at.q, at.r);
  const extra = third || s.units[s.units.length - 1];
  assert.equal(followProblem(s, extra, tail), 'that unit follows another one itself');
  assert.equal(followProblem(s, lead, extra), 'other units follow this one – it leads its column');
  for (let i = 0; i < FOLLOW.maxFollowers - 1; i++) s.units.push({ id: 710 + i, type: 'warrior', owner: 0, q: 0, r: 0, hp: 10, movesLeft: 0, hasAttacked: false, xp: 0, goto: { q: lead.q, r: lead.r, follow: lead.id } });
  assert.match(followProblem(s, extra, lead), new RegExp(`at most ${FOLLOW.maxFollowers}`));
  const s2 = cloneState(s);
  s2.current = 1;
  assert.equal(followProblem(s2, getUnit(s2, extra.id), getUnit(s2, lead.id)), 'not now');
  // a follower never heads for a foreign city next to its leader
  ({ s, lead, tail } = fresh());
  const city = s.cities.find((c) => c.owner !== 0);
  const nextTo = neighbors(city.q, city.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  lead.q = nextTo.q; lead.r = nextTo.r;
  const es = escortSpot(s, tail, lead);
  assert.ok(es && !(es.q === city.q && es.r === city.r));
  // picking the leader on the map
  ({ s, lead, tail } = fresh());
  assert.deepEqual(decideTap(s, { selectedId: tail.id, followUnitId: tail.id, confirm: true }, lead.q, lead.r), { type: 'follow', unitId: tail.id, leaderId: lead.id });
  assert.deepEqual(decideTap(s, { selectedId: tail.id, followUnitId: tail.id }, tail.q, tail.r), { type: 'followCancel', reason: 'a unit can\'t follow itself' });
  assert.deepEqual(decideTap(s, { selectedId: tail.id, followUnitId: tail.id }, 5, 5).type, 'followCancel');
  // save validation and migration
  const bad = JSON.parse(JSON.stringify(base));
  bad.units[0].goto = { q: 1, r: 1, follow: 'x' };
  assert.match(stateProblem(bad), /bad move order/);
  bad.units[0].goto = { q: 1, r: 1, follow: bad.units[0].id };
  assert.match(stateProblem(bad), /bad move order/);
  const old = createGame({ seed: 2 });
  old.version = 46;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

// every follower move event carries the leader it rode along with
function state_events_ok(events, followerId) {
  const mine = events.filter((e) => e.type === 'move' && e.unitId === followerId);
  return mine.length > 0 && mine.every((e) => e.follow !== undefined);
}

test('patrol: a unit walks between two posts for ever, Tab skips it, enemies and manual actions end it', () => {
  const base = createGame({ seed: 31, fog: false });
  base.units = base.units.filter((x) => x.owner === 0);
  const pick = (s) => {
    const u = s.units.find((x) => x.type === 'warrior');
    const t = Object.values(s.tiles).find((x) => !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && isPassable(s, x.q, x.r)
      && planRoute(s, u, x.q, x.r) && planRoute(s, u, x.q, x.r).turns === 2);
    return { u, t };
  };
  let s = cloneState(base);
  let { u, t } = pick(s);
  const home = { q: u.q, r: u.r };
  assert.equal(patrolProblem(s, u, t.q, t.r), '');
  assert.equal(setPatrol(s, u.id, t.q, t.r), 'moved');
  assert.deepEqual(u.goto, { q: t.q, r: t.r, patrol: home });
  assert.ok(onPatrol(u));
  assert.equal(unitStatus(s, u), 'patrol');
  assert.ok(!activeUnits(s, 0).includes(u), 'Tab and the end-turn reminder skip a patrolling unit');
  assert.notEqual(nextActiveUnit(s, 0)?.id, u.id);
  assert.equal(unitSummary(s, u).patrol, true);
  assert.equal(unitSummary(s, u).marching, false);
  // out to the far post, turn round, back home, turn round again
  const results = [];
  for (let i = 0; i < 4; i++) {
    endTurn(s); endTurn(s);
    const out = runOrders(s, 0);
    assert.equal(out.length, 1);
    assert.equal(out[0].patrol, true);
    results.push(out[0].result);
  }
  assert.deepEqual(results, ['turned', 'moved', 'turned', 'moved']);
  assert.ok(onPatrol(u), 'the patrol goes on');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a patrol survives a save');
  // after turning at home it heads for the far post again
  s = cloneState(base);
  ({ u, t } = pick(s));
  setPatrol(s, u.id, t.q, t.r);
  endTurn(s); endTurn(s);
  assert.equal(runOrders(s, 0)[0].result, 'turned');
  assert.ok(u.q === t.q && u.r === t.r);
  assert.deepEqual(u.goto, { q: home.q, r: home.r, patrol: { q: t.q, r: t.r } });
  // an own unit standing on the far post makes the patrol turn round there instead of giving up
  s = cloneState(base);
  ({ u, t } = pick(s));
  setPatrol(s, u.id, t.q, t.r);
  s.units.push({ id: 800, type: 'warrior', owner: 0, q: t.q, r: t.r, hp: 10, movesLeft: 0, hasAttacked: false, xp: 0, sentry: 'watch' });
  endTurn(s); endTurn(s);
  const r1 = runOrders(s, 0).find((o) => o.unitId === u.id);
  assert.notEqual(r1.result, 'blocked');
  assert.ok(onPatrol(u) && !(u.q === t.q && u.r === t.r), 'it turned round short of the taken post and patrols on');
  assert.ok(distance(u, home) < distance(u, t), 'back towards home');
  // an enemy in sight ends the patrol where the unit stands
  s = cloneState(base);
  ({ u, t } = pick(s));
  setPatrol(s, u.id, t.q, t.r);
  endTurn(s); endTurn(s);
  const spot = neighbors(u.q, u.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const at = { q: u.q, r: u.r };
  assert.deepEqual(runOrders(s, 0)[0], { unitId: u.id, result: 'interrupted', patrol: true });
  assert.ok(!u.goto && u.q === at.q && u.r === at.r);
  // a manual move or cancelOrder ends it; a fortified or watching unit leaves its post when sent
  s = cloneState(base);
  ({ u, t } = pick(s));
  u.fortified = true;
  u.sentry = 'watch';
  setPatrol(s, u.id, t.q, t.r);
  assert.ok(!u.fortified && !u.sentry);
  endTurn(s); endTurn(s);
  const [k] = reachable(s, u).keys();
  const [mq, mr] = k.split(',').map(Number);
  moveUnit(s, u.id, mq, mr);
  assert.ok(!u.goto);
  ({ t } = pick(s));
  if (t && !patrolProblem(s, u, t.q, t.r)) { setPatrol(s, u.id, t.q, t.r); cancelOrder(s, u.id); assert.ok(!u.goto); }
  // refusals
  s = cloneState(base);
  u = s.units.find((x) => x.type === 'warrior');
  const near = neighbors(u.q, u.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  assert.match(patrolProblem(s, u, near.q, near.r), new RegExp(`at least ${PATROL.minDistance} tiles`));
  assert.equal(setPatrol(s, u.id, near.q, near.r), null);
  const foreign = s.cities.find((c) => c.owner !== 0);
  assert.equal(patrolProblem(s, u, foreign.q, foreign.r), 'a patrol doesn\'t enter foreign cities');
  assert.equal(patrolProblem(s, u, 99, 99), 'off the map');
  const s2 = cloneState(s);
  s2.current = 1;
  assert.equal(patrolProblem(s2, s2.units.find((x) => x.id === u.id), t.q, t.r), 'not now');
  // with fog only known land can be a post
  const f = createGame({ seed: 31 });
  const fu = f.units.find((x) => x.owner === 0);
  const known = exploredTiles(f, 0);
  const unknown = Object.values(f.tiles).find((x) => !known.has(key(x.q, x.r)) && isPassable(f, x.q, x.r));
  assert.equal(patrolProblem(f, fu, unknown.q, unknown.r), 'no known way there');
  // picking the far end on the map: a good tile patrols, anything else leaves the picking with the reason
  s = cloneState(base);
  ({ u, t } = pick(s));
  assert.deepEqual(decideTap(s, { selectedId: u.id, patrolUnitId: u.id, confirm: true }, t.q, t.r), { type: 'patrol', unitId: u.id, q: t.q, r: t.r });
  assert.deepEqual(decideTap(s, { selectedId: u.id, patrolUnitId: u.id }, near.q, near.r),
    { type: 'patrolCancel', reason: patrolProblem(s, u, near.q, near.r) });
  // save validation and migration
  const bad = JSON.parse(JSON.stringify(base));
  bad.units[0].goto = { q: 1, r: 1, patrol: { q: 'x', r: 0 } };
  assert.match(stateProblem(bad), /bad move order/);
  const old = createGame({ seed: 2 });
  old.version = 45;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('move orders: a tap on a far known tile gives an order (touch needs confirmation)', () => {
  const s = createGame({ seed: 31, fog: false });
  const u = s.units.find((x) => x.owner === 0 && x.type === 'warrior');
  const reach = reachable(s, u);
  const far = Object.values(s.tiles).find((t) => !reach.has(key(t.q, t.r)) && !unitAt(s, t.q, t.r)
    && !s.cities.some((c) => c.q === t.q && c.r === t.r) && planRoute(s, u, t.q, t.r));
  assert.deepEqual(decideTap(s, { selectedId: u.id }, far.q, far.r), { type: 'goto', unitId: u.id, q: far.q, r: far.r });
  const first = decideTap(s, { selectedId: u.id, confirm: true }, far.q, far.r);
  assert.equal(first.kind, 'goto');
  assert.equal(decideTap(s, { selectedId: u.id, confirm: true, pending: { q: far.q, r: far.r } }, far.q, far.r).type, 'goto');
  // a far own city is still selected, a foreign one can be marched to
  s.units = s.units.filter((x) => x.owner !== 1);
  const enemyCap = s.cities.find((c) => c.owner === 1);
  if (!reach.has(key(enemyCap.q, enemyCap.r))) assert.equal(decideTap(s, { selectedId: u.id }, enemyCap.q, enemyCap.r).type, 'goto');
  const myCity = s.cities.find((c) => c.owner === 0);
  if (myCity.q !== u.q || myCity.r !== u.r) assert.notEqual(decideTap(s, { selectedId: u.id }, myCity.q, myCity.r).type, 'goto');
});

test('new buildings: watchtower, infirmary, temple, academy', () => {
  const s = createGame({ seed: 17 });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.gold[0] = 500;
  s.units = s.units.filter((u) => u.owner !== 0);
  // watchtower: the city sees farther
  const seenBefore = visibleTiles(s, 0).size;
  assert.ok(build(s, cap.id, 'watchtower'));
  assert.equal(citySight(cap), 4);
  assert.ok(visibleTiles(s, 0).size > seenBefore);
  // temple: +1 gold, revolt suppressed even without a garrison
  const income = cityIncome(cap, s);
  assert.ok(build(s, cap.id, 'temple'));
  assert.equal(cityIncome(cap, s), income + BUILDING_EFFECTS.templeIncome);
  const city = s.cities.find((c) => c.owner === null);
  city.owner = 0;
  city.buildings = ['temple'];
  const goldBefore = s.gold[0];
  const rev = applyHappening(s, 0, 'revolt', city);
  assert.ok(rev.suppressed && rev.reason === 'temple');
  assert.equal(s.gold[0], goldBefore);
  // infirmary: more healing, plague contained
  assert.ok(build(s, cap.id, 'infirmary'));
  assert.equal(cityHeal(cap), ECONOMY.healInCity + BUILDING_EFFECTS.infirmaryHeal);
  assert.equal(cityInfo(s, cap).heal, cityHeal(cap));
  const w = { id: 900, type: 'warrior', owner: 0, q: cap.q, r: cap.r, hp: 2, movesLeft: 2, hasAttacked: false, xp: 0, moved: true };
  s.units.push(w);
  const plague = applyHappening(s, 0, 'plague', cap);
  assert.ok(plague.suppressed && plague.reason === 'infirmary' && plague.hits.length === 0);
  assert.equal(w.hp, 2);
  endTurn(s);
  assert.equal(w.hp, 2 + cityHeal(cap));
  endTurn(s);
  // academy: recruits start as Veterans (and the replayed spawn event agrees)
  s.units = s.units.filter((u) => u.id !== w.id);
  assert.ok(build(s, cap.id, 'academy'));
  drainEvents(s);
  const copy = cloneState(s);
  assert.ok(buyUnit(s, cap.id, 'archer'));
  const a = unitAt(s, cap.q, cap.r);
  assert.equal(a.xp, BUILDING_EFFECTS.academyXp);
  assert.equal(rankOf(a), 1);
  for (const ev of drainEvents(s)) applyEvent(copy, ev);
  assert.equal(unitAt(copy, cap.q, cap.r).xp, a.xp);
  // a city without an academy recruits Recruits
  const other = s.cities.find((c) => c.owner === 0 && !c.capital);
  other.buildings = [];
  assert.ok(buyUnit(s, other.id, 'warrior'));
  assert.equal(unitAt(s, other.q, other.r).xp, 0);
});

test('resources: placed fairly in territories, add income and cheaper horsemen', () => {
  for (const size of ['small', 'medium', 'large']) {
    for (const seed of [1, 5, 9, 33]) {
      const s = createGame({ seed, size });
      const res = Object.values(s.tiles).filter((t) => t.resource);
      for (const t of res) {
        assert.ok(RESOURCES[t.resource]);
        assert.ok(isPassable(s, t.q, t.r));
        assert.ok(!s.cities.some((c) => c.q === t.q && c.r === t.r));
        assert.notEqual(territoryOwner(s, t.q, t.r), undefined, 'every resource lies in some territory');
      }
      // both capitals get exactly one of each
      for (const cap of s.cities.filter((c) => c.capital)) {
        const kinds = cityResources(s, cap).map((t) => t.resource).sort();
        assert.deepEqual(kinds, ['gold', 'horses'], `${size}/${seed}`);
      }
      // deterministic for a given seed
      assert.deepEqual(createGame({ seed, size }).tiles, s.tiles);
    }
  }
  const s = createGame({ seed: 5 });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const withMine = cityIncome(cap, s);
  const mine = cityResources(s, cap).find((t) => t.resource === 'gold');
  delete mine.resource;
  assert.equal(cityIncome(cap, s), withMine - RESOURCES.gold.income);
  const pasture = cityResources(s, cap).find((t) => t.resource === 'horses');
  const cheap = unitCost(s, cap, 'horseman');
  assert.equal(unitCost(s, cap, 'warrior'), UNIT_TYPES.warrior.cost, 'only horsemen get cheaper');
  delete pasture.resource;
  assert.equal(unitCost(s, cap, 'horseman'), cheap + RESOURCES.horses.discount.horseman);
  const old = createGame({ seed: 2 });
  old.version = 14;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('unit summary for the tooltip: effective stats and reasons', () => {
  const { s, me } = duel(6);
  const a = unitSummary(s, me);
  assert.equal(a.name, UNIT_TYPES[me.type].name);
  assert.equal(a.hp, me.hp);
  assert.equal(a.defense, Math.round(defenseValue(s, me) * 10) / 10);
  assert.deepEqual(a.notes, [], 'plains, no city');
  me.fortified = true;
  me.xp = RANKS[1].xp;
  const b = unitSummary(s, me);
  assert.ok(b.fortified && b.notes.includes('fortified'));
  assert.equal(b.rank, RANKS[1].name);
  assert.ok(b.defense > a.defense && b.attack > a.attack);
  // in an own city with walls
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  cap.buildings = ['walls'];
  me.q = cap.q; me.r = cap.r;
  assert.ok(unitSummary(s, me).notes.includes('city with walls'));
});

test('keyboard shortcuts: one table for keys and the overlay', () => {
  assert.deepEqual(keyAction('Tab'), { type: 'nextUnit' });
  assert.deepEqual(keyAction('Enter'), { type: 'endTurn', force: false });
  assert.deepEqual(keyAction('Enter', true), { type: 'endTurn', force: true });
  assert.deepEqual(keyAction('e'), { type: 'endTurn', force: false });
  assert.equal(keyAction('F').type, 'fortify');
  assert.equal(keyAction('z').type, 'undo');
  assert.equal(keyAction('d').type, 'disband');
  assert.equal(keyAction('D').type, 'disband');
  assert.equal(keyAction('?', true).type, 'help');
  assert.equal(keyAction('Escape').type, 'escape');
  const types = Object.keys(UNIT_TYPES);
  types.forEach((t, i) => {
    assert.deepEqual(keyAction(String(i + 1)), { type: 'recruit', unitType: t });
    assert.equal(recruitKey(t), String(i + 1));
  });
  assert.equal(keyAction(String(types.length + 1)), null);
  assert.equal(keyAction('q').type, 'strikePlan');
  assert.equal(keyAction('`'), null); // ';' and later '/' (once samples of an unused key) now have jobs, and so does every letter
  assert.deepEqual(keyAction(';'), { type: 'patrol' });
  // every entry has overlay text, and no key is claimed by two entries
  for (const sc of SHORTCUTS) assert.ok(sc.keys && sc.text);
  for (const [k, shift] of [['Tab', false], ['Enter', false], ['Enter', true], ['f', false], ['x', false], ['g', false], ['w', false], ['a', false], ['u', false], ['1', false], ['?', true]]) {
    assert.equal(SHORTCUTS.filter((sc) => sc.match(k, shift)).length, 1, `${k}${shift ? '+shift' : ''}`);
  }
});

import { cycleCity } from '../src/game.js';
test('city cycling: ] and [ step through own cities, capital first, wrapping around', () => {
  assert.deepEqual(keyAction(']'), { type: 'nextCity', dir: 1 });
  assert.deepEqual(keyAction('['), { type: 'nextCity', dir: -1 });
  for (const k of [']', '[']) assert.equal(SHORTCUTS.filter((sc) => sc.match(k, false)).length, 1, k);

  const s = createGame({ seed: 3, fog: true });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const others = s.cities.filter((c) => c.owner === null).slice(0, 3);
  // three more cities for player 0, given high and low ids so the capital-first order is visible
  for (const c of others) c.owner = 0;
  const order = [cap.id, ...others.map((c) => c.id).sort((a, b) => a - b)];
  const snapshot = JSON.stringify(s);
  // nothing selected: ] starts at the capital, [ at the last city
  assert.equal(cycleCity(s, 0, null, 1), order[0]);
  assert.equal(cycleCity(s, 0, null, -1), order[order.length - 1]);
  // a walk forward visits every own city once and comes back; backward is the reverse
  let id = null;
  const fwd = [];
  for (let i = 0; i < order.length; i++) { id = cycleCity(s, 0, id, 1); fwd.push(id); }
  assert.deepEqual(fwd, order);
  assert.equal(cycleCity(s, 0, id, 1), order[0]);
  assert.equal(cycleCity(s, 0, order[0], -1), order[order.length - 1]);
  assert.equal(cycleCity(s, 0, order[2], -1), order[1]);
  // an enemy city selected counts as nothing selected
  const enemy = s.cities.find((c) => c.owner === 1);
  assert.equal(cycleCity(s, 0, enemy.id, 1), order[0]);
  // the other side gets its own cities only
  const theirs = cycleCity(s, 1, null, 1);
  assert.equal(s.cities.find((c) => c.id === theirs).owner, 1);
  // a single city: both keys stay on it; no city: null
  const lone = createGame({ seed: 3 });
  const only = lone.cities.find((c) => c.owner === 0);
  assert.equal(cycleCity(lone, 0, only.id, 1), only.id);
  assert.equal(cycleCity(lone, 0, only.id, -1), only.id);
  for (const c of lone.cities) if (c.owner === 0) c.owner = null;
  assert.equal(cycleCity(lone, 0, null, 1), null);
  assert.equal(JSON.stringify(s), snapshot, 'cycling changes nothing');
});

import { readyCities, cycleReadyCity } from '../src/game.js';
test('recruit-ready cycling: } and { step through own cities that can still recruit, capital first', () => {
  assert.deepEqual(keyAction('}'), { type: 'nextReadyCity', dir: 1 });
  assert.deepEqual(keyAction('{'), { type: 'nextReadyCity', dir: -1 });
  for (const k of ['}', '{']) assert.equal(SHORTCUTS.filter((sc) => sc.match(k, true)).length, 1, k);

  const s = createGame({ seed: 3, fog: true });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const others = s.cities.filter((c) => c.owner === null).slice(0, 3);
  for (const c of others) c.owner = 0;
  // free every own city tile, give plenty of gold
  s.units = s.units.filter((u) => !s.cities.some((c) => c.owner === 0 && c.q === u.q && c.r === u.r));
  s.gold[0] = 500;
  const order = [cap.id, ...others.map((c) => c.id).sort((a, b) => a - b)];
  assert.deepEqual(readyCities(s, 0), order);
  const snapshot = JSON.stringify(s);
  assert.equal(cycleReadyCity(s, 0, null, 1), order[0]);
  assert.equal(cycleReadyCity(s, 0, null, -1), order[order.length - 1]);
  let id = null;
  const fwd = [];
  for (let i = 0; i < order.length; i++) { id = cycleReadyCity(s, 0, id, 1); fwd.push(id); }
  assert.deepEqual(fwd, order);
  assert.equal(cycleReadyCity(s, 0, id, 1), order[0], 'wraps around');
  assert.equal(cycleReadyCity(s, 0, order[2], -1), order[1]);
  assert.equal(JSON.stringify(s), snapshot, 'cycling changes nothing');

  // an occupied city and one with a waiting recruit order drop out; a city not in the list starts at the first
  const [a, b, c] = others.map((x) => x.id).sort((x, y) => x - y).map((x) => s.cities.find((k) => k.id === x));
  s.units.push({ ...s.units.find((u) => u.owner === 0), id: 9001, q: a.q, r: a.r });
  b.order = 'warrior';
  assert.deepEqual(readyCities(s, 0), [cap.id, c.id]);
  assert.equal(cycleReadyCity(s, 0, a.id, 1), cap.id, 'a city that cannot recruit counts as nothing selected');
  assert.equal(cycleReadyCity(s, 0, a.id, -1), c.id);
  // an enemy city selected counts as nothing selected; the other side has its own list
  const enemy = s.cities.find((k) => k.owner === 1);
  assert.equal(cycleReadyCity(s, 0, enemy.id, 1), cap.id);
  assert.ok(readyCities(s, 1).every((cid) => s.cities.find((k) => k.id === cid).owner === 1));

  // gold for the cheapest unit there: exactly enough keeps a city in, one short drops it
  const cheapest = (k) => Math.min(...Object.keys(UNIT_TYPES).map((t) => unitCost(s, k, t)));
  s.gold[0] = Math.min(cheapest(cap), cheapest(c));
  assert.ok(readyCities(s, 0).length >= 1);
  s.gold[0] -= 1;
  assert.deepEqual(readyCities(s, 0), []);
  assert.equal(cycleReadyCity(s, 0, null, 1), null);

  // a given order (the forecast's, open gates first) is walked as is
  assert.equal(cycleReadyCity(s, 0, 7, 1, [7, 3]), 3);
  assert.equal(cycleReadyCity(s, 0, 3, 1, [7, 3]), 7);
  assert.equal(cycleReadyCity(s, 0, null, -1, [7, 3]), 3);
  assert.equal(cycleReadyCity(s, 0, null, 1, []), null);

  // nothing once the game is over
  s.gold[0] = 500;
  s.winner = 0;
  assert.deepEqual(readyCities(s, 0), []);
});

import { recruitSuggested } from '../src/game.js';
test('suggested recruit: = buys the ★ pick in the selected city, else in the first recruit-ready one', () => {
  assert.deepEqual(keyAction('='), { type: 'recruitSuggested' });
  assert.equal(SHORTCUTS.filter((sc) => sc.match('=', false)).length, 1);

  const s = createGame({ seed: 3, fog: true });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const others = s.cities.filter((c) => c.owner === null).slice(0, 2);
  for (const c of others) c.owner = 0;
  s.units = s.units.filter((u) => !s.cities.some((c) => c.owner === 0 && c.q === u.q && c.r === u.r));
  s.gold[0] = 500;
  const [a, b] = others.map((x) => x.id).sort((x, y) => x - y).map((x) => s.cities.find((k) => k.id === x));

  // the selected city first: the unit bought is exactly the advisor's pick, at its price
  const pick = suggestRecruit(s, 0, a);
  const cost = unitCost(s, a, pick.type);
  const count = s.units.length;
  assert.deepEqual(recruitSuggested(s, 0, a.id), { cityId: a.id, type: pick.type });
  assert.equal(s.gold[0], 500 - cost);
  assert.equal(s.units.length, count + 1);
  const bought = s.units.find((u) => u.q === a.q && u.r === a.r);
  assert.equal(bought.type, pick.type);
  assert.equal(bought.owner, 0);

  // the now occupied city falls back to the first recruit-ready city (capital first)
  const capPick = suggestRecruit(s, 0, cap).type;
  assert.deepEqual(recruitSuggested(s, 0, a.id), { cityId: cap.id, type: capPick });
  // nothing selected (or an enemy city) also starts with the first ready one; a given order is followed
  const enemy = s.cities.find((k) => k.owner === 1);
  const bPick = suggestRecruit(s, 0, b).type;
  assert.deepEqual(recruitSuggested(s, 0, enemy.id, [b.id]), { cityId: b.id, type: bPick });
  assert.equal(s.units.find((u) => u.q === b.q && u.r === b.r).type, bPick);
  assert.equal(recruitSuggested(s, 0, null), null, 'every own city is taken now');

  // a waiting recruit order is left to the next turn
  const s2 = createGame({ seed: 3, fog: true });
  const cap2 = s2.cities.find((c) => c.owner === 0 && c.capital);
  s2.units = s2.units.filter((u) => !(u.q === cap2.q && u.r === cap2.r));
  s2.gold[0] = 500;
  cap2.order = 'warrior';
  let snap = JSON.stringify(s2);
  assert.equal(recruitSuggested(s2, 0, cap2.id), null);
  assert.equal(JSON.stringify(s2), snap, 'nothing bought, nothing changed');
  delete cap2.order;

  // no gold for any unit, the other side's turn, a finished game: nothing happens
  s2.gold[0] = 0;
  snap = JSON.stringify(s2);
  assert.equal(recruitSuggested(s2, 0, cap2.id), null);
  s2.gold[0] = 500;
  assert.equal(recruitSuggested(s2, 1, cap2.id), null, 'not the side whose turn it is');
  s2.winner = 1;
  assert.equal(recruitSuggested(s2, 0, cap2.id), null, 'game over');
  s2.winner = null;
  // just enough gold for the cheapest unit: the pick is what can be afforded
  const cheapest = Math.min(...Object.keys(UNIT_TYPES).map((t) => unitCost(s2, cap2, t)));
  s2.gold[0] = cheapest;
  const got = recruitSuggested(s2, 0, cap2.id);
  assert.equal(unitCost(s2, cap2, got.type), cheapest);
  assert.equal(s2.gold[0], 0);
  assert.ok(stateProblem(s2) === null, 'the state stays valid');
});

import { cycleEnemy, visibleEnemies } from '../src/game.js';
test('enemy cycling: / and \\ step through visible enemy units, nearest to the own army first', () => {
  assert.deepEqual(keyAction('/'), { type: 'nextEnemy', dir: 1 });
  assert.deepEqual(keyAction('\\'), { type: 'nextEnemy', dir: -1 });
  for (const k of ['/', '\\']) assert.equal(SHORTCUTS.filter((sc) => sc.match(k, false)).length, 1, k);

  const s = createGame({ seed: 3, fog: true });
  const mine = s.units.find((u) => u.owner === 0);
  for (const u of s.units.filter((x) => x !== mine && x.owner === 0)) s.units.splice(s.units.indexOf(u), 1);
  // free tiles at distance 1, 2 (twice) and 9 from the own unit; enemies on them get ids out of distance order
  const free = (d) => Object.values(s.tiles).filter((t) => distance(t, mine) === d && t.terrain !== 'water' && t.terrain !== 'mountains'
    && !s.units.some((u) => u.q === t.q && u.r === t.r) && !s.cities.some((c) => c.q === t.q && c.r === t.r));
  const enemy = s.units.find((u) => u.owner === 1);
  s.units = s.units.filter((x) => x.owner !== 1); // only the placed enemies below
  const [t1] = free(1); const [t2a, t2b] = free(2); const [far] = free(9);
  const put = (t, id) => { const e = { ...enemy, id, q: t.q, r: t.r }; s.units.push(e); return e; };
  const eFar = put(far, 900); const e2b = put(t2b, 801); const e1 = put(t1, 950); const e2a = put(t2a, 800);
  const seen = visibleTiles(s, 0);
  assert.ok(!seen.has(`${far.q},${far.r}`), 'the far enemy is in the fog');
  const order = [e1.id, e2a.id, e2b.id];
  assert.deepEqual(visibleEnemies(s, 0).map((e) => e.id), order, 'nearest first, ties by id, nothing in the fog');
  const snapshot = JSON.stringify(s);
  // nothing (or an own unit) selected: / starts at the nearest, \\ at the farthest
  assert.equal(cycleEnemy(s, 0, null, 1), order[0]);
  assert.equal(cycleEnemy(s, 0, mine.id, 1), order[0]);
  assert.equal(cycleEnemy(s, 0, null, -1), order[2]);
  // a full walk forward visits each once and wraps; backward is the reverse
  let id = null; const fwd = [];
  for (let i = 0; i < order.length; i++) { id = cycleEnemy(s, 0, id, 1); fwd.push(id); }
  assert.deepEqual(fwd, order);
  assert.equal(cycleEnemy(s, 0, id, 1), order[0]);
  assert.equal(cycleEnemy(s, 0, order[0], -1), order[2]);
  assert.equal(cycleEnemy(s, 0, order[2], -1), order[1]);
  // a unit gone into the fog counts as nothing selected
  assert.equal(cycleEnemy(s, 0, eFar.id, 1), order[0]);
  // the other side sees player 0's unit
  assert.equal(cycleEnemy(s, 1, null, 1), mine.id);
  // nobody in sight: null
  assert.equal(JSON.stringify(s), snapshot, 'cycling changes nothing');
  const empty = createGame({ seed: 3, fog: true });
  empty.units = empty.units.filter((x) => x.owner !== 1);
  assert.equal(cycleEnemy(empty, 0, null, 1), null);
});

test('keyboard cursor: arrow keys step over the board, Space taps the cursor tile', () => {
  // the shortcut table
  assert.deepEqual(keyAction('ArrowLeft'), { type: 'cursor', dir: 'left' });
  assert.deepEqual(keyAction('ArrowRight'), { type: 'cursor', dir: 'right' });
  assert.deepEqual(keyAction('ArrowUp'), { type: 'cursor', dir: 'up' });
  assert.deepEqual(keyAction('ArrowDown'), { type: 'cursor', dir: 'down' });
  assert.deepEqual(keyAction(' '), { type: 'cursorTap' });
  for (const k of ['ArrowLeft', 'ArrowUp', ' ']) assert.equal(SHORTCUTS.filter((sc) => sc.match(k, false)).length, 1, k);
  assert.deepEqual(Object.keys(CURSOR_DIRS).sort(), ['down', 'left', 'right', 'up']);

  const s = createGame({ seed: 3, fog: true });
  const snapshot = JSON.stringify(s);
  const tiles = Object.values(s.tiles);
  const off = (p) => cursorOffset(p.q, p.r);
  const rows = Math.max(...tiles.map((t) => off(t).row)) + 1;
  const cols = Math.max(...tiles.map((t) => off(t).col)) + 1;
  // the start: the selected unit, then the selected city, then the own capital
  const me = s.units.find((u) => u.owner === 0);
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const town = s.cities.find((c) => c.owner === null);
  assert.deepEqual(cursorStart(s, { selectedId: me.id }), { q: me.q, r: me.r });
  assert.deepEqual(cursorStart(s, { selectedCityId: town.id }), { q: town.q, r: town.r });
  assert.deepEqual(cursorStart(s, {}), { q: cap.q, r: cap.r });
  assert.deepEqual(cursorStart(s, { selectedId: 99999 }), { q: cap.q, r: cap.r }); // a unit that is gone
  const enemyCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.deepEqual(cursorStart(s, { viewer: 1 }), { q: enemyCap.q, r: enemyCap.r });
  // nothing of the viewer's left: a tile in the middle of the map
  const empty = cloneState(s);
  empty.cities.forEach((c) => { c.owner = 1; });
  empty.units = empty.units.filter((u) => u.owner !== 0);
  const mid = cursorStart(empty, { viewer: 0 });
  assert.ok(empty.tiles[`${mid.q},${mid.r}`]);
  assert.deepEqual(off(mid), { col: Math.floor(cols / 2), row: Math.floor(rows / 2) });

  // each step moves one column or row on the grid the player sees; a step back returns
  const from = offsetTile(s, 3, 4);
  const back = { left: 'right', right: 'left', up: 'down', down: 'up' };
  for (const [dir, [dc, dr]] of Object.entries(CURSOR_DIRS)) {
    const to = cursorStep(s, from, dir);
    assert.deepEqual(off(to), { col: off(from).col + dc, row: off(from).row + dr }, dir);
    assert.ok(tiles.some((t) => t.q === to.q && t.r === to.r));
    assert.deepEqual(cursorStep(s, to, back[dir]), from, `${dir} and back`);
  }
  // Up / Down keep the column even across odd and even rows
  let p = offsetTile(s, 5, 0);
  for (let i = 1; i < rows; i++) { p = cursorStep(s, p, 'down'); assert.equal(off(p).col, 5); assert.equal(off(p).row, i); }
  // at the edge the cursor stays put (also on the last row and column)
  assert.deepEqual(cursorStep(s, p, 'down'), p);
  const corner = offsetTile(s, 0, 0);
  assert.deepEqual(cursorStep(s, corner, 'left'), corner);
  assert.deepEqual(cursorStep(s, corner, 'up'), corner);
  const far = offsetTile(s, cols - 1, rows - 1);
  assert.deepEqual(cursorStep(s, far, 'right'), far);
  // the whole board is reachable: walking right across a row visits every column
  let w = offsetTile(s, 0, 2);
  const seen = new Set([w.q]);
  for (let i = 0; i < cols + 3; i++) { w = cursorStep(s, w, 'right'); seen.add(w.q); }
  assert.equal(seen.size, cols);
  // an unknown direction or no cursor changes nothing
  assert.deepEqual(cursorStep(s, from, 'sideways'), from);
  assert.equal(cursorStep(s, null, 'left'), null);
  // pure: the state is untouched
  assert.equal(JSON.stringify(s), snapshot);

  // Space on the cursor acts like a mouse click (no touch confirmation): a step right moves the unit there
  const g = createGame({ seed: 3, fog: false });
  const u = g.units.find((x) => x.owner === 0);
  const reach = reachable(g, u);
  const dir = Object.keys(CURSOR_DIRS).find((d) => {
    const t = cursorStep(g, u, d);
    return reach.has(`${t.q},${t.r}`) && !unitAt(g, t.q, t.r) && !cityAt(g, t.q, t.r);
  });
  assert.ok(dir, 'some cursor step from the first unit is a move');
  const t = cursorStep(g, u, dir);
  assert.deepEqual(decideTap(g, { selectedId: u.id, viewer: 0, confirm: false }, t.q, t.r), { type: 'move', unitId: u.id, q: t.q, r: t.r });
});

// The axial tile at offset column / row (odd-r), as the keyboard cursor sees the grid.
function offsetTile(s, col, row) {
  const t = Object.values(s.tiles).find((x) => cursorOffset(x.q, x.r).col === col && x.r === row);
  assert.ok(t, `tile at ${col},${row}`);
  return { q: t.q, r: t.r };
}

test('Shift + arrow jumps the keyboard cursor several tiles and stops at the map edge', () => {
  assert.equal(CURSOR_JUMP, 3);
  assert.deepEqual(keyAction('ArrowLeft', true), { type: 'cursor', dir: 'left', steps: CURSOR_JUMP });
  assert.deepEqual(keyAction('ArrowDown', true), { type: 'cursor', dir: 'down', steps: CURSOR_JUMP });
  assert.deepEqual(keyAction('ArrowRight', false), { type: 'cursor', dir: 'right' });
  for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    for (const shift of [false, true]) assert.equal(SHORTCUTS.filter((sc) => sc.match(k, shift)).length, 1, `${k}${shift ? '+shift' : ''}`);
  }
  const s = createGame({ seed: 3, fog: true });
  const snapshot = JSON.stringify(s);
  const off = (p) => cursorOffset(p.q, p.r);
  const tiles = Object.values(s.tiles);
  const rows = Math.max(...tiles.map((t) => off(t).row)) + 1;
  const cols = Math.max(...tiles.map((t) => off(t).col)) + 1;
  const start = tiles.find((t) => off(t).col === 4 && off(t).row === 4);
  // a jump equals that many single steps, in every direction
  for (const dir of Object.keys(CURSOR_DIRS)) {
    let p = start;
    for (let i = 0; i < CURSOR_JUMP; i++) p = cursorStep(s, p, dir);
    assert.deepEqual(cursorStep(s, start, dir, CURSOR_JUMP), { q: p.q, r: p.r }, dir);
  }
  // right 3 then left 3 is back home; down keeps the column
  assert.deepEqual(cursorStep(s, cursorStep(s, start, 'right', 3), 'left', 3), { q: start.q, r: start.r });
  const down = cursorStep(s, start, 'down', 3);
  assert.equal(off(down).col, 4); assert.equal(off(down).row, 7);
  // near the edge the jump stops on the last tile instead of staying put
  const nearTop = tiles.find((t) => off(t).col === 2 && off(t).row === 1);
  assert.equal(off(cursorStep(s, nearTop, 'up', 3)).row, 0);
  const nearRight = tiles.find((t) => off(t).col === cols - 2 && off(t).row === rows - 1);
  assert.equal(off(cursorStep(s, nearRight, 'right', 3)).col, cols - 1);
  assert.equal(off(cursorStep(s, nearRight, 'down', 3)).row, rows - 1);
  // odd step counts fall back to a single step; a missing start stays missing
  assert.deepEqual(cursorStep(s, start, 'right', 0), cursorStep(s, start, 'right'));
  assert.equal(cursorStep(s, null, 'right', 3), null);
  assert.equal(JSON.stringify(s), snapshot);
});

test('zone of control: entering a tile next to a visible enemy stops the unit', () => {
  const s = createGame({ seed: 3, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.road; delete t.rivers; }
  s.units = [];
  const me = { id: 900, type: 'horseman', owner: 0, q: 2, r: 4, hp: 10, movesLeft: 4, hasAttacked: false, xp: 0 };
  const foe = { id: 901, type: 'warrior', owner: 1, q: 5, r: 4, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(me, foe);
  const zoc = zocTiles(s, 0);
  assert.equal(zoc.size, 6, 'the six neighbours of the enemy');
  assert.ok(!zocTiles(s, 1).has(key(4, 4)), 'own units make no zone for their owner');
  const reach = reachable(s, me);
  // the tile in front of the enemy is reachable, but the unit can't walk past through the zone
  assert.equal(reach.get(key(4, 4)), 2);
  assert.ok(!reach.has(key(6, 4)), 'behind the enemy needs passing through the zone');
  for (const [k, cost] of reach) {
    const path = pathTo(s, me, ...k.split(',').map(Number));
    assert.equal(path.length - 1, cost, 'all plains: cost = steps');
    // no intermediate tile of the path lies in the zone
    for (const p of path.slice(1, -1)) assert.ok(!zoc.has(key(p.q, p.r)), `path to ${k} passes the zone`);
  }
  // without the enemy the same tile is reachable
  s.units = [me];
  assert.ok(reachable(s, me).has(key(6, 4)));
  // starting inside the zone the unit may leave it (and stops again on the next zone tile)
  s.units = [me, foe];
  me.q = 4; me.r = 4;
  const out = reachable(s, me);
  assert.ok(out.has(key(1, 4)), 'walks away from the enemy');
  // moveUnit follows the same rules and the attack after stopping still works
  me.q = 2; me.r = 4; me.movesLeft = 4;
  assert.ok(!moveUnit(s, me.id, 6, 4));
  assert.ok(moveUnit(s, me.id, 4, 4));
  assert.equal(me.movesLeft, 2);
  assert.ok(attack(s, me.id, foe.id));
});

test('zone of control: hidden enemies have none, old games keep playing without it', () => {
  const s = createGame({ seed: 3, fog: true });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.road; delete t.rivers; }
  s.units = [];
  s.cities.forEach((c) => { c.owner = null; });
  const me = { id: 900, type: 'warrior', owner: 0, q: 1, r: 1, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 };
  const far = { id: 901, type: 'warrior', owner: 1, q: 1 + UNIT_TYPES.warrior.sight + 2, r: 1, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(me, far);
  assert.ok(!visibleTiles(s, 0).has(key(far.q, far.r)), 'the enemy is in the fog');
  assert.equal(zocTiles(s, 0).size, 0);
  s.fog = false;
  assert.equal(zocTiles(s, 0).size, 6, 'without fog the same enemy has a zone');
  const old = createGame({ seed: 3 });
  old.version = 15;
  delete old.zoc;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.zoc, false);
  assert.equal(zocTiles(m, 0).size, 0);
  assert.equal(createGame({ seed: 3 }).zoc, true);
});

test('save file: export and import give back the same game', () => {
  const s = createGame({ seed: 8, size: 'small' });
  for (let i = 0; i < 6; i++) endTurn(s);
  s.events.push({ type: 'move', unitId: 1, path: [] });
  const text = exportGame(s, '1.2.3', '2026-11-09T10:00:00.000Z');
  const file = JSON.parse(text);
  assert.equal(file.format, SAVE_FORMAT);
  assert.equal(file.gameVersion, '1.2.3');
  assert.equal(file.saved, '2026-11-09T10:00:00.000Z');
  assert.equal(s.events.length, 1, 'exporting does not touch the game');
  const { state, error } = importGame(text);
  assert.equal(error, undefined);
  const expected = cloneState(s);
  expected.events = [];
  assert.deepEqual(state, expected);
  // the bare state (as kept in localStorage) is accepted too, and the game goes on
  const bare = importGame(JSON.stringify(expected));
  assert.deepEqual(bare.state, expected);
  endTurn(bare.state);
  assert.equal(bare.state.turn, s.turn + (s.current === 1 ? 1 : 0));
  assert.equal(saveFileName(s, new Date('2026-11-09T10:00:00Z')), `hex-realm-turn-${s.turn}-2026-11-09.json`);
});

test('save file: broken, foreign, newer and old files', () => {
  const s = createGame({ seed: 8 });
  const err = (text) => importGame(text).error || '';
  assert.match(err('not json {'), /not valid JSON/);
  assert.match(err('42'), /does not contain/);
  assert.match(err(JSON.stringify({ format: 'other-game', state: s })), /not a Hex Realm/);
  assert.match(err(JSON.stringify({ hello: 1 })), /does not contain/);
  assert.match(err(JSON.stringify({ ...s, version: STATE_VERSION + 1 })), /newer version/);
  assert.match(err(JSON.stringify({ ...s, version: 0 })), /unknown format/);
  // damaged contents are reported, not loaded
  const damaged = (change) => { const c = cloneState(s); change(c); return err(exportGame(c)); };
  assert.match(damaged((c) => { c.units[1].q = c.units[0].q; c.units[1].r = c.units[0].r; }), /damaged \(two units/);
  assert.match(damaged((c) => { c.units[0].q = 999; }), /damaged \(unit .* off the map/);
  assert.match(damaged((c) => { c.units[0].type = 'dragon'; }), /damaged \(bad unit/);
  assert.match(damaged((c) => { c.gold = [1]; }), /damaged \(bad gold/);
  assert.match(damaged((c) => { c.current = 5; }), /damaged \(bad current/);
  assert.match(damaged((c) => { c.tiles = null; }), /damaged/);
  assert.equal(stateProblem(s), null);
  // an old save is migrated on import (version 15 = before the zone of control)
  const old = cloneState(s);
  old.version = 15;
  delete old.zoc;
  const m = importGame(JSON.stringify(old));
  assert.equal(m.state.version, STATE_VERSION);
  assert.equal(m.state.zoc, false);
});

test('threat overlay: tiles visible enemies could attack next turn', () => {
  const s = createGame({ seed: 3, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.road; delete t.rivers; }
  s.factions = [null, null];
  s.units = [];
  const foe = { id: 901, type: 'warrior', owner: 1, q: 7, r: 4, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 };
  s.units.push(foe);
  // a warrior walks 2 and strikes 1 tile: everything within distance 3, even if it already moved this turn
  let threat = threatTiles(s, 0);
  for (const t of Object.values(s.tiles)) {
    assert.equal(threat.has(key(t.q, t.r)), distance(t, foe) <= 3, `tile ${t.q},${t.r}`);
  }
  // an archer walks 2 and shoots 2 (reach 4); where both reach, the count is 2
  const archer = { id: 902, type: 'archer', owner: 1, q: 11, r: 1, hp: 8, movesLeft: 2, hasAttacked: false, xp: 0 };
  s.units.push(archer);
  threat = threatTiles(s, 0);
  for (const t of Object.values(s.tiles)) {
    const expected = (distance(t, foe) <= 3 ? 1 : 0) + (distance(t, archer) <= 4 ? 1 : 0);
    assert.equal(threat.get(key(t.q, t.r)) || 0, expected, `tile ${t.q},${t.r}`);
  }
  assert.ok([...threat.values()].includes(2), 'some tiles are threatened twice');
  // the enemy's own threat map is about our units: none here
  assert.equal(threatTiles(s, 1).size, 0);
  // terrain and units count: a mountain wall stops the walk, own units block and their zone stops it
  const wall = Object.values(s.tiles).filter((t) => t.q === 5);
  wall.forEach((t) => { t.terrain = 'mountain'; });
  s.units = [foe];
  threat = threatTiles(s, 0);
  assert.ok(!threat.has(key(4, 4)), 'cannot strike over the mountain wall');
  assert.ok(!threat.has(key(5, 4)), 'mountains are not threatened tiles');
  wall.forEach((t) => { t.terrain = 'plains'; });
  // fog: a hidden enemy is no threat, unexplored tiles are never marked
  const f = createGame({ seed: 3, fog: true });
  const hidden = f.units.filter((u) => u.owner === 1).filter((u) => !visibleTiles(f, 0).has(key(u.q, u.r)));
  assert.ok(hidden.length > 0);
  const ft = threatTiles(f, 0);
  const explored = exploredTiles(f, 0);
  for (const k of ft.keys()) assert.ok(explored.has(k));
  assert.equal(ft.size, 0, 'at the start the enemy is out of sight');
});

test('AI danger: archers keep out of reach, melee units avoid pile-ons, the map follows losses', () => {
  const s = createGame({ seed: 3, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.road; delete t.rivers; delete t.resource; }
  s.factions = [null, null];
  s.zoc = false;
  const w = (id, q, r) => ({ id, type: 'warrior', owner: 0, q, r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 });
  s.units = [w(1, 4, 4), w(2, 4, 5), w(3, 4, 3),
    { id: 4, type: 'archer', owner: 1, q: 9, r: 4, hp: 8, movesLeft: 2, hasAttacked: false, xp: 0 }];
  s.current = 1;
  const archer = getUnit(s, 4);
  // penalties: an archer fears even one attacker, a melee unit only a second one; wounded more; own city none
  assert.equal(dangerPenalty(s, archer, 9, 4, 0), 0);
  assert.equal(dangerPenalty(s, archer, 9, 4, 1), DANGER.ranged);
  const warrior = { ...w(5, 9, 4), owner: 1 };
  assert.equal(dangerPenalty(s, warrior, 9, 4, 1), 0);
  assert.equal(dangerPenalty(s, warrior, 9, 4, 3), 2 * DANGER.melee);
  assert.ok(dangerPenalty(s, { ...warrior, hp: 5 }, 9, 4, 3) > dangerPenalty(s, warrior, 9, 4, 3));
  const home = s.cities.find((c) => c.owner === 1);
  assert.equal(dangerPenalty(s, archer, home.q, home.r, 3), 0);
  // the danger map is the threat map from the AI's side
  const danger = dangerMap(s, 1);
  assert.deepEqual([...danger.get()], [...threatTiles(s, 1)]);
  assert.equal(danger.get().get(key(7, 4)), 2);
  assert.equal(danger.get().get(key(6, 4)), 3);
  // without danger the archer walks into reach of two warriors, with it it stays on a safe tile
  const blind = cloneState(s);
  moveTowardsGoal(blind, getUnit(blind, 4));
  const b = getUnit(blind, 4);
  assert.ok((danger.get().get(key(b.q, b.r)) || 0) > 0, 'the old behaviour walks into danger');
  const wise = cloneState(s);
  moveTowardsGoal(wise, getUnit(wise, 4), dangerMap(wise, 1).get());
  const a = getUnit(wise, 4);
  assert.ok(a.q !== 9 || a.r !== 4, 'it still moves');
  assert.equal(danger.get().get(key(a.q, a.r)) || 0, 0, 'and ends out of reach');
  // a fallen enemy is noticed: the map is recomputed
  s.units = s.units.filter((u) => u.id !== 1 && u.id !== 2);
  assert.equal(danger.get().get(key(6, 4)), 1);
  // fog: the AI on Normal fears only enemies it can see
  const f = createGame({ seed: 3, fog: true });
  assert.equal(dangerMap(f, 1).get().size, 0, 'at the start the player is out of sight');
});

test('scout: sees far, never enters a foreign city, the AI sends one exploring on big maps', () => {
  const s = createGame({ seed: 3, fog: true });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.road; delete t.rivers; delete t.resource; }
  s.factions = [null, null];
  s.units = [];
  const neutral = s.cities.find((c) => c.owner === null);
  const home = s.cities.find((c) => c.owner === 0);
  const sc = spawnUnit(s, 'scout', 0, neutral.q + 1, neutral.r);
  sc.movesLeft = unitMove(s, sc);
  assert.equal(sc.movesLeft, 3);
  // sight 4
  const vis = visibleTiles(s, 0);
  for (const t of Object.values(s.tiles)) {
    if (distance(t, sc) <= 4) assert.ok(vis.has(key(t.q, t.r)), `sees ${t.q},${t.r}`);
  }
  // a foreign (here neutral) city is neither a destination nor a passage
  assert.ok(!reachable(s, sc).has(key(neutral.q, neutral.r)));
  assert.equal(moveUnit(s, sc.id, neutral.q, neutral.r), false);
  updateExplored(s, 0);
  assert.equal(planRoute(s, sc, neutral.q, neutral.r), null);
  const far = { q: neutral.q - 2, r: neutral.r };
  const p = pathTo(s, sc, far.q, far.r);
  if (p) assert.ok(!p.some((h) => h.q === neutral.q && h.r === neutral.r), 'walks around the city');
  // other units capture as before, and the scout may enter its own city
  const w = spawnUnit(s, 'warrior', 0, neutral.q - 1, neutral.r);
  w.movesLeft = 2;
  assert.ok(reachable(s, w).has(key(neutral.q, neutral.r)));
  const own = spawnUnit(s, 'scout', 0, home.q + 1, home.r);
  own.movesLeft = 3;
  assert.ok(reachable(s, own).has(key(home.q, home.r)));
  // AI: on a large unexplored map it wants one scout, which only explores; not on Hard, not a second one
  const big = createGame({ seed: 5, size: 'large' });
  big.current = 1;
  const know = aiKnowledge(big, 1);
  assert.ok(unexploredLand(big, know) > SCOUT_WHEN_UNKNOWN);
  const capital = big.cities.find((c) => c.owner === 1);
  big.units = big.units.filter((u) => !(u.q === capital.q && u.r === capital.r));
  big.gold[1] = 100;
  // an army that already has its fill of every other type (only the count matters here)
  const army = ['warrior', 'warrior', 'warrior', 'archer', 'archer', 'horseman', 'horseman', 'spearman'];
  const spots = [...exploredTiles(big, 1)].map((k) => k.split(',').map(Number))
    .filter(([q, r]) => isPassable(big, q, r) && !unitAt(big, q, r) && !(q === capital.q && r === capital.r));
  big.units = big.units.filter((u) => u.owner === 0)
    .concat(army.map((type, i) => ({ id: 900 + i, type, owner: 1, q: spots[i][0], r: spots[i][1], hp: 1, movesLeft: 0, xp: 0 })));
  assert.equal(pickRecruit(big, 1, capital), 'scout');
  const scout = spawnUnit(big, 'scout', 1, capital.q, capital.r);
  assert.ok(goalsFor(big, scout).every((g) => g.explore || g.ruin), 'scouts only explore (or loot ruins)');
  assert.notEqual(pickRecruit(big, 1, capital), 'scout', 'one is enough');
  const hard = createGame({ seed: 5, size: 'large', difficulty: 'hard' });
  assert.equal(unexploredLand(hard, aiKnowledge(hard, 1)), 0);
});

test('map number: typed numbers are parsed, a restart gives exactly the same starting game', () => {
  assert.deepEqual(parseSeed(''), { seed: null, ok: true });
  assert.deepEqual(parseSeed('   '), { seed: null, ok: true });
  assert.deepEqual(parseSeed(' 4242 '), { seed: 4242, ok: true });
  assert.deepEqual(parseSeed('007'), { seed: 7, ok: true });
  assert.deepEqual(parseSeed(String(MAX_SEED)), { seed: MAX_SEED, ok: true });
  for (const bad of ['abc', '-5', '1.5', '1e3', '1234567890', '12 34']) assert.equal(parseSeed(bad).ok, false, bad);
  // the same number on the same size is the same map
  assert.deepEqual(createGame({ seed: 4242, size: 'small' }).tiles, createGame({ seed: 4242, size: 'small' }).tiles);
  // restart: a game played for a while restarts as the identical fresh game, on every size and setting
  for (const size of Object.keys(MAP_SIZES)) {
    const opts = { seed: 31337, size, difficulty: 'hard', fog: false, happenings: false, faction: 'forest' };
    const fresh = createGame(opts);
    const played = createGame(opts);
    for (let i = 0; i < 6 && played.winner === null; i++) { runAITurn(played); endTurn(played); }
    assert.ok(played.turn > 1);
    assert.deepEqual(createGame(restartOptions(played)), fresh, size);
  }
  const defaults = createGame({ seed: 9 });
  assert.deepEqual(createGame(restartOptions(defaults)), defaults);
  // a save from before factions restarts with the current rules (factions picked as for a new game)
  const old = createGame({ seed: 9 });
  old.factions = undefined;
  assert.deepEqual(createGame(restartOptions(old)).factions, defaults.factions);
});

// A player 0 unit of the given type standing in its capital, ready to act (other units out of the capital).
function inCapital(type, { seed = 3, gold = 100, hp = null, xp = 0 } = {}) {
  const s = createGame({ seed, fog: false, happenings: false });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.units = s.units.filter((u) => u.q !== cap.q || u.r !== cap.r);
  const u = { id: 900, type, owner: 0, q: cap.q, r: cap.r, hp: hp ?? UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp };
  s.units.push(u);
  s.gold[0] = gold;
  return { s, cap, u };
}

test('upgrades: a unit in an own city is retrained, keeps rank and HP share, pays the difference', () => {
  // every upgrade path leads to an existing, more expensive type
  for (const [from, tos] of Object.entries(UPGRADES)) {
    for (const to of tos) {
      assert.ok(UNIT_TYPES[from] && UNIT_TYPES[to], `${from} -> ${to}`);
      assert.ok(UNIT_TYPES[to].cost > UNIT_TYPES[from].cost, `${from} -> ${to} is a step up`);
    }
  }
  const { s, cap, u } = inCapital('warrior', { hp: 5, xp: 4 });
  const opts = upgradeOptions(s, u);
  assert.deepEqual(opts.map((o) => o.type), UPGRADES.warrior);
  const spear = opts.find((o) => o.type === 'spearman');
  assert.equal(spear.cost, Math.max(UPGRADE.min, unitCost(s, cap, 'spearman') - UNIT_TYPES.warrior.cost + UPGRADE.fee));
  assert.equal(upgradeCost(s, u, 'spearman'), spear.cost);
  assert.ok(opts.every((o) => o.affordable));
  const before = cloneState(s);
  u.fortified = true;
  before.units.find((x) => x.id === u.id).fortified = true;
  assert.ok(upgradeUnit(s, u.id, 'spearman'));
  assert.equal(u.type, 'spearman');
  assert.equal(u.hp, Math.ceil((5 / UNIT_TYPES.warrior.hp) * UNIT_TYPES.spearman.hp));
  assert.equal(u.xp, 4, 'experience is kept');
  assert.equal(rankOf(u), 1);
  assert.equal(s.gold[0], 100 - spear.cost);
  assert.ok(u.hasAttacked && u.movesLeft === 0, 'upgrading ends the unit\'s turn');
  assert.ok(!u.fortified, 'retraining leaves the fortification');
  assert.ok(!upgradeUnit(s, u.id, 'horseman'), 'only once per turn');
  assert.ok(s.log.some((l) => (l.msg ?? l).includes('retrained as Spearman')));
  // the event replays exactly
  const evs = drainEvents(s);
  assert.deepEqual(evs.map((e) => e.type), ['upgrade']);
  for (const ev of evs) applyEvent(before, ev);
  assert.deepEqual(before.units.find((x) => x.id === u.id), JSON.parse(JSON.stringify({ ...u, hasAttacked: false, movesLeft: 2 })));
  // the next turn the spearman acts normally; a spearman has no further upgrade
  endTurn(s); endTurn(s);
  assert.ok(u.movesLeft > 0 && !u.hasAttacked);
  assert.deepEqual(upgradeOptions(s, u), []);
});

test('upgrades: only in an own city, before acting, with enough gold, for the current player', () => {
  // not enough gold: shown, but not allowed
  const poor = inCapital('archer', { gold: 3 });
  const [cat] = upgradeOptions(poor.s, poor.u);
  assert.equal(cat.type, 'catapult');
  assert.ok(!cat.affordable);
  assert.ok(!upgradeUnit(poor.s, poor.u.id, 'catapult'));
  assert.equal(poor.s.gold[0], 3);
  // not a listed path
  const w = inCapital('warrior');
  assert.ok(!upgradeUnit(w.s, w.u.id, 'catapult'));
  assert.ok(!upgradeUnit(w.s, w.u.id, 'nonsense'));
  // after moving this turn: no options
  const m = inCapital('warrior');
  m.u.moved = true;
  assert.deepEqual(upgradeOptions(m.s, m.u), []);
  // a freshly recruited unit cannot be upgraded the same turn
  const r = inCapital('warrior');
  r.s.units = r.s.units.filter((x) => x.id !== r.u.id);
  assert.ok(buyUnit(r.s, r.cap.id, 'warrior'));
  assert.deepEqual(upgradeOptions(r.s, unitAt(r.s, r.cap.q, r.cap.r)), []);
  // outside a city, or in a foreign one
  const out = inCapital('warrior');
  const field = Object.values(out.s.tiles).find((t) => isPassable(out.s, t.q, t.r) && !unitAt(out.s, t.q, t.r)
    && !out.s.cities.some((c) => c.q === t.q && c.r === t.r));
  out.u.q = field.q; out.u.r = field.r;
  assert.deepEqual(upgradeOptions(out.s, out.u), []);
  out.u.q = out.cap.q; out.u.r = out.cap.r;
  out.cap.owner = 1;
  assert.deepEqual(upgradeOptions(out.s, out.u), []);
  // not on the other player's turn
  const t = inCapital('warrior');
  t.s.current = 1;
  assert.deepEqual(upgradeOptions(t.s, t.u), []);
  // the scout loses its no-capture rule as a horseman; faction discounts apply to the price
  const sc = inCapital('scout');
  assert.ok(upgradeUnit(sc.s, sc.u.id, 'horseman'));
  assert.ok(!UNIT_TYPES[sc.u.type].noCapture);
  const horde = createGame({ seed: 3, fog: false, faction: 'horde' });
  const hc = horde.cities.find((c) => c.owner === 0 && c.capital);
  horde.units = horde.units.filter((x) => x.q !== hc.q || x.r !== hc.r);
  const hw = { id: 901, type: 'warrior', owner: 0, q: hc.q, r: hc.r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 };
  horde.units.push(hw);
  assert.ok(unitCost(horde, hc, 'horseman') < UNIT_TYPES.horseman.cost);
  assert.equal(upgradeCost(horde, hw, 'horseman'),
    Math.max(UPGRADE.min, unitCost(horde, hc, 'horseman') - UNIT_TYPES.warrior.cost + UPGRADE.fee));
  // sound and JSON
  assert.equal(soundFor({ type: 'upgrade' }), 'promote');
  assert.doesNotThrow(() => JSON.stringify(sc.s));
});

test('upgrades: the AI turns a garrison warrior into a spearman against horsemen, and an idle scout into a horseman', () => {
  const s = createGame({ seed: 11, fog: false, happenings: false });
  const cap = s.cities.find((c) => c.owner === 1 && c.capital);
  s.units = s.units.filter((u) => u.owner !== 1);
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: cap.q, r: cap.r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 });
  s.current = 1;
  s.gold[1] = 60;
  const know = aiKnowledge(s, 1);
  // no horsemen around: nothing happens
  upgradeSomething(s, 1, know);
  assert.equal(getUnit(s, 700).type, 'warrior');
  // a visible enemy horseman nearby: the warrior becomes a spearman
  const near = Object.values(s.tiles).find((t) => distance(t, cap) === UPGRADE_HORSE_RADIUS && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  s.units.push({ id: 701, type: 'horseman', owner: 0, q: near.q, r: near.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  upgradeSomething(s, 1, aiKnowledge(s, 1));
  assert.equal(getUnit(s, 700).type, 'spearman');
  assert.ok(s.gold[1] < 60);
  // only with gold to spare
  const p = createGame({ seed: 11, fog: false, happenings: false });
  const pc = p.cities.find((c) => c.owner === 1 && c.capital);
  p.units = p.units.filter((u) => u.owner !== 1);
  p.units.push({ id: 700, type: 'warrior', owner: 1, q: pc.q, r: pc.r, hp: 10, movesLeft: 2, hasAttacked: false, xp: 0 });
  p.units.push({ id: 701, type: 'horseman', owner: 0, q: near.q, r: near.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  p.current = 1;
  p.gold[1] = 5;
  upgradeSomething(p, 1, aiKnowledge(p, 1));
  assert.equal(getUnit(p, 700).type, 'warrior');
  // a scout in a city on a known map (no fog) has nothing left to explore
  s.units.push({ id: 702, type: 'scout', owner: 1, ...(() => { const c = s.cities.find((x) => x.owner === null); c.owner = 1; return { q: c.q, r: c.r }; })(), hp: 6, movesLeft: 3, hasAttacked: false, xp: 0 });
  s.gold[1] = 60;
  assert.ok(unexploredLand(s, aiKnowledge(s, 1)) <= SCOUT_WHEN_UNKNOWN);
  upgradeSomething(s, 1, aiKnowledge(s, 1));
  assert.equal(getUnit(s, 702).type, 'horseman');
  // AI vs AI games with upgrades still finish and stay consistent
  for (const seed of [5, 6]) {
    const g = createGame({ seed, size: 'small' });
    for (let i = 0; i < 300 && g.winner === null; i++) { runAITurn(g); drainEvents(g); endTurn(g); }
    assert.ok(g.units.every((u) => UNIT_TYPES[u.type] && u.hp > 0 && u.hp <= UNIT_TYPES[u.type].hp));
  }
});

test('disbanding: an own unit is dismissed, in an own city it refunds a share of its price', () => {
  for (const [type, t] of Object.entries(UNIT_TYPES)) {
    const { s, u } = inCapital(type);
    assert.equal(disbandRefund(s, u), Math.floor(t.cost * DISBAND.refundShare), type);
    assert.ok(disbandRefund(s, u) < t.cost, `${type}: disbanding never pays more than recruiting`);
  }
  const { s, cap, u } = inCapital('catapult', { xp: 5 });
  u.moved = true; u.hasAttacked = true; // also after acting
  const before = cloneState(s);
  const refund = disbandUnit(s, u.id);
  assert.equal(refund, Math.floor(UNIT_TYPES.catapult.cost * DISBAND.refundShare));
  assert.equal(s.gold[0], 100 + refund);
  assert.equal(getUnit(s, u.id), undefined);
  assert.ok(s.log.some((l) => l.msg.includes(`disbanded Catapult (${cap.name}, +${refund} gold)`)));
  assert.equal(disbandUnit(s, u.id), false, 'a unit is disbanded only once');
  // the city can recruit again right away
  assert.ok(buyUnit(s, cap.id, 'warrior'));
  // the event replays: the unit disappears from the copy
  const evs = drainEvents(s).filter((e) => e.type === 'disband');
  assert.deepEqual(evs.map((e) => [e.unitId, e.owner, e.refund]), [[u.id, 0, refund]]);
  for (const ev of evs) applyEvent(before, ev);
  assert.equal(getUnit(before, u.id), undefined);
  assert.equal(soundFor(evs[0]), 'disband');
  // a sound exists for it
  assert.ok(SOUND_NAMES.includes('disband'));
});

test('disbanding: nothing back outside own cities; never for the other player or after the game', () => {
  const out = inCapital('horseman');
  const field = Object.values(out.s.tiles).find((t) => isPassable(out.s, t.q, t.r) && !unitAt(out.s, t.q, t.r)
    && !out.s.cities.some((c) => c.q === t.q && c.r === t.r));
  out.u.q = field.q; out.u.r = field.r;
  assert.equal(disbandRefund(out.s, out.u), 0);
  assert.equal(disbandUnit(out.s, out.u.id), 0);
  assert.equal(out.s.gold[0], 100);
  assert.ok(!getUnit(out.s, out.u.id));
  assert.ok(out.s.log.at(-1).msg.endsWith('disbanded Horseman'));
  // in a foreign city: no refund either
  const foreign = inCapital('warrior');
  foreign.cap.owner = 1;
  assert.equal(disbandRefund(foreign.s, foreign.u), 0);
  // not on the other player's turn, not an enemy unit, not after game over
  const t = inCapital('warrior');
  t.s.current = 1;
  assert.ok(!canDisband(t.s, t.u));
  assert.equal(disbandUnit(t.s, t.u.id), false);
  assert.ok(getUnit(t.s, t.u.id));
  const enemy = t.s.units.find((x) => x.owner === 1);
  t.s.current = 0;
  assert.equal(disbandUnit(t.s, enemy.id), false);
  t.s.winner = 1;
  assert.equal(disbandUnit(t.s, t.u.id), false);
  assert.equal(disbandUnit(t.s, 12345), false, 'unknown unit');
});

test('disbanding: in the fog the enemy does not see a unit disbanded far away', () => {
  const s = createGame({ seed: 3, fog: true, happenings: false });
  const mine = s.units.find((u) => u.owner === 0);
  disbandUnit(s, mine.id);
  const last = s.log.at(-1);
  assert.deepEqual(last.seen, [0]);
  assert.ok(logFor(s, 1).at(-1).hidden);
});

test('flanking: own units next to the defender raise the attack, capped, counterattack not boosted', () => {
  const s = createGame({ seed: 1, fog: false });
  const tiles = Object.values(s.tiles);
  for (const t of tiles) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 3);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  assert.equal(around.length, 6);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center);
  const me = mk(900, 0, around[0]);
  s.units = [me, foe];
  const alone = previewAttack(s, me, foe);
  assert.equal(alone.flank, 0);
  assert.equal(flankers(s, me, foe).length, 0, 'the attacker itself never counts');
  // an enemy unit next to the defender doesn't count, nor does an own unit two tiles away
  s.units.push(mk(902, 1, around[1]), mk(903, 0, { q: center.q + 2, r: center.r - 1 }));
  assert.equal(flankBonus(s, me, foe), 0);
  // own units next to the defender: +perUnit each, up to max
  s.units = [me, foe];
  let prev = alone.damage;
  for (let i = 1; i <= 5; i++) {
    s.units.push(mk(910 + i, 0, around[i]));
    const p = previewAttack(s, me, foe);
    assert.equal(flankers(s, me, foe).length, i);
    assert.ok(Math.abs(p.flank - FLANK.perUnit * Math.min(i, FLANK.max)) < 1e-9, `flank with ${i}`);
    assert.ok(p.damage >= prev, 'more flankers never do less damage');
    assert.ok(p.counter <= alone.counter, 'the counterattack is never stronger');
    prev = p.damage;
  }
  const full = previewAttack(s, me, foe);
  assert.ok(full.damage > alone.damage, `flanked ${full.damage} > alone ${alone.damage}`);
  // a ranged attacker standing away from the target gets the bonus too
  const archer = mk(950, 0, { q: center.q + 2, r: center.r - 1 }, 'archer');
  s.units.push(archer);
  assert.ok(Math.abs(flankBonus(s, archer, foe) - FLANK.perUnit * FLANK.max) < 1e-9);
  // the real attack deals the previewed flanked damage
  s.current = 0;
  s.units = s.units.filter((u) => u.id !== 950);
  const expected = previewAttack(s, me, foe).damage;
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(getUnit(s, foe.id) ? getUnit(s, foe.id).hp : 0, Math.max(0, UNIT_TYPES.warrior.hp - expected));
});

test('AI lines up melee strikes so every attacker gets the flank bonus, then strikes in plan order', () => {
  const s = createGame({ seed: 1, fog: false, difficulty: 'hard' });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.current = 1;
  const center = tileAt(s, 5, 4);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  // a tough veteran spearman of the player in the middle, three AI warriors two tiles away
  const foe = mk(901, 0, center, 'spearman');
  foe.xp = 99;
  const ring = Object.values(s.tiles).filter((t) => distance(t, center) === 2);
  const ais = [ring[0], ring[2], ring[4]].map((t, i) => mk(920 + i, 1, t));
  s.units = [foe, ...ais];
  const know = aiKnowledge(s, 1);
  const lined = [];
  for (const u of ais) {
    const plan = planStrike(s, u, know, new Map(), { lineUp: lined });
    assert.equal(typeof plan, 'object', 'a strike that does not kill alone is lined up');
    assert.equal(plan.targetId, foe.id);
    assert.ok(plan.damage > 0);
    lined.push(plan);
  }
  assert.equal(getUnit(s, foe.id).hp, UNIT_TYPES.spearman.hp, 'nobody has attacked yet');
  for (const u of ais) assert.equal(distance(getUnit(s, u.id), center), 1, 'all attackers stand next to the target');
  // the first strike now has the bonus of both others – striking one by one it would have had none
  const first = getUnit(s, lined[0].unitId);
  const p = previewAttack(s, first, foe);
  assert.ok(Math.abs(p.flank - 2 * FLANK.perUnit) < 1e-9, `first strike flanked: ${p.flank}`);
  const before = foe.hp;
  strikeLinedUp(s, lined);
  const left = getUnit(s, foe.id);
  assert.ok(!left || left.hp < before - p.damage, 'all lined-up attackers struck');
  for (const u of ais) { const a = getUnit(s, u.id); if (a) assert.ok(a.hasAttacked); }
});

test('AI line-up: a lone kill is struck at once, a doomed target is left to the lined-up attackers', () => {
  const s = createGame({ seed: 1, fog: false, difficulty: 'hard' });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.current = 1;
  const center = tileAt(s, 5, 4);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const foe = mk(901, 0, center);
  foe.hp = 1;
  const ring = Object.values(s.tiles).filter((t) => distance(t, center) === 2);
  const a = mk(920, 1, ring[0]);
  s.units = [foe, a];
  assert.equal(planStrike(s, a, aiKnowledge(s, 1), new Map(), { lineUp: [] }), true, 'the kill is made right away');
  assert.equal(getUnit(s, foe.id), undefined);
  // a target the lined-up strikes will already destroy is not picked again
  const foe2 = mk(902, 0, center);
  const b = mk(921, 1, ring[3]);
  s.units = [foe2, b];
  const doomed = [{ unitId: 999, targetId: foe2.id, damage: foe2.hp }];
  assert.equal(planStrike(s, b, aiKnowledge(s, 1), new Map(), { lineUp: doomed }), false);
  assert.deepEqual([getUnit(s, b.id).q, getUnit(s, b.id).r], [ring[3].q, ring[3].r], 'it did not move');
});

test('high ground: an attacker on hills against a unit below gets the bonus, stacks with flanking, counter not boosted', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 3);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center);
  const me = mk(900, 0, around[0]);
  s.units = [me, foe];
  const flat = previewAttack(s, me, foe);
  assert.equal(flat.high, 0);
  // attacker on hills, defender on plains: bonus
  tileAt(s, me.q, me.r).terrain = 'hills';
  assert.equal(highGroundBonus(s, me, foe), HIGH_GROUND.atkBonus);
  const up = previewAttack(s, me, foe);
  assert.equal(up.high, HIGH_GROUND.atkBonus);
  assert.ok(up.damage > flat.damage, `high ground ${up.damage} > flat ${flat.damage}`);
  // the counterattack is never stronger; the attacker's hills defense even weakens it
  assert.ok(up.counter <= flat.counter);
  // the defender's counter from below never gets the bonus, and both on hills = no bonus
  assert.equal(highGroundBonus(s, foe, me), 0);
  tileAt(s, foe.q, foe.r).terrain = 'hills';
  assert.equal(highGroundBonus(s, me, foe), 0);
  assert.equal(previewAttack(s, me, foe).high, 0);
  tileAt(s, foe.q, foe.r).terrain = 'plains';
  // works for a ranged attacker two tiles away, too
  const archer = mk(950, 0, { q: center.q + 2, r: center.r - 1 }, 'archer');
  tileAt(s, archer.q, archer.r).terrain = 'hills';
  assert.equal(highGroundBonus(s, archer, foe), HIGH_GROUND.atkBonus);
  // stacks additively with flanking
  s.units.push(mk(911, 0, around[1]));
  const both = previewAttack(s, me, foe);
  assert.ok(Math.abs(both.flank - FLANK.perUnit) < 1e-9);
  assert.ok(both.damage >= up.damage);
  // the real attack deals the previewed damage
  s.current = 0;
  const expected = previewAttack(s, me, foe).damage;
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(getUnit(s, foe.id) ? getUnit(s, foe.id).hp : 0, Math.max(0, UNIT_TYPES.warrior.hp - expected));
});

test('cavalry charge: a horseman that spent 2+ moves gets the bonus, not into forest, not for others, counter not boosted', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.factions = [null, null];
  s.current = 0;
  const center = tileAt(s, 5, 4);
  const mk = (id, owner, p, type) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center, 'warrior');
  const start = Object.values(s.tiles).find((t) => distance(t, center) === 3);
  const horse = mk(900, 0, start, 'horseman');
  s.units = [horse, foe];
  // fresh horseman: no charge yet
  assert.equal(movesSpent(s, horse), 0);
  assert.equal(chargeReady(s, horse), false);
  assert.equal(chargeBonus(s, horse, foe), 0);
  // one step is not enough, two are
  horse.movesLeft = UNIT_TYPES.horseman.move - 1;
  assert.equal(chargeBonus(s, horse, foe), 0);
  horse.movesLeft = UNIT_TYPES.horseman.move - CHARGE.minMoves;
  assert.equal(chargeBonus(s, horse, foe), CHARGE.atkBonus);
  // other unit types never charge
  const w = mk(902, 0, start, 'warrior');
  w.movesLeft = 0;
  assert.equal(chargeBonus(s, w, foe), 0);
  // no charge against a defender in forest
  tileAt(s, foe.q, foe.r).terrain = 'forest';
  assert.equal(chargeBonus(s, horse, foe), 0);
  tileAt(s, foe.q, foe.r).terrain = 'plains';
  // a real move of 2 tiles next to the target, then the attack: charge in the preview and the actual damage
  horse.movesLeft = UNIT_TYPES.horseman.move;
  const next = neighbors(center.q, center.r).find((n) => distance(n, start) === 2);
  assert.ok(moveUnit(s, horse.id, next.q, next.r));
  const h = getUnit(s, horse.id);
  assert.equal(chargeReady(s, h), true);
  const p = previewAttack(s, h, foe);
  assert.equal(p.charge, CHARGE.atkBonus);
  // compare with the same horseman standing still: more damage, the counter is not stronger
  const still = { ...h, movesLeft: UNIT_TYPES.horseman.move };
  const calm = previewAttack(s, still, foe);
  assert.equal(calm.charge, 0);
  assert.ok(p.damage > calm.damage, `charge ${p.damage} > standing ${calm.damage}`);
  assert.ok(p.counter <= calm.counter);
  assert.ok(attack(s, h.id, foe.id));
  assert.equal(getUnit(s, foe.id).hp, UNIT_TYPES.warrior.hp - p.damage);
  // after attacking the charge is spent
  assert.equal(chargeReady(s, getUnit(s, horse.id)), false);
});

test('cavalry charge: the AI counts the moves it spends on the approach', () => {
  const s = createGame({ seed: 1, fog: false, difficulty: 'hard' });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 5);
  s.factions = [null, null];
  s.current = 1;
  const center = tileAt(s, 5, 4);
  const mk = (id, owner, p, type) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const foe = mk(901, 0, center, 'warrior');
  const start = Object.values(s.tiles).find((t) => distance(t, center) === 3);
  const horse = mk(900, 1, start, 'horseman');
  s.units = [horse, foe];
  // what a charge from a neighbouring tile would deal
  const next = neighbors(center.q, center.r).find((n) => distance(n, start) === 2);
  const expected = previewAttack(s, { ...horse, q: next.q, r: next.r, movesLeft: horse.movesLeft - 2 }, foe);
  assert.equal(expected.charge, CHARGE.atkBonus);
  assert.equal(planStrike(s, horse, aiKnowledge(s, 1), new Map()), true);
  const h = getUnit(s, horse.id);
  assert.equal(distance(h, center), 1, 'the horseman rode up to the target');
  assert.ok(h.hasAttacked);
  assert.equal(getUnit(s, foe.id).hp, UNIT_TYPES.warrior.hp - expected.damage, 'the strike carried the charge');
});

test('enemy turn report: losses, wounded units, fallen attackers and lost cities from the enemy turn', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 3);
  const center = { q: 5, r: 4 };
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior', hp = UNIT_TYPES[type].hp) => ({ id, type, owner, q: p.q, r: p.r, hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  // own: a weak archer (dies), a tough spearman (wounded), a warrior that kills a weak attacker
  const weak = mk(900, 0, center, 'archer', 1);
  const tough = mk(901, 0, around[3], 'spearman');
  const strong = mk(902, 0, tileAt(s, 8, 4), 'warrior');
  const a1 = mk(910, 1, around[0], 'horseman');
  const a2 = mk(911, 1, around[2], 'warrior');
  const a3 = mk(912, 1, tileAt(s, 9, 4), 'archer', 1);
  s.units = [weak, tough, strong, a1, a2, a3];
  s.current = 1;
  const before = cloneState(s);
  assert.ok(attack(s, a1.id, weak.id));
  assert.ok(attack(s, a2.id, tough.id));
  assert.ok(attack(s, a3.id, strong.id));
  assert.ok(!getUnit(s, a3.id), 'the weak archer fell to the counter (precondition)');
  const events = drainEvents(s);
  const rep = turnReport(before, events, 0);
  assert.deepEqual(rep.lost, { archer: 1 });
  assert.equal(rep.wounded, 2, 'spearman and warrior survived their fights');
  assert.equal(rep.fell, 1);
  assert.deepEqual(rep.citiesLost, []);
  assert.deepEqual(rep.spots, [{ q: 5, r: 4, kind: 'lost' }]);
  assert.ok(reportIsBad(rep));
  const text = reportText(rep);
  assert.ok(text.startsWith('Enemy turn: you lost Archer.'), text);
  assert.ok(text.includes('2 units were wounded.') && text.includes('1 attacker fell'), text);
  // the report doesn't change `before`, and from the enemy's side nothing of this is "its" loss
  assert.equal(getUnit(before, weak.id).hp, 1);
  const theirs = turnReport(before, events, 1);
  assert.deepEqual(theirs.lost, {});
  assert.equal(reportText(theirs), '');

  // a wounded unit that is then destroyed counts only as lost; a city captured from the player is listed
  const s2 = createGame({ seed: 1, fog: false, happenings: false });
  for (const t of Object.values(s2.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const city = s2.cities.find((c) => c.owner === null);
  city.owner = 0;
  const near = neighbors(city.q, city.r).filter((p) => tileAt(s2, p.q, p.r));
  const guard = mk(950, 0, city, 'warrior', 2);
  const b1 = mk(960, 1, near[0], 'archer');
  const b2 = mk(961, 1, near[1], 'horseman');
  s2.units = [...s2.units.filter((u) => distance(u, city) > 3), guard, b1, b2];
  s2.current = 1;
  const before2 = cloneState(s2);
  attack(s2, b1.id, guard.id);
  if (getUnit(s2, guard.id)) attack(s2, b2.id, guard.id);
  assert.ok(!getUnit(s2, guard.id), 'guard destroyed (precondition)');
  const mover = getUnit(s2, b2.id) || getUnit(s2, b1.id);
  mover.movesLeft = 3; mover.hasAttacked = false;
  assert.ok(moveUnit(s2, mover.id, city.q, city.r));
  const rep2 = turnReport(before2, drainEvents(s2), 0);
  assert.deepEqual(rep2.lost, { warrior: 1 });
  assert.equal(rep2.wounded, 0);
  assert.deepEqual(rep2.citiesLost, [`the city ${city.name}`]);
  // the city was sacked too (see SACK): a quarter of the player's treasury, capped
  const sacked = Math.min(SACK.max, Math.floor(before2.gold[0] * SACK.share));
  assert.ok(sacked > 0, 'precondition: the player had gold to sack');
  assert.equal(rep2.sacked, sacked);
  assert.equal(reportText(rep2), `Enemy turn: you lost Warrior and the city ${city.name}. The enemy carried off ${sacked} gold from your treasury.`);

  // nothing happened to the player: no text; only attackers fell: not a bad report
  const quiet = { lost: {}, wounded: 0, fell: 0, citiesLost: [], spots: [] };
  assert.equal(reportText(quiet), '');
  assert.ok(!reportIsBad(quiet));
  assert.ok(!reportIsBad({ ...quiet, fell: 2 }));
  assert.equal(reportText({ ...quiet, lost: { warrior: 2, archer: 1 } }), 'Enemy turn: you lost Warrior ×2 and Archer.');
  assert.equal(reportText({ ...quiet, lost: { warrior: 1 }, citiesLost: ['the city A', 'your capital'] }),
    'Enemy turn: you lost Warrior, the city A and your capital.');
});

test('enemy turn report: a real AI turn gives a consistent report', () => {
  for (const seed of [3, 7, 11]) {
    const s = createGame({ seed, fog: true, happenings: false });
    for (let i = 0; i < 12 && s.winner === null; i++) {
      endTurn(s);
      drainEvents(s);
      const before = cloneState(s);
      const myBefore = s.units.filter((u) => u.owner === 0).length;
      runAITurn(s);
      const rep = turnReport(before, drainEvents(s), 0);
      const lost = Object.values(rep.lost).reduce((a, b) => a + b, 0);
      assert.equal(myBefore - s.units.filter((u) => u.owner === 0).length, lost, `seed ${seed} round ${i}`);
      assert.equal(rep.citiesLost.length, before.cities.filter((c) => c.owner === 0).length - s.cities.filter((c) => c.owner === 0).length);
      if (s.winner === null) endTurn(s);
    }
  }
});

test('last-seen markers: an enemy that leaves sight leaves a marker, seeing the tile again clears it', () => {
  const s = createGame({ seed: 1, fog: true, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 4, r: 4 }) > 6);
  const mk = (id, owner, q, r, type = 'warrior') => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  for (const [q, r] of [[0, 4], [2, 4], [4, 4], [5, 4], [6, 4], [10, 4]]) assert.ok(tileAt(s, q, r), `tile ${q},${r}`);
  const scout = mk(900, 0, 2, 4);
  const rider = mk(910, 1, 4, 4, 'horseman');
  const far = mk(911, 1, 10, 4, 'archer');
  s.units = [scout, rider, far];
  assert.deepEqual(updateSightings(s, 0).map((x) => x.unitId), [rider.id], 'only the unit in sight is remembered');
  assert.deepEqual(lastSeen(s, 0), [], 'a unit in sight is not a marker');

  // our unit walks away: the rider stays as a marker where it stood
  scout.q = 0;
  updateSightings(s, 0);
  assert.ok(!visibleTiles(s, 0).has(key(4, 4)), 'precondition: the rider is out of sight');
  const g = lastSeenAt(s, 0, 4, 4);
  assert.ok(g && g.unitId === rider.id && g.type === 'horseman' && g.owner === 1 && !g.left);
  assert.equal(lastSeenText(s, g), 'AI: Horseman – last seen here this turn (HP 10/10)');
  assert.ok(!lastSeen(s, 0).some((x) => x.unitId === far.id), 'a unit never seen leaves no marker');

  // markers age and are forgotten after SIGHTINGS.maxAge turns
  s.turn += SIGHTINGS.maxAge;
  updateSightings(s, 0);
  assert.ok(lastSeenAt(s, 0, 4, 4), 'still remembered at the maximum age');
  assert.ok(lastSeenText(s, g).includes(`${SIGHTINGS.maxAge} turns ago`));
  s.turn += 1;
  updateSightings(s, 0);
  assert.deepEqual(lastSeen(s, 0), [], 'forgotten when too old');

  // the rider walks out of sight: the marker sits on the first fogged tile of its path, not where it ended
  scout.q = 2;
  updateSightings(s, 0);
  s.current = 1;
  assert.ok(moveUnit(s, rider.id, 6, 4));
  const evs = drainEvents(s);
  const path = evs.find((e) => e.type === 'move').path;
  updateSightings(s, 0, evs);
  const seen = visibleTiles(s, 0);
  const walked = lastSeen(s, 0);
  assert.equal(walked.length, 1);
  assert.ok(walked[0].left && !seen.has(key(walked[0].q, walked[0].r)));
  const idx = path.findIndex((p) => p.q === walked[0].q && p.r === walked[0].r);
  assert.ok(idx > 0 && seen.has(key(path[idx - 1].q, path[idx - 1].r)), 'right after the last tile in sight');
  assert.ok(lastSeenText(s, walked[0]).includes('seen heading here'));

  // seeing the marked tile again with nobody there clears the marker
  s.current = 0;
  scout.q = walked[0].q - 2;
  updateSightings(s, 0);
  assert.ok(visibleTiles(s, 0).has(key(walked[0].q, walked[0].r)));
  assert.ok(!visibleTiles(s, 0).has(key(rider.q, rider.r)), 'precondition: the rider itself is still hidden');
  assert.deepEqual(lastSeen(s, 0), [], 'the marked tile is empty, so the marker is gone');
  // seeing the unit itself replaces the marker with its real position
  scout.q = 4;
  updateSightings(s, 0);
  assert.deepEqual(lastSeen(s, 0), []);
  assert.ok(s.sightings[0].some((x) => x.unitId === rider.id && x.q === rider.q && x.r === rider.r));

  // own units are never markers; no fog or a finished game: nothing; the state stays JSON
  assert.ok(!s.sightings[0].some((x) => x.owner === 0));
  assert.deepEqual(JSON.parse(JSON.stringify(s)).sightings, s.sightings);
  s.winner = 0;
  assert.deepEqual(updateSightings(s, 0), []);
  const open = createGame({ seed: 1, fog: false });
  assert.deepEqual(updateSightings(open, 0), []);
  assert.deepEqual(lastSeen(open, 0), []);

  // migration from version 16 adds empty markers
  const old = createGame({ seed: 2 });
  old.version = 16;
  delete old.sightings;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.sightings, [[], []]);
});

test('last-seen markers: real AI turns never put a marker on a tile in sight or keep one too long', () => {
  for (const seed of [3, 7, 11]) {
    const s = createGame({ seed, fog: true, happenings: false });
    updateSightings(s, 0);
    for (let i = 0; i < 15 && s.winner === null; i++) {
      endTurn(s);
      drainEvents(s);
      runAITurn(s);
      const events = drainEvents(s);
      if (s.winner === null) endTurn(s);
      drainEvents(s);
      updateSightings(s, 0, events);
      const seen = visibleTiles(s, 0);
      for (const g of lastSeen(s, 0)) {
        assert.ok(!seen.has(key(g.q, g.r)), `seed ${seed} round ${i}`);
        assert.ok(s.turn - g.turn <= SIGHTINGS.maxAge);
        assert.equal(g.owner, 1);
      }
      // the player's units step forward a little so sight changes
      for (const u of s.units.filter((x) => x.owner === 0)) {
        const to = [...reachable(s, u).keys()][0];
        if (to) { const [q, r] = to.split(',').map(Number); moveUnit(s, u.id, q, r); }
      }
      updateSightings(s, 0, drainEvents(s));
    }
  }
});

test('army overview lists own units by status with a fog-safe location', async () => {
  const s = createGame({ seed: 5 });
  const mine = s.units.filter((u) => u.owner === 0).sort((x, y) => x.id - y.id);
  const capital = s.cities.find((c) => c.owner === 0 && c.capital);
  const enemyCity = s.cities.find((c) => c.owner === 1);
  // a fresh game: every own unit is ready, enemy units are not listed
  let ov = armyOverview(s, 0);
  assert.equal(ov.rows.length, mine.length);
  assert.ok(ov.rows.every((r) => r.status === 'ready' && s.units.find((u) => u.id === r.id).owner === 0));
  assert.equal(ov.counts.ready, mine.length);
  assert.deepEqual(Object.keys(ov.counts), Object.keys(ARMY_STATUS));

  // statuses: fortified, done, marching (order and no moves left), ready
  const [a, b] = mine;
  const c = spawnUnit(s, 'archer', 0, capital.q, capital.r);
  const d = spawnUnit(s, 'scout', 0, capital.q, capital.r);
  d.movesLeft = 3; // freshly recruited units wait a turn
  a.fortified = true;
  b.movesLeft = 0; b.hasAttacked = true;
  c.movesLeft = 0; c.hasAttacked = true; c.goto = { q: enemyCity.q, r: enemyCity.r };
  assert.equal(unitStatus(s, a), 'fortified');
  assert.equal(unitStatus(s, b), 'done');
  assert.equal(unitStatus(s, c), 'marching');
  assert.equal(unitStatus(s, d), 'ready');
  ov = armyOverview(s, 0);
  assert.deepEqual(ov.rows.map((r) => r.id), [d.id, c.id, a.id, b.id], 'ready → marching → fortified → done');
  assert.deepEqual(ov.counts, { ready: 1, marching: 1, fortified: 1, patrol: 0, follow: 0, sentry: 0, skipped: 0, done: 1 });
  // the ready list agrees with Tab
  assert.deepEqual(ov.rows.filter((r) => r.status === 'ready').map((r) => r.id), activeUnits(s, 0).map((u) => u.id));
  const row = ov.rows.find((r) => r.id === c.id);
  assert.equal(row.name, 'Archer'); assert.equal(row.symbol, 'A'); assert.equal(row.maxHp, UNIT_TYPES.archer.hp);

  // location: in a city, n tiles from the nearest explored city; an unexplored enemy city is never named
  assert.equal(unitWhere(s, d), `in ${capital.name}`);
  const fogged = s.cities.filter((x) => !exploredTiles(s, 0).has(key(x.q, x.r)));
  assert.ok(fogged.some((x) => x.id === enemyCity.id), 'the enemy capital starts in the fog');
  d.q = enemyCity.q; d.r = enemyCity.r; // stand on the enemy capital without exploring it
  const w = unitWhere(s, d);
  assert.ok(!fogged.some((x) => w.includes(x.name)), `fogged city named: ${w}`);
  assert.match(w, /^\d+ tiles? from /);
  s.fog = false;
  assert.equal(unitWhere(s, d), `in ${enemyCity.name}`, 'without fog every city is known');
  const n = neighbors(capital.q, capital.r).find((p) => !s.cities.some((x) => distance(x, p) === 0));
  d.q = n.q; d.r = n.r;
  assert.equal(unitWhere(s, d), `1 tile from ${capital.name}`);
  // recovery: healthy units need no rest; a wounded one shows the forecast's turns to full, the summary the slowest
  assert.ok(ov.rows.every((r) => r.healIn === 0));
  assert.deepEqual(ov.recovery, { wounded: 0, longest: 0 });
  a.hp = 4; c.hp = 7;
  ov = armyOverview(s, 0);
  const { healForecast } = await import('../src/game.js');
  assert.equal(ov.rows.find((r) => r.id === a.id).healIn, healForecast(s, a).turns);
  assert.equal(ov.rows.find((r) => r.id === c.id).healIn, healForecast(s, c).turns);
  assert.deepEqual(ov.recovery, { wounded: 2, longest: Math.max(healForecast(s, a).turns, healForecast(s, c).turns) });
  // out in the winter wild it doesn't heal soon: null, and so is the slowest
  const cold = { ...s, turn: 10, fog: false };
  const far = Object.values(s.tiles).find((t) => TERRAIN[t.terrain].passable && territoryOwner(s, t.q, t.r) === undefined && !unitAt(s, t.q, t.r));
  const keep = { q: c.q, r: c.r };
  c.q = far.q; c.r = far.r; c.hp = 2;
  const ovc = armyOverview(cold, 0);
  const slow = healForecast(cold, c).turns;
  assert.ok(slow === null || slow > healForecast(s, c).turns, 'the frost slows it down');
  assert.equal(ovc.rows.find((r) => r.id === c.id).healIn, slow);
  const coldA = healForecast(cold, a).turns;
  assert.equal(ovc.recovery.longest, slow === null || coldA === null ? null : Math.max(slow, coldA));
  c.hp = 1;
  assert.equal(healForecast(cold, c, 3).turns, null);
  c.q = keep.q; c.r = keep.r; c.hp = 7;
  ov = armyOverview(s, 0);
  // no unit, no rows; the overview is plain JSON
  s.units = s.units.filter((u) => u.owner !== 0);
  assert.deepEqual(armyOverview(s, 0).rows, []);
  assert.deepEqual(JSON.parse(JSON.stringify(ov)), ov);
});

test('ancient ruins: placed fairly in pairs on every map size, deterministic', () => {
  for (const size of Object.keys(MAP_SIZES)) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = createGame({ seed, size });
      const ruins = Object.values(s.tiles).filter((t) => t.ruin);
      const [home, away] = s.cities;
      const pairs = Math.max(1, Math.round((s.cols * s.rows) / RUINS.perPair));
      assert.ok(ruins.length >= 2 && ruins.length <= pairs * 2 && ruins.length % 2 === 0, `${size}/${seed}: ${ruins.length} ruins`);
      const near = ruins.filter((t) => distance(t, home) < distance(t, away));
      assert.equal(near.length * 2, ruins.length, `${size}/${seed}: half the ruins on each side`);
      // fair: the distances to "their" capital match within 1 per pair
      const own = (t) => Math.min(distance(t, home), distance(t, away));
      const a = near.map(own).sort((x, y) => x - y);
      const b = ruins.filter((t) => !near.includes(t)).map(own).sort((x, y) => x - y);
      assert.ok(Math.abs(a.reduce((x, y) => x + y, 0) - b.reduce((x, y) => x + y, 0)) <= a.length, `${size}/${seed}: fair distances`);
      for (const t of ruins) {
        assert.ok(TERRAIN[t.terrain].passable && !t.resource, 'on passable land without a resource');
        assert.ok(s.cities.every((c) => distance(c, t) >= RUINS.minCityDist), 'away from cities');
        assert.ok(own(t) >= RUINS.minCapitalDist, 'away from capitals');
        assert.ok(pathExists(s.tiles, home, t), 'reachable');
        assert.ok(ruins.every((o) => o === t || distance(o, t) >= RUINS.minRuinDist), 'apart from each other');
      }
      const again = createGame({ seed, size });
      assert.deepEqual(Object.values(again.tiles).filter((t) => t.ruin).map((t) => key(t.q, t.r)), ruins.map((t) => key(t.q, t.r)));
    }
  }
});

// A game with one ruin of the given kind at a free tile near the player's capital (rewards depend on the
// tile, so we look for a tile of that kind) and a player unit on a neighbour ready to step onto it.
function ruinSetup(kind, { fog = true, seed = 5 } = {}) {
  const s = createGame({ seed, fog, happenings: false });
  for (const t of Object.values(s.tiles)) delete t.ruin;
  const capital = s.cities[0];
  const tile = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r)
    && !s.cities.some((c) => distance(c, t) < 2) && distance(t, capital) <= 4 && ruinKind(s, t.q, t.r) === kind
    && neighbors(t.q, t.r).filter((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r)).length >= 3);
  assert.ok(tile, `no tile for ${kind}`);
  tile.ruin = true;
  const from = neighbors(tile.q, tile.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r)
    && stepCost(s, n, tile) <= 2 && !s.cities.some((c) => distance(c, n) === 0));
  const u = spawnUnit(s, 'warrior', 0, from.q, from.r);
  u.movesLeft = 4; u.hasAttacked = false;
  drainEvents(s);
  return { s, tile, u };
}

test('ancient ruins: each reward, the event replays and the move cannot be undone', () => {
  // treasure
  let { s, tile, u } = ruinSetup('treasure');
  const gold = s.gold[0];
  let before = cloneState(s);
  assert.ok(ruinBelieved(s, tile.q, tile.r, 0));
  assert.ok(moveUnit(s, u.id, tile.q, tile.r));
  let evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'ruin');
  assert.equal(ev.kind, 'treasure');
  assert.equal(s.gold[0], gold + RUINS.kinds.treasure.gold);
  assert.ok(!tile.ruin && tile.ruinGone.includes(0));
  assert.ok(!ruinBelieved(s, tile.q, tile.r, 0));
  assert.match(logFor(s, 0).at(-1).msg, /explored ancient ruins – Treasure \(\+15 gold\)/);
  assert.equal(isUndoableMove(before, s, evs, 0), false, 'looting a ruin is not undoable');
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.ok(!tileAt(before, tile.q, tile.r).ruin);
  // stepping on the same tile again gives nothing
  const g2 = s.gold[0];
  assert.equal(exploreRuin(s, getUnit(s, u.id)), null);
  assert.equal(s.gold[0], g2);

  // training: +3 xp → Veteran, with the promotion heal
  ({ s, tile, u } = ruinSetup('training'));
  u.hp = 5;
  before = cloneState(s);
  moveUnit(s, u.id, tile.q, tile.r);
  assert.equal(u.xp, RUINS.kinds.training.xp);
  assert.equal(rankOf(u), 1);
  assert.equal(u.hp, 5 + XP.promotionHeal);
  for (const e of drainEvents(s)) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));

  // map: everything within the radius becomes explored
  ({ s, tile, u } = ruinSetup('map'));
  moveUnit(s, u.id, tile.q, tile.r);
  const exp = exploredTiles(s, 0);
  for (const t of Object.values(s.tiles)) {
    if (distance(t, tile) <= RUINS.kinds.map.radius) assert.ok(exp.has(key(t.q, t.r)), 'mapped');
  }
  assert.ok(drainEvents(s).find((e) => e.type === 'ruin').revealed > 0);
  // without fog an old map would be useless, so it's treasure instead
  ({ s, tile, u } = ruinSetup('map', { fog: false }));
  const g3 = s.gold[0];
  moveUnit(s, u.id, tile.q, tile.r);
  assert.equal(s.gold[0], g3 + RUINS.kinds.treasure.gold);

  // recruits: a new warrior next to the explorer, replayed by the spawn event
  ({ s, tile, u } = ruinSetup('recruits'));
  const count = s.units.filter((x) => x.owner === 0).length;
  before = cloneState(s);
  moveUnit(s, u.id, tile.q, tile.r);
  const mine = s.units.filter((x) => x.owner === 0);
  assert.equal(mine.length, count + 1);
  const recruit = mine.find((x) => x.id === s.nextUnitId - 1);
  assert.equal(recruit.type, 'warrior');
  assert.equal(distance(recruit, tile), 1);
  assert.ok(!s.cities.some((c) => distance(c, recruit) === 0), 'not in a city');
  for (const e of drainEvents(s)) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  // with no free tile around, treasure instead
  // (the unit is put straight onto the ruin, so the tile it came from doesn't count as free)
  ({ s, tile, u } = ruinSetup('recruits'));
  u.q = tile.q; u.r = tile.r;
  for (const n of neighbors(tile.q, tile.r)) {
    if (isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r)) spawnUnit(s, 'scout', 0, n.q, n.r);
  }
  const g4 = s.gold[0];
  const n4 = s.units.length;
  assert.equal(exploreRuin(s, u).kind, 'treasure');
  assert.equal(s.gold[0], g4 + RUINS.kinds.treasure.gold);
  assert.equal(s.units.length, n4);
  assert.doesNotThrow(() => JSON.stringify(s));
});

test('ancient ruins: a ruin looted in the fog stays on the map until seen, the AI goes for known ruins', () => {
  const { s, tile } = ruinSetup('treasure');
  // send the player's units away so the ruin is out of sight, then let an AI unit loot it
  s.units = s.units.filter((x) => x.owner !== 0);
  const far = s.cities[1];
  spawnUnit(s, 'warrior', 0, far.q, far.r); // the player needs a unit somewhere (sees only far away)
  s.current = 1;
  const n = neighbors(tile.q, tile.r).find((p) => isPassable(s, p.q, p.r) && !unitAt(s, p.q, p.r)
    && !visibleTiles(s, 0).has(key(p.q, p.r)));
  const ai = spawnUnit(s, 'scout', 1, n.q, n.r);
  ai.movesLeft = 3; ai.hasAttacked = false;
  updateExplored(s, 0);
  assert.ok(!visibleTiles(s, 0).has(key(tile.q, tile.r)), 'the ruin is out of the player\'s sight');
  assert.ok(goalsFor(s, ai).some((g) => g.ruin && g.q === tile.q && g.r === tile.r), 'the AI wants the ruin');
  assert.ok(moveUnit(s, ai.id, tile.q, tile.r));
  assert.deepEqual(tile.ruinGone, [1]);
  assert.ok(ruinBelieved(s, tile.q, tile.r, 0), 'the player still believes in the ruin');
  assert.ok(!ruinBelieved(s, tile.q, tile.r, 1));
  assert.ok(!logFor(s, 0).some((e) => /ruins/.test(e.msg)), 'the chronicle hides it');
  assert.ok(logFor(s, 1).some((e) => /ruins/.test(e.msg)));
  assert.ok(!goalsFor(s, ai).some((g) => g.ruin), 'a looted ruin is no goal any more');
  // when the player sees the tile again, they learn the ruin is gone
  s.current = 0;
  spawnUnit(s, 'warrior', 0, n.q, n.r); // the tile the AI scout came from is free again
  updateExplored(s, 0);
  assert.ok(!ruinBelieved(s, tile.q, tile.r, 0));
  assert.deepEqual(tile.ruinGone, [0, 1]);

  // migration from version 17: old maps have no ruins
  const old = createGame({ seed: 2 });
  old.version = 17;
  for (const t of Object.values(old.tiles)) delete t.ruin;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.ok(!Object.values(m.tiles).some((t) => t.ruin));
});

test('ancient ruins: AI armies loot ruins over a real game', () => {
  let looted = 0;
  for (const seed of [2, 6, 9]) {
    const s = createGame({ seed, happenings: false });
    const start = Object.values(s.tiles).filter((t) => t.ruin).length;
    for (let i = 0; i < 40 && s.winner === null; i++) {
      runAITurn(s);
      drainEvents(s);
      endTurn(s);
    }
    looted += start - Object.values(s.tiles).filter((t) => t.ruin).length;
    for (const t of Object.values(s.tiles)) if (t.ruinGone) assert.ok(!t.ruin && t.ruinGone.length >= 1);
  }
  assert.ok(looted >= 3, `only ${looted} ruins looted`);
});

test('auto-explore: a unit walks into the fog turn by turn until nothing reachable is left', () => {
  for (const seed of [31, 7]) {
    const s = createGame({ seed, size: 'medium', happenings: false });
    s.units = s.units.filter((u) => u.owner === 0);
    const u = s.units.find((x) => x.type === 'warrior');
    const t = exploreTarget(s, u);
    assert.ok(t && t.gain > 0, 'something to explore at the start');
    const known = exploredTiles(s, 0);
    for (let i = 1; i < t.path.length; i++) assert.equal(distance(t.path[i - 1], t.path[i]), 1);
    assert.ok(t.path.every((p) => known.has(key(p.q, p.r))), 'the route uses only explored tiles');
    assert.ok(canExplore(s, u));
    const foreign = new Set(s.cities.filter((c) => c.owner !== 0).map((c) => key(c.q, c.r)));
    let size = known.size;
    const from = { q: u.q, r: u.r };
    assert.equal(setExplore(s, u.id), 'moved');
    assert.ok(u.explore && (u.q !== from.q || u.r !== from.r), 'it walked right away');
    assert.equal(unitStatus(s, u), u.movesLeft > 0 ? 'ready' : 'marching');
    assert.ok(unitSummary(s, u).exploring);
    assert.ok(!canExplore(s, u), 'already exploring');
    let result = 'moved';
    let turns = 1;
    while (result !== 'done' && turns < 80) {
      endTurn(s); endTurn(s); // the AI has no units
      const out = runOrders(s, 0);
      assert.equal(out.length, 1);
      result = out[0].result;
      assert.notEqual(result, 'interrupted');
      assert.ok(!foreign.has(key(u.q, u.r)), 'never enters a foreign city');
      const now = exploredTiles(s, 0).size;
      assert.ok(now >= size);
      size = now;
      turns++;
    }
    assert.equal(result, 'done', `seed ${seed}: exploring ended`);
    assert.ok(!u.explore && exploreTarget(s, u) === null && !canExplore(s, u));
    assert.ok(exploredTiles(s, 0).size > Object.keys(s.tiles).length * 0.5, 'most of the map got explored');
    assert.ok(JSON.parse(JSON.stringify(s)));
  }
});

test('auto-explore: stops for enemies, cancelled by manual actions, ruins attract, no fog = nothing to do', () => {
  const base = createGame({ seed: 31, happenings: false });
  base.units = base.units.filter((x) => x.owner === 0);
  // an enemy in sight at the start of the turn stops the order without moving
  let s = cloneState(base);
  let u = s.units.find((x) => x.type === 'warrior');
  setExplore(s, u.id);
  assert.ok(u.explore);
  endTurn(s); endTurn(s);
  const spot = neighbors(u.q, u.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  const at = { q: u.q, r: u.r };
  assert.deepEqual(runOrders(s, 0), [{ unitId: u.id, result: 'interrupted' }]);
  assert.ok(!u.explore && u.q === at.q && u.r === at.r);
  // a manual move, fortify and cancelOrder end it
  s = cloneState(base);
  u = s.units.find((x) => x.type === 'warrior');
  setExplore(s, u.id);
  endTurn(s); endTurn(s);
  const [k] = reachable(s, u).keys();
  const [mq, mr] = k.split(',').map(Number);
  moveUnit(s, u.id, mq, mr);
  assert.ok(!u.explore);
  endTurn(s); endTurn(s);
  setExplore(s, u.id);
  cancelOrder(s, u.id);
  assert.ok(!u.explore);
  const w = s.units.find((x) => x.id !== u.id && canFortify(s, x));
  if (w) { w.explore = true; fortify(s, w.id); assert.ok(!w.explore); }
  // only the AI's turn: no explore for a unit of the other player
  s = cloneState(base);
  u = s.units.find((x) => x.type === 'warrior');
  endTurn(s);
  assert.ok(!canExplore(s, u) && setExplore(s, u.id) === null);
  // a believed ruin counts as RUINS bonus even when all land is known
  s = cloneState(base);
  u = s.units.find((x) => x.type === 'warrior');
  for (const t of Object.values(s.tiles)) delete t.ruin;
  s.explored[0] = Object.keys(s.tiles).sort();
  assert.equal(exploreTarget(s, u), null, 'nothing left without ruins');
  const ruinAt = [...reachable(s, u).keys()].map((x) => x.split(',').map(Number))
    .find(([q, r]) => !s.cities.some((c) => c.q === q && c.r === r));
  s.tiles[key(ruinAt[0], ruinAt[1])].ruin = true;
  const rt = exploreTarget(s, u);
  assert.ok(rt && rt.q === ruinAt[0] && rt.r === ruinAt[1] && rt.gain === EXPLORE.ruinBonus);
  assert.equal(setExplore(s, u.id), 'done', 'it loots the ruin and has nothing left');
  assert.ok(!s.tiles[key(ruinAt[0], ruinAt[1])].ruin);
  // without fog there is nothing to explore
  const nf = createGame({ seed: 31, fog: false });
  const nu = nf.units.find((x) => x.owner === 0);
  assert.equal(exploreTarget(nf, nu), null);
  assert.ok(!canExplore(nf, nu));
  // key X, migration
  assert.equal(keyAction('x').type, 'explore');
  assert.equal(keyAction('X').type, 'explore');
  const old = createGame({ seed: 2 });
  old.version = 18;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

// A game where only the given unit stands on a resource of the enemy capital. raider = owner of the unit.
function pillageSetup(raider, kind, { type = 'warrior', seed = 5, fog = false } = {}) {
  const s = createGame({ seed, fog, happenings: false });
  s.units = [];
  for (const c of s.cities) c.size = GROWTH.maxSize; // fully grown, so city growth can't change incomes mid-test
  const victimCap = s.cities.find((c) => c.capital && c.owner === 1 - raider);
  const tile = cityResources(s, victimCap).find((t) => t.resource === kind);
  assert.ok(tile, `no ${kind} at the capital`);
  s.current = raider;
  const u = spawnUnit(s, type, raider, tile.q, tile.r);
  u.movesLeft = 1; u.hasAttacked = false;
  drainEvents(s);
  return { s, u, tile, victimCap };
}

test('pillage: who can, gold, lost income and discount, the event replays, recovery after the owner\'s 4 turns', () => {
  // the player raids the AI's gold mine
  let { s, u, tile, victimCap } = pillageSetup(0, 'gold');
  const income = incomeOf(s, 1);
  const gold = s.gold[0];
  assert.ok(canPillage(s, u));
  const before = cloneState(s);
  const ev = pillage(s, u.id);
  assert.equal(ev.type, 'pillage');
  assert.equal(ev.victim, 1);
  assert.equal(s.gold[0], gold + PILLAGE.gold);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(isPillaged(s, tile));
  assert.equal(incomeOf(s, 1), income - RESOURCES.gold.income);
  assert.equal(cityIncome(victimCap, s), cityIncome(victimCap, before) - RESOURCES.gold.income);
  assert.ok(!canPillage(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, /pillaged gold mine near .* \(\+6 gold, out of use for 4 turns\)/);
  // replaying the event gives the same state
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(tileAt(before, tile.q, tile.r).pillagedUntil, tile.pillagedUntil);
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(getUnit(before, u.id).movesLeft, 0);
  assert.equal(isUndoableMove(cloneState(s), s, evs, 0), false);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(s)));
  // the AI misses exactly PILLAGE.turns of its incomes, then the mine works again and the field is gone
  let missed = 0;
  for (let i = 0; i < 2 * (PILLAGE.turns + 2); i++) {
    const g = s.gold[1];
    endTurn(s);
    if (s.current !== 1) continue;
    const got = s.gold[1] - g;
    if (got === incomeOf(s, 1) && isPillaged(s, tile)) missed++;
    else assert.equal(got, income);
  }
  assert.equal(missed, PILLAGE.turns);
  assert.ok(!isPillaged(s, tile));
  assert.equal(tile.pillagedUntil, undefined);

  // the AI raids the player's horses: horsemen are no longer cheaper, the player misses its 4 turns too
  ({ s, u, tile, victimCap } = pillageSetup(1, 'horses'));
  const cheap = unitCost(s, victimCap, 'horseman');
  assert.ok(pillage(s, u.id));
  assert.equal(unitCost(s, victimCap, 'horseman'), cheap + RESOURCES.horses.discount.horseman);
  let pillagedTurns = 0;
  for (let i = 0; i < 2 * (PILLAGE.turns + 2); i++) {
    endTurn(s);
    if (s.current === 0 && isPillaged(s, tile)) {
      pillagedTurns++;
      assert.equal(pillageTurnsLeft(s, tile), PILLAGE.turns - pillagedTurns + 1);
    }
  }
  assert.equal(pillagedTurns, PILLAGE.turns);
  assert.equal(unitCost(s, victimCap, 'horseman'), cheap);
  // the enemy turn report tells the player
  ({ s, u, tile } = pillageSetup(1, 'gold'));
  const b2 = cloneState(s);
  pillage(s, u.id);
  const rep = turnReport(b2, drainEvents(s), 0);
  assert.equal(rep.pillaged, 1);
  assert.deepEqual(rep.spots, [{ q: tile.q, r: tile.r, kind: 'pillage' }]);
  assert.equal(reportText(rep), 'Enemy turn: A resource of yours was pillaged.');
  assert.ok(reportIsBad(rep));
  assert.equal(turnReport(b2, [], 0).pillaged, 0);

  // who can't: a scout, a unit that attacked or has no moves, not on the owner's turn, own or neutral land
  ({ s, u } = pillageSetup(0, 'gold', { type: 'scout' }));
  assert.ok(!canPillage(s, u));
  ({ s, u } = pillageSetup(0, 'gold'));
  u.hasAttacked = true;
  assert.ok(!canPillage(s, u));
  u.hasAttacked = false; u.movesLeft = 0;
  assert.ok(!canPillage(s, u));
  u.movesLeft = 1; s.current = 1;
  assert.equal(pillage(s, u.id), null);
  ({ s, u, victimCap } = pillageSetup(0, 'gold'));
  assert.ok(canPillage(s, u));
  victimCap.owner = 0;
  assert.ok(!canPillage(s, u), 'own territory');
  victimCap.owner = null;
  assert.ok(!canPillage(s, u), 'neutral territory');
  // a unit on a tile without a resource
  ({ s, u } = pillageSetup(0, 'gold'));
  const plain = Object.values(s.tiles).find((t) => !t.resource && isPassable(s, t.q, t.r) && territoryOwner(s, t.q, t.r) === 1 && !cityAt(s, t.q, t.r));
  u.q = plain.q; u.r = plain.r;
  assert.ok(!canPillage(s, u));
  // a fortified unit or one with an order loses it
  ({ s, u } = pillageSetup(0, 'gold'));
  u.fortified = true; u.goto = { q: 0, r: 0 };
  pillage(s, u.id);
  assert.ok(!u.fortified && !u.goto);

  // migration from version 19
  const old = createGame({ seed: 3 });
  old.version = 19;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

import { DIFFICULTY as GATE_DIFFICULTY } from '../src/rules.js';
// AI open gates off for one test (restored afterwards): scenarios that test another AI behaviour next to an empty
// player city would otherwise see the AI simply walk into the city.
function gatesOff(t) {
  const before = Object.fromEntries(Object.entries(GATE_DIFFICULTY).map(([k, d]) => [k, d.gates]));
  for (const d of Object.values(GATE_DIFFICULTY)) d.gates = false;
  t.after(() => { for (const [k, v] of Object.entries(before)) GATE_DIFFICULTY[k].gates = v; });
}

test('pillage: the AI raids enemy resources it stands on or walks to, but not pillaged ones', (ctx) => {
  gatesOff(ctx); // the scenario leaves a player city empty within the AI's reach – AI open gates would take it first
  // an AI horseman standing on the player's gold mine with nothing to attack pillages it
  let { s, u, tile } = pillageSetup(1, 'gold');
  u.movesLeft = 4;
  runAITurn(s);
  assert.ok(isPillaged(s, tile), 'pillaged');
  assert.ok(drainEvents(s).some((e) => e.type === 'pillage' && e.unitId === u.id && e.gold === PILLAGE.gold));
  assert.ok(s.log.some((e) => /AI: Warrior pillaged/.test(e.msg)));
  // a horseman a few tiles away from a known enemy resource gets it as a goal, a pillaged one is not a goal
  ({ s, u, tile } = pillageSetup(1, 'gold', { type: 'horseman' }));
  const know = aiKnowledge(s, 1);
  const away = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, tile) === 2 && !cityAt(s, t.q, t.r));
  u.q = away.q; u.r = away.r;
  assert.ok(pillageGoals(s, u, know).some((g) => g.q === tile.q && g.r === tile.r));
  assert.ok(goalsFor(s, u, know).some((g) => g.pillage));
  tile.pillagedUntil = s.turn + 2;
  assert.ok(!pillageGoals(s, u, know).some((g) => g.q === tile.q && g.r === tile.r));
  // own resources and far ones are never goals
  for (const g of pillageGoals(s, u, know)) {
    assert.ok(distance(g, u) <= PILLAGE_DETOUR);
    assert.equal(territoryOwner(s, g.q, g.r), 0);
  }
  // real games stay consistent: replays still match and pillaged tiles always recover
  for (const seed of [2, 6]) {
    const g = createGame({ seed, happenings: false });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g); // both sides played by the AI
      endTurn(g);
      for (const t of Object.values(g.tiles)) {
        if (t.pillagedUntil !== undefined) assert.ok(t.pillagedUntil - g.turn <= PILLAGE.turns + 1);
      }
    }
  }
});

// The AI pillaged the player's resource; a player unit then stands on it, ready to repair.
function repairSetup(kind = 'gold', { type = 'warrior' } = {}) {
  const { s, u: raider, tile, victimCap } = pillageSetup(1, kind);
  assert.ok(pillage(s, raider.id));
  s.units = s.units.filter((x) => x.id !== raider.id);
  drainEvents(s);
  s.current = 0;
  const u = spawnUnit(s, type, 0, tile.q, tile.r);
  u.movesLeft = 1; u.hasAttacked = false;
  drainEvents(s);
  return { s, u, tile, cap: victimCap };
}

test('repair: an own unit rebuilds a pillaged resource for gold, income returns at once, the event replays', () => {
  let { s, u, tile, cap } = repairSetup('gold');
  const income = incomeOf(s, 0);
  const gold = s.gold[0];
  assert.ok(isPillaged(s, tile));
  assert.ok(canRepair(s, u));
  const before = cloneState(s);
  const ev = repair(s, u.id);
  assert.equal(ev.type, 'repair');
  assert.equal(ev.gold, REPAIR.gold);
  assert.ok(ev.saved >= 1);
  assert.equal(s.gold[0], gold - REPAIR.gold);
  assert.ok(!isPillaged(s, tile));
  assert.equal(tile.pillagedUntil, undefined, 'the field is gone');
  assert.equal(incomeOf(s, 0), income + RESOURCES.gold.income);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canRepair(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, /^You: Warrior repaired gold mine near .* \(−3 gold\)$/);
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(isUndoableMove(cloneState(s), s, evs, 0), false);
  assert.equal(soundFor(ev, 0), 'repair');
  assert.ok(SOUND_NAMES.includes('repair'));
  // a repaired resource can be pillaged again
  s.current = 1;
  s.units = s.units.filter((x) => x.id !== u.id);
  const again = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  again.movesLeft = 1; again.hasAttacked = false;
  assert.ok(canPillage(s, again));
  // horses: the discount is back right away; scouts can repair too
  ({ s, u, cap } = repairSetup('horses', { type: 'scout' }));
  const dear = unitCost(s, cap, 'horseman');
  assert.ok(repair(s, u.id));
  assert.equal(unitCost(s, cap, 'horseman'), dear - RESOURCES.horses.discount.horseman);

  // who can't: no gold, attacked, no moves, not own turn, a working resource, enemy territory
  ({ s, u } = repairSetup());
  s.gold[0] = REPAIR.gold - 1;
  assert.ok(!canRepair(s, u));
  assert.ok(canRepair(s, u, { affordable: false }), 'the button shows, disabled');
  assert.equal(repair(s, u.id), null);
  s.gold[0] = 50;
  u.hasAttacked = true;
  assert.ok(!canRepair(s, u));
  u.hasAttacked = false; u.movesLeft = 0;
  assert.ok(!canRepair(s, u));
  u.movesLeft = 1; s.current = 1;
  assert.ok(!canRepair(s, u));
  s.current = 0;
  ({ s, u, tile, cap } = repairSetup());
  delete tile.pillagedUntil;
  assert.ok(!canRepair(s, u), 'nothing to repair');
  ({ s, u, tile, cap } = repairSetup());
  cap.owner = 1; // the land now belongs to the enemy
  assert.ok(!canRepair(s, u), 'not in enemy territory');
  // orders and fortification are dropped
  ({ s, u } = repairSetup());
  u.fortified = true; u.goto = { q: 0, r: 0 };
  repair(s, u.id);
  assert.ok(!u.fortified && !u.goto);
  // key R
  assert.deepEqual(keyAction('r'), { type: 'repair' });
  assert.deepEqual(keyAction('R'), { type: 'repair' });
});

test('repair: the AI walks back to its pillaged resources and repairs them', () => {
  // the player pillages the AI's gold mine; an AI warrior standing on it repairs it on its turn
  let { s, u: raider, tile } = pillageSetup(0, 'gold');
  assert.ok(pillage(s, raider.id));
  s.units = s.units.filter((x) => x.id !== raider.id);
  endTurn(s);
  assert.equal(s.current, 1);
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  w.movesLeft = 1; w.hasAttacked = false;
  s.gold[1] = 40;
  drainEvents(s);
  runAITurn(s);
  assert.ok(!isPillaged(s, tile), 'repaired');
  assert.ok(drainEvents(s).some((e) => e.type === 'repair' && e.unitId === w.id));
  // a unit nearby gets it as a goal; a resource that recovers next round, a far one or an enemy one does not
  ({ s, u: raider, tile } = pillageSetup(0, 'gold'));
  pillage(s, raider.id);
  s.current = 1;
  const away = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, tile) === 2 && !cityAt(s, t.q, t.r));
  const h = spawnUnit(s, 'horseman', 1, away.q, away.r);
  assert.ok(repairGoals(s, h).some((g) => g.q === tile.q && g.r === tile.r && g.repair));
  assert.ok(goalsFor(s, h, aiKnowledge(s, 1)).some((g) => g.repair));
  for (const g of repairGoals(s, h)) {
    assert.ok(distance(g, h) <= REPAIR_DETOUR);
    assert.equal(territoryOwner(s, g.q, g.r), 1);
  }
  tile.pillagedUntil = s.turn + 1;
  assert.ok(!repairGoals(s, h).some((g) => g.q === tile.q && g.r === tile.r), 'recovers soon anyway');
  // real AI-vs-AI games: pillaged resources get repaired now and then, the state stays consistent
  let repairs = 0;
  for (const seed of [2, 3, 4, 6, 9, 10, 12, 14]) {
    const g = createGame({ seed, happenings: false });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      repairs += drainEvents(g).filter((e) => e.type === 'repair').length;
      endTurn(g);
      assert.ok(g.gold.every((x) => x >= 0));
    }
  }
  assert.ok(repairs >= 1, 'the AI repairs in real games');
});

// A game without units, happenings or fog, with the player's capital and a free tile 3 steps away.
function rallySetup() {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const spot = Object.values(s.tiles).find((t) => distance(t, cap) === 3 && !cityAt(s, t.q, t.r)
    && rallyPath(s, cap, t.q, t.r) && neighbors(t.q, t.r).every((n) => !tileAt(s, n.q, n.r) || !cityAt(s, n.q, n.r)));
  s.gold[0] = 200;
  return { s, cap, spot };
}

// Ends the player's turn, lets the AI pass, and walks the player's orders. Returns the runOrders result.
function passRound(s) {
  endTurn(s);
  endTurn(s);
  return runOrders(s, 0);
}

test('rally points: recruits get a move order to the flag, walk there, a taken flag sends them next to it', () => {
  const { s, cap, spot } = rallySetup();
  assert.ok(spot, 'a test tile exists');
  // where a flag may stand
  assert.ok(!canRally(s, cap, cap.q, cap.r), 'not on the city itself');
  const rock = Object.values(s.tiles).find((t) => !isPassable(s, t.q, t.r));
  assert.ok(!canRally(s, cap, rock.q, rock.r), 'not on impassable terrain');
  const enemyCap = s.cities.find((c) => c.owner === 1);
  assert.ok(!canRally(s, enemyCap, spot.q, spot.r), 'not for a foreign city');
  assert.equal(rallyTarget(s, cap), null, 'no flag yet');
  assert.ok(setRally(s, cap.id, spot.q, spot.r));
  assert.deepEqual(cap.rally, { q: spot.q, r: spot.r });
  const path = rallyPath(s, cap, spot.q, spot.r);
  assert.deepEqual(path[0], { q: cap.q, r: cap.r });
  assert.deepEqual(path.at(-1), { q: spot.q, r: spot.r });
  for (let i = 1; i < path.length; i++) assert.equal(distance(path[i - 1], path[i]), 1);

  // a recruit gets the order; the spawn event carries it
  const before = cloneState(s);
  assert.ok(buyUnit(s, cap.id, 'warrior'));
  const u = unitAt(s, cap.q, cap.r);
  assert.deepEqual(u.goto, { q: spot.q, r: spot.r });
  assert.equal(unitStatus(s, u), 'marching');
  for (const e of drainEvents(s)) applyEvent(before, e);
  assert.deepEqual(getUnit(before, u.id).goto, u.goto);
  // it walks off at the start of the next turns and arrives
  let arrived = false;
  for (let i = 0; i < 6 && !arrived; i++) {
    const res = passRound(s);
    arrived = res.some((o) => o.unitId === u.id && o.result === 'arrived');
  }
  assert.ok(arrived, 'the recruit reached the flag');
  assert.deepEqual({ q: u.q, r: u.r }, { q: spot.q, r: spot.r });
  assert.equal(u.goto, undefined);
  // the flag is taken: the next recruit heads for a free tile next to it
  assert.ok(buyUnit(s, cap.id, 'archer'));
  const v = unitAt(s, cap.q, cap.r);
  assert.ok(v.goto);
  assert.equal(distance(v.goto, spot), 1);
  assert.ok(!unitAt(s, v.goto.q, v.goto.r));
  assert.deepEqual(rallyTarget(s, cap), v.goto, 'deterministic');
  // saving keeps the flag; a broken flag is rejected on import
  const loaded = migrateState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(loaded.cities.find((c) => c.id === cap.id).rally, cap.rally);
  assert.equal(stateProblem(loaded), null);
  loaded.cities.find((c) => c.id === cap.id).rally = { q: 999, r: 999 };
  assert.match(stateProblem(loaded), /rally/);
  // removing the flag: recruits stay put
  passRound(s);
  assert.ok(clearRally(s, cap.id));
  assert.equal(cap.rally, undefined);
  assert.ok(!clearRally(s, cap.id), 'nothing to remove');
  assert.ok(buyUnit(s, cap.id, 'warrior'));
  assert.equal(unitAt(s, cap.q, cap.r).goto, undefined);
  // only the current player may set or clear flags
  s.current = 1;
  assert.ok(!setRally(s, cap.id, spot.q, spot.r));
  s.current = 0;
  // an old save (version 20) migrates without flags
  const old = JSON.parse(JSON.stringify(createGame({ seed: 5 })));
  old.version = 20;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(migrateState(JSON.parse(JSON.stringify({ ...old, version: 20 }))).cities.every((c) => c.rally === undefined));
});

test('rally points: a captured city loses its flag (also when replayed), unexplored land can\'t be picked, key G', () => {
  const { s, cap, spot } = rallySetup();
  assert.ok(setRally(s, cap.id, spot.q, spot.r));
  const n = neighbors(cap.q, cap.r).find((t) => isPassable(s, t.q, t.r));
  s.current = 1;
  const raider = spawnUnit(s, 'warrior', 1, n.q, n.r);
  raider.movesLeft = 2; raider.hasAttacked = false;
  drainEvents(s);
  const before = cloneState(s);
  assert.ok(moveUnit(s, raider.id, cap.q, cap.r));
  assert.equal(cap.owner, 1);
  assert.equal(cap.rally, undefined, 'the flag is gone');
  for (const e of drainEvents(s)) applyEvent(before, e);
  assert.equal(before.cities.find((c) => c.id === cap.id).rally, undefined, 'replay removes it too');

  // with fog: the flag only goes on explored land; picking on the map
  const f = createGame({ seed: 3 });
  const fcap = f.cities.find((c) => c.owner === 0 && c.capital);
  const explored = exploredTiles(f, 0);
  const dark = Object.values(f.tiles).find((t) => !explored.has(key(t.q, t.r)) && isPassable(f, t.q, t.r));
  assert.ok(!canRally(f, fcap, dark.q, dark.r), 'not in the unexplored fog');
  const near = [...explored].map((k) => tileAt(f, ...k.split(',').map(Number)))
    .find((t) => isPassable(f, t.q, t.r) && distance(t, fcap) === 2 && !cityAt(f, t.q, t.r));
  assert.deepEqual(decideTap(f, { selectedId: null, pending: null, rallyCityId: fcap.id }, near.q, near.r),
    { type: 'rally', cityId: fcap.id, q: near.q, r: near.r });
  assert.deepEqual(decideTap(f, { selectedId: null, pending: null, rallyCityId: fcap.id }, dark.q, dark.r), { type: 'rallyCancel' });
  assert.deepEqual(decideTap(f, { selectedId: null, pending: null, rallyCityId: fcap.id }, fcap.q, fcap.r), { type: 'rallyCancel' });
  // without picking, a tap selects as before
  assert.equal(decideTap(f, { selectedId: null, pending: null }, fcap.q, fcap.r).type, 'select');
  assert.equal(keyAction('g').type, 'rally');
  assert.equal(keyAction('G').type, 'rally');
});

// Two own units on neighbouring plains tiles away from cities (no fog), all other units removed.
function swapSetup(seed = 5) {
  const s = createGame({ seed, fog: false });
  s.units = [];
  const plain = (t) => t && t.terrain === 'plains' && !cityAt(s, t.q, t.r) && !t.ruin
    && s.cities.every((c) => distance(c, t) >= 3);
  let a = null;
  let b = null;
  let foe = null; // a free tile next to a, on the far side from b (for an enemy at the front)
  for (const t of Object.values(s.tiles)) {
    if (!plain(t)) continue;
    const near = neighbors(t.q, t.r).map((x) => tileAt(s, x.q, x.r));
    const n = near.find((x) => plain(x) && !riverBetween(s, t, x) && !(t.road && x.road));
    const f = n && near.find((x) => x && isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && distance(x, n) === 2);
    if (f) { a = t; b = n; foe = f; break; }
  }
  const front = spawnUnit(s, 'warrior', 0, a.q, a.r);
  const back = spawnUnit(s, 'spearman', 0, b.q, b.r);
  for (const u of [front, back]) { u.movesLeft = unitMove(s, u); u.hasAttacked = false; }
  drainEvents(s);
  return { s, a, b, foe, front, back };
}

test('swap places: neighbours trade tiles, pay a step, orders end, the events replay and undo works', () => {
  const { s, a, b, front, back } = swapSetup();
  front.fortified = false;
  back.goto = { q: 0, r: 0 };
  assert.ok(canSwap(s, front, back));
  assert.deepEqual(swapPartners(s, front).map((u) => u.id), [back.id]);
  const before = cloneState(s);
  const fm = front.movesLeft;
  const bm = back.movesLeft;
  assert.ok(swapUnits(s, front.id, back.id));
  assert.deepEqual([front.q, front.r], [b.q, b.r]);
  assert.deepEqual([back.q, back.r], [a.q, a.r]);
  assert.equal(front.movesLeft, fm - stepCost(s, a, b, front));
  assert.equal(back.movesLeft, bm - stepCost(s, b, a, back));
  assert.ok(front.moved && back.moved);
  assert.equal(back.goto, undefined, 'a swap cancels a move order');
  assert.match(s.log.at(-1).msg, /^You: Warrior and Spearman swapped places$/);
  const evs = drainEvents(s);
  assert.equal(evs.length, 2);
  assert.ok(evs.every((e) => e.type === 'move' && e.path.length === 2));
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(snapshot(replay), snapshot(s));
  assert.ok(isUndoableMove(before, s, evs, 0), 'a swap that reveals nothing can be undone');
  // a plain pair of moves is not a swap
  assert.equal(isUndoableMove(before, s, evs.map(({ swap, ...e }) => e), 0), false);

  // fortified units leave their fortification; one move point left is enough even for a costly tile
  const t2 = swapSetup();
  t2.front.fortified = true;
  t2.front.movesLeft = 0.5;
  assert.ok(swapUnits(t2.s, t2.front.id, t2.back.id));
  assert.equal(t2.front.fortified, undefined);
  assert.equal(t2.front.movesLeft, 0);
});

test('swap places: who can\'t, picking on the map, key S, the AI relieves a wounded unit at the front', () => {
  const { s, a, b, front, back } = swapSetup();
  const cases = [
    ['no moves', () => { getUnit(s, back.id).movesLeft = 0; }],
    ['attacked', () => { getUnit(s, front.id).hasAttacked = true; }],
    ['not neighbours', () => { getUnit(s, back.id).q += 5; }],
    ['enemy unit', () => { getUnit(s, back.id).owner = 1; }],
    ['not own turn', () => { s.current = 1; }],
    ['game over', () => { s.winner = 1; }],
  ];
  for (const [why, spoil] of cases) {
    const keep = cloneState(s);
    spoil();
    assert.ok(!canSwap(s, getUnit(s, front.id), getUnit(s, back.id)), why);
    assert.ok(!swapUnits(s, front.id, back.id), why);
    Object.assign(s, keep);
  }
  assert.ok(!canSwap(s, front, front), 'not with itself');
  assert.ok(canSwap(s, getUnit(s, front.id), getUnit(s, back.id)), 'state restored');
  s.units = [getUnit(s, front.id), getUnit(s, back.id)];
  Object.assign(front, s.units[0]); Object.assign(back, s.units[1]);
  s.units = [front, back];

  // picking: a tap on the partner swaps, anything else cancels
  assert.deepEqual(decideTap(s, { selectedId: front.id, pending: null, swapUnitId: front.id, confirm: true }, b.q, b.r),
    { type: 'swap', unitId: front.id, otherId: back.id });
  assert.deepEqual(decideTap(s, { selectedId: front.id, pending: null, swapUnitId: front.id }, a.q, a.r), { type: 'swapCancel' });
  const empty = neighbors(a.q, a.r).find((t) => isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  assert.deepEqual(decideTap(s, { selectedId: front.id, pending: null, swapUnitId: front.id }, empty.q, empty.r), { type: 'swapCancel' });
  // without picking, a tap on an own neighbour still selects it
  assert.equal(decideTap(s, { selectedId: front.id, pending: null }, b.q, b.r).type, 'select');
  assert.equal(keyAction('s').type, 'swap');
  assert.equal(keyAction('S').type, 'swap');

  // AI: a wounded warrior next to an enemy swaps with a healthy spearman behind it
  const ai = swapSetup();
  ai.s.current = 1;
  for (const u of [ai.front, ai.back]) u.owner = 1;
  ai.front.hp = 2;
  spawnUnit(ai.s, 'warrior', 0, ai.foe.q, ai.foe.r);
  const know = aiKnowledge(ai.s, 1);
  // not when the partner is hurt too, or holds a city as garrison
  ai.back.hp = Math.floor(UNIT_TYPES.spearman.hp * RELIEF_MIN_HP) - 1;
  assert.equal(relieveWounded(ai.s, ai.front, know), null);
  ai.back.hp = UNIT_TYPES.spearman.hp;
  assert.equal(relieveWounded(ai.s, ai.front, know, new Map([[ai.back.id, {}]])), null);
  assert.equal(relieveWounded(ai.s, ai.front, know).id, ai.back.id);
  assert.deepEqual([ai.back.q, ai.back.r], [ai.a.q, ai.a.r], 'the fresh spearman holds the front');
  assert.deepEqual([ai.front.q, ai.front.r], [ai.b.q, ai.b.r]);
  // no enemy next to it = no reason to swap
  const calm = swapSetup();
  calm.s.current = 1;
  for (const u of [calm.front, calm.back]) u.owner = 1;
  calm.front.hp = 2;
  assert.equal(relieveWounded(calm.s, calm.front, aiKnowledge(calm.s, 1)), null);
});

// A roadless plains tile in the player's territory, two tiles from its capital, with a player warrior on it.
function roadSetup(seed = 3) {
  const s = createGame({ seed, fog: false });
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  s.units = s.units.filter((u) => u.owner !== 0);
  const tile = Object.values(s.tiles).find((t) => t.terrain === 'plains' && !t.road && !t.ruin && !cityAt(s, t.q, t.r)
    && territoryOwner(s, t.q, t.r) === 0 && distance(t, cap) === 1);
  const u = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  u.movesLeft = 2; u.hasAttacked = false;
  s.gold[0] = 30;
  drainEvents(s);
  return { s, cap, tile, u };
}

test('road building: a unit lays a road in own territory, it costs gold and the turn, moves get cheaper, the event replays', () => {
  const { s, cap, tile, u } = roadSetup();
  assert.ok(canBuildRoad(s, u));
  assert.ok(roadLinks(s, tile.q, tile.r) >= 1, 'next to the capital');
  const before = cloneState(s);
  const ev = buildRoad(s, u.id);
  assert.equal(ev.type, 'road');
  assert.equal(s.gold[0], 30 - ROADWORK.gold);
  assert.ok(tile.road && tile.roadBuilt);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canBuildRoad(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, /^You: Warrior built a road \(−4 gold\)$/);
  // capitals sit on the road network, so stepping between them is now a road step
  if (tileAt(s, cap.q, cap.r).road) assert.equal(stepCost(s, cap, tile), 0.5);
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.ok(tileAt(before, tile.q, tile.r).roadBuilt);
  assert.equal(isUndoableMove(cloneState(s), s, evs, 0), false);
  assert.equal(soundFor(ev, 0), 'build');
  // saves keep the road, an old save migrates
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.ok(back.state.tiles[key(tile.q, tile.r)].roadBuilt);
  const old = cloneState(s);
  old.version = 21;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.equal(keyAction('b').type, 'road');
  assert.equal(keyAction('B').type, 'road');
});

test('road building: who can\'t, and the AI extends its network with spare gold', () => {
  const t = roadSetup();
  const cases = [
    ['no gold', (s) => { s.gold[0] = ROADWORK.gold - 1; }],
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['already a road', (s, u) => { tileAt(s, u.q, u.r).road = true; }],
    ['in a city', (s, u) => { const c = s.cities.find((x) => x.owner === 0); u.q = c.q; u.r = c.r; }],
    ['outside own territory', (s, u) => {
      const far = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !x.road && !cityAt(s, x.q, x.r) && territoryOwner(s, x.q, x.r) !== 0);
      u.q = far.q; u.r = far.r;
    }],
  ];
  for (const [why, spoil] of cases) {
    const s = cloneState(t.s);
    const u = getUnit(s, t.u.id);
    spoil(s, u);
    assert.ok(!canBuildRoad(s, u), why);
    assert.equal(buildRoad(s, u.id), null, why);
  }
  // short of gold the button still shows (disabled)
  const poor = cloneState(t.s);
  poor.gold[0] = 1;
  assert.ok(canBuildRoad(poor, getUnit(poor, t.u.id), { affordable: false }));

  // AI: an idle unit next to its capital builds a road only with spare gold and no enemy close by
  const s = createGame({ seed: 3, fog: false });
  s.current = 1;
  const cap = s.cities.find((c) => c.capital && c.owner === 1);
  s.units = [];
  const tile = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !x.road && !x.ruin && !cityAt(s, x.q, x.r)
    && territoryOwner(s, x.q, x.r) === 1 && distance(x, cap) === 1);
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  w.movesLeft = 2; w.hasAttacked = false;
  s.gold[1] = ROADWORK.aiReserve + ROADWORK.gold - 1;
  assert.equal(layRoad(s, 1), null, 'keeps its reserve');
  s.gold[1] += 1;
  const foe = neighbors(tile.q, tile.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const enemy = spawnUnit(s, 'warrior', 0, foe.q, foe.r);
  assert.equal(layRoad(s, 1), null, 'not with an enemy next to it');
  s.units = s.units.filter((x) => x.id !== enemy.id);
  assert.equal(layRoad(s, 1).type, 'road');
  assert.ok(tile.road);
  assert.equal(s.gold[1], ROADWORK.aiReserve);
  // AI-vs-AI games build some roads, always in their own territory and never go into debt
  let roads = 0;
  for (const seed of [7, 10, 1, 2]) {
    const g = createGame({ seed });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      for (const e of drainEvents(g).filter((x) => x.type === 'road')) {
        roads++;
        assert.ok(g.gold[e.player] >= ROADWORK.aiReserve);
      }
      if (g.winner === null) endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(roads >= 1, `roads built: ${roads}`);
});

// duel() with the enemy moved out of the sentry radius (to a free passable tile).
function farDuel(seed) {
  const d = duel(seed);
  const far = Object.values(d.s.tiles).find((t) => isPassable(d.s, t.q, t.r) && distance(t, d.me) > SENTRY.radius + 2
    && !unitAt(d.s, t.q, t.r) && !d.s.cities.some((c) => c.q === t.q && c.r === t.r));
  d.foe.q = far.q; d.foe.r = far.r;
  return d;
}

test('sentry: a unit on watch is skipped by Tab and wakes when an enemy comes near', () => {
  const { s, me, foe } = farDuel(6);
  assert.ok(canSentry(s, me));
  assert.equal(sentry(s, me.id), 'watch', 'a healthy unit keeps watch');
  assert.equal(me.movesLeft, 2, 'going on watch costs no moves');
  assert.equal(sentry(s, me.id), null, 'not twice');
  assert.equal(unitStatus(s, me), 'sentry');
  assert.deepEqual(activeUnits(s, 0), [], 'Tab and the end-turn reminder skip it');
  assert.equal(nextActiveUnit(s, 0, null), null);
  assert.equal(armyOverview(s, 0).counts.sentry, 1);
  assert.equal(unitSummary(s, me).sentry, 'watch');
  assert.ok(SENTRY_TEXT.watch && SENTRY_TEXT.heal);
  assert.deepEqual(drainEvents(s), [], 'nothing to animate');
  // quiet turns: it stays on watch
  endTurn(s); endTurn(s);
  assert.deepEqual(runOrders(s, 0), []);
  assert.equal(me.sentry, 'watch');
  // an enemy walks next to it: at the start of the turn it wakes up and counts as ready again
  endTurn(s);
  const n = neighbors(me.q, me.r).find((p) => isPassable(s, p.q, p.r) && !unitAt(s, p.q, p.r));
  foe.q = n.q; foe.r = n.r;
  endTurn(s);
  assert.deepEqual(runOrders(s, 0), [{ unitId: me.id, result: 'alert' }]);
  assert.ok(!me.sentry);
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [me.id]);
  // keyboard
  assert.equal(keyAction('w').type, 'sentry');
  assert.equal(keyAction('W').type, 'sentry');
});

test('sentry: a wounded unit rests until healed; any order or action wakes it; rules and saves', () => {
  const { s, me } = farDuel(6);
  me.hp = UNIT_TYPES.warrior.hp - 1;
  assert.equal(sentry(s, me.id), 'heal', 'a wounded unit rests until healed');
  endTurn(s); endTurn(s); // resting heals at least 1
  assert.equal(me.hp, UNIT_TYPES.warrior.hp);
  assert.deepEqual(checkSentries(s, 0), [{ unitId: me.id, result: 'healed' }]);
  assert.ok(!me.sentry);
  // a far enemy doesn't wake a sentry, a wounded one that is not yet healed keeps resting
  me.hp = 2;
  sentry(s, me.id);
  assert.deepEqual(checkSentries(s, 0), []);
  // actions wake it: move, attack, fortify, move order, cancel (the "Wake up" button)
  const wakers = [
    ['move', (d) => { const [k] = reachable(d.s, d.me).keys(); const [q, r] = k.split(',').map(Number); assert.ok(moveUnit(d.s, d.me.id, q, r)); }],
    ['attack', (d) => assert.ok(attack(d.s, d.me.id, d.foe.id))],
    ['fortify', (d) => assert.ok(fortify(d.s, d.me.id))],
    ['cancel', (d) => cancelOrder(d.s, d.me.id)],
  ];
  for (const [name, act] of wakers) {
    const d = duel(6);
    sentry(d.s, d.me.id);
    act(d);
    assert.ok(!d.me.sentry, `${name} wakes the unit`);
  }
  const d = farDuel(6);
  sentry(d.s, d.me.id);
  const goal = Object.values(d.s.tiles).find((t) => planRoute(d.s, d.me, t.q, t.r) && distance(t, d.me) >= 4);
  assert.ok(setOrder(d.s, d.me.id, goal.q, goal.r));
  assert.ok(!d.me.sentry && d.me.goto, 'a move order wakes it');
  // going on watch cancels a move order; replaying a move clears the flag on the copy too
  const e = farDuel(6);
  e.me.goto = { q: goal.q, r: goal.r };
  sentry(e.s, e.me.id);
  assert.ok(!e.me.goto);
  const copy = cloneState(e.s);
  const [k] = reachable(e.s, e.me).keys();
  const [q, r] = k.split(',').map(Number);
  moveUnit(e.s, e.me.id, q, r);
  for (const ev of drainEvents(e.s)) applyEvent(copy, ev);
  assert.ok(!getUnit(copy, e.me.id).sentry);
  // who can't: the enemy's unit, a fortified unit, after the game ended
  const f = farDuel(6);
  assert.ok(!canSentry(f.s, f.foe), 'not the other player\'s unit');
  f.me.fortified = true;
  assert.ok(!canSentry(f.s, f.me), 'a fortified unit already sleeps');
  const g = farDuel(6);
  g.s.winner = 1;
  assert.ok(!canSentry(g.s, g.me));
  // saves keep it, a bad value is rejected, an old save migrates
  const h = farDuel(6);
  sentry(h.s, h.me.id);
  const back = importGame(exportGame(h.s, GAME_VERSION));
  assert.equal(back.state.units.find((u) => u.id === h.me.id).sentry, 'watch');
  h.me.sentry = 'nap';
  assert.match(stateProblem(h.s), /watch order/);
  const old = createGame({ seed: 2 });
  old.version = 22;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

// Player 0's capital with walls and two free neighbour tiles for enemy units (no other units on the map).
function wallSetup(seed = 4, fog = false) {
  const s = createGame({ seed, fog });
  s.units = [];
  const city = s.cities.find((c) => c.owner === 0 && c.capital);
  city.buildings = ['walls'];
  const [n1, n2] = neighbors(city.q, city.r).filter((p) => isPassable(s, p.q, p.r) && !cityAt(s, p.q, p.r));
  return { s, city, n1, n2 };
}

test('wall volley: a walled city shoots the weakest adjacent enemy at the end of its owner\'s turn', () => {
  const { s, city, n1, n2 } = wallSetup();
  const strong = spawnUnit(s, 'warrior', 1, n1.q, n1.r);
  const weak = spawnUnit(s, 'horseman', 1, n2.q, n2.r);
  weak.hp = 5;
  drainEvents(s);
  assert.equal(volleyTarget(s, city).id, weak.id, 'the weakest first');
  const before = cloneState(s);
  endTurn(s);
  assert.equal(weak.hp, 5 - VOLLEY.damage);
  assert.equal(strong.hp, UNIT_TYPES.warrior.hp, 'one shot per city');
  const evs = drainEvents(s).filter((e) => e.type === 'volley');
  assert.equal(evs.length, 1);
  assert.deepEqual({ ...evs[0] }, { type: 'volley', cityId: city.id, player: 0, unitId: weak.id, victim: 1, damage: VOLLEY.damage, hp: 3, q: n2.q, r: n2.r });
  assert.equal(soundFor(evs[0], 0), 'hit');
  assert.match(s.log.at(-1).msg, /walls of .* hit Horseman \(−2\)/);
  // replay gives the same HP, the victim's turn report counts it as wounded
  for (const e of evs) applyEvent(before, e);
  assert.equal(getUnit(before, weak.id).hp, weak.hp);
  const rep = turnReport(cloneState(s), evs, 1);
  assert.equal(rep.wounded, 1);
  assert.equal(turnReport(cloneState(s), evs, 0).wounded, 0, 'the shooter is not wounded');
  // the AI ending its turn: player 0's walls stay silent
  assert.equal(s.current, 1);
  endTurn(s);
  assert.ok(weak.hp >= 3, 'not shot (resting may heal it)');
  assert.deepEqual(drainEvents(s).filter((e) => e.type === 'volley'), []);
  // never below minHp: 2 HP takes 1, a unit at minHp is skipped for the next one
  weak.hp = 2;
  cityVolleys(s, 0);
  assert.equal(weak.hp, VOLLEY.minHp);
  cityVolleys(s, 0);
  assert.equal(weak.hp, VOLLEY.minHp, 'walls never finish a unit');
  assert.equal(strong.hp, UNIT_TYPES.warrior.hp - VOLLEY.damage, 'the next target');
  assert.equal(s.units.length, 2);
});

test('wall volley: who shoots and who is hit; threat overlay; AI games', () => {
  const t = wallSetup();
  // no walls, out of range, own units: nothing
  const own = spawnUnit(t.s, 'warrior', 0, t.n1.q, t.n1.r);
  assert.equal(volleyTarget(t.s, t.city), null, 'own units are never hit');
  const far = Object.values(t.s.tiles).find((x) => isPassable(t.s, x.q, x.r) && distance(x, t.city) === VOLLEY.range + 1 && !cityAt(t.s, x.q, x.r));
  spawnUnit(t.s, 'warrior', 1, far.q, far.r);
  assert.equal(volleyTarget(t.s, t.city), null, 'out of range');
  const foe = spawnUnit(t.s, 'warrior', 1, t.n2.q, t.n2.r);
  assert.equal(volleyTarget(t.s, t.city).id, foe.id);
  t.city.buildings = [];
  assert.equal(volleyTarget(t.s, t.city), null, 'no walls, no volley');
  t.city.buildings = ['walls'];
  t.city.owner = null;
  assert.equal(volleyTarget(t.s, t.city), null, 'neutral cities don\'t shoot');
  t.city.owner = 0;
  cityVolleys(t.s, 1);
  assert.equal(foe.hp, UNIT_TYPES.warrior.hp, 'only the owner\'s walls shoot');
  assert.ok(own);
  // threat overlay: tiles next to a known enemy walled city count one more threat; unknown city – none
  const w = wallSetup(4, true);
  const enemyCity = w.s.cities.find((c) => c.owner === 1);
  enemyCity.buildings = ['walls'];
  const nb = neighbors(enemyCity.q, enemyCity.r).find((p) => isPassable(w.s, p.q, p.r));
  assert.ok(!threatTiles(w.s, 0).has(key(nb.q, nb.r)), 'the city is in the fog');
  w.s.fog = false;
  assert.equal(threatTiles(w.s, 0).get(key(nb.q, nb.r)), 1);
  assert.ok(!threatTiles(w.s, 0).has(key(enemyCity.q, enemyCity.r)), 'not the city tile itself');
  assert.ok(!threatTiles(w.s, 1).has(key(nb.q, nb.r)), 'own walls are no threat');
  // real AI-vs-AI games: volleys only from walled cities of the player ending the turn, never kill
  let shots = 0;
  for (const seed of [1, 7, 13]) {
    const s = createGame({ seed });
    for (let i = 0; i < 120 && s.winner === null; i++) {
      runAITurn(s);
      drainEvents(s);
      const ending = s.current;
      const n = s.units.length;
      endTurn(s);
      for (const e of drainEvents(s).filter((x) => x.type === 'volley')) {
        shots++;
        const c = s.cities.find((x) => x.id === e.cityId);
        assert.equal(e.player, ending);
        assert.ok(c.owner === ending && c.buildings.includes('walls'));
        assert.ok(e.hp >= VOLLEY.minHp && e.damage > 0 && e.damage <= VOLLEY.damage);
      }
      assert.equal(s.units.length, n, 'a volley never kills');
    }
  }
  assert.ok(shots > 0, 'walls shoot in real games');
});

test('animation speed: normal → fast → off cycle, saved choice wins over reduced motion', () => {
  assert.deepEqual(ANIM_SPEEDS.map((x) => x.id), ['normal', 'fast', 'off']);
  assert.equal(animSpeedOf('normal').mult, 1);
  assert.ok(animSpeedOf('fast').mult > 0 && animSpeedOf('fast').mult < 1, 'fast is shorter but still shown');
  assert.equal(animSpeedOf('off').mult, 0);
  // no or broken preference: the system setting decides
  assert.equal(animSpeedOf(undefined).id, 'normal');
  assert.equal(animSpeedOf('warp').id, 'normal');
  assert.equal(animSpeedOf(undefined, true).id, 'off', 'reduce motion → off by default');
  assert.equal(animSpeedOf('fast', true).id, 'fast', 'an explicit choice wins');
  // the cycle visits every speed and comes back
  let id = 'normal';
  const seen = [];
  for (let i = 0; i < ANIM_SPEEDS.length; i++) { id = nextAnimSpeed(id).id; seen.push(id); }
  assert.deepEqual(seen, ['fast', 'off', 'normal']);
  assert.equal(nextAnimSpeed('warp').id, 'normal');
  for (const x of ANIM_SPEEDS) assert.ok(x.icon && x.label);
  assert.equal(keyAction('a').type, 'animSpeed');
  assert.equal(keyAction('A').type, 'animSpeed');
});

test('heroes: a promoted unit gets a name, kills are counted, fallen heroes are remembered', () => {
  const { s, me, foe } = duel(3);
  me.xp = RANKS[1].xp - 1; // one fight from Veteran
  foe.hp = 1;
  assert.equal(unitTitle(me), 'Warrior');
  const before = cloneState(s);
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(rankOf(me), 1);
  assert.ok(HEROES.names.includes(me.name), 'a name from the list');
  assert.equal(me.kills, 1);
  assert.equal(unitTitle(me), `${me.name} (Warrior)`);
  assert.ok(s.log.some((l) => l.msg.includes(`promoted to Veteran – now known as ${me.name}`)));
  assert.deepEqual(s.fallen, [], 'an unnamed unit is not remembered');
  // replaying the event carries the name and the kill
  const evs = drainEvents(s);
  for (const ev of evs) applyEvent(before, ev);
  const replayed = getUnit(before, me.id);
  assert.equal(replayed.name, me.name);
  assert.equal(replayed.kills, 1);
  // the name is reproducible: same game, same unit → same name
  const again = duel(3);
  again.me.xp = RANKS[1].xp - 1;
  again.foe.hp = 1;
  attack(again.s, again.me.id, again.foe.id);
  assert.equal(again.me.name, me.name);
  // a unit that starts as a Veteran (academy) is named at once and the spawn event carries it
  const vet = spawnUnit(s, 'warrior', 1, foe.q, foe.r, RANKS[1].xp);
  assert.ok(vet.name && vet.name !== me.name, 'a different name');
  assert.equal(drainEvents(s).find((e) => e.type === 'spawn').unit.name, vet.name);
  // a named enemy killed in battle goes to the hall of fame
  vet.hp = 1;
  me.movesLeft = 2; me.hasAttacked = false;
  attack(s, me.id, vet.id);
  assert.equal(me.kills, 2);
  assert.ok(s.log.some((l) => l.msg.includes(`destroyed ${vet.name} (Warrior)`)));
  assert.deepEqual(s.fallen.map((f) => [f.name, f.owner, f.fate, f.turn]), [[vet.name, 1, 'fell', s.turn]]);
  assert.notEqual(heroName(s, { id: vet.id }), vet.name, 'a fallen hero\'s name is not reused');
  // a defender that kills its attacker by the counterattack gets the kill
  const c = duel(4, 'warrior', 'spearman');
  c.me.hp = 1;
  attack(c.s, c.me.id, c.foe.id);
  assert.ok(!getUnit(c.s, c.me.id), 'the attacker fell');
  assert.equal(c.foe.kills, 1);
  assert.equal(drainEvents(c.s).find((e) => e.type === 'attack').defenderKills, 1);
  // disbanding a hero remembers it too
  const d = duel(5);
  d.me.xp = RANKS[2].xp;
  d.me.name = 'Gwen';
  d.me.kills = 3;
  disbandUnit(d.s, d.me.id);
  assert.deepEqual(d.s.fallen.map((f) => [f.name, f.kills, f.fate]), [['Gwen', 3, 'disbanded']]);
  assert.ok(d.s.log.some((l) => l.msg.includes('disbanded Gwen (Warrior)')));
  // all names taken → a numeral
  const e = duel(6);
  e.s.fallen = HEROES.names.map((name) => ({ name, type: 'warrior', owner: 0, kills: 0, xp: 3, fate: 'fell', turn: 1 }));
  assert.match(heroName(e.s, e.me), / II$/);
});

test('heroes: hall of fame, panels, saves, migration and real AI games', () => {
  const { s, me, foe } = duel(3);
  me.name = 'Aldric'; me.xp = 4; me.kills = 2;
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  const rookie = { ...me, id: 902, xp: 1, kills: 1, q: spot.q, r: spot.r };
  delete rookie.name;
  s.units.push(rookie);
  s.fallen = [{ name: 'Brenna', type: 'archer', owner: 0, kills: 4, xp: 7, fate: 'fell', turn: 5 },
    { name: 'Corwin', type: 'horseman', owner: 1, kills: 1, xp: 3, fate: 'fell', turn: 6 }];
  const hall = hallOfFame(s, 0);
  assert.deepEqual(hall.map((h) => [h.name, h.kills, h.fate]), [['Brenna', 4, 'fell'], ['Aldric', 2, 'alive'], [null, 1, 'alive']]);
  assert.equal(hall[0].rank, 2);
  assert.equal(hallOfFame(s, 0, 1).length, 1, 'limit');
  assert.deepEqual(hallOfFame(s, 1).map((h) => h.name), ['Corwin'], 'only the side\'s own heroes');
  assert.equal(foe.kills, undefined);
  // the HTML: own heroes always, the enemy's only after the game
  let html = hallOfFameHtml(s);
  assert.ok(html.includes('Brenna') && html.includes('fell in turn 5') && html.includes('Aldric'));
  assert.ok(!html.includes('Corwin') && html.includes('Revealed when the game ends'));
  s.winner = 0;
  html = hallOfFameHtml(s);
  assert.ok(html.includes('Corwin'));
  me.name = '<i>x';
  assert.ok(hallOfFameHtml(s).includes('&lt;i&gt;x'), 'names are escaped');
  me.name = 'Aldric';
  s.winner = null;
  // tooltip and army data
  const sum = unitSummary(s, me);
  assert.equal(sum.hero, 'Aldric');
  assert.equal(sum.kills, 2);
  const row = armyOverview(s, 0).rows.find((r) => r.id === me.id);
  assert.equal(row.hero, 'Aldric');
  assert.equal(row.kills, 2);
  // saves keep names, kills and the fallen; bad values are rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.state.units.find((u) => u.id === me.id).name, 'Aldric');
  assert.equal(back.state.fallen.length, 2);
  me.kills = -1;
  assert.match(stateProblem(s), /bad kills/);
  me.kills = 2; me.name = '';
  assert.match(stateProblem(s), /bad name/);
  me.name = 'Aldric';
  s.fallen.push({ name: 'X', type: 'dragon', owner: 0, kills: 0, xp: 0 });
  assert.match(stateProblem(s), /hall of fame/);
  // an old save: veterans already in the field get names, the hall starts empty
  const old = createGame({ seed: 2 });
  delete old.fallen;
  old.units[0].xp = RANKS[1].xp;
  old.version = 23;
  const mig = migrateState(old);
  assert.equal(mig.version, STATE_VERSION);
  assert.deepEqual(mig.fallen, []);
  assert.ok(HEROES.names.includes(mig.units[0].name));
  assert.equal(mig.units[1].name, undefined, 'recruits stay nameless');
  // real AI-vs-AI games: names unique, every named unit is at least a Veteran, kills add up
  for (const seed of [2, 9]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 80 && g.winner === null; i++) { runAITurn(g); endTurn(g); }
    const names = [...g.units, ...g.fallen].map((u) => u.name).filter(Boolean);
    assert.equal(new Set(names).size, names.length, `seed ${seed}: unique names`);
    assert.ok(names.length >= 1, `seed ${seed}: someone became a hero`);
    for (const u of g.units) if (u.name) assert.ok(rankOf(u) >= HEROES.minRank);
    const living = g.units.reduce((n, u) => n + (u.kills || 0), 0);
    const total = g.stats.kills[0] + g.stats.kills[1];
    assert.ok(living <= total, `seed ${seed}: kills of living units ≤ all kills`);
    assert.equal(stateProblem(g), null);
  }
});

test('inspiration: a named hero gives adjacent own units +10 % defense, not itself, no stacking, preview and summary', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.factions = [null, null];
  s.current = 0;
  const center = { q: 5, r: 4 };
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior', extra = {}) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0, ...extra });
  const me = mk(900, 0, center);
  const foe = mk(901, 1, around[0]);
  s.units = [me, foe];
  const plain = defenseValue(s, me);
  const before = previewAttack(s, foe, me);
  assert.equal(inspiredBy(s, me), null);
  assert.equal(before.inspired, 0);
  // an unnamed veteran does not inspire
  const vet = mk(902, 0, around[3], 'archer', { xp: 4 });
  s.units.push(vet);
  assert.equal(inspireBonus(s, me), 0);
  assert.deepEqual(inspiredUnits(s, vet), []);
  // named: adjacent own unit is inspired, the hero itself is not, enemies are not
  vet.name = 'Ivo';
  assert.equal(inspiredBy(s, me).id, vet.id);
  assert.equal(inspireBonus(s, me), INSPIRE.defBonus);
  assert.equal(inspireBonus(s, vet), 0);
  assert.equal(inspireBonus(s, foe), 0);
  assert.deepEqual(inspiredUnits(s, vet).map((u) => u.id), [me.id]);
  assert.ok(Math.abs(defenseValue(s, me) - plain * (1 + INSPIRE.defBonus)) < 1e-9);
  const after = previewAttack(s, foe, me);
  assert.equal(after.inspired, INSPIRE.defBonus);
  assert.ok(after.damage <= before.damage);
  // the inspired unit's counterattack defense is higher too
  const strike = previewAttack(s, me, foe);
  vet.name = undefined;
  assert.ok(strike.counter <= previewAttack(s, me, foe).counter);
  vet.name = 'Ivo';
  // summary note and defense
  const sum = unitSummary(s, me);
  assert.ok(sum.notes.some((n) => n.startsWith('inspired by Ivo')), sum.notes.join(','));
  // a second hero doesn't stack; the higher rank wins
  const elite = mk(903, 0, around[2], 'warrior', { xp: 20, name: 'Petra' });
  s.units.push(elite);
  assert.equal(inspireBonus(s, me), INSPIRE.defBonus);
  assert.equal(inspiredBy(s, me).name, rankOf(elite) > rankOf(vet) ? 'Petra' : 'Ivo');
  // two heroes inspire each other only if adjacent
  assert.equal(distance(elite, vet) <= INSPIRE.range, inspireBonus(s, vet) > 0);
  // out of range: no bonus
  vet.q = center.q + 3; elite.q = center.q - 3;
  assert.equal(inspireBonus(s, me), 0);
  // the real attack deals the previewed damage against an inspired defender
  vet.q = around[3].q; vet.r = around[3].r;
  s.current = 1;
  const expected = previewAttack(s, foe, me).damage;
  assert.ok(attack(s, foe.id, me.id));
  assert.equal(getUnit(s, me.id).hp, UNIT_TYPES.warrior.hp - expected);
  JSON.parse(JSON.stringify(s));
});

test('war timeline: first blood, first heroes, famous fallen heroes, captures, capital and victory', () => {
  const kinds = (g) => (g.milestones || []).map((m) => m.kind);
  // first blood only once, by the killer's side
  const d = duel(3);
  assert.deepEqual(d.s.milestones, []);
  d.foe.hp = 1;
  attack(d.s, d.me.id, d.foe.id);
  assert.deepEqual(kinds(d.s), ['firstBlood']);
  const fb = d.s.milestones[0];
  assert.equal(fb.player, 0);
  assert.equal(fb.turn, d.s.turn);
  assert.equal(fb.text, 'First blood: your Warrior destroyed the AI\'s Warrior');
  const again = { ...d.foe, id: 950, hp: 1, q: d.foe.q, r: d.foe.r };
  d.s.units.push(again);
  d.me.hasAttacked = false; d.me.movesLeft = 2;
  attack(d.s, d.me.id, again.id);
  assert.equal(kinds(d.s).filter((k) => k === 'firstBlood').length, 1, 'first blood is noted once');
  // a hero with 2+ kills that falls is a milestone, one with fewer is not
  for (const [kills, expect] of [[1, false], [2, true]]) {
    const g = duel(3);
    g.s.stats.kills = [1, 0]; // first blood already happened
    Object.assign(g.foe, { hp: 1, name: 'Corwin', xp: RANKS[1].xp, kills });
    attack(g.s, g.me.id, g.foe.id);
    assert.equal(kinds(g.s).includes('heroFell'), expect, `${kills} kills`);
    if (expect) {
      const m = g.s.milestones.find((x) => x.kind === 'heroFell');
      assert.equal(m.player, 1, 'the fallen hero\'s side');
      assert.equal(m.text, 'The AI\'s hero Corwin (2 kills) fell to your Warrior');
    }
  }
  // a counterattack that kills counts too
  const c = duel(3);
  c.s.stats.kills = [0, 1];
  Object.assign(c.me, { hp: 1, name: 'Aldric', xp: RANKS[1].xp, kills: 3 });
  attack(c.s, c.me.id, c.foe.id);
  assert.deepEqual(kinds(c.s), ['heroFell']);
  assert.match(c.s.milestones[0].text, /^Your hero Aldric \(3 kills\) fell to the AI's Warrior/);
  // only each side's first named hero
  const h = duel(3);
  h.s.stats.kills = [5, 5];
  h.me.xp = RANKS[1].xp - XP.attack;
  attack(h.s, h.me.id, h.foe.id);
  assert.ok(h.me.name);
  assert.deepEqual(kinds(h.s), ['hero']);
  assert.equal(h.s.milestones[0].text, `Your first hero: Warrior earned the name ${h.me.name}`);
  const second = { ...h.me, id: 960, xp: RANKS[1].xp - XP.attack, hasAttacked: false, movesLeft: 2 };
  delete second.name;
  const spot = neighbors(h.foe.q, h.foe.r).find((n) => isPassable(h.s, n.q, n.r) && !unitAt(h.s, n.q, n.r));
  Object.assign(second, spot);
  h.s.units.push(second);
  attack(h.s, second.id, h.foe.id);
  assert.ok(second.name, 'second hero named');
  assert.equal(kinds(h.s).filter((k) => k === 'hero').length, 1, 'only the first hero is a milestone');
  // captures: neutral city, then the enemy capital which ends the game
  const s = createGame({ seed: 4, fog: false });
  s.units = [];
  const neutral = s.cities.find((x) => x.owner === null);
  const near = (city) => neighbors(city.q, city.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const u = spawnUnit(s, 'warrior', 0, near(neutral).q, near(neutral).r);
  u.movesLeft = 2; u.hasAttacked = false;
  assert.ok(moveUnit(s, u.id, neutral.q, neutral.r));
  assert.deepEqual(kinds(s), ['capture']);
  assert.equal(s.milestones[0].text, `Your Warrior took neutral ${neutral.name}`);
  const cap = s.cities.find((x) => x.owner === 1 && x.capital);
  for (const x of s.cities) if (x !== cap) x.owner = 0;
  const v = spawnUnit(s, 'horseman', 0, near(cap).q, near(cap).r);
  v.movesLeft = 3; v.hasAttacked = false;
  assert.ok(moveUnit(s, v.id, cap.q, cap.r));
  assert.equal(s.winner, 0);
  assert.deepEqual(kinds(s), ['capture', 'capital', 'victory']);
  assert.equal(s.milestones[1].text, 'Your Horseman took the AI\'s capital');
  assert.equal(s.milestones[2].text, 'You won the war');
  assert.equal(whose(0), 'your');
  assert.equal(whose(1), 'the AI\'s');
  assert.equal(stateProblem(s), null);
  assert.deepEqual(JSON.parse(JSON.stringify(s.milestones)), s.milestones);
});

test('war timeline: strength leads, fog, limit, HTML, chart marks, saves and migration', () => {
  // leads come from history: a change only when one side gets 1.5× ahead (and armies aren't tiny)
  const hist = [[1, 4, 7], [2, 30, 28], [3, 30, 50], [4, 40, 55], [5, 40, 35], [6, 80, 40], [7, 90, 30]]
    .map(([turn, a, b]) => ({ turn, power: [a, b] }));
  const leads = leadChanges(hist);
  assert.deepEqual(leads.map((l) => [l.turn, l.player]), [[3, 1], [6, 0]]);
  assert.equal(leads[0].text, 'The AI\'s army pulls ahead (50 : 30)');
  assert.equal(leads[1].text, 'Your army pulls ahead (80 : 40)');
  assert.deepEqual(leadChanges([{ turn: 1, power: [2, 9] }]), [], 'tiny armies don\'t lead');
  assert.deepEqual(leadChanges(undefined), []);
  // fog: a milestone the viewer didn't witness stays hidden until the game is over; leads merge in by turn
  const s = createGame({ seed: 2 });
  s.history = hist;
  s.milestones = [
    { turn: 2, kind: 'capture', player: 1, text: 'The AI\'s Warrior took neutral Brookby', seen: [1] },
    { turn: 3, kind: 'firstBlood', player: 0, text: 'First blood: x', seen: [0, 1] },
    { turn: 6, kind: 'hero', player: 0, text: 'Your first hero: y' },
  ];
  assert.deepEqual(timelineFor(s, 0).map((m) => [m.turn, m.kind]), [[3, 'lead'], [3, 'firstBlood'], [6, 'lead'], [6, 'hero']]);
  assert.equal(timelineFor(s, 1).length, 5);
  assert.ok(!timelineHtml(s, 0).includes('Brookby'));
  s.winner = 1;
  assert.equal(timelineFor(s, 0).length, 5, 'everything after the game');
  assert.ok(timelineHtml(s, 0).includes('Brookby'));
  s.winner = null;
  // HTML: escaped, one item each, an empty game says so
  s.milestones[2].text = '<b>hi</b>';
  const html = timelineHtml(s, 0);
  assert.equal((html.match(/<li/g) || []).length, 4);
  assert.ok(html.includes('&lt;b&gt;hi&lt;/b&gt;') && !html.includes('<b>hi'));
  assert.match(timelineHtml(createGame({ seed: 3 }), 0), /Nothing remarkable yet/);
  // chart: one marker per milestone inside the charted turns, with the story as tooltip
  const svg = chartSvg(hist, { marks: [...timelineFor(s, 0), { turn: 99, kind: 'lead', player: 0, text: 'out' }] });
  assert.equal((svg.match(/class="mark"/g) || []).length, 4);
  assert.ok(svg.includes('Turn 3: 🩸 First blood: x'));
  assert.equal((chartSvg(hist).match(/class="mark"/g) || []).length, 0, 'no marks by default');
  // the list is capped; the unique turning points survive, the oldest ordinary entries go
  const g = duel(3).s;
  g.milestones = [{ turn: 1, kind: 'firstBlood', player: 0, text: 'fb' }];
  for (let i = 0; i < MILESTONES.limit - 1; i++) g.milestones.push({ turn: 2, kind: 'capture', player: 0, text: `c${i}` });
  const neutral = g.cities.find((x) => x.owner === null);
  const spot = neighbors(neutral.q, neutral.r).find((n) => isPassable(g, n.q, n.r) && !cityAt(g, n.q, n.r) && !unitAt(g, n.q, n.r));
  const u = spawnUnit(g, 'warrior', 0, spot.q, spot.r);
  u.movesLeft = 2;
  assert.equal(g.milestones.length, MILESTONES.limit);
  moveUnit(g, u.id, neutral.q, neutral.r);
  assert.equal(g.milestones.length, MILESTONES.limit);
  assert.equal(g.milestones[0].kind, 'firstBlood', 'first blood kept');
  assert.equal(g.milestones[1].text, 'c1', 'oldest capture dropped');
  assert.match(g.milestones[g.milestones.length - 1].text, new RegExp(neutral.name));
  // saves keep the timeline, bad values are rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.state.milestones.length, 3);
  for (const bad of [
    { turn: 0, kind: 'capture', player: 0, text: 'x' }, { turn: 1, kind: 'dragon', player: 0, text: 'x' },
    { turn: 1, kind: 'lead', player: 0, text: 'x' }, { turn: 1, kind: 'capture', player: 5, text: 'x' },
    { turn: 1, kind: 'capture', player: 0, text: 7 }, { turn: 1, kind: 'capture', player: 0, text: 'x', seen: [9] },
  ]) {
    const t = cloneState(s);
    t.milestones.push(bad);
    assert.match(stateProblem(t), /war timeline/, JSON.stringify(bad));
  }
  const t = cloneState(s);
  t.milestones = 'x';
  assert.match(stateProblem(t), /war timeline/);
  // an old save starts with an empty timeline
  const old = createGame({ seed: 2 });
  delete old.milestones;
  old.version = 24;
  const mig = migrateState(old);
  assert.equal(mig.version, STATE_VERSION);
  assert.deepEqual(mig.milestones, []);
  // real AI-vs-AI games: first blood once and first, one victory last, at most one first hero per side, valid state
  for (const seed of [2, 5]) {
    const r = createGame({ seed });
    for (let i = 0; i < 300 && r.winner === null; i++) { runAITurn(r); endTurn(r); }
    const k = r.milestones.map((m) => m.kind);
    assert.equal(k.filter((x) => x === 'firstBlood').length, 1, `seed ${seed}`);
    assert.equal(k[k.length - 1], 'victory', `seed ${seed}`);
    assert.equal(r.milestones[r.milestones.length - 1].player, r.winner);
    for (const p of [0, 1]) assert.ok(r.milestones.filter((m) => m.kind === 'hero' && m.player === p).length <= 1);
    assert.equal(stateProblem(r), null);
    const turns = timelineFor(r, 0).map((m) => m.turn);
    assert.deepEqual(turns, [...turns].sort((a, b) => a - b), `seed ${seed}: in order`);
  }
});

// A flat sandbox: own capital, one neutral city (Brookby, 6,4) and the enemy capital, no units, no gold.
function advisorSetup({ fog = false } = {}) {
  const s = createGame({ seed: 1, fog });
  for (const t of Object.values(s.tiles)) {
    if (t.terrain !== 'water') t.terrain = 'plains';
    delete t.rivers; delete t.road; delete t.resource; delete t.ruin; delete t.ruinGone;
  }
  s.cities = s.cities.filter((c) => [1, 2, 4].includes(c.id));
  s.factions = [null, null];
  s.units = [];
  s.gold = [0, 0];
  s.current = 0;
  const mk = (id, owner, q, r, type = 'warrior', extra = {}) => {
    const u = { id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0, ...extra };
    s.units.push(u);
    return u;
  };
  return { s, mk, capital: s.cities.find((c) => c.id === 1), brookby: s.cities.find((c) => c.id === 4) };
}

test('advisor: gold, guarding, sure kills, wounded units, reachable cities, ruins and repairs', () => {
  let { s, mk, capital, brookby } = advisorSetup();
  assert.deepEqual(adviseTurn(s, 0), [], 'nothing to say without units and gold');
  // gold and a free city → recruit; the city is the thing to select
  s.gold[0] = 30;
  let tips = adviseTurn(s, 0);
  assert.equal(tips.length, 1);
  assert.deepEqual(tips[0], { kind: 'recruit', icon: ADVISOR.kinds.recruit.icon, text: 'You have 30 gold – recruit a Horseman in Your Capital (fast enough to take Brookby).', q: capital.q, r: capital.r, cityId: 1, unitType: 'horseman' });
  // no free city → build, keeping a reserve for a recruit: 30 gold = walls (20 + 10), 40 gold = a market (25 + 10)
  mk(1, 0, capital.q, capital.r);
  s.units[0].movesLeft = 0;
  assert.deepEqual(adviseTurn(s, 0).map((t) => t.text), ['You have 30 gold – build walls in Your Capital (20 gold).']);
  s.gold[0] = 40;
  assert.deepEqual(adviseTurn(s, 0).map((t) => t.text), ['You have 40 gold – build a market in Your Capital (25 gold).']);
  s.gold[0] = 29;
  assert.deepEqual(adviseTurn(s, 0).map((t) => t.text), ['You have 29 gold – build a watchtower in Your Capital (15 gold).'], 'the order skips what is too dear');
  s.gold[0] = 24;
  assert.deepEqual(adviseTurn(s, 0), [], 'no building leaves the reserve');
  capital.buildings = Object.keys(BUILDINGS);
  s.gold[0] = 100;
  assert.deepEqual(adviseTurn(s, 0), [], 'everything is built');
  capital.buildings = [];

  // an unguarded city with a visible enemy within 3 tiles comes first
  ({ s, mk, capital, brookby } = advisorSetup());
  s.gold[0] = 30;
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, capital) === 2);
  const foe = mk(50, 1, far.q, far.r, 'horseman');
  tips = adviseTurn(s, 0);
  assert.deepEqual(tips.map((t) => t.kind), ['undefended', 'recruit']);
  assert.equal(tips[0].text, 'Your Capital is unguarded – an enemy Horseman is 2 tiles away.');
  assert.equal(tips[0].cityId, capital.id);
  const guard = mk(2, 0, capital.q, capital.r, 'spearman', { movesLeft: 0 });
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'undefended'), 'a garrison is enough');
  s.units = s.units.filter((u) => u !== guard);
  const away = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, capital) === ADVISOR.dangerRange + 1 && distance(t, brookby) > 3);
  foe.q = away.q; foe.r = away.r;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'undefended'), 'too far');
  // with fog an enemy nobody sees is not mentioned
  ({ s, mk, capital } = advisorSetup({ fog: true }));
  const hidden = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, capital) === 3);
  mk(50, 1, hidden.q, hidden.r);
  assert.ok(!visibleTiles(s, 0).has(key(hidden.q, hidden.r)));
  assert.deepEqual(adviseTurn(s, 0), []);

  // a sure kill: the weakest target that dies without killing the attacker
  ({ s, mk, capital, brookby } = advisorSetup());
  const spot = { q: 3, r: 6 };
  const hero = mk(3, 0, spot.q, spot.r, 'warrior', { name: 'Ivo', xp: 4 });
  const [n1, n2] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r));
  const strong = mk(60, 1, n1.q, n1.r);
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'finish'), 'a healthy enemy is no sure kill');
  const weak = mk(61, 1, n2.q, n2.r, 'archer', { hp: 1 });
  assert.ok(previewAttack(s, hero, weak).kills);
  tips = adviseTurn(s, 0);
  const fin = tips.find((t) => t.kind === 'finish');
  assert.equal(fin.text, 'Ivo (Warrior) can finish off the enemy Archer (1 HP).');
  assert.equal(fin.unitId, hero.id);
  assert.deepEqual([fin.q, fin.r], [hero.q, hero.r]);
  hero.hasAttacked = true;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'finish'), 'already attacked');
  hero.hasAttacked = false;
  // a badly wounded unit within enemy reach should retreat – not when healthy, not in an own city
  hero.hp = 4;
  tips = adviseTurn(s, 0);
  assert.ok(tips.some((t) => t.kind === 'wounded' && t.unitId === hero.id
    && t.text === 'Ivo (Warrior) is badly wounded (4/10 HP) and within enemy reach – pull it back to rest.'));
  assert.deepEqual(tips.map((t) => ADVISOR.kinds[t.kind].order), [...tips.map((t) => ADVISOR.kinds[t.kind].order)].sort((a, b) => a - b), 'urgent first');
  hero.hp = 5;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'wounded'), '5/10 is not badly wounded');
  s.units = s.units.filter((u) => u !== strong && u !== weak);
  hero.hp = 2;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'wounded'), 'no enemy in reach');

  // a known city within reach this turn – a scout can't capture, a horseman can
  ({ s, mk, capital, brookby } = advisorSetup());
  const near = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, brookby) === 3 && distance(t, capital) > 3);
  const scout = mk(4, 0, near.q, near.r, 'scout');
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'capture'));
  scout.q = capital.q; scout.r = capital.r; // the scout guards the capital, a horseman takes its place
  const rider = mk(5, 0, near.q, near.r, 'horseman');
  tips = adviseTurn(s, 0);
  assert.ok(tips.some((t) => t.kind === 'capture' && t.unitId === rider.id && t.text === 'Horseman can capture Brookby this turn.'), JSON.stringify(tips));
  rider.movesLeft = 1;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'capture'), 'out of reach');
  // a known ruin within reach
  const ruinAt = neighbors(rider.q, rider.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const ruinTile = tileAt(s, ruinAt.q, ruinAt.r);
  ruinTile.ruin = true;
  assert.ok(adviseTurn(s, 0).some((t) => t.kind === 'ruin' && t.unitId === rider.id && t.text === 'Horseman can explore the ruins this turn.'));
  rider.movesLeft = 0;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'ruin'));

  // a pillaged resource of ours: walk there, or repair now if someone stands on it
  ({ s, mk, capital } = advisorSetup());
  const field = neighbors(capital.q, capital.r).map((n) => tileAt(s, n.q, n.r)).find((t) => t && isPassable(s, t.q, t.r));
  field.resource = 'gold';
  field.pillagedUntil = s.turn + 3;
  mk(6, 0, capital.q, capital.r, 'warrior', { movesLeft: 0 });
  s.gold[0] = REPAIR.gold;
  assert.deepEqual(adviseTurn(s, 0).map((t) => t.text), [`The gold mine near Your Capital is pillaged – a unit standing on it can repair it (${REPAIR.gold} gold).`]);
  const fixer = mk(7, 0, field.q, field.r);
  tips = adviseTurn(s, 0);
  assert.equal(tips[0].text, `Warrior can repair the gold mine near Your Capital (${REPAIR.gold} gold).`);
  assert.equal(tips[0].unitId, fixer.id);
  s.gold[0] = REPAIR.gold - 1;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'repair'), 'no gold');
});

test('advisor: limit, other turn, game over, no side effects and real games', () => {
  const { s, mk, capital } = advisorSetup();
  s.gold[0] = 100;
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, capital) === 2);
  mk(50, 1, far.q, far.r, 'warrior', { hp: 1 });
  const n = neighbors(far.q, far.r).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r));
  mk(1, 0, n.q, n.r, 'warrior', { hp: 3 });
  const before = JSON.stringify(s);
  const tips = adviseTurn(s, 0);
  assert.equal(JSON.stringify(s), before, 'advice changes nothing');
  assert.equal(tips.length, ADVISOR.limit);
  assert.deepEqual(tips.map((t) => t.kind), ['undefended', 'finish', 'wounded']);
  assert.deepEqual(adviseTurn(s, 1), [], 'not the AI turn');
  s.winner = 0;
  assert.deepEqual(adviseTurn(s, 0), [], 'game over');
  // real AI-vs-AI games: every hint is well formed and about the current player's own things
  for (const seed of [2, 5, 8]) {
    const g = createGame({ seed });
    let hints = 0;
    for (let i = 0; i < 40 && g.winner === null; i++) {
      const p = g.current;
      const vis = visibleTiles(g, p);
      for (const t of adviseTurn(g, p)) {
        hints++;
        // a vantage hint shows its spot's icon (🌳 ambush or ⛰ high ground), every other kind the advisor's own
        const icons = t.kind === 'vantage' ? Object.values(VANTAGE.kinds).map((v) => v.icon)
          : t.kind === 'cover' ? Object.values(COVER_SPOT.icons) : [ADVISOR.kinds[t.kind]?.icon];
        assert.ok(ADVISOR.kinds[t.kind] && icons.includes(t.icon) && t.text.length > 10, JSON.stringify(t));
        assert.ok(tileAt(g, t.q, t.r));
        if (t.unitId) assert.equal(getUnit(g, t.unitId).owner, p);
        if (t.cityId) assert.ok(g.cities.some((c) => c.id === t.cityId));
        if (t.kind === 'undefended' || t.kind === 'finish') assert.ok(g.units.some((u) => u.owner !== p && vis.has(key(u.q, u.r))));
      }
      runAITurn(g);
      endTurn(g);
    }
    assert.ok(hints > 0, `seed ${seed}`);
  }
});

test('recruit suggestion: counters horsemen, siege, archers, scouts, fast horsemen, affordability and fog', () => {
  let { s, mk, capital, brookby } = advisorSetup();
  const ring = (d) => Object.values(s.tiles).filter((t) => isPassable(s, t.q, t.r) && distance(t, capital) === d && !s.units.some((u) => u.q === t.q && u.r === t.r));
  assert.equal(suggestRecruit(s, 0, capital), null, 'no gold');
  s.gold[0] = 30;
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'horseman', reason: 'fast enough to take Brookby' });
  assert.equal(suggestRecruit(s, 0, s.cities.find((c) => c.id === 2)), null, 'not an own city');
  s.gold[0] = 12;
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'warrior', reason: 'the cheapest all-round unit' }, 'a horseman is too dear');
  s.gold[0] = 8;
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'scout', reason: 'the best you can afford now' });
  s.gold[0] = 30;
  const occ = mk(1, 0, capital.q, capital.r);
  assert.equal(suggestRecruit(s, 0, capital), null, 'occupied city');
  s.units = s.units.filter((u) => u !== occ);

  // enemy horsemen nearby → spearman; a mixed crowd → warrior; far horsemen don't count
  let [a, b, c] = ring(4);
  mk(50, 1, a.q, a.r, 'horseman');
  mk(51, 1, b.q, b.r, 'horseman');
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'spearman', reason: 'counters the 2 enemy horsemen nearby' });
  s.units.pop();
  assert.equal(suggestRecruit(s, 0, capital).reason, 'counters the 1 enemy horseman nearby');
  mk(52, 1, b.q, b.r, 'warrior');
  mk(53, 1, c.q, c.r, 'archer');
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'warrior', reason: 'a solid defender against the 3 enemies nearby' }, 'horsemen are a minority');
  // two melee units of ours and no archers → an archer to back them up
  const [m1, m2] = ring(1);
  mk(2, 0, m1.q, m1.r); mk(3, 0, m2.q, m2.r, 'spearman');
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'archer', reason: 'supports your front line from 2 tiles away' });
  mk(4, 0, ring(1)[0].q, ring(1)[0].r, 'archer');
  assert.equal(suggestRecruit(s, 0, capital).type, 'warrior', 'enough archers already');
  s.units = [];
  const far = ring(7)[0];
  mk(54, 1, far.q, far.r, 'horseman');
  assert.equal(suggestRecruit(s, 0, capital).type, 'horseman', 'a horseman 7 tiles away is not nearby');

  // a known enemy city within 5 tiles → catapult (walls named), not with a catapult in the army or crowds around
  s.units = [];
  const spot = ring(4)[0];
  brookby.q = spot.q; brookby.r = spot.r; brookby.owner = 1;
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'catapult', reason: 'strong against the garrison of Brookby' });
  brookby.buildings = ['walls'];
  assert.deepEqual(suggestRecruit(s, 0, capital), { type: 'catapult', reason: 'ignores the walls of Brookby' });
  s.gold[0] = 15;
  assert.equal(suggestRecruit(s, 0, capital).type, 'warrior', 'a catapult is too dear, no neutral city left for a horseman');
  s.gold[0] = 30;
  const cat = mk(5, 0, far.q, far.r, 'catapult');
  assert.equal(suggestRecruit(s, 0, capital).type, 'warrior', 'one catapult is enough');
  s.units = s.units.filter((u) => u !== cat);
  [a, b] = ring(3);
  mk(55, 1, a.q, a.r, 'warrior'); mk(56, 1, b.q, b.r, 'warrior');
  assert.equal(suggestRecruit(s, 0, capital).type, 'warrior', 'two enemies at the gates beat a siege');

  // fog: a scout while most of the map is unknown (not with a scout already); hidden enemies and unexplored cities don't count
  ({ s, mk, capital, brookby } = advisorSetup({ fog: true }));
  s.gold[0] = 30;
  updateExplored(s);
  const pick = suggestRecruit(s, 0, capital);
  assert.equal(pick.type, 'scout');
  assert.match(pick.reason, /^\d+ % of the map is still unexplored$/);
  const hidden = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && distance(t, capital) === 5);
  mk(57, 1, hidden.q, hidden.r, 'horseman');
  assert.equal(suggestRecruit(s, 0, capital).type, 'scout', 'a horseman in the fog is unknown');
  mk(6, 0, ring(1)[0].q, ring(1)[0].r, 'scout');
  updateExplored(s);
  const again = suggestRecruit(s, 0, capital);
  assert.notEqual(again.type, 'scout', 'already has a scout');
  assert.ok(!again.reason.includes('Brookby') || exploredTiles(s, 0).has(key(brookby.q, brookby.r)), 'an unexplored city is never named');

  // the advisor names the suggestion, and the state is untouched
  const before = JSON.stringify(s);
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'recruit');
  assert.equal(tip.unitType, again.type);
  assert.ok(tip.text.endsWith(`in Your Capital (${again.reason}).`), tip.text);
  assert.match(tip.text, / recruit an? [A-Z]/);
  assert.equal(JSON.stringify(s), before);
  assert.equal(suggestRecruit(createGame({ seed: 3 }), 1, null), null);
  s.winner = 0;
  assert.equal(suggestRecruit(s, 0, capital), null, 'nothing after the game');
});

test('city growth: sizes after the owner\'s turns, income, siege halts it, capture shrinks it, events replay, migration', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false, seasons: false }); // exact incomes – no autumn harvest
  s.units = [];
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const neutral = s.cities.find((c) => c.owner === null);
  assert.ok(s.cities.every((c) => c.size === 1 && c.growth === 0), 'every city starts at size 1');
  assert.equal(growthLeft(cap), GROWTH.turns[0]);
  assert.equal(growthLeft(neutral), null);
  assert.match(growthText(s, neutral), /^Size 1\/3 · neutral cities don't grow$/);
  assert.equal(growthText(s, cap), `Size 1/3 · grows in ${GROWTH.turns[0]} turns`);
  const income1 = cityIncome(cap, s);
  // only the owner's turns count: run whole rounds and watch the capital
  let rounds = 0;
  let grewEv = null;
  while (citySize(cap) === 1 && rounds < 20) {
    endTurn(s); // to the AI
    endTurn(s); // back to the player – the capital grows here
    rounds++;
    const evs = drainEvents(s);
    grewEv = evs.find((e) => e.type === 'grow' && e.cityId === cap.id) || grewEv;
  }
  assert.equal(rounds, GROWTH.turns[0]);
  assert.equal(citySize(cap), 2);
  assert.equal(cap.growth, 0);
  assert.deepEqual(grewEv, { type: 'grow', cityId: cap.id, player: 0, size: 2 });
  assert.equal(cityIncome(cap, s), income1 + GROWTH.income);
  assert.equal(cityInfo(s, cap).size, 2);
  assert.match(s.log.map((l) => l.msg).join('|'), new RegExp(`${cap.name} grew to size 2`));
  assert.equal(citySize(neutral), 1, 'neutral cities stay small');
  assert.equal(growthText(s, cap), `Size 2/3 · grows in ${GROWTH.turns[1]} turns`);
  // a new size pays already in the turn it is reached (growth runs before income)
  cap.growth = GROWTH.turns[1] - 1;
  s.current = 1;
  const g = s.gold[0];
  endTurn(s);
  assert.equal(citySize(cap), 3);
  assert.equal(s.gold[0] - g, incomeOf(s, 0));
  assert.equal(cityIncome(cap, s), income1 + 2 * GROWTH.income);
  assert.equal(growthLeft(cap), null);
  assert.equal(growthText(s, cap), 'Size 3/3 · fully grown');
  assert.deepEqual(growCities(s, 0), [], 'no growth past the largest size');
  assert.equal(cap.growth, 0);

  // an enemy next to the city halts growth (own units next to it don't)
  const city2 = s.cities.find((c) => c.owner === 1);
  const [n1, n2] = neighbors(city2.q, city2.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  spawnUnit(s, 'warrior', 1, n1.q, n1.r);
  assert.ok(!citySieged(s, city2));
  growCities(s, 1);
  assert.equal(city2.growth, 1);
  const besieger = spawnUnit(s, 'warrior', 0, n2.q, n2.r);
  assert.ok(citySieged(s, city2));
  assert.match(growthText(s, city2), /growth halted: enemy at the gates/);
  growCities(s, 1);
  assert.equal(city2.growth, 1, 'halted');
  // capture: one size lost, growth starts anew, the capture event carries the size and replays
  city2.size = 3; city2.growth = 4;
  s.units = s.units.filter((u) => u.owner === 0);
  s.current = 0;
  besieger.movesLeft = 2; besieger.hasAttacked = false;
  drainEvents(s);
  const before = cloneState(s);
  assert.ok(moveUnit(s, besieger.id, city2.q, city2.r));
  assert.equal(city2.owner, 0);
  assert.equal(citySize(city2), 2);
  assert.equal(city2.growth, 0);
  const evs = drainEvents(s);
  assert.equal(evs.find((e) => e.type === 'capture').size, 2);
  for (const e of evs) applyEvent(before, e);
  const c2 = before.cities.find((c) => c.id === city2.id);
  assert.equal(c2.size, 2);
  assert.equal(c2.growth, 0);
  // the grow event replays too
  const copy = cloneState(s);
  applyEvent(copy, { type: 'grow', cityId: cap.id, player: 0, size: 3 });
  assert.equal(copy.cities.find((c) => c.id === cap.id).size, 3);
  // size 1 stays 1 when captured
  const n = s.cities.find((c) => c.owner === null);
  n.size = 1;
  assert.equal(Math.max(1, citySize(n) - GROWTH.captureLoss), 1);
  assert.equal(citySize({ owner: 0 }), 1, 'a missing size counts as 1');
  assert.equal(soundFor({ type: 'grow', player: 0 }, 0), 'boon');

  // validation and migration
  assert.equal(stateProblem(s), null);
  const bad = cloneState(s); bad.cities[0].size = 4;
  assert.match(stateProblem(bad), /bad size/);
  const bad2 = cloneState(s); bad2.cities[0].growth = -1;
  assert.match(stateProblem(bad2), /bad growth/);
  const old = cloneState(createGame({ seed: 2 }));
  old.version = 25;
  for (const c of old.cities) { delete c.size; delete c.growth; }
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.ok(m.cities.every((c) => c.size === 1 && c.growth === 0));
});

test('city growth in real AI-vs-AI games: sizes stay in range, the AI values grown cities a bit more', () => {
  for (const seed of [2, 7]) {
    const s = createGame({ seed, size: 'medium', fog: false });
    let maxSize = 1;
    for (let i = 0; i < 120 && s.winner === null; i++) {
      runAITurn(s);
      drainEvents(s);
      endTurn(s);
      for (const c of s.cities) {
        assert.ok(c.size >= 1 && c.size <= GROWTH.maxSize, `seed ${seed}: size ${c.size}`);
        if (c.owner === null) assert.equal(c.size, 1);
        maxSize = Math.max(maxSize, c.size);
      }
      assert.equal(stateProblem(s), null);
    }
    assert.ok(maxSize >= 2, `seed ${seed}: no city ever grew`);
  }
  const s = createGame({ seed: 4, fog: false });
  const u = s.units.find((x) => x.owner === 1);
  const enemyCap = s.cities.find((c) => c.capital && c.owner === 0);
  const w1 = goalsFor(s, u).find((g) => g.q === enemyCap.q && g.r === enemyCap.r).w;
  enemyCap.size = 3;
  const w3 = goalsFor(s, u).find((g) => g.q === enemyCap.q && g.r === enemyCap.r).w;
  assert.ok(Math.abs(w3 - w1 - 2 * GROWTH.aiGoalBonus) < 1e-9);
});

test('trade routes: road-linked cities earn gold, enemy units cut the road, neutral and enemy cities break it, built roads link', () => {
  const s = createGame({ seed: 2, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const byId = (id) => s.cities.find((c) => c.id === id);
  assert.equal(tradeRoute(s, cap), 'hub');
  assert.equal(tradeRoute(s, byId(3)), null, 'neutral cities have no route');
  assert.equal(tradeText(s, byId(3)), '');
  assert.match(tradeText(s, cap), /^Trade hub/);
  // a near city on the road earns the bonus as soon as it is ours
  const city = byId(5);
  city.owner = 0;
  assert.equal(tradeRoute(s, city), 'linked');
  const linkedIncome = cityIncome(city, s);
  assert.equal(tradeText(s, city), `Trade route to the capital: +${TRADE.income} gold`);
  assert.equal(cityInfo(s, city).income, cityIncome(city, s));
  const inc = incomeOf(s, 0);

  // enemy units on the city's road neighbours cut it; own units don't
  const roadNs = neighbors(city.q, city.r).filter((n) => tileAt(s, n.q, n.r)?.road && !cityAt(s, n.q, n.r));
  assert.ok(roadNs.length >= 1);
  const own = spawnUnit(s, 'warrior', 0, roadNs[0].q, roadNs[0].r);
  assert.equal(tradeRoute(s, city), 'linked', 'own units keep the road open');
  s.units = [];
  for (const n of roadNs) spawnUnit(s, 'warrior', 1, n.q, n.r);
  assert.equal(tradeRoute(s, city), 'cut');
  assert.equal(incomeOf(s, 0), inc - TRADE.income);
  assert.equal(cityIncome(city, s), linkedIncome - TRADE.income);
  assert.match(tradeText(s, city), /cut: an enemy blocks the road/);
  assert.deepEqual(cutRoutes(s, 0).map((c) => c.id), [city.id]);
  // the cut costs gold at the start of the turn; the route reopens when the enemy leaves
  s.current = 1;
  let g = s.gold[0];
  endTurn(s);
  assert.equal(s.gold[0] - g, incomeOf(s, 0));
  s.units = [];
  assert.equal(tradeRoute(s, city), 'linked');
  assert.equal(own.owner, 0);

  // no road at all: 'none'; a road built next to the city links it again
  for (const n of roadNs) tileAt(s, n.q, n.r).road = false;
  assert.equal(tradeRoute(s, city), 'none');
  assert.match(tradeText(s, city), /No trade route/);
  assert.deepEqual(cutRoutes(s, 0), []);
  const builder = spawnUnit(s, 'warrior', 0, roadNs[0].q, roadNs[0].r);
  builder.movesLeft = 1;
  builder.hasAttacked = false;
  s.current = 0;
  s.gold[0] = 50;
  if (territoryOwner(s, builder.q, builder.r) === 0) {
    assert.ok(buildRoad(s, builder.id));
  } else {
    tileAt(s, builder.q, builder.r).road = true; // outside own territory: lay it by hand
  }
  for (const n of roadNs.slice(1)) tileAt(s, n.q, n.r).road = true;
  assert.equal(tradeRoute(s, city), 'linked');
  s.units = [];

  // own cities are links, neutral and enemy cities break the chain
  const far = byId(4);
  far.owner = 0;
  byId(6).owner = 0;
  assert.equal(tradeRoute(s, far), 'none', 'the road runs through a neutral city');
  byId(3).owner = 0;
  assert.equal(tradeRoute(s, far), 'linked', 'through an own city it works');
  byId(3).owner = 1;
  assert.equal(tradeRoute(s, far), 'none', 'an enemy city breaks it too');
  assert.equal(tradeRoute(s, city), 'linked', 'other routes are unaffected');
  // a captured enemy capital is a hub for its new owner
  const enemyCap = s.cities.find((c) => c.capital && c.owner === 1);
  enemyCap.owner = 0;
  assert.equal(tradeRoute(s, enemyCap), 'hub');
  // the AI's cities follow the same rules
  byId(3).owner = 1;
  enemyCap.owner = 1;
  assert.ok(['linked', 'none', 'cut'].includes(tradeRoute(s, byId(3))));
  assert.equal(stateProblem(s), null);
});

test('trade routes: the advisor points at a visible enemy on the road, never at a hidden one', () => {
  const s = createGame({ seed: 2, fog: true, happenings: false });
  s.units = s.units.filter((u) => u.owner === 0);
  const city = s.cities.find((c) => c.id === 5);
  city.owner = 0;
  const roadNs = neighbors(city.q, city.r).filter((n) => tileAt(s, n.q, n.r)?.road && !cityAt(s, n.q, n.r));
  s.gold[0] = 0;
  const blockers = roadNs.map((n) => spawnUnit(s, 'archer', 1, n.q, n.r));
  // a guard in the city, so the city is guarded and sees its neighbours
  spawnUnit(s, 'spearman', 0, city.q, city.r);
  updateExplored(s);
  let tips = adviseTurn(s, 0);
  const tip = tips.find((t) => t.kind === 'trade');
  assert.ok(tip, JSON.stringify(tips));
  assert.equal(tip.icon, ADVISOR.kinds.trade.icon);
  assert.equal(tip.cityId, city.id);
  assert.ok(blockers.some((b) => b.q === tip.q && b.r === tip.r), 'the hint points at a blocker');
  assert.equal(tip.text, `The trade route from ${city.name} is cut – drive the enemy Archer off the road (+${TRADE.income} gold).`);
  // a blocker out of sight (on a bigger map): the route is cut but the advisor keeps quiet
  const b = createGame({ seed: 4, size: 'large', fog: true, happenings: false });
  b.units = b.units.filter((u) => u.owner === 0);
  b.gold[0] = 0;
  const linked = b.cities.find((c) => c.id === 3);
  linked.owner = 0;
  assert.equal(tradeRoute(b, linked), 'linked');
  const seen = visibleTiles(b, 0);
  const spot = Object.values(b.tiles).find((t) => {
    if (!t.road || cityAt(b, t.q, t.r) || seen.has(key(t.q, t.r))) return false;
    const e = spawnUnit(b, 'warrior', 1, t.q, t.r);
    const cut = tradeRoute(b, linked) === 'cut';
    b.units = b.units.filter((u) => u !== e);
    return cut;
  });
  assert.ok(spot, 'some unseen road tile cuts the route');
  const hidden = spawnUnit(b, 'warrior', 1, spot.q, spot.r);
  assert.ok(!visibleTiles(b, 0).has(key(hidden.q, hidden.r)));
  assert.equal(tradeRoute(b, linked), 'cut');
  assert.deepEqual(cutRoutes(b, 0).map((c) => c.id), [linked.id]);
  tips = adviseTurn(b, 0);
  assert.ok(!tips.some((t) => t.kind === 'trade'), 'hidden blockers stay hidden');
  // once it is seen, the advisor names it
  const look = neighbors(spot.q, spot.r).find((n) => isPassable(b, n.q, n.r) && !unitAt(b, n.q, n.r) && !cityAt(b, n.q, n.r));
  spawnUnit(b, 'scout', 0, look.q, look.r);
  // the own units have struck already, so a focus-fire hint on the blocker doesn't push this one out of the three
  for (const u of b.units.filter((x) => x.owner === 0)) u.hasAttacked = true;
  const seenTip = adviseTurn(b, 0).find((t) => t.kind === 'trade');
  assert.ok(seenTip, JSON.stringify(adviseTurn(b, 0)));
  assert.deepEqual([seenTip.q, seenTip.r, seenTip.cityId], [spot.q, spot.r, linked.id]);
});

test('trade routes: the AI walks onto enemy roads to cut working routes, one blockader per route, melee only', (ctx) => {
  gatesOff(ctx); // the scenario leaves a player city empty within the AI's reach – AI open gates would take it first
  const s = createGame({ seed: 2, fog: false, happenings: false });
  s.units = [];
  const city = s.cities.find((c) => c.id === 5);
  city.owner = 0;
  const [gate] = neighbors(city.q, city.r).filter((n) => tileAt(s, n.q, n.r)?.road && !cityAt(s, n.q, n.r));
  // a raider two tiles from the gate tile
  const spot = Object.values(s.tiles).find((t) => distance(t, gate) === 2 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !t.road);
  const raider = spawnUnit(s, 'warrior', 1, spot.q, spot.r);
  assert.deepEqual(routesCutBy(s, raider, gate.q, gate.r).map((c) => c.id), [city.id]);
  assert.deepEqual(routesCutBy(s, raider, spot.q, spot.r), [], 'not a road tile');
  const know = aiKnowledge(s, 1);
  const goals = blockadeGoals(s, raider, know);
  assert.ok(goals.some((g) => g.q === gate.q && g.r === gate.r && g.blockade), JSON.stringify(goals));
  assert.ok(goals.every((g) => distance(g, raider) <= BLOCKADE_DETOUR && routesCutBy(s, raider, g.q, g.r).length));
  assert.ok(goalsFor(s, raider, know).some((g) => g.blockade));
  // archers don't blockade
  const archer = spawnUnit(s, 'archer', 1, spot.q, spot.r);
  assert.deepEqual(blockadeGoals(s, archer, know), []);
  s.units = s.units.filter((u) => u !== archer);
  // standing on the gate it still counts (it doesn't block itself), so it stays put
  raider.q = gate.q; raider.r = gate.r;
  assert.equal(tradeRoute(s, city), 'cut');
  assert.deepEqual(routesCutBy(s, raider, gate.q, gate.r).map((c) => c.id), [city.id]);
  // a second unit gets no goal for a route that is already cut
  const second = spawnUnit(s, 'warrior', 1, spot.q, spot.r);
  assert.ok(!blockadeGoals(s, second, know).some((g) => routesCutBy(s, second, g.q, g.r).some((c) => c.id === city.id)));
  // own routes are never a goal
  s.units = [];
  const own = spawnUnit(s, 'warrior', 0, spot.q, spot.r);
  assert.deepEqual(blockadeGoals(s, own, aiKnowledge(s, 0)), []);
  assert.deepEqual(routesCutBy(s, own, gate.q, gate.r), []);
  // a real AI turn (bigger map): a raider next to the road, away from cities, steps onto it and cuts the route
  const b = createGame({ seed: 4, size: 'large', fog: false, happenings: false });
  b.units = [];
  const town = b.cities.find((c) => c.id === 3);
  town.owner = 0;
  assert.equal(tradeRoute(b, town), 'linked');
  const probe = { id: -1, owner: 1, type: 'warrior' };
  const far = (t) => b.cities.every((c) => c.owner === 1 || distance(c, t) >= 3);
  let pair = null;
  for (const t of Object.values(b.tiles)) {
    if (pair || !far(t) || !routesCutBy(b, probe, t.q, t.r).some((c) => c.id === town.id)) continue;
    const n = neighbors(t.q, t.r).find((x) => isPassable(b, x.q, x.r) && !cityAt(b, x.q, x.r) && far(x) && !tileAt(b, x.q, x.r).road);
    if (n) pair = { t, n };
  }
  assert.ok(pair, 'a road tile away from cities cuts the route');
  const r2 = spawnUnit(b, 'warrior', 1, pair.n.q, pair.n.r);
  b.current = 1;
  b.gold[1] = 0;
  r2.movesLeft = UNIT_TYPES.warrior.move; r2.hasAttacked = false;
  runAITurn(b);
  assert.equal(tradeRoute(b, town), 'cut', `raider at ${r2.q},${r2.r}, road ${pair.t.q},${pair.t.r}`);
});

test('unrest: a city taken from the enemy pays nothing and does not grow until calm, a garrison calms it twice as fast', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const enemyCity = s.cities.find((c) => c.owner === 1 && !c.capital) || (() => {
    const c = s.cities.find((x) => x.owner === null); c.owner = 1; return c;
  })();
  const neutral = s.cities.find((c) => c.owner === null && c.id !== enemyCity.id);
  assert.equal(cityUnrest(enemyCity), 0);
  assert.equal(unrestText(s, enemyCity), '');
  // a neutral city joins willingly
  const n1 = neighbors(neutral.q, neutral.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const a = spawnUnit(s, 'warrior', 0, n1.q, n1.r);
  a.movesLeft = 2;
  assert.ok(moveUnit(s, a.id, neutral.q, neutral.r));
  assert.equal(neutral.owner, 0);
  assert.equal(cityUnrest(neutral), 0, 'no unrest after taking a neutral city');
  assert.equal(drainEvents(s).find((e) => e.type === 'capture').unrest, 0);
  // an enemy city resists
  enemyCity.size = 2;
  const income = cityIncome(enemyCity, s);
  const n2 = neighbors(enemyCity.q, enemyCity.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const b = spawnUnit(s, 'warrior', 0, n2.q, n2.r);
  b.movesLeft = 2;
  const before = cloneState(s);
  assert.ok(moveUnit(s, b.id, enemyCity.q, enemyCity.r));
  assert.equal(enemyCity.owner, 0);
  assert.equal(cityUnrest(enemyCity), UNREST.turns);
  const evs = drainEvents(s);
  assert.equal(evs.find((e) => e.type === 'capture').unrest, UNREST.turns);
  for (const e of evs) applyEvent(before, e);
  assert.equal(before.cities.find((c) => c.id === enemyCity.id).unrest, UNREST.turns, 'the capture replays with unrest');
  assert.equal(cityIncome(enemyCity, s), 0, 'no income in unrest');
  assert.equal(cityInfo(s, enemyCity).income, 0);
  assert.equal(cityInfo(s, enemyCity).unrest, UNREST.turns);
  assert.match(growthText(s, enemyCity), /growth halted: unrest$/);
  assert.ok(income > 0);
  // with the conqueror inside it calms by 2 per own turn
  assert.equal(unrestCalm(s, enemyCity), UNREST.garrisonCalm);
  assert.equal(unrestTurnsLeft(s, enemyCity), Math.ceil(UNREST.turns / UNREST.garrisonCalm));
  assert.equal(unrestText(s, enemyCity), `Unrest: no income, no growth · calms in 2 turns (the garrison keeps order)`);
  // without a garrison by 1
  b.q = n2.q; b.r = n2.r;
  assert.equal(unrestCalm(s, enemyCity), 1);
  assert.equal(unrestText(s, enemyCity), `Unrest: no income, no growth · calms in ${UNREST.turns} turns (a garrison would calm it faster)`);
  // play whole rounds without a garrison: the city pays nothing for turns.length-1 turns, then pays at once
  const paid = [];
  for (let i = 0; i < UNREST.turns; i++) {
    s.current = 1;
    const g = s.gold[0];
    const growth = enemyCity.growth;
    endTurn(s);
    paid.push(s.gold[0] - g);
    if (i < UNREST.turns - 1) {
      assert.equal(cityUnrest(enemyCity), UNREST.turns - 1 - i);
      assert.equal(enemyCity.growth, growth, 'no growth in unrest');
      assert.equal(paid[i], incomeOf(s, 0));
    }
  }
  assert.equal(cityUnrest(enemyCity), 0);
  assert.equal(enemyCity.unrest, undefined, 'a calm city drops the field');
  assert.equal(paid[UNREST.turns - 1], incomeOf(s, 0), 'a city that calms pays the same turn');
  assert.ok(cityIncome(enemyCity, s) > 0);
  const calmEv = drainEvents(s).find((e) => e.type === 'calm');
  assert.deepEqual(calmEv, { type: 'calm', cityId: enemyCity.id, player: 0 });
  assert.match(s.log.map((l) => l.msg).join('|'), new RegExp(`${enemyCity.name} accepted its new rulers`));
  const copy = cloneState(s); copy.cities.find((c) => c.id === enemyCity.id).unrest = 2;
  applyEvent(copy, calmEv);
  assert.equal(cityUnrest(copy.cities.find((c) => c.id === enemyCity.id)), 0, 'the calm event replays');
  assert.equal(soundFor({ type: 'calm', player: 0 }, 0), 'boon');
  // with a garrison: 4 → 2 → 0, pays on the second turn
  enemyCity.unrest = UNREST.turns;
  b.q = enemyCity.q; b.r = enemyCity.r;
  assert.deepEqual(calmCities(s, 0), []);
  assert.equal(cityUnrest(enemyCity), UNREST.turns - UNREST.garrisonCalm);
  assert.deepEqual(calmCities(s, 0).map((c) => c.id), [enemyCity.id]);
  assert.deepEqual(calmCities(s, 1), [], 'only the owner\'s cities calm');
  // an enemy unit inside doesn't count as a garrison
  enemyCity.unrest = 3;
  b.owner = 1;
  assert.equal(unrestCalm(s, enemyCity), 1);
  b.owner = 0;
  // the old owner retaking it suffers the same
  s.units = s.units.filter((u) => u.id !== b.id);
  enemyCity.unrest = 1;
  const back = spawnUnit(s, 'warrior', 1, n2.q, n2.r);
  s.current = 1; back.movesLeft = 2; back.hasAttacked = false;
  assert.ok(moveUnit(s, back.id, enemyCity.q, enemyCity.r));
  assert.equal(enemyCity.owner, 1);
  assert.equal(cityUnrest(enemyCity), UNREST.turns, 'retaking a city also starts unrest anew');
  // no calming after the game is over
  const over = cloneState(s); over.winner = 0;
  assert.deepEqual(calmCities(over, 1), []);
  // validation and migration
  assert.equal(stateProblem(s), null);
  const bad = cloneState(s); bad.cities[0].unrest = UNREST.turns + 1;
  assert.match(stateProblem(bad), /bad unrest/);
  const bad2 = cloneState(s); bad2.cities[0].unrest = 'x';
  assert.match(stateProblem(bad2), /bad unrest/);
  const old = cloneState(createGame({ seed: 2 }));
  old.version = 26;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.ok(m.cities.every((c) => cityUnrest(c) === 0));
});

test('unrest: the advisor sends a unit into an unguarded restless city, the AI keeps a garrison in one', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const city = s.cities.find((c) => c.owner === null);
  city.owner = 0;
  city.unrest = 3;
  const n = neighbors(city.q, city.r).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r));
  const u = spawnUnit(s, 'warrior', 0, n.q, n.r);
  u.movesLeft = 2;
  s.gold[0] = 0;
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'unrest');
  assert.ok(tip, 'unrest hint');
  assert.equal(tip.unitId, u.id);
  assert.equal(tip.cityId, city.id);
  assert.equal(tip.text, `${city.name} is in unrest – move ${unitTitle(u)} in as a garrison to calm it faster.`);
  // nobody can reach it → no hint; a garrison inside → no hint; a calm city → no hint
  u.movesLeft = 0;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'unrest'));
  u.movesLeft = 2;
  moveUnit(s, u.id, city.q, city.r);
  u.movesLeft = 2;
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'unrest'));
  // AI: a unit standing in its restless city is kept there even with no enemy around
  const ai = s.cities.find((c) => c.owner === null && c.id !== city.id);
  ai.owner = 1;
  const g = spawnUnit(s, 'archer', 1, ai.q, ai.r);
  s.units = s.units.filter((x) => x.owner === 1); // no threats anywhere
  s.current = 1;
  assert.ok(!assignGarrisons(s, 1).has(g.id), 'a calm city needs no garrison without a threat');
  ai.unrest = 2;
  assert.equal(assignGarrisons(s, 1).get(g.id), ai);
  g.movesLeft = unitMove(s, g);
  runAITurn(s);
  const g2 = getUnit(s, g.id);
  assert.ok(g2 && g2.q === ai.q && g2.r === ai.r, 'the AI garrison stayed in the restless city');
});

test('city focus: commerce, granary and fortress change income, growth and defense; the event replays; capture resets it', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const neutral = s.cities.find((c) => c.owner === null);
  assert.equal(focusOf(cap), 'balanced');
  assert.equal(focusOf(neutral), 'balanced');
  assert.equal(focusText(cap), `⚖ Focus: Balanced (no bonus, no cost)`);
  const base = cityIncome(cap, s);
  // who may set it
  assert.ok(!setFocus(s, cap.id, 'nonsense'));
  assert.ok(!setFocus(s, cap.id, 'balanced'), 'already balanced');
  assert.ok(!setFocus(s, neutral.id, 'commerce'), 'not own city');
  s.current = 1;
  assert.ok(!setFocus(s, cap.id, 'commerce'), 'not on the enemy turn');
  s.current = 0;
  // commerce: +1 gold, no growth
  const before = cloneState(s);
  assert.ok(setFocus(s, cap.id, 'commerce'));
  assert.equal(cap.focus, 'commerce');
  assert.equal(cityIncome(cap, s), base + FOCUS.kinds.commerce.gold);
  assert.equal(cityInfo(s, cap).focus, 'commerce');
  assert.equal(growthLeft(cap), null);
  assert.equal(growthText(s, cap), 'Size 1/3 · growth halted: commerce focus');
  const evs = drainEvents(s);
  assert.deepEqual(evs, [{ type: 'focus', cityId: cap.id, focus: 'commerce' }]);
  for (const e of evs) applyEvent(before, e);
  assert.equal(before.cities.find((c) => c.id === cap.id).focus, 'commerce', 'the focus replays');
  assert.equal(soundFor(evs[0]), 'click');
  for (let i = 0; i < 6; i++) { endTurn(s); endTurn(s); }
  assert.equal(citySize(cap), 1, 'commerce halts growth');
  assert.equal(cap.growth || 0, 0);
  // granary: twice as fast, -1 gold; the income is paid at the start of the owner's turn
  assert.ok(setFocus(s, cap.id, 'granary'));
  assert.equal(cityIncome(cap, s), base + FOCUS.kinds.granary.gold);
  assert.equal(growthLeft(cap), Math.ceil(GROWTH.turns[0] / 2));
  assert.equal(growthText(s, cap), `Size 1/3 · grows in ${Math.ceil(GROWTH.turns[0] / 2)} turns`);
  let turns = 0;
  while (citySize(cap) === 1 && turns < 20) { endTurn(s); const g = s.gold[1]; endTurn(s); turns++; assert.ok(g >= 0); }
  assert.equal(turns, Math.ceil(GROWTH.turns[0] / 2), 'granary halves the wait');
  // balanced again: the event carries 'balanced' and the field disappears
  const b2 = cloneState(s);
  assert.ok(setFocus(s, cap.id, 'balanced'));
  assert.equal(cap.focus, undefined);
  for (const e of drainEvents(s)) applyEvent(b2, e);
  assert.equal(b2.cities.find((c) => c.id === cap.id).focus, undefined);
  // fortress: +20 % garrison defense, not against siege engines, -1 gold
  const g = spawnUnit(s, 'warrior', 0, cap.q, cap.r);
  const n = neighbors(cap.q, cap.r).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r));
  const foe = spawnUnit(s, 'warrior', 1, n.q, n.r);
  const cat = { ...foe, type: 'catapult' };
  const plain = defenseValue(s, g, foe);
  const vsSiege = defenseValue(s, g, cat);
  const pct = cityInfo(s, cap).defensePct;
  assert.ok(setFocus(s, cap.id, 'fortress'));
  assert.ok(Math.abs(defenseValue(s, g, foe) - plain * (1 + FOCUS.kinds.fortress.defBonus)) < 1e-9);
  assert.ok(Math.abs(defenseValue(s, g, cat) - vsSiege) < 1e-9, 'siege engines ignore the fortress');
  assert.ok(cityInfo(s, cap).defensePct > pct);
  assert.equal(cityIncome(cap, s), cityIncome(b2.cities.find((c) => c.id === cap.id), b2) + FOCUS.kinds.fortress.gold);
  assert.match(growthText(s, cap), /growth halted: enemy at the gates/);
  // income never goes below zero
  const poor = { ...neutral, owner: 0, capital: false, buildings: [], focus: 'granary', unrest: undefined };
  assert.ok(cityIncome(poor, s) >= 0);
  // capture resets the focus (also in replay)
  s.current = 1;
  foe.movesLeft = 2;
  s.units = s.units.filter((u) => u.id !== g.id);
  const b3 = cloneState(s);
  assert.ok(moveUnit(s, foe.id, cap.q, cap.r));
  assert.equal(cap.owner, 1);
  assert.equal(cap.focus, undefined, 'a captured city goes back to balanced');
  for (const e of drainEvents(s)) applyEvent(b3, e);
  assert.equal(b3.cities.find((c) => c.id === cap.id).focus, undefined);
  // validation and migration
  const v = cloneState(s);
  v.cities[0].owner = 0; v.cities[0].focus = 'fortress';
  assert.equal(stateProblem(v), null);
  v.cities[0].focus = 'castle';
  assert.match(stateProblem(v), /bad focus/);
  v.cities[0].focus = 'balanced';
  assert.match(stateProblem(v), /bad focus/, 'balanced is stored as no field');
  v.cities[0].focus = 'commerce'; v.cities[0].owner = null;
  assert.match(stateProblem(v), /bad focus/, 'neutral cities have no focus');
  const old = cloneState(createGame({ seed: 2 }));
  old.version = 27;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 28, 'focus arrived in version 28');
});

test('city focus: the AI picks fortress, granary or commerce; the advisor flags a wasted focus; C cycles it', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  s.current = 1;
  const know = aiKnowledge(s, 1);
  assert.equal(pickFocus(s, 1, aiCap, know), 'granary', 'a small calm city grows');
  aiCap.size = GROWTH.maxSize;
  assert.equal(pickFocus(s, 1, aiCap, know), 'commerce', 'a fully grown one trades');
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && distance(t, aiCap) === FOCUS.aiThreat);
  const foe = spawnUnit(s, 'warrior', 0, far.q, far.r);
  assert.equal(pickFocus(s, 1, aiCap, know), 'fortress', 'an enemy near: fortress');
  aiCap.size = 1;
  foe.q = 0; foe.r = 0;
  const stillFar = distance(foe, aiCap) > FOCUS.aiThreat;
  if (stillFar) {
    aiCap.unrest = 2;
    assert.equal(pickFocus(s, 1, aiCap, know), 'balanced', 'a restless city waits');
    delete aiCap.unrest;
  }
  s.units = s.units.filter((u) => u.id !== foe.id);
  assert.ok(setFocuses(s, 1, know) >= 1);
  assert.equal(focusOf(aiCap), 'granary');
  assert.equal(setFocuses(s, 1, know), 0, 'nothing changes the second time');
  // a real AI turn leaves every own city with a sensible focus, and the player's cities untouched
  const t = createGame({ seed: 5, fog: true, happenings: false });
  for (let i = 0; i < 30 && t.winner === null; i++) {
    endTurn(t);
    runAITurn(t);
    for (const c of t.cities.filter((x) => x.owner === 1)) assert.ok(FOCUS.kinds[focusOf(c)]);
    for (const c of t.cities.filter((x) => x.owner === 0)) assert.equal(c.focus, undefined);
    assert.equal(stateProblem(t), null);
    t.events = [];
    if (t.winner === null) endTurn(t);
    t.current = 0;
  }
  // advisor: a fully grown city that isn't on commerce, an idle fortress
  const a = createGame({ seed: 3, fog: false, happenings: false });
  a.units = [];
  a.gold[0] = 0;
  const cap = a.cities.find((c) => c.owner === 0 && c.capital);
  assert.ok(!adviseTurn(a, 0).some((x) => x.kind === 'focus'));
  cap.size = GROWTH.maxSize;
  let tip = adviseTurn(a, 0).find((x) => x.kind === 'focus');
  assert.equal(tip.text, `${cap.name} is fully grown – switch its focus from Balanced to Commerce (+1 gold a turn).`);
  assert.equal(tip.cityId, cap.id);
  setFocus(a, cap.id, 'commerce');
  assert.ok(!adviseTurn(a, 0).some((x) => x.kind === 'focus'));
  cap.size = 1;
  setFocus(a, cap.id, 'fortress');
  tip = adviseTurn(a, 0).find((x) => x.kind === 'focus');
  assert.equal(tip.text, `No enemy in sight near ${cap.name} – its Fortress focus costs 1 gold a turn.`);
  const n = neighbors(cap.q, cap.r).find((x) => isPassable(a, x.q, x.r) && !cityAt(a, x.q, x.r));
  spawnUnit(a, 'warrior', 1, n.q, n.r);
  assert.ok(!adviseTurn(a, 0).some((x) => x.kind === 'focus'), 'an enemy in sight: the fortress is no waste');
  // keyboard
  assert.deepEqual(keyAction('c'), { type: 'focus' });
  assert.deepEqual(keyAction('C'), { type: 'focus' });
});

test('levy: a grown city trades a size for a free warrior; who can\'t; the events replay; rally point; key L', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  const neutral = s.cities.find((c) => c.owner === null);
  // who can't
  assert.equal(levyProblem(s, cap), `the city must be size ${LEVY.minSize} or more`);
  assert.ok(!levy(s, cap.id));
  cap.size = 3;
  cap.growth = 4;
  assert.equal(levyProblem(s, neutral), 'not your city');
  assert.equal(levyProblem(s, aiCap), 'not your city');
  cap.unrest = 2;
  assert.equal(levyProblem(s, cap), 'the city is in unrest');
  delete cap.unrest;
  const blocker = spawnUnit(s, 'scout', 0, cap.q, cap.r);
  assert.equal(levyProblem(s, cap), 'the city is occupied');
  s.units = s.units.filter((u) => u.id !== blocker.id);
  s.current = 1;
  assert.ok(!canLevy(s, cap), 'not on the enemy turn');
  s.current = 0;
  assert.ok(canLevy(s, cap));
  drainEvents(s);
  // the levy: free, one size less, growth starts anew, a raw warrior that can't act this turn
  const before = cloneState(s);
  const gold = s.gold[0];
  const income = cityIncome(cap, s);
  assert.ok(levy(s, cap.id));
  assert.equal(s.gold[0], gold, 'free');
  assert.equal(citySize(cap), 2);
  assert.equal(cap.growth, 0);
  assert.equal(cityIncome(cap, s), income - GROWTH.income);
  const w = unitAt(s, cap.q, cap.r);
  assert.equal(w.type, LEVY.type);
  assert.equal(w.owner, 0);
  assert.equal(w.hp, UNIT_TYPES[LEVY.type].hp);
  assert.equal(w.xp, 0);
  assert.equal(w.movesLeft, 0);
  assert.ok(!levy(s, cap.id), 'the city is occupied now');
  assert.match(logFor(s, 0).at(-1).msg, new RegExp(`levied a Warrior in ${cap.name} \\(size 2\\)`));
  const evs = drainEvents(s);
  assert.deepEqual(evs.map((e) => e.type), ['levy', 'spawn']);
  assert.equal(soundFor(evs[0]), null);
  assert.equal(soundFor(evs[1]), 'recruit');
  for (const e of evs) applyEvent(before, e);
  const bc = before.cities.find((c) => c.id === cap.id);
  assert.equal(bc.size, 2);
  assert.equal(bc.growth, 0);
  assert.ok(unitAt(before, cap.q, cap.r), 'the levy replays');
  // academy experience is not given, a size-1 city never goes lower, game over blocks it
  s.units = [];
  cap.buildings = [...(cap.buildings || []), 'academy'];
  // rally point: the levied unit marches like a recruit
  const flag = neighbors(cap.q, cap.r).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r));
  assert.ok(setRally(s, cap.id, flag.q, flag.r));
  assert.ok(levy(s, cap.id));
  const w2 = unitAt(s, cap.q, cap.r);
  assert.equal(w2.xp, 0, 'no academy experience for levied units');
  assert.deepEqual(w2.goto, { q: flag.q, r: flag.r });
  assert.equal(citySize(cap), 1);
  s.units = [];
  assert.equal(levyProblem(s, cap), `the city must be size ${LEVY.minSize} or more`);
  cap.size = 2;
  s.winner = 1;
  assert.equal(levyProblem(s, cap), 'the game is over');
  assert.ok(!levy(s, cap.id), 'game over');
  s.winner = null;
  assert.equal(stateProblem(s), null);
  // keyboard
  assert.deepEqual(keyAction('l'), { type: 'levy' });
  assert.deepEqual(keyAction('L'), { type: 'levy' });
});

test('levy: the AI levies only in an emergency, the advisor suggests it when gold runs out', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  s.current = 1;
  aiCap.size = 2;
  s.gold[1] = 0;
  assert.ok(!shouldLevy(s, 1, aiCap), 'no enemy in sight: no levy');
  const near = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && distance(t, aiCap) === LEVY.aiThreat);
  const foe = spawnUnit(s, 'horseman', 0, near.q, near.r);
  assert.ok(shouldLevy(s, 1, aiCap));
  s.gold[1] = 50;
  assert.ok(!shouldLevy(s, 1, aiCap), 'with gold it recruits instead');
  s.gold[1] = 0;
  aiCap.size = 1;
  assert.ok(!shouldLevy(s, 1, aiCap), 'too small');
  aiCap.size = 2;
  // a real AI turn levies a defender
  for (const c of s.cities.filter((x) => x.owner === 1 && x.id !== aiCap.id)) c.size = 1;
  runAITurn(s);
  const def = unitAt(s, aiCap.q, aiCap.r);
  assert.ok(def && def.owner === 1 && def.type === LEVY.type, 'the AI levied a defender');
  assert.equal(citySize(aiCap), 1);
  assert.ok(drainEvents(s).some((e) => e.type === 'levy'));
  // advisor: an unguarded grown city with an enemy near and no gold for any recruit
  const a = createGame({ seed: 3, fog: false, happenings: false });
  a.units = [];
  const cap = a.cities.find((c) => c.owner === 0 && c.capital);
  const n = Object.values(a.tiles).find((t) => isPassable(a, t.q, t.r) && !cityAt(a, t.q, t.r) && distance(t, cap) === 2);
  spawnUnit(a, 'warrior', 1, n.q, n.r);
  a.gold[0] = 0;
  let tip = adviseTurn(a, 0).find((x) => x.kind === 'undefended');
  assert.ok(!/levy/.test(tip.text), 'a size-1 city can\'t levy');
  cap.size = 2;
  tip = adviseTurn(a, 0).find((x) => x.kind === 'undefended');
  assert.equal(tip.text, `${cap.name} is unguarded – an enemy Warrior is 2 tiles away. No gold to recruit – levy a Warrior there (costs a size).`);
  assert.equal(tip.levy, true);
  a.gold[0] = 100;
  tip = adviseTurn(a, 0).find((x) => x.kind === 'undefended');
  assert.ok(!/levy/.test(tip.text) && !tip.levy, 'with gold the advisor doesn\'t suggest a levy');
  assert.ok(foe);
});

test('recruit orders: who may order, bought at the owner\'s turn start once there is gold and room, replay, capture, validation', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const other = s.cities.find((c) => c.owner === null);
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  // who may order
  assert.equal(recruitOrderProblem(s, other, 'archer'), 'not your city');
  assert.equal(recruitOrderProblem(s, aiCap, 'archer'), 'not your city');
  assert.equal(recruitOrderProblem(s, cap, 'dragon'), 'unknown unit');
  assert.equal(recruitOrderProblem(s, cap, 'constructor'), 'unknown unit', 'no prototype keys');
  assert.ok(!setRecruitOrder(s, aiCap.id, 'archer'));
  s.current = 1;
  assert.ok(!setRecruitOrder(s, cap.id, 'archer'), 'not on the enemy turn');
  s.current = 0;
  assert.equal(recruitOrderText(s, cap), '');
  // an order made without gold waits and says why
  const cost = unitCost(s, cap, 'archer');
  s.gold[0] = 0;
  assert.ok(setRecruitOrder(s, cap.id, 'archer'));
  assert.ok(!setRecruitOrder(s, cap.id, 'archer'), 'the same order again changes nothing');
  assert.equal(cap.order, 'archer');
  assert.equal(recruitOrderBlocker(s, cap), 'gold');
  assert.match(recruitOrderText(s, cap), new RegExp(`Ordered: Archer \\(${cost} gold\\).*waits for gold \\(0/${cost}\\)`));
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a saved order is valid');
  // income too small: the order survives the turn start
  const income = incomeOf(s, 0);
  assert.ok(income < cost, 'one turn of income is not enough on this map');
  endTurn(s); endTurn(s);
  assert.equal(s.current, 0);
  assert.equal(cap.order, 'archer', 'still waiting');
  assert.ok(!unitAt(s, cap.q, cap.r));
  // occupied city: waits even with gold
  s.gold[0] = 100;
  const blocker = spawnUnit(s, 'scout', 0, cap.q, cap.r);
  assert.equal(recruitOrderBlocker(s, cap), 'occupied');
  assert.match(recruitOrderText(s, cap), /waits until the city tile is free/);
  assert.deepEqual(fillRecruitOrders(s, 0), []);
  s.units = s.units.filter((u) => u.id !== blocker.id);
  assert.equal(recruitOrderBlocker(s, cap), null);
  // the turn start buys it after income: paid, can't act this turn, order gone, event + replay
  endTurn(s);
  const before = cloneState(s);
  drainEvents(s);
  const goldBefore = s.gold[0];
  const turnStart = cloneState(s);
  endTurn(s);
  const evs = drainEvents(s);
  assert.equal(s.current, 0);
  const u = unitAt(s, cap.q, cap.r);
  assert.ok(u && u.type === 'archer' && u.owner === 0, 'the ordered archer was bought');
  assert.equal(u.movesLeft, 0, 'like a recruit, it acts next turn');
  assert.ok(u.hasAttacked);
  assert.equal(cap.order, undefined);
  assert.equal(s.gold[0], goldBefore + incomeOf(turnStart, 0) - cost);
  const i = evs.findIndex((e) => e.type === 'order');
  assert.ok(i >= 0 && evs[i + 1].type === 'spawn', 'order event right before the spawn');
  assert.deepEqual(evs[i], { type: 'order', cityId: cap.id, player: 0, unitType: 'archer', cost });
  assert.equal(soundFor(evs[i]), null);
  assert.match(logFor(s, 0).at(-1).msg, /recruited Archer/);
  for (const e of evs) applyEvent(before, e);
  assert.equal(before.cities.find((c) => c.id === cap.id).order, undefined, 'the replay clears the order');
  assert.ok(unitAt(before, cap.q, cap.r), 'the replay places the recruit');
  // a harvest at the turn start can pay for the order (orders come after random events)
  s.units = [];
  setRecruitOrder(s, cap.id, 'warrior');
  s.gold[0] = unitCost(s, cap, 'warrior') - HAPPENINGS.kinds.harvest.gold;
  assert.equal(recruitOrderBlocker(s, cap), 'gold');
  applyHappening(s, 0, 'harvest', cap);
  assert.deepEqual(fillRecruitOrders(s, 0).map((o) => o.type), ['warrior']);
  // recruiting anything in the city fulfils the order; clearing; several cities in id order with limited gold
  s.units = [];
  setRecruitOrder(s, cap.id, 'horseman');
  s.gold[0] = 100;
  assert.ok(buyUnit(s, cap.id, 'warrior'));
  assert.equal(cap.order, undefined);
  s.units = [];
  setRecruitOrder(s, cap.id, 'scout');
  assert.ok(clearRecruitOrder(s, cap.id));
  assert.ok(!clearRecruitOrder(s, cap.id), 'nothing left to clear');
  other.owner = 0;
  setRecruitOrder(s, cap.id, 'warrior');
  setRecruitOrder(s, other.id, 'warrior');
  s.gold[0] = unitCost(s, cap, 'warrior');
  const done = fillRecruitOrders(s, 0);
  const first = [cap, other].sort((a, b) => a.id - b.id)[0];
  assert.deepEqual(done.map((o) => o.cityId), [first.id], 'only the first city in id order gets the gold');
  assert.equal(s.gold[0], 0);
  assert.ok(!fillRecruitOrders(s, 1).length, 'not the player\'s turn');
  // a captured city loses its order, also in the replay; game over buys nothing
  const second = first === cap ? other : cap;
  assert.equal(second.order, 'warrior');
  s.current = 1;
  const nb = neighbors(second.q, second.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const raider = spawnUnit(s, 'warrior', 1, nb.q, nb.r);
  raider.movesLeft = 2; raider.hasAttacked = false;
  drainEvents(s);
  const pre2 = cloneState(s);
  assert.ok(moveUnit(s, raider.id, second.q, second.r));
  assert.equal(second.owner, 1);
  assert.equal(second.order, undefined);
  for (const e of drainEvents(s)) applyEvent(pre2, e);
  assert.equal(pre2.cities.find((c) => c.id === second.id).order, undefined);
  s.current = 0;
  s.units = s.units.filter((x) => x.q !== first.q || x.r !== first.r);
  setRecruitOrder(s, first.id, 'warrior');
  s.gold[0] = 100;
  s.winner = 1;
  assert.deepEqual(fillRecruitOrders(s, 0), []);
  assert.equal(recruitOrderProblem(s, first, 'warrior'), 'the game is over');
  // validation and migration
  const bad = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  bad.cities[0].order = 'dragon';
  assert.match(stateProblem(bad), /bad order/);
  const neutralOrder = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  neutralOrder.cities.find((c) => c.owner === null).order = 'warrior';
  assert.match(stateProblem(neutralOrder), /bad order/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 28;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 29, 'recruit orders arrived in version 29');
});

test('recruit orders: in a real game against the AI only the player has orders and the state stays valid', () => {
  const s = createGame({ seed: 5, happenings: true });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  let bought = 0;
  for (let i = 0; i < 40 && s.winner === null; i++) {
    // the player only orders a warrior in the capital every turn, whatever the gold, and walks the last one out
    const g = unitAt(s, cap.q, cap.r);
    if (g && g.owner === 0) {
      const out = [...reachable(s, g).keys()].map((k) => k.split(',').map(Number)).find(([q, r]) => !cityAt(s, q, r) && !unitAt(s, q, r));
      if (out) moveUnit(s, g.id, out[0], out[1]);
    }
    if (cap.owner === 0) setRecruitOrder(s, cap.id, 'warrior');
    endTurn(s);
    runAITurn(s);
    drainEvents(s);
    if (s.winner !== null) break;
    endTurn(s);
    bought += drainEvents(s).filter((e) => e.type === 'order').length;
    assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, `turn ${s.turn}`);
    assert.ok(s.cities.every((c) => !c.order || c.owner === 0), 'only the player has orders');
  }
  assert.ok(bought >= 2, `several orders were fulfilled (${bought})`);
});

// A plains tile with plains around it, away from cities – a clean place to test movement.
function openPlains(s, avoid = []) {
  return Object.values(s.tiles).find((t) => t.terrain === 'plains' && !cityAt(s, t.q, t.r) && !t.road
    && s.cities.every((c) => distance(c, t) >= 3) && avoid.every((a) => distance(a, t) >= 4)
    && neighbors(t.q, t.r).every((n) => tileAt(s, n.q, n.r) && isPassable(s, n.q, n.r)));
}

test('forced march: +1 move for 2 HP, no attack and no healing this turn; who can\'t; replay, validation, key M', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const spot = openPlains(s);
  const w = spawnUnit(s, 'warrior', 0, spot.q, spot.r);
  w.movesLeft = unitMove(s, w);
  w.hasAttacked = false;
  w.hp = 7;
  const foeTile = neighbors(spot.q, spot.r)[0];
  const foe = spawnUnit(s, 'warrior', 1, foeTile.q, foeTile.r);
  // who can't
  assert.equal(forcedMarchProblem(s, null), 'no unit');
  assert.equal(forcedMarchProblem(s, foe), 'not your turn');
  assert.deepEqual(marchReach(s, foe), new Map());
  w.hp = FORCED_MARCH.hpCost;
  assert.equal(forcedMarchProblem(s, w), 'too weak to march');
  w.hp = 7;
  w.hasAttacked = true;
  assert.equal(forcedMarchProblem(s, w), 'it has already acted this turn');
  w.hasAttacked = false;
  w.movesLeft -= 1;
  assert.equal(forcedMarchProblem(s, w), 'it has already acted this turn');
  w.movesLeft += 1;
  assert.ok(canForceMarch(s, w));
  assert.ok(attackTargets(s, w).length, 'the enemy next to it could be attacked');
  // the reach with a march is larger and is exactly what the unit gets after marching
  const normal = reachable(s, w);
  const marchMap = marchReach(s, w);
  assert.ok(marchMap.size > normal.size);
  for (const k of normal.keys()) assert.ok(marchMap.has(k));
  w.fortified = true;
  w.sentry = 'watch';
  w.goto = { q: spot.q, r: spot.r };
  drainEvents(s);
  const before = cloneState(s);
  assert.ok(forceMarch(s, w.id));
  assert.equal(w.hp, 7 - FORCED_MARCH.hpCost);
  assert.equal(w.movesLeft, unitMove(s, w) + FORCED_MARCH.bonus);
  assert.ok(w.marched && w.moved);
  assert.ok(!w.fortified && !w.sentry && !w.goto, 'the march ends fortify, watch and move orders');
  assert.deepEqual([...reachable(s, w).keys()].sort(), [...marchMap.keys()].sort());
  assert.deepEqual(attackTargets(s, w), [], 'no attack after a forced march');
  assert.ok(!attack(s, w.id, foe.id));
  assert.equal(forcedMarchProblem(s, w), 'already on a forced march');
  assert.ok(!forceMarch(s, w.id));
  assert.ok(!canFortify(s, w));
  assert.ok(unitSummary(s, w).forcedMarch);
  const evs = drainEvents(s);
  assert.deepEqual(evs.map((e) => e.type), ['march']);
  assert.equal(evs[0].hpCost, FORCED_MARCH.hpCost);
  assert.equal(soundFor(evs[0]), 'step');
  applyEvent(before, evs[0]);
  const bw = getUnit(before, w.id);
  assert.deepEqual([bw.hp, bw.movesLeft, bw.marched, !!bw.fortified], [w.hp, w.movesLeft, true, false], 'the march replays');
  // it really walks farther: a tile only the march reaches
  const far = [...marchMap.keys()].find((k) => !normal.has(k));
  const [fq, fr] = far.split(',').map(Number);
  assert.ok(moveUnit(s, w.id, fq, fr));
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  // the end of the turn: no healing, the march is over; next turn it may march again
  const hp = w.hp;
  endTurn(s);
  assert.equal(w.hp, hp, 'no healing after a forced march');
  assert.equal(w.marched, undefined);
  endTurn(s);
  assert.ok(canForceMarch(s, w));
  // never below 1 HP: a unit with hpCost + 1 HP may march and keeps 1
  w.hp = FORCED_MARCH.hpCost + 1;
  assert.ok(forceMarch(s, w.id));
  assert.equal(w.hp, 1);
  // game over blocks it
  const g = createGame({ seed: 3, fog: false, happenings: false });
  const gu = g.units.find((u) => u.owner === 0);
  g.winner = 1;
  assert.equal(forcedMarchProblem(g, gu), 'the game is over');
  // validation and migration
  const bad = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  bad.units[0].marched = 'yes';
  assert.match(stateProblem(bad), /bad forced march/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 29;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 30, 'forced march arrived in version 30');
  // key M
  assert.deepEqual(keyAction('m'), { type: 'march' });
  assert.deepEqual(keyAction('M'), { type: 'march' });
});

// Puts an own unit where it reaches `city` only with a forced march and an enemy within 2 tiles of the city.
function marchSetup(s, owner, city) {
  const foeOwner = 1 - owner;
  for (const t of Object.values(s.tiles)) {
    if (!isPassable(s, t.q, t.r) || cityAt(s, t.q, t.r) || distance(t, city) < 3 || distance(t, city) > 4) continue;
    const u = spawnUnit(s, 'warrior', owner, t.q, t.r);
    u.movesLeft = unitMove(s, u);
    u.hasAttacked = false;
    const k = key(city.q, city.r);
    if (!reachable(s, u).has(k) && marchReach(s, u).has(k)) {
      // the enemy on the far side of the city, so it neither blocks the way nor stops the unit
      const foeTile = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r)
        && distance(x, city) === 2 && distance(x, t) >= 5);
      if (foeTile) {
        const foe = spawnUnit(s, 'horseman', foeOwner, foeTile.q, foeTile.r);
        if (!reachable(s, u).has(k) && marchReach(s, u).has(k)) return { unit: u, foe };
        s.units = s.units.filter((x) => x.id !== foe.id);
      }
    }
    s.units = s.units.filter((x) => x.id !== u.id);
  }
  return null;
}

test('forced march: the AI marches a defender into a threatened city it could not reach otherwise; the advisor suggests it', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  s.current = 1;
  s.gold[1] = 0;
  for (const c of s.cities) c.size = 1; // no levy either – only the march can save the city
  const aiCap = s.cities.find((c) => c.owner === 1 && c.capital);
  const set = marchSetup(s, 1, aiCap);
  assert.ok(set, 'found a spot three moves away');
  const g = assignGarrisons(s, 1);
  assert.equal(g.get(set.unit.id), aiCap);
  assert.ok(g.marches.has(set.unit.id));
  runAITurn(s);
  const def = unitAt(s, aiCap.q, aiCap.r);
  assert.ok(def && def.id === set.unit.id, 'the AI marched into its capital');
  assert.ok(def.marched);
  assert.equal(def.hp, UNIT_TYPES.warrior.hp - FORCED_MARCH.hpCost);
  assert.ok(drainEvents(s).some((e) => e.type === 'march'));
  // a wounded unit doesn't march, and nobody marches without a threat
  const w = createGame({ seed: 3, fog: false, happenings: false });
  w.units = [];
  w.current = 1;
  const wCap = w.cities.find((c) => c.owner === 1 && c.capital);
  const ws = marchSetup(w, 1, wCap);
  ws.unit.hp = Math.floor(UNIT_TYPES.warrior.hp * FORCED_MARCH.aiHpShare) - 1;
  assert.ok(!assignGarrisons(w, 1).has(ws.unit.id), 'too wounded to march');
  ws.unit.hp = UNIT_TYPES.warrior.hp;
  w.units = w.units.filter((u) => u.id !== ws.foe.id);
  assert.equal(assignGarrisons(w, 1).marches.size, 0, 'no threat, no march');
  // advisor: the unguarded-city hint names the unit a forced march gets there
  const a = createGame({ seed: 3, fog: false, happenings: false });
  a.units = [];
  const cap = a.cities.find((c) => c.owner === 0 && c.capital);
  const as = marchSetup(a, 0, cap);
  assert.ok(as);
  const tip = adviseTurn(a, 0).find((t) => t.kind === 'undefended');
  assert.ok(tip);
  assert.equal(tip.marchUnitId, as.unit.id);
  assert.match(tip.text, new RegExp(`A forced march \\(🥾\\) gets your Warrior there in time \\(−${FORCED_MARCH.hpCost} HP\\)\\.`));
  // once a unit can walk in normally, the hint says nothing about marching
  const helper = neighbors(cap.q, cap.r).find((n) => isPassable(a, n.q, n.r) && !unitAt(a, n.q, n.r));
  const h = spawnUnit(a, 'warrior', 0, helper.q, helper.r);
  h.movesLeft = unitMove(a, h);
  h.hasAttacked = false;
  const tip2 = adviseTurn(a, 0).find((t) => t.kind === 'undefended');
  assert.ok(tip2 && !/forced march/.test(tip2.text) && tip2.marchUnitId === undefined);
});

// A flat, river-free board around (5, 4) with no cities nearby, for the hit-and-run tests.
function raidSetup(current = 0, { seed = 1, difficulty = 'normal' } = {}) {
  const s = createGame({ seed, fog: false, happenings: false, difficulty });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.ruin; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 5);
  s.factions = [null, null];
  s.current = current;
  const mk = (id, owner, p, type, extra = {}) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp,
    movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0, ...extra });
  return { s, mk, center: tileAt(s, 5, 4) };
}

test('hit and run: horsemen and scouts keep moves after attacking, can pull back but not strike again or enter a foreign city', () => {
  const { s, mk, center } = raidSetup();
  assert.ok(isSkirmisher({ type: 'horseman' }) && isSkirmisher({ type: 'scout' }));
  assert.ok(!isSkirmisher({ type: 'warrior' }) && !isSkirmisher({ type: 'archer' }) && !isSkirmisher(null));
  const around = neighbors(center.q, center.r);
  const foe = mk(901, 1, center, 'warrior');
  const horse = mk(900, 0, around[0], 'horseman');
  const warrior = mk(902, 0, around[3], 'warrior');
  const foe2 = mk(903, 1, tileAt(s, center.q + 3, center.r), 'warrior');
  s.units = [horse, warrior, foe, foe2];
  // the preview helper: a fresh horseman keeps all its moves but one, a warrior none
  assert.equal(movesAfterAttack(s, horse), UNIT_TYPES.horseman.move - SKIRMISH.moveCost);
  assert.equal(movesAfterAttack(s, warrior), 0);
  drainEvents(s);
  const before = cloneState(s);
  assert.ok(attack(s, horse.id, foe.id));
  const h = getUnit(s, horse.id);
  assert.ok(h, 'the horseman survived');
  assert.equal(h.movesLeft, UNIT_TYPES.horseman.move - SKIRMISH.moveCost);
  assert.equal(h.raided, true);
  assert.ok(canWithdraw(s, h));
  assert.deepEqual(attackTargets(s, h), [], 'no second attack');
  assert.ok(unitSummary(s, h).hitAndRun);
  assert.equal(unitStatus(s, h), 'ready', 'it can still move, so it counts as ready');
  // the attack event carries the kept moves and replays them exactly
  const evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'attack');
  assert.equal(ev.movesLeft, h.movesLeft);
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  const rh = getUnit(replay, horse.id);
  assert.equal(rh.movesLeft, h.movesLeft);
  assert.equal(rh.raided, true);
  assert.equal(rh.hasAttacked, true);
  // pulling back: away from the enemy, leaving its zone of control is free
  const back = neighbors(h.q, h.r).find((n) => distance(n, center) === 2 && !unitAt(s, n.q, n.r));
  assert.ok(moveUnit(s, h.id, back.q, back.r));
  assert.equal(getUnit(s, h.id).movesLeft, UNIT_TYPES.horseman.move - SKIRMISH.moveCost - 1);
  // a warrior's attack still ends its turn
  assert.ok(getUnit(s, foe.id), 'the warrior survived the raid');
  assert.ok(attack(s, warrior.id, foe.id));
  const w = getUnit(s, warrior.id);
  assert.equal(w.movesLeft, 0);
  assert.ok(!w.raided);
  assert.ok(!canWithdraw(s, w));
  // the flag lasts only for the turn
  endTurn(s);
  assert.ok(!getUnit(s, horse.id).raided);
  const json = JSON.parse(JSON.stringify(s));
  assert.equal(stateProblem(json), null);
});

test('hit and run: a skirmisher that killed a garrison cannot ride into the city the same turn; edge cases', () => {
  const { s, mk } = raidSetup();
  const city = s.cities.find((c) => c.owner === 1);
  const spot = neighbors(city.q, city.r).find((n) => isPassable(s, n.q, n.r));
  for (const n of [city, ...neighbors(city.q, city.r)]) { const t = tileAt(s, n.q, n.r); if (t) t.terrain = 'plains'; }
  s.units = s.units.filter((u) => distance(u, city) > 3);
  const horse = mk(900, 0, spot, 'horseman');
  const guard = mk(901, 1, city, 'warrior', { hp: 1 });
  s.units.push(horse, guard);
  assert.ok(attack(s, horse.id, guard.id));
  assert.equal(getUnit(s, guard.id), undefined, 'the garrison fell');
  const h = getUnit(s, horse.id);
  assert.ok(h.movesLeft > 0);
  assert.ok(!reachable(s, h).has(key(city.q, city.r)), 'the empty enemy city is out of bounds this turn');
  assert.equal(moveUnit(s, h.id, city.q, city.r), false);
  assert.equal(city.owner, 1);
  // next turn it may ride in
  endTurn(s); endTurn(s);
  const h2 = getUnit(s, horse.id);
  assert.ok(!h2.raided);
  assert.ok(reachable(s, h2).has(key(city.q, city.r)));
  assert.ok(moveUnit(s, h2.id, city.q, city.r));
  assert.equal(city.owner, 0);
  // a horseman with a single move left keeps none: no flag, nothing to withdraw with
  const { s: t, mk: mk2, center } = raidSetup();
  const a = mk2(900, 0, neighbors(center.q, center.r)[0], 'horseman', { movesLeft: SKIRMISH.moveCost });
  const d = mk2(901, 1, center, 'warrior');
  t.units = [a, d];
  assert.ok(attack(t, a.id, d.id));
  const ta = getUnit(t, a.id);
  if (ta) { assert.equal(ta.movesLeft, 0); assert.ok(!ta.raided); assert.ok(!canWithdraw(t, ta)); }
  // a horseman killed by the counterattack leaves nothing behind
  const { s: k, mk: mk3, center: c3 } = raidSetup();
  const weak = mk3(900, 0, neighbors(c3.q, c3.r)[0], 'horseman', { hp: 1 });
  const wall = mk3(901, 1, c3, 'spearman');
  k.units = [weak, wall];
  assert.ok(attack(k, weak.id, wall.id));
  assert.equal(getUnit(k, weak.id), undefined);
  // validation and migration
  const bad = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  bad.units[0].raided = 1;
  assert.match(stateProblem(bad), /bad hit and run/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 30;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 31);
});

test('hit and run: the AI pulls its skirmishers back out of reach after striking', () => {
  const { s, mk, center } = raidSetup(1, { difficulty: 'hard' });
  const around = neighbors(center.q, center.r);
  // the player's archer with friends close by; the AI horseman strikes it and should not stay next to them
  const target = mk(901, 0, center, 'archer');
  const friend1 = mk(902, 0, tileAt(s, center.q - 1, center.r - 1) || around[4], 'warrior');
  const friend2 = mk(903, 0, tileAt(s, center.q - 2, center.r + 1) || around[5], 'spearman');
  const horse = mk(900, 1, around[0], 'horseman');
  s.units = [horse, target, friend1, friend2].filter((u, i, all) => all.findIndex((o) => o.q === u.q && o.r === u.r) === i);
  assert.ok(attack(s, horse.id, target.id));
  const h = getUnit(s, horse.id);
  assert.ok(h && canWithdraw(s, h));
  const danger = dangerMap(s, 1).get();
  const stay = danger.get(key(h.q, h.r)) || 0;
  assert.ok(stay > 0, 'the strike tile is within enemy reach');
  const from = { q: h.q, r: h.r };
  assert.ok(withdraw(s, h, danger));
  const after = getUnit(s, horse.id);
  assert.notDeepEqual({ q: after.q, r: after.r }, from);
  assert.ok((danger.get(key(after.q, after.r)) || 0) < stay, 'it pulled back to a safer tile');
  // nothing to do for a unit that didn't raid, or with no danger anywhere
  const w = mk(904, 1, tileAt(s, center.q + 4, center.r), 'warrior');
  s.units.push(w);
  assert.equal(withdraw(s, w, danger), false);
  const calm = raidSetup(1);
  const lone = calm.mk(900, 1, neighbors(calm.center.q, calm.center.r)[0], 'horseman');
  const prey = calm.mk(901, 0, calm.center, 'scout', { hp: 1 });
  calm.s.units = [lone, prey];
  assert.ok(attack(calm.s, lone.id, prey.id));
  const l = getUnit(calm.s, lone.id);
  assert.equal(withdraw(calm.s, l, dangerMap(calm.s, 1).get()), false, 'no enemy left – it stays');
  // real AI-vs-AI games stay valid with hit and run in play
  let raids = 0;
  let pulledBack = 0;
  for (const seed of [2, 7, 11]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 120 && g.winner === null; i++) {
      drainEvents(g);
      runAITurn(g);
      const evs = drainEvents(g);
      const struck = new Set(evs.filter((e) => e.type === 'attack' && e.movesLeft > 0 && !e.died).map((e) => e.attackerId));
      raids += struck.size;
      // a move by a unit after its own hit-and-run attack
      const seen = new Set();
      for (const e of evs) {
        if (e.type === 'attack' && struck.has(e.attackerId)) seen.add(e.attackerId);
        if (e.type === 'move' && seen.has(e.unitId)) { pulledBack++; seen.delete(e.unitId); }
      }
      for (const u of g.units) if (u.raided) assert.ok(isSkirmisher(u));
      endTurn(g);
    }
    assert.equal(stateProblem(JSON.parse(JSON.stringify(g))), null);
  }
  assert.ok(raids > 0, 'the AI riders strike and keep moves');
  assert.ok(pulledBack > 0, 'and some pull back');
});

test('pursuit: a warrior that destroys an adjacent defender may advance into the freed tile for free', () => {
  const { s, mk, center } = raidSetup();
  assert.ok(isPursuer({ type: 'warrior' }) && isPursuer({ type: 'spearman' }));
  assert.ok(!isPursuer({ type: 'horseman' }) && !isPursuer({ type: 'archer' }) && !isPursuer({ type: 'catapult' }) && !isPursuer(null));
  const around = neighbors(center.q, center.r);
  const w = mk(900, 0, around[0], 'warrior');
  const prey = mk(901, 1, center, 'archer', { hp: 1 });
  const other = mk(902, 1, tileAt(s, center.q + 4, center.r), 'warrior');
  s.units = [w, prey, other];
  assert.ok(previewAttack(s, w, prey).kills);
  assert.ok(pursuesInto(s, w, prey));
  drainEvents(s);
  const before = cloneState(s);
  assert.ok(attack(s, w.id, prey.id));
  const a = getUnit(s, w.id);
  assert.equal(a.movesLeft, 0);
  assert.deepEqual(a.pursuit, { q: center.q, r: center.r });
  assert.deepEqual(pursuitTile(s, a), a.pursuit);
  assert.ok(unitSummary(s, a).pursuit);
  // the only reachable tile is the freed one, at no cost; pursuing is optional, so the unit doesn't nag as "ready"
  const reach = reachable(s, a);
  assert.deepEqual([...reach], [[key(center.q, center.r), 0]]);
  assert.ok(!activeUnits(s, 0).some((u) => u.id === a.id));
  assert.deepEqual(attackTargets(s, a), []);
  // the attack event carries the pursuit and replays it
  const evs = drainEvents(s);
  assert.deepEqual(evs.find((e) => e.type === 'attack').pursuit, a.pursuit);
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(getUnit(replay, w.id).pursuit, a.pursuit);
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  // advancing: a free single step, then nothing more
  assert.ok(moveUnit(s, a.id, center.q, center.r));
  const moved = getUnit(s, w.id);
  assert.deepEqual({ q: moved.q, r: moved.r }, { q: center.q, r: center.r });
  assert.equal(moved.movesLeft, 0);
  assert.equal(moved.pursuit, undefined);
  assert.equal(reachable(s, moved).size, 0);
  const mv = drainEvents(s).find((e) => e.type === 'move');
  applyEvent(replay, mv);
  const rm = getUnit(replay, w.id);
  assert.deepEqual({ q: rm.q, r: rm.r, p: rm.pursuit }, { q: center.q, r: center.r, p: undefined });
});

test('pursuit: not for archers, riders or into a city; blocked tile; lost at the end of the turn; validation', () => {
  // an archer killing at range 2 or a horseman killing next to it get no pursuit
  const { s, mk, center } = raidSetup();
  const around = neighbors(center.q, center.r);
  const archer = mk(900, 0, tileAt(s, center.q - 2, center.r), 'archer');
  const horse = mk(903, 0, around[1], 'horseman');
  const p1 = mk(901, 1, center, 'scout', { hp: 1 });
  const p2 = mk(902, 1, tileAt(s, center.q + 3, center.r), 'scout', { hp: 1 });
  const h2 = mk(904, 0, tileAt(s, center.q + 2, center.r), 'horseman');
  s.units = [archer, horse, p1, p2, h2];
  assert.ok(!pursuesInto(s, archer, p1));
  assert.ok(attack(s, archer.id, p1.id));
  assert.equal(getUnit(s, archer.id).pursuit, undefined);
  assert.ok(attack(s, h2.id, p2.id));
  assert.equal(getUnit(s, h2.id).pursuit, undefined);
  // a garrison killed in a city: no pursuit into the city
  const { s: c, mk: mkc } = raidSetup();
  const city = c.cities.find((x) => x.owner === 1);
  for (const n of [city, ...neighbors(city.q, city.r)]) { const t = tileAt(c, n.q, n.r); if (t) t.terrain = 'plains'; }
  c.units = c.units.filter((u) => distance(u, city) > 3);
  const spear = mkc(900, 0, neighbors(city.q, city.r)[0], 'spearman');
  const guard = mkc(901, 1, city, 'warrior', { hp: 1 });
  c.units.push(spear, guard);
  assert.ok(!pursuesInto(c, spear, guard));
  assert.ok(attack(c, spear.id, guard.id));
  assert.equal(getUnit(c, spear.id).pursuit, undefined);
  assert.equal(reachable(c, getUnit(c, spear.id)).size, 0);
  assert.equal(city.owner, 1);
  // a pursuit tile taken by another unit is not reachable; the right expires at the end of the turn
  const { s: t, mk: mkt, center: ct } = raidSetup();
  const ar = neighbors(ct.q, ct.r);
  const w = mkt(900, 0, ar[0], 'warrior');
  const friend = mkt(902, 0, ar[3], 'warrior');
  const prey = mkt(901, 1, ct, 'warrior', { hp: 1 });
  t.units = [w, friend, prey];
  assert.ok(attack(t, w.id, prey.id));
  assert.ok(moveUnit(t, friend.id, ct.q, ct.r), 'a friend steps in first');
  const tw = getUnit(t, w.id);
  assert.equal(pursuitTile(t, tw), null);
  assert.equal(reachable(t, tw).size, 0);
  endTurn(t);
  assert.equal(getUnit(t, w.id).pursuit, undefined);
  // only on the owner's turn
  const tw2 = getUnit(t, w.id);
  tw2.pursuit = { q: ct.q, r: ct.r };
  assert.equal(pursuitTile(t, tw2), null, "not on the other player's turn");
  delete tw2.pursuit;
  // validation and migration
  const bad = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  bad.units[0].pursuit = { q: bad.units[0].q + 3, r: bad.units[0].r };
  assert.match(stateProblem(bad), /bad pursuit/);
  bad.units[0].pursuit = true;
  assert.match(stateProblem(bad), /bad pursuit/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 31;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 32);
});

test('pursuit: the AI advances when it is safe or presses an enemy city, otherwise stays', () => {
  const setup = () => {
    const { s, mk, center } = raidSetup(1);
    const around = neighbors(center.q, center.r);
    const w = mk(900, 1, around[0], 'warrior');
    const prey = mk(901, 0, center, 'warrior', { hp: 1 });
    s.units = [w, prey];
    assert.ok(attack(s, w.id, prey.id));
    return { s, w: getUnit(s, w.id), center, mk };
  };
  // nothing threatens the freed tile – it advances
  let { s, w, center } = setup();
  assert.ok(pursue(s, w, aiKnowledge(s, 1), new Map()));
  assert.deepEqual({ q: getUnit(s, 900).q, r: getUnit(s, 900).r }, { q: center.q, r: center.r });
  // the freed tile is more exposed – it stays
  ({ s, w, center } = setup());
  const from = { q: w.q, r: w.r };
  assert.equal(pursue(s, w, aiKnowledge(s, 1), new Map([[key(center.q, center.r), 3]])), false);
  assert.deepEqual({ q: getUnit(s, 900).q, r: getUnit(s, 900).r }, from);
  // … unless it brings a healthy unit next to a known enemy city
  ({ s, w, center } = setup());
  const near = neighbors(center.q, center.r).find((n) => distance(n, w) === 2);
  s.cities.push({ id: 99, name: 'Testville', q: near.q, r: near.r, owner: 0, capital: false, buildings: [], size: 1, growth: 0 });
  assert.ok(pursue(s, w, aiKnowledge(s, 1), new Map([[key(center.q, center.r), 3]])));
  // a badly wounded unit doesn't press the city
  ({ s, w, center } = setup());
  s.cities.push({ id: 99, name: 'Testville', q: near.q, r: near.r, owner: 0, capital: false, buildings: [], size: 1, growth: 0 });
  w.hp = 2;
  assert.equal(pursue(s, w, aiKnowledge(s, 1), new Map([[key(center.q, center.r), 3]])), false);
  // no pursuit right – nothing to do
  const plain = raidSetup(1);
  const lone = plain.mk(900, 1, plain.center, 'warrior', { movesLeft: 0, hasAttacked: true });
  plain.s.units = [lone];
  assert.equal(pursue(plain.s, lone), false);
  // real AI-vs-AI games: pursuits happen, states stay valid, the right never survives the turn
  let rights = 0;
  let advances = 0;
  for (const seed of [2, 7, 11]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 120 && g.winner === null; i++) {
      drainEvents(g);
      runAITurn(g);
      const evs = drainEvents(g);
      const chased = new Map(evs.filter((e) => e.type === 'attack' && e.pursuit).map((e) => [e.attackerId, e.pursuit]));
      rights += chased.size;
      for (const e of evs) {
        const p = e.type === 'move' && chased.get(e.unitId);
        if (p && e.path.length === 2 && e.path[1].q === p.q && e.path[1].r === p.r) advances++;
      }
      for (const u of g.units) if (u.pursuit) assert.ok(isPursuer(u));
      endTurn(g);
      // endTurn does nothing once the game is over, so the winning blow may keep its pursuit right
      if (g.winner === null) for (const u of g.units) assert.equal(u.pursuit, undefined);
    }
    assert.equal(stateProblem(JSON.parse(JSON.stringify(g))), null);
  }
  assert.ok(rights > 0, 'AI foot soldiers earn pursuits');
  assert.ok(advances > 0, 'and some advance');
});

test('enemy turn replay: only what the viewer saw counts, the state before is copied, V replays', () => {
  const st = createGame({ seed: 4242, fog: true });
  const mine = st.units.find((u) => u.owner === 0);
  const vis = visibleTiles(st, 0);
  // an enemy horseman next to the player's unit attacks it in plain sight
  const near = neighbors(mine.q, mine.r).find((n) => isPassable(st, n.q, n.r) && !unitAt(st, n.q, n.r) && !cityAt(st, n.q, n.r));
  const foe = spawnUnit(st, 'horseman', 1, near.q, near.r);
  foe.movesLeft = 4; foe.hasAttacked = false;
  st.current = 1;
  drainEvents(st);
  const before = cloneState(st);
  assert.ok(attack(st, foe.id, mine.id));
  const events = drainEvents(st);
  const rep = enemyTurnReplay(before, events, 0);
  assert.ok(rep, 'an attack on an own unit is seen');
  assert.equal(rep.seen, 1);
  assert.deepEqual(rep.before, before);
  assert.notEqual(rep.before, before, 'a private copy');
  rep.before.units.length = 0;
  assert.ok(before.units.length > 0, 'changing the copy leaves the original alone');
  assert.deepEqual(eventTiles(before, events[0]).map((t) => key(t.q, t.r)).sort(), [key(foe.q, foe.r), key(mine.q, mine.r)].sort());
  assert.equal(eventSeen(before, events[0], 0), true);

  // a march deep in the fog is not seen, so there is nothing to replay
  const hidden = Object.values(st.tiles).filter((t) => !vis.has(key(t.q, t.r)) && isPassable(st, t.q, t.r));
  const a = hidden[0];
  const b = hidden.find((t) => distance(t, a) === 1);
  const fogMove = { type: 'move', unitId: foe.id, path: [{ q: a.q, r: a.r }, { q: b.q, r: b.r }] };
  assert.equal(eventSeen(before, fogMove, 0), false);
  assert.equal(enemyTurnReplay(before, [fogMove], 0), null);
  // a walk that ends in sight counts; bookkeeping without a place never does; a focus is a secret
  const inSight = { type: 'move', unitId: foe.id, path: [{ q: a.q, r: a.r }, { q: mine.q, r: mine.r }] };
  assert.equal(enemyTurnReplay(before, [fogMove, inSight], 0).seen, 1);
  assert.equal(eventTiles(before, { type: 'grow', cityId: st.cities[0].id, size: 2 }), null);
  assert.equal(enemyTurnReplay(before, [{ type: 'grow', cityId: st.cities[0].id, size: 2 }], 0), null);
  const own = st.cities.find((c) => c.owner === 0);
  assert.deepEqual(eventTiles(before, { type: 'focus', cityId: own.id, focus: 'commerce' }), []);
  assert.equal(eventSeen(before, { type: 'focus', cityId: own.id, focus: 'commerce' }, 0), false);
  // a unit recruited out of sight isn't seen, one in sight is (checked after it appears, like the animation)
  const spawnFog = { type: 'spawn', unit: { ...foe, id: 900, q: a.q, r: a.r } };
  const spawnNear = { type: 'spawn', unit: { ...foe, id: 901, q: mine.q, r: mine.r } };
  assert.equal(enemyTurnReplay(before, [spawnFog], 0), null);
  assert.equal(enemyTurnReplay(before, [spawnFog, spawnNear], 0).seen, 1);
  // without fog everything with a place is seen
  const open = createGame({ seed: 4242, fog: false });
  assert.equal(eventSeen(open, fogMove, 0), true);

  assert.deepEqual(keyAction('v'), { type: 'replay' });
  assert.deepEqual(keyAction('V'), { type: 'replay' });
});

test('enemy turn replay: replaying a real AI turn ends in the same state, seen never exceeds what happened', () => {
  let replays = 0;
  for (const seed of [3, 17, 58]) {
    const st = createGame({ seed, fog: true });
    for (let i = 0; i < 24 && st.winner === null; i++) {
      if (st.current === 0) { endTurn(st); drainEvents(st); continue; }
      const before = cloneState(st);
      runAITurn(st);
      const events = drainEvents(st);
      const rep = enemyTurnReplay(before, events, 0);
      if (rep) {
        replays++;
        assert.ok(rep.seen >= 1 && rep.seen <= events.length);
        const shown = cloneState(rep.before);
        for (const ev of rep.events) applyEvent(shown, ev);
        assert.deepEqual(shown.units.map((u) => [u.id, u.q, u.r, u.hp]), st.units.map((u) => [u.id, u.q, u.r, u.hp]));
        assert.deepEqual(shown.cities.map((c) => c.owner), st.cities.map((c) => c.owner));
      }
      endTurn(st);
      drainEvents(st);
    }
  }
  assert.ok(replays > 0, 'the AI was seen doing something in some turns');
});

test('chronicle places: entries keep the tile they happened on, only seen ones show it; validation and migration', () => {
  const st = createGame({ seed: 4242, fog: true });
  const mine = st.units.find((u) => u.owner === 0);
  const near = neighbors(mine.q, mine.r).find((n) => isPassable(st, n.q, n.r) && !unitAt(st, n.q, n.r) && !cityAt(st, n.q, n.r));
  const foe = spawnUnit(st, 'horseman', 1, near.q, near.r);
  foe.movesLeft = 4; foe.hasAttacked = false;
  mine.hp = 1;
  st.current = 1;
  assert.ok(attack(st, foe.id, mine.id));
  const kill = st.log.find((e) => e.msg.includes('destroyed'));
  assert.deepEqual([kill.q, kill.r], [mine.q, mine.r], 'a fight is placed on the defender');
  const seen = logFor(st, 0).find((e) => e.msg.includes('destroyed'));
  assert.deepEqual([seen.q, seen.r], [mine.q, mine.r]);
  // an entry the player didn't see is merged into the fog line without a place
  const vis = visibleTiles(st, 0);
  const city = st.cities.find((c) => c.owner === 1);
  assert.ok(!vis.has(key(city.q, city.r)), 'the enemy capital starts in the fog');
  st.units = st.units.filter((u) => u.q !== city.q || u.r !== city.r);
  st.gold[1] = 100;
  assert.ok(buyUnit(st, city.id, 'warrior'));
  const enemyView = logFor(st, 1).find((e) => e.msg.includes('recruited'));
  {
    const hidden = logFor(st, 0).filter((e) => e.hidden);
    assert.ok(hidden.length >= 1);
    for (const e of hidden) assert.equal(e.q, undefined);
    assert.deepEqual([enemyView.q, enemyView.r], [city.q, city.r], 'the author sees where');
  }
  // entries without a place (game over) have none
  const plain = createGame({ seed: 4242, fog: false });
  plain.log.push({ turn: 1, msg: 'Game over – winner: You' });
  assert.equal(logFor(plain, 0).at(-1).q, undefined);
  // validation and migration
  const bad = JSON.parse(JSON.stringify(st));
  assert.equal(stateProblem(bad), null);
  bad.log[0].q = 999; bad.log[0].r = 999;
  assert.match(stateProblem(bad), /bad chronicle place/);
  bad.log = 'nope';
  assert.match(stateProblem(bad), /bad chronicle/);
  bad.log = [{ turn: 1 }];
  assert.match(stateProblem(bad), /bad chronicle/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 32;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 33);
});

test('perks: a promotion gives a choice, each perk works, learning is free and replayable; validation and migration', () => {
  const st = createGame({ seed: 4242, fog: true });
  const u = st.units.find((x) => x.owner === 0);
  assert.equal(perkChoices(u), 0);
  assert.deepEqual(perkOptions(u), []);
  assert.match(perkProblem(st, u, 'drill'), /no perk to choose/);
  u.xp = RANKS[1].xp;
  assert.equal(perkChoices(u), 1);
  assert.deepEqual(perkOptions(u), Object.keys(PERKS.kinds));
  const tips = adviseTurn(st, 0).filter((t) => t.kind === 'perk');
  assert.equal(tips.length, 1);
  assert.equal(tips[0].unitId, u.id);
  assert.match(perkProblem(st, u, 'nonsense'), /Unknown/);
  // drill: +10 % attack, the turn isn't used, the event replays
  const moves = u.movesLeft;
  const atkBefore = unitSummary(st, u).attack;
  drainEvents(st);
  const before = cloneState(st);
  assert.ok(learnPerk(st, u.id, 'drill'));
  assert.equal(u.movesLeft, moves);
  assert.deepEqual(perksOf(u), ['drill']);
  assert.equal(perkChoices(u), 0);
  assert.equal(perkAttackMult(u), 1 + PERKS.kinds.drill.atk);
  assert.ok(unitSummary(st, u).attack > atkBefore);
  assert.deepEqual(unitSummary(st, u).perks, ['drill']);
  assert.equal(perkText(u), '⚔ Drill');
  const evs = drainEvents(st);
  assert.equal(evs[0].type, 'perk');
  assert.deepEqual(eventTiles(before, evs[0]), [], 'the choice is not animated');
  for (const ev of evs) applyEvent(before, ev);
  assert.deepEqual(perksOf(getUnit(before, u.id)), ['drill']);
  assert.ok(st.log.at(-1).msg.includes('learned Drill'));
  assert.equal(adviseTurn(st, 0).filter((t) => t.kind === 'perk').length, 0);
  assert.equal(learnPerk(st, u.id, 'medic'), false, 'one perk per rank');
  // Elite: a second, different perk
  u.xp = RANKS[2].xp;
  assert.ok(!perkOptions(u).includes('drill'));
  assert.match(perkProblem(st, u, 'drill'), /already/);
  assert.ok(learnPerk(st, u.id, 'lookout'));
  // lookout: one tile farther
  const far = (sees) => [...sees].filter((k) => { const [q, r] = k.split(',').map(Number); return distance({ q, r }, u) === UNIT_TYPES[u.type].sight + 1; }).length;
  const other = st.units.filter((x) => x.owner === 0 && x.id !== u.id);
  st.units = st.units.filter((x) => !other.includes(x));
  const cities = st.cities.map((c) => c.owner);
  for (const c of st.cities) c.owner = null;
  assert.ok(far(visibleTiles(st, 0)) > 0, 'a lookout sees one ring farther');
  u.perks = ['drill'];
  assert.equal(far(visibleTiles(st, 0)), 0);
  st.cities.forEach((c, i) => { c.owner = cities[i]; });
  st.units.push(...other);
  // not on the enemy's turn, not after game over
  st.current = 1;
  assert.match(perkProblem(st, u, 'medic'), /not your turn/);
  st.current = 0;
  // validation and migration
  const bad = JSON.parse(JSON.stringify(st));
  assert.equal(stateProblem(bad), null);
  bad.units[0].perks = ['drill', 'drill'];
  assert.match(stateProblem(bad), /bad perks/);
  bad.units[0].perks = ['flying'];
  assert.match(stateProblem(bad), /bad perks/);
  bad.units[0].perks = 'drill';
  assert.match(stateProblem(bad), /bad perks/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 33;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 34);
});

test('perks: pathfinder crosses forest and hills for 1, a medic heals itself and its neighbours +1 (not stacked)', () => {
  const st = createGame({ seed: 4242, fog: false, faction: 'kingdom' });
  const u = st.units.find((x) => x.owner === 0);
  const from = { q: u.q, r: u.r };
  // find a forest or hills tile next to some plains tile without a road or river between
  let pair = null;
  for (const t of Object.values(st.tiles)) {
    if (t.terrain !== 'forest' && t.terrain !== 'hills') continue;
    const n = neighbors(t.q, t.r).map((x) => tileAt(st, x.q, x.r)).find((x) => x && x.terrain === 'plains' && !riverBetween(st, x, t) && !(x.road && t.road));
    if (n) { pair = [n, t]; break; }
  }
  assert.ok(pair);
  assert.equal(stepCost(st, pair[0], pair[1], u), 2);
  u.perks = ['pathfinder'];
  assert.equal(stepCost(st, pair[0], pair[1], u), 1);
  assert.equal(stepCost(st, pair[0], pair[1]), 2, 'without a unit nothing changes');
  delete u.perks;
  // medic: the unit itself and own units next to it heal +1 when they heal at all
  const near = neighbors(from.q, from.r).find((n) => isPassable(st, n.q, n.r) && !unitAt(st, n.q, n.r) && !cityAt(st, n.q, n.r));
  const buddy = spawnUnit(st, 'warrior', 0, near.q, near.r);
  assert.equal(medicBonus(st, buddy), 0);
  u.perks = ['medic'];
  assert.equal(medicBonus(st, buddy), PERKS.kinds.medic.heal);
  assert.equal(medicBonus(st, u), PERKS.kinds.medic.heal);
  buddy.perks = ['medic'];
  assert.equal(medicBonus(st, buddy), PERKS.kinds.medic.heal, 'two medics don\'t add up');
  delete buddy.perks;
  const enemy = st.units.find((x) => x.owner === 1);
  assert.equal(medicBonus(st, enemy), 0);
  buddy.hp = 3; buddy.moved = false; buddy.movesLeft = 1; buddy.hasAttacked = false;
  const restHeal = territoryOwner(st, buddy.q, buddy.r) === 0 ? TERRITORY.healIdle : ECONOMY.healIdle;
  endTurn(st);
  assert.equal(buddy.hp, 3 + restHeal + PERKS.kinds.medic.heal);
});

test('perks: the AI learns perks by unit type and every promoted AI unit has them in real games', () => {
  const st = createGame({ seed: 4242, fog: false });
  const w = spawnUnit(st, 'archer', 1, st.units[0].q, st.units[0].r + 0);
  st.units = st.units.filter((x) => x !== w);
  w.xp = RANKS[2].xp;
  assert.equal(pickPerk(w), 'drill');
  w.perks = ['drill'];
  assert.equal(pickPerk(w), 'lookout');
  const s = { ...w, type: 'scout', perks: [] };
  assert.equal(pickPerk(s), 'lookout');
  w.perks = ['drill', 'lookout'];
  assert.equal(pickPerk(w), null);
  let learned = 0;
  for (const seed of [5, 21]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      if (g.current === 1) runAITurn(g);
      endTurn(g);
      drainEvents(g);
      for (const x of g.units.filter((y) => y.owner === 1 && g.current === 0)) assert.equal(perkChoices(x), 0, 'the AI never leaves a choice open after its turn');
    }
    learned += g.log.filter((e) => e.msg.startsWith(`${PLAYERS[1].name}:`) && e.msg.includes(' learned ')).length;
    assert.equal(stateProblem(JSON.parse(JSON.stringify(g))), null);
  }
  assert.ok(learned > 0, 'the AI learned some perks');
  // learnPerks returns the count and leaves the player's units alone
  const h = createGame({ seed: 9, fog: false });
  h.current = 1;
  const mine = h.units.find((x) => x.owner === 0);
  const theirs = h.units.find((x) => x.owner === 1);
  mine.xp = RANKS[1].xp; theirs.xp = RANKS[2].xp;
  assert.equal(learnPerks(h, 1), 2);
  assert.equal(perkChoices(mine), 1);
});

// ---------- seasons ----------

// A plains pair with a river between them, roads removed (a fresh game on seed 1, no fog).
function riverPair(s) {
  const tiles = Object.values(s.tiles);
  const a = tiles.find((t) => t.terrain === 'plains' && !t.road);
  const b = neighbors(a.q, a.r).map((n) => s.tiles[key(n.q, n.r)]).find((t) => t && t.terrain === 'plains' && !t.road);
  a.rivers = [dirTo(a, b)];
  b.rivers = [dirTo(b, a)];
  return { a, b };
}

test('seasons: the year turns every 3 rounds; thaw, frozen rivers, harvest; off for old games', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false });
  assert.equal(s.seasons, true, 'seasons are on by default');
  const at = (t) => seasonAt(s, t);
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10, 12, 13].map(at),
    ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter', 'spring']);
  assert.deepEqual(seasonInfo(s), { id: 'spring', ...SEASONS.kinds.spring, turnsLeft: 3, next: 'summer' });
  s.turn = 12;
  assert.equal(seasonInfo(s).turnsLeft, 1);
  assert.equal(seasonInfo(s).next, 'spring');
  s.turn = 1;
  assert.equal(seasonStarted(s), false, 'the first spring is no news');
  // rivers: +1 in spring, normal in summer and autumn, free and without defense in winter; a bridge is always a road
  const { a, b } = riverPair(s);
  const plain = TERRAIN.plains.cost;
  const def = { owner: 0, q: a.q, r: a.r };
  const att = { owner: 1, q: b.q, r: b.r };
  const rivers = {};
  for (const t of [1, 4, 7, 10]) {
    s.turn = t;
    rivers[seasonAt(s)] = [stepCost(s, a, b), riverDefense(s, att, def), riverCrossCost(s)];
  }
  assert.deepEqual(rivers, {
    spring: [plain + RIVER.crossCost + 1, RIVER.defBonus, RIVER.crossCost + 1],
    summer: [plain + RIVER.crossCost, RIVER.defBonus, RIVER.crossCost],
    autumn: [plain + RIVER.crossCost, RIVER.defBonus, RIVER.crossCost],
    winter: [plain, 0, 0],
  });
  a.road = true; b.road = true;
  s.turn = 1;
  assert.equal(stepCost(s, a, b), ROAD_COST, 'a bridge ignores the thaw');
  // harvest: autumn only, owned cities of size 2+ that are calm
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const neutral = s.cities.find((c) => c.owner === null);
  s.turn = 7;
  assert.equal(harvestGold(s, cap), 0, 'size 1 has no harvest');
  const before = cityIncome(cap, s);
  cap.size = 2;
  assert.equal(harvestGold(s, cap), SEASONS.kinds.autumn.harvest);
  assert.equal(cityIncome(cap, s), before + GROWTH.income + SEASONS.kinds.autumn.harvest);
  assert.equal(incomeOf(s, 0), s.cities.filter((c) => c.owner === 0).reduce((x, c) => x + cityIncome(c, s), 0));
  neutral.size = 2;
  assert.equal(harvestGold(s, neutral), 0, 'neutral cities have no harvest');
  cap.unrest = 2;
  assert.equal(harvestGold(s, cap), 0, 'a restless city has no harvest');
  delete cap.unrest;
  s.turn = 4;
  assert.equal(harvestGold(s, cap), 0, 'no harvest in summer');
  // without seasons nothing changes
  const off = createGame({ seed: 1, fog: false, seasons: false });
  assert.equal(seasonAt(off), null);
  assert.equal(seasonInfo(off), null);
  assert.deepEqual(seasonKind(off), {});
  assert.equal(riverCrossCost(off), RIVER.crossCost);
  assert.equal(restartOptions(off).seasons, false);
  assert.equal(restartOptions(s).seasons, true);
  // validation and migration: a game in progress keeps playing without seasons
  const bad = JSON.parse(JSON.stringify(s));
  bad.seasons = 'yes';
  assert.match(stateProblem(bad), /bad seasons/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 3 })));
  old.version = 34;
  delete old.seasons;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.seasons, false);
  assert.equal(stateProblem(m), null);
  assert.ok(STATE_VERSION >= 36); // woodcutting (v36) came after seasons (v35)
});

test('seasons: winter frost outside own territory, season news in the chronicle, the AI heads home', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  const tiles = Object.values(s.tiles).filter((t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r));
  const outside = tiles.find((t) => territoryOwner(s, t.q, t.r) === undefined);
  const home = tiles.find((t) => territoryOwner(s, t.q, t.r) === 0);
  const foreign = tiles.find((t) => territoryOwner(s, t.q, t.r) === 1);
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const cold = spawnUnit(s, 'warrior', 0, outside.q, outside.r);
  const warm = spawnUnit(s, 'warrior', 0, home.q, home.r);
  const enemyLand = spawnUnit(s, 'warrior', 0, foreign.q, foreign.r);
  const inCity = spawnUnit(s, 'warrior', 0, cap.q, cap.r);
  const last = spawnUnit(s, 'warrior', 0, tiles.find((t) => territoryOwner(s, t.q, t.r) === undefined && !unitAt(s, t.q, t.r)).q,
    tiles.find((t) => territoryOwner(s, t.q, t.r) === undefined && !unitAt(s, t.q, t.r)).r);
  for (const u of s.units) { u.hp = 5; u.moved = false; }
  last.hp = 1;
  s.turn = 10; // winter
  assert.equal(frostBound(s, cold), true);
  assert.equal(frostLoss(s, cold), SEASONS.kinds.winter.frost);
  assert.equal(frostBound(s, enemyLand), true, 'enemy land is no shelter');
  assert.equal(frostBound(s, warm), false);
  assert.equal(frostBound(s, inCity), false);
  assert.equal(frostLoss(s, last), 0, 'frost never kills');
  endTurn(s);
  assert.equal(cold.hp, 4, 'no healing, −1 HP');
  assert.equal(enemyLand.hp, 4);
  assert.equal(last.hp, 1);
  assert.equal(warm.hp, 5 + TERRITORY.healIdle, 'own territory heals as usual');
  assert.equal(inCity.hp, 5 + cityHeal(cap));
  assert.ok(s.log.some((e) => e.msg === `${PLAYERS[0].name}: winter frost – 2 units outside home lost HP`));
  // in summer the same unit simply heals
  const t = createGame({ seed: 1, fog: false, happenings: false });
  t.units = [];
  const u = spawnUnit(t, 'warrior', 0, outside.q, outside.r);
  u.hp = 5; u.moved = false;
  t.turn = 4;
  assert.equal(frostLoss(t, u), 0);
  endTurn(t);
  assert.equal(u.hp, 5 + ECONOMY.healIdle);
  // the chronicle announces a new season once, when the round starts
  const g = createGame({ seed: 1, fog: false, happenings: false });
  g.turn = 9; g.current = 1;
  endTurn(g);
  assert.equal(g.turn, 10);
  assert.equal(seasonStarted(g), true);
  assert.equal(g.log.filter((e) => e.msg.startsWith('❄ Winter has come:')).length, 1);
  assert.equal(logFor(g, 0).at(-1).msg.startsWith('❄ Winter has come'), true, 'public news');
  endTurn(g); endTurn(g);
  assert.equal(g.log.filter((e) => e.msg.includes('has come')).length, 1, 'only on the first round of a season');
  // AI: a weak unit freezing outside heads for the nearest own city, a healthy one or one at home doesn't
  const h = createGame({ seed: 1, fog: false, happenings: false });
  h.units = [];
  const ai = spawnUnit(h, 'warrior', 1, outside.q, outside.r);
  h.turn = 10;
  ai.hp = Math.floor(UNIT_TYPES.warrior.hp * SEASONS.aiFrostHp);
  const goals = frostGoals(h, ai);
  const own = h.cities.filter((c) => c.owner === 1);
  const nearest = Math.min(...own.map((c) => distance(c, ai)));
  assert.ok(goals.length >= 1 && goals.every((x) => x.home && distance(x, ai) === nearest));
  assert.deepEqual(goalsFor(h, ai), goals);
  ai.hp = UNIT_TYPES.warrior.hp;
  assert.deepEqual(frostGoals(h, ai), []);
  ai.hp = 2;
  h.turn = 7;
  assert.deepEqual(frostGoals(h, ai), [], 'only in winter');
  // real AI-vs-AI games through two winters stay valid and frost happens
  const frosts = new Set();
  for (const seed of [5, 21]) {
    const r = createGame({ seed, fog: true });
    for (let i = 0; i < 52 && r.winner === null; i++) {
      runAITurn(r);
      endTurn(r);
      drainEvents(r);
      assert.ok(r.units.every((x) => x.hp >= 1));
      for (const e of r.log) if (e.msg.includes('winter frost')) frosts.add(`${seed}:${e.turn}:${e.msg}`);
    }
    assert.equal(stateProblem(JSON.parse(JSON.stringify(r))), null);
  }
  assert.ok(frosts.size > 0, 'some units froze in the two winters');
});

test('seasons: the advisor warns about wounded units out in the cold, from the last round before winter', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  const tiles = Object.values(s.tiles).filter((t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r));
  const outside = tiles.filter((t) => territoryOwner(s, t.q, t.r) === undefined);
  const home = tiles.find((t) => territoryOwner(s, t.q, t.r) === 0);
  const a = spawnUnit(s, 'warrior', 0, outside[0].q, outside[0].r);
  const b = spawnUnit(s, 'archer', 0, outside[1].q, outside[1].r);
  const c = spawnUnit(s, 'warrior', 0, home.q, home.r);
  const full = (u) => UNIT_TYPES[u.type].hp;
  a.hp = Math.floor(full(a) * SEASONS.adviseHp);
  b.hp = 2;
  c.hp = 1;
  for (const u of s.units) { u.movesLeft = 2; u.hasAttacked = false; }
  const frostTip = () => adviseTurn(s, 0).find((t) => t.kind === 'frost');
  s.turn = 8; // autumn, winter is still 2 rounds away
  assert.equal(winterNear(s), null);
  assert.equal(frostTip(), undefined);
  s.turn = 9; // the last round of autumn
  assert.equal(winterNear(s), 'soon');
  let tip = frostTip();
  assert.equal(tip.unitId, b.id, 'the most wounded unit outside first (the one at home is fine)');
  assert.match(tip.text, /^Winter comes next turn – Archer \(2\/\d+ HP\) is outside your land/);
  assert.equal(tip.icon, '❄');
  s.turn = 10;
  assert.equal(winterNear(s), 'now');
  tip = frostTip();
  assert.match(tip.text, /is out in the winter cold – it loses 1 HP a turn outside your land; bring it home or fortify it in a winter camp\.$/);
  b.movesLeft = 0; // a unit that can't move any more gets no hint
  assert.equal(frostTip().unitId, a.id);
  a.hp = full(a);
  assert.equal(frostTip(), undefined, 'healthy units are left alone');
  b.movesLeft = 2; b.hp = 1;
  assert.equal(frostTip(), undefined, 'frost can\'t take a last HP');
  assert.equal(outsideHome(s, c), false);
  assert.equal(outsideHome(s, a), true);
  const off = createGame({ seed: 1, fog: false, seasons: false });
  off.turn = 10;
  assert.equal(winterNear(off), null);
});

test('winter camp: a fortified unit outside home doesn\'t freeze (but doesn\'t heal), the advisor and the AI use it', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  const tiles = Object.values(s.tiles).filter((t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r));
  const outside = tiles.filter((t) => territoryOwner(s, t.q, t.r) === undefined);
  const home = tiles.find((t) => territoryOwner(s, t.q, t.r) === 0);
  const camp = spawnUnit(s, 'warrior', 0, outside[0].q, outside[0].r);
  const open = spawnUnit(s, 'warrior', 0, outside[1].q, outside[1].r);
  const warm = spawnUnit(s, 'warrior', 0, home.q, home.r);
  for (const u of s.units) { u.hp = 5; u.moved = false; u.movesLeft = 2; u.hasAttacked = false; }
  s.turn = 10; // winter
  assert.equal(campSaves(s, camp), true);
  assert.equal(campSaves(s, warm), false, 'no frost at home – nothing to save');
  assert.ok(fortify(s, camp.id));
  assert.equal(winterCamp(s, camp), true);
  assert.equal(campSaves(s, camp), false, 'already in camp');
  assert.equal(frostLoss(s, camp), 0);
  assert.equal(frostBound(s, camp), true, 'still no healing outside home');
  assert.equal(frostLoss(s, open), 1);
  endTurn(s);
  assert.equal(camp.hp, 5, 'neither frost nor healing');
  assert.equal(open.hp, 4);
  assert.ok(s.log.some((e) => e.msg === `${PLAYERS[0].name}: winter frost – 1 unit outside home lost HP`));
  // a unit that already moved can't make camp; outside winter there is no camp
  const m = createGame({ seed: 1, fog: false, happenings: false });
  m.units = [];
  const u = spawnUnit(m, 'warrior', 0, outside[0].q, outside[0].r);
  u.hp = 5; u.moved = true; m.turn = 10;
  assert.equal(campSaves(m, u), false);
  u.moved = false; m.turn = 4; // summer
  fortify(m, u.id);
  assert.equal(winterCamp(m, u), false);
  // the advisor no longer nags about a unit in camp, and offers the camp for one that can still dig in
  const a = createGame({ seed: 1, fog: false, happenings: false });
  a.units = [];
  const w = spawnUnit(a, 'warrior', 0, outside[0].q, outside[0].r);
  w.hp = 3; w.movesLeft = 2; w.hasAttacked = false; w.moved = false;
  a.turn = 10;
  assert.match(adviseTurn(a, 0).find((t) => t.kind === 'frost').text, /or fortify it in a winter camp\.$/);
  w.moved = true;
  assert.match(adviseTurn(a, 0).find((t) => t.kind === 'frost').text, /bring it home\.$/, 'a moved unit can only go home');
  w.moved = false; w.fortified = true;
  assert.equal(adviseTurn(a, 0).find((t) => t.kind === 'frost'), undefined);
  // AI: units of the AI that stayed put outside its land fortify at the end of its turn; the player's are left alone
  const h = createGame({ seed: 1, fog: false, happenings: false });
  h.units = [];
  const stay = spawnUnit(h, 'warrior', 1, outside[0].q, outside[0].r);
  const walked = spawnUnit(h, 'warrior', 1, outside[1].q, outside[1].r);
  const mine = spawnUnit(h, 'warrior', 0, outside[2].q, outside[2].r);
  for (const x of h.units) { x.hp = 5; x.moved = false; x.hasAttacked = false; }
  walked.moved = true;
  h.turn = 10; h.current = 1;
  makeCamp(h, 1);
  assert.equal(stay.fortified, true);
  assert.ok(!walked.fortified);
  assert.ok(!mine.fortified);
  endTurn(h);
  assert.equal(stay.hp, 5);
  assert.equal(walked.hp, 4);
});

// A forest tile of the player's own territory next to the capital (made forest if the map has none there),
// with a fresh warrior of the player standing on it.
function fellSetup(seed = 3) {
  const s = createGame({ seed, fog: false });
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  s.units = s.units.filter((u) => u.owner !== 0);
  const tile = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !t.resource && !t.ruin && !cityAt(s, t.q, t.r)
    && territoryOwner(s, t.q, t.r) === 0 && distance(t, cap) === 1);
  tile.terrain = 'forest';
  const u = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  u.movesLeft = 2; u.hasAttacked = false;
  s.gold[0] = 3;
  drainEvents(s);
  return { s, cap, tile, u };
}

test('woodcutting: felling an own forest gives timber gold, turns the tile into plains for good, ends the turn and replays', () => {
  const { s, tile, u } = fellSetup();
  assert.ok(canFell(s, u));
  const defBefore = defenseValue(s, u);
  const before = cloneState(s);
  const ev = fellForest(s, u.id);
  assert.equal(ev.type, 'fell');
  assert.equal(s.gold[0], 3 + TIMBER_RULES.gold);
  assert.equal(tile.terrain, 'plains');
  assert.ok(tile.felled);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canFell(s, u), 'not twice');
  assert.ok(defenseValue(s, u) < defBefore, 'the forest cover is gone');
  assert.match(s.log.at(-1).msg, /^You: Warrior felled a forest \(\+6 gold\)$/);
  // a horseman can now charge a unit standing there
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(tileAt(before, tile.q, tile.r).terrain, 'plains');
  assert.ok(tileAt(before, tile.q, tile.r).felled);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(isUndoableMove(cloneState(s), s, evs, 0), false);
  assert.equal(soundFor(ev, 0), 'build');
  // saves keep the felled tile, an old save migrates
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.state.tiles[key(tile.q, tile.r)].terrain, 'plains');
  assert.ok(back.state.tiles[key(tile.q, tile.r)].felled);
  const old = cloneState(s);
  old.version = 35;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.equal(keyAction('h').type, 'fell');
  assert.equal(keyAction('H').type, 'fell');
});

test('woodcutting: who can\'t, and the AI fells timber only when short of gold and safe', () => {
  const t = fellSetup();
  const cases = [
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['not a forest', (s, u) => { tileAt(s, u.q, u.r).terrain = 'plains'; }],
    ['a resource', (s, u) => { tileAt(s, u.q, u.r).resource = 'gold'; }],
    ['a ruin', (s, u) => { tileAt(s, u.q, u.r).ruin = true; }],
    ['in a city', (s, u) => { const c = s.cities.find((x) => x.owner === 0); u.q = c.q; u.r = c.r; tileAt(s, c.q, c.r).terrain = 'forest'; }],
    ['outside own territory', (s, u) => {
      const far = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && territoryOwner(s, x.q, x.r) !== 0);
      far.terrain = 'forest';
      u.q = far.q; u.r = far.r;
    }],
    ['game over', (s) => { s.winner = 1; }],
  ];
  for (const [why, spoil] of cases) {
    const s = cloneState(t.s);
    const u = getUnit(s, t.u.id);
    spoil(s, u);
    assert.ok(!canFell(s, u), why);
    assert.equal(fellForest(s, u.id), null, why);
  }

  // AI: an idle unit on its own forest fells it only when short of gold, not fortified and with no enemy close by
  const s = createGame({ seed: 3, fog: false });
  s.current = 1;
  const cap = s.cities.find((c) => c.capital && c.owner === 1);
  s.units = [];
  const tile = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !x.resource && !x.ruin && !cityAt(s, x.q, x.r)
    && territoryOwner(s, x.q, x.r) === 1 && distance(x, cap) === 1);
  tile.terrain = 'forest';
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  w.movesLeft = 2; w.hasAttacked = false;
  s.gold[1] = TIMBER_RULES.aiBelow;
  assert.equal(fellTimber(s, 1), null, 'has enough gold');
  s.gold[1] = TIMBER_RULES.aiBelow - 1;
  w.fortified = true;
  assert.equal(fellTimber(s, 1), null, 'keeps a fortified position');
  delete w.fortified;
  const foe = neighbors(tile.q, tile.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const enemy = spawnUnit(s, 'warrior', 0, foe.q, foe.r);
  assert.equal(fellTimber(s, 1), null, 'not with an enemy next to it');
  s.units = s.units.filter((x) => x.id !== enemy.id);
  assert.equal(fellTimber(s, 1).type, 'fell');
  assert.equal(tile.terrain, 'plains');
  assert.equal(s.gold[1], TIMBER_RULES.aiBelow - 1 + TIMBER_RULES.gold);

  // AI-vs-AI games fell some forests, always in their own territory and only when short of gold
  let felled = 0;
  for (const seed of [7, 10, 12]) {
    const g = createGame({ seed });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      for (const e of drainEvents(g).filter((x) => x.type === 'fell')) {
        felled++;
        assert.equal(territoryOwner(g, e.q, e.r), e.player);
      }
      if (g.winner === null) endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(felled >= 1, `forests felled: ${felled}`);
});

// Plains of the player's own territory next to the capital with a fresh warrior on it (see fellSetup).
function plantSetup(seed = 3) {
  const t = fellSetup(seed);
  t.tile.terrain = 'plains';
  t.s.gold[0] = 10;
  return t;
}

test('planting: saplings cost gold, end the turn, replay, and grow into a forest after the set rounds', () => {
  const { s, tile, u } = plantSetup();
  s.happenings = false;
  assert.ok(canPlant(s, u));
  const before = cloneState(s);
  const ev = plantForest(s, u.id);
  assert.equal(ev.type, 'plant');
  assert.equal(s.gold[0], 10 - PLANTING_RULES.gold);
  assert.equal(tile.terrain, 'plains', 'nothing grows yet');
  assert.equal(tile.sapling, s.turn + PLANTING_RULES.rounds);
  assert.equal(saplingRoundsLeft(s, tile), PLANTING_RULES.rounds);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canPlant(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, /^You: Warrior planted saplings \(−3 gold, a forest in 4 rounds\)$/);
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(tileAt(before, tile.q, tile.r).sapling, tile.sapling);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(isUndoableMove(cloneState(s), s, evs, 0), false);
  assert.equal(soundFor(ev, 0), 'build');
  assert.equal(keyAction('n').type, 'plant');
  assert.equal(keyAction('N').type, 'plant');
  // saves keep the saplings, an old save migrates, nonsense is rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.state.tiles[key(tile.q, tile.r)].sapling, tile.sapling);
  const old = cloneState(s);
  old.version = 36;
  assert.equal(migrateState(old).version, STATE_VERSION);
  const bad = cloneState(s);
  bad.tiles[key(tile.q, tile.r)].sapling = 'soon';
  assert.match(stateProblem(bad), /saplings/);
  // the forest grows at the start of the round the saplings wait for – not a round earlier
  const ready = tile.sapling;
  while (s.turn < ready - 1) { endTurn(s); endTurn(s); }
  assert.equal(tile.terrain, 'plains');
  assert.equal(saplingRoundsLeft(s, tile), 1);
  const defBefore = defenseValue(s, u);
  endTurn(s); endTurn(s);
  assert.equal(s.turn, ready);
  assert.equal(tile.terrain, 'forest');
  assert.equal(tile.sapling, undefined);
  assert.ok(tile.planted, 'new woods on plains of the map');
  assert.ok(!tile.felled);
  assert.ok(defenseValue(s, u) > defBefore, 'the new forest gives cover');
  assert.ok(logFor(s, 0).some((l) => /^🌲 You: saplings grew into a forest$/.test(l.msg)));
  assert.equal(stateProblem(cloneState(s)), null);
  // the new forest can be felled again – it stays "planted" (plains on the map), and a felled forest grows back
  u.movesLeft = 2; u.hasAttacked = false;
  assert.ok(fellForest(s, u.id));
  assert.ok(tile.planted && tile.felled);
  const f = fellSetup();
  fellForest(f.s, f.u.id);
  f.s.gold[0] = 10;
  f.u.movesLeft = 2; f.u.hasAttacked = false;
  assert.ok(plantForest(f.s, f.u.id));
  f.s.turn = f.tile.sapling - 1;
  f.s.current = 1;
  endTurn(f.s);
  assert.equal(f.tile.terrain, 'forest');
  assert.ok(!f.tile.felled && !f.tile.planted, 'the map\'s forest is back');
});

test('planting: who can\'t, and the AI replants only with gold to spare and no enemy near', () => {
  const t = plantSetup();
  const cases = [
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['not plains', (s, u) => { tileAt(s, u.q, u.r).terrain = 'forest'; }],
    ['hills', (s, u) => { tileAt(s, u.q, u.r).terrain = 'hills'; }],
    ['already planted', (s, u) => { tileAt(s, u.q, u.r).sapling = s.turn + 2; }],
    ['a resource', (s, u) => { tileAt(s, u.q, u.r).resource = 'gold'; }],
    ['a ruin', (s, u) => { tileAt(s, u.q, u.r).ruin = true; }],
    ['in a city', (s, u) => { const c = s.cities.find((x) => x.owner === 0); u.q = c.q; u.r = c.r; tileAt(s, c.q, c.r).terrain = 'plains'; }],
    ['outside own territory', (s, u) => {
      const far = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && territoryOwner(s, x.q, x.r) !== 0);
      far.terrain = 'plains';
      u.q = far.q; u.r = far.r;
    }],
    ['game over', (s) => { s.winner = 1; }],
  ];
  for (const [why, spoil] of cases) {
    const s = cloneState(t.s);
    const u = getUnit(s, t.u.id);
    spoil(s, u);
    assert.ok(!canPlant(s, u), why);
    assert.equal(plantForest(s, u.id), null, why);
  }
  const poor = cloneState(t.s);
  poor.gold[0] = PLANTING_RULES.gold - 1;
  assert.ok(canPlant(poor, getUnit(poor, t.u.id), { affordable: false }));
  assert.ok(!canPlant(poor, getUnit(poor, t.u.id)), 'not enough gold');

  // AI: an idle unit replants the felled forest it stands on only with gold to spare, unfortified, no enemy close
  const s = createGame({ seed: 3, fog: false });
  s.current = 1;
  const cap = s.cities.find((c) => c.capital && c.owner === 1);
  s.units = [];
  const tile = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !x.resource && !x.ruin && !cityAt(s, x.q, x.r)
    && territoryOwner(s, x.q, x.r) === 1 && distance(x, cap) === 1);
  tile.terrain = 'plains';
  for (const n of neighbors(tile.q, tile.r)) { const nt = tileAt(s, n.q, n.r); if (nt && nt.terrain === 'forest') nt.terrain = 'plains'; }
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  w.movesLeft = 2; w.hasAttacked = false;
  s.gold[1] = PLANTING_RULES.aiReserve + PLANTING_RULES.gold;
  assert.equal(plantSaplings(s, 1), null, 'bare plains with no woods around are left alone');
  tile.felled = true;
  s.gold[1] = PLANTING_RULES.aiReserve + PLANTING_RULES.gold - 1;
  assert.equal(plantSaplings(s, 1), null, 'no gold to spare');
  s.gold[1] = PLANTING_RULES.aiReserve + PLANTING_RULES.gold;
  w.fortified = true;
  assert.equal(plantSaplings(s, 1), null, 'keeps a fortified position');
  delete w.fortified;
  const foe = neighbors(tile.q, tile.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const enemy = spawnUnit(s, 'warrior', 0, foe.q, foe.r);
  assert.equal(plantSaplings(s, 1), null, 'not with an enemy next to it');
  s.units = s.units.filter((x) => x.id !== enemy.id);
  assert.equal(plantSaplings(s, 1).type, 'plant');
  assert.equal(tile.sapling, s.turn + PLANTING_RULES.rounds);
  assert.equal(s.gold[1], PLANTING_RULES.aiReserve);

  // AI-vs-AI games plant some saplings, always in their own territory, and the forests grow; states stay valid
  let planted = 0;
  let grown = 0;
  // (seed 10 ran into a long stalemate before farms – the AI mostly plants in long wars; 16 was such a game
  // until the AI's healing retreat changed its course, now 13 is; seed 12 grew a forest until the AI's stockade
  // raids changed its course, then 22 did until the AI's beacons changed its course, then 20 did until hilltop range
  // changed its course, then 18 did until mentoring changed its course, now 20 does again)
  for (const seed of [7, 13, 20]) {
    const g = createGame({ seed });
    for (let i = 0; i < 120 && g.winner === null; i++) {
      runAITurn(g);
      for (const e of drainEvents(g).filter((x) => x.type === 'plant')) {
        planted++;
        assert.equal(territoryOwner(g, e.q, e.r), e.player);
      }
      if (g.winner === null) endTurn(g);
      drainEvents(g);
    }
    grown += Object.values(g.tiles).filter((x) => x.planted).length;
    assert.equal(stateProblem(cloneState(g)), null);
  }
  assert.ok(planted >= 1, `saplings planted: ${planted}`);
  assert.ok(grown >= 1, `forests grown: ${grown}`);
});

// A warrior on plains of own territory right next to the own capital, with gold for a farm.
function farmSetup(seed = 3) {
  const t = plantSetup(seed);
  t.s.happenings = false;
  return t;
}

// Another free plains tile next to the city (own territory), or null.
function farmSpot(s, city, not = []) {
  const t = neighbors(city.q, city.r).map((n) => tileAt(s, n.q, n.r)).find((x) => x && isPassable(s, x.q, x.r) && !x.resource && !x.ruin
    && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && territoryOwner(s, x.q, x.r) === city.owner && !not.includes(x));
  if (t) t.terrain = 'plains';
  return t || null;
}

test('farms: a farm costs gold, ends the turn, replays, and makes the city next to it grow faster', () => {
  const { s, cap, tile, u } = farmSetup();
  assert.ok(STATE_VERSION >= 38, 'farms arrived in version 38');
  assert.ok(canFarm(s, u));
  assert.deepEqual(farmCities(s, tile, 0).map((c) => c.id), [cap.id]);
  assert.equal(growthRate(s, cap), 1);
  assert.equal(growthLeft(cap, s), GROWTH.turns[0]);
  const before = cloneState(s);
  const ev = buildFarm(s, u.id);
  assert.equal(ev.type, 'farm');
  assert.equal(s.gold[0], 10 - FARM_RULES.gold);
  assert.equal(tile.farm, true);
  assert.equal(tile.terrain, 'plains');
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canFarm(s, u), 'not twice');
  assert.ok(!canPlant(s, u), 'no saplings on a farm');
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior laid out a farm by ${cap.name} \\(−5 gold\\)$`));
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(tileAt(before, tile.q, tile.r).farm, true);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(soundFor(ev, 0), 'build');
  assert.equal(keyAction('k').type, 'farm');
  assert.equal(keyAction('K').type, 'farm');
  // the farm feeds the capital: +1 growth a turn
  assert.deepEqual(workingFarms(s, cap), [tile]);
  assert.equal(growthRate(s, cap), 2);
  assert.equal(growthLeft(cap, s), Math.ceil(GROWTH.turns[0] / 2));
  assert.equal(growthLeft(cap), GROWTH.turns[0], 'without the state only the focus counts');
  assert.match(growthText(s, cap), /grows in 3 turns \(🌾 1 farm\)$/);
  cap.growth = 0;
  growCities(s, 0);
  assert.equal(cap.growth, 2);
  // a second farm adds another point – a third one isn't allowed
  const second = farmSpot(s, cap, [tile]);
  second.farm = true;
  assert.equal(growthRate(s, cap), 3);
  assert.match(growthText(s, cap), /\(🌾 2 farms\)$/);
  const third = farmSpot(s, cap, [tile, second]);
  if (third && farmCities(s, third, 0).length === 0) {
    const w = spawnUnit(s, 'warrior', 0, third.q, third.r);
    w.movesLeft = 2; w.hasAttacked = false;
    assert.ok(!canFarm(s, w), `only ${FARM_RULES.perCity} farms per city`);
    s.units = s.units.filter((x) => x.id !== w.id);
  }
  // an enemy on a farm tramples it; a commerce focus still halts growth; a farm doesn't help a fully grown city
  s.units = s.units.filter((x) => x.id !== u.id);
  const foe = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  assert.deepEqual(workingFarms(s, cap), [second]);
  assert.equal(growthRate(s, cap), 2);
  s.units = s.units.filter((x) => x.id !== foe.id);
  cap.focus = 'commerce';
  assert.equal(growthRate(s, cap), 0);
  assert.equal(growthLeft(cap, s), null);
  delete cap.focus;
  cap.size = GROWTH.maxSize;
  assert.equal(growthLeft(cap, s), null);
  // a farm feeds whoever holds the city
  cap.size = 1;
  cap.owner = 1;
  assert.equal(growthRate(s, cap), 3);
  cap.owner = 0;
  // saves keep the farm, an old save migrates, nonsense is rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.error, undefined);
  assert.equal(back.state.tiles[key(tile.q, tile.r)].farm, true);
  const old = cloneState(s);
  old.version = 37;
  assert.equal(migrateState(old).version, STATE_VERSION);
  const bad = cloneState(s);
  bad.tiles[key(tile.q, tile.r)].farm = 'yes';
  assert.match(stateProblem(bad), /farm/);
  const hilly = cloneState(s);
  hilly.tiles[key(tile.q, tile.r)].terrain = 'hills';
  assert.match(stateProblem(hilly), /farm/);
  assert.equal(stateProblem(cloneState(s)), null);
});

test('farms: who can\'t, and the AI farms around its growing cities only with gold to spare and no enemy near', () => {
  const t = farmSetup();
  const cases = [
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['forest', (s, u) => { tileAt(s, u.q, u.r).terrain = 'forest'; }],
    ['hills', (s, u) => { tileAt(s, u.q, u.r).terrain = 'hills'; }],
    ['already a farm', (s, u) => { tileAt(s, u.q, u.r).farm = true; }],
    ['saplings', (s, u) => { tileAt(s, u.q, u.r).sapling = s.turn + 2; }],
    ['a resource', (s, u) => { tileAt(s, u.q, u.r).resource = 'gold'; }],
    ['a ruin', (s, u) => { tileAt(s, u.q, u.r).ruin = true; }],
    ['in a city', (s, u) => { const c = s.cities.find((x) => x.owner === 0); u.q = c.q; u.r = c.r; tileAt(s, c.q, c.r).terrain = 'plains'; }],
    ['city full of farms', (s, u) => {
      const c = s.cities.find((x) => x.id === t.cap.id);
      const tile = tileAt(s, u.q, u.r);
      const spots = [];
      for (let i = 0; i < FARM_RULES.perCity; i++) { const sp = farmSpot(s, c, [tile, ...spots]); sp.farm = true; spots.push(sp); }
    }],
    ['enemy city next to it', (s) => { s.cities.find((x) => x.id === t.cap.id).owner = 1; }],
    ['not next to a city', (s, u) => {
      const own = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && territoryOwner(s, x.q, x.r) === 0 && !unitAt(s, x.q, x.r)
        && !cityAt(s, x.q, x.r) && !neighbors(x.q, x.r).some((n) => cityAt(s, n.q, n.r)));
      own.terrain = 'plains';
      u.q = own.q; u.r = own.r;
    }],
    ['game over', (s) => { s.winner = 1; }],
  ];
  for (const [why, spoil] of cases) {
    const s = cloneState(t.s);
    const u = getUnit(s, t.u.id);
    spoil(s, u);
    assert.ok(!canFarm(s, u), why);
    assert.equal(buildFarm(s, u.id), null, why);
  }
  const poor = cloneState(t.s);
  poor.gold[0] = FARM_RULES.gold - 1;
  assert.ok(canFarm(poor, getUnit(poor, t.u.id), { affordable: false }));
  assert.ok(!canFarm(poor, getUnit(poor, t.u.id)), 'not enough gold');

  // AI: an idle unit by a growing city lays out a farm only with gold to spare, unfortified, no enemy close
  const s = createGame({ seed: 3, fog: false });
  s.current = 1;
  const cap = s.cities.find((c) => c.capital && c.owner === 1);
  s.units = [];
  const tile = farmSpot(s, cap);
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  w.movesLeft = 2; w.hasAttacked = false;
  s.gold[1] = FARM_RULES.aiReserve + FARM_RULES.gold - 1;
  assert.equal(layFarm(s, 1), null, 'no gold to spare');
  s.gold[1] = FARM_RULES.aiReserve + FARM_RULES.gold;
  w.fortified = true;
  assert.equal(layFarm(s, 1), null, 'keeps a fortified position');
  delete w.fortified;
  cap.size = GROWTH.maxSize;
  assert.equal(layFarm(s, 1), null, 'a fully grown city needs no farm');
  cap.size = 1;
  cap.focus = 'commerce';
  assert.equal(layFarm(s, 1), null, 'a commerce city doesn\'t grow');
  delete cap.focus;
  const foe = neighbors(tile.q, tile.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const enemy = spawnUnit(s, 'warrior', 0, foe.q, foe.r);
  assert.equal(layFarm(s, 1), null, 'not with an enemy next to it');
  s.units = s.units.filter((x) => x.id !== enemy.id);
  assert.equal(layFarm(s, 1).type, 'farm');
  assert.equal(tile.farm, true);
  assert.equal(s.gold[1], FARM_RULES.aiReserve);
  // the AI is drawn to a free farm spot next to it
  const other = spawnUnit(s, 'warrior', 1, cap.q, cap.r);
  farmSpot(s, cap, [tile]);
  s.gold[1] = FARM_RULES.aiReserve + FARM_RULES.gold;
  const spots = farmGoals(s, other, aiKnowledge(s, 1));
  assert.ok(spots.length >= 1 && spots.every((g) => g.farm && !tileAt(s, g.q, g.r).farm && distance(g, cap) === 1));
  s.gold[1] = 0;
  assert.deepEqual(farmGoals(s, other, aiKnowledge(s, 1)), [], 'no goals without gold');

  // AI-vs-AI games lay out farms next to own cities; states stay valid
  let farms = 0;
  for (const seed of [7, 10, 12]) {
    const g = createGame({ seed });
    for (let i = 0; i < 120 && g.winner === null; i++) {
      runAITurn(g);
      for (const e of drainEvents(g).filter((x) => x.type === 'farm')) {
        farms++;
        assert.equal(territoryOwner(g, e.q, e.r), e.player);
        assert.ok(neighbors(e.q, e.r).some((n) => { const c = cityAt(g, n.q, n.r); return c && c.owner === e.player; }));
      }
      if (g.winner === null) endTurn(g);
      drainEvents(g);
    }
    assert.equal(stateProblem(cloneState(g)), null);
  }
  assert.ok(farms >= 1, `farms laid out: ${farms}`);
});

// The AI's capital with a farm next to it and a raider of the player standing on it.
function burnSetup() {
  const s = createGame({ seed: 3, fog: false, happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.capital && c.owner === 1);
  const tile = farmSpot(s, cap);
  tile.farm = true;
  const u = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  u.movesLeft = 1; u.hasAttacked = false;
  drainEvents(s);
  return { s, cap, tile, u };
}

test('burning farms: a raider burns an enemy farm for gold, it is gone for good, the event replays and is reported', () => {
  const { s, cap, tile, u } = burnSetup();
  assert.equal(territoryOwner(s, tile.q, tile.r), 1);
  assert.ok(canPillage(s, u));
  assert.equal(pillageKind(s, u), 'farm');
  const gold = s.gold[0];
  const before = cloneState(s);
  const ev = pillage(s, u.id);
  assert.equal(ev.type, 'pillage');
  assert.equal(ev.farm, true);
  assert.equal(ev.victim, 1);
  assert.equal(s.gold[0], gold + PILLAGE.farmGold);
  assert.equal(tile.farm, undefined, 'the farm is gone');
  assert.equal(tile.pillagedUntil, undefined, 'no recovery timer – it has to be laid out anew');
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked);
  assert.ok(!canPillage(s, u), 'nothing left to burn');
  assert.equal(pillageKind(s, u), null);
  assert.equal(cityFarms(s, cap).length, 0);
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior burnt a farm by ${cap.name} \\(\\+${PILLAGE.farmGold} gold\\)$`));
  const evs = drainEvents(s);
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(snapshot(replay), snapshot(s));
  assert.equal(replay.gold[0], s.gold[0]);
  assert.equal(tileAt(replay, tile.q, tile.r).farm, undefined);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(soundFor(ev, 0), 'pillage');
  assert.equal(soundFor(ev, 1), 'bane');
  // the victim's turn report names the burnt farm and turns red; a resource pillage still reads as before
  const rep = turnReport(before, evs, 1);
  assert.equal(rep.burnt, 1);
  assert.equal(rep.pillaged, 0);
  assert.deepEqual(rep.spots, [{ q: tile.q, r: tile.r, kind: 'pillage' }]);
  assert.equal(reportText(rep), 'Enemy turn: A farm of yours was burnt.');
  assert.ok(reportIsBad(rep));
  assert.equal(reportText({ ...rep, burnt: 2 }), 'Enemy turn: 2 farms of yours were burnt.');
  assert.equal(turnReport(before, evs, 0).burnt, 0, 'the raider is not the victim');
  // the city loses the farm's growth; its owner can lay it out again
  assert.equal(growthRate(s, cap), 1);
  s.current = 1;
  const w = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  s.units = s.units.filter((x) => x.id !== u.id);
  w.movesLeft = 1; w.hasAttacked = false;
  s.gold[1] = FARM_RULES.gold;
  assert.ok(canFarm(s, w), 'the owner can farm the burnt field again');
  assert.equal(stateProblem(cloneState(s)), null);
});

test('burning farms: who can\'t, and the AI raids farms it can see but not ones hidden in the fog', (ctx) => {
  gatesOff(ctx); // the scenario leaves a player city empty within the AI's reach – AI open gates would take it first
  const t = burnSetup();
  const cases = [
    ['scout', (s, u) => { u.type = 'scout'; }],
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['own farm', (s) => { s.cities.find((c) => c.id === t.cap.id).owner = 0; }],
    ['game over', (s) => { s.winner = 0; }],
  ];
  for (const [why, spoil] of cases) {
    const s = cloneState(t.s);
    const u = getUnit(s, t.u.id);
    spoil(s, u);
    assert.ok(!canPillage(s, u), why);
    assert.equal(pillage(s, u.id), null, why);
    assert.equal(tileAt(s, t.tile.q, t.tile.r).farm, true, why);
  }
  // the AI: a farm of the player in sight is a goal (a little below a resource), one in the fog is not
  const s = createGame({ seed: 3, fog: true, difficulty: 'normal', happenings: false });
  s.units = [];
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const tile = farmSpot(s, cap);
  tile.farm = true;
  const away = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && distance(x, tile) === 2 && !cityAt(s, x.q, x.r)
    && territoryOwner(s, x.q, x.r) !== 1);
  s.current = 1;
  const h = spawnUnit(s, 'horseman', 1, away.q, away.r);
  updateExplored(s, 1);
  const know = aiKnowledge(s, 1);
  assert.ok(know.sees(tile.q, tile.r));
  const goal = pillageGoals(s, h, know).find((g) => g.q === tile.q && g.r === tile.r);
  assert.ok(goal && goal.pillage, 'a visible farm is a raid goal');
  assert.ok(goal.w < 1 && goal.w > 0.8);
  const blind = { sees: () => false, knows: () => true };
  assert.ok(!pillageGoals(s, h, blind).some((g) => g.q === tile.q && g.r === tile.r), 'a farm in the fog is not');
  // a real AI turn: a raider already standing on the farm burns it
  const s2 = cloneState(t.s);
  s2.units = [];
  const own = s2.cities.find((c) => c.capital && c.owner === 0);
  const spot = farmSpot(s2, own);
  spot.farm = true;
  s2.current = 1;
  const r = spawnUnit(s2, 'warrior', 1, spot.q, spot.r);
  r.movesLeft = UNIT_TYPES.warrior.move; r.hasAttacked = false;
  s2.gold[1] = 0;
  runAITurn(s2);
  assert.equal(spot.farm, undefined, 'the AI burnt the farm');
  assert.ok(s2.log.some((e) => /AI: Warrior burnt a farm by/.test(e.msg)));
});

test('raid alert: the advisor warns about a visible raider on or next to an own farm or resource and names a defender', () => {
  const s = createGame({ seed: 3, fog: true, happenings: false });
  s.units = [];
  s.gold[0] = 0;
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const tile = farmSpot(s, cap);
  tile.farm = true;
  spawnUnit(s, 'warrior', 0, cap.q, cap.r).movesLeft = 0; // keeps the capital guarded and sees the farm
  const raids = () => adviseTurn(s, 0).filter((t) => t.kind === 'raid');
  assert.deepEqual(raids(), [], 'no raider, no alert');
  assert.equal(raidThreat(s, 0, []), null);
  // an enemy warrior standing on the farm, with nobody able to strike it
  const e = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  updateExplored(s, 0);
  let tips = raids();
  assert.equal(tips.length, 1);
  assert.equal(tips[0].icon, '🔥');
  assert.equal(tips[0].text, `An enemy Warrior stands on your farm by ${cap.name} and can burn it next turn.`);
  assert.deepEqual([tips[0].q, tips[0].r], [tile.q, tile.r]);
  assert.equal(tips[0].unitId, undefined);
  // a fresh archer that can hit it and survive is named as the striker
  const spot = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && distance(x, tile) === 2 && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r));
  const a = spawnUnit(s, 'archer', 0, spot.q, spot.r);
  a.movesLeft = UNIT_TYPES.archer.move; a.hasAttacked = false;
  assert.ok(attackTargets(s, a).includes(e));
  tips = raids();
  assert.match(tips[0].text, /and can burn it next turn – strike it with Archer\.$/);
  assert.equal(tips[0].unitId, a.id);
  assert.deepEqual([tips[0].q, tips[0].r], [a.q, a.r]);
  // the archer has already shot: nobody can step onto an occupied farm, so no defender is named
  a.hasAttacked = true;
  assert.equal(raids()[0].unitId, undefined);
  // the raider steps next to the farm: a melee unit of the player that can't reach it but can walk onto the farm guards it
  const side = neighbors(tile.q, tile.r).map((n) => tileAt(s, n.q, n.r)).find((x) => x && isPassable(s, x.q, x.r)
    && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && !x.resource
    && neighbors(x.q, x.r).every((n) => !tileAt(s, n.q, n.r)?.resource));
  e.q = side.q; e.r = side.r;
  s.units = s.units.filter((u) => u.id !== a.id);
  const g = spawnUnit(s, 'warrior', 0, cap.q, cap.r); // stands in the capital next to the farm
  s.units = s.units.filter((u) => u.id === g.id || u.owner === 1);
  g.movesLeft = UNIT_TYPES.warrior.move; g.hasAttacked = false;
  updateExplored(s, 0);
  assert.ok(reachable(s, g).has(key(tile.q, tile.r)));
  tips = raids();
  const strikes = attackTargets(s, g).includes(e) && !previewAttack(s, g, e).dies;
  assert.equal(tips[0].text, `An enemy Warrior is next to your farm by ${cap.name} and can burn it next turn – ${strikes ? 'strike it with' : 'move'} Warrior${strikes ? '' : ' onto it to guard it'}.`);
  assert.equal(tips[0].unitId, g.id);
  g.hasAttacked = true; // can't strike any more – walking there is still possible
  assert.ok(reachable(s, g).has(key(tile.q, tile.r)));
  assert.match(raids()[0].text, /– move Warrior onto it to guard it\.$/);
  e.q = tile.q; e.r = tile.r;
  g.movesLeft = 0;
  // a scout can't raid; a raider two tiles away is no alert yet; one hidden in the fog is not told
  e.type = 'scout';
  assert.deepEqual(raids(), []);
  e.type = 'warrior';
  assert.equal(raids().length, 1);
  assert.equal(raidThreat(s, 0, []), null, 'only the enemies passed in (the visible ones) count');
  const two = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && distance(x, tile) === 2 && !unitAt(s, x.q, x.r));
  e.q = two.q; e.r = two.r;
  assert.notEqual(raidThreat(s, 0, [e])?.tile, tile, 'two tiles away the farm is not in danger yet');
  e.q = tile.q; e.r = tile.r;
  // a resource: a working one is threatened, a pillaged one isn't
  tile.farm = undefined;
  delete tile.farm;
  tile.resource = 'gold';
  assert.equal(raids()[0].text, `An enemy Warrior stands on your gold mine near ${cap.name} and can pillage it next turn.`);
  tile.pillagedUntil = s.turn + 3;
  assert.notEqual(raidThreat(s, 0, [e])?.tile, tile, 'a pillaged resource has nothing left to lose');
  delete tile.pillagedUntil;
  // only own land: the same farm in the enemy's territory is not the player's worry
  s.cities.find((c) => c.id === cap.id).owner = 1;
  assert.deepEqual(raids(), []);
  s.cities.find((c) => c.id === cap.id).owner = 0;
  // ordering: the raid hint sits after repair and before unrest; nothing changed in the state
  assert.ok(ADVISOR.kinds.raid.order > ADVISOR.kinds.repair.order && ADVISOR.kinds.raid.order < ADVISOR.kinds.unrest.order);
  const before = JSON.stringify(s);
  adviseTurn(s, 0);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(adviseTurn(s, 1), [], 'not on the other side\'s turn');
});

test('treasury ledger: income split by source and city, lost gold to unrest, pillage and cut roads', () => {
  const s = createGame({ seed: 2, fog: false, happenings: false, seasons: true });
  s.units = [];
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  const city = s.cities.find((c) => c.id === 5);
  city.owner = 0;
  cap.buildings = [...(cap.buildings || []), 'market'];
  city.size = 2;
  city.focus = 'commerce';
  const before = JSON.stringify(s);
  const led = incomeLedger(s, 0);
  assert.equal(JSON.stringify(s), before, 'the ledger changes nothing');
  assert.equal(led.total, incomeOf(s, 0));
  assert.equal(led.sources.reduce((t, x) => t + x.gold, 0), led.total);
  assert.deepEqual(led.cities.map((c) => c.id), [cap.id, city.id], 'capital first');
  for (const c of led.cities) {
    const real = s.cities.find((x) => x.id === c.id);
    assert.equal(c.gold, cityIncome(real, s));
    assert.equal(c.parts.reduce((t, p) => t + p.gold, 0), c.gold);
    assert.ok(c.parts.every((p) => p.gold !== 0 && LEDGER.sources[p.kind]), JSON.stringify(c.parts));
  }
  const kinds = led.sources.map((x) => x.kind);
  for (const k of ['capital', 'city', 'faction', 'market', 'size', 'trade', 'focus']) assert.ok(kinds.includes(k), `${k} in ${kinds}`);
  assert.deepEqual(kinds, Object.keys(LEDGER.sources).filter((k) => kinds.includes(k)), 'sources in ledger order');
  assert.equal(led.sources.find((x) => x.kind === 'faction').name, 'Faction bonus (Kingdom)');
  assert.equal(led.sources.find((x) => x.kind === 'faction').gold, 2, 'one per city, summed');
  assert.equal(led.sources.find((x) => x.kind === 'focus').name, 'Commerce focus');
  assert.equal(led.sources.find((x) => x.kind === 'size').gold, GROWTH.income);
  assert.equal(led.lost, 0);
  assert.deepEqual(cityLostIncome(s, cap), []);

  // two cities with costly focuses: one line per focus kind, negative gold kept
  cap.focus = 'fortress';
  city.focus = 'granary';
  let l2 = incomeLedger(s, 0);
  assert.deepEqual(l2.sources.filter((x) => x.kind === 'focus').map((x) => [x.name, x.gold]), [['Fortress focus', -1], ['Granary focus', -1]]);
  assert.equal(l2.sources.reduce((t, x) => t + x.gold, 0), incomeOf(s, 0));
  city.focus = 'balanced';

  // the autumn harvest shows up for a grown city
  s.turn = SEASONS.length * SEASONS.order.indexOf('autumn') + 1;
  assert.ok(harvestGold(s, city) > 0);
  assert.ok(incomeLedger(s, 0).sources.some((x) => x.kind === 'harvest'));
  s.turn = 1;

  // a cut trade route is lost income
  const roadNs = neighbors(city.q, city.r).filter((n) => tileAt(s, n.q, n.r)?.road && !cityAt(s, n.q, n.r));
  for (const n of roadNs) spawnUnit(s, 'warrior', 1, n.q, n.r);
  assert.equal(tradeRoute(s, city), 'cut');
  assert.deepEqual(cityLostIncome(s, city), [{ kind: 'cut', gold: TRADE.income }]);
  assert.equal(incomeLedger(s, 0).lost, TRADE.income);
  assert.ok(!incomeLedger(s, 0).sources.some((x) => x.kind === 'trade'));
  assert.equal(lostText(cityLostIncome(s, city)[0]), `${LEDGER.lost.cut.icon} trade route cut: −${TRADE.income}`);
  s.units = [];

  // a pillaged gold mine is lost income with the turns until it works again
  const mine = cityResources(s, cap).find((t) => t.resource === 'gold');
  assert.ok(mine, 'seed 2 has a gold mine by the capital');
  const withMine = cityIncome(cap, s);
  mine.pillagedUntil = s.turn + 3;
  assert.equal(cityIncome(cap, s), withMine - RESOURCES.gold.income);
  assert.deepEqual(cityLostIncome(s, cap), [{ kind: 'pillaged', gold: RESOURCES.gold.income, turns: 3 }]);
  assert.match(lostText(cityLostIncome(s, cap)[0]), /pillaged mine: −2 \(3 turns\)$/);
  delete mine.pillagedUntil;

  // a restless city pays nothing: no parts, everything it would pay is lost, with the turns to calm
  const calm = cityIncome(city, s);
  city.unrest = 3;
  assert.equal(cityIncome(city, s), 0);
  assert.deepEqual(cityIncomeParts(city, s), []);
  assert.equal(cityIncomeParts(city, s, true).reduce((t, p) => t + p.gold, 0), calm);
  assert.deepEqual(cityLostIncome(s, city), [{ kind: 'unrest', gold: calm, turns: unrestTurnsLeft(s, city) }]);
  const l3 = incomeLedger(s, 0);
  assert.equal(l3.cities.find((c) => c.id === city.id).gold, 0);
  assert.equal(l3.cities[0].id, cap.id);
  assert.equal(l3.lost, calm);
  assert.equal(l3.sources.reduce((t, x) => t + x.gold, 0), incomeOf(s, 0));
  delete city.unrest;

  // neutral cities lose nothing, a player without cities has an empty ledger
  assert.deepEqual(cityLostIncome(s, s.cities.find((c) => c.owner === null)), []);
  const none = cloneState(s);
  none.cities.forEach((c) => { if (c.owner === 0) c.owner = null; });
  assert.deepEqual(incomeLedger(none, 0), { total: 0, sources: [], cities: [], lost: 0 });

  // the AI's difficulty bonus is a source of its own; an Easy AI's −2 is floored at 0 overall
  const hard = createGame({ seed: 2, difficulty: 'hard' });
  assert.deepEqual(incomeLedger(hard, 1).sources.find((x) => x.kind === 'difficulty'), { kind: 'difficulty', icon: LEDGER.sources.difficulty.icon, name: 'Difficulty (Hard)', gold: 3 });
  const easy = createGame({ seed: 2, difficulty: 'easy' });
  easy.cities.forEach((c) => { if (c.owner === 1) c.unrest = 2; });
  const le = incomeLedger(easy, 1);
  assert.equal(le.total, 0);
  assert.deepEqual(le.sources.map((x) => [x.kind, x.gold]), [['difficulty', -2], ['floor', 2]]);
});

test('treasury ledger: sums match incomeOf for both sides through whole AI-vs-AI games', () => {
  for (const [seed, difficulty] of [[3, 'easy'], [4, 'normal'], [5, 'hard']]) {
    const s = createGame({ seed, difficulty });
    for (let i = 0; i < 120 && s.winner === null; i++) {
      for (const p of [0, 1]) {
        const led = incomeLedger(s, p);
        assert.equal(led.total, incomeOf(s, p), `seed ${seed} turn ${s.turn}`);
        assert.equal(led.sources.reduce((t, x) => t + x.gold, 0), led.total, `seed ${seed} turn ${s.turn} player ${p}`);
        assert.equal(led.cities.length, s.cities.filter((c) => c.owner === p).length);
        for (const c of led.cities) assert.equal(c.parts.reduce((t, x) => t + x.gold, 0), c.gold);
        assert.equal(led.lost, led.cities.reduce((t, c) => t + c.lost.reduce((u, x) => u + x.gold, 0), 0));
      }
      runAITurn(s);
      endTurn(s);
    }
  }
});

test('treasury ledger: I toggles the treasury and the overlay lists it', () => {
  assert.deepEqual(keyAction('i'), { type: 'treasury' });
  assert.deepEqual(keyAction('I'), { type: 'treasury' });
  assert.ok(SHORTCUTS.some((x) => x.keys === 'I' && /treasury/.test(x.text)));
  const taken = SHORTCUTS.filter((x) => x.match('i', false));
  assert.equal(taken.length, 1, 'no other shortcut claims I');
});

test('sack: taking an enemy city carries off part of its treasury, the event replays, the turn report and risk tell', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false, faction: 'kingdom' });
  s.units = [];
  const capital1 = s.cities.find((c) => c.owner === 1 && c.capital);
  const neutrals = s.cities.filter((c) => c.owner === null);
  const town = neutrals[0];
  town.owner = 1; // the enemy holds a second city, so losing one doesn't end the game
  const spare = neutrals[1];
  spare.owner = 1;
  const free = (c) => neighbors(c.q, c.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r) && !unitAt(s, n.q, n.r));

  // the share, rounding and cap
  s.gold[1] = 30;
  assert.equal(sackGold(s, 1, town), Math.floor(30 * SACK.share));
  assert.equal(sackGold(s, 1, capital1), Math.floor(30 * SACK.capitalShare));
  s.gold[1] = 1000;
  assert.equal(sackGold(s, 1, town), SACK.max);
  s.gold[1] = 3;
  assert.equal(sackGold(s, 1, town), 0, 'a quarter of 3 rounds down to nothing');
  s.gold[1] = -5;
  assert.equal(sackGold(s, 1, town), 0, 'debt is not sacked');
  assert.equal(sackGold(s, null, town), 0, 'a neutral city has no treasury');

  // a neutral city: no sack, no extra fields
  const nc = s.cities.find((c) => c.owner === null);
  if (nc) {
    s.gold[1] = 40;
    const n = free(nc);
    const w = spawnUnit(s, 'warrior', 0, n.q, n.r);
    w.movesLeft = 2;
    const g0 = s.gold[0];
    assert.ok(moveUnit(s, w.id, nc.q, nc.r));
    const ev = drainEvents(s).find((e) => e.type === 'capture');
    assert.equal(ev.sack, undefined);
    assert.equal(s.gold[0], g0);
    assert.equal(s.gold[1], 40);
  }

  // an enemy town: a quarter of 30 = 7 moves over, the chronicle says so
  s.gold[0] = 10;
  s.gold[1] = 30;
  const n2 = free(town);
  const b = spawnUnit(s, 'warrior', 0, n2.q, n2.r);
  b.movesLeft = 2;
  const before = cloneState(s);
  assert.ok(moveUnit(s, b.id, town.q, town.r));
  assert.equal(s.gold[0], 17);
  assert.equal(s.gold[1], 23);
  const evs = drainEvents(s);
  const cap = evs.find((e) => e.type === 'capture');
  assert.equal(cap.sack, 7);
  assert.equal(cap.from, 1);
  assert.ok(s.log.some((l) => l.msg.includes(`captured ${town.name} (sacked 7 gold from the ${PLAYERS[1].name} treasury)`)));
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(before.gold, s.gold, 'the sack replays exactly');
  assert.equal(s.winner, null);

  // the loser's turn report counts it, the captor's doesn't
  const b0 = cloneState(before);
  b0.gold = [10, 30];
  b0.cities.find((c) => c.id === town.id).owner = 1;
  const repLoser = turnReport(b0, evs, 1);
  assert.equal(repLoser.sacked, 7);
  assert.ok(reportText(repLoser).includes('The enemy carried off 7 gold from your treasury.'));
  assert.ok(reportIsBad(repLoser));
  assert.equal(turnReport(b0, evs, 0).sacked, 0);
  const quiet = { lost: {}, wounded: 0, fell: 0, citiesLost: [], spots: [] };
  assert.equal(reportText(quiet), '', 'old reports without the field still read');

  // the capital: half the treasury, capped
  s.gold[1] = 60;
  const n3 = free(capital1);
  s.units = s.units.filter((u) => !(u.q === capital1.q && u.r === capital1.r));
  const c = spawnUnit(s, 'horseman', 0, n3.q, n3.r);
  c.movesLeft = 3;
  const g0 = s.gold[0];
  assert.ok(moveUnit(s, c.id, capital1.q, capital1.r));
  assert.equal(s.gold[0] - g0, SACK.max);
  assert.equal(s.gold[1], 60 - SACK.max);
  assert.equal(drainEvents(s).find((e) => e.type === 'capture').sack, SACK.max);
  assert.equal(s.winner, null, 'the enemy still holds a city');

  // risk: what a lost city would cost each side now
  s.gold[0] = 40;
  assert.deepEqual(sackRisk(s, 0), { city: 10, capital: 20 });
  assert.deepEqual(sackRisk(s, 1), { city: Math.floor(s.gold[1] * SACK.share), capital: null }, 'no capital left');
  s.gold[0] = 0;
  assert.deepEqual(sackRisk(s, 0), { city: 0, capital: 0 });
  assert.doesNotThrow(() => JSON.stringify(s));
  assert.equal(stateProblem(s), null);
});

test('sack: Horde loot and the sack add up; whole AI-vs-AI games keep the gold consistent in replays', () => {
  const s = createGame({ seed: 3, fog: false, happenings: false, faction: 'horde' });
  s.units = [];
  const town = s.cities.find((c) => c.owner === null);
  town.owner = 1;
  s.gold[0] = 0;
  s.gold[1] = 40;
  const n = neighbors(town.q, town.r).find((p) => isPassable(s, p.q, p.r) && !cityAt(s, p.q, p.r));
  const w = spawnUnit(s, 'warrior', 0, n.q, n.r);
  w.movesLeft = 2;
  assert.ok(moveUnit(s, w.id, town.q, town.r));
  assert.equal(s.gold[0], FACTIONS.horde.captureGold + 10);
  assert.ok(s.log.some((l) => l.msg.includes(`(loot ${FACTIONS.horde.captureGold} gold, sacked 10 gold`)));

  let sacks = 0;
  for (const seed of [2, 6, 9]) {
    const g = createGame({ seed });
    for (let i = 0; i < 160 && g.winner === null; i++) {
      drainEvents(g);
      const before = cloneState(g);
      runAITurn(g);
      const evs = drainEvents(g);
      for (const e of evs) {
        applyEvent(before, e);
        if (e.type === 'capture' && e.sack) {
          sacks++;
          assert.ok(e.sack > 0 && e.sack <= SACK.max);
          assert.notEqual(e.from, e.owner);
        }
      }
      endTurn(g);
    }
  }
  assert.ok(sacks > 0, 'some city is sacked in real games');
});

test('bounty: destroying a named hero pays gold by its kills, in attacks and counterattacks; replay, chronicle, report', () => {
  // the amount: only heroes, base + per kill, capped
  assert.equal(bountyFor(null), 0);
  assert.equal(bountyFor({ type: 'warrior', kills: 5 }), 0, 'an unnamed unit carries no bounty');
  assert.equal(bountyFor({ type: 'warrior', name: 'Ivo' }), 0, 'a hero without kills is not famous yet');
  assert.equal(bountyFor({ type: 'warrior', name: 'Ivo', kills: BOUNTY.minKills - 1 }), 0);
  assert.equal(bountyFor({ type: 'warrior', name: 'Ivo', kills: BOUNTY.minKills }), BOUNTY.minKills * BOUNTY.perKill);
  assert.equal(bountyFor({ type: 'warrior', name: 'Ivo', kills: 5 }), Math.min(BOUNTY.max, 5 * BOUNTY.perKill));
  assert.equal(bountyFor({ type: 'warrior', name: 'Ivo', kills: 99 }), BOUNTY.max);

  // an attack that destroys an enemy hero
  let { s, mk } = advisorSetup();
  s.gold = [10, 10];
  const spot = { q: 3, r: 6 };
  const [n1, n2] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const a = mk(1, 0, spot.q, spot.r, 'warrior');
  const hero = mk(2, 1, n1.q, n1.r, 'archer', { hp: 1, name: 'Bora', xp: 4, kills: 4 });
  const p = previewAttack(s, a, hero);
  assert.ok(p.kills);
  assert.equal(p.bounty, 4 * BOUNTY.perKill);
  assert.ok(p.bounty > 0);
  assert.equal(p.bountyLost, 0);
  const plain = mk(3, 1, n2.q, n2.r, 'archer', { hp: 1 });
  assert.equal(previewAttack(s, a, plain).bounty, 0, 'a plain unit pays nothing');
  // the advisor prefers the hero with the bounty over an equally weak plain unit
  const fin = adviseTurn(s, 0).find((t) => t.kind === 'finish');
  assert.equal(fin.text, `${unitTitle(a)} can finish off the enemy hero Bora the Archer (1 HP) – a bounty of ${p.bounty} gold.`);
  const before = cloneState(s);
  drainEvents(s);
  assert.ok(attack(s, a.id, hero.id));
  assert.equal(s.gold[0], 10 + p.bounty);
  assert.equal(s.gold[1], 10, 'the bounty is not taken from the loser');
  const evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'attack');
  assert.equal(ev.bounty, p.bounty);
  assert.equal(ev.bountyTo, 0);
  assert.ok(s.log.some((l) => l.msg.endsWith(`destroyed Bora (Archer) (bounty ${p.bounty} gold)`)), s.log.map((l) => l.msg).join('|'));
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(replay.gold, s.gold, 'the bounty replays exactly');
  // the hero's owner reads it in the enemy turn report
  const rep = turnReport(before, evs, 1);
  assert.deepEqual(rep.bountyLost, ['Bora']);
  assert.equal(rep.bountyGold, p.bounty);
  assert.ok(reportText(rep).includes(`The enemy claimed ${p.bounty} gold of bounty for Bora.`), reportText(rep));
  assert.equal(turnReport(before, evs, 0).bountyGold, 0);
  // the plain kill afterwards pays nothing
  a.hasAttacked = false;
  const g = s.gold[0];
  assert.ok(attack(s, a.id, plain.id));
  assert.equal(s.gold[0], g);
  assert.equal(drainEvents(s).find((e) => e.type === 'attack').bounty, undefined);

  // a counterattack that destroys an attacking hero pays the defender's side
  ({ s, mk } = advisorSetup());
  s.gold = [0, 5];
  const d = mk(1, 0, spot.q, spot.r, 'spearman');
  const att = mk(2, 1, n1.q, n1.r, 'warrior', { hp: 1, name: 'Kaz', xp: 4, kills: 3 });
  s.current = 1;
  const pc = previewAttack(s, att, d);
  assert.ok(pc.dies && !pc.kills);
  assert.equal(pc.bountyLost, 3 * BOUNTY.perKill);
  const b2 = cloneState(s);
  drainEvents(s);
  assert.ok(attack(s, att.id, d.id));
  assert.equal(s.gold[0], pc.bountyLost);
  assert.equal(s.gold[1], 5);
  assert.ok(s.log.some((l) => l.msg.endsWith(`fell in battle (bounty ${pc.bountyLost} gold)`)));
  const evs2 = drainEvents(s);
  const r2 = turnReport(b2, evs2, 0);
  assert.equal(r2.bountyWon, pc.bountyLost);
  assert.ok(reportText(r2).includes(`1 attacker fell to your counterattacks (bounty +${pc.bountyLost} gold).`), reportText(r2));
  const rp2 = cloneState(b2);
  for (const e of evs2) applyEvent(rp2, e);
  assert.deepEqual(rp2.gold, s.gold);
  assert.equal(unitSummary(s, d).bounty, 0);
  assert.equal(reportText({ lost: {}, wounded: 0, fell: 0, citiesLost: [], spots: [] }), '', 'old reports still read');
  assert.equal(stateProblem(s), null);
});

test('bounty: the AI prefers a hero with a bounty; bounties in whole AI-vs-AI games are paid for named heroes only', () => {
  const { s, mk } = advisorSetup();
  s.current = 1;
  s.gold = [0, 0];
  const spot = { q: 3, r: 6 };
  const [n1, n2] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  mk(1, 1, spot.q, spot.r, 'archer', { movesLeft: 0 }); // it shoots from where it stands
  const plain = mk(2, 0, n1.q, n1.r, 'warrior', { hp: 1 });
  const hero = mk(3, 0, n2.q, n2.r, 'warrior', { hp: 1, name: 'Ivo', xp: 4, kills: 5 });
  runAITurn(s);
  assert.ok(!getUnit(s, hero.id), 'the hero was the target');
  assert.ok(getUnit(s, plain.id));
  assert.equal(s.gold[1], bountyFor({ name: 'Ivo', kills: 5 }));

  let bounties = 0;
  for (const seed of [2, 6, 9]) {
    const g = createGame({ seed });
    for (let i = 0; i < 200 && g.winner === null; i++) {
      drainEvents(g);
      const before = cloneState(g);
      runAITurn(g);
      const evs = drainEvents(g);
      for (const e of evs) {
        if (e.type === 'attack' && e.bounty) {
          bounties++;
          assert.ok(e.bounty >= BOUNTY.minKills * BOUNTY.perKill && e.bounty <= BOUNTY.max);
          // the fallen unit was a named hero, the bounty went to the other side
          const fallen = getUnit(before, e.killed ? e.defenderId : e.attackerId);
          assert.ok(fallen && fallen.name && e.killed !== e.died);
          assert.notEqual(e.bountyTo, fallen.owner);
          assert.equal(e.bounty, bountyFor(fallen));
        }
        applyEvent(before, e);
      }
      endTurn(g);
    }
  }
  assert.ok(bounties > 0, 'heroes fall for a bounty in real games');
});

test('champion guard: the advisor warns about a famous hero in danger; the AI keeps its own heroes safer', () => {
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p) => neighbors(p.q, p.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const hero = mk(1, 0, spot.q, spot.r, 'warrior', { name: 'Ivo', xp: 4, kills: 5 });
  const champ = () => adviseTurn(s, 0).find((t) => t.kind === 'champion');
  assert.equal(champ(), undefined, 'no enemy, no worry');
  // one visible enemy two tiles away against a healthy hero: a fair fight, no hint
  const far = neighbors(free(spot)[0].q, free(spot)[0].r).find((n) => distance(n, spot) === 2 && isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const e1 = mk(2, 1, far.q, far.r, 'warrior');
  assert.equal(threatTiles(s, 0).get(key(spot.q, spot.r)), 1);
  assert.equal(champ(), undefined, 'one attacker against a healthy hero');
  assert.equal(championAtRisk(hero, 1), false);
  // worn down: one attacker is enough
  hero.hp = 6;
  assert.equal(championAtRisk(hero, 1), true);
  let tip = champ();
  assert.deepEqual(tip, { kind: 'champion', icon: ADVISOR.kinds.champion.icon, q: spot.q, r: spot.r, unitId: hero.id,
    text: `Ivo (Warrior) (5 kills, 6/10 HP) is within reach of 1 enemy – if it falls, the enemy collects a bounty of ${bountyFor(hero)} gold; pull it back or cover it.` });
  // healthy again, but two attackers
  hero.hp = 10;
  const far2 = neighbors(far.q, far.r).find((n) => distance(n, spot) === 2 && isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  mk(3, 1, far2.q, far2.r, 'archer');
  tip = champ();
  assert.ok(tip && tip.text.includes('within reach of 2 enemies'), tip && tip.text);
  // the order: after the wounded hint, before winter and captures
  assert.ok(ADVISOR.kinds.wounded.order < ADVISOR.kinds.champion.order && ADVISOR.kinds.champion.order < ADVISOR.kinds.frost.order);
  // no hint for an unnamed or not yet famous unit, one that can't move or already attacked
  hero.kills = BOUNTY.minKills - 1;
  assert.equal(champ(), undefined, 'not famous yet');
  hero.kills = 5;
  hero.movesLeft = 0;
  assert.equal(champ(), undefined, 'it cannot move away');
  hero.movesLeft = 1; hero.hasAttacked = true;
  assert.equal(champ(), undefined, 'it already attacked');
  hero.hasAttacked = false;
  // a badly wounded hero gets the wounded hint only, not both
  hero.hp = 3;
  const tips = adviseTurn(s, 0);
  assert.ok(tips.some((t) => t.kind === 'wounded' && t.unitId === hero.id));
  assert.ok(!tips.some((t) => t.kind === 'champion'));
  hero.hp = 10;
  // the more famous of two heroes in danger is named
  const n2 = free(spot).find((n) => !unitAt(s, n.q, n.r) && distance(n, far) <= 2);
  const star = mk(4, 0, n2.q, n2.r, 'warrior', { name: 'Bora', xp: 4, kills: 7 });
  assert.ok(threatTiles(s, 0).get(key(n2.q, n2.r)) >= 2, 'both enemies reach the second hero too');
  assert.equal(champ().unitId, star.id);
  s.units = s.units.filter((u) => u !== star);
  // nothing on the AI's turn, and no side effects
  const before = cloneState(s);
  s.current = 1;
  assert.deepEqual(adviseTurn(s, 0), []);
  s.current = 0;
  assert.deepEqual(s, before, 'advising changes nothing');

  // AI: a famous hero fears exposed tiles more than an unnamed unit, by its bounty
  const plain = { ...hero, id: 9, name: undefined, kills: 0 };
  const pHero = dangerPenalty(s, hero, far.q, far.r, 3);
  const pPlain = dangerPenalty(s, plain, far.q, far.r, 3);
  assert.ok(pPlain > 0);
  assert.equal(pHero, pPlain * (1 + bountyFor(hero) * DANGER.bounty));
  assert.equal(dangerPenalty(s, hero, far.q, far.r, 1), 0, 'one attacker is still a fair fight for melee');
  assert.equal(dangerPenalty(s, hero, spot.q, spot.r, 0), 0);
});

test('attack outlook: each target of the selected unit gets the expected result, sorted, fog-safe, no side effects', async () => {
  const { attackOutlook, attackOutlooks, outlookText } = await import('../src/game.js');
  const { OUTLOOK } = await import('../src/rules.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d = 1) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const me = mk(1, 0, spot.q, spot.r, 'warrior');
  assert.deepEqual(attackOutlooks(s, me), [], 'no enemy, nothing to show');
  assert.equal(outlookText([]), '');
  assert.deepEqual(attackOutlooks(s, null), []);
  // the kinds follow the preview exactly
  const kindOf = (a, d) => {
    const p = previewAttack(s, a, d);
    if (p.kills) return 'kill';
    if (p.dies) return 'die';
    const edge = p.damage - p.counter;
    if (edge <= -OUTLOOK.margin || a.hp - p.counter <= OUTLOOK.riskHp) return 'lose';
    if (p.counter === 0 || edge >= OUTLOOK.margin) return 'win';
    return 'even';
  };
  const [n1, n2, n3] = free(spot);
  const weak = mk(2, 1, n1.q, n1.r, 'archer', { hp: 1 });
  assert.ok(previewAttack(s, me, weak).kills);
  assert.equal(attackOutlook(s, me, weak), 'kill');
  // a full warrior against another: whatever it is, it matches the definition and isn't a kill
  const peer = mk(3, 1, n2.q, n2.r, 'warrior');
  assert.equal(attackOutlook(s, me, peer), kindOf(me, peer));
  assert.notEqual(attackOutlook(s, me, peer), 'kill');
  // a nearly dead attacker against a strong spearman falls
  const spear = mk(4, 1, n3.q, n3.r, 'spearman', { fortified: true });
  const before = JSON.stringify(s);
  me.hp = 1;
  assert.equal(attackOutlook(s, me, spear), 'die');
  assert.equal(attackOutlook(s, me, peer), previewAttack(s, me, peer).dies ? 'die' : 'lose', 'a worn unit is at risk');
  me.hp = UNIT_TYPES.warrior.hp;
  // an archer two tiles away shoots without a counter: favourable unless it kills
  const archer = mk(5, 0, spot.q, spot.r, 'archer');
  s.units = s.units.filter((u) => u.id !== me.id);
  const far = free(spot, 2)[0];
  const target = mk(6, 1, far.q, far.r, 'warrior');
  assert.equal(previewAttack(s, archer, target).counter, 0);
  assert.equal(attackOutlook(s, archer, target), 'win');
  // the list: every attack target once, best first, ties by id
  const list = attackOutlooks(s, archer);
  assert.deepEqual(list.map((o) => o.id).sort(), attackTargets(s, archer).map((t) => t.id).sort());
  const order = Object.keys(OUTLOOK.kinds);
  for (let i = 1; i < list.length; i++) {
    const a = order.indexOf(list[i - 1].kind); const b = order.indexOf(list[i].kind);
    assert.ok(a < b || (a === b && list[i - 1].id < list[i].id), JSON.stringify(list));
  }
  for (const o of list) assert.equal(o.kind, kindOf(archer, getUnit(s, o.id)));
  assert.equal(list[0].id, weak.id);
  // only what the viewer can see
  const seen = new Set([key(weak.q, weak.r)]);
  assert.deepEqual(attackOutlooks(s, archer, seen), [{ id: weak.id, kind: 'kill' }]);
  // a unit that already attacked or marched has no targets
  archer.hasAttacked = true;
  assert.deepEqual(attackOutlooks(s, archer), []);
  archer.hasAttacked = false;
  // the summary text counts kinds in badge order with plurals
  assert.equal(outlookText([{ kind: 'lose' }, { kind: 'kill' }, { kind: 'kill' }, { kind: 'even' }, { kind: 'even' }, { kind: 'die' }]),
    '2 sure kills, 2 even trades, 1 costly, 1 fatal');
  assert.equal(outlookText([{ kind: 'win' }]), '1 favourable');
  // pure: nothing in the state changed (apart from the units this test placed)
  s.units = s.units.filter((u) => u.id !== archer.id && u.id !== target.id);
  s.units.unshift(me);
  me.hp = UNIT_TYPES.warrior.hp;
  assert.equal(JSON.stringify(s), before);
  // every kind has a name and a colour
  for (const k of order) assert.ok(OUTLOOK.kinds[k].name && /^#[0-9a-f]{6}$/i.test(OUTLOOK.kinds[k].color));
  // in a real game, the outlooks of every unit agree with the previews
  const g = createGame({ seed: 7 });
  let checked = 0;
  for (let i = 0; i < 120 && g.winner === null; i++) {
    for (const u of g.units.filter((x) => x.owner === g.current)) {
      for (const o of attackOutlooks(g, u)) {
        checked++;
        const d = getUnit(g, o.id);
        const p = previewAttack(g, u, d);
        if (o.kind === 'kill') assert.ok(p.kills);
        if (o.kind === 'die') assert.ok(p.dies && !p.kills);
        if (o.kind === 'win') assert.ok(!p.kills && !p.dies && (p.counter === 0 || p.damage - p.counter >= OUTLOOK.margin));
      }
    }
    runAITurn(g);
    if (g.winner === null) endTurn(g);
  }
  assert.ok(checked > 0, 'the armies met at least once');
});

test('move exposure: visible enemies that could strike a tile next turn, damage, walls, fog, no side effects', async () => {
  const { moveExposure, exposureText } = await import('../src/game.js');
  const { EXPOSURE, VOLLEY } = await import('../src/rules.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const ring = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const me = mk(1, 0, spot.q, spot.r, 'warrior');
  const dest = ring(spot, 1)[0];
  let exp = moveExposure(s, me, dest.q, dest.r);
  assert.deepEqual(exp, { attackers: [], volleys: 0, damage: 0, fatal: false, kind: 'safe' });
  assert.equal(exposureText(exp), 'No visible enemy can strike here next turn');
  // an archer 3 tiles from the destination walks 1 and shoots 2
  const far = ring(dest, 3).find((t) => distance(t, spot) >= 3);
  const archer = mk(2, 1, far.q, far.r, 'archer');
  const before = JSON.stringify(s);
  exp = moveExposure(s, me, dest.q, dest.r);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.equal(exp.attackers.length, 1);
  assert.equal(exp.attackers[0].id, archer.id);
  const moved = { ...me, q: dest.q, r: dest.r };
  const view = { ...s, units: s.units.map((u) => (u.id === me.id ? moved : u)) };
  assert.equal(exp.attackers[0].damage, previewAttack(view, archer, moved).damage);
  assert.equal(exp.damage, exp.attackers[0].damage);
  assert.equal(exp.kind, 'exposed');
  assert.equal(exposureText(exp), `${EXPOSURE.kinds.exposed.icon} 1 enemy can strike here next turn (up to −${exp.damage} HP)`);
  // out of the archer's reach (5+ tiles away) it is safe
  const safe = Object.values(s.tiles).find((t) => reachable(s, me).has(key(t.q, t.r)) && distance(t, archer) >= 5);
  if (safe) assert.equal(moveExposure(s, me, safe.q, safe.r).kind, 'safe');
  // fog: an archer the player doesn't see doesn't count
  const visible = new Set(Object.keys(s.tiles).filter((k) => k !== key(archer.q, archer.r)));
  assert.equal(moveExposure(s, me, dest.q, dest.r, visible).kind, 'safe');
  // a worn unit could be destroyed
  me.hp = 1;
  exp = moveExposure(s, me, dest.q, dest.r);
  assert.ok(exp.fatal);
  assert.equal(exp.kind, 'deadly');
  assert.match(exposureText(exp), /could be destroyed\)$/);
  me.hp = UNIT_TYPES.warrior.hp;
  // two attackers are summed, hardest hit first
  const n = ring(dest, 2).find((t) => distance(t, spot) >= 2 && !unitAt(s, t.q, t.r));
  mk(3, 1, n.q, n.r, 'warrior');
  exp = moveExposure(s, me, dest.q, dest.r);
  assert.equal(exp.attackers.length, 2);
  assert.ok(exp.attackers[0].damage >= exp.attackers[1].damage);
  assert.equal(exp.damage, exp.attackers[0].damage + exp.attackers[1].damage);
  assert.match(exposureText(exp), /^⚠ 2 enemies can strike/);
  // staying fortified defends better than walking off (the fortification is lost by moving)
  s.units = s.units.filter((u) => u.id === me.id || u.id === archer.id);
  me.fortified = true;
  const stay = moveExposure(s, me, me.q, me.r);
  me.fortified = false;
  const loose = moveExposure(s, me, me.q, me.r);
  assert.ok(stay.damage <= loose.damage);
  // an enemy walled city next to the tile adds a volley, which alone can't destroy the unit
  s.units = [me];
  const city = s.cities.find((c) => c.id === 2) || s.cities.find((c) => c.owner === 1);
  const nextTo = ring(city, 1)[0];
  city.owner = 1;
  city.buildings = ['walls'];
  me.hp = 1;
  exp = moveExposure(s, me, nextTo.q, nextTo.r);
  assert.equal(exp.volleys, 1);
  assert.equal(exp.damage, exp.attackers.reduce((a, x) => a + x.damage, 0) + VOLLEY.damage);
  if (!exp.attackers.length) {
    assert.equal(exp.kind, 'exposed');
    assert.equal(exposureText(exp), `${EXPOSURE.kinds.exposed.icon} 1 city wall can strike here next turn (up to −${VOLLEY.damage} HP)`);
  }
  // every kind has an icon and a colour
  for (const k of Object.keys(EXPOSURE.kinds)) assert.ok(EXPOSURE.kinds[k].icon && /^#[0-9a-f]{6}$/i.test(EXPOSURE.kinds[k].color));
  // in a real game without fog, a unit's exposure where it stands agrees with the threat overlay
  const g = createGame({ seed: 3, fog: false });
  let checked = 0;
  for (let i = 0; i < 80 && g.winner === null; i++) {
    for (const u of g.units.filter((x) => x.owner === g.current)) {
      const e = moveExposure(g, u, u.q, u.r);
      assert.equal(e.attackers.length + e.volleys, threatTiles(g, u.owner).get(key(u.q, u.r)) || 0);
      if (e.attackers.length) checked++;
    }
    runAITurn(g);
    if (g.winner === null) endTurn(g);
  }
  assert.ok(checked > 0, 'some unit stood within enemy reach');
});

test('enemy reach: next-turn moves and strikes of a visible enemy, threatened units and cities, fog, no side effects', async () => {
  const { enemyReach, reachText } = await import('../src/game.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const enemy = mk(1, 1, spot.q, spot.r, 'warrior');
  enemy.movesLeft = 0; // reach uses full movement, whatever is left this turn
  enemy.hasAttacked = true;
  assert.equal(enemyReach(s, enemy, 1), null, 'not for own units');
  const before = JSON.stringify(s);
  let r = enemyReach(s, enemy, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  // moves = reachable tiles with full movement; strikes = the threat overlay of this one unit
  const ghost = { ...enemy, movesLeft: unitMove(s, enemy), hasAttacked: false };
  assert.deepEqual([...r.moves].sort(), [...reachable(s, ghost).keys()].sort());
  assert.ok(!r.moves.has(key(enemy.q, enemy.r)));
  assert.deepEqual([...r.strikes].sort(), [...threatTiles(s, 0).keys()].sort());
  for (const k of r.moves) assert.ok(r.strikes.has(k), 'a melee unit can strike every tile it can reach');
  assert.deepEqual(r.targets, []);
  assert.deepEqual(r.cities, []);
  assert.equal(reachText(s, r), `Next turn it can move to ${r.moves.size} tiles – none of your units is within its reach.`);
  // own units within reach are listed with the preview damage, a worn-down one first (could fall)
  const near = free(spot, 2)[0];
  const a = mk(2, 0, near.q, near.r, 'warrior');
  r = enemyReach(s, enemy, 0); // the warrior's zone of control may shorten the enemy's walk
  const farTile = free(spot, 3).find((t) => r.strikes.has(key(t.q, t.r)));
  const b = mk(3, 0, farTile.q, farTile.r, 'archer', { hp: 1 });
  const outside = free(spot, 6)[0];
  mk(4, 0, outside.q, outside.r, 'warrior');
  r = enemyReach(s, enemy, 0);
  assert.deepEqual(r.targets.map((t) => t.id), [b.id, a.id]);
  assert.ok(r.targets[0].fatal);
  assert.equal(r.targets[1].damage, previewAttack(s, { ...ghost }, a).damage);
  assert.equal(r.targets[1].fatal, r.targets[1].damage >= a.hp);
  assert.match(reachText(s, r), new RegExp(`strike 2 of your units: Archer −${r.targets[0].damage} HP \\(could fall\\), Warrior −${r.targets[1].damage} HP`));
  // an empty own city within its moves can be walked into
  const city = s.cities.find((c) => c.id === 4);
  city.owner = 0;
  enemy.q = free(city, 2)[0].q; enemy.r = free(city, 2)[0].r;
  s.units = [enemy];
  r = enemyReach(s, enemy, 0);
  assert.ok(r.moves.has(key(city.q, city.r)));
  assert.deepEqual(r.cities, [city.id]);
  assert.match(reachText(s, r), new RegExp(`; it could walk into ${city.name}\\.$`));
  // a garrison blocks the city: no walk-in, but the garrison is a target
  const g = mk(5, 0, city.q, city.r, 'spearman');
  r = enemyReach(s, enemy, 0);
  assert.deepEqual(r.cities, []);
  assert.deepEqual(r.targets.map((t) => t.id), [g.id]);
  // fog: an enemy the viewer can't see has no reach; unexplored tiles are left out
  const seen = new Set(Object.keys(s.tiles).filter((k) => k !== key(enemy.q, enemy.r)));
  assert.equal(enemyReach(s, enemy, 0, seen), null);
  s.units = [enemy];
  const explored = new Set([key(enemy.q, enemy.r), key(city.q, city.r)]);
  r = enemyReach(s, enemy, 0, null, explored);
  assert.deepEqual([...r.moves], [key(city.q, city.r)]);
  assert.ok([...r.strikes].every((k) => explored.has(k)));
  // through a real fogged game: the reach of every visible enemy lies within the player's threat overlay
  const game = createGame({ seed: 5 });
  let checked = 0;
  for (let i = 0; i < 60 && game.winner === null; i++) {
    const vis = visibleTiles(game, 0);
    const exp = exploredTiles(game, 0);
    const threat = threatTiles(game, 0);
    for (const e of game.units.filter((u) => u.owner === 1)) {
      const er = enemyReach(game, e, 0, vis, exp);
      if (!vis.has(key(e.q, e.r))) { assert.equal(er, null); continue; }
      checked++;
      for (const k of er.strikes) assert.ok(threat.has(k));
      for (const k of er.moves) assert.ok(exp.has(k));
      for (const t of er.targets) assert.equal(getUnit(game, t.id).owner, 0);
    }
    runAITurn(game);
    if (game.winner === null) endTurn(game);
  }
  assert.ok(checked > 0, 'some enemy was seen');
});

test('healing forecast: HP change at the end of the turn and turns to full where the unit rests; moves, cities, frost, medic', async () => {
  const { turnHeal, healAt, healForecast, healText } = await import('../src/game.js');
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  const tiles = Object.values(s.tiles).filter((t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r));
  const capital = s.cities.find((c) => c.owner === 0 && c.capital) || s.cities.find((c) => c.owner === 0);
  const home = tiles.filter((t) => territoryOwner(s, t.q, t.r) === 0 && distance(t, capital) >= 2);
  const outside = tiles.filter((t) => territoryOwner(s, t.q, t.r) === undefined);
  const inCity = spawnUnit(s, 'warrior', 0, capital.q, capital.r);
  const rest = spawnUnit(s, 'warrior', 0, home[0].q, home[0].r);
  const walked = spawnUnit(s, 'warrior', 0, home.find((t) => distance(t, home[0]) >= 3).q, home.find((t) => distance(t, home[0]) >= 3).r);
  const wild = spawnUnit(s, 'warrior', 0, outside[0].q, outside[0].r);
  for (const u of s.units) { u.hp = 2; u.moved = false; }
  walked.moved = true;
  const before = JSON.stringify(s);
  const fc = healForecast(s, inCity);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.deepEqual(fc, { now: cityHeal(capital), turns: Math.ceil(8 / cityHeal(capital)), hp: 2 + cityHeal(capital), max: 10, reason: null });
  assert.deepEqual(healForecast(s, rest), { now: 2, turns: 4, hp: 4, max: 10, reason: null });
  assert.deepEqual(healForecast(s, walked), { now: 0, turns: 5, hp: 2, max: 10, reason: 'moved' }, 'no healing this turn, then +2 a turn');
  assert.deepEqual(healForecast(s, wild), { now: 1, turns: 8, hp: 3, max: 10, reason: null });
  assert.equal(healText(healForecast(s, rest)), '✚ +2 HP at the end of the turn · fully healed in 4 turns if it rests here');
  assert.match(healText(healForecast(s, walked)), /^✚ no healing this turn \(it moved; an own city heals even after a move\)/);
  // the forecast agrees with what really happens turn by turn
  const expect = Object.fromEntries(s.units.map((u) => [u.id, healForecast(s, u)]));
  for (let i = 1; i <= 8; i++) {
    endTurn(s); endTurn(s);
    for (const u of s.units) {
      if (i === 1) assert.equal(u.hp, expect[u.id].hp, `hp after the first turn (${u.id})`);
      if (i === expect[u.id].turns) assert.equal(u.hp, 10, `full exactly after ${i} turns (${u.id})`);
      if (i < expect[u.id].turns) assert.ok(u.hp < 10, `not full before (${u.id})`);
    }
  }
  assert.equal(healText(healForecast(s, rest)), '', 'healthy: nothing to say');
  assert.equal(healForecast(s, rest).turns, 0);
  // a medic next to it adds +1; one turn to full gets its own wording
  rest.hp = 7; rest.moved = false;
  const medic = spawnUnit(s, 'warrior', 0, ...(() => { const n = home.find((t) => distance(t, rest) === 1 && !unitAt(s, t.q, t.r)); return [n.q, n.r]; })());
  medic.perks = ['medic'];
  assert.equal(healForecast(s, rest).now, 3);
  assert.equal(healText(healForecast(s, rest)), '✚ +3 HP at the end of the turn · fully healed after this turn');
  assert.equal(turnHeal(s, rest).heal, 3);
  // healAt: walking into the own city still heals there, walking to a plain tile doesn't; staying is turnHeal
  assert.equal(healAt(s, rest, capital.q, capital.r).heal, cityHeal(capital) + 0, 'the medic is too far from the city');
  const plain = home.find((t) => !unitAt(s, t.q, t.r) && distance(t, medic) >= 2);
  assert.equal(healAt(s, rest, plain.q, plain.r).heal, 0);
  assert.deepEqual(healAt(s, rest, rest.q, rest.r), turnHeal(s, rest));
  // winter outside home: frost instead of healing, a winter camp only stops the frost
  const w = createGame({ seed: 1, fog: false, happenings: false });
  w.units = [];
  const cold = spawnUnit(w, 'warrior', 0, outside[1].q, outside[1].r);
  cold.hp = 5; cold.moved = false;
  w.turn = 10; // first round of winter
  let f = healForecast(w, cold);
  assert.equal(f.now, -1);
  assert.equal(f.reason, 'frost');
  assert.equal(healText(f).startsWith('✚ −1 HP at the end of the turn'), true);
  assert.equal(f.turns, 11, 'three winter turns down to 2 HP, then +1 a turn from spring');
  assert.equal(healForecast(w, cold, 6).turns, null, 'beyond the look-ahead');
  assert.equal(healText(healForecast(w, cold, 6)), '✚ −1 HP at the end of the turn');
  cold.fortified = true;
  f = healForecast(w, cold);
  assert.equal(f.now, 0);
  assert.equal(healText(f), '✚ no healing in the winter outside your territory · fully healed in 8 turns if it rests here');
  // in the last round of autumn the first turn still heals, then winter stops it
  w.turn = 9; cold.fortified = false;
  f = healForecast(w, cold);
  assert.equal(f.now, 1);
  assert.equal(f.turns, 11, '6, then winter 5-4-3, then +1 a turn');
});

test('rest spot: the tile in reach where a wounded unit heals fully soonest, only when it beats staying; safe, fog, advisor', async () => {
  const { restSpot, restText, healForecast, moveExposure } = await import('../src/game.js');
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  const capital = s.cities.find((c) => c.owner === 0 && c.capital);
  const free = (t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r);
  const next = Object.values(s.tiles).find((t) => distance(t, capital) === 1 && free(t));
  const u = spawnUnit(s, 'warrior', 0, next.q, next.r);
  u.hp = 3; u.moved = false; u.movesLeft = unitMove(s, u); u.hasAttacked = false;
  const before = JSON.stringify(s);
  const spot = restSpot(s, u);
  assert.equal(JSON.stringify(s), before, 'pure');
  // next to the capital: +2 a turn in the own territory (4 turns), the capital heals more even after the move
  assert.equal(cityHeal(capital), 3);
  assert.deepEqual(spot, { q: capital.q, r: capital.r, turns: 3, now: 3, stayTurns: 4, stayNow: 2, kind: 'safe', damage: 0, cityId: capital.id });
  assert.equal(restText(s, spot), `✚ Better rest in reach: ${capital.name} – fully healed in 3 turns (4 turns if it stays here)`);
  // the forecast from the capital after the move agrees
  const there = { ...u, q: capital.q, r: capital.r, moved: true };
  assert.equal(healForecast({ ...s, units: [there] }, there).turns, spot.turns);
  // no suggestion: healthy, no moves left, not its turn, a garrison stands in the city
  u.hp = 10; assert.equal(restSpot(s, u), null, 'healthy');
  u.hp = 3; u.movesLeft = 0; assert.equal(restSpot(s, u), null, 'no moves');
  u.movesLeft = unitMove(s, u);
  s.current = 1; assert.equal(restSpot(s, u), null, 'not its turn'); s.current = 0;
  const guard = spawnUnit(s, 'warrior', 0, capital.q, capital.r);
  assert.equal(restSpot(s, u), null, 'the capital is taken, nothing else beats +2 at home');
  s.units = s.units.filter((x) => x !== guard);
  // at 8/10 both heal it fully after this turn – no gain, no suggestion
  u.hp = 8;
  assert.equal(restSpot(s, u), null, 'as good as staying');
  // wording of the other cases on built spots
  assert.equal(restText(s, { ...spot, turns: 1, now: 2, stayTurns: 1, stayNow: 1 }),
    `✚ Better rest in reach: ${capital.name} – fully healed after this turn (+2 HP this turn instead of +1 HP)`);
  assert.equal(restText(s, { ...spot, cityId: null, turns: null, now: 0, stayTurns: null, stayNow: -1 }),
    '✚ Better rest in reach: the marked tile – +0 HP at the end of the turn (−1 HP if it stays here)');
  assert.equal(restText(s, { ...spot, stayTurns: null, kind: 'exposed', damage: 4 }),
    `✚ Better rest in reach: ${capital.name} – fully healed in 3 turns (not soon if it stays here); enemies could strike there (up to −4 HP)`);
  assert.equal(restText(s, null), '');
  u.hp = 3;
  // out in the wild far from cities: moving into the own territory loses this turn's healing but +2 after that
  let w = null;
  for (const t of Object.values(s.tiles)) {
    if (!free(t) || territoryOwner(s, t.q, t.r) !== undefined || s.cities.some((c) => distance(c, t) < 4)) continue;
    w = spawnUnit(s, 'warrior', 0, t.q, t.r);
    w.hp = 2; w.moved = false; w.movesLeft = unitMove(s, w); w.hasAttacked = false;
    if ([...reachable(s, w).keys()].some((k) => territoryOwner(s, ...k.split(',').map(Number)) === 0)) break;
    s.units = s.units.filter((x) => x !== w);
    w = null;
  }
  const ws = restSpot(s, w);
  assert.ok(ws, 'a spot in the territory');
  assert.equal(territoryOwner(s, ws.q, ws.r), 0);
  assert.equal(ws.now, 0);
  assert.equal(ws.stayTurns, 8, '+1 a turn in the wild');
  assert.equal(ws.turns, 5, 'nothing this turn, then +2 a turn');
  assert.equal(ws.cityId, null);
  assert.match(restText(s, ws), /^✚ Better rest in reach: the marked tile – fully healed in 5 turns \(8 turns if it stays here\)$/);
  // fog: an unexplored tile is never suggested
  const explored = new Set(Object.values(s.tiles).map((t) => key(t.q, t.r)));
  explored.delete(key(ws.q, ws.r));
  const fogged = restSpot(s, w, null, explored);
  assert.ok(!fogged || key(fogged.q, fogged.r) !== key(ws.q, ws.r));
  s.units = s.units.filter((x) => x !== w);
  // a tile where the visible enemies could destroy it is left out, an exposed one carries the risk
  u.hp = 1;
  const far = Object.values(s.tiles).filter((t) => free(t) && distance(t, capital) === 2 && distance(t, u) >= 2);
  const foe = spawnUnit(s, 'horseman', 1, far[0].q, far[0].r);
  const danger = restSpot(s, u);
  assert.equal(moveExposure(s, u, capital.q, capital.r).kind, 'deadly', 'the horseman would kill it even in the capital');
  // …but the enemy strikes after the city healed it: deadly only when the hits reach the healed HP
  const hit = moveExposure(s, u, capital.q, capital.r).damage;
  if (hit >= 1 + cityHeal(capital)) assert.ok(!danger || danger.q !== capital.q || danger.r !== capital.r, 'never a deadly tile');
  else assert.deepEqual([danger.q, danger.r, danger.kind], [capital.q, capital.r, 'exposed']);
  if (danger) assert.ok(danger.kind !== 'deadly' && danger.damage < 1 + danger.now);
  if (danger && danger.kind === 'exposed') assert.match(restText(s, danger), /; enemies could strike there \(up to −\d+ HP\)$/);
  // two horsemen: the capital (and everything they reach) is deadly even after healing
  const foe2 = spawnUnit(s, 'horseman', 1, far[1].q, far[1].r);
  const both = moveExposure(s, u, capital.q, capital.r);
  if (both.attackers.reduce((n, a) => n + a.damage, 0) >= 1 + cityHeal(capital)) {
    const d2 = restSpot(s, u);
    assert.ok(!d2 || d2.q !== capital.q || d2.r !== capital.r);
  }
  s.units = s.units.filter((x) => x !== foe2);
  // the enemy can't be seen: the tile counts as safe
  const hidden = new Set([...explored].filter((k) => k !== key(foe.q, foe.r)));
  const blind = restSpot(s, u, hidden, explored);
  assert.ok(blind && blind.kind === 'safe');
  s.units = s.units.filter((x) => x !== foe);
  // advisor: a badly wounded unit in enemy reach is told to rest in the city that heals it soonest
  u.hp = 3;
  const enemy = spawnUnit(s, 'archer', 1, far[0].q, far[0].r);
  const tips = adviseTurn(s, 0);
  const tip = tips.find((t) => t.kind === 'wounded');
  assert.ok(threatTiles(s, 0).has(key(u.q, u.r)), 'the archer can strike it');
  assert.ok(tip, 'wounded hint');
  const sp = restSpot(s, u, visibleTiles(s, 0), exploredTiles(s, 0));
  assert.equal(sp.cityId, capital.id);
  assert.equal(tip.text, `${unitTitle(u)} is badly wounded (3/10 HP) and within enemy reach – pull it back to rest in ${capital.name} (fully healed in ${sp.turns} turns).`);
  s.units = s.units.filter((x) => x !== enemy);
  // through an AI game every suggestion is a free, reachable, non-deadly tile that heals sooner
  const g = createGame({ seed: 5, fog: true, happenings: false });
  let seen = 0;
  for (let i = 0; i < 80 && g.winner === null; i++) {
    for (const x of g.units.filter((v) => v.owner === g.current)) {
      const sp = restSpot(g, x, visibleTiles(g, g.current), exploredTiles(g, g.current));
      if (!sp) continue;
      assert.ok(reachable(g, x).has(key(sp.q, sp.r)) && !unitAt(g, sp.q, sp.r));
      assert.notEqual(sp.kind, 'deadly');
      assert.ok((sp.turns ?? Infinity) <= (sp.stayTurns ?? Infinity));
      seen++;
    }
    runAITurn(g); endTurn(g);
  }
  assert.ok(seen > 0, 'some wounded unit had a better rest spot');
});

test('AI healing retreat: restHp over the next turns; a wounded AI unit falls back where it heals, out of the frost', async () => {
  const { restHp, turnHeal } = await import('../src/game.js');
  const { retreatScore, retreatTile, HEAL_RETREAT } = await import('../src/ai.js');
  const s = createGame({ seed: 1, fog: false, happenings: false });
  s.units = [];
  s.current = 1;
  const capital = s.cities.find((c) => c.owner === 1 && c.capital);
  const free = (t) => TERRAIN[t.terrain].passable && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r);
  const home = Object.values(s.tiles).find((t) => free(t) && territoryOwner(s, t.q, t.r) === 1 && distance(t, capital) === 2);
  const u = spawnUnit(s, 'warrior', 1, home.q, home.r);
  u.hp = 2; u.moved = false;
  const before = JSON.stringify(s);
  // staying at home: +2, +2; moving to the capital: +3, +3; moving to a home tile: 0, +2; to the wild: 0, +1
  assert.equal(restHp(s, u, u.q, u.r, 2), 6);
  assert.equal(restHp(s, u, capital.q, capital.r, 2), 2 + 2 * cityHeal(capital));
  const other = Object.values(s.tiles).find((t) => free(t) && territoryOwner(s, t.q, t.r) === 1 && (t.q !== u.q || t.r !== u.r));
  assert.equal(restHp(s, u, other.q, other.r, 2), 4);
  const wild = Object.values(s.tiles).find((t) => free(t) && territoryOwner(s, t.q, t.r) === undefined && t.terrain === other.terrain);
  assert.equal(restHp(s, u, wild.q, wild.r, 2), 3);
  assert.equal(restHp(s, u, u.q, u.r, 0), 2);
  assert.equal(restHp(s, { ...u, hp: 9 }, u.q, u.r, 3), 10, 'never above full');
  assert.equal(restHp(s, u, u.q, u.r, 1), turnHeal(s, u).hp, 'one turn of staying = turnHeal');
  assert.equal(JSON.stringify(s), before, 'pure');
  // the retreat score: same terrain and distance from enemies, the home tile wins by its extra healing
  const diff = retreatScore(s, u, other.q, other.r, []) - retreatScore(s, u, wild.q, wild.r, []);
  assert.equal(diff, (4 - 3) * HEAL_RETREAT.weight);
  // in winter the wild freezes it: −1 a turn instead of healing
  s.turn = 10;
  assert.equal(restHp(s, u, wild.q, wild.r, 2), 1, 'frost twice, never below 1');
  assert.equal(retreatScore(s, u, other.q, other.r, []) - retreatScore(s, u, wild.q, wild.r, []), (4 - 1) * HEAL_RETREAT.weight);
  s.turn = 1;
  // retreatTile picks the best scoring tile it can reach, never a foreign city
  u.movesLeft = unitMove(s, u);
  const know = { sees: () => true, knows: () => true, all: true };
  const pick = retreatTile(s, u, know);
  const scores = [...reachable(s, u).keys()].filter((k) => { const c = cityAt(s, ...k.split(',').map(Number)); return !c || c.owner === 1; })
    .map((k) => retreatScore(s, u, ...k.split(',').map(Number), []));
  assert.equal(retreatScore(s, u, ...pick.split(',').map(Number), []), Math.max(...scores));
});

// A city with plains all around it (rivers off) for the encirclement tests; `owner` holds it, nobody else is around.
function siegeSetup(owner = 1) {
  const s = createGame({ seed: 3, fog: false, happenings: false, seasons: false });
  s.units = [];
  // a city away from the map edge (the second ring of tiles exists too) with no other city next to it
  const city = s.cities.find((c) => !c.capital && neighbors(c.q, c.r).every((n) => !cityAt(s, n.q, n.r)
    && neighbors(n.q, n.r).every((m) => tileAt(s, m.q, m.r))));
  assert.ok(city, 'a city for the siege tests');
  city.owner = owner;
  for (const n of neighbors(city.q, city.r)) tileAt(s, n.q, n.r).terrain = 'plains';
  for (const t of Object.values(s.tiles)) delete t.rivers;
  const ring = neighbors(city.q, city.r);
  return { s, city, ring };
}

test('encirclement: three enemies around a city close it; gaps, an own unit outside, no income, no healing', () => {
  const { s, city, ring } = siegeSetup(1);
  const at = (i, owner = 0, type = 'warrior') => spawnUnit(s, type, owner, ring[i].q, ring[i].r);
  assert.equal(cityEncircled(s, city), false);
  assert.equal(siegeText(s, city), '');
  const income = cityIncome(city, s);
  assert.ok(income > 0);
  // two enemies on opposite sides cover every tile around, but the ring needs three
  at(0); at(3);
  assert.equal(cityEncircled(s, city), false);
  assert.deepEqual(siegeGaps(s, city), { gaps: [], need: 1, encircled: false });
  s.units = [];
  // three in a row leave the far tile open
  at(0); at(1); at(2);
  assert.equal(cityEncircled(s, city), false);
  assert.deepEqual(siegeGaps(s, city).gaps.map((g) => key(g.q, g.r)), [key(ring[4].q, ring[4].r)]);
  assert.equal(siegeGaps(s, city).need, 0);
  s.units = [];
  // every other tile: closed
  const a = at(0); at(2); at(4);
  assert.equal(cityEncircled(s, city), true);
  assert.deepEqual(encirclers(s, city).map((u) => u.id), s.units.map((u) => u.id).sort((x, y) => x - y));
  assert.deepEqual(siegeGaps(s, city), { gaps: [], need: 0, encircled: true });
  // no gold: the city pays nothing, the ledger counts it as lost
  assert.equal(cityIncome(city, s), 0);
  assert.equal(cityInfo(s, city).income, 0);
  assert.deepEqual(cityLostIncome(s, city), [{ kind: 'siege', gold: income }]);
  assert.equal(lostText(cityLostIncome(s, city)[0]), `⛓ encircled: −${income}`);
  assert.equal(incomeLedger(s, 1).lost, income);
  assert.equal(incomeOf(s, 1), incomeLedger(s, 1).total);
  // the garrison doesn't heal; the forecast says why
  const g = spawnUnit(s, 'warrior', 1, city.q, city.r);
  g.hp = 4; g.moved = false;
  assert.equal(cityEncircled(s, city), true, 'a garrison inside doesn\'t open the ring');
  assert.equal(turnHealS(s, g).heal, 0);
  const f = healForecastS(s, g);
  assert.equal(f.reason, 'siege');
  assert.equal(f.turns, null);
  assert.match(healTextS(f), /no healing: the city is encircled/);
  const sally = ' · a sortie hits the ring with +25 % attack'; // the garrison inside can break out (see the sortie test)
  assert.equal(siegeText(s, city), `Encircled: no income, the garrison can't heal · nothing left to starve${sally}`);
  city.size = 2;
  assert.equal(siegeText(s, city), `Encircled: no income, the garrison can't heal · starves in ${SIEGE.starve} turns (−1 size)${sally}`);
  city.siege = SIEGE.starve - 1;
  assert.equal(starveIn(city), 1);
  assert.match(siegeText(s, city), /starves in 1 turn \(/);
  delete city.siege;
  // an own unit on any tile around the city keeps a gate open
  const out = at(1, 1);
  assert.equal(cityEncircled(s, city), false);
  assert.deepEqual(siegeGaps(s, city).gaps.map((x) => key(x.q, x.r)), [key(ring[1].q, ring[1].r)]);
  assert.ok(turnHealS(s, g).heal > 0);
  assert.equal(cityIncome(city, s), cityIncomeParts(city, s).reduce((t, p) => t + p.gold, 0));
  s.units = s.units.filter((u) => u.id !== out.id);
  // an enemy that moves off breaks it too
  a.q = ring[0].q + (ring[0].q - city.q); a.r = ring[0].r + (ring[0].r - city.r);
  assert.equal(cityEncircled(s, city), false);
  // water and mountains around a city need no besieger: two impassable tiles, the rest held by three units
  a.q = ring[0].q; a.r = ring[0].r;
  tileAt(s, ring[1].q, ring[1].r).terrain = 'water';
  assert.equal(cityEncircled(s, city), true);
  // neutral cities are never encircled
  city.owner = null;
  assert.equal(cityEncircled(s, city), false);
  assert.deepEqual(siegeGaps(s, city), { gaps: [], need: 0, encircled: false });
});

test('encirclement: the city starves a size every few of its owner\'s turns, events replay, the ring breaks, capture, saves', () => {
  const { s, city, ring } = siegeSetup(1);
  city.size = 3;
  for (const i of [0, 2, 4]) spawnUnit(s, 'warrior', 0, ring[i].q, ring[i].r);
  const before = cloneState(s);
  const all = [];
  const gold = [];
  // player 0 ends its turn → player 1's turn starts and counts the ring
  for (let i = 1; i <= SIEGE.starve; i++) {
    s.current = 0;
    const g1 = s.gold[1];
    endTurn(s);
    gold.push(s.gold[1] - g1);
    all.push(...drainEvents(s));
    if (i < SIEGE.starve) {
      assert.equal(siegeTurns(city), i);
      assert.equal(citySize(city), 3);
    }
  }
  assert.equal(citySize(city), 2, 'starved a size');
  assert.equal(city.siege, undefined, 'the count starts anew');
  assert.equal(city.growth, 0);
  assert.deepEqual(gold, gold.map(() => incomeOf(s, 1)), 'the encircled city adds nothing');
  const sieges = all.filter((e) => e.type === 'siege');
  assert.deepEqual(sieges.map((e) => e.siege), [1, 2, 0]);
  assert.deepEqual(sieges[2], { type: 'siege', cityId: city.id, player: 1, siege: 0, starved: true, size: 2 });
  const log = s.log.map((l) => l.msg).join('|');
  assert.match(log, new RegExp(`${city.name} is encircled – no gold, no healing`));
  assert.match(log, new RegExp(`${city.name} starves in the ring \\(size 2\\)`));
  // replaying the events gives the same city
  const copy = cloneState(before);
  for (const e of all) applyEvent(copy, e);
  const cc = copy.cities.find((c) => c.id === city.id);
  assert.equal(cc.size, 2);
  assert.equal(cc.siege, undefined);
  applyEvent(copy, sieges[0]);
  assert.equal(cc.siege, 1);
  assert.deepEqual(eventTiles(s, sieges[2]), [{ q: city.q, r: city.r }]);
  assert.deepEqual(eventTiles(s, sieges[0]), []);
  assert.equal(soundFor(sieges[2], 1), 'bane');
  assert.equal(soundFor(sieges[2], 0), 'boon');
  assert.equal(soundFor(sieges[0], 1), 'bane');
  assert.equal(soundFor({ type: 'siege', player: 1, siege: 0, lifted: true }, 1), 'boon');
  assert.equal(soundFor({ type: 'siege', player: 1, siege: 0, lifted: true }, 0), 'bane');
  // the next round counts again; a valid save in the middle of it
  s.current = 0; endTurn(s);
  assert.equal(siegeTurns(city), 1);
  assert.equal(stateProblem(s), null);
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.state.cities.find((c) => c.id === city.id).siege, 1);
  // starvation stops at size 1
  city.size = 1; city.siege = SIEGE.starve - 1;
  drainEvents(s);
  s.current = 0; endTurn(s);
  assert.equal(citySize(city), 1);
  assert.equal(city.siege, undefined);
  assert.equal(drainEvents(s).find((e) => e.type === 'siege').starved, undefined);
  // the ring breaks: the count is forgotten with a log line and an event
  s.current = 0; endTurn(s);
  assert.equal(siegeTurns(city), 1);
  s.units.shift();
  drainEvents(s);
  s.current = 0; endTurn(s);
  assert.equal(city.siege, undefined);
  assert.deepEqual(drainEvents(s).filter((e) => e.type === 'siege'), [{ type: 'siege', cityId: city.id, player: 1, siege: 0, lifted: true }]);
  assert.match(s.log.map((l) => l.msg).join('|'), new RegExp(`the ring around ${city.name} is broken`));
  assert.deepEqual(starveCities(s, 1), [], 'nothing to do without a ring');
  // only the owner's cities count, and nothing after the game
  s.units = [];
  for (const i of [0, 2, 4]) spawnUnit(s, 'warrior', 0, ring[i].q, ring[i].r);
  starveCities(s, 0);
  assert.equal(siegeTurns(city), 0);
  const over = cloneState(s); over.winner = 0;
  starveCities(over, 1);
  assert.equal(siegeTurns(over.cities.find((c) => c.id === city.id)), 0);
  // capturing the city drops the count (also in the replay)
  city.siege = 2;
  const taker = s.units[0];
  s.current = 0; taker.movesLeft = 1; taker.hasAttacked = false;
  const pre = cloneState(s);
  assert.ok(moveUnit(s, taker.id, city.q, city.r));
  assert.equal(city.owner, 0);
  assert.equal(city.siege, undefined);
  for (const e of drainEvents(s)) applyEvent(pre, e);
  assert.equal(pre.cities.find((c) => c.id === city.id).siege, undefined);
  // validation and migration
  const bad = cloneState(s); bad.cities.find((c) => c.id === city.id).siege = SIEGE.starve;
  assert.match(stateProblem(bad), /bad siege/);
  const bad2 = cloneState(s); bad2.cities.find((c) => c.owner === null).siege = 1;
  assert.match(stateProblem(bad2), /bad siege/);
  const old = cloneState(s); old.version = 38;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('encirclement: the advisor tells how to break the ring around an own city', () => {
  const { s, city, ring } = siegeSetup(0);
  s.current = 0;
  const foes = [0, 2, 4].map((i) => spawnUnit(s, 'warrior', 1, ring[i].q, ring[i].r));
  foes[1].hp = 2;
  city.size = 2;
  // a strong unit next to the weak besieger can destroy it
  const far = { q: ring[2].q + (ring[2].q - city.q), r: ring[2].r + (ring[2].r - city.r) };
  assert.ok(tileAt(s, far.q, far.r));
  tileAt(s, far.q, far.r).terrain = 'plains';
  const h = spawnUnit(s, 'horseman', 0, far.q, far.r);
  h.movesLeft = unitMove(s, h); h.hasAttacked = false;
  let tip = adviseTurn(s, 0).find((t) => t.kind === 'siege');
  assert.ok(tip, 'a siege hint');
  assert.equal(tip.unitId, h.id);
  assert.equal(tip.icon, '⛓');
  assert.equal(tip.text, `${city.name} is encircled – no gold, no healing, it starves in ${SIEGE.starve} turns. Break the ring: Horseman can destroy the Warrior.`);
  // no striker that survives, but a unit that can walk onto a free tile next to the city
  h.hasAttacked = true;
  tip = adviseTurn(s, 0).find((t) => t.kind === 'siege');
  assert.equal(tip.unitId, h.id);
  assert.match(tip.text, /Break the ring: move Horseman onto a free tile next to the city\.$/);
  // nobody can help: the hint just points at the city
  s.units = s.units.filter((u) => u.id !== h.id);
  tip = adviseTurn(s, 0).find((t) => t.kind === 'siege');
  assert.equal(tip.cityId, city.id);
  assert.equal(tip.unitId, undefined);
  assert.match(tip.text, /starves in 3 turns\.$/);
  // it is the first hint after an unguarded city
  assert.equal(adviseTurn(s, 0)[0].kind, 'undefended');
  assert.equal(adviseTurn(s, 0)[1].kind, 'siege');
  // no ring – no hint
  s.units.pop();
  assert.equal(adviseTurn(s, 0).find((t) => t.kind === 'siege'), undefined);
});

test('AI sieges: melee units head for the gate that closes the ring around a garrisoned city and hold it', () => {
  const { s, city, ring } = siegeSetup(0);
  const know = { sees: () => true, knows: () => true, all: true };
  const garrison = spawnUnit(s, 'warrior', 0, city.q, city.r);
  s.current = 1;
  const a = spawnUnit(s, 'warrior', 1, ring[0].q, ring[0].r);
  spawnUnit(s, 'warrior', 1, ring[1].q, ring[1].r);
  // with two side by side at the gates, only the two tiles across close the ring
  const before = JSON.stringify(s);
  assert.deepEqual(gateSpots(s, city, 1).map((t) => key(t.q, t.r)), [3, 4].map((i) => key(ring[i].q, ring[i].r)));
  assert.equal(JSON.stringify(s), before, 'pure');
  // a unit next to the city holds its tile
  assert.deepEqual(siegeGoals(s, a, know), [{ q: a.q, r: a.r, w: SIEGE_GOAL, bonus: SIEGE_BONUS, siege: true }]);
  // a horseman behind the gates can step onto ring[2] or ring[3]: it takes the one that closes the ring
  const behind = { q: ring[2].q + ring[3].q - city.q, r: ring[2].r + ring[3].r - city.r };
  tileAt(s, behind.q, behind.r).terrain = 'plains';
  const h = spawnUnit(s, 'horseman', 1, behind.q, behind.r);
  h.movesLeft = unitMove(s, h); h.hasAttacked = false;
  assert.deepEqual(siegeGoals(s, h, know).map((g) => key(g.q, g.r)), [3, 4].map((i) => key(ring[i].q, ring[i].r)));
  moveTowardsGoal(s, h, new Map());
  assert.equal(key(h.q, h.r), key(ring[3].q, ring[3].r));
  assert.ok(cityEncircled(s, city), 'the ring is closed');
  assert.deepEqual(siegeGoals(s, a, know), [], 'an encircled city needs no more besiegers');
  // no siege goals for archers, far units, empty, unseen or neutral cities
  s.units = s.units.filter((u) => u.id !== h.id);
  const archer = spawnUnit(s, 'archer', 1, behind.q, behind.r);
  assert.deepEqual(siegeGoals(s, archer, know), []);
  const far = { ...a, q: city.q + SIEGE_DETOUR + 1, r: city.r };
  assert.deepEqual(siegeGoals(s, far, know), []);
  assert.deepEqual(siegeGoals(s, a, { ...know, sees: () => false }), [], 'a garrison in the fog is unknown');
  s.units = s.units.filter((u) => u.id !== garrison.id);
  assert.deepEqual(siegeGoals(s, a, know), [], 'an empty city is simply taken');
  city.owner = null;
  assert.deepEqual(siegeGoals(s, a, know), []);
});

test('sortie: a garrison striking the ring from its encircled city gets +25 %, only then; preview, attack, texts, advisor, AI', () => {
  const { s, city, ring } = siegeSetup(0);
  s.current = 0;
  const foes = [0, 2, 4].map((i) => spawnUnit(s, 'warrior', 1, ring[i].q, ring[i].r));
  const g = spawnUnit(s, 'warrior', 0, city.q, city.r);
  g.movesLeft = unitMove(s, g); g.hasAttacked = false;
  assert.ok(cityEncircled(s, city));
  assert.equal(SIEGE.sortie, 0.25);
  assert.equal(sortieBonus(s, g, foes[0]), SIEGE.sortie);
  const p = previewAttack(s, g, foes[0]);
  assert.equal(p.sortie, SIEGE.sortie);
  // the same strike without the bonus deals less
  SIEGE.sortie = 0;
  const plain = previewAttack(s, g, foes[0]);
  SIEGE.sortie = 0.25;
  assert.equal(plain.sortie, 0);
  assert.ok(p.damage > plain.damage, `${p.damage} > ${plain.damage}`);
  assert.equal(p.flank, plain.flank);
  // the attack deals what the preview says
  const hp = foes[0].hp;
  assert.ok(attack(s, g.id, foes[0].id));
  assert.equal(foes[0].hp, Math.max(0, hp - p.damage));
  // the siege text mentions it only with a garrison inside
  assert.match(siegeText(s, city), / · a sortie hits the ring with \+25 % attack$/);
  // not from outside the city, not against a unit that isn't part of the ring, not when the ring is open
  const outside = spawnUnit(s, 'warrior', 1, city.q + 5, city.r);
  const a = spawnUnit(s, 'archer', 0, city.q, city.r);
  s.units = s.units.filter((u) => u.id !== g.id); // the archer is now the garrison
  assert.equal(sortieBonus(s, a, outside), 0, 'a unit far away is not part of the ring');
  assert.equal(sortieBonus(s, a, foes[1]), SIEGE.sortie, 'an archer inside counts too');
  const far = { q: ring[1].q + ring[1].q - city.q, r: ring[1].r + ring[1].r - city.r };
  const helper = spawnUnit(s, 'warrior', 0, far.q, far.r);
  assert.equal(sortieBonus(s, helper, foes[1]), 0, 'only from inside the city');
  assert.equal(previewAttack(s, helper, foes[1]).sortie, 0);
  helper.q = ring[1].q; helper.r = ring[1].r; // an own unit at a gate opens the ring
  assert.equal(cityEncircled(s, city), false);
  assert.equal(sortieBonus(s, a, foes[1]), 0);
  assert.equal(siegeText(s, city), '');
  s.units = s.units.filter((u) => u.id !== helper.id && u.id !== outside.id);
  assert.ok(cityEncircled(s, city));
  // an enemy unit inside a city doesn't sortie from it
  const theirs = { ...a, owner: 1 };
  assert.equal(sortieBonus(s, theirs, foes[1]), 0);
  // the advisor names the sortie when the garrison is the one that can break the ring
  a.movesLeft = unitMove(s, a); a.hasAttacked = false;
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'siege');
  assert.equal(tip.unitId, a.id);
  assert.match(tip.text, /Break the ring: Archer can (strike|destroy) the Warrior in a sortie \(\+25 %\)\.$/);
  // the AI values breaking out of a ring: the same strike scores more inside the ring than with the ring open
  const t = foes[1];
  const inRing = scoreAttack(s, a, t);
  const opener = spawnUnit(s, 'scout', 0, ring[1].q, ring[1].r);
  const open = scoreAttack(s, a, t);
  s.units = s.units.filter((u) => u.id !== opener.id);
  assert.ok(inRing - open >= SIEGE.aiSortie, `${inRing} vs ${open}`);
});

test('sortie: an AI garrison in an encircled city strikes the ring in its turn', () => {
  const { s, city, ring } = siegeSetup(1);
  const foes = [0, 2, 4].map((i) => spawnUnit(s, 'warrior', 0, ring[i].q, ring[i].r));
  foes[1].hp = 3;
  const g = spawnUnit(s, 'spearman', 1, city.q, city.r);
  g.movesLeft = unitMove(s, g); g.hasAttacked = false;
  s.current = 1;
  const before = foes.map((f) => f.hp);
  runAITurn(s);
  assert.ok(g.hasAttacked || !getUnit(s, g.id), 'the garrison attacked');
  const hit = foes.filter((f, i) => !getUnit(s, f.id) || f.hp < before[i]);
  assert.ok(hit.length >= 1, 'a besieger was hit');
});

test('AI sieges: units near an own encircled city go for the besiegers or a free gate and break the ring', () => {
  const { s, city, ring } = siegeSetup(1);
  const know = { sees: () => true, knows: () => true, all: true };
  for (const i of [0, 2, 4]) spawnUnit(s, 'warrior', 0, ring[i].q, ring[i].r);
  assert.ok(cityEncircled(s, city));
  s.current = 1;
  const out = { q: ring[3].q + ring[3].q - city.q, r: ring[3].r + ring[3].r - city.r };
  tileAt(s, out.q, out.r).terrain = 'plains';
  const r = spawnUnit(s, 'horseman', 1, out.q, out.r);
  r.movesLeft = unitMove(s, r); r.hasAttacked = true; // can't strike: it must open a gate
  const goals = reliefGoals(s, r, know);
  assert.equal(goals.filter((g) => g.enemy).length, 3);
  assert.deepEqual(goals.filter((g) => !g.enemy).map((g) => key(g.q, g.r)).sort(), [1, 3, 5].map((i) => key(ring[i].q, ring[i].r)).sort());
  moveTowardsGoal(s, r, new Map());
  assert.equal(distance(r, city), 1, 'it stands at a gate');
  assert.equal(cityEncircled(s, city), false, 'the ring is broken');
  // nothing to relieve far away or around a free city
  assert.deepEqual(reliefGoals(s, { ...r, q: city.q + 7, r: city.r }, know), []);
  assert.deepEqual(reliefGoals(s, r, know), []);
});

test('siege planner: open gates, the best next tiles and a ring one unit short; fog; the advisor names a unit', () => {
  const { s, city, ring } = siegeSetup(1);
  s.current = 0;
  spawnUnit(s, 'warrior', 1, city.q, city.r);
  assert.equal(gateSpotsG, gateSpots, 'the AI and the planner share one function');
  assert.equal(siegePlan(s, { ...city, owner: 0 }, 0), null, 'not for own cities');
  assert.equal(siegePlan(s, { ...city, owner: null }, 0), null, 'nor neutral ones');
  // nobody there: every gate open, three units missing
  let plan = siegePlan(s, city, 0);
  assert.equal(plan.at, 0);
  assert.equal(plan.gaps.length, 6);
  assert.equal(plan.need, SIEGE.minUnits);
  assert.equal(plan.closing, false);
  assert.equal(plan.spots.length, 6);
  assert.match(siegePlanText(plan), /^Siege: 0 units of yours at the gates, 6 gate tiles still open – 3\+ around it/);
  // two side by side: the two tiles across close it
  spawnUnit(s, 'warrior', 0, ring[0].q, ring[0].r);
  spawnUnit(s, 'warrior', 0, ring[1].q, ring[1].r);
  plan = siegePlan(s, city, 0);
  assert.equal(plan.at, 2);
  assert.equal(plan.closing, true);
  assert.deepEqual(plan.spots.map((t) => key(t.q, t.r)), [3, 4].map((i) => key(ring[i].q, ring[i].r)));
  assert.equal(siegePlanText(plan), 'Siege: 2 units of yours at the gates – one more on a marked tile closes the ring');
  // fog: a tile around the city out of sight – no plan
  const vis = new Set(Object.keys(s.tiles));
  assert.ok(siegePlan(s, city, 0, vis));
  vis.delete(key(ring[5].q, ring[5].r));
  assert.equal(siegePlan(s, city, 0, vis), null);
  // the advisor: a unit that can reach a closing tile (not one already at the gates)
  const far = { q: ring[3].q + ring[3].q - city.q, r: ring[3].r + ring[3].r - city.r };
  tileAt(s, far.q, far.r).terrain = 'plains';
  const h = spawnUnit(s, 'horseman', 0, far.q, far.r);
  h.movesLeft = unitMove(s, h); h.hasAttacked = false;
  for (const u of s.units.filter((x) => x.owner === 0 && x.id !== h.id)) u.movesLeft = 0;
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'ring');
  assert.ok(tip);
  assert.equal(tip.unitId, h.id);
  assert.equal(tip.cityId, city.id);
  assert.equal(tip.text, `Horseman can close the ring around ${city.name} – no gold and no healing for it, hunger in ${SIEGE.starve} turns.`);
  // it does: the city is encircled and the plan is done
  assert.ok(moveUnit(s, h.id, ring[3].q, ring[3].r));
  assert.ok(cityEncircled(s, city));
  plan = siegePlan(s, city, 0);
  assert.deepEqual(plan, { encircled: true, at: 3, gaps: [], need: 0, spots: [], closing: false });
  assert.equal(siegePlanText(plan), '');
  assert.equal(adviseTurn(s, 0).find((t) => t.kind === 'ring'), undefined);
  // every tile around taken by own units except one that a far unit can't reach: no hint
  assert.equal(siegePlanText({ encircled: false, at: 5, gaps: [], need: 0, spots: [], closing: false }), 'Siege: 5 units of yours at the gates – no free gate tile left to close the ring');
});

import { cityBreach, wallsStand, breachesWalls, breachText, mendWalls } from '../src/game.js';
import { BREACH } from '../src/rules.js';

// A walled city of player 1 with a warrior inside and a catapult of player 0 two tiles away (player 0 to move).
function breachSetup() {
  const { s, city, ring } = siegeSetup(1);
  city.buildings = ['walls'];
  const g = spawnUnit(s, 'warrior', 1, city.q, city.r);
  const far = { q: ring[0].q + ring[0].q - city.q, r: ring[0].r + ring[0].r - city.r };
  tileAt(s, far.q, far.r).terrain = 'plains';
  const cat = spawnUnit(s, 'catapult', 0, far.q, far.r);
  s.current = 0;
  for (const u of s.units) { u.movesLeft = unitMove(s, u); u.hasAttacked = false; }
  return { s, city, ring, g, cat };
}

test('breach: a catapult hit opens the walls for the owner\'s next turns – no wall defense, no volley; mend, replay, saves', () => {
  const { s, city, ring, g: first, cat } = breachSetup();
  let g = first;
  assert.equal(BREACH.turns, 3);
  assert.ok(wallsStand(city));
  assert.equal(breachText(city), '');
  const w = spawnUnit(s, 'warrior', 0, ring[3].q, ring[3].r);
  w.movesLeft = unitMove(s, w); w.hasAttacked = false;
  const defBefore = defenseValue(s, g, w);
  const pctBefore = cityInfo(s, city).defensePct;
  assert.equal(unitSummary(s, g).notes.includes('city with walls'), true);
  // only a siege engine striking a unit in its own walled city breaches
  assert.equal(breachesWalls(s, cat, g), true);
  assert.equal(previewAttack(s, cat, g).breach, true);
  assert.equal(previewAttack(s, w, g).breach, false);
  assert.equal(breachesWalls(s, cat, w), false, 'a unit outside a city');
  // the volley targets the warrior next to the walls before the breach
  assert.equal(volleyTarget(s, city).id, w.id);
  const threatBefore = threatTiles(s, 0).get(key(ring[3].q, ring[3].r));
  const before = cloneState(s);
  drainEvents(s);
  const hp = g.hp;
  const p = previewAttack(s, cat, g);
  assert.ok(attack(s, cat.id, g.id));
  assert.equal(g.hp, hp - p.damage, 'the catapult deals the preview damage (walls never counted for it)');
  assert.equal(cityBreach(city), BREACH.turns);
  assert.equal(wallsStand(city), false);
  assert.ok(s.log.some((e) => /Catapult breached the walls of /.test(e.msg)));
  const evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'attack');
  assert.deepEqual({ cityId: ev.breach.cityId, turns: ev.breach.turns }, { cityId: city.id, turns: BREACH.turns });
  for (const e of evs) applyEvent(before, e);
  assert.equal(before.cities.find((c) => c.id === city.id).breach, BREACH.turns, 'the attack event replays the breach');
  assert.equal(ev.killed, true, 'the breach comes with the hit even when the garrison falls');
  g = spawnUnit(s, 'warrior', 1, city.q, city.r); // a new garrison of the same kind
  // without walls standing the garrison defends worse, the walls don't shoot, the threat overlay forgets them
  assert.ok(defenseValue(s, g, w) < defBefore, `${defenseValue(s, g, w)} < ${defBefore}`);
  assert.equal(defenseValue(s, g, w), defBefore / (1 + BUILDING_EFFECTS.wallsDefense));
  assert.ok(cityInfo(s, city).defensePct < pctBefore);
  assert.equal(volleyTarget(s, city), null);
  assert.equal(threatTiles(s, 0).get(key(ring[3].q, ring[3].r)), threatBefore - 1, 'the garrison still counts, the walls not');
  assert.ok(unitSummary(s, g).notes.includes('city with breached walls'));
  assert.equal(breachText(city), 'Walls breached: no wall defense, no volley · mended in 3 turns');
  assert.equal(stateProblem(s), null);
  // a second hit restarts the count but isn't logged again
  city.breach = 1;
  const logs = s.log.length;
  g.hp = UNIT_TYPES.warrior.hp;
  cat.hasAttacked = false; cat.movesLeft = unitMove(s, cat);
  assert.ok(attack(s, cat.id, g.id));
  assert.equal(cityBreach(city), BREACH.turns);
  assert.equal(s.log.slice(logs).some((e) => /breached/.test(e.msg)), false);
  // the count goes down at the start of the owner's turns only; the 3rd one mends the walls
  drainEvents(s);
  const seen = [];
  for (let i = 1; i <= BREACH.turns; i++) {
    const copy = cloneState(s);
    endTurn(s); // player 0 ends → player 1 starts
    const got = drainEvents(s);
    for (const e of got) applyEvent(copy, e);
    assert.equal(cityBreach(copy.cities.find((c) => c.id === city.id)), cityBreach(city), 'breach events replay');
    seen.push(cityBreach(city));
    assert.ok(got.some((e) => e.type === 'breach' && e.cityId === city.id && e.breach === BREACH.turns - i));
    if (i < BREACH.turns) {
      assert.equal(breachText(city), `Walls breached: no wall defense, no volley · mended in ${BREACH.turns - i} turn${BREACH.turns - i === 1 ? '' : 's'}`);
      endTurn(s); // player 1 ends → player 0: nothing changes
      assert.equal(cityBreach(city), BREACH.turns - i);
      drainEvents(s);
    }
  }
  assert.deepEqual(seen, [2, 1, 0]);
  assert.equal(city.breach, undefined);
  assert.ok(wallsStand(city));
  assert.ok(s.log.some((e) => /the walls of .* are mended/.test(e.msg)));
  assert.equal(soundFor({ type: 'breach', player: 1, breach: 0 }, 1), 'repair');
  assert.equal(soundFor({ type: 'breach', player: 1, breach: 2 }, 1), null);
  // mendWalls skips other players' cities and ended games
  city.breach = 2;
  assert.deepEqual(mendWalls(s, 0), []);
  assert.equal(city.breach, 2);
  s.winner = 0;
  assert.deepEqual(mendWalls(s, 1), []);
  s.winner = null;
  // a captured city keeps the hole; validation and migration
  city.owner = 0;
  assert.equal(stateProblem(s), null);
  city.breach = 0;
  assert.match(stateProblem(s), /bad breach/);
  city.breach = BREACH.turns + 1;
  assert.match(stateProblem(s), /bad breach/);
  city.breach = 'x';
  assert.match(stateProblem(s), /bad breach/);
  delete city.breach;
  const old = cloneState(s);
  old.version = 39;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 40, 'breaches arrived in version 40');
});

test('breach: the AI values opening standing walls and its catapult breaches them in a real turn', () => {
  const { s, city, g, cat } = breachSetup();
  const standing = scoreAttack(s, cat, g);
  city.breach = 2;
  const open = scoreAttack(s, cat, g);
  assert.equal(standing - open, BREACH.aiBreach, 'same preview, only the walls differ');
  delete city.breach;
  // swap sides: the AI (player 1) has the catapult, the player holds the walled city
  city.owner = 0; g.owner = 0; cat.owner = 1;
  s.current = 1;
  cat.movesLeft = unitMove(s, cat); cat.hasAttacked = false;
  runAITurn(s);
  assert.equal(cityBreach(city), BREACH.turns, 'the AI catapult hit the garrison and breached the walls');
});

// ---------- stockades ----------
import { canStockade, buildStockade, stockadeShelters, stockadeBonus } from '../src/game.js';
import { raiseStockade } from '../src/ai.js';
import { STOCKADE } from '../src/rules.js';

// A warrior of the player on plains next to its capital, an enemy horseman two tiles away (fog off).
function stockadeSetup() {
  const t = plantSetup();
  t.s.happenings = false;
  t.s.gold[0] = 20;
  return t;
}

test('stockade: raising one costs gold, ends the turn, replays, and shelters the land owner\'s units', () => {
  const { s, cap, tile, u } = stockadeSetup();
  assert.ok(STATE_VERSION >= 41, 'stockades arrived in version 41');
  assert.ok(canStockade(s, u));
  const def = defenseValue(s, u);
  const before = cloneState(s);
  const ev = buildStockade(s, u.id);
  assert.equal(ev.type, 'stockade');
  assert.equal(s.gold[0], 20 - STOCKADE.gold);
  assert.equal(tile.stockade, true);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canStockade(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior raised a stockade near ${cap.name} \\(−${STOCKADE.gold} gold\\)$`));
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(tileAt(before, tile.q, tile.r).stockade, true);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(soundFor(ev, 0), 'build');
  assert.equal(keyAction('o').type, 'stockade');
  assert.equal(keyAction('O').type, 'stockade');
  // shelter: +25 % defense, a note in the summary, a smaller hit in the preview
  assert.ok(stockadeShelters(s, u));
  assert.ok(Math.abs(defenseValue(s, u) / def - (1 + STOCKADE.defBonus)) < 1e-9);
  assert.ok(unitSummary(s, u).notes.includes(`stockade +${Math.round(STOCKADE.defBonus * 100)} %`));
  const spot = neighbors(tile.q, tile.r).map((n) => tileAt(s, n.q, n.r))
    .find((x) => x && isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r));
  const foe = spawnUnit(s, 'horseman', 1, spot.q, spot.r);
  const p = previewAttack(s, foe, u);
  assert.equal(p.stockade, STOCKADE.defBonus);
  delete tile.stockade;
  const bare = previewAttack(s, foe, u);
  assert.equal(bare.stockade, 0);
  assert.ok(p.damage <= bare.damage);
  // the palisade breaks a cavalry charge
  foe.movesLeft = unitMove(s, foe) - 2; foe.hasAttacked = false;
  tile.terrain = 'plains';
  assert.equal(chargeBonus(s, foe, u), CHARGE.atkBonus);
  tile.stockade = true;
  assert.equal(chargeBonus(s, foe, u), 0);
  // catapults ignore it
  const cat = spawnUnit(s, 'catapult', 1, spot.q, spot.r);
  assert.equal(stockadeBonus(s, u, cat), 0);
  assert.equal(previewAttack(s, cat, u).stockade, 0);
  s.units = s.units.filter((x) => x.id !== cat.id && x.id !== foe.id);
  // it serves whoever holds the land: an enemy standing on it gets nothing, until the city changes hands
  s.units = s.units.filter((x) => x.id !== u.id);
  const intruder = spawnUnit(s, 'warrior', 1, tile.q, tile.r);
  assert.ok(!stockadeShelters(s, intruder));
  assert.equal(stockadeBonus(s, intruder), 0);
  cap.owner = 1;
  assert.ok(stockadeShelters(s, intruder));
  cap.owner = 0;
  s.units = s.units.filter((x) => x.id !== intruder.id);
  s.units.push(u);
  // saves keep the stockade, an old save migrates, nonsense is rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.error, undefined);
  assert.equal(back.state.tiles[key(tile.q, tile.r)].stockade, true);
  const old = cloneState(s);
  old.version = 40;
  assert.equal(migrateState(old).version, STATE_VERSION);
  const bad = cloneState(s);
  bad.tiles[key(tile.q, tile.r)].stockade = 1;
  assert.match(stateProblem(bad), /stockade/);
  assert.equal(stateProblem(cloneState(s)), null);
});

test('stockade: who can\'t raise one, and the AI raises one where its unit faces the enemy with gold to spare', () => {
  const cases = [
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['already one', (s, u, tile) => { tile.stockade = true; }],
    ['ruin', (s, u, tile) => { tile.ruin = 'treasure'; }],
    ['outside the territory', (s, u, tile, cap) => { cap.owner = 1; }],
  ];
  for (const [why, spoil] of cases) {
    const { s, cap, tile, u } = stockadeSetup();
    spoil(s, u, tile, cap);
    assert.ok(!canStockade(s, u, { affordable: false }), why);
  }
  // in a city: never
  {
    const { s, cap, u } = stockadeSetup();
    u.q = cap.q; u.r = cap.r;
    assert.ok(!canStockade(s, u, { affordable: false }), 'city');
  }
  // too poor: offered (disabled), not allowed
  {
    const { s, u } = stockadeSetup();
    s.gold[0] = STOCKADE.gold - 1;
    assert.ok(canStockade(s, u, { affordable: false }));
    assert.ok(!canStockade(s, u));
    assert.equal(buildStockade(s, u.id), null);
  }
  // AI: the same picture with the sides swapped
  const { s, tile, u } = stockadeSetup();
  for (const c of s.cities) c.owner = c.owner === 0 ? 1 : c.owner === 1 ? 0 : null;
  u.owner = 1;
  s.current = 1;
  const know = aiKnowledge(s, 1);
  s.units = s.units.filter((x) => x.id === u.id);
  s.gold[1] = 100;
  assert.equal(raiseStockade(s, 1, know), null, 'no enemy near – no stockade');
  const spot = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && distance(x, u) === STOCKADE.aiThreat);
  const foe = spawnUnit(s, 'warrior', 0, spot.q, spot.r);
  s.gold[1] = STOCKADE.aiReserve + STOCKADE.gold - 1;
  assert.equal(raiseStockade(s, 1, know), null, 'keeps its reserve');
  s.gold[1] = STOCKADE.aiReserve + STOCKADE.gold;
  const ev = raiseStockade(s, 1, know);
  assert.equal(ev && ev.type, 'stockade');
  assert.equal(tile.stockade, true);
  assert.equal(s.gold[1], STOCKADE.aiReserve);
  assert.equal(raiseStockade(s, 1, know), null, 'one per unit and tile');
});

test('stockade: an enemy raider burns it down before a farm; replay, report, the AI burns the player\'s', (ctx) => {
  gatesOff(ctx); // the scenario leaves a player city empty within the AI's reach – AI open gates would take it first
  const { s, cap, tile, u } = burnSetup();
  tile.stockade = true;
  assert.equal(pillageKind(s, u), 'stockade');
  const gold = s.gold[0];
  const before = cloneState(s);
  const ev = pillage(s, u.id);
  assert.equal(ev.type, 'pillage');
  assert.equal(ev.stockade, true);
  assert.equal(ev.victim, 1);
  assert.equal(s.gold[0], gold + STOCKADE.razeGold);
  assert.equal(tile.stockade, undefined, 'the palisade is gone');
  assert.equal(tile.farm, true, 'the farm is still there for another raid');
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior burnt down a stockade near ${cap.name} \\(\\+${STOCKADE.razeGold} gold\\)$`));
  const evs = drainEvents(s);
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(snapshot(replay), snapshot(s));
  assert.equal(tileAt(replay, tile.q, tile.r).stockade, undefined);
  assert.equal(tileAt(replay, tile.q, tile.r).farm, true);
  const rep = turnReport(before, evs, 1);
  assert.equal(rep.razed, 1);
  assert.equal(rep.burnt, 0);
  assert.equal(reportText(rep), 'Enemy turn: A stockade of yours was burnt down.');
  assert.ok(reportIsBad(rep));
  assert.equal(reportText({ ...rep, razed: 2 }), 'Enemy turn: 2 stockades of yours were burnt down.');
  // scouts don't raze; own stockades aren't burnt
  const s2 = burnSetup();
  s2.tile.stockade = true;
  s2.u.type = 'scout';
  assert.ok(!canPillage(s2.s, s2.u));
  // the AI raider standing on the player's stockade burns it
  const a = stockadeSetup();
  a.tile.stockade = true;
  a.s.units = [];
  const raider = spawnUnit(a.s, 'warrior', 1, a.tile.q, a.tile.r);
  a.s.current = 1;
  raider.movesLeft = unitMove(a.s, raider); raider.hasAttacked = false;
  runAITurn(a.s);
  assert.equal(a.tile.stockade, undefined, 'the AI burnt the stockade it stood on');
});

// ---------- stockade advisor ----------
import { stockadeHolder } from '../src/game.js';

test('stockade advisor: a unit in own land facing a pile-on is told to raise a stockade; the raid alert guards stockades', () => {
  const { s, cap, tile, u } = stockadeSetup();
  s.units = s.units.filter((x) => x.owner === 0);
  s.gold[0] = STOCKADE.gold; // just enough, and nothing for recruits or buildings to crowd the hints
  const hints = () => adviseTurn(s, 0).filter((t) => t.kind === 'stockade');
  assert.deepEqual(hints(), [], 'no enemy, no hint');
  // two enemy warriors two tiles away (not next to the capital, so it isn't flagged instead)
  const spots = Object.values(s.tiles).filter((x) => isPassable(s, x.q, x.r) && !cityAt(s, x.q, x.r) && !x.resource
    && distance(x, tile) === 2 && distance(x, cap) > ADVISOR.dangerRange - 1);
  const [e1, e2] = spots.slice(0, 2).map((x) => spawnUnit(s, 'warrior', 1, x.q, x.r));
  let threats = threatTiles(s, 0);
  assert.equal(threats.get(key(tile.q, tile.r)), 2);
  assert.equal(stockadeHolder(s, [u], threats), u);
  let tips = hints();
  assert.equal(tips.length, 1);
  assert.equal(tips[0].icon, '🪵');
  assert.equal(tips[0].text, `Warrior holds the line within reach of 2 enemies – raise a stockade there (${STOCKADE.gold} gold) for +25 % defense.`);
  assert.equal(tips[0].unitId, u.id);
  assert.deepEqual([tips[0].q, tips[0].r], [tile.q, tile.r]);
  // one enemy isn't a pile-on
  s.units = s.units.filter((x) => x.id !== e2.id);
  assert.equal(threatTiles(s, 0).get(key(tile.q, tile.r)), 1);
  assert.deepEqual(hints(), []);
  s.units.push(e2);
  // no gold, already behind one, a spent unit, or a badly wounded one (told to pull back instead): no hint
  s.gold[0] = STOCKADE.gold - 1;
  assert.deepEqual(hints(), [], 'too poor');
  s.gold[0] = STOCKADE.gold;
  tile.stockade = true;
  assert.deepEqual(hints(), [], 'already sheltered');
  delete tile.stockade;
  u.movesLeft = 0;
  assert.deepEqual(hints(), [], 'no moves left');
  u.movesLeft = 2;
  u.hp = 3;
  tips = adviseTurn(s, 0);
  assert.ok(tips.some((t) => t.kind === 'wounded' && t.unitId === u.id));
  assert.ok(!tips.some((t) => t.kind === 'stockade'), 'the wounded are told to rest, not to dig in');
  u.hp = UNIT_TYPES.warrior.hp;
  // outside own land there's nothing to raise: the hint follows canStockade
  cap.owner = 1;
  assert.equal(stockadeHolder(s, [u], threatTiles(s, 0)), null);
  cap.owner = 0;
  assert.equal(hints().length, 1);
  // raising it ends the hint
  buildStockade(s, u.id);
  assert.deepEqual(hints(), []);

  // raid alert: an enemy raider next to the stockade is flagged (a stockade burns first)
  s.units = s.units.filter((x) => x.owner === 1);
  const side = neighbors(tile.q, tile.r).map((n) => tileAt(s, n.q, n.r)).find((x) => x && isPassable(s, x.q, x.r)
    && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && !x.resource && !x.farm
    && neighbors(x.q, x.r).every((n) => !tileAt(s, n.q, n.r)?.resource && !tileAt(s, n.q, n.r)?.farm));
  s.units = [];
  spawnUnit(s, 'warrior', 0, cap.q, cap.r).movesLeft = 0; // keeps the capital guarded
  const raider = spawnUnit(s, 'warrior', 1, side.q, side.r);
  threats = raidThreat(s, 0, [raider]);
  assert.equal(threats.tile, tile);
  assert.equal(threats.d, 1);
  const raid = adviseTurn(s, 0).find((t) => t.kind === 'raid');
  assert.match(raid.text, new RegExp(`^An enemy Warrior is next to your stockade near ${cap.name} and can burn it down next turn`));
});

// ---------- AI stockade raids ----------
test('AI stockade raids: an empty player stockade in sight is the top raid goal; AI raiders walk onto it', () => {
  const { s, tile } = stockadeSetup();
  s.units = [];
  tile.stockade = true;
  s.current = 1;
  const away = Object.values(s.tiles).find((x) => isPassable(s, x.q, x.r) && distance(x, tile) === 2 && !cityAt(s, x.q, x.r)
    && territoryOwner(s, x.q, x.r) !== 1 && !x.resource && !x.farm);
  const h = spawnUnit(s, 'horseman', 1, away.q, away.r);
  const sees = { sees: () => true, knows: () => true };
  const goal = pillageGoals(s, h, sees).find((g) => g.q === tile.q && g.r === tile.r);
  assert.ok(goal && goal.pillage, 'a visible empty stockade is a raid goal');
  assert.equal(goal.w, STOCKADE.aiRaid);
  for (const g of pillageGoals(s, h, sees)) if (!(g.q === tile.q && g.r === tile.r)) assert.ok(g.w < goal.w, 'it burns first');
  // in the fog, held by a unit, or in own land: no goal
  const blind = { sees: () => false, knows: () => true };
  assert.ok(!pillageGoals(s, h, blind).some((g) => g.q === tile.q && g.r === tile.r), 'a stockade in the fog is not');
  const guard = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  assert.ok(!pillageGoals(s, h, sees).some((g) => g.q === tile.q && g.r === tile.r), 'a manned stockade is attacked, not raided');
  s.units = s.units.filter((x) => x.id !== guard.id);
  const own = spawnUnit(s, 'warrior', 0, away.q, away.r);
  assert.ok(!pillageGoals(s, own, sees).some((g) => g.q === tile.q && g.r === tile.r), 'an own stockade is no raid goal');
  s.units = s.units.filter((x) => x.id !== own.id);
  // a real AI turn: a warrior with one step left next to an empty stockade at the edge of the player's land (out of
  // reach of the guarded capital) walks onto it rather than closer to the capital's siege gates
  delete tile.stockade;
  s.units = [];
  const cap0 = s.cities.find((c) => c.capital && c.owner === 0);
  spawnUnit(s, 'warrior', 0, cap0.q, cap0.r); // the capital is guarded, so there is no easier prize
  s.gold[1] = 0;
  let edge = null;
  let w = null;
  for (const x of Object.values(s.tiles)) {
    if (!isPassable(s, x.q, x.r) || cityAt(s, x.q, x.r) || x.resource || x.farm || x.ruin) continue;
    if (territoryOwner(s, x.q, x.r) !== 0 || distance(x, cap0) !== 2) continue;
    const from = neighbors(x.q, x.r).find((n) => isPassable(s, n.q, n.r) && distance(n, cap0) === 3 && !cityAt(s, n.q, n.r));
    if (!from) continue;
    w = spawnUnit(s, 'warrior', 1, from.q, from.r);
    w.movesLeft = 1; w.hasAttacked = false;
    if (reachable(s, w).has(key(x.q, x.r))) { edge = x; break; }
    s.units = s.units.filter((u) => u.id !== w.id);
  }
  assert.ok(edge, 'a stockade spot one step from the raider');
  edge.stockade = true;
  runAITurn(s);
  assert.deepEqual([w.q, w.r], [edge.q, edge.r], 'the raider walked onto the stockade (over the siege gates further on)');
  assert.equal(edge.stockade, true, 'no moves left to burn it this turn');
  // standing on it at the start of a turn the AI burns it (see the stockade raid test above)
});

// ---------- beacons ----------
import { canBeacon, lightBeacon, beaconSight, beaconReveals, landHolder, watchTiles } from '../src/game.js';
import { lightBeacons } from '../src/ai.js';
import { BEACON } from '../src/rules.js';

// A warrior of the player on plains at the edge of its capital's land, with fog and nobody else of its own around.
function beaconSetup(seed = 3) {
  const s = createGame({ seed, fog: true, happenings: false });
  const cap = s.cities.find((c) => c.capital && c.owner === 0);
  s.units = s.units.filter((u) => u.owner !== 0);
  const tile = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !t.resource && !t.ruin && !cityAt(s, t.q, t.r)
    && territoryOwner(s, t.q, t.r) === 0 && distance(t, cap) === 2 && !unitAt(s, t.q, t.r));
  tile.terrain = 'plains';
  const u = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  u.movesLeft = 1; u.hasAttacked = false;
  s.gold[0] = 20;
  updateExplored(s, 0);
  drainEvents(s);
  return { s, cap, tile, u };
}

test('beacon: lighting one costs gold, ends the turn, replays, and shows the land around to whoever holds it', () => {
  const { s, cap, tile, u } = beaconSetup();
  assert.ok(STATE_VERSION >= 42, 'beacons arrived in version 42');
  // landHolder is a cheap territoryOwner
  for (const t of Object.values(s.tiles)) assert.equal(landHolder(s, t.q, t.r), territoryOwner(s, t.q, t.r), key(t.q, t.r));
  assert.ok(canBeacon(s, u));
  assert.equal(beaconSight(tile), BEACON.sight);
  const fresh = beaconReveals(s, u);
  assert.ok(fresh.size > 0, 'the fire would show unseen land');
  const far = [...fresh].find((k) => !visibleTiles(s, 0).has(k));
  assert.ok(far, 'some of it the warrior doesn\'t see either');
  assert.ok(![...fresh].some((k) => watchTiles(s, 0).has(k)), 'none of it watched by the city');
  const before = cloneState(s);
  const ev = lightBeacon(s, u.id);
  assert.equal(ev.type, 'beacon');
  assert.equal(s.gold[0], 20 - BEACON.gold);
  assert.equal(tile.beacon, true);
  assert.equal(u.movesLeft, 0);
  assert.ok(u.hasAttacked, 'the unit\'s turn is over');
  assert.ok(!canBeacon(s, u), 'not twice');
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior lit a beacon near ${cap.name} \\(−${BEACON.gold} gold\\)$`));
  for (const k of fresh) assert.ok(visibleTiles(s, 0).has(k), `${k} seen by the fire`);
  assert.ok(exploredTiles(s, 0).has(far), 'the lit land is explored at once');
  assert.equal(beaconReveals(s, u).size, 0, 'all watched now');
  for (const k of fresh) assert.ok(watchTiles(s, 0).has(k));
  const evs = drainEvents(s);
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(snapshot(before), snapshot(s));
  assert.equal(before.gold[0], s.gold[0]);
  assert.equal(tileAt(before, tile.q, tile.r).beacon, true);
  assert.deepEqual(eventTiles(before, ev), [{ q: tile.q, r: tile.r }]);
  assert.equal(soundFor(ev, 0), 'build');
  assert.equal(keyAction('j').type, 'beacon');
  assert.equal(keyAction('J').type, 'beacon');
  // it keeps watching with nobody there; it serves whoever holds the land
  s.units = s.units.filter((x) => x.id !== u.id);
  assert.ok(visibleTiles(s, 0).has(far));
  cap.owner = 1;
  assert.ok(!visibleTiles(s, 0).has(far), 'the old holder lost its city and the fire with it');
  assert.ok(visibleTiles(s, 1).has(far), 'the new holder sees from it');
  cap.owner = 0;
  // hills raise the fire
  tile.terrain = 'hills';
  assert.equal(beaconSight(tile), BEACON.sight + 1);
  tile.terrain = 'plains';
  // one field work per tile
  s.units.push(u);
  u.movesLeft = 1; u.hasAttacked = false;
  assert.ok(!canStockade(s, u, { affordable: false }), 'no stockade on a beacon');
  delete tile.beacon;
  tile.stockade = true;
  assert.ok(!canBeacon(s, u, { affordable: false }), 'no beacon on a stockade');
  delete tile.stockade;
  tile.beacon = true;
  // saves keep the beacon, an old save migrates, nonsense is rejected
  const back = importGame(exportGame(s, GAME_VERSION));
  assert.equal(back.error, undefined);
  assert.equal(back.state.tiles[key(tile.q, tile.r)].beacon, true);
  const old = cloneState(s);
  old.version = 41;
  assert.equal(migrateState(old).version, STATE_VERSION);
  const bad = cloneState(s);
  bad.tiles[key(tile.q, tile.r)].beacon = 'yes';
  assert.match(stateProblem(bad), /beacon/);
  const both = cloneState(s);
  both.tiles[key(tile.q, tile.r)].stockade = true;
  assert.match(stateProblem(both), /beacon/);
  assert.equal(stateProblem(cloneState(s)), null);
});

test('beacon: who can\'t light one; an enemy raider burns it, replay and report; the AI lights and raids them', () => {
  const cases = [
    ['attacked', (s, u) => { u.hasAttacked = true; }],
    ['no moves', (s, u) => { u.movesLeft = 0; }],
    ['not own turn', (s) => { s.current = 1; }],
    ['ruin', (s, u, tile) => { tile.ruin = 'treasure'; }],
    ['outside the territory', (s, u, tile, cap) => { cap.owner = 1; }],
    ['city', (s, u, tile, cap) => { u.q = cap.q; u.r = cap.r; }],
  ];
  for (const [why, spoil] of cases) {
    const { s, cap, tile, u } = beaconSetup();
    spoil(s, u, tile, cap);
    assert.ok(!canBeacon(s, u, { affordable: false }), why);
  }
  {
    const { s, u } = beaconSetup();
    s.gold[0] = BEACON.gold - 1;
    assert.ok(canBeacon(s, u, { affordable: false }));
    assert.ok(!canBeacon(s, u));
    assert.equal(lightBeacon(s, u.id), null);
  }
  // raiding: a beacon burns before a farm
  const { s, cap, tile, u } = burnSetup();
  tile.beacon = true;
  assert.equal(pillageKind(s, u), 'beacon');
  const gold = s.gold[0];
  const before = cloneState(s);
  const ev = pillage(s, u.id);
  assert.equal(ev.beacon, true);
  assert.equal(ev.victim, 1);
  assert.equal(s.gold[0], gold + BEACON.razeGold);
  assert.equal(tile.beacon, undefined);
  assert.equal(tile.farm, true, 'the farm is still there');
  assert.match(s.log.at(-1).msg, new RegExp(`^You: Warrior burnt down a beacon near ${cap.name} \\(\\+${BEACON.razeGold} gold\\)$`));
  const evs = drainEvents(s);
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.deepEqual(snapshot(replay), snapshot(s));
  assert.equal(tileAt(replay, tile.q, tile.r).beacon, undefined);
  const rep = turnReport(before, evs, 1);
  assert.equal(rep.doused, 1);
  assert.equal(reportText(rep), 'Enemy turn: A beacon of yours was burnt down.');
  assert.ok(reportIsBad(rep));
  assert.equal(reportText({ ...rep, doused: 2 }), 'Enemy turn: 2 beacons of yours were burnt down.');
  // AI raiders see an empty player beacon as a goal
  const g = beaconSetup();
  g.tile.beacon = true;
  g.s.units = g.s.units.filter((x) => x.id !== g.u.id);
  const raider = spawnUnit(g.s, 'warrior', 1, g.tile.q + 1, g.tile.r);
  const goal = pillageGoals(g.s, raider, { sees: () => true, knows: () => true, all: true })
    .find((x) => x.q === g.tile.q && x.r === g.tile.r);
  assert.ok(goal && goal.w === BEACON.aiRaid, 'the beacon is a raid goal');
  // the AI lights one on the edge of its land where it shows new land – the same picture with the sides swapped
  const a = beaconSetup();
  for (const c of a.s.cities) c.owner = c.owner === 0 ? 1 : c.owner === 1 ? 0 : null;
  a.s.units = [a.u];
  a.u.owner = 1;
  a.s.current = 1;
  const know = aiKnowledge(a.s, 1);
  a.s.gold[1] = BEACON.aiReserve + BEACON.gold - 1;
  assert.equal(lightBeacons(a.s, 1, know), null, 'keeps its reserve');
  a.s.gold[1] = BEACON.aiReserve + BEACON.gold;
  assert.equal(lightBeacons(a.s, 1, { sees: () => true, knows: () => true, all: true }), null, 'the all-seeing AI doesn\'t bother');
  const lit = lightBeacons(a.s, 1, know);
  assert.equal(lit && lit.type, 'beacon');
  assert.equal(a.tile.beacon, true);
  assert.equal(a.s.gold[1], BEACON.aiReserve);
  // not next to its own city, and not with an enemy near
  const b = beaconSetup();
  for (const c of b.s.cities) c.owner = c.owner === 0 ? 1 : c.owner === 1 ? 0 : null;
  b.s.units = [b.u];
  b.u.owner = 1;
  b.s.current = 1;
  b.s.gold[1] = 100;
  const capB = b.s.cities.find((c) => c.id === b.cap.id);
  const inner = Object.values(b.s.tiles).find((t) => isPassable(b.s, t.q, t.r) && !t.ruin && !cityAt(b.s, t.q, t.r) && distance(t, capB) === 1);
  b.u.q = inner.q; b.u.r = inner.r;
  assert.equal(lightBeacons(b.s, 1, aiKnowledge(b.s, 1)), null, 'too close to its city');
  b.u.q = b.tile.q; b.u.r = b.tile.r;
  const near = Object.values(b.s.tiles).find((t) => isPassable(b.s, t.q, t.r) && !cityAt(b.s, t.q, t.r) && distance(t, b.u) === 2);
  spawnUnit(b.s, 'warrior', 0, near.q, near.r);
  assert.equal(lightBeacons(b.s, 1, aiKnowledge(b.s, 1)), null, 'an enemy is near');
});

// ---------- beacon alarm ----------
import { beaconAlarms, alarmText } from '../src/game.js';

test('beacon alarm: a fire that sees an enemy raises the alarm and calls units on watch near it to arms', () => {
  const { s, cap, tile } = beaconSetup();
  tile.beacon = true;
  s.units = []; // nobody else on the map
  const free = (pred) => Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r) && pred(t));
  assert.deepEqual(beaconAlarms(s, 0), [], 'nobody in sight');
  // an enemy just outside the fire's sight: no alarm
  const out = free((t) => distance(t, tile) === BEACON.sight + 1);
  const far = spawnUnit(s, 'horseman', 1, out.q, out.r);
  assert.deepEqual(beaconAlarms(s, 0), []);
  // ... on hills the fire sees one tile farther
  tile.terrain = 'hills';
  assert.deepEqual(beaconAlarms(s, 0), [{ q: tile.q, r: tile.r, cityId: cap.id, enemies: [far.id] }]);
  tile.terrain = 'plains';
  // two enemies within its sight, nearest first
  const e1 = free((t) => distance(t, tile) === BEACON.sight);
  const w1 = spawnUnit(s, 'warrior', 1, e1.q, e1.r);
  const e2 = free((t) => distance(t, tile) === 1);
  const w2 = spawnUnit(s, 'warrior', 1, e2.q, e2.r);
  const before = cloneState(s);
  const alarms = beaconAlarms(s, 0);
  assert.deepEqual(alarms, [{ q: tile.q, r: tile.r, cityId: cap.id, enemies: [w2.id, w1.id] }]);
  assert.deepEqual(snapshot(s), snapshot(before), 'computing alarms changes nothing');
  assert.equal(alarmText(s, alarms[0]), `🏮 The beacon near ${cap.name} sees 2 enemies: Warrior ×2.`);
  w2.type = 'archer';
  assert.equal(alarmText(s, alarms[0]), `🏮 The beacon near ${cap.name} sees 2 enemies: Archer and Warrior.`);
  s.units = s.units.filter((x) => x.id !== w2.id);
  assert.equal(alarmText(s, beaconAlarms(s, 0)[0]), `🏮 The beacon near ${cap.name} sees an enemy: Warrior.`);
  // the enemy doesn't get an alarm from the player's fire; own units never raise one
  assert.deepEqual(beaconAlarms(s, 1), []);
  w1.owner = 0;
  assert.deepEqual(beaconAlarms(s, 0), []);
  w1.owner = 1;
  // the fire serves whoever holds the land
  cap.owner = 1;
  assert.deepEqual(beaconAlarms(s, 0), []);
  assert.deepEqual(beaconAlarms(s, 1), [], 'the enemy holds it now – its own units raise nothing');
  cap.owner = 0;
  // units on watch: one by the fire (3 tiles from the enemy – out of its own watch radius) wakes,
  // one far from the fire stays on watch, one with the enemy within its own radius gets the usual alert
  const byFire = spawnUnit(s, 'warrior', 0, tile.q, tile.r);
  assert.ok(distance(byFire, w1) > SENTRY.radius);
  const away = free((t) => distance(t, tile) > BEACON.sight + 2 && distance(t, w1) > SENTRY.radius + 2
    && distance(t, far) > SENTRY.radius + 2);
  const distant = spawnUnit(s, 'archer', 0, away.q, away.r);
  const close = free((t) => distance(t, w1) === 1 && distance(t, tile) <= BEACON.sight);
  const alert = spawnUnit(s, 'spearman', 0, close.q, close.r);
  for (const x of [byFire, distant, alert]) { x.movesLeft = 1; x.hasAttacked = false; assert.equal(sentry(s, x.id), 'watch'); }
  const res = checkSentries(s, 0);
  assert.deepEqual(res.find((r) => r.unitId === byFire.id), { unitId: byFire.id, result: 'beacon', cityId: cap.id });
  assert.deepEqual(res.find((r) => r.unitId === alert.id), { unitId: alert.id, result: 'alert' });
  assert.equal(res.find((r) => r.unitId === distant.id), undefined);
  assert.equal(byFire.sentry, undefined);
  assert.equal(distant.sentry, 'watch');
  // without the fire the watch by it would have slept on
  sentry(s, byFire.id);
  delete tile.beacon;
  assert.deepEqual(checkSentries(s, 0), []);
  assert.equal(byFire.sentry, 'watch');
  tile.beacon = true;
  // runOrders at the start of the turn reports it for the banner
  assert.ok(runOrders(s, 0).some((r) => r.unitId === byFire.id && r.result === 'beacon'));
  // nothing once the game is over
  s.winner = 0;
  assert.deepEqual(beaconAlarms(s, 0), []);
});

// ---------- beacon advisor ----------
import { beaconPost } from '../src/game.js';

test('beacon advisor: a unit on a quiet edge of own land is told to light a beacon; the raid alert guards beacons', () => {
  const { s, cap, tile, u } = beaconSetup();
  s.units = s.units.filter((x) => x.owner === 0);
  s.gold[0] = BEACON.gold + ADVISOR.buildReserve; // just enough
  const hints = () => adviseTurn(s, 0).filter((t) => t.kind === 'beacon');
  const reveals = beaconReveals(s, u).size;
  assert.ok(reveals >= ADVISOR.beaconNew, `the fire would watch ${reveals} new tiles`);
  assert.deepEqual(beaconPost(s, [u], []), { unit: u, reveals });
  let tips = hints();
  assert.equal(tips.length, 1);
  assert.equal(tips[0].icon, '🏮');
  assert.equal(tips[0].text, `Warrior can light a beacon near ${cap.name} (${BEACON.gold} gold) – the fire would keep watch over ${reveals} tiles your cities and beacons don't see.`);
  assert.equal(tips[0].unitId, u.id);
  assert.deepEqual([tips[0].q, tips[0].r], [tile.q, tile.r]);
  const before = JSON.stringify(s);
  adviseTurn(s, 0);
  assert.equal(JSON.stringify(s), before, 'advice changes nothing');
  // the gold must leave the build reserve
  s.gold[0] -= 1;
  assert.deepEqual(hints(), [], 'too poor');
  s.gold[0] += 1;
  // a fortified unit holds its post; a spent unit can't
  u.fortified = true;
  assert.deepEqual(hints(), [], 'fortified');
  delete u.fortified;
  u.movesLeft = 0;
  assert.deepEqual(hints(), [], 'no moves left');
  u.movesLeft = 1;
  // too little new land to watch
  const bar = ADVISOR.beaconNew;
  ADVISOR.beaconNew = reveals + 1;
  try { assert.equal(beaconPost(s, [u], []), null); } finally { ADVISOR.beaconNew = bar; }
  // without fog there is nothing to watch
  s.fog = false;
  assert.equal(beaconPost(s, [u], []), null);
  s.fog = true;
  // a visible enemy close by: the unit has better things to do
  const near = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r)
    && distance(t, tile) === ADVISOR.beaconQuiet && visibleTiles(s, 0).has(key(t.q, t.r)));
  const e = spawnUnit(s, 'scout', 1, near.q, near.r);
  assert.equal(beaconPost(s, [u], [e]), null);
  assert.deepEqual(hints(), [], 'enemy near');
  s.units = s.units.filter((x) => x !== e);
  // of two candidates, the one whose fire watches more wins
  const other = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !t.resource && !t.ruin && !cityAt(s, t.q, t.r)
    && !unitAt(s, t.q, t.r) && territoryOwner(s, t.q, t.r) === 0 && distance(t, cap) === 1);
  const w = spawnUnit(s, 'warrior', 0, other.q, other.r);
  w.movesLeft = 1; w.hasAttacked = false;
  const wr = beaconReveals(s, w).size;
  const pick = beaconPost(s, [w, u], []);
  assert.equal(pick.unit, wr > reveals || (wr === reveals && w.id < u.id) ? w : u);
  s.units = s.units.filter((x) => x !== w);
  // lighting it ends the hint (the land is watched now)
  lightBeacon(s, u.id);
  assert.deepEqual(hints(), []);
  assert.equal(beaconPost(s, [u], []), null);

  // raid alert: an enemy raider next to the beacon is flagged
  const side = neighbors(tile.q, tile.r).map((n) => tileAt(s, n.q, n.r)).find((x) => x && isPassable(s, x.q, x.r)
    && !cityAt(s, x.q, x.r) && !unitAt(s, x.q, x.r) && !x.resource && !x.farm && !x.stockade
    && neighbors(x.q, x.r).every((n) => !tileAt(s, n.q, n.r)?.resource && !tileAt(s, n.q, n.r)?.farm));
  s.units = [];
  spawnUnit(s, 'warrior', 0, cap.q, cap.r).movesLeft = 0; // keeps the capital guarded
  const raider = spawnUnit(s, 'warrior', 1, side.q, side.r);
  const threat = raidThreat(s, 0, [raider]);
  assert.equal(threat.tile, tile);
  assert.equal(threat.d, 1);
  const raid = adviseTurn(s, 0).find((t) => t.kind === 'raid');
  assert.match(raid.text, new RegExp(`^An enemy Warrior is next to your beacon near ${cap.name} and can burn it down next turn`));
  // a scout can't burn it: no alert
  s.units = s.units.filter((x) => x !== raider);
  const sc = spawnUnit(s, 'scout', 1, side.q, side.r);
  assert.equal(raidThreat(s, 0, [sc]), null);
});

// ---------- taking aim (overwatch) ----------
import { aimProblem, canAim, takeAim, aimTiles, aimShots, aimWarning } from '../src/game.js';
import { wantsAim, takeAims, aimPenalty } from '../src/ai.js';
import { OVERWATCH } from '../src/rules.js';

// An own archer (player 0, ready to act) on open plains and an enemy warrior 3 tiles away with a move
// that crosses into the archer's range.
function aimSetup(seed = 3) {
  const s = createGame({ seed, fog: false, happenings: false, seasons: false });
  s.units = [];
  const spot = openPlains(s);
  const archer = spawnUnit(s, 'archer', 0, spot.q, spot.r);
  archer.movesLeft = unitMove(s, archer);
  archer.hasAttacked = false;
  const start = Object.values(s.tiles).find((t) => distance(t, spot) === 3 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  const foe = spawnUnit(s, 'warrior', 1, start.q, start.r);
  drainEvents(s);
  return { s, archer, foe, spot, start };
}

test('take aim: an archer gives up its turn and shoots the first enemy that moves into its range; replay, report, saves', () => {
  const { s, archer, foe } = aimSetup();
  assert.ok(STATE_VERSION >= 43, 'taking aim arrived in version 43');
  // who can't
  assert.equal(aimProblem(s, null), 'no unit');
  const w = spawnUnit(s, 'warrior', 0, ...(() => { const t = neighbors(archer.q, archer.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r)); return [t.q, t.r]; })());
  w.movesLeft = 2; w.hasAttacked = false;
  assert.equal(aimProblem(s, w), 'only archers can take aim');
  s.units = s.units.filter((x) => x !== w);
  const enemyArcher = { ...archer, owner: 1 };
  assert.equal(aimProblem(s, enemyArcher), 'not your turn');
  archer.moved = true;
  assert.equal(aimProblem(s, archer), 'it has already acted this turn');
  archer.moved = false;
  archer.fortified = true; // a fortified archer can aim and stays dug in
  assert.ok(canAim(s, archer));
  archer.sentry = 'watch';
  archer.goto = { q: archer.q, r: archer.r };
  drainEvents(s);

  assert.equal(takeAim(s, archer.id), true);
  assert.equal(archer.overwatch, true);
  assert.equal(archer.movesLeft, 0);
  assert.equal(archer.hasAttacked, true);
  assert.equal(archer.fortified, true);
  assert.equal(archer.sentry, undefined);
  assert.equal(archer.goto, undefined);
  assert.deepEqual(drainEvents(s), [{ type: 'aim', unitId: archer.id }]);
  assert.equal(aimProblem(s, archer), 'already aiming');
  archer.fortified = undefined;
  assert.equal(canSentry(s, archer), false, 'an aiming archer has nothing to watch for');
  archer.fortified = true;
  assert.equal(takeAim(s, archer.id), false);
  assert.equal(soundFor({ type: 'aim', unitId: archer.id }, 0), 'fortify');
  assert.equal(unitSummary(s, archer).aiming, true);
  assert.deepEqual(keyAction('y'), { type: 'aim' });
  assert.deepEqual(keyAction('Y'), { type: 'aim' });

  // the zone: passable tiles within range 2, not its own
  const zone = aimTiles(s, archer);
  const expect = Object.values(s.tiles).filter((t) => distance(t, archer) > 0 && distance(t, archer) <= 2 && isPassable(s, t.q, t.r));
  assert.deepEqual([...zone].sort(), expect.map((t) => key(t.q, t.r)).sort());
  assert.equal(aimTiles(s, foe).size, 0, 'nobody else aims');

  // the enemy's turn: a move into range is shot at the first tile of the path in range
  endTurn(s);
  assert.equal(s.current, 1);
  assert.equal(archer.overwatch, true, 'the aim lasts through the enemy turn');
  const target = [...reachable(s, foe).keys()].map((k) => k.split(',').map(Number))
    .find(([q, r]) => distance({ q, r }, archer) <= 1);
  assert.ok(target, 'the warrior can walk up to the archer');
  const path = pathTo(s, foe, target[0], target[1]);
  const first = path.slice(1).find((p) => distance(p, archer) <= 2);
  const dmg = previewAttack(s, archer, { ...foe, q: first.q, r: first.r }).damage;
  assert.ok(dmg >= 1 && dmg < foe.hp);
  const shots = aimShots(s, foe, path);
  assert.deepEqual(shots, [{ archerId: archer.id, q: first.q, r: first.r, damage: dmg, hp: foe.hp - dmg }]);
  assert.equal(aimWarning(s, foe, target[0], target[1]), `🎯 An aiming archer shoots on the way: −${dmg} HP`);
  assert.equal(aimWarning(s, foe, target[0], target[1], new Set()), '', 'an archer the viewer doesn\'t see warns nothing');
  assert.equal(aimWarning(s, foe, foe.q, foe.r), '', 'staying put is never shot at');

  const before = cloneState(s);
  assert.ok(moveUnit(s, foe.id, target[0], target[1]));
  assert.equal(foe.q, target[0], 'the shot never stops the move');
  assert.equal(foe.hp, UNIT_TYPES.warrior.hp - dmg);
  assert.equal(archer.overwatch, undefined, 'the shot uses up the aim');
  assert.equal(archer.fortified, true);
  const evs = drainEvents(s);
  assert.deepEqual(evs.map((e) => e.type), ['move', 'overwatch']);
  assert.deepEqual({ ...evs[1] }, { type: 'overwatch', archerId: archer.id, player: 0, unitId: foe.id, victim: 1, damage: dmg, hp: foe.hp, q: first.q, r: first.r });
  assert.equal(soundFor(evs[1], 0), 'hit');
  assert.match(s.log.at(-1).msg, new RegExp(`aiming Archer shot Warrior on the move \\(−${dmg}\\)`));
  assert.equal(isUndoableMove(before, s, evs, 1), false, 'a move that was shot at can\'t be undone');
  assert.deepEqual(eventTiles(before, evs[1]), [{ q: archer.q, r: archer.r }, { q: first.q, r: first.r }]);
  // replay gives the same result
  const replay = cloneState(before);
  for (const e of evs) applyEvent(replay, e);
  assert.equal(getUnit(replay, foe.id).hp, foe.hp);
  assert.equal(getUnit(replay, archer.id).overwatch, undefined);
  const aimReplay = cloneState(before);
  getUnit(aimReplay, archer.id).overwatch = undefined;
  applyEvent(aimReplay, { type: 'aim', unitId: archer.id });
  assert.equal(getUnit(aimReplay, archer.id).overwatch, true);
  // turn reports: good news for the archer's side, a wound for the walker's
  const mine = turnReport(cloneState(before), evs, 0);
  assert.equal(mine.aimHits, 1);
  assert.equal(mine.wounded, 0);
  assert.match(reportText(mine), /Your aiming archers hit 1 enemy on the move\./);
  assert.equal(reportIsBad(mine), false);
  assert.equal(turnReport(cloneState(before), evs, 1).wounded, 1);

  // a second move: no aim left, no shot
  const again = [...reachable(s, foe).keys()].find((k) => k !== key(foe.q, foe.r));
  if (again) {
    const [q, r] = again.split(',').map(Number);
    assert.deepEqual(aimShots(s, foe, pathTo(s, foe, q, r)), []);
  }

  // saves: validation and migration
  const aimed = cloneState(s);
  getUnit(aimed, archer.id).overwatch = true;
  assert.equal(stateProblem(aimed), null);
  getUnit(aimed, archer.id).overwatch = 'yes';
  assert.match(stateProblem(aimed), /bad aim/);
  const wrong = cloneState(s);
  getUnit(wrong, foe.id).overwatch = true;
  assert.match(stateProblem(wrong), /bad aim/, 'only archers aim');
  const old = cloneState(s);
  old.version = 42;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('take aim: aims end at the owner\'s next turn, own units pass, shots stop at 1 HP, several archers, game over', () => {
  const { s, archer, foe } = aimSetup();
  // a second archer of player 0 next to the first one
  const side = neighbors(archer.q, archer.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && distance(n, foe) >= 3);
  const archer2 = spawnUnit(s, 'archer', 0, side.q, side.r);
  for (const a of [archer, archer2]) { a.movesLeft = 2; a.hasAttacked = false; assert.ok(takeAim(s, a.id)); }
  // an own unit walking past is not shot at
  const friend = { ...foe, id: 999, owner: 0 };
  const fpath = [{ q: foe.q, r: foe.r }, ...neighbors(archer.q, archer.r).slice(0, 1)];
  assert.deepEqual(aimShots(s, friend, fpath), []);
  // both archers fire at the same walker, each once, the second never below minHp
  const step = neighbors(archer.q, archer.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && distance(n, archer2) <= 2);
  const path = [{ q: foe.q, r: foe.r }, { q: step.q, r: step.r }];
  foe.hp = 4;
  const shots = aimShots(s, foe, path);
  assert.deepEqual(shots.map((x) => x.archerId), [archer.id, archer2.id].slice(0, shots.length));
  assert.ok(shots.length >= 1);
  assert.equal(shots.at(-1).hp >= OVERWATCH.minHp, true);
  assert.equal(shots.reduce((n, x) => n + x.damage, 0), 4 - shots.at(-1).hp);
  if (shots[0].hp === OVERWATCH.minHp) assert.equal(shots.length, 1, 'nothing left to shoot – the other archer keeps its aim');
  // a unit at minHp draws no shot
  foe.hp = OVERWATCH.minHp;
  assert.deepEqual(aimShots(s, foe, path), []);
  foe.hp = UNIT_TYPES.warrior.hp;
  // game over: no shots, no aiming
  s.winner = 0;
  assert.deepEqual(aimShots(s, foe, path), []);
  assert.equal(aimProblem(s, archer), 'the game is over');
  s.winner = null;
  // the aims last through the enemy's turn and end at the start of the owner's next one
  endTurn(s);
  assert.ok(archer.overwatch && archer2.overwatch);
  endTurn(s);
  assert.equal(s.current, 0);
  assert.equal(archer.overwatch, undefined);
  assert.equal(archer2.overwatch, undefined);
  assert.ok(canAim(s, archer), 'ready to aim again');
});

test('take aim: the AI aims with archers that have nothing to hit, garrisons too, and fears aimed tiles', () => {
  const { s, archer, foe } = aimSetup();
  // player 1's turn; its warrior sees the archer – the AI archer logic from player 1's side
  s.units = s.units.filter((u) => u !== archer);
  endTurn(s);
  assert.equal(s.current, 1);
  const spot = Object.values(s.tiles).find((t) => distance(t, foe) === 4 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  const ai = spawnUnit(s, 'archer', 1, spot.q, spot.r);
  ai.movesLeft = 2; ai.hasAttacked = false;
  const player = spawnUnit(s, 'warrior', 0, ...(() => { const t = Object.values(s.tiles).find((x) => distance(x, ai) === 3 && distance(x, foe) > 1 && isPassable(s, x.q, x.r) && !unitAt(s, x.q, x.r) && !cityAt(s, x.q, x.r)); return [t.q, t.r]; })());
  const know = aiKnowledge(s, 1);
  assert.equal(wantsAim(s, ai, know), true, 'an enemy within 4 tiles');
  ai.moved = true;
  assert.equal(wantsAim(s, ai, know), false, 'it already moved');
  ai.moved = false;
  takeAims(s, 1, know);
  assert.equal(ai.overwatch, true);
  assert.equal(foe.overwatch, undefined, 'warriors don\'t aim');
  // aim penalty: a tile in range of an aiming enemy archer is feared, one out of range isn't
  const inRange = neighbors(ai.q, ai.r).find((n) => isPassable(s, n.q, n.r));
  assert.ok(aimPenalty(s, player, inRange.q, inRange.r, [ai]) > 0);
  assert.equal(aimPenalty(s, player, player.q, player.r, [ai]), 0);
  // far away: no wish to aim
  s.units = s.units.filter((u) => u !== player);
  const ai2 = spawnUnit(s, 'archer', 1, inRange.q, inRange.r);
  ai2.movesLeft = 2; ai2.hasAttacked = false;
  assert.equal(wantsAim(s, ai2, aiKnowledge(s, 1)), false);

  // a garrison archer held in a restless AI city, with an enemy in sight but out of range, takes aim instead of
  // fortifying (unrest keeps the garrison inside; an enemy within 2 tiles would simply be shot at)
  const g = createGame({ seed: 4, fog: false, happenings: false, seasons: false });
  g.units = [];
  const cap = g.cities.find((c) => c.owner === 1 && c.capital);
  cap.unrest = 4;
  const garrison = spawnUnit(g, 'archer', 1, cap.q, cap.r);
  const near = Object.values(g.tiles).find((t) => distance(t, cap) === 3 && isPassable(g, t.q, t.r) && !cityAt(g, t.q, t.r));
  spawnUnit(g, 'warrior', 0, near.q, near.r);
  endTurn(g);
  assert.equal(g.current, 1);
  g.gold[1] = 0; // nothing to recruit, so the run stays simple
  runAITurn(g);
  assert.equal(getUnit(g, garrison.id).overwatch, true, 'aims rather than digging in');
  assert.equal(getUnit(g, garrison.id).fortified, undefined);
  assert.equal(stateProblem(g), null);
});

test('take aim: real AI-vs-AI games aim and shoot and stay valid', () => {
  let aims = 0;
  for (const seed of [2, 7, 3, 5]) {
    const s = createGame({ seed, happenings: false });
    for (let i = 0; i < 120 && s.winner === null; i++) {
      runAITurn(s);
      for (const e of drainEvents(s)) {
        if (e.type === 'aim') aims++;
        if (e.type === 'overwatch') {
          assert.ok(e.hp >= OVERWATCH.minHp && e.damage >= 1);
        }
      }
      endTurn(s);
      assert.equal(stateProblem(s), null);
      assert.ok(s.units.filter((u) => u.overwatch).every((u) => OVERWATCH.types.includes(u.type) && u.owner !== s.current));
    }
  }
  assert.ok(aims > 0, 'the AI takes aim');
});

// ---------- aim advisor ----------
import { aimPost } from '../src/game.js';

test('aim advisor: an idle archer with nothing to shoot is told to take aim at enemies that could walk into its range', () => {
  const { s, archer, foe } = aimSetup();
  s.current = 0;
  const range = UNIT_TYPES.archer.range;
  const hints = () => adviseTurn(s, 0).filter((t) => t.kind === 'aim');
  assert.equal(distance(archer, foe), 3);
  assert.ok(ADVISOR.aimRadius >= 3);
  assert.deepEqual(aimPost(s, [archer], [foe]), { unit: archer, foes: [foe] });
  let tips = hints();
  assert.equal(tips.length, 1);
  assert.equal(tips[0].icon, '🎯');
  assert.equal(tips[0].text, `Archer has nothing to shoot, but an enemy Warrior could walk within ${range} tiles of it next turn – take aim, and the first to come takes a shot without striking back.`);
  assert.equal(tips[0].unitId, archer.id);
  assert.deepEqual([tips[0].q, tips[0].r], [archer.q, archer.r]);
  const before = JSON.stringify(s);
  adviseTurn(s, 0);
  assert.equal(JSON.stringify(s), before, 'advice changes nothing');
  // an enemy already in range: shoot it instead
  const close = Object.values(s.tiles).find((t) => distance(t, archer) === range && isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  const e2 = spawnUnit(s, 'warrior', 1, close.q, close.r);
  assert.equal(aimPost(s, [archer], [foe, e2]), null);
  assert.deepEqual(hints(), [], 'something in range');
  s.units = s.units.filter((x) => x !== e2);
  // an enemy too far away
  assert.equal(aimPost(s, [archer], []), null);
  const bar = ADVISOR.aimRadius;
  ADVISOR.aimRadius = 2;
  try { assert.equal(aimPost(s, [archer], [foe]), null); } finally { ADVISOR.aimRadius = bar; }
  // an enemy that can't move next turn can't walk into range (a slow catapult far off counts the same way)
  const realMove = UNIT_TYPES.warrior.move;
  UNIT_TYPES.warrior.move = 0;
  try { assert.equal(aimPost(s, [archer], [foe]), null); } finally { UNIT_TYPES.warrior.move = realMove; }
  // who can't aim or is busy
  archer.moved = true;
  assert.equal(aimPost(s, [archer], [foe]), null, 'already moved');
  delete archer.moved;
  archer.goto = { q: archer.q, r: archer.r };
  assert.equal(aimPost(s, [archer], [foe]), null, 'marching');
  delete archer.goto;
  const w = spawnUnit(s, 'warrior', 0, ...(() => { const t = neighbors(archer.q, archer.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r)); return [t.q, t.r]; })());
  w.movesLeft = 2; w.hasAttacked = false;
  assert.equal(aimPost(s, [w], [foe]), null, 'only archers');
  // of two archers, the one more enemies could reach wins; a tie goes to the lowest id
  s.units = s.units.filter((x) => x !== w);
  const a2 = spawnUnit(s, 'archer', 0, w.q, w.r);
  a2.movesLeft = unitMove(s, a2); a2.hasAttacked = false;
  const n1 = aimPost(s, [archer], [foe])?.foes.length || 0;
  const n2 = aimPost(s, [a2], [foe])?.foes.length || 0;
  const expected = n2 > n1 ? a2 : n1 > n2 ? archer : (archer.id < a2.id ? archer : a2);
  assert.equal(aimPost(s, [a2, archer], [foe]).unit, expected);
  assert.equal(aimPost(s, [archer, a2], [foe]).unit, expected, 'order of the list does not matter');
  s.units = s.units.filter((x) => x !== a2);
  // taking aim ends the hint
  takeAim(s, archer.id);
  assert.deepEqual(hints(), []);
  // the other player's turn, game over: nothing
  archer.overwatch = undefined; archer.movesLeft = unitMove(s, archer); archer.hasAttacked = false;
  assert.equal(hints().length, 1);
  s.winner = 1;
  assert.deepEqual(hints(), []);
});

import { coverBonus, givesCover, aimShots as aimShotsC } from '../src/game.js';
import { COVER } from '../src/rules.js';

test('cover: a unit in forest defends better against archers and catapults only – attacks, counters and aimed shots', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false, seasons: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  const target = mk(901, 1, center);
  const archer = mk(900, 0, { q: center.q + 2, r: center.r - 1 }, 'archer');
  const cat = mk(902, 0, { q: center.q - 2, r: center.r + 1 }, 'catapult');
  const sword = mk(903, 0, around[0]);
  s.units = [target, archer, cat, sword];
  assert.equal(distance(archer, target), 2);
  // plains: no cover from anyone
  assert.equal(givesCover(center), false);
  for (const a of [archer, cat, sword]) assert.equal(coverBonus(s, target, a), 0);
  const openShot = previewAttack(s, archer, target);
  const openStone = previewAttack(s, cat, target);
  const openBlow = previewAttack(s, sword, target);
  assert.equal(openShot.cover, 0);
  // forest: ranged attackers face the extra cover, a melee attacker only the forest's own bonus
  center.terrain = 'forest';
  assert.equal(givesCover(center), true);
  assert.equal(coverBonus(s, target, archer), COVER.defBonus);
  assert.equal(coverBonus(s, target, cat), COVER.defBonus);
  assert.equal(coverBonus(s, target, sword), 0);
  assert.equal(coverBonus(s, target), 0, 'no attacker, no cover');
  const ratio = defenseValue(s, target, archer) / defenseValue(s, target, sword);
  assert.ok(Math.abs(ratio - (1 + COVER.defBonus)) < 1e-9, `ratio ${ratio}`);
  const coveredShot = previewAttack(s, archer, target);
  assert.equal(coveredShot.cover, COVER.defBonus);
  assert.equal(previewAttack(s, sword, target).cover, 0);
  assert.ok(coveredShot.damage < openShot.damage, `shot ${coveredShot.damage} < ${openShot.damage}`);
  assert.ok(previewAttack(s, cat, target).damage < openStone.damage);
  // the forest's own defense still applies to the melee blow (unchanged rule)
  assert.ok(previewAttack(s, sword, target).damage <= openBlow.damage);
  // the shot back: an archer countering a melee attacker that stands in forest
  center.terrain = 'plains';
  const shooter = mk(911, 1, center, 'archer');
  s.units = [shooter, sword];
  sword.hp = 1; // a worn attacker, so the archer survives to shoot back
  const openCounter = previewAttack(s, sword, shooter);
  assert.ok(openCounter.counter > 0);
  assert.equal(openCounter.counterCover, 0);
  tileAt(s, sword.q, sword.r).terrain = 'forest';
  const coveredCounter = previewAttack(s, sword, shooter);
  assert.equal(coveredCounter.counterCover, COVER.defBonus);
  assert.ok(coveredCounter.counter < openCounter.counter, `counter ${coveredCounter.counter} < ${openCounter.counter}`);
  tileAt(s, sword.q, sword.r).terrain = 'plains';
  sword.hp = UNIT_TYPES.warrior.hp;
  // the real attack deals the previewed damage
  center.terrain = 'forest';
  s.units = [target, archer];
  target.hp = UNIT_TYPES.warrior.hp;
  s.current = 0;
  const expected = previewAttack(s, archer, target).damage;
  assert.ok(attack(s, archer.id, target.id));
  assert.equal(getUnit(s, target.id).hp, UNIT_TYPES.warrior.hp - expected);
  // an aiming archer's shot at a unit walking into forest is weaker than into the open
  const aimer = mk(920, 1, { q: center.q + 2, r: center.r - 1 }, 'archer');
  aimer.overwatch = true;
  const walker = mk(921, 0, { q: center.q - 1, r: center.r });
  s.units = [aimer, walker];
  const path = [{ q: walker.q, r: walker.r }, { q: center.q, r: center.r }];
  assert.equal(distance(aimer, center), 2);
  const inForest = aimShotsC(s, walker, path)[0].damage;
  center.terrain = 'plains';
  const inOpen = aimShotsC(s, walker, path)[0].damage;
  assert.ok(inForest < inOpen, `aimed ${inForest} < ${inOpen}`);
  // the unit summary names the cover
  center.terrain = 'forest';
  walker.q = center.q; walker.r = center.r;
  assert.ok(unitSummary(s, walker).notes.some((n) => n.startsWith('cover from arrows')));
  center.terrain = 'hills';
  assert.ok(!unitSummary(s, walker).notes.some((n) => n.startsWith('cover')));
});

import { combatBreakdown, combatLines } from '../src/game.js';
import { COMBAT } from '../src/rules.js';

test('combat breakdown: base strengths and every factor multiply to the preview, the lines explain the damage', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false, seasons: false });
  s.factions = [null, null]; // no faction bonuses, so the numbers are the plain rules
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center);
  const me = mk(900, 0, around[0]);
  s.units = [me, foe];
  const before = JSON.stringify(s);
  // a plain duel: 4 × 4 ÷ 3 ≈ 5, the defender strikes back with half its strength left
  let bd = combatBreakdown(s, me, foe);
  assert.deepEqual(combatLines(bd), [
    'Attack: Warrior 4',
    'Defense: Warrior 3',
    'Counter: Warrior 4 · left with 5/10 HP −50 % = 2',
    'Damage 4 × 4 ÷ 3 ≈ 5 · counter 3 × 2 ÷ 3 ≈ 2',
  ]);
  assert.equal(JSON.stringify(s), before, 'no side effects');
  assert.deepEqual([COMBAT.damage, COMBAT.counter], [4, 3]);
  // rank, drill and wounds on the attack; hills and fortification on the defense
  me.xp = 3; me.perks = ['drill']; me.hp = 6;
  center.terrain = 'hills'; foe.fortified = true;
  bd = combatBreakdown(s, me, foe);
  assert.deepEqual(bd.attack.factors.map((f) => f.text), ['Veteran +15 %', 'Drill +10 %', 'wounded 6/10 HP −20 %']);
  assert.deepEqual(bd.defense.factors.map((f) => f.text), [`hills +${Math.round(TERRAIN.hills.defBonus * 100)} %`, 'fortified +25 %']);
  const p = previewAttack(s, me, foe);
  assert.ok(Math.abs(bd.attack.value - p.atk) < 1e-9 && Math.abs(bd.defense.value - p.def) < 1e-9);
  assert.equal(bd.damage, p.damage);
  assert.ok(combatLines(bd)[0].endsWith(`= ${Math.round(p.atk * 10) / 10}`));
  // flank and high ground are summed into one factor, like the game sums them
  center.terrain = 'plains';
  tileAt(s, me.q, me.r).terrain = 'hills';
  const side = mk(902, 0, around[1]);
  s.units.push(side);
  bd = combatBreakdown(s, me, foe);
  const sum = bd.attack.factors.at(-1);
  assert.equal(sum.text, 'flank +10 %, high ground +20 %');
  assert.ok(Math.abs(sum.mult - 1.3) < 1e-9);
  s.units = [me, foe];
  tileAt(s, me.q, me.r).terrain = 'plains';
  me.xp = 0; me.perks = []; me.hp = 10; foe.fortified = false;
  // a spearman against a horseman counts double both ways
  me.type = 'spearman'; foe.type = 'horseman';
  bd = combatBreakdown(s, me, foe);
  assert.deepEqual(bd.attack.factors.map((f) => f.text), ['vs Horseman +100 %']);
  assert.deepEqual(bd.defense.factors, [], 'the horseman has no bonus against a spearman');
  me.type = 'warrior'; foe.type = 'warrior';
  // across a river the defender gets the river; a kill says so
  me.q = around[0].q; me.r = around[0].r;
  center.rivers = [dirTo(center, me)];
  tileAt(s, me.q, me.r).rivers = [dirTo(me, center)];
  bd = combatBreakdown(s, me, foe);
  assert.equal(bd.defense.factors.at(-1).text, 'river +25 %');
  assert.equal(bd.damage, previewAttack(s, me, foe).damage);
  delete center.rivers; delete tileAt(s, me.q, me.r).rivers;
  foe.hp = 2;
  bd = combatBreakdown(s, me, foe);
  assert.equal(bd.counter, null);
  assert.ok(combatLines(bd).at(-1).endsWith('destroys it, no counter'));
  // an archer shooting from 2 tiles: no counter from a warrior, and cover in forest
  foe.hp = 10;
  const archer = mk(903, 0, { q: center.q + 2, r: center.r - 1 }, 'archer');
  s.units = [archer, foe];
  center.terrain = 'forest';
  bd = combatBreakdown(s, archer, foe);
  assert.deepEqual(bd.defense.factors.map((f) => f.text), ['forest +25 %', 'cover +25 %']);
  assert.ok(combatLines(bd).at(-1).endsWith("it can't strike back"));
  center.terrain = 'plains';
  // a garrison in a walled fortress city: walls and focus count, a catapult ignores both
  const city = { id: 99, name: 'Testburg', q: center.q, r: center.r, owner: 1, capital: false, buildings: ['walls'], size: 1, growth: 0, focus: 'fortress' };
  s.cities.push(city);
  const cat = mk(904, 0, { q: center.q + 2, r: center.r - 1 }, 'catapult');
  s.units = [me, cat, foe];
  bd = combatBreakdown(s, me, foe);
  assert.deepEqual(bd.defense.factors.map((f) => f.text), ['city +25 %', 'walls +50 %', 'fortress focus +20 %']);
  assert.ok(Math.abs(bd.defense.value - previewAttack(s, me, foe).def) < 1e-9);
  s.units = [cat, foe]; // alone, so no flank
  bd = combatBreakdown(s, cat, foe);
  assert.deepEqual(bd.attack.factors.map((f) => f.text), ['against a city +50 %']);
  assert.deepEqual(bd.defense.factors.map((f) => f.text), ['city (walls ignored) +25 %']);
  assert.ok(Math.abs(bd.defense.value - previewAttack(s, cat, foe).def) < 1e-9);
  // real AI-vs-AI games: for every possible attack the breakdown matches the preview exactly
  let checked = 0;
  for (const seed of [3, 8]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let h = 0; h < 70 && g.winner === null; h++) {
      for (const a of g.units) {
        for (const d of g.units) {
          if (a.owner === d.owner || distance(a, d) > UNIT_TYPES[a.type].range) continue;
          const pv = previewAttack(g, a, d);
          const b = combatBreakdown(g, a, d);
          assert.ok(Math.abs(b.attack.value - pv.atk) < 1e-9, `attack ${b.attack.value} vs ${pv.atk}`);
          assert.ok(Math.abs(b.defense.value - pv.def) < 1e-9, `defense ${b.defense.value} vs ${pv.def}`);
          assert.equal(b.damage, pv.damage);
          if (pv.counter) {
            assert.ok(Math.abs(b.counter.attack.value - pv.counterAtk) < 1e-9);
            assert.ok(Math.abs(b.counter.defense.value - pv.counterDef) < 1e-9);
            assert.equal(b.counter.damage, pv.counter);
          } else assert.equal(b.counter, null);
          checked++;
        }
      }
      runAITurn(g); endTurn(g);
    }
  }
  assert.ok(checked > 100, `checked ${checked}`);
});

test('strike planner: own units that can still attack a visible enemy this turn, from where they stand or after a move', async () => {
  const { strikePlan, strikeText, attackOutlook } = await import('../src/game.js');
  const { STRIKES } = await import('../src/rules.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const enemy = mk(1, 1, spot.q, spot.r, 'warrior');
  assert.equal(strikePlan(s, mk(9, 0, free(spot, 8)[0].q, free(spot, 8)[0].r, 'warrior'), 0), null, 'not for own units');
  s.units = [enemy];
  let p = strikePlan(s, enemy, 0);
  assert.deepEqual(p, { strikes: [], total: 0, hp: 10, enough: false });
  assert.equal(strikeText(s, p), 'None of your units can strike it this turn.');
  assert.equal(strikeText(s, p), 'None of your units can strike it this turn.');
  // a warrior next to it strikes from where it stands
  const t1 = free(spot, 1)[0];
  const a = mk(2, 0, t1.q, t1.r, 'warrior');
  const before = JSON.stringify(s);
  p = strikePlan(s, enemy, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  const pa = previewAttack(s, a, enemy);
  assert.deepEqual(p.strikes, [{ id: a.id, q: a.q, r: a.r, moved: false, cost: 0, damage: pa.damage, counter: pa.counter, kills: false, dies: false, flank: 0, kind: attackOutlook(s, a, enemy), order: 1, spare: false }]);
  assert.equal(strikeText(s, p), `Your strikes this turn: Warrior −${pa.damage} HP (takes −${pa.counter}).`);
  // not the AI's turn, game over, out of sight → nothing
  s.current = 1;
  assert.equal(strikePlan(s, enemy, 0), null);
  s.current = 0;
  s.winner = 1;
  assert.equal(strikePlan(s, enemy, 0), null);
  s.winner = null;
  assert.equal(strikePlan(s, enemy, 0, new Set([key(a.q, a.r)])), null);
  // an archer 3 tiles away walks up to range 2 and shoots without a counter; the ghost's preview is the damage
  const t3 = free(spot, 3).find((t) => distance(t, a) >= 2);
  const b = mk(3, 0, t3.q, t3.r, 'archer');
  p = strikePlan(s, enemy, 0);
  const sb = p.strikes.find((x) => x.id === b.id);
  assert.ok(sb.moved && sb.cost > 0 && distance(sb, enemy) === 2);
  const ghost = { ...b, q: sb.q, r: sb.r, movesLeft: b.movesLeft - sb.cost };
  const pb = previewAttack({ ...s, units: s.units.map((u) => (u.id === b.id ? ghost : u)) }, ghost, enemy);
  assert.equal(sb.damage, pb.damage);
  assert.equal(sb.counter, 0);
  assert.equal(p.strikes[0].id, b.id, 'no counter = the better trade goes first');
  assert.deepEqual(p.strikes.map((x) => x.order), [1, 2]);
  assert.equal(p.total, sb.damage + pa.damage);
  // the warrior strikes second, at a wounded target, so the counter it takes is computed against that target
  const wounded = { ...enemy, hp: enemy.hp - sb.damage };
  const pw = previewAttack({ ...s, units: s.units.map((u) => (u.id === enemy.id ? wounded : u)) }, a, wounded);
  assert.equal(p.strikes[1].counter, pw.counter);
  assert.match(strikeText(s, p), new RegExp(`^Your strikes this turn, in this order: 1\\. Archer −${sb.damage} HP after a move \\(flank \\+10 %\\), 2\\. Warrior −${pa.damage} HP \\(takes −${pw.counter}\\) – together −${p.total} of its 10 HP \\(move first, then strike\\)\\.$`));
  // the move really lands there and the attack really deals it
  const g = cloneState(s);
  assert.ok(moveUnit(g, b.id, sb.q, sb.r));
  const hp = getUnit(g, enemy.id).hp;
  assert.ok(attack(g, b.id, enemy.id));
  assert.equal(hp - getUnit(g, enemy.id).hp, sb.damage);
  // units that attacked, force-marched or have no move left and no target in range are left out
  b.hasAttacked = true;
  assert.deepEqual(strikePlan(s, enemy, 0).strikes.map((x) => x.id), [a.id]);
  b.hasAttacked = false; b.marched = true;
  assert.deepEqual(strikePlan(s, enemy, 0).strikes.map((x) => x.id), [a.id]);
  delete b.marched; b.movesLeft = 0;
  assert.deepEqual(strikePlan(s, enemy, 0).strikes.map((x) => x.id), [a.id]);
  b.movesLeft = UNIT_TYPES.archer.move;
  // a worn-down enemy: a sure kill first, and together enough
  enemy.hp = 2;
  p = strikePlan(s, enemy, 0);
  assert.ok(p.strikes[0].kills && p.strikes[0].kind === 'kill');
  assert.ok(p.enough);
  assert.match(strikeText(s, p), /destroys it/);
  assert.ok(p.strikes.slice(1).every((x) => x.spare), 'after the kill nobody else is needed');
  assert.equal(p.total, 2, "no more than its HP");
  assert.match(strikeText(s, p), /^Your strikes this turn: \w+ −\d+ HP( after a move)? \(destroys it\); 1 more unit isn't needed\.$/);
  enemy.hp = 10;
  // two units that could only reach the same single tile: the better one takes it, the other is left out
  s.units = [enemy];
  const ring = free(spot, 1);
  const blockers = ring.slice(1).map((t, i) => mk(50 + i, 1, t.q, t.r, 'warrior'));
  const gate = ring[0];
  const outer = free(gate, 1).filter((t) => distance(t, spot) === 2);
  const c = mk(4, 0, outer[0].q, outer[0].r, 'warrior', { hp: 4 });
  const d = mk(5, 0, outer[1].q, outer[1].r, 'warrior');
  p = strikePlan(s, enemy, 0);
  assert.deepEqual(p.strikes.map((x) => [x.id, x.q, x.r]), [[d.id, gate.q, gate.r]], 'the healthy warrior takes the gate');
  assert.ok(blockers.length >= 1);
  // the list in the text is capped
  s.units = [enemy];
  // (badly wounded archers hit weakly, so more than the named ones are needed)
  const many = free(spot, 2).slice(0, STRIKES.listMax + 3).map((t, i) => mk(60 + i, 0, t.q, t.r, 'archer', { hp: 1 }));
  p = strikePlan(s, enemy, 0);
  assert.equal(p.strikes.length, many.length);
  const needed = p.strikes.filter((x) => !x.spare).length;
  assert.ok(needed > STRIKES.listMax, `needed ${needed}`);
  assert.match(strikeText(s, p), new RegExp(` and ${needed - STRIKES.listMax} more – together`));
  assert.ok(p.total <= enemy.hp);
  // a real fogged game: every plan is a set of distinct reachable tiles in range, priced by the preview
  const game = createGame({ seed: 4 });
  let checked = 0;
  for (let h = 0; h < 80 && game.winner === null; h++) {
    if (game.current === 0) {
      const vis = visibleTiles(game, 0);
      for (const e of game.units.filter((u) => u.owner === 1)) {
        const plan = strikePlan(game, e, 0, vis);
        if (!vis.has(key(e.q, e.r))) { assert.equal(plan, null); continue; }
        const tiles = new Set();
        for (const st of plan.strikes) {
          const u = getUnit(game, st.id);
          assert.ok(u.owner === 0 && !u.hasAttacked && !u.marched);
          assert.ok(distance(st, e) <= rangeAt(game, u, st));
          if (st.moved) assert.ok(reachable(game, u).has(key(st.q, st.r)), 'reachable');
          assert.ok(!tiles.has(key(st.q, st.r)), 'distinct tiles');
          tiles.add(key(st.q, st.r));
          checked++;
        }
        assert.deepEqual(plan.strikes.map((st) => st.order), plan.strikes.map((st, i) => i + 1));
        assert.equal(plan.total, Math.min(e.hp, plan.strikes.filter((st) => !st.spare).reduce((n, st) => n + st.damage, 0)));
        assert.equal(plan.enough, plan.total >= e.hp);
      }
    }
    runAITurn(game); endTurn(game);
  }
  assert.ok(checked > 5, `checked ${checked}`);
});

test('strike order: the planner moves everyone into place first, so later strikes get the flank, and the order really plays out', async () => {
  const { strikePlan, strikeText } = await import('../src/game.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const enemy = mk(1, 1, spot.q, spot.r, 'spearman');
  s.units = [enemy];
  // three warriors two tiles away: each must step next to the target first
  const ring = free(spot, 1);
  const starts = ring.slice(0, 3).map((t) => free(t, 1).find((x) => distance(x, spot) === 2 && !unitAt(s, x.q, x.r)));
  const ws = starts.map((t, i) => mk(10 + i, 0, t.q, t.r, 'warrior'));
  const before = JSON.stringify(s);
  const p = strikePlan(s, enemy, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.equal(p.strikes.length, 3);
  assert.ok(p.strikes.every((x) => x.moved));
  // with the other two already standing next to it, every strike is flanked (+20 %)
  for (const st of p.strikes.filter((x) => !x.spare)) assert.ok(Math.abs(st.flank - 0.2) < 1e-9, `flank ${st.flank}`);
  assert.match(strikeText(s, p), /flank \+20 %/);
  // play it out: all move first, then strike in the plan's order – each strike deals what the plan says
  const g = cloneState(s);
  for (const st of p.strikes) assert.ok(moveUnit(g, st.id, st.q, st.r), 'move');
  let dealt = 0;
  for (const st of p.strikes.filter((x) => !x.spare)) {
    const hp = getUnit(g, enemy.id).hp;
    const ahp = getUnit(g, st.id).hp;
    assert.ok(attack(g, st.id, enemy.id));
    const left = getUnit(g, enemy.id);
    assert.equal(hp - (left ? left.hp : 0), Math.min(hp, st.damage), `strike ${st.order}`);
    const me = getUnit(g, st.id);
    assert.equal(ahp - (me ? me.hp : 0), st.kills ? 0 : st.counter, `counter ${st.order}`);
    dealt += Math.min(hp, st.damage);
  }
  assert.equal(dealt, p.total);
  assert.equal(!getUnit(g, enemy.id), p.enough);
  // a lone strike is never numbered and the badges carry no order (single needed strike)
  s.units = [enemy, ws[0]];
  const one = strikePlan(s, enemy, 0);
  assert.equal(one.strikes.length, 1);
  assert.doesNotMatch(strikeText(s, one), /in this order|1\./);
});

test('focus fire advisor: an enemy only several units can destroy together this turn is flagged, the hint selects it', async () => {
  const { focusTarget } = await import('../src/game.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const enemy = mk(1, 1, spot.q, spot.r, 'warrior');
  const ring = free(spot, 1);
  const a = mk(10, 0, ring[0].q, ring[0].r, 'warrior');
  const b = mk(11, 0, ring[2].q, ring[2].r, 'warrior');
  const before = JSON.stringify(s);
  let tips = adviseTurn(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  const tip = tips.find((t) => t.kind === 'together');
  assert.ok(tip, 'hint given');
  assert.equal(tip.icon, ADVISOR.kinds.together.icon);
  assert.equal(tip.targetId, enemy.id);
  assert.deepEqual([tip.q, tip.r], [spot.q, spot.r]);
  assert.equal(tip.text, 'Strike together: Warrior, then Warrior can destroy the enemy Warrior (10 HP) this turn – select it to see the plan.');
  const f = focusTarget(s, 0, [enemy]);
  assert.equal(f.target, enemy);
  assert.equal(f.needed.length, 2);
  assert.ok(f.plan.enough);
  // playing it out in the plan's order really destroys it
  const g = cloneState(s);
  for (const st of f.needed) assert.ok(attack(g, st.id, enemy.id));
  assert.ok(!getUnit(g, enemy.id), "destroyed");
  // a lone unit can't do it → no hint
  s.units = [enemy, a];
  assert.equal(focusTarget(s, 0, [enemy]), null);
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'together'));
  // a sure kill by one unit is the finish hint's job, not this one
  s.units = [enemy, a, b];
  enemy.hp = 3;
  tips = adviseTurn(s, 0);
  assert.ok(tips.some((t) => t.kind === 'finish'));
  assert.ok(!tips.some((t) => t.kind === 'together'));
  enemy.hp = 10;
  // a striker that would fall to the counter → no hint (too costly to suggest)
  a.hp = 1; b.hp = 1;
  assert.equal(focusTarget(s, 0, [enemy]), null);
  a.hp = 10; b.hp = 10;
  // units that already attacked can't help
  a.hasAttacked = true;
  assert.equal(focusTarget(s, 0, [enemy]), null);
  a.hasAttacked = false;
  // a unit two tiles away that must step in first: "move first, then strike"
  const far = free(spot, 2).find((t) => free(t, 1).some((x) => distance(x, spot) === 1));
  a.q = far.q; a.r = far.r;
  const moved = adviseTurn(s, 0).find((t) => t.kind === 'together');
  assert.ok(moved && /move first, then strike/.test(moved.text), moved && moved.text);
  // a hero with a bounty beats a plain target, and the bounty is named
  a.q = ring[0].q; a.r = ring[0].r;
  const far2 = free(spot, 3).filter((t) => free(t, 1).filter((x) => distance(x, spot) >= 3).length >= 2);
  const hspot = far2[far2.length - 1];
  const hero = mk(2, 1, hspot.q, hspot.r, 'warrior', { name: 'Ivo', kills: 4, xp: 10 });
  free(hero, 1).filter((t) => distance(t, spot) >= 3).slice(0, 2).forEach((t, i) => mk(20 + i, 0, t.q, t.r, 'warrior'));
  const pick = focusTarget(s, 0, [enemy, hero]);
  assert.equal(pick.target, hero);
  const ht = adviseTurn(s, 0).find((t) => t.kind === 'together');
  assert.equal(ht.targetId, hero.id);
  assert.match(ht.text, /enemy hero Ivo the Warrior \(10 HP\) this turn – a bounty of 4 gold/);
  // not the player's turn / game over → nothing
  s.current = 1;
  assert.equal(focusTarget(s, 0, [enemy]), null);
  s.current = 0; s.winner = 1;
  assert.equal(focusTarget(s, 0, [enemy]), null);
});

test('carry out the strike plan: movers step in first, the needed strikes follow in order, spare units stay', async () => {
  const { strikePlan, carryOutStrikes, carryOutText } = await import('../src/game.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const enemy = mk(1, 1, spot.q, spot.r, 'spearman');
  const ring = free(spot, 1);
  const starts = ring.slice(0, 3).map((t) => free(t, 1).find((x) => distance(x, spot) === 2 && !unitAt(s, x.q, x.r)));
  starts.forEach((t, i) => mk(10 + i, 0, t.q, t.r, 'warrior'));
  const plan = strikePlan(s, enemy, 0);
  const needed = plan.strikes.filter((x) => !x.spare);
  assert.ok(needed.length >= 2 && plan.enough);
  // the same moves and attacks done by hand on a copy give the same board
  const g = cloneState(s);
  for (const st of plan.strikes) if (st.moved) moveUnit(g, st.id, st.q, st.r);
  for (const st of needed) if (getUnit(g, enemy.id)) attack(g, st.id, enemy.id);
  const res = carryOutStrikes(s, enemy.id, 0);
  assert.deepEqual(res, { moved: plan.strikes.filter((x) => x.moved).length, struck: needed.length, planned: needed.length, destroyed: true, stopped: null });
  assert.deepEqual(s.units, g.units);
  // spare strikers stepped in (their flank is counted) but didn't strike
  for (const st of plan.strikes.filter((x) => x.spare)) {
    const u = getUnit(s, st.id);
    assert.deepEqual([u.q, u.r, u.hasAttacked], [st.q, st.r, false]);
  }
  assert.equal(carryOutText(s, res, 'Spearman'), `Strike plan carried out: ${needed.length} of ${needed.length} strikes – the enemy Spearman is destroyed.`);
  // nothing to carry out: a gone target, a single strike, the other player's turn
  assert.equal(carryOutStrikes(s, enemy.id, 0), null);
  const { s: t, mk: mk2 } = advisorSetup();
  const e2 = mk2(1, 1, spot.q, spot.r, 'warrior');
  const r2 = free(spot, 1);
  mk2(10, 0, r2[0].q, r2[0].r, 'warrior');
  assert.equal(carryOutStrikes(t, e2.id, 0), null, 'a single strike is a plain attack');
  const w2 = mk2(11, 0, r2[2].q, r2[2].r, 'warrior');
  t.current = 1;
  assert.equal(carryOutStrikes(t, e2.id, 0), null);
  t.current = 0;
  // the plan carried out on a fresh board: two adjacent warriors, no moves
  const res2 = carryOutStrikes(t, e2.id, 0);
  assert.deepEqual(res2, { moved: 0, struck: 2, planned: 2, destroyed: true, stopped: null });
  assert.ok(getUnit(t, w2.id).hasAttacked);
  // something changed on the way: a striker that would now fall when the plan said it wouldn't holds back
  const { s: h, mk: mk3 } = advisorSetup();
  const e3 = mk3(1, 1, spot.q, spot.r, 'warrior');
  const a3 = mk3(10, 0, r2[0].q, r2[0].r, 'warrior');
  const b3 = mk3(11, 0, r2[2].q, r2[2].r, 'warrior');
  const p3 = strikePlan(h, e3, 0);
  assert.equal(p3.strikes.filter((x) => !x.spare).length, 2);
  const late = getUnit(h, p3.strikes[1].id);
  // an archer aimed at the tile a mover would cross is the real case; here the first strike is made to fail to kill
  // and the second striker is down to 1 HP when its turn comes – by wounding it from inside attack via a getter
  let calls = 0;
  const realHp = late.hp;
  Object.defineProperty(late, 'hp', { get: () => (calls++ > 0 && getUnit(h, p3.strikes[0].id).hasAttacked ? 1 : realHp), set: () => {}, configurable: true, enumerable: true });
  const res3 = carryOutStrikes(h, e3.id, 0);
  assert.equal(res3.stopped, late.id);
  assert.equal(res3.struck, 1);
  assert.equal(res3.destroyed, false);
  assert.match(carryOutText(h, res3, 'Warrior'), /^Strike plan carried out: 1 of 2 strikes – the enemy Warrior still stands; Warrior held back – the strike would now cost it its life\.$/);
  void a3; void b3;
});

test('AI focus fire: AI units destroy together a player unit none could finish alone; garrisons, the retreating wounded and Easy stay out', async () => {
  const { focusFire, focusExclude, aiKnowledge: know } = await import('../src/ai.js');
  const { DIFFICULTY: D, AI_FOCUS } = await import('../src/rules.js');
  const setup = () => {
    const { s, mk } = advisorSetup();
    s.current = 1;
    const spot = { q: 3, r: 6 };
    const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
    const foe = mk(1, 0, spot.q, spot.r, 'warrior');
    const ring = free(spot, 1);
    const a = mk(10, 1, ring[0].q, ring[0].r, 'warrior');
    const b = mk(11, 1, ring[2].q, ring[2].r, 'warrior');
    return { s, mk, foe, a, b, spot, free };
  };
  // the plan really destroys the player's warrior, both strikers survive and have attacked
  let { s, foe, a, b } = setup();
  assert.equal(focusFire(s, 1, know(s, 1)), 1);
  assert.ok(!getUnit(s, foe.id), 'destroyed');
  assert.ok(getUnit(s, a.id).hasAttacked && getUnit(s, b.id).hasAttacked);
  assert.ok(getUnit(s, a.id).hp > 0 && getUnit(s, b.id).hp > 0);
  // nothing left to do → 0, changes nothing
  let before = JSON.stringify(s);
  assert.equal(focusFire(s, 1, know(s, 1)), 0);
  assert.equal(JSON.stringify(s), before);
  // a garrison is kept out: with one of the two in the garrison map nothing happens
  ({ s, foe, a, b } = setup());
  before = JSON.stringify(s);
  assert.equal(focusFire(s, 1, know(s, 1), new Map([[a.id, { id: 1 }]])), 0);
  assert.equal(JSON.stringify(s), before, 'a lone free unit does not strike through focus fire');
  // a badly wounded unit with an enemy near falls back instead
  ({ s, foe, a, b } = setup());
  a.hp = 2;
  assert.ok(focusExclude(s, 1, know(s, 1)).has(a.id));
  assert.ok(!focusExclude(s, 1, know(s, 1)).has(b.id));
  assert.equal(focusFire(s, 1, know(s, 1)), 0);
  // a unit two tiles away steps in first and takes the excluded garrison's part
  {
    const t = setup();
    const far = t.free(t.spot, 2).find((x) => t.free(x, 1).some((y) => distance(y, t.spot) === 1));
    const c = t.mk(12, 1, far.q, far.r, 'warrior');
    assert.equal(focusFire(t.s, 1, know(t.s, 1), new Map([[t.a.id, { id: 1 }]])), 1);
    assert.ok(!getUnit(t.s, t.foe.id));
    assert.equal(distance(getUnit(t.s, c.id), t.spot), 1, 'moved next to the target');
    assert.ok(!getUnit(t.s, t.a.id).hasAttacked, 'the garrison kept out');
  }
  // Easy doesn't coordinate; Normal and Hard do
  ({ s, foe } = setup());
  s.difficulty = 'easy';
  assert.equal(D.easy.focusFire, false);
  assert.equal(focusFire(s, 1, know(s, 1)), 0);
  assert.ok(getUnit(s, foe.id));
  s.difficulty = 'hard';
  assert.equal(focusFire(s, 1, know(s, 1)), 1);
  assert.ok(D.normal.focusFire && D.hard.focusFire && AI_FOCUS.maxKills >= 1);
  // not on the other player's turn
  ({ s, foe } = setup());
  s.current = 0;
  assert.equal(focusFire(s, 1, know(s, 1)), 0);
  // a real AI turn uses it: the warrior is gone after runAITurn
  ({ s, foe } = setup());
  runAITurn(s);
  assert.ok(!getUnit(s, foe.id), 'destroyed in a real AI turn');
  // in fog the AI only plans against units it sees
  ({ s, foe } = setup());
  const blind = { sees: () => false, knows: () => true };
  assert.equal(focusFire(s, 1, blind), 0);
});

test('gang-up warning: an own unit several visible enemies could destroy together next turn is flagged with a way out', async () => {
  const { gangUpRisk, gangUpText, moveExposure: mexp } = await import('../src/game.js');
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
  const mine = mk(1, 0, spot.q, spot.r, 'warrior');
  // three tiles on the east side, two away – the unit can step back west out of their reach
  const ring = free(spot, 2).sort((a, b) => (b.q + b.r / 2) - (a.q + a.r / 2) || a.r - b.r).slice(0, 3);
  const e1 = mk(10, 1, ring[0].q, ring[0].r, 'warrior');
  // one enemy alone can't destroy it → nothing
  assert.equal(gangUpRisk(s, 0), null);
  const e2 = mk(11, 1, ring[1].q, ring[1].r, 'warrior');
  const e3 = mk(12, 1, ring[2].q, ring[2].r, 'warrior');
  const before = JSON.stringify(s);
  const risk = gangUpRisk(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.ok(risk, 'flagged');
  assert.equal(risk.unit, mine);
  assert.ok(risk.exposure.fatal && risk.exposure.attackers.length >= 2);
  assert.deepEqual(risk.exposure, mexp(s, mine, mine.q, mine.r));
  // the refuge really is in reach and not deadly, and no reachable tile is better
  assert.ok(risk.refuge);
  assert.ok(reachable(s, mine).has(key(risk.refuge.q, risk.refuge.r)));
  assert.ok(!risk.refuge.exposure.fatal);
  for (const [k] of reachable(s, mine)) {
    const [q, r] = k.split(',').map(Number);
    const e = mexp(s, mine, q, r);
    if (!e.fatal) assert.ok(e.damage >= risk.refuge.exposure.damage || (risk.refuge.exposure.kind === 'safe' && e.kind !== 'safe') || e.kind === 'safe', k);
  }
  const text = gangUpText(s, risk);
  assert.match(text, /^Warrior \(10\/10 HP\) could be destroyed next turn – 3 visible enemies together can deal −\d+ HP where it stands; pull it back/);
  // the advisor shows it with the unit to select
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'gangup');
  assert.ok(tip);
  assert.equal(tip.unitId, mine.id);
  assert.equal(tip.icon, ADVISOR.kinds.gangup.icon);
  assert.equal(tip.text, text);
  // fortifying can be enough when the sum is just over its HP
  mine.hp = risk.exposure.damage;
  const r2 = gangUpRisk(s, 0);
  if (r2) assert.equal(r2.fortify, !mexp(s, { ...mine, fortified: true }, mine.q, mine.r).fatal);
  mine.hp = 10;
  // a unit that already attacked or has no moves left can't do anything about it
  mine.hasAttacked = true;
  assert.equal(gangUpRisk(s, 0), null);
  mine.hasAttacked = false;
  // in an own city it is left to the city's defense
  const city = s.cities.find((c) => c.owner === 0);
  const saved = { q: mine.q, r: mine.r };
  [e1, e2, e3].forEach((e) => { e.q = 99; e.r = 99; });
  mine.q = city.q; mine.r = city.r;
  const around = neighbors(city.q, city.r).filter((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  [e1, e2, e3].forEach((e, i) => { e.q = around[i].q; e.r = around[i].r; });
  assert.equal(gangUpRisk(s, 0), null);
  mine.q = saved.q; mine.r = saved.r;
  [e1, e2, e3].forEach((e, i) => { e.q = ring[i].q; e.r = ring[i].r; });
  // enemies hidden in fog don't count
  assert.equal(gangUpRisk(s, 0, new Set([key(mine.q, mine.r)])), null);
  // not on the other player's turn, not after the game
  s.current = 1;
  assert.equal(gangUpRisk(s, 0), null);
  s.current = 0;
  s.winner = 1;
  assert.equal(gangUpRisk(s, 0), null);
  s.winner = null;
  // texts without a way out
  assert.match(gangUpText(s, { unit: mine, exposure: risk.exposure, refuge: null, fortify: false }), /no tile in reach is safer – cover it with other units or strike first\.$/);
  assert.match(gangUpText(s, { unit: mine, exposure: risk.exposure, refuge: null, fortify: true }), /; fortify it where it stands \(\+25 % defense is enough\)\.$/);
});

test('AI evasion: an AI unit the player could destroy together steps back or fortifies; the AI passes over deadly tiles on its way; Easy does not', async () => {
  const { evadeGangUps, safeChoice, dangerMap, aiKnowledge: know } = await import('../src/ai.js');
  const { gangUpRisk, moveExposure: mexp } = await import('../src/game.js');
  const { DIFFICULTY: D, AI_FOCUS } = await import('../src/rules.js');
  // the gang-up test's board seen from the AI's side: its warrior, three player warriors two tiles east
  const setup = () => {
    const { s, mk } = advisorSetup();
    s.current = 1;
    const spot = { q: 3, r: 6 };
    const free = (p, d) => Object.values(s.tiles).filter((t) => distance(t, p) === d && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r));
    const mine = mk(1, 1, spot.q, spot.r, 'warrior');
    const ring = free(spot, 2).sort((a, b) => (b.q + b.r / 2) - (a.q + a.r / 2) || a.r - b.r).slice(0, 3);
    ring.forEach((t, i) => mk(10 + i, 0, t.q, t.r, 'warrior'));
    return { s, mk, mine, spot };
  };
  let { s, mine, spot } = setup();
  assert.ok(gangUpRisk(s, 1), 'the warning sees it from the AI side');
  assert.equal(evadeGangUps(s, 1, know(s, 1)), 1);
  const u = getUnit(s, mine.id);
  assert.ok(u.fortified || u.q !== spot.q || u.r !== spot.r, 'it fortified or stepped back');
  assert.ok(!mexp(s, u, u.q, u.r).fatal, 'no longer deadly');
  assert.equal(gangUpRisk(s, 1), null);
  // nothing left to evade → 0, nothing changes
  let before = JSON.stringify(s);
  assert.equal(evadeGangUps(s, 1, know(s, 1)), 0);
  assert.equal(JSON.stringify(s), before);
  // a garrison holds its post; Easy doesn't evade; not on the other player's turn
  ({ s, mine } = setup());
  before = JSON.stringify(s);
  assert.equal(evadeGangUps(s, 1, know(s, 1), new Map([[mine.id, { id: 1 }]])), 0);
  s.difficulty = 'easy';
  assert.equal(D.easy.evade, false);
  assert.equal(evadeGangUps(s, 1, know(s, 1)), 0);
  s.difficulty = 'normal';
  s.current = 0;
  assert.equal(evadeGangUps(s, 1, know(s, 1)), 0);
  s.current = 1;
  assert.equal(JSON.stringify(s), before);
  assert.ok(D.normal.evade && D.hard.evade && AI_FOCUS.maxEvades >= 1 && AI_FOCUS.evadeTries >= 2);
  // safeChoice: the best tile is deadly → the next best that isn't; a quiet danger map → the best as it is
  ({ s, mine } = setup());
  const danger = dangerMap(s, 1, know(s, 1)).get();
  const opts = [...reachable(s, mine).keys()].map((k) => { const [q, r] = k.split(',').map(Number); return { k, q, r }; });
  const deadly = opts.find((o) => mexp(s, mine, o.q, o.r).fatal);
  const safe = opts.find((o) => !mexp(s, mine, o.q, o.r).fatal);
  assert.ok(deadly && safe);
  assert.ok((danger.get(key(deadly.q, deadly.r)) || 0) >= 2);
  before = JSON.stringify(s);
  assert.equal(safeChoice(s, mine, [deadly, safe], danger, know(s, 1)), safe);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.equal(safeChoice(s, mine, [deadly, safe], new Map(), know(s, 1)), deadly);
  // only the first evadeTries tiles are tried; all deadly → the best one stays
  assert.equal(safeChoice(s, mine, [...Array(AI_FOCUS.evadeTries)].map(() => deadly).concat([safe]), danger, know(s, 1)), deadly);
  // a foreign city on the way is always worth walking into
  const town = s.cities.find((c) => c.owner === 0);
  assert.equal(safeChoice(s, mine, [{ k: key(town.q, town.r), q: town.q, r: town.r }, safe], new Map([[key(town.q, town.r), 3]]), know(s, 1)).q, town.q);
});

import { SAVE_SLOTS, TURN_HISTORY } from '../src/rules.js';

test('save slots: summary from the player side, record loads like a file, damaged and empty slots', () => {
  const s = createGame({ seed: 21, size: 'large', difficulty: 'hard', faction: 'horde' });
  s.gold[0] = 37.6;
  s.turn = 12;
  const sum = saveSummary(s);
  assert.deepEqual(sum, {
    turn: 12, winner: null, difficulty: 'hard', size: 'large', faction: 'horde',
    cities: s.cities.filter((c) => c.owner === 0).length, units: s.units.filter((u) => u.owner === 0).length, gold: 37,
  });
  // the AI's army doesn't change the summary (nothing the fog hides leaks into the slot list)
  const aiUnit = s.units.find((u) => u.owner === 1);
  s.units = s.units.filter((u) => u !== aiUnit);
  assert.deepEqual(saveSummary(s), sum);

  const before = JSON.stringify(s);
  const text = slotRecord(s, '9.9.9', '2026-12-08T10:00:00.000Z');
  assert.equal(JSON.stringify(s), before, 'slotRecord is pure');
  const info = readSlot(text);
  assert.deepEqual(info, { saved: '2026-12-08T10:00:00.000Z', gameVersion: '9.9.9', summary: sum });
  const { state: back, error } = importGame(text);
  assert.equal(error, undefined);
  assert.equal(back.turn, 12);
  assert.equal(back.seed, 21);
  assert.equal(back.units.length, s.units.length);

  assert.deepEqual(slotText(info), { title: 'Turn 12 · Hard · Large map', detail: `Horde · ${sum.cities} city, ${sum.units} units, 37 gold` });
  assert.deepEqual(slotText(null), { title: 'Empty', detail: '' });
  assert.equal(slotText({ error: 'x' }).title, 'Unreadable');
  // a finished game: won / lost instead of the army; odd map size by its dimensions
  assert.equal(slotText({ summary: { ...sum, winner: 0 } }).detail, 'Horde · 🏆 won');
  assert.equal(slotText({ summary: { ...sum, winner: 1, faction: null } }).detail, 'lost');
  assert.equal(slotText({ summary: { ...sum, size: '9x7', cities: 2, units: 1 } }).title, 'Turn 12 · Hard · 9x7 map');
  assert.equal(slotText({ summary: { ...sum, cities: 2, units: 1 } }).detail, 'Horde · 2 cities, 1 unit, 37 gold');

  // empty and damaged slots
  assert.equal(readSlot(null), null);
  assert.equal(readSlot(''), null);
  for (const bad of ['{"oops":', '42', '{"format":"other","state":{}}', JSON.stringify({ format: SAVE_FORMAT }), JSON.stringify({ format: SAVE_FORMAT, state: {} })]) {
    assert.deepEqual(readSlot(bad), { error: 'damaged save' }, bad);
  }
  // a plain save file (no summary) still reads – the summary is worked out from the game
  const file = exportGame(s, '1.0.0', '2026-12-01T00:00:00.000Z');
  assert.deepEqual(readSlot(file).summary, sum);
  // a garbled summary is replaced too
  const garbled = JSON.parse(text);
  garbled.summary = { turn: 'x' };
  assert.deepEqual(readSlot(JSON.stringify(garbled)).summary, sum);

  assert.equal(slotKey(1), 'game123-slot-1');
  assert.equal(slotKey(SAVE_SLOTS.count), `game123-slot-${SAVE_SLOTS.count}`);
  for (const bad of [0, SAVE_SLOTS.count + 1, 1.5, '1']) assert.equal(slotKey(bad), null);
});

test('restart turn: the checkpoint of how the turn began brings the board back; stale, damaged and AI-turn checkpoints are refused', () => {
  const s = createGame({ seed: 8 });
  // play a few full rounds so the checkpoint is not just a fresh game
  for (let i = 0; i < 6 && s.winner === null; i++) { runAITurn(s); endTurn(s); }
  assert.equal(s.current, 0);
  drainEvents(s);
  const before = JSON.stringify(s);
  const kept = turnCheckpoint(s, '1.2.3');
  assert.equal(JSON.stringify(s), before, 'turnCheckpoint is pure');
  assert.equal(JSON.parse(kept).gameVersion, '1.2.3');
  // nothing done yet → nothing to take back
  assert.deepEqual(restartCheck(kept, s), { reason: 'nothing to take back yet' });

  // the player acts: moves a unit, recruits, ends nothing
  const unit = s.units.find((u) => u.owner === 0 && u.movesLeft > 0);
  const dest = [...reachable(s, unit).keys()].map((k) => k.split(',').map(Number)).find(([q, r]) => !(q === unit.q && r === unit.r));
  assert.ok(dest, 'the unit can move somewhere');
  const startTile = { q: unit.q, r: unit.r };
  assert.ok(moveUnit(s, unit.id, dest[0], dest[1]));
  s.gold[0] -= 5;
  const check = restartCheck(kept, s);
  assert.ok(check.state, check.reason);
  const back = check.state;
  const u2 = back.units.find((u) => u.id === unit.id);
  assert.deepEqual({ q: u2.q, r: u2.r }, startTile, 'the unit stands where the turn began');
  assert.equal(back.gold[0], s.gold[0] + 5);
  assert.deepEqual(back.events, []);
  assert.equal(JSON.stringify({ ...back, events: [] }), JSON.stringify({ ...JSON.parse(before), events: [] }), 'exactly the state the turn began with');
  assert.notEqual(back, s);
  // the returned state is a fresh copy every time
  assert.notEqual(restartCheck(kept, s).state, back);

  // refused: no checkpoint, damaged, another turn, another game, the AI's turn, a finished game
  assert.deepEqual(restartCheck(null, s), { reason: 'nothing kept for this turn' });
  assert.deepEqual(restartCheck('', s), { reason: 'nothing kept for this turn' });
  assert.deepEqual(restartCheck('{"oops"', s), { reason: 'the kept turn is damaged' });
  const later = JSON.parse(JSON.stringify(s));
  later.turn += 1;
  assert.deepEqual(restartCheck(kept, later), { reason: 'nothing kept for this turn' });
  const other = createGame({ seed: 9 });
  other.turn = s.turn;
  assert.deepEqual(restartCheck(kept, other), { reason: 'nothing kept for this turn' });
  const harder = JSON.parse(JSON.stringify(s));
  harder.difficulty = harder.difficulty === 'hard' ? 'easy' : 'hard';
  assert.deepEqual(restartCheck(kept, harder), { reason: 'nothing kept for this turn' });
  const aiTurn = JSON.parse(JSON.stringify(s));
  aiTurn.current = 1;
  assert.deepEqual(restartCheck(kept, aiTurn), { reason: 'wait for your turn' });
  assert.equal(turnCheckpoint(aiTurn), null, 'no checkpoint on the AI turn');
  const over = JSON.parse(JSON.stringify(s));
  over.winner = 1;
  assert.deepEqual(restartCheck(kept, over), { reason: 'the game is over' });
  assert.equal(turnCheckpoint(over), null, 'no checkpoint after the game');

  // texts
  assert.deepEqual(restartText(check, 7), { label: '⟲ Restart turn 7', title: 'Put the board back to how turn 7 began and play it again (U)' });
  assert.equal(restartText(check, 7, true).label, '⟲ Restart? Press again');
  assert.match(restartText(check, 7, true).title, /taken back.*press again/);
  assert.equal(restartText({ reason: 'wait for your turn' }, 7).title, "Can't restart: wait for your turn");
  assert.equal(restartText({ reason: 'wait for your turn' }, 7, true).label, '⟲ Restart turn 7', 'never armed without a checkpoint');

  // the U key
  assert.deepEqual(keyAction('u', false), { type: 'restart' });
  assert.deepEqual(keyAction('U', true), { type: 'restart' });
});

test('turn history: how the last turns began is kept per game, newest wins, and the player can go back to one', () => {
  const s = createGame({ seed: 8 });
  let list = [];
  const states = {};
  // record the start of each own turn, like the UI does when control returns to the player
  for (let i = 0; i < TURN_HISTORY.count + 2 && s.winner === null; i++) {
    drainEvents(s);
    const before = JSON.stringify(list);
    const copy = JSON.stringify(s);
    list = turnHistory(JSON.parse(before), s, '1.2.3', `2026-12-0${(i % 9) + 1}T10:00:00.000Z`);
    assert.equal(JSON.stringify(s), copy, 'turnHistory is pure (state)');
    states[s.turn] = copy;
    for (let half = 0; half < 2 && s.winner === null; half++) { runAITurn(s); endTurn(s); }
  }
  assert.equal(s.winner, null);
  assert.equal(s.current, 0);
  assert.equal(list.length, TURN_HISTORY.count, 'rolling: only the last turns are kept');
  const turns = list.map((t) => JSON.parse(t).state.turn);
  assert.deepEqual(turns, [...turns].sort((a, b) => a - b), 'oldest first');
  assert.equal(turns.at(-1), s.turn - 1);
  assert.equal(JSON.parse(list[0]).gameVersion, '1.2.3');

  // entries: newest first, only earlier turns while the game runs
  const entries = historyEntries(list, s);
  assert.deepEqual(entries.map((e) => e.turn), [...turns].reverse());
  assert.equal(entries[0].info.summary.turn, s.turn - 1);
  assert.deepEqual(historyText(entries[0], s.turn).title, `Turn ${s.turn - 1} · 1 turn ago`);
  assert.match(historyText(entries[1], s.turn).title, /^Turn \d+ · 2 turns ago$/);
  assert.match(historyText(entries[0], s.turn).detail, /^\d+ (city|cities), \d+ units?, \d+ gold$/);
  assert.equal(historyText({ turn: 4, info: { summary: { cities: 1, units: 1, gold: 0 } } }, 4).detail, '1 city, 1 unit, 0 gold');
  assert.equal(historyText({ turn: 4, info: { summary: { cities: 1, units: 1, gold: 0 } } }, 4).title, 'Turn 4 · the final turn');

  // going back: exactly the state that turn began with, a fresh copy
  const target = entries[2];
  const back = rewindCheck(list[target.index], s);
  assert.ok(back.state, back.reason);
  assert.equal(JSON.stringify({ ...back.state, events: [] }), JSON.stringify({ ...JSON.parse(states[target.turn]), events: [] }));
  assert.notEqual(rewindCheck(list[target.index], s).state, back.state);
  // recording the turn gone back to drops it and everything later (the abandoned branch), then adds it again
  const after = turnHistory(list, back.state, '1.2.3');
  assert.deepEqual(after.map((t) => JSON.parse(t).state.turn), turns.filter((t) => t <= target.turn));
  assert.deepEqual(historyEntries(after, back.state).map((e) => e.turn), turns.filter((t) => t < target.turn).reverse());

  // refused: the AI's turn, the turn in progress, another game, damaged text
  const aiTurn = JSON.parse(JSON.stringify(s));
  aiTurn.current = 1;
  assert.deepEqual(rewindCheck(list[0], aiTurn), { reason: 'wait for your turn' });
  assert.deepEqual(turnHistory(list, aiTurn), list, 'nothing is recorded on the AI turn');
  const now = turnHistory(list, s);
  assert.equal(JSON.parse(now.at(-1)).state.turn, s.turn);
  assert.deepEqual(rewindCheck(now.at(-1), s), { reason: 'not an earlier turn' });
  assert.ok(!historyEntries(now, s).some((e) => e.turn === s.turn), 'the turn in progress is the restart button\'s job');
  const other = createGame({ seed: 9 });
  other.turn = s.turn;
  assert.deepEqual(rewindCheck(list[0], other), { reason: 'this turn belongs to another game' });
  assert.deepEqual(historyEntries(list, other), []);
  assert.deepEqual(rewindCheck('{"oops"', s), { reason: 'the kept turn is damaged' });
  assert.deepEqual(rewindCheck(undefined, s), { reason: 'the kept turn is damaged' });
  // a new game (even on the same map) starts a fresh history; junk in the list is dropped
  const fresh = createGame({ seed: 8 });
  const restarted = turnHistory([...list, 'junk', 42, '{"format":"hex-realm-save"}'], fresh);
  assert.equal(restarted.length, 1);
  assert.equal(JSON.parse(restarted[0]).state.turn, 1);
  assert.deepEqual(turnHistory('nonsense', fresh).length, 1);
  assert.deepEqual(historyEntries(null, s), []);

  // after the game every kept turn can be gone back to, and nothing new is recorded
  const over = JSON.parse(JSON.stringify(s));
  over.winner = 1;
  over.turn = turns.at(-1);
  assert.deepEqual(turnHistory(list, over), list);
  assert.deepEqual(historyEntries(list, over).map((e) => e.turn), [...turns].reverse());
  const lastBack = rewindCheck(list.at(-1), over);
  assert.ok(lastBack.state, lastBack.reason);
  assert.equal(lastBack.state.winner, null);
});

test('minimap: shows only what the big map shows, explored share, tap target', () => {
  const s = createGame({ seed: 31 });
  const before = JSON.stringify(s);
  const info = minimapInfo(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.equal(info.cells.length, Object.keys(s.tiles).length);
  const explored = exploredTiles(s, 0);
  const visible = visibleTiles(s, 0);
  assert.equal(info.explored, explored.size / info.cells.length);
  assert.ok(info.explored > 0 && info.explored < 1);
  const at = (q, r) => info.cells.find((c) => c.q === q && c.r === r);
  for (const c of info.cells) {
    const k = `${c.q},${c.r}`;
    if (!explored.has(k)) {
      assert.deepEqual(c, { q: c.q, r: c.r, terrain: null, fog: true }, 'nothing is told about unexplored land');
    } else {
      assert.equal(c.terrain, s.tiles[k].terrain);
      assert.equal(c.fog, !visible.has(k));
    }
  }
  // own units and city show, the enemy capital (unexplored at the start) doesn't
  for (const u of s.units.filter((x) => x.owner === 0)) assert.equal(at(u.q, u.r).unit, 0);
  const mine = s.cities.find((c) => c.owner === 0);
  assert.equal(at(mine.q, mine.r).city, 0);
  assert.equal(at(mine.q, mine.r).land, 0);
  const theirs = s.cities.find((c) => c.owner === 1);
  assert.equal(at(theirs.q, theirs.r).city, undefined);
  assert.equal(s.units.filter((x) => x.owner === 1).some((u) => at(u.q, u.r).unit === 1), false, 'enemy units in the fog stay hidden');
  // an enemy unit next to an own one is seen; the viewer's own view only
  const own = s.units.find((x) => x.owner === 0);
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r) && !cityAt(s, t.q, t.r)
    && Math.abs(t.q - own.q) + Math.abs(t.r - own.r) + Math.abs(t.q + t.r - own.q - own.r) === 2);
  spawnUnit(s, 'warrior', 1, spot.q, spot.r);
  assert.equal(minimapInfo(s, 0).cells.find((c) => c.q === spot.q && c.r === spot.r).unit, 1);
  // a last-seen marker shows as a ghost once the unit is out of sight
  s.sightings = [[{ unitId: 999, type: 'warrior', owner: 1, q: theirs.q, r: theirs.r, hp: 10, turn: s.turn }], []];
  const withGhost = minimapInfo(s, 0).cells.find((c) => c.q === theirs.q && c.r === theirs.r);
  assert.equal(withGhost.unit, undefined);
  assert.equal(withGhost.terrain, null, 'a marker on unexplored land is not drawn');
  assert.equal(withGhost.ghost, undefined);
  s.explored[0] = [...s.explored[0], `${theirs.q},${theirs.r}`].sort();
  const remembered = minimapInfo(s, 0).cells.find((c) => c.q === theirs.q && c.r === theirs.r);
  assert.equal(remembered.ghost, true, 'explored land out of sight shows the marker');
  assert.equal(remembered.fog, true);
  assert.equal(remembered.unit, undefined, 'the enemy capital garrison stays hidden');
  // texts
  assert.equal(minimapText({ explored: 0.643 }), 'Explored 64 % of the map');
  assert.equal(minimapText({ explored: 1 }), 'Whole map explored');
  // without fog everything is known
  const open = createGame({ seed: 31, fog: false });
  const all = minimapInfo(open, 0);
  assert.equal(all.explored, 1);
  assert.equal(all.cells.filter((c) => c.city !== undefined).length, open.cities.length);
  assert.ok(open.units.every((u) => all.cells.find((c) => c.q === u.q && c.r === u.r).unit === u.owner));
  assert.ok(all.cells.every((c) => !c.fog));
  // tap target: scaled to the big map and clamped inside it
  assert.deepEqual(minimapTarget(75, 50, { w: 150, h: 100 }, { w: 900, h: 600 }), { x: 450, y: 300 });
  assert.deepEqual(minimapTarget(-5, 120, { w: 150, h: 100 }, { w: 900, h: 600 }), { x: 0, y: 600 });
});

test('map pins: placed only on explored land, changed and taken away by tapping, carried through going back, validated in saves', async () => {
  const { placePin, pinsOf, pinAt, clearPins, carryPins, pinText, pinTipText, pinLabel } = await import('../src/game.js');
  const { PINS } = await import('../src/rules.js');
  const s = createGame({ seed: 31 });
  assert.deepEqual(s.pins, [[], []]);
  assert.equal(s.version, STATE_VERSION);
  const own = s.units.find((u) => u.owner === 0);
  const mine = s.cities.find((c) => c.owner === 0);
  const theirs = s.cities.find((c) => c.owner === 1);
  // unexplored land, off the map, an unknown kind: refused, nothing changes
  assert.equal(exploredTiles(s, 0).has(key(theirs.q, theirs.r)), false);
  assert.match(placePin(s, 0, theirs.q, theirs.r, 'attack').reason, /explored/);
  assert.equal(placePin(s, 0, 999, 999, 'attack').reason, 'off the map');
  assert.equal(placePin(s, 0, own.q, own.r, 'party').reason, 'unknown pin');
  assert.deepEqual(s.pins, [[], []]);
  // place → change kind → same kind takes it away
  const r1 = placePin(s, 0, own.q, own.r, 'attack');
  assert.equal(r1.done, 'placed');
  assert.deepEqual(pinAt(s, 0, own.q, own.r), { q: own.q, r: own.r, kind: 'attack' });
  assert.equal(pinAt(s, 1, own.q, own.r), null, 'pins are per player');
  assert.equal(pinText(r1, s, 0), `⚔ Attack pin placed – strike here (1 of ${PINS.max}).`);
  const r2 = placePin(s, 0, own.q, own.r, 'hold');
  assert.equal(r2.done, 'changed');
  assert.equal(pinsOf(s, 0).length, 1);
  assert.equal(pinText(r2, s, 0), `🛡 Hold pin now marks the tile – hold this place (1 of ${PINS.max}).`);
  assert.equal(pinTipText(pinAt(s, 0, own.q, own.r)), '📌 Your pin: Hold – hold this place');
  const r3 = placePin(s, 0, own.q, own.r, 'hold');
  assert.equal(r3.done, 'removed');
  assert.equal(pinText(r3, s, 0), `Hold pin taken away (0 of ${PINS.max}).`);
  assert.equal(pinAt(s, 0, own.q, own.r), null);
  assert.equal(pinText({ reason: 'pins go only on land you have explored' }), "Can't place a pin: pins go only on land you have explored.");
  // the limit: max pins on explored tiles, the next one is refused, an existing one can still change
  const known = [...exploredTiles(s, 0)].map((k) => s.tiles[k]);
  for (const t of known.slice(0, PINS.max)) assert.equal(placePin(s, 0, t.q, t.r, 'note').done, 'placed');
  const extra = known[PINS.max];
  assert.match(placePin(s, 0, extra.q, extra.r, 'note').reason, /all 6 pins are placed/);
  assert.equal(placePin(s, 0, known[0].q, known[0].r, 'danger').done, 'changed');
  assert.equal(pinsOf(s, 0).length, PINS.max);
  // labels name the nearest known city, never one in the fog
  assert.equal(pinLabel(s, 0, { q: mine.q, r: mine.r, kind: 'note' }), `★ Note · on ${mine.name}`);
  const near = known.find((t) => distance(t, mine) === 2);
  assert.equal(pinLabel(s, 0, { q: near.q, r: near.r, kind: 'danger' }), `⚠ Danger · 2 tiles from ${mine.name}`);
  assert.ok(!pinLabel(s, 0, { q: theirs.q, r: theirs.r, kind: 'attack' }).includes(theirs.name), 'the unexplored enemy capital is not named');
  // minimap shows the pins on explored tiles
  const info = minimapInfo(s, 0);
  assert.equal(info.cells.filter((c) => c.pin).length, PINS.max);
  assert.equal(info.cells.find((c) => c.q === known[0].q && c.r === known[0].r).pin, 'danger');
  assert.equal(minimapInfo(s, 1).cells.filter((c) => c.pin).length, 0, 'the other side sees none');
  // a save keeps them; damaged pins are refused
  const loaded = importGame(exportGame(s, 'x')).state;
  assert.deepEqual(loaded.pins, s.pins);
  for (const bad of [{ pins: 'x' }, { pins: [[]] }, { pins: [[{ q: 999, r: 0, kind: 'note' }], []] }, { pins: [[{ q: own.q, r: own.r, kind: 'party' }], []] },
    { pins: [[{ q: own.q, r: own.r, kind: 'note' }, { q: own.q, r: own.r, kind: 'hold' }], []] },
    { pins: [Array.from({ length: PINS.max + 1 }, (_, i) => ({ q: known[i].q, r: known[i].r, kind: 'note' })), []] }]) {
    assert.match(importGame(JSON.stringify({ ...cloneState(s), ...bad })).error, /bad map pins/);
  }
  // an old save (version 43) gets empty pins
  const old = cloneState(s);
  old.version = 43;
  delete old.pins;
  assert.deepEqual(migrateState(old).pins, [[], []]);
  assert.equal(stateProblem(migrateState(cloneState(old))), null);
  // going back keeps the pins placed since: carried from the newer state into the older one
  const earlier = createGame({ seed: 31 });
  carryPins(s, earlier, 0);
  assert.deepEqual(earlier.pins[0], s.pins[0]);
  assert.notEqual(earlier.pins[0][0], s.pins[0][0], 'a copy, not shared');
  assert.deepEqual(earlier.pins[1], []);
  // clearing
  assert.equal(clearPins(s, 0), PINS.max);
  assert.deepEqual(pinsOf(s, 0), []);
  assert.equal(clearPins(s, 0), 0);
  // a turn where only pins changed has nothing to take back
  const t = createGame({ seed: 31 });
  const cp = turnCheckpoint(t, 'v');
  placePin(t, 0, own.q, own.r, 'attack');
  assert.equal(restartCheck(cp, t).reason, 'nothing to take back yet');
  // no fog: every tile is known
  const open = createGame({ seed: 31, fog: false });
  assert.equal(placePin(open, 0, theirs.q, theirs.r, 'attack').done, 'placed');
  // pin mode taps: always a pin action, no touch confirmation, even on a unit
  assert.deepEqual(decideTap(s, { selectedId: own.id, pinKind: 'hold', confirm: true }, own.q, own.r), { type: 'pin', q: own.q, r: own.r, kind: 'hold' });
  assert.notEqual(decideTap(s, { selectedId: own.id }, own.q, own.r).type, 'pin');
  // the . key toggles pin mode
  assert.deepEqual(keyAction('.'), { type: 'pins' });
});

test('cities panel: known cities only, own first, garrisons in sight, who gets to the gates soonest', () => {
  const s = createGame({ seed: 31 });
  const before = JSON.stringify(s);
  const list = cityList(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  const explored = exploredTiles(s, 0);
  const known = s.cities.filter((c) => explored.has(`${c.q},${c.r}`));
  assert.equal(list.rows.length, known.length, 'only cities on explored land');
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const theirs = s.cities.find((c) => c.owner === 1);
  assert.equal(list.rows.some((r) => r.id === theirs.id), false, 'the enemy capital in the unexplored fog is not listed');
  const first = list.rows[0];
  assert.equal(first.id, cap.id);
  assert.equal(first.side, 'mine');
  assert.equal(first.income, cityIncome(cap, s));
  const guard = unitAt(s, cap.q, cap.r);
  assert.equal(first.garrison, guard && guard.owner === 0 ? guard.type : null);
  assert.equal(first.threat, 0);
  assert.equal(first.encircled, false);
  assert.equal(cityRowText(first).title, `${cap.name} ★`);
  assert.ok(cityRowText(first).detail.startsWith(`+${first.income} gold · `));
  // an enemy next to the capital makes it threatened
  const spot = neighbors(cap.q, cap.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  const raider = spawnUnit(s, 'warrior', 1, spot.q, spot.r);
  const threatened = cityList(s, 0).rows[0];
  assert.equal(threatened.threat, 1);
  assert.ok(cityRowText(threatened).detail.includes('⚠ 1 enemy near'));
  s.units = s.units.filter((u) => u.id !== raider.id);
  // the enemy capital, explored but out of sight: listed, garrison unknown
  s.explored[0] = [...s.explored[0], `${theirs.q},${theirs.r}`].sort();
  const far = cityList(s, 0).rows.find((r) => r.id === theirs.id);
  assert.equal(far.side, 'enemy');
  assert.equal(far.inSight, false);
  assert.equal(far.garrison, undefined, 'nothing told about a garrison out of sight');
  assert.equal(far.near.name, cap.name);
  assert.equal(far.near.dist, distance(cap, theirs));
  assert.ok(cityRowText(far).detail.startsWith(`AI capital · ${far.near.dist} tiles from ${cap.name} · garrison not in sight · `));
  // without fog every city is known: own first, the others nearest first, the counts add up
  const open = createGame({ seed: 31, fog: false });
  const all = cityList(open, 0);
  assert.equal(all.rows.length, open.cities.length);
  assert.deepEqual(all.counts, { mine: 1, enemy: 1, neutral: open.cities.length - 2 });
  assert.equal(cityListText(all.counts), `1 yours · 1 enemy · ${open.cities.length - 2} neutral`);
  const others = all.rows.slice(1);
  assert.ok(others.every((r) => r.side !== 'mine'));
  for (let i = 1; i < others.length; i++) assert.ok(others[i - 1].near.dist <= others[i].near.dist, 'nearest first');
  // the reach is a real route: the unit it names gets to a gate tile in exactly that many turns
  for (const r of others) {
    assert.ok(r.reach, `${r.name} can be reached`);
    const unit = open.units.find((u) => u.id === r.reach.unitId);
    assert.equal(unit.owner, 0);
    const c = open.cities.find((x) => x.id === r.id);
    const gates = [c, ...neighbors(c.q, c.r)];
    assert.ok(gates.some((g) => planRoute(open, unit, g.q, g.r)?.turns === r.reach.turns), `${r.name}: ${r.reach.turns} turns`);
    assert.ok(cityRowText(r).detail.includes(`your ${r.reach.title} gets there`));
  }
  // a unit standing next to a city is at its gates; with no units there is no way
  const neutral = open.cities.find((c) => c.owner === null);
  const gate = neighbors(neutral.q, neutral.r).find((n) => isPassable(open, n.q, n.r) && !unitAt(open, n.q, n.r));
  const scout = spawnUnit(open, 'scout', 0, gate.q, gate.r);
  assert.deepEqual(cityReach(open, neutral, 0), { unitId: scout.id, title: 'Scout', turns: 0 });
  assert.ok(cityRowText(cityList(open, 0).rows.find((r) => r.id === neutral.id)).detail.endsWith('your Scout is at its gates'));
  open.units = open.units.filter((u) => u.owner !== 0);
  assert.equal(cityReach(open, neutral, 0), null);
  assert.ok(cityRowText(cityList(open, 0).rows.find((r) => r.id === neutral.id)).detail.endsWith('no known way there'));
  // exact texts
  assert.deepEqual(cityRowText({ name: 'Oakford', capital: false, size: 2, side: 'mine', income: 5, garrison: null, encircled: true, threat: 3, unrest: 1 }),
    { title: 'Oakford · size 2', detail: '+5 gold · empty · ⛓ encircled · ⚠ 3 enemies near · 🔥 unrest 1 turn' });
  assert.deepEqual(cityRowText({ name: 'Mill', capital: false, size: 1, side: 'neutral', owner: null, near: { name: 'Oakford', dist: 1 }, garrison: 'archer',
    reach: { unitId: 1, title: 'Aldric (Warrior)', turns: 4 } }),
  { title: 'Mill', detail: 'Neutral · 1 tile from Oakford · Archer inside · your Aldric (Warrior) gets there in 4 turns' });
  assert.equal(cityListText({ mine: 0, enemy: 0, neutral: 0 }), 'none known');
});

test('map key: every kind of sign on known land, its meaning by the rules in force, nearest places first', () => {
  const s = createGame({ seed: 31, seasons: true, faction: 'kingdom' });
  s.turn = 4; // summer: rivers neither swollen nor frozen
  const visible = visibleTiles(s, 0);
  // a far tile explored earlier but out of sight now
  const fogTile = Object.values(s.tiles).filter((t) => !visible.has(`${t.q},${t.r}`) && TERRAIN[t.terrain].passable)
    .sort((a, b) => a.q - b.q || a.r - b.r)[0];
  s.explored[0] = [...s.explored[0], `${fogTile.q},${fogTile.r}`].sort();
  const explored = exploredTiles(s, 0);
  const known = Object.values(s.tiles).filter((t) => explored.has(`${t.q},${t.r}`));
  const hidden = Object.values(s.tiles).filter((t) => !explored.has(`${t.q},${t.r}`) && t.terrain === 'plains');
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const plains = known.filter((t) => t.terrain === 'plains' && !t.road && !t.resource && !cityAt(s, t.q, t.r))
    .sort((a, b) => distance(a, cap) - distance(b, cap));
  assert.ok(plains.length >= 4 && hidden.length >= 1);
  // field works on known land, and a farm in the unexplored fog that must not show
  plains[0].farm = true;
  plains[1].stockade = true;
  plains[2].beacon = true;
  plains[3].felled = true;
  plains[3].sapling = s.turn;
  hidden[0].farm = true;
  // a last-seen marker on the known tile out of sight
  if (!s.sightings) s.sightings = [[], []];
  s.sightings[0] = [{ q: fogTile.q, r: fogTile.r, type: 'horseman', owner: 1, hp: 10, turn: s.turn, left: false }];
  const before = JSON.stringify(s);
  const rows = mapKey(s, 0, { q: cap.q, r: cap.r });
  assert.equal(JSON.stringify(s), before, 'pure');
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  // order follows MAP_KEY, nothing that isn't on the map
  assert.deepEqual(rows.map((r) => r.id), MAP_KEY.order.filter((id) => byId[id]));
  for (const r of rows) {
    assert.equal(r.count, r.spots.length);
    assert.equal(r.name, MAP_KEY.kinds[r.id].name);
    assert.ok(r.spots.every((p) => explored.has(`${p.q},${p.r}`)), `${r.id}: only known land`);
    for (let i = 1; i < r.spots.length; i++) assert.ok(distance(r.spots[i - 1], cap) <= distance(r.spots[i], cap), `${r.id}: nearest first`);
  }
  // terrain counts are exactly the known tiles of each kind
  for (const t of Object.keys(TERRAIN)) {
    const n = known.filter((x) => x.terrain === t).length;
    assert.equal(byId[t] ? byId[t].count : 0, n, t);
  }
  assert.deepEqual(byId.farm.spots, [{ q: plains[0].q, r: plains[0].r }], 'the farm in the fog of the unknown is not listed');
  assert.equal(byId.stockade.count, 1);
  assert.equal(byId.beacon.count, 1);
  assert.equal(byId.sapling.count, 1);
  assert.equal(byId.stumps.count, 1);
  assert.deepEqual(byId.sighting.spots, [{ q: fogTile.q, r: fogTile.r }]);
  assert.equal(byId.pillaged, undefined);
  // exact meanings from the rules
  assert.equal(byId.plains.text, 'costs 1 move to enter');
  assert.equal(mapKeyText(s, 0, 'forest'), 'costs 2 moves to enter · defense +25 % · +25 % more against archers and catapults · no cavalry charge into it · warriors and spearmen ambush from it: +20 % attack on units in the open · horsemen get no defense from it outside a city');
  assert.equal(mapKeyText(s, 0, 'hills'), 'costs 2 moves to enter · defense +50 % · +20 % attack on units below · archers and catapults here shoot 1 tile farther');
  assert.equal(mapKeyText(s, 0, 'mountain'), 'impassable');
  assert.equal(mapKeyText(s, 0, 'river'), 'crossing costs +1 move · defense +25 % against melee across it · frozen in winter');
  assert.equal(mapKeyText(s, 0, 'stockade'), 'units of whoever holds the land defend +25 % and are safe from charges');
  assert.equal(mapKeyText(s, 0, 'beacon'), 'whoever holds the land sees 3 tiles around it (4 on hills)');
  assert.equal(mapKeyText(s, 0, 'horses'), 'horsemen recruited in the city whose territory it lies in are 4 gold cheaper');
  // the season and the faction change the meaning
  s.turn = 1;
  assert.equal(mapKeyText(s, 0, 'river'), 'crossing costs +2 moves (spring thaw) · defense +25 % against melee across it · frozen in winter');
  s.turn = 10;
  assert.equal(mapKeyText(s, 0, 'river'), 'frozen now (winter): free to cross and no defense bonus');
  const folk = createGame({ seed: 31, faction: 'forest' });
  assert.equal(mapKeyText(folk, 0, 'forest'), 'costs 1 move to enter · defense +50 % · +25 % more against archers and catapults · no cavalry charge into it · warriors and spearmen ambush from it: +20 % attack on units in the open · horsemen get no defense from it outside a city');
  // a pillaged resource shows while it burns; a ruin only while the viewer believes in it
  const open = createGame({ seed: 31, fog: false });
  const res = Object.values(open.tiles).find((t) => t.resource);
  res.pillagedUntil = open.turn + 2;
  const ruin = Object.values(open.tiles).find((t) => t.ruin);
  const all = mapKey(open, 0);
  assert.deepEqual(all.find((r) => r.id === 'pillaged').spots, [{ q: res.q, r: res.r }]);
  const ruins = Object.values(open.tiles).filter((t) => t.ruin).length;
  assert.equal(all.find((r) => r.id === 'ruin').count, ruins);
  delete ruin.ruin;
  ruin.ruinGone = [1];
  assert.equal(mapKey(open, 0).find((r) => r.id === 'ruin').count, ruins, 'looted in the fog by the AI: still believed');
  assert.equal(mapKey(open, 1).find((r) => r.id === 'ruin')?.count ?? 0, ruins - 1, 'the AI knows it looted it');
  // a bridge is a road tile with a road across a river edge
  const bridges = Object.values(open.tiles).filter((t) => t.road && (t.rivers || []).some((d) => {
    const n = open.tiles[`${t.q + DIRS[d][0]},${t.r + DIRS[d][1]}`];
    return n && n.road;
  }));
  assert.equal(all.find((r) => r.id === 'bridge')?.count ?? 0, bridges.length);
  // without an origin: map order; summary texts
  assert.equal(mapKeySummary(all), `${all.length} kinds on your map`);
  assert.equal(mapKeySummary([]), 'nothing known');
  assert.deepEqual(keyAction(','), { type: 'mapKey' });
});

test('final score and records', () => {
  const s = createGame({ seed: 7, size: 'small', difficulty: 'hard' });
  assert.equal(gameScore(s, 0), null, 'no score while the game goes on');
  assert.equal(recordEntry(s), null);
  assert.equal(scorePar(s), 20);
  assert.equal(scorePar(createGame({ seed: 7, size: 'large' })), 45);
  assert.equal(scorePar(createGame({ seed: 7, cols: 9, rows: 9, neutralCities: 1 })), 18, 'custom size: tiles ÷ 4.5');
  // a won game on Hard in round 14: 1000 + 6 × 15 + cities, captures, kills, losses
  s.turn = 14;
  s.winner = 0;
  for (const c of s.cities) c.owner = 0;
  s.stats = { kills: [5, 2], losses: [2, 5], captures: [2, 0] };
  const before = JSON.stringify(s);
  const sc = gameScore(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  const cities = s.cities.length;
  const base = 1000 + 6 * 15 + cities * 40 + 2 * 25 + 5 * 10 - 2 * 5;
  assert.equal(sc.base, base);
  assert.equal(sc.total, Math.round(base * 1.5));
  assert.equal(sc.won, true);
  assert.deepEqual(sc.parts.map((p) => p.id), ['victory', 'speed', 'cities', 'captures', 'kills', 'losses']);
  assert.deepEqual(scoreLines(sc), ['Victory +1000', 'Rounds under par 20 (6 × 15) +90', `Cities held (${cities} × 40) +${cities * 40}`,
    'Cities taken (2 × 25) +50', 'Enemy units destroyed (5 × 10) +50', 'Own units lost (2 × 5) −10', '× 1.5 Hard']);
  // the other side's view, a slow victory (no speed points) and a defeat with more losses than gains: never below 0
  const ai = gameScore(s, 1);
  assert.equal(ai.won, false);
  assert.equal(ai.total, 0);
  assert.deepEqual(scoreLines(ai), ['Enemy units destroyed (2 × 10) +20', 'Own units lost (5 × 5) −25', 'Never below 0', '× 1.5 Hard']);
  s.turn = 25;
  assert.equal(gameScore(s, 0).parts.find((p) => p.id === 'speed'), undefined);
  // Easy and no fog scale it down
  const easy = createGame({ seed: 7, size: 'small', difficulty: 'easy', fog: false });
  easy.winner = 0; easy.turn = 20;
  for (const c of easy.cities) c.owner = 0;
  assert.equal(gameScore(easy, 0).total, Math.round((1000 + easy.cities.length * 40) * 0.6 * 0.8));
  assert.deepEqual(gameScore(easy, 0).factors.map((f) => f.id), ['difficulty', 'fog']);
  // a game played out by the AI on both sides scores consistently with its stats
  const g = createGame({ seed: 3, size: 'small', fog: false });
  for (let i = 0; i < 400 && g.winner === null; i++) { runAITurn(g); endTurn(g); }
  assert.notEqual(g.winner, null);
  const gs = gameScore(g, 0);
  assert.equal(gs.total, Math.round(Math.max(0, gs.base) * 0.8), 'Normal ×1, no fog ×0.8');
  assert.equal(gs.base, gs.parts.reduce((a, p) => a + p.points, 0));
  assert.equal(gs.won, g.winner === 0);

  // records: one entry per game, its best; best first; at most 8; junk dropped
  const e1 = recordEntry(s, '1.0.0', '2026-12-01T10:00:00.000Z');
  assert.equal(e1.game, gameKey(s));
  assert.equal(e1.score, gameScore(s, 0).total);
  assert.equal(e1.won, true);
  assert.equal(e1.size, 'small');
  assert.equal(e1.difficulty, 'hard');
  const r1 = addRecord([], e1);
  assert.equal(r1.place, 1);
  assert.equal(r1.previous, null);
  assert.equal(recordBannerText(gameScore(s, 0), r1), `Score ${e1.score} – a new best!`);
  // the same game again with a lower score: not kept, the banner names the best
  const lower = { ...e1, score: e1.score - 100, when: '2026-12-02T10:00:00.000Z' };
  const r2 = addRecord(r1.list, lower);
  assert.equal(r2.place, null);
  assert.equal(r2.previous, e1.score);
  assert.deepEqual(r2.list, [e1]);
  assert.equal(recordBannerText({ total: lower.score }, r2), `Score ${lower.score} (your best on this map is ${e1.score}).`);
  // a better score replaces it
  const higher = { ...e1, score: e1.score + 100, when: '2026-12-03T10:00:00.000Z' };
  const r3 = addRecord(r2.list, higher);
  assert.equal(r3.place, 1);
  assert.deepEqual(r3.list, [higher]);
  // other games fill the list up to 8, ordered by score
  let list = r3.list;
  for (let i = 0; i < 9; i++) {
    list = addRecord(list, { ...e1, game: `other-${i}`, score: 100 * (i + 1), when: `2026-12-0${i + 1}T00:00:00.000Z` }).list;
  }
  assert.equal(list.length, 8);
  assert.deepEqual(list.map((r) => r.score), [higher.score, 900, 800, 700, 600, 500, 400, 300]);
  const third = addRecord(list, { ...e1, game: 'third', score: 850, when: '2026-12-10T00:00:00.000Z' });
  assert.equal(third.place, 3);
  assert.equal(recordBannerText({ total: 850 }, third), 'Score 850 – 3rd in your records.');
  const out = addRecord(list, { ...e1, game: 'low', score: 10, when: '2026-12-10T00:00:00.000Z' });
  assert.equal(out.place, null);
  assert.equal(out.previous, null);
  assert.equal(recordBannerText({ total: 10 }, out), 'Score 10.');
  assert.equal(recordBannerText(null, out), '');
  // equal scores: the earlier one first
  const tie = addRecord(list, { ...e1, game: 'tie', score: 900, when: '2026-12-31T00:00:00.000Z' });
  assert.equal(tie.place, 3);
  // junk and duplicates are cleaned
  assert.deepEqual(cleanRecords('nope'), []);
  assert.deepEqual(cleanRecords([null, 5, { game: 'x' }, { ...e1, score: -1 }, { ...e1, score: 1.5 }, lower, e1]), [e1]);
  assert.deepEqual(addRecord([], { game: 'bad' }), { list: [], place: null, previous: null });
  // texts
  assert.deepEqual(recordText(e1), { title: `${e1.score} points`, detail: '🏆 Victory in round 25 · Hard · Small map · Kingdom · map 7' });
  assert.deepEqual(recordText({ ...e1, won: false, score: 1, fog: false, size: '9x9', faction: null, seed: undefined }),
    { title: '1 point', detail: 'Defeat in round 25 · Hard · 9x9 map · no fog' });
  // a different setting is a different game
  assert.notEqual(gameKey(createGame({ seed: 7, size: 'small', difficulty: 'hard', fog: false })), gameKey(createGame({ seed: 7, size: 'small', difficulty: 'hard' })));
  assert.equal(gameKey(createGame({ seed: 7, size: 'small', difficulty: 'hard' })), gameKey(s));
});

test('medals', () => {
  const s = createGame({ seed: 7, size: 'small', difficulty: 'hard' });
  assert.deepEqual(earnedMedals(s, 0), [], 'nothing while the game goes on');
  // a won Hard game with fog in round 14 (par 20) without losses: victory, swift, flawless, iron crown
  s.turn = 14;
  s.winner = 0;
  s.stats = { kills: [3, 0], losses: [0, 3], captures: [2, 0] };
  const before = JSON.stringify(s);
  assert.deepEqual(earnedMedals(s, 0), ['victory', 'swift', 'flawless', 'iron']);
  assert.equal(JSON.stringify(s), before, 'pure');
  // the par round itself still counts as swift, one round later doesn't
  s.turn = 20;
  assert.ok(earnedMedals(s, 0).includes('swift'));
  s.turn = 21;
  assert.ok(!earnedMedals(s, 0).includes('swift'));
  // a loss of one unit takes away flawless; thresholds for conqueror and warlord
  s.stats = { kills: [14, 0], losses: [1, 14], captures: [4, 0] };
  assert.deepEqual(earnedMedals(s, 0), ['victory', 'iron']);
  s.stats = { kills: [15, 0], losses: [1, 15], captures: [5, 0] };
  assert.deepEqual(earnedMedals(s, 0), ['victory', 'conqueror', 'warlord', 'iron']);
  // living legend: one unit with 5 kills (alive or remembered), 4 is not enough
  s.units.find((u) => u.owner === 0).kills = 4;
  assert.ok(!earnedMedals(s, 0).includes('legend'));
  s.fallen = [{ name: 'Aldric', type: 'warrior', owner: 0, xp: 9, kills: 5, fate: 'fell', turn: 9 }];
  assert.ok(earnedMedals(s, 0).includes('legend'));
  // the loser earns only the feats that don't need a victory
  assert.deepEqual(earnedMedals(s, 1), []);
  s.stats.captures[1] = 6;
  assert.deepEqual(earnedMedals(s, 1), ['conqueror']);
  // no fog or another difficulty: no iron crown; a large map: vast realm
  const open = createGame({ seed: 7, size: 'large', difficulty: 'hard', fog: false });
  open.winner = 0; open.turn = 60;
  assert.deepEqual(earnedMedals(open, 0), ['victory', 'flawless', 'vast']);
  const normal = createGame({ seed: 7, size: 'small' });
  normal.winner = 0; normal.turn = 30; normal.stats = { kills: [0, 0], losses: [2, 0], captures: [0, 0] };
  assert.deepEqual(earnedMedals(normal, 0), ['victory']);

  // the collection: first earned are fresh, the same game again adds nothing, a new game counts again
  const first = addMedals({}, normal, '2026-12-01T00:00:00.000Z');
  assert.deepEqual(first.fresh, ['victory']);
  assert.deepEqual(first.again, []);
  assert.deepEqual(first.collection, { victory: { count: 1, first: '2026-12-01T00:00:00.000Z', keys: [gameKey(normal)] } });
  const repeat = addMedals(first.collection, normal, '2026-12-02T00:00:00.000Z');
  assert.deepEqual(repeat.fresh, []);
  assert.deepEqual(repeat.again, []);
  assert.deepEqual(repeat.collection, first.collection);
  const second = addMedals(repeat.collection, open, '2026-12-03T00:00:00.000Z');
  assert.deepEqual(second.fresh, ['flawless', 'vast']);
  assert.deepEqual(second.again, ['victory']);
  assert.equal(second.collection.victory.count, 2);
  assert.equal(second.collection.victory.first, '2026-12-01T00:00:00.000Z', 'keeps the first date');
  assert.deepEqual(addMedals(second.collection, createGame({ seed: 7, size: 'small' }), 'x').fresh, [], 'an unfinished game adds nothing');
  // the key list is capped, the count goes on
  let col = {};
  for (let i = 0; i < 35; i++) {
    const g = createGame({ seed: 100 + i, size: 'small' });
    g.winner = 0; g.turn = 40;
    col = addMedals(col, g, `2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z`).collection;
  }
  assert.equal(col.victory.count, 35);
  assert.equal(col.victory.keys.length, 30);
  // junk is dropped
  assert.deepEqual(cleanMedals(null), {});
  assert.deepEqual(cleanMedals([1]), {});
  assert.deepEqual(cleanMedals({ nope: { count: 1, first: 'x', keys: ['a'] }, victory: { count: 'x', first: 'x', keys: ['a', 'a', 3] }, swift: { first: 'x', keys: [] }, iron: 5 }),
    { victory: { count: 1, first: 'x', keys: ['a'] } });
  // rows: held ones first, in kinds order, then the rest; summary and banner texts
  const rows = medalRows(second.collection);
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.slice(0, 3).map((r) => [r.id, r.held, r.count]), [['victory', true, 2], ['flawless', true, 1], ['vast', true, 1]]);
  assert.ok(rows.slice(3).every((r) => !r.held && r.count === 0 && r.first === null));
  assert.equal(rows.find((r) => r.id === 'swift').text, "Win by the map's par round.");
  assert.equal(medalSummary(second.collection), '3 of 8');
  assert.equal(medalSummary({}), '0 of 8');
  assert.equal(medalBannerText([]), '');
  assert.equal(medalBannerText(['swift']), '🎖 New medal: Swift campaign!');
  assert.equal(medalBannerText(['flawless', 'warlord', 'bogus']), '🎖 New medals: Not one lost, Warlord!');
  // a real AI-vs-AI game: the medals agree with its stats
  const g = createGame({ seed: 3, size: 'small', fog: false });
  for (let i = 0; i < 400 && g.winner === null; i++) { runAITurn(g); endTurn(g); }
  const got = earnedMedals(g, 0);
  assert.equal(got.includes('victory'), g.winner === 0);
  assert.equal(got.includes('warlord'), g.stats.kills[0] >= 15);
  assert.ok(!got.includes('iron'), 'no fog → no iron crown');
});

test('career', () => {
  const g = (seed, opts, end) => {
    const s = createGame({ seed, size: 'small', ...opts });
    Object.assign(s, end);
    return s;
  };
  assert.equal(careerEntry(createGame({ seed: 7, size: 'small' })), null, 'nothing while the game goes on');
  const won = g(7, { difficulty: 'hard' }, { winner: 0, turn: 14, stats: { kills: [6, 1], losses: [1, 6], captures: [2, 0] } });
  const before = JSON.stringify(won);
  const e1 = careerEntry(won, '2026-12-01T00:00:00.000Z');
  assert.equal(JSON.stringify(won), before, 'pure');
  assert.deepEqual(e1, { game: gameKey(won), won: true, difficulty: 'hard', size: 'small', turn: 14, kills: 6, losses: 1, when: '2026-12-01T00:00:00.000Z' });
  // add: new, the same result again, an updated result for the same game (keeps its place and first date)
  let r = addCareer([], e1);
  assert.equal(r.change, 'new');
  assert.equal(addCareer(r.list, { ...e1, when: 'later' }).change, 'same');
  const lost = careerEntry(g(8, {}, { winner: 1, turn: 22, stats: { kills: [2, 5], losses: [5, 2], captures: [0, 1] } }), '2026-12-02T00:00:00.000Z');
  r = addCareer(r.list, lost);
  const won2 = careerEntry(g(9, {}, { winner: 0, turn: 18, stats: { kills: [4, 0], losses: [0, 4], captures: [1, 0] } }), '2026-12-03T00:00:00.000Z');
  r = addCareer(r.list, won2);
  const won3 = careerEntry(g(10, { size: 'medium' }, { winner: 0, turn: 25 }), '2026-12-04T00:00:00.000Z');
  r = addCareer(r.list, won3);
  assert.equal(r.list.length, 4);
  let sum = careerSummary(r.list);
  assert.deepEqual({ ...sum, byDifficulty: undefined, fastest: undefined },
    { games: 4, wins: 3, losses: 1, rate: 75, streak: 2, best: 2, kills: 12, lost: 6, byDifficulty: undefined, fastest: undefined });
  assert.deepEqual(sum.byDifficulty, { easy: { wins: 0, losses: 0 }, normal: { wins: 2, losses: 1 }, hard: { wins: 1, losses: 0 } });
  assert.deepEqual(sum.fastest, { small: 14, medium: 25 });
  assert.deepEqual(careerLines(sum), [
    '4 games finished: 3 victories, 1 defeat (75 % won)',
    'Win streak: 2 in a row (best 2)',
    'By difficulty (won–lost): Normal 2–1 · Hard 1–0',
    'Fastest victory: Small round 14 · Medium round 25',
    'Enemy units destroyed: 12 · own units lost: 6',
  ]);
  assert.equal(careerBannerText(sum, true), '🔥 2 wins in a row!');
  assert.equal(careerBannerText(sum, false), '');
  // the lost game played again from an earlier turn and won: replaced in place, the streak runs through it
  const redo = addCareer(r.list, { ...lost, won: true, turn: 24, when: '2026-12-05T00:00:00.000Z' });
  assert.equal(redo.change, 'updated');
  assert.equal(redo.list[1].when, '2026-12-02T00:00:00.000Z', 'keeps the place and the first date');
  sum = careerSummary(redo.list);
  assert.equal(sum.wins, 4);
  assert.equal(sum.streak, 4);
  assert.equal(sum.best, 4);
  assert.equal(careerBannerText(sum, true), '🔥 4 wins in a row!');
  // a defeat at the end breaks the streak, the best stays
  const last = careerEntry(g(11, { difficulty: 'easy' }, { winner: 1, turn: 9 }), '2026-12-06T00:00:00.000Z');
  sum = careerSummary(addCareer(redo.list, last).list);
  assert.equal(sum.streak, 0);
  assert.equal(sum.best, 4);
  assert.equal(careerLines(sum)[1], 'Win streak: none now (best 4)');
  assert.deepEqual(careerLines(careerSummary([])), []);
  assert.equal(careerLines(careerSummary([lost]))[0], '1 game finished: 0 victories, 1 defeat (0 % won)');
  assert.equal(careerBannerText(careerSummary([e1]), true), '', 'one win is no streak yet');
  // junk is dropped, duplicates merged, the list capped at the newest
  assert.deepEqual(cleanCareer(null), []);
  assert.deepEqual(cleanCareer([1, null, { game: 'x' }, { ...e1, turn: 0 }, { ...e1, kills: -1 }]), []);
  assert.equal(cleanCareer([e1, { ...e1, won: false, when: 'z' }]).length, 1);
  assert.equal(cleanCareer([e1, { ...e1, won: false, when: 'z' }])[0].won, false);
  assert.equal(cleanCareer([{ ...e1, difficulty: 'bogus' }])[0].difficulty, 'normal');
  assert.equal(addCareer([], { bad: 1 }).change, null);
  const many = Array.from({ length: 205 }, (_, i) => ({ ...e1, game: `g${i}`, when: `t${i}` }));
  const capped = cleanCareer(many);
  assert.equal(capped.length, 200);
  assert.equal(capped[0].game, 'g5', 'the oldest are dropped');
  // a real AI-vs-AI game: its entry agrees with its stats
  const real = createGame({ seed: 3, size: 'small', fog: false });
  for (let i = 0; i < 400 && real.winner === null; i++) { runAITurn(real); endTurn(real); }
  const re = careerEntry(real, 'x');
  assert.equal(re.won, real.winner === 0);
  assert.equal(re.kills, real.stats.kills[0]);
  assert.equal(careerSummary([re]).games, 1);
});

test('daily challenge', () => {
  // the local calendar day
  assert.equal(dailyDay(new Date(2026, 11, 3, 23, 59)), '2026-12-03');
  assert.equal(dailyDay(new Date(2027, 0, 1, 0, 0)), '2027-01-01');
  // malformed and impossible days
  for (const bad of [null, '', '2026-12-3', '2026-13-01', '2027-02-29', 'today', 20261213]) {
    assert.equal(dailyChallenge(bad), null, String(bad));
    assert.equal(dailyKey(bad), null);
    assert.equal(dailyText(bad), '');
  }
  assert.ok(dailyChallenge('2028-02-29'), 'leap day exists');
  // deterministic, valid, and different from day to day
  const days = [];
  for (let i = 1; i <= 60; i++) days.push(`2026-${String(Math.ceil(i / 30) + 9).padStart(2, '0')}-${String(((i - 1) % 30) + 1).padStart(2, '0')}`);
  const seeds = new Set();
  const sizes = new Set();
  const factions = new Set();
  const diffs = new Set();
  for (const day of days) {
    const o = dailyChallenge(day);
    assert.deepEqual(dailyChallenge(day), o, 'same day, same challenge');
    assert.equal(o.day, day);
    assert.ok(Number.isInteger(o.seed) && o.seed >= 1 && o.seed <= MAX_SEED, 'fits the map number field');
    assert.equal(parseSeed(String(o.seed)).seed, o.seed);
    assert.ok(DAILY.sizes.includes(o.size) && MAP_SIZES[o.size]);
    assert.ok(FACTIONS[o.faction] && FACTIONS[o.aiFaction] && o.faction !== o.aiFaction);
    assert.ok(DAILY.difficulties.includes(o.difficulty));
    assert.equal(o.fog, true);
    seeds.add(o.seed); sizes.add(o.size); factions.add(o.faction); diffs.add(o.difficulty);
  }
  assert.equal(seeds.size, days.length, 'every day its own map');
  assert.equal(sizes.size, new Set(DAILY.sizes).size, 'all sizes come up');
  assert.equal(factions.size, Object.keys(FACTIONS).length, 'all factions come up');
  assert.equal(diffs.size, new Set(DAILY.difficulties).size);
  // the game it starts is recognised by its key, also on the next days, and restarting it keeps it
  const day = '2026-12-13';
  const o = dailyChallenge(day);
  const game = createGame(o);
  assert.equal(game.seed, o.seed);
  assert.equal(game.difficulty, o.difficulty);
  assert.deepEqual(game.factions, [o.faction, o.aiFaction]);
  assert.equal(`${game.cols}x${game.rows}`, `${MAP_SIZES[o.size].cols}x${MAP_SIZES[o.size].rows}`);
  assert.equal(dailyKey(day), gameKey(game));
  assert.equal(dailyOf(game, day), day);
  assert.equal(dailyOf(game, '2026-12-19'), day, 'still the 13th\'s challenge 6 days later');
  assert.equal(dailyOf(game, '2026-12-20'), null, 'a week later forgotten');
  assert.equal(dailyOf(game, '2026-12-12'), null, 'not before its day');
  assert.equal(dailyOf(game, 'nonsense'), null);
  assert.equal(dailyOf(createGame(restartOptions(game)), day), day);
  assert.equal(dailyOf(createGame({ ...o, fog: false }), day), null, 'other settings are not the challenge');
  assert.equal(dailyOf(createGame({ ...o, difficulty: o.difficulty === 'easy' ? 'normal' : 'easy' }), day), null);
  assert.equal(dailyOf(createGame({ seed: 7 }), day), null);
  // across a month and year end
  const nye = createGame(dailyChallenge('2026-12-31'));
  assert.equal(dailyOf(nye, '2027-01-02'), '2026-12-31');
  // texts
  assert.equal(dailyDate(day), '13 Dec');
  assert.equal(dailyDate('2027-01-02'), '2 Jan');
  assert.equal(dailyDate('x'), '');
  assert.equal(dailyText(day), `${MAP_SIZES[o.size].name} map · ${FACTIONS[o.faction].name} · ${DIFFICULTY[o.difficulty].name}`);
  // how the player did: nothing yet, a defeat, then a win (career one entry per game, the record keeps the best)
  const none = dailyResult(day, [], []);
  assert.deepEqual(none, { played: 0, won: false, best: null, bestTurn: null });
  assert.equal(dailyResultText(none), 'Not played yet – the same map for everyone today.');
  assert.equal(dailyResultText(null), 'Not played yet – the same map for everyone today.');
  const k = dailyKey(day);
  const lost = { game: k, won: false, difficulty: o.difficulty, size: o.size, turn: 12, kills: 1, losses: 4, when: '2026-12-13T08:00:00.000Z' };
  const rec = (score, won, turn) => ({ game: k, score, won, turn, seed: o.seed, difficulty: o.difficulty, size: o.size, faction: o.faction, fog: true, when: '2026-12-13T08:00:00.000Z', gameVersion: '' });
  const other = { ...lost, game: gameKey(createGame({ seed: 7 })), won: true, turn: 5 };
  const r1 = dailyResult(day, [rec(0, false, 12)], [lost, other]);
  assert.deepEqual(r1, { played: 1, won: false, best: 0, bestTurn: null });
  assert.equal(dailyResultText(r1), 'Not won yet · best score 0.');
  const r2 = dailyResult(day, [rec(1180, true, 17)], addCareer([lost], { ...lost, won: true, turn: 17, when: '2026-12-13T10:00:00.000Z' }).list);
  assert.deepEqual(r2, { played: 1, won: true, best: 1180, bestTurn: 17 });
  assert.equal(dailyResultText(r2), '🏆 Won in round 17 · best score 1180.');
  assert.equal(dailyResult('2026-12-14', [rec(1180, true, 17)], [lost]).played, 0, 'another day is not this one');
  assert.deepEqual(dailyResult(day, 'junk', { bad: 1 }), none);
});

test('challenge week and daily streak', () => {
  const today = '2026-12-14';
  assert.equal(dailyWeekday(today), 'Mon');
  assert.equal(dailyWeekday('2026-12-13'), 'Sun');
  assert.equal(dailyWeekday('2028-02-29'), 'Tue');
  assert.equal(dailyWeekday('2027-02-29'), '');
  assert.deepEqual(dailyWeek('nonsense', [], []), []);
  assert.deepEqual(dailyStreak('nonsense', []), { current: 0, best: 0 });
  // an empty week: 7 days, oldest first, today last, each the day's own challenge
  const empty = dailyWeek(today, [], []);
  assert.equal(empty.length, DAILY.days);
  assert.deepEqual(empty.map((r) => r.day), ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']);
  assert.deepEqual(empty.map((r) => r.weekday), ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']);
  assert.deepEqual(empty.map((r) => r.today), [false, false, false, false, false, false, true]);
  assert.ok(empty.every((r) => r.status === 'open' && r.text === dailyText(r.day) && r.date === dailyDate(r.day)));
  assert.equal(dailyWeekTip(empty[6]), `Today: ${dailyText(today)}. Not played yet.`);
  assert.equal(dailyWeekTip(empty[0]), `Tue 8 Dec: ${dailyText('2026-12-08')}. Not played yet.`);
  assert.equal(dailyWeekTip(null), '');
  // across a year end
  assert.deepEqual(dailyWeek('2027-01-02', [], []).map((r) => r.day).slice(0, 3), ['2026-12-27', '2026-12-28', '2026-12-29']);
  // results: a career entry per day's challenge
  const entry = (day, won, turn = 20) => {
    const o = dailyChallenge(day);
    return { game: dailyKey(day), won, difficulty: o.difficulty, size: o.size, turn, kills: 3, losses: 1, when: `${day}T12:00:00.000Z` };
  };
  const career = [entry('2026-12-09', true), entry('2026-12-10', false), entry('2026-12-12', true, 15), entry('2026-12-13', true),
    { ...entry('2026-12-11', true), game: gameKey(createGame({ seed: 7 })) }];
  const o12 = dailyChallenge('2026-12-12');
  const records = [{ game: dailyKey('2026-12-12'), score: 900, won: true, turn: 15, seed: o12.seed, difficulty: o12.difficulty,
    size: o12.size, faction: o12.faction, fog: true, when: '2026-12-12T12:00:00.000Z', gameVersion: '' }];
  const week = dailyWeek(today, records, career);
  assert.deepEqual(week.map((r) => r.status), ['open', 'won', 'lost', 'open', 'won', 'won', 'open'], 'an unrelated game counts for no day');
  assert.deepEqual(week[4].result, { played: 1, won: true, best: 900, bestTurn: 15 });
  assert.equal(dailyWeekTip(week[4]), `Sat 12 Dec: ${dailyText('2026-12-12')}. 🏆 Won in round 15 · best score 900.`);
  assert.equal(dailyWeekTip(week[2]), `Thu 10 Dec: ${dailyText('2026-12-10')}. Not won yet.`);
  assert.equal(dailyStatus(null), 'open');
  // streak: today open → counted from yesterday (12th, 13th); the 11th breaks it, the 9th alone is 1
  assert.deepEqual(dailyStreak(today, career), { current: 2, best: 2 });
  assert.equal(dailyStreakText({ current: 2, best: 2 }), '🔥 Daily streak: 2 days won in a row.');
  // winning today extends it
  const withToday = addCareer(career, entry(today, true)).list;
  assert.deepEqual(dailyStreak(today, withToday), { current: 3, best: 3 });
  assert.equal(dailyWeek(today, [], withToday)[6].status, 'won');
  // a missed day played later fills the gap (the 11th won late), losing today's doesn't break it while yesterday holds
  const filled = addCareer(withToday, { ...entry('2026-12-11', true), when: '2026-12-14T15:00:00.000Z' }).list;
  assert.deepEqual(dailyStreak(today, filled), { current: 4, best: 4 }, '11–14; the 10th was lost');
  // two days later with nothing new: the streak is gone, the best stays
  assert.deepEqual(dailyStreak('2026-12-16', withToday), { current: 0, best: 3 });
  assert.equal(dailyStreakText({ current: 0, best: 3 }), 'Best daily streak: 3 days. Win today\'s to start a new one.');
  assert.equal(dailyStreakText({ current: 1, best: 4 }), '🔥 Daily streak: 1 day won in a row (best 4).');
  assert.equal(dailyStreakText({ current: 0, best: 0 }), '');
  assert.equal(dailyStreakText(null), '');
  // a lost day only: no streak; junk career
  assert.deepEqual(dailyStreak(today, [entry('2026-12-13', false)]), { current: 0, best: 0 });
  assert.deepEqual(dailyStreak(today, 'junk'), { current: 0, best: 0 });
  // wins older than the counted window are ignored
  assert.deepEqual(dailyStreak('2028-01-01', [entry('2026-12-13', true)]), { current: 0, best: 0 });
  // every day of the week starts its own recognised game
  for (const row of empty) assert.equal(dailyOf(createGame(dailyChallenge(row.day)), today), row.day);
});

test('share result', () => {
  // the strength strip: ahead / even / behind by SHARE.ahead, at most SHARE.strip squares, first and last kept
  const h = (pairs) => pairs.map(([a, b], i) => ({ turn: i + 1, power: [a, b], cities: [1, 1], gold: [0, 0] }));
  assert.equal(strengthStrip([]), '');
  assert.equal(strengthStrip(h([[10, 10]])), '', 'one turn is no story');
  assert.equal(strengthStrip(null), '');
  assert.equal(strengthStrip(h([[25, 20], [24, 20], [20, 25], [0, 0], [0, 5], [5, 0]])), '🟩🟨🟥🟨🟥🟩');
  assert.equal(strengthStrip(h([[25, 20], [20, 25]]), 1), '🟥🟩', 'from the other side');
  const long = h(Array.from({ length: 37 }, (_, i) => (i < 18 ? [30, 10] : [10, 30])));
  const strip = strengthStrip(long);
  assert.equal([...strip].length, SHARE.strip);
  assert.ok(strip.startsWith('🟩') && strip.endsWith('🟥'));
  assert.equal(strengthStrip([{ turn: 1 }, ...h([[1, 1], [9, 1]])]), '🟨🟩', 'junk entries skipped');

  // nothing while the game goes on
  const day = '2026-12-13';
  const game = createGame({ seed: 4242, size: 'small', difficulty: 'hard', faction: 'horde', aiFaction: 'forest' });
  assert.equal(shareText(game), null);
  // a won game: map number, result, settings, tally, strip
  Object.assign(game, { winner: 0, turn: 14, stats: { kills: [6, 1], losses: [1, 6], captures: [2, 0] },
    history: h([[10, 10], [14, 10], [20, 9]]) });
  const before = JSON.stringify(game);
  const score = gameScore(game, 0);
  const text = shareText(game, { today: day, version: '1.2.3' });
  assert.equal(JSON.stringify(game), before, 'pure');
  assert.equal(text, [
    'Hex Realm v1.2.3 – map 4242',
    `🏆 Victory in round 14 (par ${SCORE.par.small})`,
    'Small map · Horde vs Forest Folk · Hard',
    `🏅 ${score.total} points · ⚔ 6 destroyed · 🏰 2 taken · ✝ 1 lost`,
    `🎯 Play the same game: ${challengeCode(challengeOf(game))}`,
    '🟨🟩🟩',
  ].join('\n'));
  // on a web page the code comes as a link
  assert.match(shareText(game, { url: 'https://example.org/hex/#x' }),
    new RegExp(`\n🎯 Play the same game: https://example\\.org/hex/#play=${challengeCode(challengeOf(game))}\n`));
  // a lost game without fog, no version, a single turn of history and an old game without factions
  Object.assign(game, { winner: 1, fog: false, history: h([[3, 9]]), factions: [null, null], stats: undefined });
  assert.equal(shareText(game), [
    'Hex Realm – map 4242',
    '☠ Defeat in round 14',
    'Small map · Hard · no fog',
    `🏅 ${gameScore(game, 0).total} points · ⚔ 0 destroyed · 🏰 0 taken · ✝ 0 lost`,
  ].join('\n'));
  // a custom map size, one point
  const odd = { ...createGame({ seed: 5, cols: 9, rows: 7 }), winner: 1, turn: 3, stats: { kills: [0, 0], losses: [0, 0], captures: [0, 0] } };
  odd.cities = odd.cities.map((c) => ({ ...c, owner: c.owner === 0 ? 1 : c.owner }));
  assert.match(shareText(odd), /^Hex Realm – map 5\n☠ Defeat in round 3\n9×7 map · /);
  assert.match(shareText(odd), /🏅 0 points/);
  // a day's challenge is named as such (and only while it is recognised)
  const daily = createGame(dailyChallenge(day));
  Object.assign(daily, { winner: 0, turn: 20 });
  assert.match(shareText(daily, { today: day }), /^Hex Realm – 📅 Daily challenge 13 Dec\n🏆 Victory in round 20/);
  assert.match(shareText(daily, { today: '2026-12-19' }), /Daily challenge 13 Dec/);
  assert.match(shareText(daily, { today: '2026-12-20' }), new RegExp(`^Hex Realm – map ${daily.seed}`), 'too old: the map number');
  assert.match(shareText(daily), /– map /, 'no day given');
  assert.ok(shareText(daily, { today: day }).includes(dailyText(day).split(' · ')[0]), 'map size named');
});

test('challenge codes', () => {
  const opts = { seed: 4242, size: 'small', difficulty: 'hard', faction: 'horde', aiFaction: 'forest' };
  const game = createGame(opts);
  const before = JSON.stringify(game);
  const o = challengeOf(game);
  assert.equal(JSON.stringify(game), before, 'pure');
  assert.deepEqual(o, { ...opts, fog: true, happenings: true, seasons: true });
  const code = challengeCode(o);
  assert.match(code, /^HEX-4242-shfh7[a-z]$/);
  // the code starts exactly the same game, also from a link, a pasted message or in other letter case
  assert.deepEqual(parseChallenge(code), o);
  assert.equal(JSON.stringify(createGame(parseChallenge(code))), JSON.stringify(createGame(o)));
  assert.deepEqual(parseChallenge(`Hex Realm – map 4242\n🎯 Play the same game: https://a.b/#play=${code}\n🟩`), o);
  assert.deepEqual(parseChallenge(code.toLowerCase()), o);
  // every size, faction pair, difficulty and rule set round-trips and gives the same game key
  for (const size of Object.keys(MAP_SIZES)) for (const faction of Object.keys(FACTIONS)) for (const aiFaction of Object.keys(FACTIONS)) {
    for (const difficulty of Object.keys(DIFFICULTY)) for (let r = 0; r < 8; r++) {
      const x = { seed: 999999999 - r, size, faction, aiFaction, difficulty, fog: !!(r & 1), happenings: !!(r & 2), seasons: !!(r & 4) };
      assert.deepEqual(parseChallenge(challengeCode(x)), x);
    }
  }
  for (const seed of [0, 7, 123456789]) {
    const g = createGame({ seed, size: 'large', fog: false, happenings: false, seasons: true, faction: 'forest' });
    const back = createGame(parseChallenge(challengeCode(challengeOf(g))));
    assert.equal(gameKey(back), gameKey(g));
    assert.deepEqual(back.tiles, g.tiles);
  }
  // typos and junk are no code
  const typo = code.replace('4242', '4243');
  assert.equal(parseChallenge(typo), null, 'check letter catches a changed number');
  assert.equal(parseChallenge(code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a')), null, 'wrong check letter');
  assert.equal(parseChallenge(code.replace('-4242-', '-04242-')), null, 'leading zero');
  assert.equal(parseChallenge('HEX-1-zzzz7a'), null);
  for (const junk of [null, undefined, '', '4242', 42, 'HEX-', 'HEX-1234567890-smkn7a']) assert.equal(parseChallenge(junk), null);
  // the first valid code in a text wins, an invalid one before it is skipped
  const other = challengeCode({ ...o, seed: 5 });
  assert.equal(parseChallenge(`${typo} ${other} ${code}`).seed, 5);
  // games that can't be told in a code
  assert.equal(challengeOf(createGame({ seed: 5, cols: 9, rows: 7 })), null, 'custom size');
  assert.equal(challengeOf({ ...game, factions: [null, null] }), null, 'old game without factions');
  assert.equal(challengeOf({ ...game, seed: 1e10 }), null);
  assert.equal(challengeOf({ ...game, cities: game.cities.slice(1) }), null, 'odd city count');
  assert.equal(challengeOf(null), null);
  assert.equal(challengeOf({ ...game, difficulty: 'weird' }).difficulty, 'normal');
  assert.equal(challengeCode(null), null);
  assert.equal(challengeCode({ ...o, size: 'huge' }), null);
  assert.equal(challengeCode({ ...o, seed: -1 }), null);
  assert.equal(challengeCode({ ...o, faction: 'toString' }), null);
  // the daily challenge has a code too
  const daily = dailyChallenge('2026-12-13');
  assert.equal(gameKey(createGame(parseChallenge(challengeCode(daily)))), dailyKey('2026-12-13'));
  // links only for pages on the web, the old fragment replaced
  assert.equal(challengeLink(code, 'https://vcernoch.github.io/game123/?x=1#old'), `https://vcernoch.github.io/game123/?x=1#${CHALLENGE.hashKey}=${code}`);
  assert.equal(challengeLink(code, 'http://127.0.0.1:8080/'), `http://127.0.0.1:8080/#play=${code}`);
  assert.equal(challengeLink(code, 'file:///home/x/index.html'), null);
  assert.equal(challengeLink(null, 'https://a.b/'), null);
  assert.equal(challengeLink(code, null), null);
  // the description
  assert.equal(challengeText(o), 'map 4242 · Small map · Horde vs Forest Folk · Hard');
  assert.equal(challengeText({ ...o, fog: false, happenings: false, seasons: false }),
    'map 4242 · Small map · Horde vs Forest Folk · Hard · no fog · no events · no seasons');
  assert.equal(challengeText(null), '');
});

test('a friend\'s result to beat', () => {
  // a friend's finished game gives the share text a rival is read from
  const opts = { seed: 4242, size: 'small', difficulty: 'hard', faction: 'horde', aiFaction: 'forest' };
  const friend = createGame(opts);
  Object.assign(friend, { winner: 0, turn: 14, stats: { kills: [6, 1], losses: [1, 6], captures: [2, 0] } });
  const theirs = gameScore(friend, 0).total;
  const shared = shareText(friend, { url: 'https://example.org/hex/' });
  const rival = parseRival(shared);
  assert.deepEqual(rival, { won: true, turn: 14, score: theirs });
  // a text input joins the lines: still read
  assert.deepEqual(parseRival(shared.replace(/\n/g, '')), rival);
  assert.equal(rivalText(rival), `${theirs} points (victory in round 14)`);
  assert.equal(rivalText({ won: false, turn: 3, score: 1 }), '1 point (defeat in round 3)');
  // no code, a bare code, a broken result or junk: no rival
  assert.equal(parseRival(shared.replace(/HEX-\S+/, '')), null, 'without a code it is not a result of a game');
  assert.equal(parseRival(challengeCode(challengeOf(friend))), null, 'a bare code carries no result');
  assert.equal(parseRival(shared.replace(/🏅 \d+ points/, '')), null, 'no points');
  assert.equal(parseRival(shared.replace('🏆 Victory', '☠ Victory')), null, 'mixed-up result');
  for (const junk of [null, undefined, '', 42]) assert.equal(parseRival(junk), null);
  for (const bad of [null, {}, { won: 1, turn: 3, score: 5 }, { won: true, turn: 0, score: 5 }, { won: true, turn: 3, score: -1 },
    { won: true, turn: 3.5, score: 5 }, { won: true, turn: 3, score: 1e9 }]) assert.equal(cleanRival(bad), null);

  // the challenge starts with the rival kept in the game (same map as without)
  const game = createGame({ ...parseChallenge(shared), rival: parseRival(shared) });
  assert.deepEqual(game.rival, rival);
  assert.deepEqual(game.tiles, createGame(opts).tiles);
  assert.equal(createGame(opts).rival, null);
  assert.equal(createGame({ ...opts, rival: { won: 'yes' } }).rival, null, 'junk rival dropped');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(game))), null, 'a game with a rival is a valid save');
  assert.match(String(stateProblem({ ...JSON.parse(JSON.stringify(game)), rival: { won: true, turn: -2, score: 5 } })), /friend/);
  // old saves get no rival
  const old = JSON.parse(JSON.stringify(game));
  delete old.rival;
  old.version = 44;
  const m = migrateState(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.rival, null);

  // no outcome while playing or without a rival
  assert.equal(rivalOutcome(game), null);
  assert.equal(rivalLine(null), '');
  assert.equal(rivalShareLine(null), '');
  const end = (patch) => Object.assign(JSON.parse(JSON.stringify(game)), patch);
  // more points: beaten
  const better = end({ winner: 0, turn: 10, stats: { kills: [8, 0], losses: [0, 8], captures: [2, 0] } });
  const ob = rivalOutcome(better);
  assert.equal(ob.diff, gameScore(better, 0).total - theirs);
  assert.ok(ob.diff > 0 && ob.beaten && !ob.level);
  assert.equal(rivalLine(ob), `🥊 You beat your friend's ${theirs} points by ${ob.diff}!`);
  assert.equal(rivalShareLine(ob), `🥊 Beat your ${theirs} by ${ob.diff}!`);
  const answer = shareText(better);
  assert.ok(answer.includes(`\n🥊 Beat your ${theirs} by ${ob.diff}!\n🎯 Play the same game: `));
  assert.equal(parseRival(answer).score, gameScore(better, 0).total, 'the answer is a challenge of its own');
  // fewer points: short
  const worse = end({ winner: 1, turn: 30 });
  const ow = rivalOutcome(worse);
  assert.ok(ow.diff < 0 && !ow.beaten && !ow.level);
  assert.equal(rivalLine(ow), `🥊 Your friend's ${theirs} points stand – ${-ow.diff} short.`);
  assert.equal(rivalShareLine(ow), `🥊 Your ${theirs} still stands (${-ow.diff} short).`);
  // equal points: the sooner victory wins, else level
  const same = (turn, winner = 0) => ({ ...end({ winner, turn }), rival: { won: true, turn: 14, score: gameScore(end({ winner, turn }), 0).total } });
  assert.equal(rivalLine(rivalOutcome(same(12))), '🥊 Same points as your friend, but a faster victory – you win!');
  assert.equal(rivalShareLine(rivalOutcome(same(12))), `🥊 Matched your ${gameScore(end({ winner: 0, turn: 12 }), 0).total} and won sooner!`);
  assert.equal(rivalLine(rivalOutcome(same(16))), '🥊 Same points, but your friend won sooner.');
  const level = rivalOutcome(same(14));
  assert.ok(level.level && !level.beaten);
  assert.equal(rivalLine(level), `🥊 Level with your friend: ${level.score} points each.`);
  // pure
  const before = JSON.stringify(better);
  rivalOutcome(better);
  shareText(better);
  assert.equal(JSON.stringify(better), before);
});

test('masons mend breached walls', () => {
  const s = createGame({ seed: 4242, size: 'small', fog: false, happenings: false, seasons: false });
  const city = s.cities.find((c) => c.owner === 0);
  const foe = s.cities.find((c) => c.owner === 1);
  // no walls, or walls that stand: nothing to mend
  assert.equal(wallRepairCost(city), 0);
  assert.equal(wallRepairProblem(s, city), 'the walls stand');
  city.buildings = ['walls'];
  assert.equal(wallRepairProblem(s, city), 'the walls stand');
  city.breach = BREACH.turns;
  assert.equal(wallRepairCost(city), BREACH.turns * BREACH.repairGold);
  assert.ok(!wallsStand(city));
  // not enough gold, not the owner's turn, not the owner, game over
  s.gold[0] = wallRepairCost(city) - 1;
  assert.equal(wallRepairProblem(s, city), `${wallRepairCost(city)} gold needed`);
  assert.equal(repairWalls(s, city.id), false);
  s.gold[0] = 50;
  foe.buildings = ['walls'];
  foe.breach = 1;
  assert.equal(wallRepairProblem(s, foe), 'not your city');
  s.current = 1;
  assert.equal(wallRepairProblem(s, city), 'not your city');
  s.current = 0;
  // encircled: no stone gets in
  const ringed = cloneState(s);
  const rc = ringed.cities.find((c) => c.id === city.id);
  ringed.units = ringed.units.filter((u) => distance(u, rc) > 1);
  for (const n of neighbors(rc.q, rc.r).filter((n) => isPassable(ringed, n.q, n.r))) {
    if (!unitAt(ringed, n.q, n.r)) spawnUnit(ringed, 'warrior', 1, n.q, n.r);
  }
  assert.ok(cityEncircled(ringed, rc));
  assert.match(wallRepairProblem(ringed, rc), /encircled/);
  // mend: gold paid, walls stand again, replayable event, chronicle
  drainEvents(s);
  const copy = cloneState(s);
  assert.equal(repairWalls(s, city.id), true);
  assert.equal(s.gold[0], 50 - BREACH.turns * BREACH.repairGold);
  assert.ok(wallsStand(city) && city.breach === undefined);
  const evs = drainEvents(s);
  assert.deepEqual(evs.map((e) => [e.type, e.breach]), [['breach', 0]]);
  for (const e of evs) applyEvent(copy, e);
  assert.ok(wallsStand(copy.cities.find((c) => c.id === city.id)), 'replay mends too');
  assert.match(s.log[s.log.length - 1].msg, /masons mended the walls/);
  assert.equal(repairWalls(s, city.id), false, 'nothing left to mend');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);

  // advisor: a breached city with a visible enemy within reach of danger
  const a = createGame({ seed: 4242, size: 'small', fog: false, happenings: false, seasons: false });
  const ac = a.cities.find((c) => c.owner === 0);
  ac.buildings = ['walls'];
  ac.breach = 2;
  a.gold[0] = 30;
  assert.ok(!adviseTurn(a, 0).some((t) => t.kind === 'masons'), 'no enemy near: no hint');
  const spot = [...exploredTiles(a, 0)].map((k) => tileAt(a, ...k.split(',').map(Number)) || null).filter(Boolean)
    .find((t) => distance(t, ac) === 2 && isPassable(a, t.q, t.r) && !unitAt(a, t.q, t.r) && !cityAt(a, t.q, t.r));
  assert.ok(spot);
  spawnUnit(a, 'warrior', 1, spot.q, spot.r);
  const tip = adviseTurn(a, 0).find((t) => t.kind === 'masons');
  assert.ok(tip && tip.cityId === ac.id);
  assert.match(tip.text, new RegExp(`mend them now for ${2 * BREACH.repairGold} gold`));
  a.gold[0] = 1;
  assert.ok(!adviseTurn(a, 0).some((t) => t.kind === 'masons'), 'no gold: no hint');

  // the AI mends its own walls with an enemy near and gold to spare – not with nobody near
  const b = createGame({ seed: 4242, size: 'small', fog: false, happenings: false, seasons: false });
  b.current = 1;
  const bc = b.cities.find((c) => c.owner === 1);
  bc.buildings = ['walls'];
  bc.breach = 2;
  b.gold[1] = 2 * BREACH.repairGold + BREACH.aiRepairReserve;
  assert.deepEqual(repairBreaches(b, 1), []);
  const near = neighbors(bc.q, bc.r).flatMap((n) => neighbors(n.q, n.r)).find((t) => distance(t, bc) === 2
    && tileAt(b, t.q, t.r) && isPassable(b, t.q, t.r) && !unitAt(b, t.q, t.r) && !cityAt(b, t.q, t.r));
  spawnUnit(b, 'warrior', 0, near.q, near.r);
  b.gold[1] -= 1;
  assert.deepEqual(repairBreaches(b, 1), [], 'keeps a reserve');
  b.gold[1] += 1;
  assert.deepEqual(repairBreaches(b, 1).map((c) => c.id), [bc.id]);
  assert.ok(wallsStand(bc));
  assert.equal(b.gold[1], BREACH.aiRepairReserve);
});

test('screen: an archer or catapult with an own melee unit next to it defends better against melee', async () => {
  const { screenGuard, screenBonus, screenable, guardName, combatBreakdown, combatLines } = await import('../src/game.js');
  const { SCREEN } = await import('../src/rules.js');
  const { s, mk } = advisorSetup();
  // an open spot far from every city with all tiles within 2 passable and empty
  const spot = Object.values(s.tiles).find((t) => s.cities.every((c) => distance(c, t) >= 4)
    && Object.values(s.tiles).filter((o) => distance(o, t) <= 2).length === 19
    && Object.values(s.tiles).filter((o) => distance(o, t) <= 2).every((o) => isPassable(s, o.q, o.r)));
  assert.ok(spot);
  const around = neighbors(spot.q, spot.r);
  const archer = mk(1, 0, spot.q, spot.r, 'archer');
  const foe = mk(10, 1, around[0].q, around[0].r, 'warrior');
  const shooter = mk(11, 1, spot.q + 2, spot.r - 1, 'archer');
  assert.equal(distance(shooter, archer), 2);
  assert.ok(screenable(archer) && !screenable(foe));
  assert.equal(screenGuard(s, archer), null);
  let p = previewAttack(s, foe, archer);
  assert.equal(p.screen, 0);
  const bare = defenseValue(s, archer, foe);
  // a scout is no bodyguard, an enemy neither
  mk(2, 0, around[3].q, around[3].r, 'scout');
  assert.equal(screenGuard(s, archer), null);
  s.units = s.units.filter((u) => u.id !== 2);
  // an own warrior next to it screens it: +25 % against the melee attack, nothing against a shot or without an attacker
  const guard = mk(3, 0, around[3].q, around[3].r, 'warrior');
  assert.equal(screenGuard(s, archer), guard);
  assert.equal(screenBonus(s, archer, foe), SCREEN.defBonus);
  assert.equal(screenBonus(s, archer, shooter), 0);
  assert.equal(screenBonus(s, archer), 0);
  assert.ok(Math.abs(defenseValue(s, archer, foe) / bare - (1 + SCREEN.defBonus)) < 1e-9);
  assert.equal(defenseValue(s, archer, shooter), defenseValue(s, archer, null));
  p = previewAttack(s, foe, archer);
  assert.equal(p.screen, SCREEN.defBonus);
  assert.equal(previewAttack(s, shooter, archer).screen, 0);
  // the breakdown names it and still multiplies to the preview's defense
  const bd = combatBreakdown(s, foe, archer);
  assert.ok(bd.defense.factors.some((f) => f.text === 'screened by a Warrior +25 %'), combatLines(bd).join('\n'));
  assert.ok(Math.abs(bd.defense.value - p.def) < 1e-9);
  // melee units themselves are never screened; the tooltip notes it
  assert.equal(screenGuard(s, guard), null);
  assert.equal(screenBonus(s, guard, foe), 0);
  assert.ok(unitSummary(s, archer).notes.includes('screened by a Warrior +25 % against melee'));
  assert.ok(!unitSummary(s, guard).notes.some((n) => n.startsWith('screened')));
  // counterattack: the archer strikes the adjacent warrior, the blow back meets the screen
  p = previewAttack(s, archer, foe);
  assert.ok(p.counter > 0);
  assert.equal(p.counterScreen, SCREEN.defBonus);
  s.units = s.units.filter((u) => u.id !== guard.id);
  assert.equal(previewAttack(s, archer, foe).counterScreen, 0);
  // a catapult too; names
  const cat = mk(4, 1, around[0].q + 1, around[0].r - 1, 'catapult');
  assert.ok(screenable(cat));
  assert.equal(screenGuard(s, cat), foe, 'the enemy warrior screens its own catapult');
  assert.equal(guardName(null), '');
  assert.equal(guardName({ type: 'horseman' }), 'a Horseman');
  assert.equal(guardName({ type: 'archer' }), 'an Archer');
  assert.equal(guardName({ type: 'warrior', name: 'Aldric' }), 'Aldric');
});

test('AI escorts: a melee unit keeps next to a catapult or archer near the enemy; Easy does not', async (ctx) => {
  gatesOff(ctx); // the scenario leaves a player city empty within the AI's reach – AI open gates would take it first
  const { escortPairs, escortTile, aiKnowledge: know } = await import('../src/ai.js');
  const { screenGuard } = await import('../src/game.js');
  const { AI_ESCORT, DIFFICULTY: D } = await import('../src/rules.js');
  const setup = () => {
    const { s, mk } = advisorSetup();
    s.current = 1;
    for (const t of Object.values(s.tiles)) t.terrain = 'plains';
    const spot = { q: 3, r: 5 }; // an open field between the capitals, 3+ tiles from every city
    assert.ok(s.cities.every((c) => distance(c, spot) >= 3));
    assert.equal(Object.values(s.tiles).filter((o) => distance(o, spot) <= 4).length, 61);
    const at = (dq, dr) => ({ q: spot.q + dq, r: spot.r + dr });
    const cat = mk(20, 1, spot.q, spot.r, 'catapult');
    const enemy = mk(1, 0, at(4, 0).q, at(4, 0).r, 'warrior'); // 4 tiles east
    const escort = mk(21, 1, at(-2, 0).q, at(-2, 0).r, 'warrior'); // 2 tiles west
    return { s, mk, cat, enemy, escort, at };
  };
  let { s, mk, cat, enemy, escort, at } = setup();
  assert.equal(distance(cat, enemy), 4);
  assert.equal(distance(cat, escort), 2);
  assert.ok(D.normal.escort && D.hard.escort && !D.easy.escort);
  let before = JSON.stringify(s);
  assert.deepEqual([...escortPairs(s, 1, know(s, 1))], [[escort.id, cat.id]]);
  // the escort heads for the free tile next to the catapult closest to the enemy
  const to = escortTile(s, escort, cat, know(s, 1));
  assert.equal(distance(to, cat), 1);
  const near = Math.min(...neighbors(cat.q, cat.r).filter((n) => reachable(s, escort).has(key(n.q, n.r))).map((n) => distance(n, enemy)));
  assert.equal(distance(to, enemy), near);
  assert.equal(JSON.stringify(s), before, 'pure');
  // next to it on a worse side → it moves round to face the enemy; already on the best side → it stays
  escort.q = at(-1, 0).q; escort.r = at(-1, 0).r;
  assert.deepEqual(escortTile(s, escort, cat, know(s, 1)), at(1, 0));
  escort.q = at(1, 0).q; escort.r = at(1, 0).r;
  assert.equal(escortTile(s, escort, cat, know(s, 1)), null);
  // out of reach this turn → the farthest step of the way; no moves → stay
  escort.q = at(-3, 0).q; escort.r = at(-3, 0).r; escort.movesLeft = 1;
  const step = escortTile(s, escort, cat, know(s, 1));
  assert.ok(step && distance(step, cat) === 2);
  escort.movesLeft = 0;
  assert.equal(escortTile(s, escort, cat, know(s, 1)), null);
  // no pair: enemy too far, Easy, the other player's turn, a garrison, a wounded or a scout escort, too far away
  ({ s, cat, enemy, escort } = setup());
  enemy.q += AI_ESCORT.danger; // now 8 away
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  ({ s, mk, cat, enemy, escort } = setup());
  s.difficulty = 'easy';
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  s.difficulty = 'normal';
  s.current = 0;
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  s.current = 1;
  assert.equal(escortPairs(s, 1, know(s, 1), new Map([[escort.id, { id: 1 }]])).size, 0);
  escort.hp = 2;
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  escort.hp = 10; escort.type = 'scout';
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  escort.type = 'warrior';
  escort.q -= AI_ESCORT.reach; // 5 away
  assert.equal(escortPairs(s, 1, know(s, 1)).size, 0);
  // the nearest melee unit is picked, a spearman over a warrior at the same distance; catapults before archers; at most `max`
  ({ s, mk, cat, enemy, escort, at } = setup());
  const spear = mk(22, 1, at(0, 2).q, at(0, 2).r, 'spearman');
  assert.equal(distance(spear, cat), 2);
  assert.equal(escortPairs(s, 1, know(s, 1)).get(spear.id), cat.id);
  const archer = mk(23, 1, at(2, 0).q, at(2, 0).r, 'archer'); // 2 from the enemy
  const far = mk(24, 1, at(1, -1).q, at(1, -1).r, 'archer'); // 4 from the enemy
  const horse = mk(25, 1, at(2, 1).q, at(2, 1).r, 'horseman');
  assert.deepEqual([distance(archer, enemy), distance(far, enemy), distance(horse, archer)], [2, 4, 1]);
  const pairs = escortPairs(s, 1, know(s, 1));
  assert.equal(pairs.size, AI_ESCORT.max);
  assert.equal(pairs.get(spear.id), cat.id, 'the catapult first');
  assert.equal(pairs.get(horse.id), archer.id, 'then the archer nearest the enemy');
  assert.ok(![...pairs.values()].includes(far.id));
  // a real AI turn: the catapult moves first, the warrior ends next to it and screens it
  ({ s, cat, enemy, escort } = setup());
  runAITurn(s);
  const c = getUnit(s, cat.id);
  const e = getUnit(s, escort.id);
  assert.ok(c && e);
  assert.equal(distance(c, e), 1, 'the escort kept by the catapult');
  assert.equal(screenGuard(s, c), e);
});

import { healTrip, healTripOf, goHeal, healTripText } from '../src/game.js';
import { HEAL_TRIP } from '../src/rules.js';

test('go heal: a wounded unit marches to the own city where it heals soonest and rests there until healed', () => {
  const base = createGame({ seed: 31, fog: false });
  base.units = base.units.filter((x) => x.owner === 0);
  const cap = base.cities.find((c) => c.owner === 0);
  // the warrior far out at (2, 0), badly hurt: two turns of marching home beat a slow rest out there
  const fresh = (q = 2, r = 0, hp = 3) => {
    const s = cloneState(base);
    const w = s.units.find((x) => x.type === 'warrior');
    w.q = q; w.r = r; w.hp = hp;
    return { s, w };
  };
  let { s, w } = fresh();
  const trip = healTrip(s, w);
  assert.deepEqual(trip, { cityId: cap.id, q: cap.q, r: cap.r, travel: 2, rest: 3, total: 4, stay: 7 });
  assert.ok(trip.travel <= HEAL_TRIP.maxTravel);
  assert.equal(healTripText(s, trip), `whole in 4 turns in ${cap.name} (7 turns if it rests here)`);
  assert.equal(healTripText(s, null), '');
  // on the way: a move order to the city that Tab and the end-turn reminder treat like any march
  assert.equal(goHeal(s, w.id), 'moved');
  assert.equal(healTripOf(w), cap.id);
  assert.deepEqual({ q: w.goto.q, r: w.goto.r }, { q: cap.q, r: cap.r });
  assert.equal(unitStatus(s, w), 'marching');
  assert.equal(healTrip(s, w), null, 'already on its way');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a healing trip survives a save');
  const bad = JSON.parse(JSON.stringify(s));
  bad.units.find((x) => x.id === w.id).goto.heal = 'home';
  assert.ok(stateProblem(bad), 'a broken trip is refused');
  // next turn it gets there and lies down: rest until healed
  endTurn(s); endTurn(s);
  const out = runOrders(s, 0);
  assert.deepEqual(out.find((o) => o.unitId === w.id), { unitId: w.id, result: 'resting', heal: true });
  assert.ok(w.q === cap.q && w.r === cap.r);
  assert.equal(w.sentry, 'heal');
  assert.equal(healTripOf(w), null);
  const hp = w.hp;
  endTurn(s); endTurn(s);
  assert.ok(w.hp > hp, 'healing in the city');
  for (let i = 0; i < 4; i++) { runOrders(s, 0); endTurn(s); endTurn(s); }
  assert.equal(w.hp, UNIT_TYPES.warrior.hp);
  // an enemy in sight at the start of a turn stops the march
  ({ s, w } = fresh());
  goHeal(s, w.id);
  endTurn(s); endTurn(s);
  const spot = neighbors(w.q, w.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  s.units.push({ id: 700, type: 'warrior', owner: 1, q: spot.q, r: spot.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
  assert.deepEqual(runOrders(s, 0).find((o) => o.unitId === w.id), { unitId: w.id, result: 'interrupted', heal: true });
  assert.equal(healTripOf(w), null);
  // the city falls meanwhile → the trip ends
  ({ s, w } = fresh());
  goHeal(s, w.id);
  endTurn(s); endTurn(s);
  s.cities.find((c) => c.id === cap.id).owner = 1;
  assert.deepEqual(runOrders(s, 0).find((o) => o.unitId === w.id), { unitId: w.id, result: 'cityLost', heal: true });
  assert.equal(w.goto, undefined);
  // a manual order cancels it
  ({ s, w } = fresh());
  goHeal(s, w.id);
  cancelOrder(s, w.id);
  assert.equal(healTripOf(w), null);
  // a fortified unit gets up and goes
  ({ s, w } = fresh());
  w.fortified = true;
  assert.equal(goHeal(s, w.id), 'moved');
  assert.ok(!w.fortified);
  // refusals: healthy, nearly whole near home (resting is as quick), aiming, not its turn, game over, already in the city
  ({ s, w } = fresh(2, 0, UNIT_TYPES.warrior.hp));
  assert.equal(healTrip(s, w), null);
  assert.equal(goHeal(s, w.id), null);
  ({ s, w } = fresh(-1, 4, UNIT_TYPES.warrior.hp - 1));
  assert.equal(healTrip(s, w), null, 'one turn of rest in the territory heals it anyway');
  ({ s, w } = fresh());
  w.overwatch = true;
  assert.equal(healTrip(s, w), null);
  ({ s, w } = fresh());
  s.current = 1;
  assert.equal(healTrip(s, w), null);
  ({ s, w } = fresh());
  s.winner = 0;
  assert.equal(healTrip(s, w), null);
  ({ s, w } = fresh(cap.q, cap.r));
  assert.equal(healTrip(s, w), null, 'it is already where it heals best');
  // no own city within reach of HEAL_TRIP.maxTravel turns → nothing
  ({ s, w } = fresh());
  s.cities.forEach((c) => { if (c.owner === 0) c.owner = 1; });
  assert.equal(healTrip(s, w), null);
  // with the fog, only known routes count (an own city is always known)
  const f = createGame({ seed: 31 });
  const fw = f.units.find((x) => x.owner === 0 && x.type === 'warrior');
  fw.hp = 2;
  const ftrip = healTrip(f, fw);
  if (ftrip) assert.ok(planRoute(f, fw, ftrip.q, ftrip.r));
  // migration
  const old = createGame({ seed: 2 });
  old.version = 47;
  assert.equal(migrateState(old).version, STATE_VERSION);
});

test('dig in: a unit that already acted fortifies at the start of the next turn; a march can dig in on arrival', () => {
  // after a move: no fortify now, but dig in next turn
  const { s, me, foe } = duel(6);
  assert.equal(digInProblem(s, me), 'it can fortify right now');
  const to = [...reachable(s, me).keys()][0].split(',').map(Number);
  assert.ok(moveUnit(s, me.id, to[0], to[1]));
  assert.ok(!canFortify(s, me));
  assert.ok(canDigIn(s, me));
  assert.equal(digInProblem(s, foe), 'not now', 'only the current player\'s units');
  assert.ok(digIn(s, me.id));
  assert.equal(me.sentry, 'dig');
  assert.equal(digInProblem(s, me), 'already digging in');
  assert.ok(!digIn(s, me.id));
  assert.ok(!canSentry(s, me), 'no watch on top of it');
  assert.equal(unitStatus(s, me), 'sentry');
  assert.equal(activeUnits(s, 0).some((u) => u.id === me.id), false, 'Tab skips it');
  assert.ok(SENTRY_TEXT.dig.includes('next turn'));
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'digging in survives a save');
  // next turn it fortifies – the enemy next door doesn't stop it, that is what it is for
  endTurn(s); endTurn(s);
  const out = runOrders(s, 0);
  assert.deepEqual(out.filter((o) => o.unitId === me.id), [{ unitId: me.id, result: 'dugIn' }]);
  assert.ok(me.fortified);
  assert.equal(me.sentry, undefined);
  assert.equal(me.movesLeft, 0);
  assert.ok(drainEvents(s).some((e) => e.type === 'fortify' && e.unitId === me.id));
  assert.equal(digInProblem(s, me), 'already fortified');
  // any order cancels it before then
  const d2 = duel(6);
  const t2 = [...reachable(d2.s, d2.me).keys()][0].split(',').map(Number);
  moveUnit(d2.s, d2.me.id, t2[0], t2[1]);
  assert.ok(digIn(d2.s, d2.me.id));
  cancelOrder(d2.s, d2.me.id);
  endTurn(d2.s); endTurn(d2.s);
  runOrders(d2.s, 0);
  assert.ok(!d2.me.fortified, 'woken up, it stays as it was');
  // after an attack too; an aiming archer can't
  const d3 = duel(6);
  attack(d3.s, d3.me.id, d3.foe.id);
  if (getUnit(d3.s, d3.me.id)) assert.ok(canDigIn(d3.s, d3.me));
  const d4 = duel(6, 'archer');
  d4.me.overwatch = true; d4.me.moved = true;
  assert.equal(digInProblem(d4.s, d4.me), 'it is taking aim');

  // a march with "dig in on arrival"
  const base = createGame({ seed: 31, fog: false });
  base.units = base.units.filter((x) => x.owner === 0);
  const cap = base.cities.find((c) => c.owner === 0);
  const m = cloneState(base);
  const w = m.units.find((x) => x.type === 'warrior');
  w.q = 2; w.r = 0;
  assert.equal(setOrder(m, w.id, cap.q, cap.r), 'moved');
  assert.ok(plainMarch(w));
  assert.ok(setHold(m, w.id, true));
  assert.equal(w.goto.hold, true);
  assert.ok(!setHold(m, w.id, true), 'already on');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(m))), null, 'the wish survives a save');
  const bad = JSON.parse(JSON.stringify(m));
  bad.units.find((x) => x.id === w.id).goto.hold = 'yes';
  assert.ok(stateProblem(bad), 'a broken wish is refused');
  const bad2 = JSON.parse(JSON.stringify(m));
  bad2.units.find((x) => x.id === w.id).sentry = 'nap';
  assert.ok(stateProblem(bad2), 'an unknown watch is refused');
  endTurn(m); endTurn(m);
  assert.deepEqual(runOrders(m, 0).find((o) => o.unitId === w.id), { unitId: w.id, result: 'holding' });
  assert.ok(w.q === cap.q && w.r === cap.r);
  assert.equal(w.goto, undefined);
  assert.equal(w.sentry, 'dig');
  endTurn(m); endTurn(m);
  assert.deepEqual(runOrders(m, 0).find((o) => o.unitId === w.id), { unitId: w.id, result: 'dugIn' });
  assert.ok(w.fortified);
  // turned off again: it just arrives
  const m2 = cloneState(base);
  const w2 = m2.units.find((x) => x.type === 'warrior');
  w2.q = 2; w2.r = 0;
  setOrder(m2, w2.id, cap.q, cap.r);
  setHold(m2, w2.id, true);
  assert.ok(setHold(m2, w2.id, false));
  assert.equal(w2.goto.hold, undefined);
  endTurn(m2); endTurn(m2);
  assert.equal(runOrders(m2, 0).find((o) => o.unitId === w2.id).result, 'arrived');
  assert.equal(w2.sentry, undefined);
  // only on plain marches of the current player
  const m3 = cloneState(base);
  const w3 = m3.units.find((x) => x.type === 'warrior');
  w3.q = 2; w3.r = 0;
  assert.ok(!setHold(m3, w3.id, true), 'no order');
  setPatrol(m3, w3.id, cap.q, cap.r);
  assert.ok(onPatrol(w3));
  assert.ok(!plainMarch(w3));
  assert.ok(!setHold(m3, w3.id, true), 'not on a patrol');
  w3.goto = { q: cap.q, r: cap.r };
  endTurn(m3);
  assert.ok(!setHold(m3, w3.id, true), 'not on the enemy\'s turn');
  // old saves migrate
  const old = createGame({ seed: 2 });
  old.version = 48;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.ok(STATE_VERSION >= 49, 'digging in arrived in version 49');
});

test('keys: F fortifies or digs in', () => {
  assert.equal(keyAction('f').type, 'fortify');
  assert.ok(SHORTCUTS.find((x) => x.keys === 'F').text.includes('digs in'));
});

import { standingOrders, ordersText } from '../src/game.js';

test('orders overview: every standing order of a player with its known route', () => {
  const s = createGame({ seed: 11, fog: false });
  s.units = [];
  const free = Object.values(s.tiles).filter((t) => t.terrain === 'plains' && !s.cities.some((c) => c.q === t.q && c.r === t.r));
  const at = (i) => free[i];
  const far = (from) => free.find((t) => distance(t, from) >= 3 && !s.units.some((u) => u.q === t.q && u.r === t.r));
  const mk = (id, t, extra = {}, owner = 0) => {
    const u = { id, type: 'warrior', owner, q: t.q, r: t.r, hp: UNIT_TYPES.warrior.hp, movesLeft: 2, hasAttacked: false, xp: 0, ...extra };
    s.units.push(u);
    return u;
  };
  const marcher = mk(1, at(0));
  const goal = far(marcher);
  assert.ok(setOrder(s, marcher.id, goal.q, goal.r), 'a plain march');
  setHold(s, marcher.id, true);
  // other units stay off the march's goal (an own unit there would leave the march without a route)
  const spot = () => free.find((t) => !unitAt(s, t.q, t.r) && !(t.q === goal.q && t.r === goal.r));
  const idle = mk(2, free.find((t) => distance(t, marcher) >= 2 && !(t.q === goal.q && t.r === goal.r)));
  const leader = mk(3, free.find((t) => distance(t, idle) === 1 && !unitAt(s, t.q, t.r) && !(t.q === goal.q && t.r === goal.r)));
  idle.goto = { q: leader.q, r: leader.r, follow: leader.id };
  const scout = mk(4, spot(), { explore: true });
  const watch = mk(5, spot(), { sentry: 'watch' });
  const rest = mk(6, spot(), { sentry: 'heal' });
  const dig = mk(7, spot(), { sentry: 'dig' });
  const fort = mk(8, spot(), { fortified: true });
  const enemy = mk(9, spot(), { explore: true }, 1);
  const list = standingOrders(s, 0);
  assert.deepEqual(list.map((o) => [o.unitId, o.kind]),
    [[1, 'march'], [2, 'follow'], [4, 'explore'], [5, 'watch'], [6, 'rest'], [7, 'dig']],
    'by id; the leader, a fortified unit and the enemy\'s orders are not listed');
  const m = list[0];
  const route = planRoute(s, marcher, goal.q, goal.r);
  assert.deepEqual(m.path, route.path);
  assert.equal(m.turns, route.turns);
  assert.equal(m.hold, true, 'digs in on arrival');
  assert.deepEqual(list[1].path, [{ q: idle.q, r: idle.r }, { q: leader.q, r: leader.r }], 'a link to the leader');
  assert.equal(list[1].leaderId, leader.id);
  assert.equal(list[2].path, null, 'exploring has no fixed route');
  assert.equal(standingOrders(s, 1).length, 1);
  assert.ok(!fort.goto && !scout.goto && !watch.goto && !rest.goto && !dig.goto && enemy.explore);
  // patrol and healing trip
  marcher.goto = { q: goal.q, r: goal.r, patrol: { q: marcher.q, r: marcher.r } };
  let p = standingOrders(s, 0)[0];
  assert.equal(p.kind, 'patrol');
  assert.deepEqual(p.post, { q: marcher.q, r: marcher.r });
  assert.ok(p.path && p.path.length > 1);
  marcher.goto = { q: goal.q, r: goal.r, heal: 42 };
  p = standingOrders(s, 0)[0];
  assert.equal(p.kind, 'heal');
  assert.equal(p.cityId, 42);
  // no known route right now (an enemy unit stands on the target): listed without a path
  const blocker = mk(10, goal, {}, 1);
  p = standingOrders(s, 0)[0];
  assert.equal(p.path, null);
  assert.equal(p.turns, null);
  s.units = s.units.filter((u) => u !== blocker);
  // a lost leader leaves a link-less follow order
  s.units = s.units.filter((u) => u !== leader);
  assert.equal(standingOrders(s, 0).find((o) => o.unitId === idle.id).path, null);
  // the summary line
  assert.equal(ordersText(standingOrders(s, 0)), '1 going to heal · 1 following · 1 exploring · 1 digging in · 1 on watch · 1 resting');
  assert.equal(ordersText([{ kind: 'march' }, { kind: 'march' }, { kind: 'patrol' }]), '2 marching · 1 on patrol');
  assert.equal(ordersText([]), 'no standing orders');
  assert.deepEqual(keyAction('-'), { type: 'orders' });
});

test('enemy intel: units in sight and last-seen markers, nearest first, power compared, nothing hidden leaks', () => {
  const s = createGame({ seed: 1, fog: true, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.cities = s.cities.filter((c) => c.id === cap.id || distance(c, cap) > 8);
  const mk = (id, owner, q, r, type = 'warrior') => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const ring = (d) => Object.values(s.tiles).filter((t) => distance(t, cap) === d).sort((a, b) => a.q - b.q || a.r - b.r);
  const scout = mk(900, 0, cap.q, cap.r);
  const [a1, a2] = ring(2);
  const near = mk(910, 1, a1.q, a1.r, 'horseman');
  const farther = { ...mk(911, 1, a2.q, a2.r, 'archer'), hp: 4 };
  const hidden = ring(7)[0];
  const unseen = mk(912, 1, hidden.q, hidden.r);
  s.units = [scout, near, farther, unseen];
  const before = JSON.stringify(s);
  let intel = enemyIntel(s, 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.deepEqual(intel.rows.map((r) => r.unitId), [near.id, farther.id], 'only units in sight; the unseen one is unknown');
  assert.equal(intel.complete, false);
  assert.equal(intel.inSight, 2);
  assert.deepEqual(intel.byType, { horseman: 1, archer: 1 });
  assert.equal(intel.known, Math.round(UNIT_TYPES.horseman.cost + UNIT_TYPES.archer.cost * 4 / UNIT_TYPES.archer.hp));
  assert.equal(intel.mine, armyPower(s, 0));
  assert.equal(intelRowText(intel.rows[1]), `in sight · 4/${UNIT_TYPES.archer.hp} HP · 2 tiles from ${cap.name}`);
  assert.equal(intelText(intel), `2 known · power ${intel.known} vs your ${intel.mine}`);
  assert.equal(intelSummary(intel).mix, '1 Archer, 1 Horseman');
  // a weak own army against them: the enemy looks stronger, by what you have seen
  assert.ok(intel.mine / intel.known <= INTEL.weakRatio);
  assert.equal(intel.verdict, 'weaker');
  assert.equal(intelSummary(intel).verdict, 'The enemy army looks stronger – by what you have seen.');
  // the horseman rides off into the fog: it stays as a last-seen marker, after the archer still in sight
  updateSightings(s, 0);
  const out = ring(5).sort((a, b) => distance(a, near) - distance(b, near))[0];
  near.q = out.q; near.r = out.r;
  updateSightings(s, 0, [{ type: 'move', unitId: near.id, path: [{ q: a1.q, r: a1.r }, { q: out.q, r: out.r }] }]);
  s.turn += 2;
  intel = enemyIntel(s, 0);
  assert.deepEqual(intel.rows.map((r) => [r.unitId, r.inSight]), [[farther.id, true], [near.id, false]]);
  const marker = intel.rows[1];
  assert.equal(marker.ago, 2);
  assert.ok(intelRowText(marker).startsWith(`last seen 2 turns ago · ${UNIT_TYPES.horseman.hp}/${UNIT_TYPES.horseman.hp} HP`));
  assert.deepEqual([marker.q, marker.r], [lastSeen(s, 0)[0].q, lastSeen(s, 0)[0].r], 'the marker\'s tile');
  assert.equal(marker.rank, 0);
  // more own units: stronger; about equal: even
  for (let i = 0; i < 4; i++) s.units.push(mk(920 + i, 0, cap.q, cap.r));
  assert.equal(enemyIntel(s, 0).verdict, 'stronger');
  assert.equal(intelSummary(enemyIntel(s, 0)).verdict, 'Your army looks stronger – by what you have seen.');
  s.units = s.units.filter((u) => u.id < 921);
  const even = enemyIntel(s, 0);
  assert.ok(even.mine / even.known > INTEL.weakRatio && even.mine / even.known < INTEL.strongRatio, `${even.mine} vs ${even.known}`);
  assert.equal(even.verdict, 'even');
  // nobody known
  s.units = [scout];
  s.sightings = [[], []];
  assert.equal(enemyIntel(s, 0).verdict, 'none');
  assert.equal(intelText(enemyIntel(s, 0)), 'none known');
  assert.equal(intelSummary(enemyIntel(s, 0)).verdict, 'You know of no enemy units. Explore to find them.');
  // without fog the list is the whole enemy army, hero names included
  const open = createGame({ seed: 4, fog: false });
  const theirs = open.units.find((u) => u.owner === 1);
  theirs.name = 'Ivo';
  const all = enemyIntel(open, 0);
  assert.equal(all.complete, true);
  assert.equal(all.rows.length, open.units.filter((u) => u.owner === 1).length);
  assert.equal(all.known, armyPower(open, 1));
  assert.equal(all.rows.find((r) => r.unitId === theirs.id).hero, 'Ivo');
  assert.equal(intelSummary(all).verdict.endsWith('.') && !intelSummary(all).verdict.includes('seen'), true);
  open.units = open.units.filter((u) => u.owner === 0);
  assert.equal(intelText(enemyIntel(open, 0)), 'no enemy units');
  // real AI games: never a row for a unit the viewer can't see or remember
  for (const seed of [3, 9]) {
    const g = createGame({ seed, fog: true, happenings: false });
    updateSightings(g, 0);
    for (let i = 0; i < 12 && g.winner === null; i++) {
      endTurn(g); drainEvents(g); runAITurn(g); updateSightings(g, 0, drainEvents(g));
      const vis = visibleTiles(g, 0);
      const marks = new Set(lastSeen(g, 0).map((m) => m.unitId));
      for (const r of enemyIntel(g, 0).rows) {
        assert.notEqual(r.owner, 0);
        assert.ok(r.inSight ? vis.has(key(r.q, r.r)) : marks.has(r.unitId), `seed ${seed}: row ${r.unitId}`);
      }
      if (g.winner === null) { endTurn(g); drainEvents(g); }
    }
  }
});

test('new sightings: enemy units that came into sight during the enemy turn, nearest first, fog only', () => {
  const s = createGame({ seed: 1, fog: true, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.cities = s.cities.filter((c) => c.id === cap.id || distance(c, cap) > 9);
  const mk = (id, owner, q, r, type = 'warrior') => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const ring = (d) => Object.values(s.tiles).filter((t) => distance(t, cap) === d).sort((a, b) => a.q - b.q || a.r - b.r);
  const guard = mk(900, 0, cap.q, cap.r);
  const [w1, w2] = ring(2);
  const watched = mk(910, 1, w1.q, w1.r); // in sight before and after
  const far = ring(6)[0];
  const walker = mk(911, 1, far.q, far.r, 'horseman');
  const hiddenTile = ring(8)[0];
  const hidden = mk(912, 1, hiddenTile.q, hiddenTile.r); // stays in the fog
  s.units = [guard, watched, walker, hidden];
  s.nextUnitId = 1000;
  s.current = 1;
  const vis0 = visibleTiles(s, 0);
  assert.ok(vis0.has(`${watched.q},${watched.r}`) && !vis0.has(`${walker.q},${walker.r}`) && !vis0.has(`${hidden.q},${hidden.r}`), 'precondition: sight');
  const before = cloneState(s);
  // the watched warrior steps aside (stays in sight), the horseman rides up to 2 tiles from the capital, a unit appears in sight
  const aside = neighbors(watched.q, watched.r).map((p) => tileAt(s, p.q, p.r)).find((t) => t && distance(t, cap) === 2 && !unitAt(s, t.q, t.r));
  assert.ok(moveUnit(s, watched.id, aside.q, aside.r));
  const goal = ring(2).filter((t) => !unitAt(s, t.q, t.r) && t !== w2)
    .map((t) => ({ t, p: pathTo(s, getUnit(s, walker.id), t.q, t.r) })).find((x) => x.p && x.p.length);
  assert.ok(goal, 'precondition: the horseman reaches the ring');
  assert.ok(moveUnit(s, walker.id, goal.t.q, goal.t.r));
  const born = spawnUnit(s, 'archer', 1, ring(1)[0].q, ring(1)[0].r);
  const rep = turnReport(before, drainEvents(s), 0);
  assert.deepEqual(rep.sighted.map((x) => x.unitId).sort(), [walker.id, born.id].sort(), 'only the units that came into sight');
  assert.equal(rep.sighted[0].unitId, born.id, 'nearest to an own city first');
  assert.deepEqual(rep.sighted[0].near, { name: cap.name, dist: 1 });
  assert.equal(rep.sighted[1].near.dist, 2);
  assert.ok(!reportIsBad(rep), 'a sighting alone is no loss');
  assert.equal(reportText(rep), '', 'the loss sentence stays empty');
  assert.equal(sightingText(rep), `👁 2 enemy units came into sight – nearest an Archer 1 tile from ${cap.name}.`);
  assert.equal(sightingText({ sighted: [rep.sighted[1]] }), `👁 An enemy Horseman came into sight 2 tiles from ${cap.name}.`);
  assert.equal(sightingText({ sighted: [{ ...rep.sighted[1], near: null }, rep.sighted[0]] }), '👁 2 enemy units came into sight – nearest a Horseman.');
  assert.equal(sightingText({ sighted: [] }), '');
  assert.equal(sightingText(null), '');
  assert.deepEqual(nearestOwnCity(s, 0, born), { name: cap.name, dist: 1 });
  const theirCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.deepEqual(nearestOwnCity(s, 1, born), { name: theirCap.name, dist: distance(theirCap, born) });
  assert.equal(nearestOwnCity({ ...s, cities: [] }, 0, born), null, 'no cities: no nearest one');
  // nothing moved: no sightings; no fog: never any
  assert.deepEqual(newSightings(before, before, 0), []);
  const open = cloneState(before);
  open.fog = false;
  assert.deepEqual(newSightings(open, cloneState(s), 0), []);
  // real AI turns: every sighting is in sight at the end and wasn't at the start
  for (const seed of [2, 5]) {
    const g = createGame({ seed, fog: true, happenings: false });
    for (let i = 0; i < 10 && g.winner === null; i++) {
      endTurn(g);
      drainEvents(g);
      const b = cloneState(g);
      runAITurn(g);
      const r = turnReport(b, drainEvents(g), 0);
      if (g.winner !== null) break;
      const visA = visibleTiles(g, 0);
      const visB = visibleTiles(b, 0);
      for (const x of r.sighted) {
        const u = getUnit(g, x.unitId);
        assert.ok(u && u.owner !== 0 && visA.has(`${u.q},${u.r}`), 'sighted unit is in sight now');
        const old = getUnit(b, x.unitId);
        assert.ok(!old || !visB.has(`${old.q},${old.r}`), 'and was not in sight before');
      }
    }
  }
});

import { cityView, cityViews, citySeenText, seenTerritoryOwner, rememberCities } from '../src/game.js';

test('city memory: a city out of sight shows what was last seen of it, refreshed whenever it comes into sight', () => {
  const s = createGame({ seed: 3 });
  assert.ok(s.version >= 50, "city memory arrived in version 50");
  const capital = s.cities.find((c) => c.owner === 0);
  const vis = () => visibleTiles(s, 0);
  // a neutral city the player hasn't explored yet
  const c = s.cities.filter((x) => x.owner === null && !exploredTiles(s, 0).has(`${x.q},${x.r}`))
    .sort((a, b) => distance(a, capital) - distance(b, capital))[0];
  assert.ok(c, 'a neutral city in the fog');
  assert.equal(s.cityMemory[0][c.id], undefined, 'never seen – nothing remembered');
  assert.deepEqual(s.cityMemory[1], {}, 'the AI keeps no memory');
  const scout = s.units.find((u) => u.owner === 0 && u.type === 'archer');
  const home = { q: scout.q, r: scout.r };
  const spot = neighbors(c.q, c.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  Object.assign(scout, spot);
  updateExplored(s, 0);
  assert.deepEqual(s.cityMemory[0][c.id], { owner: null, size: 1, buildings: [], garrison: null, turn: 1 });
  assert.equal(cityView(s, 0, c), c, 'in sight – the live city');
  // the scout walks home; meanwhile the AI takes the city in the fog, walls it and leaves a warrior inside
  Object.assign(scout, home);
  assert.ok(!vis().has(`${c.q},${c.r}`));
  c.owner = 1;
  c.buildings = ['walls'];
  c.unrest = 2;
  spawnUnit(s, 'warrior', 1, c.q, c.r);
  const v = cityView(s, 0, c);
  assert.notEqual(v, c);
  assert.equal(v.owner, null, 'still neutral as far as the player knows');
  assert.deepEqual(v.buildings, []);
  assert.equal(v.unrest, undefined);
  assert.equal(v.remembered, true);
  assert.equal(v.seenGarrison, null);
  assert.equal(cityInfo(s, v).garrison, null, 'the warrior inside is not given away');
  assert.equal(c.owner, 1, 'the view never changes the state');
  assert.equal(citySeenText(s, v), 'last seen this turn');
  s.turn += 1;
  assert.equal(citySeenText(s, cityView(s, 0, c)), 'last seen 1 turn ago');
  s.turn += 1;
  assert.equal(citySeenText(s, cityView(s, 0, c)), 'last seen 2 turns ago');
  assert.equal(citySeenText(s, c), '', 'a live city has no "last seen"');
  assert.equal(cityViews(s, 0).find((x) => x.id === c.id).owner, null);
  assert.equal(seenTerritoryOwner(s, 0, c.q, c.r), null);
  assert.equal(territoryOwner(s, c.q, c.r), 1);
  const cell = minimapInfo(s, 0).cells.find((x) => x.q === c.q && x.r === c.r);
  assert.equal(cell.city, null);
  assert.equal(cell.land, null);
  const row = cityList(s, 0).rows.find((r) => r.id === c.id);
  assert.equal(row.side, 'neutral');
  assert.equal(row.seenTurn, 1);
  assert.equal(row.garrison, undefined);
  assert.match(cityRowText(row).detail, /^Neutral · as seen on turn 1 · /);
  // the AI's own view of the board is untouched
  assert.equal(cityView(s, 1, c), c);
  // seen again: the live city, and the memory follows
  Object.assign(scout, spot);
  updateExplored(s, 0);
  assert.equal(cityView(s, 0, c), c);
  assert.deepEqual(s.cityMemory[0][c.id], { owner: 1, size: 1, buildings: ['walls'], garrison: 'warrior', turn: 3, unrest: 2 });
  // a change made while in sight is caught when the turn ends, before the scout walks off again
  unitAt(s, c.q, c.r).type = 'spearman';
  c.unrest = 1;
  s.current = 0;
  endTurn(s);
  assert.equal(s.cityMemory[0][c.id].garrison, 'spearman');
  assert.equal(s.cityMemory[0][c.id].unrest, c.unrest, 'the AI turn start (calming) is caught too');
  // …and a real move: the memory is taken from where the unit stood before it walks off
  s.current = 0;
  scout.movesLeft = 3;
  scout.moved = false;
  unitAt(s, c.q, c.r).type = 'archer';
  const away = [...reachable(s, scout).keys()].map((k) => k.split(',').map(Number))
    .find(([q, r]) => !visibleTiles({ ...s, units: s.units.map((u) => (u === scout ? { ...u, q, r } : u)) }, 0).has(`${c.q},${c.r}`));
  assert.ok(away, 'a tile in reach from where the city is out of sight');
  assert.ok(moveUnit(s, scout.id, away[0], away[1]));
  assert.ok(!vis().has(`${c.q},${c.r}`));
  assert.equal(cityView(s, 0, c).seenGarrison, 'archer');
  // own cities, no fog and the end of the game always show the live city
  assert.equal(cityView(s, 0, capital), capital);
  const open = createGame({ seed: 3, fog: false });
  assert.equal(cityView(open, 0, open.cities[1]), open.cities[1]);
  assert.equal(cityViews(open, 0), open.cities);
  const over = cloneState(s);
  over.winner = 0;
  const oc = over.cities.find((x) => x.id === c.id);
  assert.equal(cityView(over, 0, oc), oc);
  // a city the player lost in the fog shows its real owner (the turn report told them)
  s.cityMemory[0][c.id].owner = 0;
  assert.equal(cityView(s, 0, c), c);
  s.cityMemory[0][c.id].owner = null;
  // saves: JSON round trip, validation and migration
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  for (const bad of [
    (x) => { x.cityMemory = {}; },
    (x) => { x.cityMemory = [{}]; },
    (x) => { x.cityMemory[0][999] = { owner: null, size: 1, buildings: [], garrison: null, turn: 1 }; },
    (x) => { x.cityMemory[0][c.id].size = 9; },
    (x) => { x.cityMemory[0][c.id].owner = 5; },
    (x) => { x.cityMemory[0][c.id].buildings = ['castle']; },
    (x) => { x.cityMemory[0][c.id].garrison = 'dragon'; },
    (x) => { x.cityMemory[0][c.id].turn = x.turn + 1; },
    (x) => { x.cityMemory[0][c.id].unrest = 0; },
  ]) {
    const x = JSON.parse(JSON.stringify(s));
    bad(x);
    assert.ok(stateProblem(x), String(bad));
  }
  const old = createGame({ seed: 3 });
  delete old.cityMemory;
  old.version = 49;
  const m = migrateState(JSON.parse(JSON.stringify(old)));
  assert.equal(m.version, STATE_VERSION);
  const explored = exploredTiles(m, 0);
  for (const x of m.cities) assert.equal(!!m.cityMemory[0][x.id], explored.has(`${x.q},${x.r}`), x.name);
  assert.equal(stateProblem(m), null);
  // rememberCities is a no-op for the AI and without fog
  rememberCities(open, 0);
  assert.deepEqual(open.cityMemory[0], {});
});

test('city memory in real games: cities in sight are live, remembered ones never newer than the game', () => {
  for (const seed of [2, 9]) {
    const s = createGame({ seed });
    for (let i = 0; i < 50 && s.winner === null; i++) {
      runAITurn(s);
      endTurn(s);
      if (s.winner !== null) break;
      const vis = visibleTiles(s, 0);
      for (const c of s.cities) {
        const v = cityView(s, 0, c, vis);
        if (vis.has(`${c.q},${c.r}`) || c.owner === 0) assert.equal(v, c, `seed ${seed}: ${c.name} in sight is live`);
        else if (v.remembered) {
          assert.ok(v.seenTurn <= s.turn);
          assert.ok(exploredTiles(s, 0).has(`${c.q},${c.r}`), 'only explored cities are remembered');
        }
      }
      assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
    }
  }
});

import { enemyTracks, trackText } from '../src/game.js';

test('enemy tracks: only the stretches of enemy moves the viewer saw, with the step in or out of sight', () => {
  const s = createGame({ seed: 1, fog: true, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.cities = s.cities.filter((c) => c.id === cap.id || distance(c, cap) > 9);
  const mk = (id, owner, q, r, type = 'warrior') => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  // a straight line of tiles going away from the capital in one direction
  const line = (dir, n) => Array.from({ length: n }, (_, i) => ({ q: cap.q + DIRS[dir][0] * i, r: cap.r + DIRS[dir][1] * i }));
  const ray = line(Object.keys(DIRS).find((d) => line(d, 7).every((p) => tileAt(s, p.q, p.r))), 7);
  assert.ok(ray.every((p) => tileAt(s, p.q, p.r)), 'precondition: a straight ray on the map');
  s.units = [mk(900, 0, cap.q, cap.r)];
  s.nextUnitId = 1000;
  s.current = 1;
  const vis = visibleTiles(s, 0);
  const seen = ray.map((p) => vis.has(`${p.q},${p.r}`));
  assert.deepEqual(seen, [true, true, true, false, false, false, false], 'precondition: sight 2 along the ray');
  const before = cloneState(s);
  // a hand-made event list: a horseman rides in from the fog (6 → 2), a hidden one moves in the fog, an own move is ignored
  const rider = mk(910, 1, ray[6].q, ray[6].r, 'horseman');
  before.units.push(rider);
  const evs = [
    { type: 'move', unitId: 910, path: [ray[6], ray[5], ray[4], ray[3], ray[2]] },
    { type: 'move', unitId: 910, path: [ray[2], ray[1]] },
  ];
  const tr = enemyTracks(before, evs, 0);
  assert.equal(tr.length, 1);
  assert.equal(tr[0].unitId, 910);
  assert.equal(tr[0].type, 'horseman');
  assert.deepEqual(tr[0].segments, [[ray[3], ray[2], ray[1]]], 'the step in from the fog is kept, the two moves join up');
  assert.equal(tr[0].steps, 2);
  assert.equal(trackText(tr[0]), "↝ Seen moving 2 tiles in the enemy's last turn.");
  assert.equal(trackText({ steps: 1 }), "↝ Seen moving 1 tile in the enemy's last turn.");
  assert.equal(trackText(null), '');
  // a unit moving only in the fog leaves nothing; the viewer's own moves never count
  const b2 = cloneState(before);
  b2.units = b2.units.filter((u) => u.id !== 910);
  b2.units.push(mk(912, 1, ray[6].q, ray[6].r));
  assert.deepEqual(enemyTracks(b2, [{ type: 'move', unitId: 912, path: [ray[6], ray[5], ray[4]] }], 0), []);
  assert.deepEqual(enemyTracks(b2, [{ type: 'move', unitId: 900, path: [ray[0], ray[1]] }], 0), []);
  // walking out of sight: the step into the fog is kept, the rest isn't; a gap makes two segments
  const b3 = cloneState(before);
  b3.units = b3.units.filter((u) => u.id !== 910);
  b3.units.push({ ...rider, q: ray[1].q, r: ray[1].r });
  const out = enemyTracks(b3, [{ type: 'move', unitId: 910, path: [ray[1], ray[2], ray[3], ray[4]] }], 0);
  assert.deepEqual(out[0].segments, [[ray[1], ray[2], ray[3]]]);
  const zig = enemyTracks(b3, [{ type: 'move', unitId: 910, path: [ray[2], ray[3], ray[4], ray[5], ray[4], ray[3], ray[2]] }], 0);
  // out into the fog and back: the stretch out and the one back meet at the edge tile and join up
  assert.deepEqual(zig[0].segments, [[ray[2], ray[3], ray[2]]], 'out and back at the edge of sight');
  assert.equal(zig[0].steps, 2, 'the steps in the fog are not counted');
  // two moves that don't meet stay two segments
  const two = enemyTracks(b3, [{ type: 'move', unitId: 910, path: [ray[1], ray[2]] }, { type: 'move', unitId: 910, path: [ray[1], ray[2]] }], 0);
  assert.equal(two[0].segments.length, 2);
  // a unit recruited and moved in sight: the spawn is applied first
  const born = { type: 'spawn', unit: mk(913, 1, ray[2].q, ray[2].r) };
  const bornTr = enemyTracks(b2, [born, { type: 'move', unitId: 913, path: [ray[2], ray[1]] }], 0);
  assert.deepEqual(bornTr.map((t) => t.unitId), [913]);
  // no fog: every move is seen in full
  const open = cloneState(before);
  open.fog = false;
  assert.deepEqual(enemyTracks(open, evs, 0)[0].segments, [[ray[6], ray[5], ray[4], ray[3], ray[2], ray[1]]]);
  // the report carries them; game over: none
  assert.deepEqual(turnReport(before, evs, 0).tracks, tr);
  const over = cloneState(before);
  over.winner = 1;
  assert.deepEqual(enemyTracks(over, evs, 0), []);
  // real AI turns: every inner tile of a trail was in the viewer's sight at the time, and that sight only
  // shrinks during the enemy turn – so it lies within the sight at the start of the turn
  for (const seed of [2, 5]) {
    const g = createGame({ seed, fog: true, happenings: false });
    for (let i = 0; i < 10 && g.winner === null; i++) {
      endTurn(g);
      drainEvents(g);
      const b = cloneState(g);
      const visB = visibleTiles(b, 0);
      runAITurn(g);
      const t = enemyTracks(b, drainEvents(g), 0);
      for (const x of t) {
        assert.ok(x.steps >= 1);
        for (const seg of x.segments) {
          assert.ok(seg.length >= 2);
          for (const p of seg.slice(1, -1)) assert.ok(visB.has(`${p.q},${p.r}`), 'inner tiles of a trail were in sight');
        }
      }
    }
  }
});

import { enemyHeadings, headingText, headingUnitText } from '../src/game.js';
import { HEADING } from '../src/rules.js';

test('enemy headings: a trail that closes in on an own city names it, wandering or walking away does not', () => {
  const A = { id: 1, owner: 0, name: 'Oakford', q: 0, r: 0 };
  const B = { id: 2, owner: 0, name: 'Ashby', q: 10, r: 0 };
  const E = { id: 3, owner: 1, name: 'Darkhold', q: -5, r: 12 };
  const st = { cities: [A, B, E] };
  const tr = (unitId, segs, type = 'warrior') => ({ unitId, type, segments: segs.map((s) => s.map(([q, r]) => ({ q, r }))), steps: segs.reduce((n, s) => n + s.length - 1, 0) });
  // straight at Oakford along r = 0: 6 → 3 (gain 3 of 3 steps)
  const straight = tr(10, [[[-6, 0], [-5, 0], [-4, 0], [-3, 0]]]);
  // round Oakford at a distance of 4 (no gain); it does close in on Ashby, but ends 10 tiles from it
  const past = tr(11, [[[0, -4], [1, -4], [2, -4], [3, -4], [4, -4]]]);
  // walking away from both
  const away = tr(12, [[[5, -2], [5, -3], [5, -4], [5, -5]]]);
  // closing in but still far off (ends 9 tiles from every own city)
  const far = tr(13, [[[-13, 0], [-12, 0], [-11, 0], [-10, 0], [-9, 0]]]);
  // a zig-zag that wins only 2 tiles in 6 seen steps – not even half: no heading
  const zig = tr(14, [[[-5, 0], [-4, 0], [-5, 0], [-4, 0], [-3, 0], [-4, 0], [-3, 0]]]);
  // two segments: start of the first and end of the last count (gain 4 towards Ashby, ends 2 away)
  const twoSeg = tr(15, [[[16, 0], [15, 0]], [[14, 0], [13, 0], [12, 0]]], 'horseman');
  const out = enemyHeadings(st, [straight, past, away, far, zig, twoSeg], 0);
  assert.deepEqual(out, [
    { unitId: 15, type: 'horseman', cityId: 2, city: 'Ashby', dist: 2, gain: 4 },
    { unitId: 10, type: 'warrior', cityId: 1, city: 'Oakford', dist: 3, gain: 3 },
  ], 'nearest first; past, away, far and zig-zag give nothing');
  assert.ok(HEADING.range === 8 && HEADING.minGain === 2);
  // the enemy's own city is never a target; the other player sees the trails the other way round
  assert.deepEqual(enemyHeadings(st, [tr(16, [[[-5, 15], [-5, 14], [-5, 13]]])], 0), []);
  assert.equal(enemyHeadings(st, [tr(16, [[[-5, 15], [-5, 14], [-5, 13]]])], 1)[0].city, 'Darkhold');
  // between two cities: the bigger gain wins, on a tie the nearer city
  const mid = tr(17, [[[7, -4], [7, -3], [6, -2], [6, -1], [5, 0]]]); // gain 2 to both, ends 5 from both
  assert.equal(enemyHeadings(st, [mid], 0)[0].city, 'Oakford', 'tie in gain and distance: city list order');
  const lean = tr(18, [[[7, -3], [7, -2], [7, -1], [7, 0]]]); // gain 3 to Ashby (ends 3 away), none to Oakford
  assert.equal(enemyHeadings(st, [lean], 0)[0].city, 'Ashby');
  assert.deepEqual(enemyHeadings(st, [], 0), []);
  assert.deepEqual(enemyHeadings(st, undefined, 0), []);
  assert.deepEqual(enemyHeadings({ cities: [E] }, [straight], 0), [], 'no own cities: nothing');
  // texts
  assert.equal(headingText({ headings: [out[1]] }), '➹ An enemy Warrior is closing in on Oakford (3 tiles away).');
  const many = [
    { unitId: 1, type: 'warrior', cityId: 1, city: 'Oakford', dist: 3, gain: 2 },
    { unitId: 2, type: 'archer', cityId: 2, city: 'Ashby', dist: 1, gain: 2 },
    { unitId: 3, type: 'warrior', cityId: 1, city: 'Oakford', dist: 2, gain: 2 },
  ];
  assert.equal(headingText({ headings: many }), '➹ 2 enemy units are closing in on Oakford (nearest 2 tiles away), 1 on Ashby.');
  assert.equal(headingText({ headings: [many[1]] }), '➹ An enemy Archer is closing in on Ashby (1 tile away).');
  assert.equal(headingText({ headings: [] }), '');
  assert.equal(headingText(null), '');
  assert.equal(headingUnitText(out[0]), '➹ Closing in on Ashby (2 tiles away).');
  assert.equal(headingUnitText({ ...out[0], dist: 1 }), '➹ Closing in on Ashby (1 tile away).');
  assert.equal(headingUnitText(null), '');
});

test('enemy headings: the turn report warns of a rider coming out of the fog at the capital', () => {
  const s = createGame({ seed: 1, fog: true, happenings: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.cities = s.cities.filter((c) => c.id === cap.id || distance(c, cap) > 9);
  const mk = (id, owner, q, r, type = 'warrior') => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const line = (dir, n) => Array.from({ length: n }, (_, i) => ({ q: cap.q + DIRS[dir][0] * i, r: cap.r + DIRS[dir][1] * i }));
  const ray = line(Object.keys(DIRS).find((d) => line(d, 7).every((p) => tileAt(s, p.q, p.r))), 7);
  s.units = [mk(900, 0, cap.q, cap.r), mk(910, 1, ray[6].q, ray[6].r, 'horseman')];
  s.nextUnitId = 1000;
  s.current = 1;
  const before = cloneState(s);
  const evs = [{ type: 'move', unitId: 910, path: [ray[6], ray[5], ray[4], ray[3], ray[2]] }];
  const rep = turnReport(before, evs, 0);
  assert.deepEqual(rep.tracks[0].segments, [[ray[3], ray[2]]], 'precondition: one step seen');
  assert.deepEqual(rep.headings, [], 'a single seen step is not enough to tell');
  const evs2 = [...evs, { type: 'move', unitId: 910, path: [ray[2], ray[1]] }];
  const rep2 = turnReport(before, evs2, 0);
  assert.deepEqual(rep2.headings, [{ unitId: 910, type: 'horseman', cityId: cap.id, city: cap.name, dist: 1, gain: 2 }]);
  assert.equal(cap.name, 'Your Capital', 'precondition');
  assert.equal(headingText(rep2), '➹ An enemy Horseman is closing in on your capital (1 tile away).');
  assert.equal(headingUnitText(rep2.headings[0]), '➹ Closing in on your capital (1 tile away).');
  assert.equal(reportIsBad(rep2), false, 'a warning, not damage done');
  // a rider leaving the capital's surroundings gives no heading
  const b3 = cloneState(before);
  b3.units = [mk(900, 0, cap.q, cap.r), mk(910, 1, ray[1].q, ray[1].r, 'horseman')];
  assert.deepEqual(turnReport(b3, [{ type: 'move', unitId: 910, path: [ray[1], ray[2], ray[3], ray[4]] }], 0).headings, []);
  // real AI turns: every heading points at an own city the unit ended up closer to and within range
  for (const seed of [3, 7]) {
    const g = createGame({ seed, fog: true, happenings: false });
    for (let i = 0; i < 10 && g.winner === null; i++) {
      endTurn(g);
      drainEvents(g);
      const b = cloneState(g);
      runAITurn(g);
      const r = turnReport(b, drainEvents(g), 0);
      for (const h of r.headings) {
        const c = g.cities.find((x) => x.id === h.cityId);
        assert.equal(c.owner, 0);
        assert.ok(h.gain >= HEADING.minGain && h.dist <= HEADING.range);
        assert.ok(r.tracks.some((t) => t.unitId === h.unitId));
      }
    }
  }
});

test('ghost range: where a last-seen enemy could be by the end of its next turn', async () => {
  const { ghostRange, ghostRangeText } = await import('../src/game.js');
  const s = createGame({ seed: 1, fog: true, happenings: false, seasons: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  s.cities = s.cities.filter((c) => c.id === cap.id || distance(c, cap) > 12);
  const all = Object.keys(s.tiles);
  s.explored = [all.slice(), all.slice()];
  const spot = Object.values(s.tiles).filter((t) => distance(t, cap) === 6).sort((a, b) => a.q - b.q || a.r - b.r)[0];
  const marker = (type, extra = {}) => ({ unitId: 950, type, owner: 1, q: spot.q, r: spot.r, hp: UNIT_TYPES[type].hp, turn: s.turn, ...extra });
  const before = JSON.stringify(s);
  // a warrior seen this turn: one enemy turn of moves – plains cost 1, so every tile within its move
  const w = ghostRange(s, marker('warrior'), 0);
  assert.equal(JSON.stringify(s), before, 'pure');
  assert.equal(w.turns, 1);
  const move = UNIT_TYPES.warrior.move;
  for (const t of Object.values(s.tiles)) {
    assert.equal(w.tiles.has(key(t.q, t.r)), distance(t, spot) <= move && isPassable(s, t.q, t.r), `${t.q},${t.r}`);
  }
  assert.ok([...w.tiles.values()].every((t) => t === 1));
  assert.deepEqual(w.cities, [], 'the capital is 6 tiles away');
  assert.equal(ghostRangeText(w), `🕰 By the end of the enemy's next turn it could be on any of ${w.tiles.size} known tiles.`);
  // seen longer ago: more turns of moves, and now the capital is within reach
  const old = marker('warrior', { turn: s.turn - (Math.ceil(6 / move) - 1) });
  const o = ghostRange(s, old, 0);
  assert.equal(o.turns, Math.ceil(6 / move));
  assert.deepEqual(o.cities.map((c) => [c.id, c.turn]), [[cap.id, Math.ceil(6 / move)]]);
  assert.ok(ghostRangeText(o).endsWith(` – it could reach ${cap.name}.`));
  // seen walking into the fog: it may have kept walking, one more turn
  assert.equal(ghostRange(s, marker('warrior', { left: true }), 0).turns, 2);
  // only known land: forget everything but the marker's surroundings
  s.explored[0] = all.filter((k) => { const [q, r] = k.split(',').map(Number); return distance({ q, r }, spot) <= 1; });
  const small = ghostRange(s, marker('horseman'), 0);
  assert.ok([...small.tiles.keys()].every((k) => s.explored[0].includes(k)));
  assert.equal(small.tiles.size, s.explored[0].filter((k) => { const [q, r] = k.split(',').map(Number); return isPassable(s, q, r); }).length);
  s.explored[0] = all.slice();
  // rough ground slows it: hills around the marker cost more
  for (const t of Object.values(s.tiles)) if (distance(t, spot) >= 1 && distance(t, spot) <= 3) t.terrain = 'hills';
  const slow = ghostRange(s, marker('warrior'), 0);
  assert.ok(slow.tiles.size < w.tiles.size, `${slow.tiles.size} < ${w.tiles.size}`);
  // a scout never walks into a foreign city
  for (const t of Object.values(s.tiles)) t.terrain = 'plains';
  const scout = ghostRange(s, marker('scout', { turn: s.turn - 5 }), 0);
  assert.ok(!scout.tiles.has(key(cap.q, cap.r)) && scout.cities.length === 0);
  // nothing without fog, after the game or without a marker
  assert.equal(ghostRange({ ...s, fog: false }, marker('warrior'), 0), null);
  assert.equal(ghostRange({ ...s, winner: 0 }, marker('warrior'), 0), null);
  assert.equal(ghostRange(s, null, 0), null);
  // the enemy panel row names the cities a last-seen unit could reach
  s.units = s.units.filter((u) => u.owner === 0);
  s.sightings = [[old], []];
  const row = enemyIntel(s, 0).rows.find((r) => r.unitId === 950);
  assert.ok(row && !row.inSight);
  assert.deepEqual(row.reaches, [cap.name]);
  assert.ok(intelRowText(row).endsWith(`🕰 could reach ${cap.name}`));
});

test('ghost range: on real AI games ranges stay on known land, and units seen again are mostly inside them', async () => {
  const { ghostRange } = await import('../src/game.js');
  let again = 0;
  let inside = 0;
  for (const seed of [3, 8, 11]) {
    const s = createGame({ seed, fog: true });
    updateSightings(s, 0);
    for (let round = 0; round < 25 && s.winner === null; round++) {
      const explored = exploredTiles(s, 0);
      const ranges = new Map();
      for (const g of lastSeen(s, 0)) {
        const range = ghostRange(s, g, 0);
        assert.ok(range.tiles.has(key(g.q, g.r)) || !explored.has(key(g.q, g.r)), 'the marker tile is in its own range');
        for (const k of range.tiles.keys()) {
          const [q, r] = k.split(',').map(Number);
          // (the marker itself may stand on a fog tile the player never explored – the step it walked into)
          assert.ok((explored.has(k) || k === key(g.q, g.r)) && isPassable(s, q, r), `seed ${seed}: ${k} is known passable land`);
        }
        for (const c of range.cities) {
          assert.ok(range.tiles.has(key(c.q, c.r)) && s.cities.find((x) => x.id === c.id).owner === 0);
        }
        ranges.set(g.unitId, range);
      }
      endTurn(s);
      const events = drainEvents(s);
      runAITurn(s);
      events.push(...drainEvents(s));
      if (s.winner !== null) break;
      updateSightings(s, 0, events);
      const visible = visibleTiles(s, 0);
      for (const [id, range] of ranges) {
        const u = getUnit(s, id);
        if (!u || !visible.has(key(u.q, u.r))) continue;
        again++;
        if (range.tiles.has(key(u.q, u.r))) inside++;
      }
    }
  }
  // the range ignores forced marches and paths through unexplored land, so a few may slip out
  if (again >= 5) assert.ok(inside / again >= 0.7, `${inside} of ${again} inside`);
});

import { ambushBonus } from '../src/game.js';
import { AMBUSH } from '../src/rules.js';

test('ambush: a warrior or spearman in forest striking a unit in the open gets +20 %, only then; preview, breakdown, attack, texts', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 3);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: 2, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center);
  const me = mk(900, 0, around[0]);
  s.units = [me, foe];
  const flat = previewAttack(s, me, foe);
  assert.equal(flat.ambush, 0);
  assert.equal(ambushBonus(s, me, foe), 0, 'both in the open: no ambush');
  tileAt(s, me.q, me.r).terrain = 'forest';
  assert.equal(ambushBonus(s, me, foe), AMBUSH.atkBonus);
  const amb = previewAttack(s, me, foe);
  assert.equal(amb.ambush, AMBUSH.atkBonus);
  assert.ok(amb.damage > flat.damage, `ambush ${amb.damage} > open ${flat.damage}`);
  assert.ok(amb.counter <= flat.counter, 'the counter is not boosted (the forest even shields the attacker)');
  // the defender's blow back never ambushes, even from forest onto plains it is the attacker who stands in the trees
  assert.equal(ambushBonus(s, foe, me), 0);
  // a spearman ambushes too; horsemen, archers and scouts don't
  assert.equal(ambushBonus(s, { ...me, type: 'spearman' }, foe), AMBUSH.atkBonus);
  for (const type of ['horseman', 'archer', 'scout', 'catapult']) assert.equal(ambushBonus(s, { ...me, type }, foe), 0, type);
  // only against the open: a defender in forest or on hills, or in a city, is not caught
  for (const terrain of ['forest', 'hills']) {
    tileAt(s, foe.q, foe.r).terrain = terrain;
    assert.equal(ambushBonus(s, me, foe), 0, terrain);
  }
  tileAt(s, foe.q, foe.r).terrain = 'plains';
  s.cities.push({ id: 99, name: 'Testford', q: foe.q, r: foe.r, owner: 1, capital: false, buildings: [], size: 1, growth: 0 });
  assert.equal(ambushBonus(s, me, foe), 0, 'a city is no open field');
  s.cities.pop();
  // the breakdown names it and still multiplies to the preview's attack
  const bd = combatBreakdown(s, me, foe);
  assert.ok(bd.attack.factors.some((f) => f.text.includes('ambush +20 %')), JSON.stringify(bd.attack.factors));
  assert.ok(Math.abs(bd.attack.value - previewAttack(s, me, foe).atk) < 1e-9);
  // stacks additively with flanking
  s.units.push(mk(911, 0, around[2]));
  const both = previewAttack(s, me, foe);
  assert.ok(Math.abs(both.flank - FLANK.perUnit) < 1e-9 && both.ambush === AMBUSH.atkBonus);
  assert.ok(both.damage >= amb.damage);
  // the map key explains forest
  assert.match(mapKeyText(s, 0, 'forest'), /ambush from it: \+20 % attack on units in the open/);
  // the real attack deals the previewed damage
  s.current = 0;
  const expected = previewAttack(s, me, foe).damage;
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(getUnit(s, foe.id) ? getUnit(s, foe.id).hp : 0, Math.max(0, UNIT_TYPES.warrior.hp - expected));
});

import { tangledIn, terrainDefense, unitSummary as tangleSummary } from '../src/game.js';
import { TANGLE } from '../src/rules.js';

test('tangled: a horseman in forest outside a city gets no terrain defense; others and cities keep it; preview, breakdown, attack, texts', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 3);
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const rider = mk(901, 1, center, 'horseman');
  const me = mk(900, 0, around[0]);
  s.units = [me, rider];
  const open = previewAttack(s, me, rider);
  assert.equal(open.tangled, false);
  assert.equal(tangledIn(s, rider), false, 'on plains a rider is not tangled');
  center.terrain = 'forest';
  assert.ok(TANGLE.types.includes('horseman') && TANGLE.terrain.includes('forest'));
  assert.equal(tangledIn(s, rider), true);
  assert.equal(terrainDefense(s, rider, center), 0, 'no forest defense for the rider');
  const woods = previewAttack(s, me, rider);
  assert.equal(woods.tangled, true);
  assert.equal(woods.damage, open.damage, 'the forest gives a rider nothing – the same blow as in the open');
  // a warrior in the same forest keeps its +25 %
  const foot = { ...rider, id: 902, type: 'warrior', hp: UNIT_TYPES.warrior.hp };
  assert.equal(tangledIn(s, foot), false);
  const footShelter = terrainDefense(s, foot, center);
  assert.ok(footShelter >= TERRAIN.forest.defBonus, `foot ${footShelter}`);
  // hills still shelter a rider; a city in the forest shelters it too
  center.terrain = 'hills';
  assert.equal(tangledIn(s, rider), false);
  assert.equal(terrainDefense(s, rider, center), TERRAIN.hills.defBonus);
  center.terrain = 'forest';
  s.cities.push({ id: 99, name: 'Testford', q: center.q, r: center.r, owner: 1, capital: false, buildings: [], size: 1, growth: 0 });
  assert.equal(tangledIn(s, rider), false, 'a town gives the horses room');
  assert.equal(terrainDefense(s, rider, center), footShelter);
  s.cities.pop();
  // asking about another tile with a unit-like object; nothing for missing input
  assert.equal(tangledIn(s, { type: 'horseman', owner: 0 }, center), true);
  assert.equal(tangledIn(s, null, center), false);
  assert.equal(tangledIn(s, { owner: 0 }, center), false, 'no type (cityInfo asks with an owner only)');
  // the forest still gives cover from arrows
  const archer = mk(903, 0, around[3], 'archer');
  s.units.push(archer);
  assert.ok(previewAttack(s, archer, rider).cover > 0, 'cover from shots stays');
  s.units.pop();
  // the breakdown says why and still multiplies to the preview
  const bd = combatBreakdown(s, me, rider);
  assert.ok(bd.defense.factors.some((f) => f.text === 'forest: no shelter for riders' && f.mult === 1), JSON.stringify(bd.defense.factors));
  assert.ok(!bd.defense.factors.some((f) => f.text.startsWith('forest +')));
  assert.ok(Math.abs(bd.defense.value - previewAttack(s, me, rider).def) < 1e-9);
  // the tooltip summary names it
  assert.ok(tangleSummary(s, rider).notes.some((n) => n.includes('tangled in the forest')), JSON.stringify(tangleSummary(s, rider).notes));
  // a rider striking out of the forest takes the blow back as if in the open
  const fromWoods = previewAttack(s, rider, me);
  center.terrain = 'plains';
  assert.equal(fromWoods.counter, previewAttack(s, rider, me).counter);
  center.terrain = 'forest';
  // the map key mentions it
  assert.match(mapKeyText(s, 0, 'forest'), /horsemen get no defense from it outside a city/);
  assert.doesNotMatch(mapKeyText(s, 0, 'hills'), /horsemen get no defense/);
  // the real attack deals the previewed damage
  s.current = 0;
  const expected = previewAttack(s, me, rider).damage;
  assert.ok(attack(s, me.id, rider.id));
  assert.equal(getUnit(s, rider.id) ? getUnit(s, rider.id).hp : 0, Math.max(0, UNIT_TYPES.horseman.hp - expected));
});

import { vantagePoints, vantageAt, vantageText } from '../src/game.js';
import { VANTAGE } from '../src/rules.js';

test('vantage points: reachable forest tiles for an ambush and hills for high ground, with targets, damage and texts', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.current = 0;
  const center = tileAt(s, 5, 4);
  const around = neighbors(center.q, center.r);
  const post = tileAt(s, around[0].q, around[0].r);
  const start = neighbors(post.q, post.r).find((n) => distance(n, center) === 2);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center);
  const me = mk(900, 0, start);
  s.units = [me, foe];
  assert.deepEqual(vantagePoints(s, me), [], 'open land everywhere: no vantage');
  // a wood next to the enemy: an ambush spot with the preview damage from there
  post.terrain = 'forest';
  const before = JSON.stringify(s);
  const spots = vantagePoints(s, me);
  assert.equal(JSON.stringify(s), before, 'changes nothing');
  assert.equal(spots.length, 1, JSON.stringify(spots));
  const [spot] = spots;
  assert.deepEqual({ q: spot.q, r: spot.r, kind: spot.kind }, { q: post.q, r: post.r, kind: 'ambush' });
  assert.ok(Math.abs(spot.bonus - AMBUSH.atkBonus) < 1e-9);
  assert.equal(spot.targets.length, 1);
  assert.equal(spot.targets[0].id, foe.id);
  assert.equal(vantageAt(spots, post.q, post.r), spot);
  assert.equal(vantageAt(spots, start.q, start.r), null);
  assert.equal(vantageAt(null, post.q, post.r), null);
  assert.equal(vantageText(s, spot), `🌳 Ambush from the woods: +20 % attack on the Warrior (−${spot.targets[0].damage} HP)`);
  assert.equal(vantageText(s, null), '');
  // standing on the spot already is no vantage to walk to
  assert.deepEqual(vantagePoints(s, { ...me, q: post.q, r: post.r }).filter((v) => v.q === post.q && v.r === post.r), []);
  // the enemy hidden from view, an attack already made, a forced march or the game over: nothing
  assert.deepEqual(vantagePoints(s, me, new Set()), []);
  assert.equal(vantagePoints(s, me, new Set([key(foe.q, foe.r)])).length, 1);
  assert.deepEqual(vantagePoints(s, { ...me, hasAttacked: true }), []);
  assert.deepEqual(vantagePoints(s, { ...me, marched: true }), []);
  assert.deepEqual(vantagePoints(s, null), []);
  s.winner = 0;
  assert.deepEqual(vantagePoints(s, me), []);
  s.winner = null;
  // no ambush on an enemy in the woods or in a town, nor for an archer or a horseman
  center.terrain = 'forest';
  assert.deepEqual(vantagePoints(s, me), []);
  center.terrain = 'plains';
  s.cities.push({ id: 99, name: 'Testford', q: center.q, r: center.r, owner: 1, capital: false, buildings: [], size: 1, growth: 0 });
  assert.deepEqual(vantagePoints(s, me), [], 'a town is no open field');
  s.cities.pop();
  for (const type of ['archer', 'horseman']) assert.deepEqual(vantagePoints(s, { ...me, type }), [], type);
  // a hero target is named, two targets are listed hardest hit first
  foe.name = 'Ivo';
  assert.match(vantageText(s, vantagePoints(s, me)[0]), /attack on Ivo \(Warrior\) \(−\d+ HP\)$/);
  delete foe.name;
  const other = neighbors(post.q, post.r).find((n) => distance(n, center) === 1 && distance(n, start) === 2); // next to both, not on the way
  const foe2 = mk(902, 1, other, 'archer');
  s.units.push(foe2);
  const two = vantageAt(vantagePoints(s, me), post.q, post.r);
  assert.equal(two.targets.length, 2);
  assert.ok(two.targets[0].damage >= two.targets[1].damage);
  assert.match(vantageText(s, two), /^🌳 Ambush from the woods: \+20 % attack on 2 enemies \((Warrior|Archer) −\d+, (Warrior|Archer) −\d+\)$/);
  s.units.pop();
  // hills instead: high ground for anyone, also for an archer shooting from two tiles away
  post.terrain = 'hills';
  const high = vantageAt(vantagePoints(s, me), post.q, post.r);
  assert.equal(high.kind, 'high');
  assert.ok(Math.abs(high.bonus - HIGH_GROUND.atkBonus) < 1e-9);
  assert.match(vantageText(s, high), /^⛰ High ground: \+20 % attack on the Warrior/);
  const archer = mk(903, 0, start, 'archer');
  s.units = [archer, foe];
  assert.equal(vantageAt(vantagePoints(s, archer), post.q, post.r).kind, 'high');
  center.terrain = 'hills';
  assert.equal(vantageAt(vantagePoints(s, archer), post.q, post.r), null, 'no high ground on a unit up there too');
  center.terrain = 'plains';
  // the real move and attack deal what the spot promised
  s.units = [me, foe];
  post.terrain = 'forest';
  const promised = vantageAt(vantagePoints(s, me), post.q, post.r).targets[0].damage;
  assert.ok(moveUnit(s, me.id, post.q, post.r));
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(getUnit(s, foe.id) ? getUnit(s, foe.id).hp : 0, Math.max(0, UNIT_TYPES.warrior.hp - promised));
  assert.ok(VANTAGE.kinds.ambush && VANTAGE.kinds.high);
});

import { vantageTip } from '../src/game.js';

test('vantage advisor: a unit that strikes harder from a wood or hill in reach is pointed there, not when it would die or gain nothing', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false, seasons: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  s.current = 0;
  s.gold = [0, 0];
  const center = tileAt(s, 5, 4);
  const post = tileAt(s, neighbors(center.q, center.r)[0].q, neighbors(center.q, center.r)[0].r);
  const start = neighbors(post.q, post.r).find((n) => distance(n, center) === 2);
  const mk = (id, owner, p, type = 'warrior') => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const foe = mk(901, 1, center, 'spearman');
  const me = mk(900, 0, start);
  s.units = [me, foe];
  assert.equal(vantageTip(s, [me]), null, 'no wood: no hint');
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'vantage'));
  post.terrain = 'forest';
  const tip = vantageTip(s, [me]);
  assert.equal(tip.unit, me);
  assert.deepEqual({ q: tip.spot.q, r: tip.spot.r }, { q: post.q, r: post.r });
  assert.equal(tip.target.id, foe.id);
  assert.equal(tip.here, 0, 'out of reach from where it stands');
  assert.equal(tip.gain, tip.target.damage);
  const hint = adviseTurn(s, 0).find((t) => t.kind === 'vantage');
  assert.ok(hint, JSON.stringify(adviseTurn(s, 0)));
  assert.equal(hint.text, `Warrior can strike the enemy Spearman from the woods in an ambush (+20 %, −${tip.target.damage} HP) – select it to see the marked tile.`);
  assert.equal(hint.icon, '🌳');
  assert.equal(hint.unitId, me.id);
  assert.deepEqual(hint.spot, { q: post.q, r: post.r });
  // standing next to the target already in the open: the ambush still adds damage, the hint says by how much
  const side = neighbors(center.q, center.r).find((n) => distance(n, post) === 1);
  assert.ok(side, 'a tile next to the target and the wood');
  me.q = side.q; me.r = side.r;
  const near = vantageTip(s, [me]);
  assert.ok(near.here > 0 && near.target.damage > near.here, JSON.stringify(near));
  assert.match(adviseTurn(s, 0).find((x) => x.kind === 'vantage').text, new RegExp(`−${near.target.damage} HP instead of −${near.here}\\)`));
  me.q = start.q; me.r = start.r;
  // the striker would die to the blow back: no hint
  me.hp = 1;
  assert.equal(vantageTip(s, [me]), null);
  me.hp = UNIT_TYPES.warrior.hp;
  // already attacked or no moves left: no hint
  assert.equal(vantageTip(s, [{ ...me, hasAttacked: true }]), null);
  assert.equal(vantageTip(s, [{ ...me, movesLeft: 0 }]), null);
  // hills: high ground, with its own icon
  post.terrain = 'hills';
  const hill = adviseTurn(s, 0).find((t) => t.kind === 'vantage');
  assert.match(hill.text, /from the high ground \(\+20 %/);
  assert.equal(hill.icon, '⛰');
  // with fog, an enemy out of sight gives nothing; the AI's turn gives nothing
  assert.equal(vantageTip(s, [me], new Set()), null);
  s.current = 1;
  assert.deepEqual(adviseTurn(s, 0), []);
});

import { coverSpot, coverTip, coverText, moveExposure as exposureOf } from '../src/game.js';
import { COVER_SPOT } from '../src/rules.js';
test('take cover: an exposed unit is pointed at the wood or hill in reach where the blows next turn are lightest', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false, seasons: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 5);
  s.current = 0;
  s.gold = [0, 0];
  const mk = (id, owner, p, type) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const me = mk(900, 0, { q: 5, r: 4 }, 'archer');
  const foe = mk(901, 1, { q: 8, r: 4 }, 'warrior');
  s.units = [me, foe];
  const here = exposureOf(s, me, me.q, me.r);
  assert.ok(here.fatal, 'the archer could be destroyed where it stands');
  assert.equal(coverSpot(s, me), null, 'open land: no cover');
  assert.ok(!adviseTurn(s, 0).some((t) => t.kind === 'cover'));
  const near = neighbors(me.q, me.r).find((n) => distance(n, foe) === 3);
  const far = neighbors(me.q, me.r).find((n) => distance(n, foe) === 4);
  tileAt(s, near.q, near.r).terrain = 'forest';
  const before = JSON.stringify(s);
  const spot = coverSpot(s, me);
  assert.equal(JSON.stringify(s), before, 'changes nothing');
  const there = exposureOf(s, me, near.q, near.r);
  assert.deepEqual(spot, { q: near.q, r: near.r, terrain: 'forest', damage: there.damage, attackers: 1, here: here.damage, hereFatal: true, gain: here.damage - there.damage });
  assert.ok(spot.gain >= COVER_SPOT.minGain && !there.fatal);
  assert.equal(coverText(spot), `🌲 Take cover in the forest: up to −${there.damage} HP next turn instead of −${here.damage} here (enough to destroy it)`);
  assert.equal(coverText(null), '');
  const hint = adviseTurn(s, 0).find((t) => t.kind === 'cover');
  assert.ok(hint, JSON.stringify(adviseTurn(s, 0)));
  assert.equal(hint.text, `Archer can take cover in the forest: up to −${there.damage} HP next turn instead of −${here.damage} where it stands (enough to destroy it) – select it to see the marked tile.`);
  assert.equal(hint.icon, '🌲');
  assert.equal(hint.unitId, me.id);
  assert.deepEqual(hint.spot, { q: near.q, r: near.r });
  assert.deepEqual(coverTip(s, [me]), { unit: me, spot });
  assert.equal(coverTip(s, [me], null, null, new Set([me.id])), null, 'skipped');
  // hills shield better, with their own icon
  tileAt(s, near.q, near.r).terrain = 'hills';
  const hill = coverSpot(s, me);
  assert.equal(hill.terrain, 'hills');
  assert.ok(hill.damage < there.damage);
  assert.equal(adviseTurn(s, 0).find((t) => t.kind === 'cover').icon, '⛰');
  assert.match(coverText(hill), /^⛰ Take cover on the hills: /);
  // a wood out of the enemy's reach wins over a closer, lighter-hit one
  tileAt(s, near.q, near.r).terrain = 'forest';
  tileAt(s, far.q, far.r).terrain = 'forest';
  const safe = coverSpot(s, me);
  assert.deepEqual({ q: safe.q, r: safe.r, damage: safe.damage, attackers: safe.attackers }, { q: far.q, r: far.r, damage: 0, attackers: 0 });
  assert.equal(coverText(safe), `🌲 Take cover in the forest: out of reach of visible enemies next turn (up to −${here.damage} HP here, enough to destroy it)`);
  assert.match(adviseTurn(s, 0).find((t) => t.kind === 'cover').text, /^Archer can take cover in the forest out of reach of visible enemies \(up to −\d+ HP next turn where it stands, enough to destroy it\)/);
  tileAt(s, far.q, far.r).terrain = 'plains';
  // a tile where the blows would still destroy it is no cover
  me.hp = there.damage;
  assert.equal(coverSpot(s, me), null);
  me.hp = UNIT_TYPES.archer.hp;
  // a foe that can't reach it: nothing; without moves, out of turn, in fog or after the game: nothing
  foe.q = 11;
  assert.equal(coverSpot(s, me), null, 'safe where it stands');
  foe.q = 8;
  assert.equal(coverSpot(s, { ...me, movesLeft: 0 }), null);
  assert.equal(coverSpot(s, me, new Set()), null, 'an enemy out of sight counts for nothing');
  s.current = 1;
  assert.equal(coverSpot(s, me), null);
  s.current = 0;
  s.winner = 1;
  assert.equal(coverSpot(s, me), null);
  s.winner = null;
  // in an own city it stays put
  const town = { ...s.cities[0], q: me.q, r: me.r, owner: 0 };
  s.cities.push(town);
  assert.equal(coverSpot(s, me), null);
  s.cities.pop();
  assert.ok(coverSpot(s, me));
  // the advice holds: after the move the exposure is what was promised
  moveUnit(s, me.id, near.q, near.r);
  assert.equal(exposureOf(s, getUnit(s, me.id), near.q, near.r).damage, spot.damage);
});

import {
  rangeAt, hilltopAt, attackTargets as hillTargets, threatTiles as hillThreats, aimTiles as hillAimTiles,
  strikePlan as hillPlan, unitSummary as hillSummary, previewAttack as hillPreview, attack as hillAttack,
} from '../src/game.js';
import { planStrike as hillPlanStrike } from '../src/ai.js';
import { HILLTOP } from '../src/rules.js';

test('hilltop range: archers and catapults on hills shoot 1 tile farther – attack, counter, aim, threat, planner, AI, texts', () => {
  const s = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 4);
  const mk = (id, owner, q, r, type) => ({ id, type, owner, q, r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const archer = mk(900, 0, 5, 4, 'archer');
  const foe = mk(901, 1, 8, 4, 'warrior'); // 3 tiles east
  s.units = [archer, foe];
  s.current = 0;
  assert.equal(distance(archer, foe), 3);
  assert.equal(rangeAt(s, archer), UNIT_TYPES.archer.range);
  assert.equal(hilltopAt(s, archer), false);
  assert.deepEqual(hillTargets(s, archer), [], 'out of range on the plain');
  tileAt(s, 5, 4).terrain = 'hills';
  assert.equal(rangeAt(s, archer), UNIT_TYPES.archer.range + HILLTOP.bonus);
  assert.equal(hilltopAt(s, archer), true);
  assert.deepEqual(hillTargets(s, archer).map((u) => u.id), [foe.id], 'reaches 3 tiles from the hill');
  // melee units and scouts never get it; a catapult does; a unit-like at another tile can be asked
  for (const type of ['warrior', 'spearman', 'horseman', 'scout']) assert.equal(rangeAt(s, { type, q: 5, r: 4 }), UNIT_TYPES[type].range, type);
  assert.equal(rangeAt(s, { type: 'catapult', q: 5, r: 4 }), UNIT_TYPES.catapult.range + 1);
  assert.equal(rangeAt(s, archer, { q: 6, r: 4 }), UNIT_TYPES.archer.range, 'asked about a plain tile');
  // preview flags the hilltop shot; no counter from a warrior 3 tiles away
  const p = hillPreview(s, archer, foe);
  assert.equal(p.hilltop, true);
  assert.equal(p.counter, 0);
  assert.equal(p.counterHilltop, false);
  assert.equal(hillPreview(s, archer, { ...foe, q: 7, r: 4 }).hilltop, false, 'within the base range it is a normal shot');
  // an enemy archer on a hill strikes back at 3 tiles, on a plain it doesn't
  const enemyArcher = mk(902, 1, 8, 4, 'archer');
  s.units = [archer, enemyArcher];
  tileAt(s, 8, 4).terrain = 'hills';
  const back = hillPreview(s, archer, enemyArcher);
  assert.ok(back.counter > 0 && back.counterHilltop, JSON.stringify(back));
  tileAt(s, 8, 4).terrain = 'plains';
  assert.equal(hillPreview(s, archer, enemyArcher).counter, 0);
  // the real attack hits as previewed
  s.units = [archer, foe];
  const expected = hillPreview(s, archer, foe).damage;
  assert.ok(hillAttack(s, archer.id, foe.id));
  assert.equal(getUnit(s, foe.id).hp, UNIT_TYPES.warrior.hp - expected);
  // aiming covers 3 tiles from the hill
  const s2 = cloneState(s);
  const a2 = getUnit(s2, archer.id);
  a2.overwatch = true;
  assert.ok([...hillAimTiles(s2, a2)].every((k) => { const [q, r] = k.split(',').map(Number); return distance({ q, r }, a2) <= 3; }));
  assert.ok([...hillAimTiles(s2, a2)].some((k) => { const [q, r] = k.split(',').map(Number); return distance({ q, r }, a2) === 3; }));
  // unit summary
  assert.equal(hillSummary(s, archer).range, 3);
  assert.equal(hillSummary(s, archer).hilltop, true);
  assert.equal(hillSummary(s, foe).hilltop, false);
  assert.match(mapKeyText(s, 0, 'hills'), /archers and catapults here shoot 1 tile farther/);

  // threat: an enemy archer next to a hill can threaten a tile 3 tiles beyond it
  const s3 = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s3.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s3.cities = s3.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 6);
  // (an archer stuck on its tile by water all around, so only its range counts)
  const shooter = mk(910, 1, 9, 4, 'archer');
  for (const n of neighbors(9, 4)) tileAt(s3, n.q, n.r).terrain = 'water';
  s3.units = [shooter];
  const far = key(6, 4); // 3 tiles away
  const before = hillThreats(s3, 0);
  assert.ok(!before.has(far) && before.has(key(7, 4)));
  tileAt(s3, 9, 4).terrain = 'hills';
  const after = hillThreats(s3, 0);
  assert.ok(after.has(far) && after.has(key(7, 4)));
  assert.ok(![...after.keys()].some((k) => { const [q, r] = k.split(',').map(Number); return distance({ q, r }, shooter) > 3; }));

  // strike planner: an own archer that can step onto a hill shoots from it at 3 tiles
  const s4 = createGame({ seed: 1, fog: false });
  for (const t of Object.values(s4.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; delete t.stockade; }
  s4.cities = s4.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 6);
  // the archer at 4,4 can only step to 5,4 (water all around both), 3 tiles from the target
  const me = mk(920, 0, 4, 4, 'archer');
  const target = mk(921, 1, 8, 4, 'warrior');
  for (const n of [...neighbors(4, 4), ...neighbors(5, 4)]) {
    if (!(n.q === 4 && n.r === 4) && !(n.q === 5 && n.r === 4)) tileAt(s4, n.q, n.r).terrain = 'water';
  }
  s4.units = [me, target];
  s4.current = 0;
  const flatPlan = hillPlan(s4, target, 0);
  assert.ok(!flatPlan || !flatPlan.strikes.length, 'from plains the archer cannot get within 2 tiles');
  tileAt(s4, 5, 4).terrain = 'hills';
  const plan = hillPlan(s4, target, 0);
  assert.ok(plan && plan.strikes.some((st) => st.q === 5 && st.r === 4), JSON.stringify(plan));
  // and the AI does the same with its own archer
  const s5 = cloneState(s4);
  s5.current = 1;
  for (const u of s5.units) u.owner = 1 - u.owner;
  const aiArcher = getUnit(s5, me.id);
  assert.ok(hillPlanStrike(s5, aiArcher), 'the AI climbs the hill and shoots');
  assert.equal(aiArcher.q, 5);
  assert.ok(getUnit(s5, target.id).hp < UNIT_TYPES.warrior.hp);
});

test('hilltop reach vantage: a hill in reach from which a shooter hits an enemy beyond its usual range gets a badge, text and advisor hint', () => {
  const s = createGame({ seed: 1, fog: false, happenings: false, seasons: false });
  for (const t of Object.values(s.tiles)) { t.terrain = 'plains'; delete t.rivers; delete t.road; }
  s.cities = s.cities.filter((c) => distance(c, { q: 5, r: 4 }) > 6);
  s.current = 0;
  s.gold = [0, 0];
  const center = tileAt(s, 5, 4);
  const hill = Object.values(s.tiles).find((t) => distance(t, center) === 3
    && neighbors(t.q, t.r).some((n) => tileAt(s, n.q, n.r) && distance(n, center) === 4));
  const start = neighbors(hill.q, hill.r).find((n) => tileAt(s, n.q, n.r) && distance(n, center) === 4);
  const mk = (id, owner, p, type) => ({ id, type, owner, q: p.q, r: p.r, hp: UNIT_TYPES[type].hp, movesLeft: UNIT_TYPES[type].move, hasAttacked: false, xp: 0 });
  const me = mk(950, 0, start, 'archer');
  const foe = mk(951, 1, center, 'warrior');
  s.units = [me, foe];
  assert.equal(vantageAt(vantagePoints(s, me), hill.q, hill.r), null, 'plains: no reach');
  hill.terrain = 'hills';
  const spot = vantageAt(vantagePoints(s, me), hill.q, hill.r);
  assert.ok(spot, JSON.stringify(vantagePoints(s, me)));
  assert.equal(spot.kind, 'reach');
  assert.ok(Math.abs(spot.bonus - HIGH_GROUND.atkBonus) < 1e-9, 'shooting down from the hill: high ground too');
  assert.equal(spot.targets.length, 1);
  assert.equal(spot.targets[0].id, foe.id);
  assert.equal(spot.targets[0].dist, HILLTOP.bonus + UNIT_TYPES.archer.range);
  assert.equal(spot.targets[0].reach, true);
  assert.equal(spot.targets[0].counter, 0, 'a warrior three tiles away cannot strike back');
  assert.equal(vantageText(s, spot), `🏹 Hilltop reach: shoots the Warrior 3 tiles away (+20 %, −${spot.targets[0].damage} HP, no blow back)`);
  assert.ok(VANTAGE.kinds.reach && VANTAGE.kinds.reach.icon === '🏹');
  // only shooters reach farther; a warrior gets nothing from that hill (no target next to it)
  assert.equal(vantageAt(vantagePoints(s, { ...me, type: 'warrior' }), hill.q, hill.r), null);
  // advisor: out of range where it stands, so the whole blow is the gain
  const tip = vantageTip(s, [me]);
  assert.equal(tip.spot.kind, 'reach');
  assert.equal(tip.here, 0);
  const hint = adviseTurn(s, 0).find((t) => t.kind === 'vantage');
  assert.equal(hint.text, `Archer can strike the enemy Warrior from the hilltop, 3 tiles away (+20 %, no blow back, −${spot.targets[0].damage} HP) – select it to see the marked tile.`);
  assert.equal(hint.icon, '🏹');
  // an enemy archer on a hill too shoots back that far: the text says how much
  tileAt(s, center.q, center.r).terrain = 'hills';
  s.units = [me, mk(952, 1, center, 'archer')];
  const duel = vantageAt(vantagePoints(s, me), hill.q, hill.r);
  assert.equal(duel.kind, 'reach', 'both up high: no high ground, still the reach');
  assert.ok(duel.targets[0].counter > 0);
  assert.match(vantageText(s, duel), new RegExp(`^🏹 Hilltop reach: shoots the Archer 3 tiles away \\(−${duel.targets[0].damage} HP, −${duel.targets[0].counter} back\\)$`));
  tileAt(s, center.q, center.r).terrain = 'plains';
  // a target in the usual range too: still the reach badge, listing both; only the near one: high ground
  const below = neighbors(hill.q, hill.r).find((n) => tileAt(s, n.q, n.r) && distance(n, center) === 2);
  const close = mk(953, 1, below, 'warrior');
  s.units = [me, foe, close];
  const mixed = vantageAt(vantagePoints(s, me), hill.q, hill.r);
  assert.equal(mixed.kind, 'reach');
  assert.equal(mixed.targets.length, 2);
  assert.deepEqual(mixed.targets.map((t) => t.reach).sort(), [false, true]);
  assert.match(vantageText(s, mixed), /^🏹 Hilltop reach: shoots 2 enemies \(Warrior −\d+, Warrior −\d+\)$/);
  s.units = [me, close];
  assert.equal(vantageAt(vantagePoints(s, me), hill.q, hill.r).kind, 'high');
  // the real move and shot deal what the spot promised, with no blow back
  s.units = [me, foe];
  assert.ok(moveUnit(s, me.id, hill.q, hill.r));
  assert.ok(attack(s, me.id, foe.id));
  assert.equal(getUnit(s, foe.id).hp, UNIT_TYPES.warrior.hp - spot.targets[0].damage);
  assert.equal(getUnit(s, me.id).hp, UNIT_TYPES.archer.hp);
});

import { renameHero, heroNameProblem, tidyHeroName } from '../src/game.js';

test('rename hero: an own named unit takes a tidy, unique name; the chronicle notes it; others and bad names are refused', () => {
  const s = createGame({ seed: 3, fog: true });
  s.current = 0;
  const mine = s.units.find((u) => u.owner === 0);
  const theirs = s.units.find((u) => u.owner === 1);
  // only heroes have names
  assert.equal(heroNameProblem(s, mine, 'Bold'), 'only heroes have names');
  assert.equal(renameHero(s, mine.id, 'Bold'), false);
  mine.name = heroName(s, mine);
  theirs.name = heroName(s, theirs);
  const old = mine.name;
  // the AI's heroes can't be renamed, nor a unit that isn't in the game
  assert.equal(heroNameProblem(s, theirs, 'Bold'), 'not your unit');
  assert.equal(heroNameProblem(s, { ...mine }, 'Bold'), 'no such unit');
  assert.equal(heroNameProblem(s, null, 'Bold'), 'no such unit');
  // tidying and the rules for a name
  assert.equal(tidyHeroName('  Iron   Jan  '), 'Iron Jan');
  assert.equal(tidyHeroName(undefined), '');
  assert.equal(heroNameProblem(s, mine, '   '), 'type a name');
  assert.equal(heroNameProblem(s, mine, 'x'.repeat(HEROES.renameMax + 1)), `at most ${HEROES.renameMax} characters`);
  assert.equal(heroNameProblem(s, mine, 'x'.repeat(HEROES.renameMax)), '');
  for (const bad of ['<b>Bad</b>', 'Jan!', '-Jan', "Jan'", 'a&b', 'Ann"']) {
    assert.equal(heroNameProblem(s, mine, bad), "letters, digits, spaces, ' and - only", bad);
  }
  for (const ok of ["O'Brien", 'Anna-Lena', 'Old Tom 2', 'Šárka', 'Vladimír']) assert.equal(heroNameProblem(s, mine, ok), '', ok);
  assert.equal(heroNameProblem(s, mine, old), 'that is already its name');
  // names in use by any other unit – living, the enemy's or remembered – are taken (case ignored)
  assert.equal(heroNameProblem(s, mine, theirs.name.toUpperCase()), 'another unit already bears that name');
  s.fallen = [{ name: 'Gone Gus', type: 'warrior', owner: 0, xp: 3, kills: 1, fate: 'fell', turn: 1 }];
  assert.equal(heroNameProblem(s, mine, 'gone gus'), 'another unit already bears that name');
  // a refused name changes nothing
  const logLen = s.log.length;
  assert.equal(renameHero(s, mine.id, 'Jan!'), false);
  assert.equal(mine.name, old);
  assert.equal(s.log.length, logLen);
  // the rename itself: tidy name, a chronicle line only its owner sees, state stays valid and serializable
  assert.equal(renameHero(s, mine.id, '  Iron   Jan '), true);
  assert.equal(mine.name, 'Iron Jan');
  const entry = s.log[s.log.length - 1];
  assert.equal(entry.msg, `${old} the ${UNIT_TYPES[mine.type].name} is now called Iron Jan`);
  assert.deepEqual(entry.seen, [0]);
  assert.ok(logFor(s, 0).some((e) => e.msg === entry.msg));
  assert.ok(!logFor(s, 1).some((e) => e.msg === entry.msg), 'the enemy does not hear of it');
  assert.equal(unitTitle(mine), `Iron Jan (${UNIT_TYPES[mine.type].name})`);
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  // the old name is free again, and an automatic name never twins a chosen one (case ignored)
  assert.equal(heroNameProblem(s, theirs, old), 'not your unit');
  const other = { id: 9999 };
  const auto = heroName(s, other);
  assert.notEqual(auto.toLowerCase(), 'iron jan');
  mine.name = auto.toLowerCase();
  assert.notEqual(heroName(s, other).toLowerCase(), auto.toLowerCase(), 'a chosen lower-case twin keeps the automatic name taken');
  // the hall of fame shows the new name
  mine.name = 'Iron Jan';
  mine.kills = 2;
  assert.ok(hallOfFame(s, 0).some((h) => h.name === 'Iron Jan'));
});

import { serviceRecord, serviceText } from '../src/game.js';
import { SERVICE } from '../src/rules.js';

test('service record: units count the turn they joined, their battles and the cities they took; replay, hall of fame, validation', () => {
  const s = createGame({ seed: 3, fog: false });
  // starting units joined in turn 1; a fresh recruit has seen nothing yet
  for (const u of s.units) assert.equal(u.born, 1);
  const mine = s.units.find((u) => u.owner === 0 && u.type === 'warrior');
  assert.deepEqual(serviceRecord(s, mine), { born: 1, turns: 0, battles: 0, taken: 0, kills: 0 });
  assert.equal(serviceText(s, mine), `${SERVICE.icon} Joined this turn · no battles yet`);
  // a fight: both sides count one battle, the event replays it exactly
  s.turn = 4;
  s.units = s.units.filter((u) => u === mine || u.owner === 0);
  const spot = neighbors(mine.q, mine.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const foe = spawnUnit(s, 'warrior', 1, spot.q, spot.r);
  assert.equal(foe.born, 4);
  foe.hp = 30; // sturdy enough to survive
  mine.movesLeft = 1; mine.hasAttacked = false;
  s.current = 0;
  drainEvents(s);
  const before = cloneState(s);
  assert.equal(attack(s, mine.id, foe.id), true);
  assert.equal(mine.battles, 1);
  assert.equal(foe.battles, 1);
  for (const ev of drainEvents(s)) applyEvent(before, ev);
  assert.equal(getUnit(before, mine.id).battles, 1);
  assert.equal(getUnit(before, foe.id).battles, 1);
  assert.equal(serviceText(s, mine), `${SERVICE.icon} Since turn 1 (3 turns) · 1 battle`);
  // a capture counts for the conqueror, also on replay
  const town = s.cities.find((c) => c.owner === null);
  s.units = s.units.filter((u) => u === mine || (u.q !== town.q || u.r !== town.r));
  const near = neighbors(town.q, town.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  mine.q = near.q; mine.r = near.r; mine.movesLeft = 5; mine.hasAttacked = false;
  s.units = s.units.filter((u) => u !== foe); // no zone of control in the way
  drainEvents(s);
  const before2 = cloneState(s);
  assert.equal(moveUnit(s, mine.id, town.q, town.r), true);
  assert.equal(town.owner, 0);
  assert.equal(mine.taken, 1);
  for (const ev of drainEvents(s)) applyEvent(before2, ev);
  assert.equal(getUnit(before2, mine.id).taken, 1);
  mine.kills = 2; mine.battles = 3;
  assert.equal(serviceText(s, mine), `${SERVICE.icon} Since turn 1 (3 turns) · 3 battles · 2 kills · 1 city taken`);
  mine.taken = 2;
  assert.match(serviceText(s, mine), /2 cities taken$/);
  // a unit from an older save knows no start
  const old = { ...mine };
  delete old.born;
  assert.equal(serviceRecord(s, old).born, null);
  assert.equal(serviceText(s, old), `${SERVICE.icon} 3 battles · 2 kills · 2 cities taken`);
  // the hall of fame carries battles and cities, also for the fallen
  mine.name = heroName(s, mine);
  const row = hallOfFame(s, 0).find((h) => h.id === mine.id);
  assert.equal(row.battles, 3);
  assert.equal(row.taken, 2);
  s.fallen.push({ name: 'Gone Gus', type: 'archer', owner: 0, xp: 3, kills: 5, fate: 'fell', turn: 3, born: 1, battles: 6, taken: 1 });
  const gus = hallOfFame(s, 0).find((h) => h.name === 'Gone Gus');
  assert.equal(gus.battles, 6);
  assert.equal(gus.taken, 1);
  // state stays valid; bad records are refused
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  for (const [k, v] of [['born', 0], ['born', 99], ['battles', -1], ['battles', 1.5], ['taken', 'x']]) {
    const bad = JSON.parse(JSON.stringify(s));
    bad.units.find((u) => u.id === mine.id)[k] = v;
    assert.ok(stateProblem(bad), `${k} = ${v}`);
  }
  // an older save migrates with no records
  const v50 = JSON.parse(JSON.stringify(s));
  v50.version = 50;
  for (const u of v50.units) { delete u.born; delete u.battles; delete u.taken; }
  const m = migrateState(v50);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(stateProblem(m), null);
});

test('service record: a fallen hero keeps its record in the hall of fame after a real AI-vs-AI game', () => {
  const s = createGame({ seed: 4 });
  for (let i = 0; i < 80 && s.winner === null; i++) { runAITurn(s); endTurn(s); }
  const battles = s.units.reduce((n, u) => n + (u.battles || 0), 0) + s.fallen.reduce((n, f) => n + (f.battles || 0), 0);
  assert.ok(battles > 0, 'some battles were fought');
  for (const u of s.units) assert.ok(u.born >= 1 && u.born <= s.turn);
  for (const f of s.fallen) assert.ok(f.born >= 1 && Number.isInteger(f.battles ?? 0), 'a fallen hero keeps its record');
  if (s.fallen.some((f) => f.fate === 'fell')) assert.ok(s.fallen.some((f) => f.battles >= 1));
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
});

import { vengeanceBonus, wantedBy, wantedText } from '../src/game.js';
import { VENGEANCE } from '../src/rules.js';

test('vengeance: a fallen hero marks its killer, its side strikes it harder for 2 turns; counter-kills, replay, texts, expiry, validation', () => {
  let { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const [n1, n2, n3] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  // the AI's warrior kills a hero of the player on the AI's turn
  const killer = mk(1, 1, spot.q, spot.r, 'warrior', { hp: 30 });
  const hero = mk(2, 0, n1.q, n1.r, 'archer', { hp: 1, name: 'Ivo', xp: 4, kills: VENGEANCE.minKills });
  const plainFoe = mk(3, 0, n2.q, n2.r, 'warrior', { hp: 1 });
  const avenger = mk(4, 0, n3.q, n3.r, 'warrior');
  s.current = 1;
  // a nameless victim marks nobody, nor does a hero with too few kills
  assert.ok(attack(s, killer.id, plainFoe.id));
  assert.equal(killer.wanted, undefined, 'only a named hero is avenged');
  const rookie = mk(5, 0, n2.q, n2.r, 'archer', { hp: 1, name: 'Rook', xp: 4, kills: VENGEANCE.minKills - 1 });
  killer.hasAttacked = false; killer.movesLeft = 1;
  assert.ok(attack(s, killer.id, rookie.id));
  assert.equal(killer.wanted, undefined, `a hero needs ${VENGEANCE.minKills} kills`);
  killer.hasAttacked = false; killer.movesLeft = 1;
  drainEvents(s);
  const before = cloneState(s);
  const baseline = previewAttack(s, avenger, killer);
  assert.equal(baseline.vengeance, 0);
  assert.ok(attack(s, killer.id, hero.id));
  assert.deepEqual(killer.wanted, { by: 0, left: VENGEANCE.turns, hero: 'Ivo' }, 'killed on the enemy turn: your next 2 turns');
  const evs = drainEvents(s);
  assert.deepEqual(evs.find((e) => e.type === 'attack').wanted, { unitId: killer.id, by: 0, left: VENGEANCE.turns, hero: 'Ivo' });
  for (const e of evs) applyEvent(before, e);
  assert.deepEqual(getUnit(before, killer.id).wanted, killer.wanted, 'the mark replays exactly');
  assert.ok(s.log.some((l) => l.msg === `${VENGEANCE.icon} The comrades of Ivo swear vengeance on ${killer.name ? unitTitle(killer) : 'the Warrior'}`), s.log.map((l) => l.msg).join('|'));
  assert.deepEqual(wantedBy(s, 0).map((u) => u.id), [killer.id]);
  assert.deepEqual(wantedBy(s, 1), []);
  // texts while it is still the AI's turn
  assert.equal(wantedText(s, killer, 0), `${VENGEANCE.icon} Wanted: it slew Ivo – your units strike it +20 % (your next 2 turns)`);
  assert.equal(wantedText(s, avenger, 0), '');
  assert.equal(unitSummary(s, killer).wanted.hero, 'Ivo');
  assert.equal(unitSummary(s, avenger).wanted, null);
  // the bonus: only the hunting side, only on its attacks
  const p = previewAttack(s, avenger, killer);
  assert.equal(p.vengeance, VENGEANCE.atkBonus);
  assert.equal(vengeanceBonus(avenger, killer), VENGEANCE.atkBonus);
  assert.equal(vengeanceBonus(killer, avenger), 0, 'the hunted unit gets nothing');
  const unmarked = cloneState(s);
  delete getUnit(unmarked, killer.id).wanted;
  const plainP = previewAttack(unmarked, getUnit(unmarked, avenger.id), getUnit(unmarked, killer.id));
  const sum = 1 + plainP.flank + plainP.high + plainP.charge + plainP.sortie + plainP.ambush;
  assert.ok(Math.abs(p.atk - plainP.atk * (sum + VENGEANCE.atkBonus) / sum) < 1e-9, 'attack +20 % added to the other bonuses');
  assert.ok(p.damage > plainP.damage, `${p.damage} > ${plainP.damage}`);
  const bd = combatBreakdown(s, avenger, killer);
  assert.ok(bd.attack.factors.some((f) => f.text.includes('vengeance for Ivo +20 %')), JSON.stringify(bd.attack.factors));
  assert.ok(Math.abs(bd.attack.value - p.atk) < 1e-9, 'the breakdown agrees with the preview');
  // the hunted unit's own attacks don't change, and a counterattack carries no vengeance
  assert.deepEqual(previewAttack(s, killer, avenger), previewAttack(unmarked, getUnit(unmarked, killer.id), getUnit(unmarked, avenger.id)));
  // the blow back is the same strength per HP left as without the mark (no vengeance on counterattacks)
  assert.ok(p.counter > 0, 'the hunted unit strikes back');
  assert.ok(Math.abs(p.counterAtk / (killer.hp - p.damage) - plainP.counterAtk / (killer.hp - plainP.damage)) < 1e-9);
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  // expiry: the AI's turn end changes nothing, then the player's two turn ends run it down
  endTurn(s);
  assert.equal(killer.wanted.left, 2);
  assert.equal(s.current, 0);
  assert.equal(wantedText(s, killer, 0), `${VENGEANCE.icon} Wanted: it slew Ivo – your units strike it +20 % (this turn and next)`);
  endTurn(s);
  assert.equal(killer.wanted.left, 1);
  assert.equal(wantedText(s, killer, 0), `${VENGEANCE.icon} Wanted: it slew Ivo – your units strike it +20 % (your next turn)`);
  endTurn(s);
  assert.equal(wantedText(s, killer, 0), `${VENGEANCE.icon} Wanted: it slew Ivo – your units strike it +20 % (this turn only)`);
  endTurn(s);
  assert.equal(killer.wanted, undefined, 'the hunt is over');
  assert.equal(wantedText(s, killer, 0), '');

  // a counter-kill on the hero's own turn: the rest of that turn counts as well; the other side's view
  ({ s, mk } = advisorSetup());
  const d = mk(1, 0, spot.q, spot.r, 'spearman');
  const att = mk(2, 1, n1.q, n1.r, 'warrior', { hp: 1, name: 'Kaz', xp: 4, kills: 3 });
  s.current = 1;
  assert.ok(previewAttack(s, att, d).dies);
  assert.ok(attack(s, att.id, d.id));
  assert.deepEqual(d.wanted, { by: 1, left: VENGEANCE.turns + 1, hero: 'Kaz' });
  assert.equal(wantedText(s, d, 0), `${VENGEANCE.icon} Hunted: it slew the AI's Kaz – their units strike it +20 % (this turn and 2 more)`);
  endTurn(s);
  assert.equal(wantedText(s, d, 0), `${VENGEANCE.icon} Hunted: it slew the AI's Kaz – their units strike it +20 % (their next 2 turns)`);
  // a second hero's fall renews the mark (never shortens it) and names the newest hero
  d.wanted.left = 1;
  const att2 = mk(3, 1, n2.q, n2.r, 'warrior', { hp: 1, name: 'Mira', xp: 4, kills: 2 });
  s.current = 1;
  assert.ok(attack(s, att2.id, d.id));
  assert.deepEqual(d.wanted, { by: 1, left: VENGEANCE.turns + 1, hero: 'Mira' });
  // destroying the hunted unit ends it (nothing left to mark)
  const fin = mk(4, 1, n3.q, n3.r, 'horseman', { hp: 30 });
  d.hp = 1;
  assert.ok(previewAttack(s, fin, d).kills);
  assert.ok(attack(s, fin.id, d.id));
  assert.deepEqual(wantedBy(s, 1), []);
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);

  // validation and migration
  ({ s, mk } = advisorSetup());
  const u = mk(1, 1, spot.q, spot.r, 'warrior', { wanted: { by: 0, left: 2, hero: 'Ivo' } });
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  for (const w of [{ by: 1, left: 2, hero: 'Ivo' }, { by: 0, left: 0, hero: 'Ivo' }, { by: 0, left: VENGEANCE.turns + 2, hero: 'Ivo' }, { by: 0, left: 1, hero: '' }, { by: 5, left: 1, hero: 'Ivo' }, null, true]) {
    const bad = JSON.parse(JSON.stringify(s));
    bad.units.find((x) => x.id === u.id).wanted = w;
    assert.ok(stateProblem(bad), JSON.stringify(w));
  }
  const v51 = JSON.parse(JSON.stringify(s));
  v51.version = 51;
  delete v51.units[0].wanted;
  const m = migrateState(v51);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(stateProblem(m), null);
});

test('vengeance: real AI-vs-AI games keep valid marks only on living killers of named heroes', () => {
  let marked = 0;
  for (const seed of [2, 6]) {
    const s = createGame({ seed });
    for (let i = 0; i < 120 && s.winner === null; i++) {
      runAITurn(s);
      for (const e of drainEvents(s)) if (e.wanted) { marked++; assert.ok(e.wanted.hero); }
      endTurn(s);
      for (const u of s.units) if (u.wanted) assert.ok(u.wanted.by !== u.owner && u.wanted.left >= 1 && u.wanted.left <= VENGEANCE.turns + 1);
      assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
    }
  }
  assert.ok(marked > 0, 'some hero fell and was avenged');
});

import { mentorPairs, mentorPairOf, mentorText } from '../src/game.js';
import { MENTOR, RANKS as MENTOR_RANKS } from '../src/rules.js';

test('mentoring: an Elite teaches one adjacent own Recruit at the end of its turn; pairing, texts, promotion, replay', () => {
  const { s, mk } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const [n1, n2, n3, n4] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const elite = mk(1, 0, spot.q, spot.r, 'warrior', { xp: MENTOR_RANKS[2].xp, name: 'Edda' });
  const keen = mk(2, 0, n1.q, n1.r, 'archer', { xp: 2 });
  const fresh = mk(3, 0, n2.q, n2.r, 'warrior', { xp: 0 });
  const veteran = mk(4, 0, n3.q, n3.r, 'warrior', { xp: MENTOR_RANKS[1].xp, name: 'Bram' });
  const foe = mk(5, 1, n4.q, n4.r, 'warrior', { xp: 0 });
  // a Veteran doesn't teach; the Elite picks the recruit nearest promotion; veterans and enemies never learn
  let pairs = mentorPairs(s, 0);
  assert.deepEqual(pairs.map((p) => [p.mentor.id, p.student.id]), [[elite.id, keen.id]]);
  assert.equal(mentorPairOf(s, fresh), null);
  assert.equal(mentorPairOf(s, veteran), null);
  assert.deepEqual(mentorPairs(s, 1), []);
  assert.equal(mentorText(s, keen, 0), `${MENTOR.icon} Learns from Edda (Warrior) at the end of your turn: +1 XP – promoted to Veteran`);
  assert.equal(mentorText(s, elite, 0), `${MENTOR.icon} Teaches the Archer next to it at the end of your turn (+1 XP)`);
  assert.equal(mentorText(s, fresh, 0), '');
  assert.equal(mentorText(s, keen, 1), '', 'another side sees nothing');
  // the end of the turn: the archer learns, is promoted (heal and name), the fresh warrior gets nothing
  keen.hp = 3;
  drainEvents(s);
  const before = cloneState(s);
  endTurn(s);
  assert.equal(keen.xp, 3);
  assert.equal(rankOf(keen), 1);
  assert.ok(keen.name, 'a promoted student earns a name');
  assert.equal(fresh.xp, 0);
  assert.equal(foe.xp, 0);
  const evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'mentor');
  assert.equal(evs.filter((e) => e.type === 'mentor').length, 1);
  assert.equal(ev.unitId, keen.id); assert.equal(ev.mentorId, elite.id); assert.equal(ev.promoted, true);
  for (const e of evs) applyEvent(before, e);
  const replayed = getUnit(before, keen.id);
  assert.deepEqual([replayed.xp, replayed.name], [keen.xp, keen.name], 'the lesson replays exactly');
  assert.equal(replayed.hp, 3 + XP.promotionHeal, 'the promotion heal replays (the turn heal after it is no event)');
  assert.deepEqual(eventTiles(before, ev).length, 2);
  // the AI's end of turn teaches only its own units
  endTurn(s);
  assert.equal(fresh.xp, 0);
  // next own turn: now the fresh warrior is the Elite's only student
  assert.deepEqual(mentorPairs(s, 0).map((p) => p.student.id), [fresh.id]);
  assert.equal(mentorText(s, fresh, 0), `${MENTOR.icon} Learns from Edda (Warrior) at the end of your turn: +1 XP (1/3 to Veteran)`);
  endTurn(s);
  assert.equal(fresh.xp, 1);
  // two Elites next to one recruit: it learns once a turn
  const elite2 = mk(6, 0, n4.q, n4.r, 'spearman', { xp: MENTOR_RANKS[2].xp, name: 'Gwen' });
  s.units = s.units.filter((u) => u !== foe);
  assert.equal(mentorPairs(s, 0).filter((p) => p.student.id === fresh.id).length, 1);
  assert.ok(elite2);
  // out of range: nothing
  const farTile = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && distance(t, spot) > 3);
  const far = mk(7, 0, farTile.q, farTile.r, 'warrior', { xp: 0 });
  assert.equal(mentorPairOf(s, far), null);
  // after the game nothing is shown
  s.winner = 0;
  assert.equal(mentorText(s, fresh, 0), '');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
});

test('mentoring: real AI-vs-AI games teach only recruits, never past Veteran', () => {
  let lessons = 0;
  for (const seed of [3, 7]) {
    const s = createGame({ seed });
    for (let i = 0; i < 200 && s.winner === null; i++) {
      const pairs = mentorPairs(s, s.current).map((p) => ({ mentor: p.mentor.id, student: p.student.id, xp: p.student.xp || 0 }));
      for (const p of pairs) {
        assert.ok(rankOf(getUnit(s, p.mentor)) >= MENTOR.minRank);
        assert.equal(rankOf(getUnit(s, p.student)), 0);
      }
      runAITurn(s);
      if (s.winner !== null) break;
      endTurn(s);
      for (const e of drainEvents(s)) if (e.type === 'mentor') {
        lessons++;
        assert.ok(rankOf({ xp: e.xp }) <= 1);
      }
    }
  }
  assert.ok(lessons > 0, 'some recruit learned from an Elite');
});

// ---------- epithets ----------
import { epithetOf, heroFullName, nextEpithet, epithetText } from '../src/game.js';
import { EPITHETS } from '../src/rules.js';

test('epithets: earned by kills, cities and battles in order; texts, chronicle, event, replay, hall of fame', () => {
  // pure: the first kind met wins, nameless units earn none
  assert.equal(epithetOf({ kills: 9 }), null, 'no name, no epithet');
  assert.equal(epithetOf({ name: 'Ivo', kills: 3, taken: 1, battles: 11 }), null);
  assert.equal(epithetOf({ name: 'Ivo', kills: 4 }).id, 'slayer');
  assert.equal(epithetOf({ name: 'Ivo', taken: 2, battles: 20 }).id, 'citytaker');
  assert.equal(epithetOf({ name: 'Ivo', kills: 4, taken: 2 }).id, 'slayer', 'kills come first');
  assert.equal(epithetOf({ name: 'Ivo', battles: 12 }).id, 'steadfast');
  assert.equal(heroFullName({ name: 'Ivo', battles: 12 }), 'Ivo the Steadfast');
  assert.equal(heroFullName({ name: 'Ivo' }), 'Ivo');
  assert.equal(heroFullName({ kills: 5 }), '');
  assert.deepEqual(nextEpithet({ name: 'Ivo', kills: 1, taken: 1, battles: 3 }).kind.id, 'citytaker', 'fewest deeds missing');
  assert.equal(nextEpithet({ name: 'Ivo', kills: 4 }), null);
  assert.equal(nextEpithet({ kills: 1 }), null);
  assert.equal(epithetText({ name: 'Ivo', owner: 0, kills: 2 }, 0), `${EPITHETS.icon} 2 more kills to be called “the Slayer”`);
  assert.equal(epithetText({ name: 'Ivo', owner: 0, taken: 1 }, 0), `${EPITHETS.icon} 1 more city taken to be called “the Citytaker”`);
  assert.equal(epithetText({ name: 'Ivo', owner: 1, kills: 2 }, 0), '', 'the enemy hero\u2019s progress stays unknown');
  assert.equal(epithetText({ name: 'Ivo', owner: 1, kills: 5 }, 0), `${EPITHETS.icon} Known as “the Slayer” – earned with 5 kills`);
  assert.equal(epithetText({ owner: 0, kills: 1 }, 0), '');

  // a kill that makes a Slayer
  const { s, mk, brookby } = advisorSetup();
  const spot = { q: 3, r: 6 };
  const [n1] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const hero = mk(1, 0, spot.q, spot.r, 'warrior', { xp: 3, name: 'Edda', kills: 3, battles: 5 });
  mk(2, 1, n1.q, n1.r, 'archer', { hp: 1 });
  drainEvents(s);
  const before = cloneState(s);
  assert.equal(epithetText(hero, 0), `${EPITHETS.icon} 1 more kill to be called “the Slayer”`);
  assert.ok(attack(s, 1, 2));
  assert.equal(hero.kills, 4);
  assert.equal(heroFullName(hero), 'Edda the Slayer');
  assert.equal(unitSummary(s, hero).epithet, 'the Slayer');
  const evs = drainEvents(s);
  const ev = evs.find((e) => e.type === 'attack');
  assert.equal(ev.attackerEpithet, 'slayer');
  assert.equal(ev.defenderEpithet, undefined);
  assert.ok(s.log.some((l) => l.msg === `${EPITHETS.icon} Your Edda (Warrior) is now known as Edda the Slayer (4 kills)`));
  for (const e of evs) applyEvent(before, e);
  assert.equal(heroFullName(getUnit(before, 1)), 'Edda the Slayer', 'the record replays, so does the epithet');
  // a second kill keeps the epithet: no new chronicle line
  s.current = 0; hero.hasAttacked = false; hero.movesLeft = 1;
  mk(3, 1, n1.q, n1.r, 'archer', { hp: 1 });
  const lines = s.log.length;
  assert.ok(attack(s, 1, 3));
  const ev2 = drainEvents(s).find((e) => e.type === 'attack');
  assert.equal(ev2.attackerEpithet, undefined);
  assert.ok(!s.log.slice(lines).some((l) => l.msg.startsWith(EPITHETS.icon)));
  // the hall of fame names it
  const row = hallOfFame(s, 0).find((h) => h.name === 'Edda');
  assert.equal(row.epithet, 'the Slayer');

  // a capture that makes a Citytaker
  const taker = mk(4, 0, 0, 0, 'horseman', { xp: 3, name: 'Gwen', taken: 1 });
  brookby.owner = 1;
  const free = neighbors(brookby.q, brookby.r).find((n) => isPassable(s, n.q, n.r) && !unitAt(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  taker.q = free.q; taker.r = free.r;
  s.units = s.units.filter((u) => u.owner === 0);
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r) && distance(t, brookby) > 4);
  mk(9, 1, far.q, far.r); // keeps the game going
  assert.ok(moveUnit(s, taker.id, brookby.q, brookby.r));
  assert.equal(brookby.owner, 0);
  const cap = drainEvents(s).find((e) => e.type === 'capture');
  assert.equal(cap.epithet, 'citytaker');
  assert.ok(s.log.some((l) => l.msg === `${EPITHETS.icon} Your Gwen (Horseman) is now known as Gwen the Citytaker (2 cities taken)`));
  // a renamed hero keeps its deeds and so its epithet; the fallen keep it in the hall of fame
  taker.name = 'Wren';
  assert.equal(heroFullName(taker), 'Wren the Citytaker');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
});

test('epithets: real AI-vs-AI games announce each one once, for named heroes that meet the record', () => {
  let earned = 0;
  for (const seed of [3, 7, 11]) {
    const s = createGame({ seed });
    for (let i = 0; i < 300 && s.winner === null; i++) {
      runAITurn(s);
      for (const e of drainEvents(s)) {
        const ids = [[e.attackerEpithet, e.attackerId], [e.defenderEpithet, e.defenderId], [e.epithet, e.unitId]];
        for (const [id, unitId] of ids) {
          if (!id) continue;
          earned++;
          const u = getUnit(s, unitId);
          if (u) assert.ok(u.name && epithetOf(u), 'an announced epithet belongs to a named hero');
        }
      }
      if (s.winner !== null) break;
      endTurn(s);
      drainEvents(s);
    }
    for (const u of [...s.units, ...(s.fallen || [])]) if (epithetOf(u)) assert.ok(u.name);
  }
  assert.ok(earned > 0, 'some hero earned a by-name');
});

import { turnWrapUp, wrapUpParts } from '../src/game.js';
import { WRAP_UP } from '../src/rules.js';

test('end-of-turn forecast: healing, lessons, wall shots and hunts as the end of the turn does them; nothing changes', () => {
  const { s, mk, capital } = advisorSetup();
  capital.buildings = ['walls'];
  assert.deepEqual(wrapUpParts(turnWrapUp(s, 0)), [], 'no units: nothing to say');
  const [c1, c2] = neighbors(capital.q, capital.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const hurt = mk(1, 0, capital.q, capital.r, 'warrior', { hp: 4 });
  const foe = mk(2, 1, c1.q, c1.r, 'horseman', { hp: 6 });
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r)
    && s.cities.every((c) => distance(c, t) >= 4) && neighbors(t.q, t.r).filter((n) => isPassable(s, n.q, n.r)).length >= 2);
  const [n1] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  mk(3, 0, spot.q, spot.r, 'warrior', { xp: RANKS[2].xp, name: 'Edda' });
  const keen = mk(4, 0, n1.q, n1.r, 'archer', { xp: RANKS[1].xp - 1, hp: 5 });
  const hunted = mk(5, 1, c2.q, c2.r, 'warrior', { hp: 10, wanted: { by: 0, left: 1, hero: 'Ivo' } });
  drainEvents(s);
  const before = JSON.stringify(s);
  const w = turnWrapUp(s, 0);
  assert.equal(JSON.stringify(s), before, 'the forecast changes nothing');
  assert.equal(w.heal.find((h) => h.unitId === hurt.id).from, 4);
  assert.deepEqual(w.lessons, [{ unitId: keen.id, mentorId: 3, promoted: true }]);
  assert.equal(w.volleys.length, 1);
  assert.equal(w.volleys[0].unitId, foe.id, 'the walls shoot the weakest enemy next to the city');
  assert.deepEqual(w.hunts, [{ unitId: hunted.id, hero: 'Ivo' }]);
  assert.deepEqual(w.frost, []);
  const healed = w.heal.reduce((t, h) => t + h.to - h.from, 0);
  // the units haven't acted yet, so a sure kill on one of the two enemies is left as well
  assert.equal(new Set(w.kills.map((k) => k.targetId)).size, 1);
  assert.deepEqual(wrapUpParts(w), [
    `${WRAP_UP.killIcon} 1 enemy could still be destroyed`,
    `✚ ${w.heal.length} units heal (+${healed} HP)`,
    `${MENTOR.icon} 1 lesson (1 promotion)`,
    `${WRAP_UP.volleyIcon} walls hit 1 enemy (−${VOLLEY.damage} HP)`,
    `${VENGEANCE.icon} the hunt for 1 unit ends`,
  ]);
  assert.ok(w.heal.some((h) => h.unitId === keen.id), 'the promotion heal counts as healing');
  // the real end of the turn does exactly that
  endTurn(s);
  for (const h of w.heal) assert.equal(getUnit(s, h.unitId).hp, h.to);
  assert.equal(foe.hp, w.volleys[0].hp);
  assert.equal(hunted.wanted, undefined);
  assert.equal(rankOf(keen), 1);
  // not on the other side's turn, nor after the game
  assert.equal(turnWrapUp(s, 0), null);
  assert.deepEqual(wrapUpParts(null), []);
  s.current = 0; s.winner = 1;
  assert.equal(turnWrapUp(s, 0), null);
});

test('end-of-turn forecast: winter frost, singular texts, and real AI-vs-AI turns end as forecast', () => {
  const { s, mk } = advisorSetup();
  s.turn = 10; // winter
  assert.equal(seasonKind(s).name, 'Winter');
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && s.cities.every((c) => distance(c, t) >= 4));
  const cold = mk(1, 0, spot.q, spot.r, 'warrior', { hp: 7 });
  assert.equal(frostLoss(s, cold), SEASONS.kinds.winter.frost);
  const w = turnWrapUp(s, 0);
  assert.deepEqual(w.frost, [{ unitId: cold.id, from: 7, to: 7 - SEASONS.kinds.winter.frost }]);
  assert.deepEqual(wrapUpParts(w), [`❄ 1 unit loses ${SEASONS.kinds.winter.frost} HP to the frost`]);
  assert.deepEqual(wrapUpParts({ heal: [{ from: 3, to: 5 }], frost: [], lessons: [{ promoted: false }, { promoted: false }], volleys: [], hunts: [{}, {}] }),
    ['✚ 1 unit heals (+2 HP)', `${MENTOR.icon} 2 lessons`, `${VENGEANCE.icon} the hunts for 2 units end`]);
  // real games: every forecast of the player's side matches what its end of turn does
  let checked = 0;
  for (const seed of [3, 7]) {
    const g = createGame({ seed, happenings: false }); // a plague at the start of the AI's turn can hit units near its cities
    for (let i = 0; i < 70 && g.winner === null; i++) {
      runAITurn(g);
      drainEvents(g);
      const f = g.current === 0 ? turnWrapUp(g, 0) : null;
      const hp = new Map(g.units.map((u) => [u.id, u.hp]));
      endTurn(g);
      const evs = drainEvents(g);
      if (!f) continue;
      checked++;
      for (const u of g.units.filter((x) => x.owner === 0 && hp.has(x.id))) {
        const change = [...f.heal, ...f.frost].find((h) => h.unitId === u.id);
        assert.equal(change ? change.to : hp.get(u.id), u.hp, `unit ${u.id} ends the turn as forecast`);
      }
      assert.equal(f.lessons.length, evs.filter((e) => e.type === 'mentor').length);
      assert.ok(f.volleys.length <= evs.filter((e) => e.type === 'volley').length);
    }
  }
  assert.ok(checked > 20);
});

test('end-of-turn forecast: units visible enemies could destroy next turn where they stand, fog-safe, priciest first', () => {
  const { s, mk } = advisorSetup({ fog: true });
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r)
    && s.cities.every((c) => distance(c, t) >= 4)
    && neighbors(t.q, t.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r)).length >= 4);
  const [n1, n2, n3, n4] = neighbors(spot.q, spot.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const lone = mk(1, 0, spot.q, spot.r, 'warrior', { hp: 3, movesLeft: 0, hasAttacked: true });
  mk(2, 1, n1.q, n1.r, 'warrior');
  updateExplored(s);
  let w = turnWrapUp(s, 0);
  assert.equal(w.danger.length, 1);
  assert.equal(w.danger[0].unitId, lone.id);
  assert.equal(w.danger[0].attackers, 1);
  assert.equal(wrapUpParts(w)[0], `${WRAP_UP.dangerIcon} 1 unit could fall next turn`, 'the danger comes first');
  // a healthy unit one enemy can't finish is not in danger
  lone.hp = 10;
  assert.deepEqual(turnWrapUp(s, 0).danger, []);
  // two more enemies can – the exact exposure counts all three
  mk(3, 1, n2.q, n2.r, 'warrior');
  mk(4, 1, n3.q, n3.r, 'horseman');
  const horse = mk(5, 0, n4.q, n4.r, 'horseman', { hp: 2 });
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.danger.map((d) => d.unitId), [horse.id, lone.id], 'the priciest unit first');
  assert.equal(w.danger.find((d) => d.unitId === lone.id).attackers, 3);
  assert.equal(wrapUpParts(w)[0], `${WRAP_UP.dangerIcon} 2 units could fall next turn`);
  // an enemy hidden in the fog is not counted
  s.units = s.units.filter((u) => u.id !== horse.id);
  updateExplored(s);
  const seen = visibleTiles(s, 0);
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !seen.has(`${t.q},${t.r}`)
    && distance(t, spot) >= 4);
  for (const id of [2, 3, 4]) { const e = getUnit(s, id); e.q = far.q; e.r = far.r; }
  assert.deepEqual(turnWrapUp(s, 0).danger, [], 'enemies out of sight are no warning');
  // the forecast changes nothing, and the real board after the turn matches the hp it judged by
  const before = JSON.stringify(s);
  turnWrapUp(s, 0);
  assert.equal(JSON.stringify(s), before);
});

test('end-of-turn forecast: danger in real AI-vs-AI games names only own units that could really be struck', () => {
  let warned = 0;
  for (const seed of [3, 11]) {
    const g = createGame({ seed });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      drainEvents(g);
      const f = g.current === 0 ? turnWrapUp(g, 0) : null;
      if (f) {
        for (const d of f.danger) {
          const u = getUnit(g, d.unitId);
          assert.equal(u.owner, 0);
          assert.ok(d.attackers >= 1 && d.damage >= 1);
          warned++;
        }
      }
      endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(warned > 0, 'some unit was warned about');
});

import { openGateText } from '../src/game.js';

test('end-of-turn forecast: open gates – own cities left empty that a visible enemy could walk into next turn', () => {
  const { s, mk, capital, brookby } = advisorSetup({ fog: true });
  brookby.owner = 0;
  const free = (c) => neighbors(c.q, c.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  // an own warrior next to each city keeps them in sight; nobody stands inside
  const [g1] = free(capital);
  mk(1, 0, g1.q, g1.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  const [b1, b2] = free(brookby);
  mk(2, 0, b1.q, b1.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  updateExplored(s, 0);
  assert.deepEqual(turnWrapUp(s, 0).open, [], 'no enemy in sight: no warning');
  // a scout next to Brookby can't take cities
  const scout = mk(3, 1, b2.q, b2.r, 'scout');
  updateExplored(s, 0);
  assert.deepEqual(turnWrapUp(s, 0).open, [], 'scouts never take cities');
  // a warrior there can
  scout.type = 'warrior';
  let w = turnWrapUp(s, 0);
  assert.deepEqual(w.open, [{ cityId: brookby.id, attackers: 1, nearestId: 3 }]);
  assert.deepEqual(wrapUpParts(w, s), [`${WRAP_UP.openIcon} ${brookby.name} could be taken next turn`]);
  assert.deepEqual(wrapUpParts(w), [`${WRAP_UP.openIcon} 1 city could be taken next turn`]);
  assert.equal(openGateText(s, w.open, brookby.id),
    `${WRAP_UP.openIcon} Nobody guards ${brookby.name} once your turn ends – an enemy Warrior 1 tile away could walk in next turn.`);
  assert.equal(openGateText(s, w.open, capital.id), '');
  // a second enemy next to the capital: the capital comes first, both named
  const g2 = free(capital).find((n) => !unitAt(s, n.q, n.r));
  mk(4, 1, g2.q, g2.r, 'horseman');
  updateExplored(s, 0);
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.open.map((o) => o.cityId), [capital.id, brookby.id], 'capital first');
  assert.equal(wrapUpParts(w, s)[0], `${WRAP_UP.openIcon} ${capital.name} and ${brookby.name} could be taken next turn`);
  // a unit that will stand in the city closes the gate; a unit inside that is in danger is the ☠ warning's business
  mk(5, 0, brookby.q, brookby.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.open.map((o) => o.cityId), [capital.id]);
  // the danger comes before the open gate
  getUnit(s, 1).hp = 1;
  w = turnWrapUp(s, 0);
  const parts = wrapUpParts(w, s);
  assert.ok(parts[0].startsWith(WRAP_UP.dangerIcon) && parts[1] === `${WRAP_UP.openIcon} ${capital.name} could be taken next turn`);
  // an enemy hidden in the fog gives nothing away
  const seen = visibleTiles(s, 0);
  const far = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !seen.has(`${t.q},${t.r}`)
    && s.cities.every((c) => distance(c, t) >= 2));
  for (const id of [3, 4]) { const e = getUnit(s, id); e.q = far.q; e.r = far.r; } // stacked in the fog – only visible enemies count
  assert.deepEqual(turnWrapUp(s, 0).open, [], 'enemies out of sight are no warning');
  const before = JSON.stringify(s);
  turnWrapUp(s, 0);
  assert.equal(JSON.stringify(s), before, 'the forecast changes nothing');
});

test('end-of-turn forecast: open gates in real AI-vs-AI games – the warned city is empty and the enemy really can walk in', () => {
  // the AI keeps its cities garrisoned, so the garrisons of player 0 are sent away on a copy before each look
  let warned = 0;
  for (const seed of [3, 11]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 60 && g.winner === null; i++) {
      runAITurn(g);
      drainEvents(g);
      if (g.current === 0 && g.winner === null) {
        const c0 = cloneState(g);
        c0.units = c0.units.filter((u) => u.owner !== 0 || !cityAt(c0, u.q, u.r));
        const f = turnWrapUp(c0, 0);
        for (const o of f.open) {
          const c = c0.cities.find((x) => x.id === o.cityId);
          assert.equal(c.owner, 0);
          assert.ok(!unitAt(c0, c.q, c.r));
          // play the end of the turn and let the named enemy try: the city is in its reach
          const after = cloneState(c0);
          endTurn(after);
          const e = getUnit(after, o.nearestId);
          assert.notEqual(e.owner, 0);
          assert.ok(!UNIT_TYPES[e.type].noCapture);
          assert.ok(reachable(after, e).has(`${c.q},${c.r}`), `enemy ${e.id} can walk into ${c.name}`);
          warned++;
        }
      }
      endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(warned > 0, 'some city was warned about');
});

import { spareGoldText } from '../src/game.js';

test('end-of-turn forecast: spare gold – own empty cities without an order that could still recruit, open gates first', () => {
  const { s, mk, capital, brookby } = advisorSetup({ fog: true });
  brookby.owner = 0;
  assert.deepEqual(turnWrapUp(s, 0).spare, [], 'no gold: nothing to spend');
  const cheapest = (c) => Math.min(...Object.keys(UNIT_TYPES).map((t) => unitCost(s, c, t)));
  s.gold[0] = cheapest(capital) - 1;
  assert.deepEqual(turnWrapUp(s, 0).spare, [], 'not enough for the cheapest unit');
  s.gold[0] = 31;
  let w = turnWrapUp(s, 0);
  assert.deepEqual(w.spare, [{ cityId: capital.id, cost: cheapest(capital), guards: false }, { cityId: brookby.id, cost: cheapest(brookby), guards: false }], 'capital first');
  assert.deepEqual(wrapUpParts(w, s), [`${WRAP_UP.spareIcon} 31 gold unspent – ${capital.name} and ${brookby.name} can still recruit`]);
  assert.deepEqual(wrapUpParts(w), [`${WRAP_UP.spareIcon} 2 cities can still recruit`]);
  // a unit on the city tile or a waiting order: nothing to recruit there now
  mk(1, 0, capital.q, capital.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  assert.ok(setRecruitOrder(s, brookby.id, 'catapult'));
  assert.deepEqual(turnWrapUp(s, 0).spare, []);
  delete brookby.order;
  // an enemy warrior next to Brookby: recruiting there would close the open gate – it comes first and says so
  s.units = [];
  const free = (c) => neighbors(c.q, c.r).filter((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r));
  const [b1, b2] = free(brookby);
  mk(2, 0, b1.q, b1.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  mk(3, 1, b2.q, b2.r, 'warrior');
  updateExplored(s, 0);
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.open.map((o) => o.cityId), [brookby.id]);
  assert.deepEqual(w.spare.map((x) => [x.cityId, x.guards]), [[brookby.id, true], [capital.id, false]], 'the open gate first');
  assert.deepEqual(wrapUpParts(w, s), [
    `${WRAP_UP.openIcon} ${brookby.name} could be taken next turn`,
    `${WRAP_UP.spareIcon} 31 gold unspent – ${brookby.name} and ${capital.name} can still recruit`,
  ]);
  assert.ok(openGateText(s, w.open, brookby.id, w.spare).endsWith('could walk in next turn. Recruiting a unit here would close the gate.'));
  assert.ok(openGateText(s, w.open, brookby.id).endsWith('could walk in next turn.'), 'without the spare list: no hint');
  // only the open gate can recruit: the text asks for a guard there
  mk(4, 0, capital.q, capital.r, 'warrior', { movesLeft: 0, hasAttacked: true });
  w = turnWrapUp(s, 0);
  assert.equal(spareGoldText(s, w.spare), `${WRAP_UP.spareIcon} 31 gold unspent – could recruit a guard in ${brookby.name}`);
  // the forecast changes nothing; recruiting really works there and closes both warnings
  const before = JSON.stringify(s);
  turnWrapUp(s, 0);
  assert.equal(JSON.stringify(s), before);
  assert.ok(buyUnit(s, brookby.id, 'scout'));
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.spare, []);
  assert.deepEqual(w.open, []);
  assert.equal(spareGoldText(s, []), '');
});

test('end-of-turn forecast: spare gold in real AI-vs-AI games – every named city really can recruit now', () => {
  let named = 0;
  for (const seed of [3, 11]) {
    const g = createGame({ seed, happenings: false });
    for (let i = 0; i < 60 && g.winner === null; i++) {
      runAITurn(g);
      drainEvents(g);
      if (g.current === 0 && g.winner === null) {
        const f = turnWrapUp(g, 0);
        for (const x of f.spare) {
          const copy = cloneState(g);
          const c = copy.cities.find((y) => y.id === x.cityId);
          const type = Object.keys(UNIT_TYPES).find((t) => unitCost(copy, c, t) === x.cost);
          assert.ok(buyUnit(copy, c.id, type), `${c.name} can recruit a ${type}`);
          named++;
        }
        // and no other own city could
        for (const c of g.cities.filter((y) => y.owner === 0 && !y.order && !f.spare.some((x) => x.cityId === y.id))) {
          for (const t of Object.keys(UNIT_TYPES)) assert.ok(!buyUnit(cloneState(g), c.id, t), `${c.name} can't recruit`);
        }
      }
      endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(named > 0, 'some city was named');
});

import { killsLeft, killsLeftText, killLeftText } from '../src/game.js';

test('end-of-turn forecast: sure kills left – from where a unit stands, after a move, never for a unit that has struck', () => {
  const { s, mk } = advisorSetup({ fog: true });
  const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r)
    && s.cities.every((c) => distance(c, t) >= 4) && neighbors(t.q, t.r).every((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r)));
  const me = mk(1, 0, spot.q, spot.r, 'warrior');
  const [n1] = neighbors(spot.q, spot.r);
  updateExplored(s, 0);
  assert.deepEqual(turnWrapUp(s, 0).kills, [], 'no enemy: nothing to kill');
  // a healthy enemy next to it: no sure kill
  const foe = mk(2, 1, n1.q, n1.r, 'warrior');
  assert.deepEqual(killsLeft(s, 0), []);
  // a 1-HP enemy next to it: a kill from where it stands
  foe.hp = 1;
  let w = turnWrapUp(s, 0);
  const p = previewAttack(s, me, foe);
  assert.deepEqual(w.kills, [{ unitId: 1, targetId: 2, q: me.q, r: me.r, moved: false, damage: p.damage, counter: 0 }]);
  assert.deepEqual(wrapUpParts(w, s), [`${WRAP_UP.killIcon} an enemy Warrior could still be destroyed`]);
  assert.deepEqual(wrapUpParts(w), [`${WRAP_UP.killIcon} 1 enemy could still be destroyed`]);
  assert.equal(killLeftText(s, w.kills, 1), `${WRAP_UP.killIcon} Sure kill: it can destroy the enemy Warrior (1 HP) from where it stands (no blow back).`);
  assert.equal(killLeftText(s, w.kills, 2), '');
  // two tiles away: a kill after a move, from a tile next to the target that the unit can reach
  const far = neighbors(n1.q, n1.r).find((t) => distance(t, spot) === 2 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  foe.q = far.q; foe.r = far.r;
  updateExplored(s, 0);
  w = turnWrapUp(s, 0);
  assert.equal(w.kills.length, 1);
  const k = w.kills[0];
  assert.equal(k.moved, true);
  assert.equal(distance(k, foe), 1);
  assert.ok(reachable(s, me).has(`${k.q},${k.r}`));
  assert.ok(killLeftText(s, w.kills, 1).includes('after a move to the marked tile'));
  const before = JSON.stringify(s);
  turnWrapUp(s, 0);
  assert.equal(JSON.stringify(s), before, 'the forecast changes nothing');
  // doing it for real works: move, strike, the enemy is gone and the unit stands
  const copy = cloneState(s);
  assert.ok(moveUnit(copy, 1, k.q, k.r));
  assert.ok(attack(copy, 1, 2));
  assert.equal(getUnit(copy, 2), undefined);
  assert.ok(getUnit(copy, 1));
  // the striker would be no use again: after an attack nothing is left
  assert.deepEqual(killsLeft(copy, 0), []);
  // no moves left: only from where it stands – none here
  me.movesLeft = 0;
  assert.deepEqual(killsLeft(s, 0), []);
  me.movesLeft = UNIT_TYPES.warrior.move;
  // a second weak enemy and a second unit: two targets, the strike from where a unit stands first
  const [m1] = neighbors(foe.q, foe.r).filter((t) => distance(t, spot) >= 3 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r));
  mk(3, 0, m1.q, m1.r, 'warrior');
  const m2 = neighbors(m1.q, m1.r).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r) && distance(t, spot) > 3);
  mk(4, 1, m2.q, m2.r, 'archer', { hp: 1 });
  foe.hp = 2; // unit 3 picks the weaker archer, unit 1 the warrior
  updateExplored(s, 0);
  w = turnWrapUp(s, 0);
  assert.deepEqual(w.kills.map((x) => [x.unitId, x.targetId, x.moved]), [[3, 4, false], [1, 2, true]], 'from where it stands first');
  assert.equal(killsLeftText(s, w.kills), `${WRAP_UP.killIcon} 2 enemies could still be destroyed`);
  // enemies in the fog give nothing away, nor on the other side's turn
  const seen = visibleTiles(s, 0);
  const hidden = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !seen.has(`${t.q},${t.r}`));
  s.units = s.units.filter((u) => u.owner === 0);
  mk(5, 1, hidden.q, hidden.r, 'warrior', { hp: 1 });
  assert.deepEqual(killsLeft(s, 0), []);
  s.current = 1;
  assert.deepEqual(killsLeft(s, 0), []);
  assert.equal(killsLeftText(s, []), '');
});

test('end-of-turn forecast: sure kills left in real AI-vs-AI games – every named strike really destroys its target', async () => {
  const { DIFFICULTY: D } = await import('../src/rules.js');
  let named = 0;
  // player 0 plays as a Normal AI here; its own mop-up would take every sure kill before the forecast is asked
  D.normal.mopUp = false;
  try {
    // without fog: an archer aiming from the fog could shoot the striker on the way, which no forecast can know
    for (const seed of [3, 11, 7]) {
      const g = createGame({ seed, fog: false, happenings: false });
      for (let i = 0; i < 80 && g.winner === null; i++) {
        runAITurn(g);
        drainEvents(g);
        if (g.current === 0 && g.winner === null) {
          const seen = visibleTiles(g, 0);
          const kills = turnWrapUp(g, 0).kills;
          for (const k of kills) {
            const copy = cloneState(g);
            const u = getUnit(copy, k.unitId);
            assert.equal(u.owner, 0);
            assert.ok(seen.has(`${getUnit(g, k.targetId).q},${getUnit(g, k.targetId).r}`), 'only visible targets');
            if (k.moved) assert.ok(moveUnit(copy, k.unitId, k.q, k.r), 'the move works');
            else assert.deepEqual([u.q, u.r], [k.q, k.r]);
            assert.ok(attack(copy, k.unitId, k.targetId), 'the strike works');
            assert.equal(getUnit(copy, k.targetId), undefined, 'the target is destroyed');
            assert.ok(getUnit(copy, k.unitId), 'the striker survives');
            named++;
          }
          // every unit with a sure kill from where it stands is listed
          for (const u of g.units.filter((x) => x.owner === 0)) {
            const here = attackTargets(g, u).some((t) => seen.has(`${t.q},${t.r}`) && previewAttack(g, u, t).kills && !previewAttack(g, u, t).dies);
            if (here) assert.ok(kills.some((k) => k.unitId === u.id && !k.moved), `unit ${u.id} is named`);
          }
        }
        endTurn(g);
        drainEvents(g);
      }
    }
  } finally {
    D.normal.mopUp = true;
  }
  assert.ok(named > 0, 'some kill was named');
});

test('AI mop-up: sure kills left after the AI\'s moves are carried out; garrisons and the wounded only strike from where they stand; Easy and the other side\'s turn stay out', async () => {
  const { mopUp } = await import('../src/ai.js');
  const { DIFFICULTY: D, AI_FOCUS } = await import('../src/rules.js');
  const setup = () => {
    const { s, mk } = advisorSetup();
    s.current = 1;
    const spot = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r)
      && s.cities.every((c) => distance(c, t) >= 4) && neighbors(t.q, t.r).every((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r)));
    const ai = mk(1, 1, spot.q, spot.r, 'warrior');
    const [n1] = neighbors(spot.q, spot.r);
    const far = neighbors(n1.q, n1.r).find((t) => distance(t, spot) === 2 && isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r));
    const foe = mk(2, 0, far.q, far.r, 'warrior', { hp: 1 });
    return { s, mk, ai, foe, spot };
  };
  // a kill after a move: the AI unit steps next to the 1-HP warrior and destroys it, and survives
  let { s, ai, foe, spot } = setup();
  const k = killsLeft(s, 1);
  assert.equal(k.length, 1);
  assert.equal(k[0].moved, true);
  assert.equal(mopUp(s, 1), 1);
  assert.equal(getUnit(s, foe.id), undefined, 'destroyed');
  const after = getUnit(s, ai.id);
  assert.ok(after && after.hasAttacked);
  assert.deepEqual([after.q, after.r], [k[0].q, k[0].r], 'struck from the planned tile');
  assert.deepEqual(killsLeft(s, 1), [], 'nothing left');
  let before = JSON.stringify(s);
  assert.equal(mopUp(s, 1), 0, 'nothing more to do');
  assert.equal(JSON.stringify(s), before);
  // a garrison doesn't leave its city for it, nor does a badly wounded unit …
  ({ s, ai, foe } = setup());
  before = JSON.stringify(s);
  assert.equal(mopUp(s, 1, new Map([[ai.id, { id: 1 }]])), 0);
  assert.equal(JSON.stringify(s), before, 'the garrison stays');
  ({ s, ai, foe } = setup());
  ai.hp = 2;
  assert.ok(isWounded(ai));
  assert.equal(killsLeft(s, 1).length, 1, 'the kill would be safe');
  assert.equal(mopUp(s, 1), 0, 'but a wounded unit does not walk into it');
  // … but both strike from where they stand
  ({ s, ai, foe, spot } = setup());
  const [n1] = neighbors(spot.q, spot.r);
  foe.q = n1.q; foe.r = n1.r;
  assert.equal(mopUp(s, 1, new Map([[ai.id, { id: 1 }]])), 1);
  assert.deepEqual([getUnit(s, ai.id).q, getUnit(s, ai.id).r], [spot.q, spot.r], 'it did not move');
  ({ s, ai, foe, spot } = setup());
  foe.q = n1.q; foe.r = n1.r;
  ai.hp = 2;
  assert.equal(mopUp(s, 1), 1, 'a wounded unit finishes an adjacent enemy');
  // a healthy enemy is no sure kill
  ({ s, foe } = setup());
  foe.hp = UNIT_TYPES.warrior.hp;
  before = JSON.stringify(s);
  assert.equal(mopUp(s, 1), 0);
  assert.equal(JSON.stringify(s), before);
  // Easy doesn't mop up; Normal and Hard do; not on the other side's turn
  ({ s, foe } = setup());
  s.difficulty = 'easy';
  assert.equal(D.easy.mopUp, false);
  assert.equal(mopUp(s, 1), 0);
  assert.ok(getUnit(s, foe.id));
  s.difficulty = 'hard';
  assert.equal(mopUp(s, 1), 1);
  assert.ok(D.normal.mopUp && D.hard.mopUp && AI_FOCUS.maxMopUps >= 1);
  ({ s, foe } = setup());
  s.current = 0;
  assert.equal(mopUp(s, 1), 0);
  // several kills in one call, each asked again after the last strike, up to the limit
  let mk;
  ({ s, mk } = setup());
  const free = Object.values(s.tiles).filter((t) => isPassable(s, t.q, t.r) && !cityAt(s, t.q, t.r) && !unitAt(s, t.q, t.r)
    && s.units.every((u) => distance(u, t) >= 4) && s.cities.every((c) => distance(c, t) >= 2));
  const pair = free.find((t) => neighbors(t.q, t.r).some((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r) && !unitAt(s, n.q, n.r)));
  const nb = neighbors(pair.q, pair.r).find((n) => isPassable(s, n.q, n.r) && !cityAt(s, n.q, n.r) && !unitAt(s, n.q, n.r));
  mk(3, 1, pair.q, pair.r, 'warrior');
  mk(4, 0, nb.q, nb.r, 'archer', { hp: 1 });
  assert.equal(mopUp(s, 1), 2, 'both weak enemies are destroyed');
  assert.ok(!s.units.some((u) => u.owner === 0));
  // a real AI turn uses it: the 1-HP warrior two tiles away is gone afterwards
  ({ s, foe } = setup());
  runAITurn(s);
  assert.equal(getUnit(s, foe.id), undefined, 'destroyed in a real AI turn');
});

test('AI mop-up in real AI-vs-AI games: the AI leaves fewer sure kills on the table, never one from where a unit stands', () => {
  let left = 0, turns = 0;
  for (const seed of [3, 7, 11]) {
    const g = createGame({ seed, fog: false, happenings: false });
    for (let i = 0; i < 80 && g.winner === null; i++) {
      runAITurn(g);
      drainEvents(g);
      if (g.winner !== null) break;
      turns++;
      const kills = killsLeft(g, g.current);
      left += kills.length;
      // a sure kill from where a unit stands is always taken (the mop-up limit isn't reached in these games)
      for (const k of kills) assert.ok(k.moved, `turn ${g.turn}: unit ${k.unitId} could have struck from where it stands`);
      endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(turns > 30);
  assert.ok(left <= turns * 0.05, `few kills left: ${left} in ${turns} AI turns`);
});

import { takeOpenGates, openGateTargets } from '../src/ai.js';

test('AI open gates: an empty foreign city in reach is walked into before anything else; capitals and enemy cities first, the cheapest way in; garrisons, scouts, Easy and the other side\'s turn stay out', async () => {
  const { DIFFICULTY: D, AI_FOCUS } = await import('../src/rules.js');
  // Brookby (neutral, 6,4) is two plains tiles from an AI warrior at (8,4)
  const setup = () => {
    const { s, mk, capital, brookby } = advisorSetup();
    s.current = 1;
    const enemyCap = s.cities.find((c) => c.id === 2);
    mk(9, 1, enemyCap.q, enemyCap.r, 'warrior'); // the AI capital is held
    return { s, mk, capital, brookby };
  };
  let { s, mk, capital, brookby } = setup();
  const w = mk(1, 1, 8, 4, 'warrior');
  assert.equal(reachable(s, w).get(`${brookby.q},${brookby.r}`), 2);
  assert.deepEqual(openGateTargets(s, 1), [{ cityId: 4, unitId: 1, cost: 2 }]);
  let before = JSON.stringify(s);
  assert.equal(openGateTargets(s, 1).length, 1);
  assert.equal(JSON.stringify(s), before, 'asking changes nothing');
  const garrisons = new Map();
  assert.equal(takeOpenGates(s, 1, undefined, garrisons), 1);
  assert.equal(brookby.owner, 1, 'taken');
  assert.deepEqual([getUnit(s, 1).q, getUnit(s, 1).r], [brookby.q, brookby.r]);
  assert.equal(garrisons.size, 0, 'the new holder is no garrison – it acts as usual afterwards');
  assert.deepEqual(openGateTargets(s, 1), [], 'nothing left');
  before = JSON.stringify(s);
  assert.equal(takeOpenGates(s, 1), 0);
  assert.equal(JSON.stringify(s), before);
  // an occupied city is no gate, nor is one out of sight
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'warrior');
  mk(2, 0, brookby.q, brookby.r, 'warrior');
  assert.deepEqual(openGateTargets(s, 1), []);
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'warrior');
  assert.deepEqual(openGateTargets(s, 1, { sees: () => false, knows: () => true }), [], 'fog-safe');
  // garrisons stay home, scouts can't capture
  assert.deepEqual(openGateTargets(s, 1, undefined, new Map([[1, { id: 2 }]])), []);
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'scout');
  assert.deepEqual(openGateTargets(s, 1), []);
  // the cheapest way in goes, then the cheaper unit; every unit once
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'horseman');
  mk(2, 1, 7, 4, 'spearman');
  mk(3, 1, 7, 3, 'warrior');
  assert.deepEqual(openGateTargets(s, 1).map((t) => t.unitId), [3], 'one step, and the warrior is cheaper than the spearman');
  // the player's capital comes before a neutral city
  ({ s, mk, capital, brookby } = setup());
  mk(1, 1, capital.q + 1, capital.r, 'horseman');
  mk(2, 1, 7, 4, 'warrior');
  assert.deepEqual(openGateTargets(s, 1).map((t) => [t.cityId, t.unitId]), [[1, 1], [4, 2]]);
  assert.ok(takeOpenGates(s, 1) >= 1);
  assert.equal(capital.owner, 1);
  assert.equal(s.winner, 1, 'the last player city fell – the game is over');
  assert.equal(brookby.owner, null, 'and nothing moves after the end');
  // Easy doesn't, Normal and Hard do; not on the other side's turn
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'warrior');
  s.difficulty = 'easy';
  assert.equal(D.easy.gates, false);
  assert.equal(takeOpenGates(s, 1), 0);
  assert.equal(brookby.owner, null);
  s.current = 0;
  s.difficulty = 'hard';
  assert.equal(takeOpenGates(s, 1), 0);
  assert.deepEqual(openGateTargets(s, 1), []);
  s.current = 1;
  assert.equal(takeOpenGates(s, 1), 1);
  assert.ok(D.normal.gates && D.hard.gates && AI_FOCUS.maxGates >= 1);
  // a real AI turn: the warrior takes the city
  ({ s, mk, brookby } = setup());
  mk(1, 1, 8, 4, 'warrior');
  runAITurn(s);
  assert.equal(brookby.owner, 1, 'taken in a real AI turn');
});

test('AI open gates in real AI-vs-AI games: every empty city in sight that a free unit could walk into at the start of the AI turn is taken', () => {
  let chances = 0, taken = 0;
  for (const seed of [2, 5, 9]) {
    const g = createGame({ seed, happenings: false });
    for (let i = 0; i < 120 && g.winner === null; i++) {
      const me = g.current;
      const gates = openGateTargets(g, me, undefined, assignGarrisons(g, me));
      runAITurn(g);
      drainEvents(g);
      chances += gates.length;
      taken += gates.filter((t) => g.cities.find((c) => c.id === t.cityId).owner === me).length;
      if (g.winner !== null) break;
      endTurn(g);
      drainEvents(g);
    }
  }
  assert.ok(chances > 0, 'some gate stood open');
  assert.ok(taken >= chances * 0.9, `taken ${taken} of ${chances}`);
});

import { boardScale, BOARD_MAX_SCALE } from '../src/render.js';

test('board scale: a board shown larger than its natural size gets a finer backing store, in quarter steps', () => {
  assert.equal(boardScale(800, 900), 1); // shown smaller (phones, narrow windows): natural resolution
  assert.equal(boardScale(900, 900), 1);
  assert.equal(boardScale(910, 900), 1.25); // a little larger: the next quarter step, never blurry
  assert.equal(boardScale(1125, 900), 1.25);
  assert.equal(boardScale(1126, 900), 1.5);
  assert.equal(boardScale(9000, 900), BOARD_MAX_SCALE); // capped – a huge screen doesn't make a huge canvas
  // not laid out yet (hidden, 0 px) or nonsense: natural resolution
  for (const [d, n] of [[0, 900], [800, 0], [NaN, 900], [undefined, 900]]) assert.equal(boardScale(d, n), 1);
});

test('Home brings the keyboard cursor back to the selection, a second Home to the capital', () => {
  assert.deepEqual(keyAction('Home'), { type: 'cursorHome' });
  assert.deepEqual(keyAction('Home', true), { type: 'cursorHome' });
  assert.ok(SHORTCUTS.some((x) => x.keys === 'Home'));
  const s = createGame({ seed: 5, fog: false });
  const snapshot = JSON.stringify(s);
  const me = s.units.find((u) => u.owner === 0);
  const foe = s.units.find((u) => u.owner === 1);
  const cap = { q: s.cities.find((c) => c.owner === 0 && c.capital).q, r: s.cities.find((c) => c.owner === 0 && c.capital).r };
  const town = s.cities.find((c) => c.owner === null);
  const away = Object.values(s.tiles).map((t) => ({ q: t.q, r: t.r }))
    .find((t) => (t.q !== me.q || t.r !== me.r) && (t.q !== cap.q || t.r !== cap.r) && (t.q !== town.q || t.r !== town.r));
  // away from the selection: back to the selected unit, then home to the capital, then the unit again
  const sel = { selectedId: me.id };
  const a = cursorHome(s, away, sel);
  assert.deepEqual(a, { q: me.q, r: me.r });
  const b = cursorHome(s, a, sel);
  assert.deepEqual(b, cap);
  assert.deepEqual(cursorHome(s, b, sel), { q: me.q, r: me.r });
  // a selected city (no unit), a selected enemy unit
  assert.deepEqual(cursorHome(s, away, { selectedCityId: town.id }), { q: town.q, r: town.r });
  assert.deepEqual(cursorHome(s, { q: town.q, r: town.r }, { selectedCityId: town.id }), cap);
  assert.deepEqual(cursorHome(s, away, { selectedId: foe.id }), { q: foe.q, r: foe.r });
  // nothing selected or a unit that is gone: the capital, and it stays there
  assert.deepEqual(cursorHome(s, away, {}), cap);
  assert.deepEqual(cursorHome(s, cap, {}), cap);
  assert.deepEqual(cursorHome(s, away, { selectedId: 99999 }), cap);
  // a hidden cursor (null) acts like one that is away
  assert.deepEqual(cursorHome(s, null, sel), { q: me.q, r: me.r });
  // the other side goes to its own capital
  const enemyCap = s.cities.find((c) => c.owner === 1 && c.capital);
  assert.deepEqual(cursorHome(s, { q: foe.q, r: foe.r }, { selectedId: foe.id, viewer: 1 }), { q: enemyCap.q, r: enemyCap.r });
  assert.equal(JSON.stringify(s), snapshot);
});

test('skip: a skipped unit is left alone for the rest of the turn and is back next turn', () => {
  const { s, me, foe } = farDuel(6);
  const other = Object.values(s.tiles).find((t) => isPassable(s, t.q, t.r) && t.terrain !== 'water' && !unitAt(s, t.q, t.r)
    && !s.cities.some((c) => c.q === t.q && c.r === t.r) && distance(t, foe) > 3);
  const mate = { id: 950, type: 'archer', owner: 0, q: other.q, r: other.r, hp: UNIT_TYPES.archer.hp, movesLeft: 2, hasAttacked: false, xp: 0 };
  s.units.push(mate);
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [me.id, mate.id]);
  assert.ok(canSkip(s, me));
  assert.equal(skipUnit(s, me.id), 'skipped');
  assert.equal(me.movesLeft, 2, 'skipping costs no moves');
  assert.ok(!canSkip(s, me), 'not twice');
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [mate.id], 'Tab and the end-turn reminder pass it by');
  assert.equal(nextActiveUnit(s, 0, null).id, mate.id);
  assert.equal(nextActiveUnit(s, 0, mate.id).id, mate.id, 'Tab wraps past it');
  assert.equal(nextActiveUnit(s, 0, mate.id, -1).id, mate.id, 'Shift + Tab too');
  assert.equal(unitStatus(s, me), 'skipped');
  const ov = armyOverview(s, 0);
  assert.equal(ov.counts.skipped, 1);
  assert.equal(ov.counts.ready, 1);
  assert.deepEqual(ov.rows.map((r) => r.status), ['ready', 'skipped'], 'skipped units come after the ready ones');
  assert.equal(unitSummary(s, me).skipped, true);
  assert.equal(unitSummary(s, mate).skipped, false);
  assert.deepEqual(drainEvents(s), [], 'nothing to animate');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a skip survives a save');
  // pressing again takes the skip back
  assert.equal(skipUnit(s, me.id), 'unskipped');
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [me.id, mate.id]);
  // the end of the turn clears it: next turn the unit is back by itself
  skipUnit(s, me.id);
  endTurn(s);
  assert.ok(!me.skip, 'cleared when its owner ends the turn');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null);
  endTurn(s);
  assert.deepEqual(activeUnits(s, 0).map((u) => u.id), [me.id, mate.id]);
  // moving it, or a cancelled order, takes the skip back; a skipped unit can still move
  skipUnit(s, me.id);
  const [k] = reachable(s, me).keys();
  const [q, r] = k.split(',').map(Number);
  assert.ok(moveUnit(s, me.id, q, r));
  assert.ok(!me.skip, 'a move clears it');
  if (me.movesLeft > 0) { skipUnit(s, me.id); cancelOrder(s, me.id); assert.ok(!me.skip, 'cancel clears it'); }
  // who can't be skipped: a unit that can't act, a foreign unit, the other side's turn, after the game
  const spent = duel(6);
  spent.me.movesLeft = 0; spent.me.hasAttacked = true;
  assert.ok(!canSkip(spent.s, spent.me));
  assert.equal(skipUnit(spent.s, spent.me.id), null);
  assert.equal(unitStatus(spent.s, spent.me), 'done');
  assert.equal(skipUnit(spent.s, spent.foe.id), null, 'not a foreign unit on my turn');
  const fort = farDuel(6);
  fortify(fort.s, fort.me.id);
  assert.ok(!canSkip(fort.s, fort.me), 'a fortified unit is left alone already');
  const sen = farDuel(6);
  sentry(sen.s, sen.me.id);
  assert.ok(!canSkip(sen.s, sen.me), 'so is one on watch');
  const over = farDuel(6);
  over.s.winner = 0;
  assert.equal(skipUnit(over.s, over.me.id), null);
  // saves: a bad skip is refused, an older game migrates without skips
  const bad = JSON.parse(JSON.stringify(farDuel(6).s));
  bad.units[0].skip = 'yes';
  assert.match(stateProblem(bad), /bad skip/);
  const other2 = JSON.parse(JSON.stringify(farDuel(6).s));
  other2.units.find((u) => u.owner === 1).skip = true;
  assert.match(stateProblem(other2), /bad skip/, 'only the side whose turn it is can have skipped units');
  const old = JSON.parse(JSON.stringify(farDuel(6).s));
  old.version = 52;
  assert.equal(migrateState(old).version, STATE_VERSION);
  // keyboard
  assert.equal(keyAction('Backspace').type, 'skip');
});

import { suggestBuilding, buildPlan, buildSuggested, hasBuilding as hasBuildingFor } from '../src/game.js';
test('suggested building: * builds the ★ pick in the selected city, else the advisor\'s pick, keeping a reserve', () => {
  assert.deepEqual(keyAction('*'), { type: 'buildSuggested' });
  assert.equal(SHORTCUTS.filter((sc) => sc.match('*', false)).length, 1);

  const s = createGame({ seed: 3, fog: true });
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const other = s.cities.filter((c) => c.owner === null).sort((a, b) => a.id - b.id)[0];
  other.owner = 0;
  const enemyCity = s.cities.find((c) => c.owner === 1);

  // the pick follows ADVISOR.buildOrder and leaves buildReserve gold: 40 gold → market (25 + 10 ≤ 40)
  s.gold[0] = 40;
  const first = ADVISOR.buildOrder[0];
  const firstCost = buildingCost(s, 0, first);
  assert.deepEqual(suggestBuilding(s, 0, other), { building: first, cost: firstCost });
  // one gold short of cost + reserve → the next building that still fits
  s.gold[0] = firstCost + ADVISOR.buildReserve - 1;
  const fallback = suggestBuilding(s, 0, other);
  assert.ok(fallback && fallback.building !== first && fallback.cost + ADVISOR.buildReserve <= s.gold[0]);
  assert.equal(suggestBuilding(s, 0, enemyCity), null, 'not for a foreign city');
  assert.equal(suggestBuilding(s, 1, other), null, 'not for the other side');
  assert.equal(suggestBuilding(s, 0, null), null);

  // the advisor's plan: capital first, and its build hint names the same building
  s.gold[0] = 40;
  assert.deepEqual(buildPlan(s, 0), { cityId: cap.id, building: first, cost: firstCost });
  const blocker = s.units.find((u) => u.owner === 0);
  const saved = { q: blocker.q, r: blocker.r };
  // (the advisor only builds when no city is free to recruit: fill both cities)
  s.units = s.units.filter((u) => !(u.owner === 0 && u !== blocker));
  blocker.q = cap.q; blocker.r = cap.r;
  s.units.push({ ...blocker, id: 9999, q: other.q, r: other.r });
  const tip = adviseTurn(s, 0).find((t) => t.kind === 'build');
  assert.ok(tip);
  assert.equal(tip.cityId, cap.id);
  assert.equal(tip.building, first);
  s.units = s.units.filter((u) => u.id !== 9999);
  blocker.q = saved.q; blocker.r = saved.r;

  // the selected city gets it, at its price, with a build event
  const before = JSON.stringify(s);
  assert.deepEqual(buildSuggested(s, 0, other.id), { cityId: other.id, building: first });
  assert.equal(s.gold[0], 40 - firstCost);
  assert.ok(hasBuildingFor(other, first));
  assert.ok(s.events.some((e) => e.type === 'build' && e.cityId === other.id && e.building === first));

  // no selection / an enemy city → the advisor's pick (the capital's market)
  s.gold[0] = 40;
  assert.deepEqual(buildSuggested(s, 0, null), { cityId: cap.id, building: first });
  s.gold[0] = 40;
  const next = buildPlan(s, 0);
  assert.ok(next && next.building !== first, 'both cities have it now: the next building in the order');
  assert.deepEqual(buildSuggested(s, 0, enemyCity.id), { cityId: next.cityId, building: next.building });

  // nothing when the reserve would be broken, on the other side's turn or after the game – state untouched
  s.gold[0] = ADVISOR.buildReserve;
  let snap = JSON.stringify(s);
  assert.equal(buildSuggested(s, 0, cap.id), null);
  assert.equal(JSON.stringify(s), snap);
  s.gold[0] = 500;
  s.current = 1;
  snap = JSON.stringify(s);
  assert.equal(buildSuggested(s, 0, cap.id), null);
  assert.equal(JSON.stringify(s), snap);
  s.current = 0;
  s.winner = 1;
  assert.equal(buildSuggested(s, 0, cap.id), null);
  assert.equal(buildPlan(s, 0), null);
  assert.equal(suggestBuilding(s, 0, cap), null);
  s.winner = null;

  // with every building up, nothing is left to suggest
  for (const c of [cap, other]) c.buildings = Object.keys(BUILDINGS);
  assert.equal(buildPlan(s, 0), null);
  assert.equal(buildSuggested(s, 0, cap.id), null);
  assert.equal(stateProblem(s), null);
  assert.notEqual(before, JSON.stringify(s));
});

import { buildOrderProblem, setBuildOrder, clearBuildOrder, buildOrderShortfall, buildOrderText, fillBuildOrders } from '../src/game.js';

test('build orders: a city saves up for a building that goes up at the start of the turn the treasury holds its cost', () => {
  const s = createGame({ seed: 5 });
  drainEvents(s);
  const cap = s.cities.find((c) => c.owner === 0 && c.capital);
  const enemyCity = s.cities.find((c) => c.owner === 1);
  const cost = buildingCost(s, 0, 'academy');
  s.gold[0] = 0;

  // who may save up for what
  assert.equal(buildOrderProblem(s, cap, 'academy'), null);
  assert.equal(buildOrderProblem(s, enemyCity, 'academy'), 'not your city');
  assert.equal(buildOrderProblem(s, cap, 'castle'), 'unknown building');
  assert.ok(!setBuildOrder(s, enemyCity.id, 'academy'));
  assert.ok(!setBuildOrder(s, cap.id, 'nope'));
  assert.ok(setBuildOrder(s, cap.id, 'academy'));
  assert.ok(!setBuildOrder(s, cap.id, 'academy'), 'the same order again changes nothing');
  assert.equal(cap.buildOrder, 'academy');
  assert.equal(buildOrderShortfall(s, cap), cost);
  assert.match(buildOrderText(s, cap), new RegExp(`Saving up for: Academy \\(${cost} gold\\).*waits for gold \\(0/${cost}, ${cost} more\\)`));
  assert.equal(buildOrderShortfall(s, enemyCity), null);
  assert.equal(buildOrderText(s, enemyCity), '');
  assert.equal(stateProblem(JSON.parse(JSON.stringify(s))), null, 'a saved build order is valid');
  // another building replaces it (one per city)
  assert.ok(setBuildOrder(s, cap.id, 'walls'));
  assert.equal(cap.buildOrder, 'walls');
  assert.ok(setBuildOrder(s, cap.id, 'academy'));

  // not enough income: it waits through the turn start
  const income = incomeOf(s, 0);
  assert.ok(income < cost, 'one turn of income is not enough here');
  endTurn(s); endTurn(s);
  assert.equal(s.current, 0);
  assert.equal(cap.buildOrder, 'academy', 'still saving');
  assert.ok(!hasBuildingFor(cap, 'academy'));

  // enough after income: built at the turn start, paid, order gone, banner event before the build, replayable
  s.units = s.units.filter((u) => !(u.owner === 0 && u.q === cap.q && u.r === cap.r));
  endTurn(s);
  drainEvents(s);
  s.gold[0] = cost - incomeOf(s, 0); // the income of the coming turn start closes the gap exactly
  const before = cloneState(s);
  const turnStart = cloneState(s);
  const goldBefore = s.gold[0];
  endTurn(s);
  const evs = drainEvents(s);
  assert.equal(s.current, 0);
  assert.ok(hasBuildingFor(cap, 'academy'), 'the saved-for academy went up');
  assert.equal(cap.buildOrder, undefined);
  assert.equal(s.gold[0], goldBefore + incomeOf(turnStart, 0) - cost);
  const i = evs.findIndex((e) => e.type === 'buildOrder');
  assert.ok(i >= 0 && evs[i + 1].type === 'build' && evs[i + 1].building === 'academy', 'buildOrder event right before the build');
  assert.deepEqual(evs[i], { type: 'buildOrder', cityId: cap.id, player: 0, building: 'academy', cost });
  assert.equal(soundFor(evs[i]), null);
  assert.match(logFor(s, 0).at(-1).msg, /built Academy/);
  for (const e of evs) applyEvent(before, e);
  const replayed = before.cities.find((c) => c.id === cap.id);
  assert.equal(replayed.buildOrder, undefined, 'the replay clears the order');
  assert.ok(hasBuildingFor(replayed, 'academy'), 'the replay puts up the building');
  // an already standing building can't be saved for
  assert.equal(buildOrderProblem(s, cap, 'academy'), 'already built');
  assert.ok(!setBuildOrder(s, cap.id, 'academy'));

  // recruit orders come first at the turn start: the recruit is bought, the building waits
  s.units = s.units.filter((u) => !(u.q === cap.q && u.r === cap.r));
  setRecruitOrder(s, cap.id, 'warrior');
  setBuildOrder(s, cap.id, 'temple');
  s.gold[0] = buildingCost(s, 0, 'temple');
  assert.deepEqual(fillRecruitOrders(s, 0).map((o) => o.type), ['warrior']);
  assert.deepEqual(fillBuildOrders(s, 0), [], 'the warrior took the gold');
  assert.equal(cap.buildOrder, 'temple');

  // several cities: id order when the gold runs short
  const other = s.cities.filter((c) => c.owner === null).sort((a, b) => a.id - b.id)[0];
  other.owner = 0;
  setBuildOrder(s, other.id, 'walls');
  const [low, high] = [cap, other].sort((a, b) => a.id - b.id);
  s.gold[0] = buildingCost(s, 0, low.buildOrder);
  const lowB = low.buildOrder;
  const done = fillBuildOrders(s, 0);
  assert.deepEqual(done.map((d) => d.cityId), [low.id]);
  assert.ok(hasBuildingFor(low, lowB));
  assert.ok(high.buildOrder, 'the other city keeps saving');

  // building it by hand fulfils it; clearing; the other side's turn and game over do nothing
  s.gold[0] = 500;
  const hb = high.buildOrder;
  assert.ok(build(s, high.id, hb));
  assert.equal(high.buildOrder, undefined);
  setBuildOrder(s, high.id, 'market');
  assert.ok(clearBuildOrder(s, high.id));
  assert.ok(!clearBuildOrder(s, high.id), 'nothing left to clear');
  setBuildOrder(s, high.id, 'market');
  assert.deepEqual(fillBuildOrders(s, 1), [], 'not on the other side\'s turn');
  s.current = 1;
  assert.ok(!setBuildOrder(s, high.id, 'barracks'), 'only the side whose turn it is');
  assert.ok(!clearBuildOrder(s, high.id));
  s.current = 0;

  // a captured city loses it (live and replayed)
  s.gold[0] = 0;
  const copy = cloneState(s);
  s.current = 1;
  s.units = s.units.filter((u) => !(u.q === high.q && u.r === high.r));
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => ({ q: high.q + dq, r: high.r + dr }))
    .find((t) => isPassable(s, t.q, t.r) && !unitAt(s, t.q, t.r) && !s.cities.some((c) => c.q === t.q && c.r === t.r));
  const taker = spawnUnit(s, 'horseman', 1, spot.q, spot.r);
  taker.movesLeft = 5;
  assert.ok(moveUnit(s, taker.id, high.q, high.r));
  assert.equal(high.owner, 1);
  assert.equal(high.buildOrder, undefined, 'the conqueror does not inherit it');
  applyEvent(copy, { type: 'capture', cityId: high.id, owner: 1, from: 0 });
  assert.equal(copy.cities.find((c) => c.id === high.id).buildOrder, undefined);
  s.current = 0;

  // bad values are caught; version 53 games migrate
  const bad = JSON.parse(JSON.stringify(s));
  bad.cities.find((c) => c.id === cap.id).buildOrder = 'castle';
  assert.match(stateProblem(bad), /bad build order/);
  const built = JSON.parse(JSON.stringify(s));
  const bc = built.cities.find((c) => c.id === cap.id);
  bc.buildOrder = 'academy'; // already standing there
  assert.match(stateProblem(built), /bad build order/);
  const old = JSON.parse(JSON.stringify(createGame({ seed: 5 })));
  old.version = 53;
  assert.equal(migrateState(old).version, STATE_VERSION);
  assert.equal(STATE_VERSION, 54);
});
