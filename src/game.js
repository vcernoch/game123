// Pure game logic without DOM. The state is a plain JSON object (can be saved).
import { key, neighbors, distance, DIRS } from './hex.js';
import { generateMap, hasRiverEdge } from './map.js';
import {
  TERRAIN, UNIT_TYPES, PLAYERS, ECONOMY, VISION, DIFFICULTY, BUILDINGS, BUILDING_EFFECTS, RANKS, XP, ROAD_COST, RIVER, FLANK, HIGH_GROUND, HILLTOP, AMBUSH, TANGLE, VANTAGE, CHARGE, SKIRMISH, PURSUIT, INSPIRE,
  COVER_SPOT, FACTIONS, NO_FACTION, MAP_SIZES, HAPPENINGS, FORTIFY, TERRITORY, RESOURCES,
  UPGRADES, UPGRADE, DISBAND, SIGHTINGS, RUINS, EXPLORE, PATROL, FOLLOW, HEAL_TRIP, PILLAGE, SACK, BOUNTY, REPAIR, ROADWORK, TIMBER, PLANTING, FARMS, SENTRY, VOLLEY, FORCED_MARCH, ANIM_SPEEDS, HEROES, SERVICE, EPITHETS, VENGEANCE, MENTOR, MILESTONES, ADVISOR, COMBAT, GROWTH, TRADE, UNREST, FOCUS, LEVY, PERKS, SEASONS, LEDGER, OUTLOOK, EXPOSURE, HEAL_FORECAST, REST_SPOT, SIEGE, BREACH, STOCKADE, BEACON, OVERWATCH, COVER, SCREEN, STRIKES, SAVE_SLOTS, TURN_HISTORY, PINS, CITY_LIST, INTEL, HEADING, MAP_KEY, SCORE, RECORDS, MEDALS, CAREER, DAILY, SHARE, CHALLENGE, RIVAL, WRAP_UP,
} from './rules.js';
import { createRng } from './rng.js';

// The AI gets a different faction than the player, chosen by seed (reproducibly).
function defaultAiFaction(seed, faction) {
  const others = Object.keys(FACTIONS).filter((f) => f !== faction);
  return others[Math.abs(seed) % others.length];
}

export function createGame({
  seed = 1, size = null, cols = 14, rows = 10, neutralCities = 4, fog = true, difficulty = 'normal',
  faction = 'kingdom', aiFaction = null, happenings = true, seasons = true, rival = null,
} = {}) {
  if (MAP_SIZES[size]) ({ cols, rows, neutralCities } = MAP_SIZES[size]);
  if (!DIFFICULTY[difficulty]) difficulty = 'normal';
  if (!FACTIONS[faction]) faction = 'kingdom';
  if (!FACTIONS[aiFaction]) aiFaction = defaultAiFaction(seed, faction);
  const { tiles, cities, starts } = generateMap(seed, cols, rows, neutralCities);
  for (const c of cities) { c.buildings = []; c.size = 1; c.growth = 0; }
  const state = {
    version: STATE_VERSION,
    seed,
    cols,
    rows,
    tiles,
    cities,
    units: [],
    gold: PLAYERS.map((p) => ECONOMY.startGold + (p.isAI ? DIFFICULTY[difficulty].startGold : 0)),
    turn: 1,
    current: 0,
    winner: null,
    nextUnitId: 1,
    log: [],
    events: [],
    fog,
    happenings: !!happenings,
    seasons: !!seasons,
    zoc: true,
    difficulty,
    factions: [faction, aiFaction],
    history: [],
    stats: emptyStats(),
    explored: PLAYERS.map(() => []),
    sightings: PLAYERS.map(() => []),
    fallen: [],
    milestones: [],
    pins: PLAYERS.map(() => []),
    rival: cleanRival(rival),
  };
  starts.forEach((s, owner) => {
    spawnUnit(state, 'warrior', owner, s.q, s.r);
    const free = neighbors(s.q, s.r).find((n) => isFree(state, n.q, n.r));
    if (free) spawnUnit(state, 'archer', owner, free.q, free.r);
  });
  for (const u of state.units.filter((x) => x.owner === 0)) {
    u.movesLeft = unitMove(state, u);
    u.hasAttacked = false;
  }
  state.events = [];
  state.cityMemory = PLAYERS.map(() => ({}));
  PLAYERS.forEach((_, p) => updateExplored(state, p));
  recordHistory(state);
  return state;
}

// ---------- map numbers ----------

export const MAX_SEED = 999999999;

// Map number typed by the player: '' = random (null), digits = that map, anything else = invalid.
// Returns { seed: number|null, ok: boolean }.
export function parseSeed(text) {
  const t = String(text ?? '').trim();
  if (!t) return { seed: null, ok: true };
  if (!/^\d{1,9}$/.test(t)) return { seed: null, ok: false };
  return { seed: Number(t), ok: true };
}

// Options for createGame that start the same game again: same map, sides, difficulty and rules.
export function restartOptions(state) {
  const options = {
    seed: state.seed,
    cols: state.cols,
    rows: state.rows,
    neutralCities: state.cities.length - PLAYERS.length,
    fog: state.fog !== false,
    happenings: !!state.happenings,
    seasons: !!state.seasons,
    difficulty: state.difficulty || 'normal',
  };
  if (state.factions && state.factions[0]) {
    options.faction = state.factions[0];
    options.aiFaction = state.factions[1];
  }
  return options;
}

// ---------- statistics ----------

function emptyStats() {
  return { kills: PLAYERS.map(() => 0), losses: PLAYERS.map(() => 0), captures: PLAYERS.map(() => 0) };
}

// Army power: unit cost weighted by HP and rank (a rough but comparable number).
export function armyPower(state, player) {
  let sum = 0;
  for (const u of state.units) {
    if (u.owner !== player) continue;
    sum += UNIT_TYPES[u.type].cost * (u.hp / UNIT_TYPES[u.type].hp) * rankMult(u);
  }
  return Math.round(sum);
}

// Records the turn's state into history (once per turn; a repeated record overwrites the turn).
export function recordHistory(state) {
  if (!state.history) state.history = [];
  const entry = {
    turn: state.turn,
    power: PLAYERS.map((_, p) => armyPower(state, p)),
    cities: PLAYERS.map((_, p) => state.cities.filter((c) => c.owner === p).length),
    gold: [...state.gold],
  };
  const last = state.history[state.history.length - 1];
  if (last && last.turn === entry.turn) state.history[state.history.length - 1] = entry;
  else state.history.push(entry);
}

function countStat(state, name, player) {
  if (!state.stats) state.stats = emptyStats();
  state.stats[name][player]++;
}

export const STATE_VERSION = 54;

// Converts a saved state of an older version to the current one; returns null for an unknown format.
export function migrateState(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.version === 1) {
    s.events = [];
    s.version = 2;
  }
  if (s.version === 2) {
    // fog of war: old games get it too, explored = what is visible now
    s.fog = true;
    s.explored = PLAYERS.map(() => []);
    PLAYERS.forEach((_, p) => updateExplored(s, p));
    s.version = 3;
  }
  if (s.version === 3) {
    s.difficulty = 'normal';
    s.version = 4;
  }
  if (s.version === 4) {
    for (const c of s.cities) c.buildings = [];
    s.version = 5;
  }
  if (s.version === 5) {
    for (const u of s.units) u.xp = 0;
    s.version = 6;
  }
  if (s.version === 6) {
    // roads were added in version 7 – old maps simply lack them (missing tile.road = no road)
    s.version = 7;
  }
  if (s.version === 7) {
    s.factions = [null, null]; // old games play without factions
    s.version = 8;
  }
  if (s.version === 8) {
    s.history = []; // statistics start from loading
    s.stats = emptyStats();
    s.version = 9;
  }
  if (s.version === 9) {
    // rivers were added in version 10 – old maps lack them (missing tile.rivers = no rivers)
    s.version = 10;
  }
  if (s.version === 10) {
    s.happenings = false; // a game in progress continues with the rules it started with
    s.version = 11;
  }
  if (s.version === 11) {
    // chronicle entries without `seen` are public, so old entries stay visible to everyone
    s.version = 12;
  }
  if (s.version === 12) {
    // fortify arrived in version 13 – a missing `fortified` means not fortified
    s.version = 13;
  }
  if (s.version === 13) {
    // move orders arrived in version 14 – a missing `goto` means no order
    s.version = 14;
  }
  if (s.version === 14) {
    // map resources arrived in version 15 – old maps simply have none
    s.version = 15;
  }
  if (s.version === 15) {
    s.zoc = false; // zone of control arrived in version 16 – a game in progress keeps its rules
    s.version = 16;
  }
  if (s.version === 16) {
    s.sightings = PLAYERS.map(() => []); // last-seen markers arrived in version 17
    s.version = 17;
  }
  if (s.version === 17) {
    // ancient ruins arrived in version 18 – old maps simply have none
    s.version = 18;
  }
  if (s.version === 18) {
    // auto-explore arrived in version 19 – a missing `explore` means no explore order
    s.version = 19;
  }
  if (s.version === 19) {
    // pillage arrived in version 20 – a missing `tile.pillagedUntil` means the resource works
    s.version = 20;
  }
  if (s.version === 20) {
    // rally points arrived in version 21 – a missing `city.rally` means none
    s.version = 21;
  }
  if (s.version === 21) {
    // road building arrived in version 22 – a missing `tile.roadBuilt` means the road came with the map
    s.version = 22;
  }
  if (s.version === 22) {
    // sentry arrived in version 23 – a missing `unit.sentry` means not on watch
    s.version = 23;
  }
  if (s.version === 23) {
    // heroes arrived in version 24: veterans already in the field get their names, kills start at 0
    s.fallen = [];
    for (const u of [...s.units].sort((a, b) => a.id - b.id)) nameHero(s, u);
    s.version = 24;
  }
  if (s.version === 24) {
    // the war timeline arrived in version 25 – it starts empty for games already in progress
    s.milestones = [];
    s.version = 25;
  }
  if (s.version === 25) {
    // city growth arrived in version 26 – every city starts at size 1
    for (const c of s.cities) { c.size = 1; c.growth = 0; }
    s.version = 26;
  }
  if (s.version === 26) {
    // unrest arrived in version 27 – a missing `city.unrest` means the city is calm
    s.version = 27;
  }
  if (s.version === 27) {
    // city focus arrived in version 28 – a missing `city.focus` means balanced
    s.version = 28;
  }
  if (s.version === 28) {
    // recruit orders arrived in version 29 – a missing `city.order` means none
    s.version = 29;
  }
  if (s.version === 29) {
    // forced march arrived in version 30 – a missing `unit.marched` means the unit didn't march
    s.version = 30;
  }
  if (s.version === 30) {
    // hit and run arrived in version 31 – a missing `unit.raided` means the unit isn't pulling back
    s.version = 31;
  }
  if (s.version === 31) {
    // pursuit arrived in version 32 – a missing `unit.pursuit` means the unit can't advance
    s.version = 32;
  }
  if (s.version === 32) {
    // chronicle places arrived in version 33 – older entries simply have none
    s.version = 33;
  }
  if (s.version === 33) {
    // perks arrived in version 34 – a unit without `perks` simply has a choice to make for each rank
    s.version = 34;
  }
  if (s.version === 34) {
    s.seasons = false; // seasons arrived in version 35 – a game in progress continues with the rules it started with
    s.version = 35;
  }
  if (s.version === 35) {
    // woodcutting arrived in version 36 – a missing `tile.felled` means the terrain came with the map
    s.version = 36;
  }
  if (s.version === 36) {
    // planting arrived in version 37 – a missing `tile.sapling` / `tile.planted` means nothing was planted
    s.version = 37;
  }
  if (s.version === 37) {
    // farms arrived in version 38 – a missing `tile.farm` means no farm
    s.version = 38;
  }
  if (s.version === 38) {
    // encirclement arrived in version 39 – a missing `city.siege` means no turns in a ring yet
    s.version = 39;
  }
  if (s.version === 39) {
    // breaches arrived in version 40 – a missing `city.breach` means the walls (if any) stand
    s.version = 40;
  }
  if (s.version === 40) {
    // stockades arrived in version 41 – a missing `tile.stockade` means no palisade
    s.version = 41;
  }
  if (s.version === 41) {
    // beacons arrived in version 42 – a missing `tile.beacon` means no watch fire
    s.version = 42;
  }
  if (s.version === 42) {
    // taking aim arrived in version 43 – a missing `unit.overwatch` means the unit isn't aiming
    s.version = 43;
  }
  if (s.version === 43) {
    s.pins = PLAYERS.map(() => []); // map pins arrived in version 44 – nobody has placed one yet
    s.version = 44;
  }
  if (s.version === 44) {
    s.rival = null; // a friend's result to beat arrived in version 45 – older games have none
    s.version = 45;
  }
  if (s.version === 45) {
    // patrols arrived in version 46 – a move order without `patrol` is a plain one
    s.version = 46;
  }
  if (s.version === 46) {
    // follow orders arrived in version 47 – a move order without `follow` is a plain one
    s.version = 47;
  }
  if (s.version === 47) {
    // healing trips arrived in version 48 – a move order without `heal` is a plain one
    s.version = 48;
  }
  if (s.version === 48) {
    // digging in arrived in version 49 – no `goto.hold` / sentry 'dig' in older saves
    s.version = 49;
  }
  if (s.version === 49) {
    // city memory arrived in version 50: old games remember explored cities as they are now
    s.cityMemory = PLAYERS.map(() => ({}));
    if (s.fog) {
      PLAYERS.forEach((_, p) => {
        const explored = new Set(s.explored ? s.explored[p] : []);
        rememberCities(s, p, explored);
      });
    }
    s.version = 50;
  }
  if (s.version === 50) {
    // service records arrived in version 51: units already in the field have no `born` / `battles` / `taken`
    s.version = 51;
  }
  if (s.version === 51) {
    // vengeance marks arrived in version 52: no unit of an older game is hunted
    s.version = 52;
  }
  if (s.version === 52) {
    // skipping a unit for the turn arrived in version 53: no unit of an older game is skipped
    s.version = 53;
  }
  if (s.version === 53) {
    // build orders arrived in version 54 – a missing `city.buildOrder` means none
    s.version = 54;
  }
  return s.version === STATE_VERSION ? s : null;
}

// ---------- city territory ----------

// Territory: Map tile key -> city id. Depends only on city positions, so it's the same all game.
export function territoryMap(state) {
  const map = new Map();
  for (const t of Object.values(state.tiles)) {
    if (t.terrain === 'water') continue;
    let best = null;
    let bestD = Infinity;
    for (const c of state.cities) {
      const d = distance(t, c);
      if (d <= TERRITORY.radius && (d < bestD || (d === bestD && c.id < best.id))) { best = c; bestD = d; }
    }
    if (best) map.set(key(t.q, t.r), best.id);
  }
  return map;
}

// Owner of the territory on a tile: player index, null for a neutral city, undefined outside any territory.
export function territoryOwner(state, q, r) {
  const id = territoryMap(state).get(key(q, r));
  if (id === undefined) return undefined;
  return state.cities.find((c) => c.id === id).owner;
}

// ---------- fog of war ----------

// Tiles the player currently sees (a Set of keys). Without fog they see everything.
export function visibleTiles(state, player) {
  const seen = new Set();
  if (!state.fog || state.winner !== null) {
    for (const k of Object.keys(state.tiles)) seen.add(k);
    return seen;
  }
  const look = lookInto(state, seen);
  for (const u of state.units) {
    if (u.owner !== player) continue;
    const onHills = tileAt(state, u.q, u.r).terrain === 'hills';
    look(u.q, u.r, UNIT_TYPES[u.type].sight + (onHills ? VISION.hillsBonus : 0) + perkSight(u));
  }
  watchTiles(state, player, seen);
  return seen;
}

// What the player's cities and beacons see – the watch that stays when the units march off – added to `seen`.
export function watchTiles(state, player, seen = new Set()) {
  const look = lookInto(state, seen);
  for (const c of state.cities) if (c.owner === player) look(c.q, c.r, citySight(c));
  for (const t of Object.values(state.tiles)) {
    if (t.beacon && landHolder(state, t.q, t.r) === player) look(t.q, t.r, beaconSight(t));
  }
  return seen;
}

// look(q, r, radius) adds the map tiles within `radius` of (q, r) to `seen`.
function lookInto(state, seen) {
  return (q, r, radius) => {
    for (let dq = -radius; dq <= radius; dq++) {
      for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
        const k = key(q + dq, r + dr);
        if (state.tiles[k]) seen.add(k);
      }
    }
  };
}

// Adds currently visible tiles to the explored ones (state.explored[player] is a sorted array of keys).
export function updateExplored(state, player) {
  if (!state.explored) return;
  const all = new Set(state.explored[player] || []);
  for (const k of visibleTiles(state, player)) {
    all.add(k);
    learnRuinGone(state.tiles[k], player);
  }
  state.explored[player] = [...all].sort();
  rememberCities(state, player);
}

// ---------- city memory ----------
// state.cityMemory[player] = { [cityId]: { owner, size, buildings, unrest?, breach?, garrison, turn } } – how
// each city looked the last time the (human) player had it in sight. A city out of sight is shown as remembered,
// so a neutral town the AI takes in the fog, a wall it builds or a garrison it moves out stay unknown until seen
// again. Only human players keep a memory (the AI has its own knowledge rules); nothing without fog.

// Store what the player sees of the cities in sight now. Called after sight grows (updateExplored) and just
// before it may shrink (a unit of theirs moves or dies, a city of theirs falls, a turn ends).
export function rememberCities(state, player, visible = null) {
  if (!state.fog || !state.cityMemory || !PLAYERS[player] || PLAYERS[player].isAI) return;
  const vis = visible || visibleTiles(state, player);
  const mem = state.cityMemory[player] || (state.cityMemory[player] = {});
  for (const c of state.cities) {
    if (!vis.has(key(c.q, c.r))) continue;
    const g = unitAt(state, c.q, c.r);
    const m = { owner: c.owner, size: citySize(c), buildings: [...(c.buildings || [])], garrison: g && g.owner === c.owner ? g.type : null, turn: state.turn };
    if (c.unrest) m.unrest = c.unrest;
    if (c.breach) m.breach = c.breach;
    mem[c.id] = m;
  }
}

// rememberCities for every human player (cheap no-op without fog).
function rememberAll(state) {
  if (!state.fog || !state.cityMemory) return;
  PLAYERS.forEach((_, p) => rememberCities(state, p));
}

// The city as `viewer` knows it: the live city when it's theirs, in sight, without fog, after the game or
// when there's no memory of it; otherwise a copy carrying the remembered owner, size, buildings, unrest and
// breach plus `remembered: true`, `seenTurn` and `seenGarrison` (unit type or null). Never changes the state.
export function cityView(state, viewer, city, visible = null) {
  if (!state.fog || state.winner !== null || city.owner === viewer) return city;
  const mem = state.cityMemory && state.cityMemory[viewer] && state.cityMemory[viewer][city.id];
  if (!mem || mem.owner === viewer) return city; // a city of theirs that fell – the turn report told them
  if ((visible || visibleTiles(state, viewer)).has(key(city.q, city.r))) return city;
  const v = { ...city, owner: mem.owner, size: mem.size, buildings: [...mem.buildings], remembered: true, seenTurn: mem.turn, seenGarrison: mem.garrison };
  for (const f of ['unrest', 'breach']) { if (mem[f]) v[f] = mem[f]; else delete v[f]; }
  for (const f of ['rally', 'focus', 'order', 'buildOrder', 'siege', 'growth']) delete v[f]; // nothing the viewer could know
  return v;
}

// All cities as the viewer knows them (same order as state.cities).
export function cityViews(state, viewer, visible = null) {
  if (!state.fog || state.winner !== null) return state.cities;
  const vis = visible || visibleTiles(state, viewer);
  return state.cities.map((c) => cityView(state, viewer, c, vis));
}

// "last seen this turn" / "last seen 1 turn ago" / "last seen 3 turns ago" for a remembered city (else '').
export function citySeenText(state, view) {
  if (!view || !view.remembered) return '';
  const ago = Math.max(0, state.turn - view.seenTurn);
  return ago === 0 ? 'last seen this turn' : `last seen ${ago} turn${ago === 1 ? '' : 's'} ago`;
}

// Owner of the territory on a tile as the viewer knows it (see territoryOwner; remembered owners in the fog).
export function seenTerritoryOwner(state, viewer, q, r, views = null) {
  const id = territoryMap(state).get(key(q, r));
  if (id === undefined) return undefined;
  return (views || cityViews(state, viewer)).find((c) => c.id === id).owner;
}

// Explored tiles as a Set (for fast lookups while drawing).
export function exploredTiles(state, player) {
  if (!state.fog) return new Set(Object.keys(state.tiles));
  return new Set(state.explored ? state.explored[player] : []);
}

// ---------- cities panel ----------
// Every city the viewer knows – on explored land, the same cities (and owners) the big map shows – for the
// 🏰 panel: { rows, counts: { mine, enemy, neutral } }. Rows: own cities first (capital, then by id), then the
// others nearest to an own city first. Each row: { id, name, q, r, owner, capital, size, side ('mine' | 'enemy'
// | 'neutral'), near: { name, dist } (nearest other own city, null when none), inSight, garrison (unit type
// of the unit inside: an own city always, another only while in sight; null = empty, undefined = not known) }
// and for an own city { income, threat (visible enemies within CITY_LIST.dangerRange), encircled, unrest
// (own turns until calm) }, for another { reach } (cityReach).
export function cityList(state, viewer) {
  const visible = visibleTiles(state, viewer);
  const explored = exploredTiles(state, viewer);
  const own = state.cities.filter((c) => c.owner === viewer);
  const enemies = state.units.filter((u) => u.owner !== viewer && visible.has(key(u.q, u.r)));
  const rows = [];
  for (const c of cityViews(state, viewer, visible)) {
    const k = key(c.q, c.r);
    if (!explored.has(k)) continue;
    const side = c.owner === viewer ? 'mine' : c.owner === null ? 'neutral' : 'enemy';
    let near = null;
    for (const o of own) {
      if (o.id === c.id) continue;
      const d = distance(o, c);
      if (!near || d < near.dist) near = { name: o.name, dist: d };
    }
    const inSight = visible.has(k);
    const g = unitAt(state, c.q, c.r);
    const row = {
      id: c.id, name: c.name, q: c.q, r: c.r, owner: c.owner, capital: !!c.capital, size: citySize(c), side, near, inSight,
      garrison: side === 'mine' || inSight ? (g && g.owner === c.owner ? g.type : null) : undefined,
    };
    if (c.remembered) row.seenTurn = c.seenTurn; // out of sight: owner and size as last seen
    if (side === 'mine') {
      row.income = cityIncome(c, state);
      row.threat = enemies.filter((e) => distance(e, c) <= CITY_LIST.dangerRange).length;
      row.encircled = cityEncircled(state, c);
      row.unrest = cityUnrest(c) ? unrestTurnsLeft(state, c) : 0;
    } else {
      row.reach = cityReach(state, c, viewer, explored, visible);
    }
    rows.push(row);
  }
  const far = (r) => (r.near ? r.near.dist : Infinity);
  rows.sort((a, b) => (a.side === 'mine' ? 0 : 1) - (b.side === 'mine' ? 0 : 1)
    || (a.side === 'mine' ? (b.capital - a.capital) : far(a) - far(b)) || a.id - b.id);
  const counts = { mine: 0, enemy: 0, neutral: 0 };
  for (const r of rows) counts[r.side]++;
  return { rows, counts };
}

// Which of the player's units gets to the gates of a (foreign) city soonest, by what the player knows:
// { unitId, title, turns } – turns 0 = an own unit already stands in or next to it, else the own turns it
// needs (1 = this turn) by planRoute's rules – or null when no unit of theirs knows a way there. Only the
// CITY_LIST.reachTries units nearest to the city (by tiles) are tried, so it stays quick on a large map.
export function cityReach(state, city, player, explored = exploredTiles(state, player), visible = visibleTiles(state, player)) {
  const mine = state.units.filter((u) => u.owner === player)
    .sort((a, b) => distance(a, city) - distance(b, city) || a.id - b.id);
  if (!mine.length) return null;
  if (distance(mine[0], city) <= 1) return { unitId: mine[0].id, title: unitTitle(mine[0]), turns: 0 };
  // the gates: the city itself and the passable tiles around it nobody of the player's stands on
  const gates = new Set([city, ...neighbors(city.q, city.r)]
    .filter((t) => explored.has(key(t.q, t.r)) && isPassable(state, t.q, t.r))
    .map((t) => key(t.q, t.r)));
  let best = null;
  for (const u of mine.slice(0, CITY_LIST.reachTries)) {
    const path = routeSearch(state, u, (k) => gates.has(k), explored, visible);
    if (!path) continue;
    const turns = routeTurns(state, u, path);
    if (!best || turns < best.turns) best = { unitId: u.id, title: unitTitle(u), turns };
  }
  return best;
}

// Panel lines for a row of cityList: { title: "Oakford ★ · size 2", detail: "+5 gold · Warrior inside · ⚠ 2 enemies near" }.
export function cityRowText(row) {
  const title = `${row.name}${row.capital ? ' ★' : ''}${row.size > 1 ? ` · size ${row.size}` : ''}`;
  const inside = row.garrison === undefined ? 'garrison not in sight' : row.garrison ? `${UNIT_TYPES[row.garrison].name} inside` : 'empty';
  const parts = [];
  if (row.side === 'mine') {
    parts.push(`${row.income < 0 ? '−' : '+'}${Math.abs(row.income)} gold`, inside);
    if (row.encircled) parts.push('⛓ encircled');
    if (row.threat) parts.push(`⚠ ${row.threat} enem${row.threat === 1 ? 'y' : 'ies'} near`);
    if (row.unrest) parts.push(`🔥 unrest ${row.unrest} turn${row.unrest === 1 ? '' : 's'}`);
  } else {
    const who = row.side === 'neutral' ? 'Neutral' : PLAYERS[row.owner].name;
    parts.push(row.capital ? `${who} capital` : who);
    if (row.seenTurn !== undefined) parts.push(`as seen on turn ${row.seenTurn}`);
    if (row.near) parts.push(`${row.near.dist} tile${row.near.dist === 1 ? '' : 's'} from ${row.near.name}`);
    parts.push(inside);
    parts.push(cityReachText(row.reach));
  }
  return { title, detail: parts.join(' · ') };
}

function cityReachText(reach) {
  if (!reach) return 'no known way there';
  if (reach.turns === 0) return `your ${reach.title} is at its gates`;
  if (reach.turns === 1) return `your ${reach.title} gets there this turn`;
  if (reach.turns === 2) return `your ${reach.title} gets there next turn`;
  return `your ${reach.title} gets there in ${reach.turns} turns`;
}

// Summary for the panel header: "2 yours · 1 enemy · 3 neutral" (empty parts left out).
export function cityListText(counts) {
  const parts = [];
  if (counts.mine) parts.push(`${counts.mine} yours`);
  if (counts.enemy) parts.push(`${counts.enemy} enemy`);
  if (counts.neutral) parts.push(`${counts.neutral} neutral`);
  return parts.length ? parts.join(' · ') : 'none known';
}

// The viewer's own city nearest to tile t: { name, dist } (ties: the first in the city list), null without cities.
export function nearestOwnCity(state, viewer, t) {
  let near = null;
  for (const c of state.cities) {
    if (c.owner !== viewer) continue;
    const d = distance(c, t);
    if (!near || d < near.dist) near = { name: c.name, dist: d };
  }
  return near;
}

// ---------- enemy intel ----------
// The 🔍 enemy panel: every enemy unit the viewer knows of – the ones in sight now (with HP, rank and hero name)
// and the last-seen markers in the fog (HP as last seen) – nearest to an own city first, those in sight first.
// The known power uses armyPower's formula (a marker counts its last-seen HP at the base rank); units never seen
// stay unknown, so `complete` says whether the list is the whole enemy army (no fog, or the game is over).
// Pure: nothing is stored.
export function enemyIntel(state, viewer) {
  const visible = visibleTiles(state, viewer);
  const nearCity = (t) => nearestOwnCity(state, viewer, t);
  const rows = [];
  for (const u of state.units) {
    if (u.owner === viewer || !visible.has(key(u.q, u.r))) continue;
    const t = UNIT_TYPES[u.type];
    rows.push({
      unitId: u.id, owner: u.owner, type: u.type, name: t.name, symbol: t.symbol, hero: u.name || null, q: u.q, r: u.r,
      hp: u.hp, maxHp: t.hp, rank: rankOf(u), inSight: true, ago: 0, near: nearCity(u),
      power: t.cost * (u.hp / t.hp) * rankMult(u),
    });
  }
  for (const m of lastSeen(state, viewer)) {
    const t = UNIT_TYPES[m.type];
    rows.push({
      unitId: m.unitId, owner: m.owner, type: m.type, name: t.name, symbol: t.symbol, hero: null, q: m.q, r: m.r,
      hp: m.hp, maxHp: t.hp, rank: 0, inSight: false, ago: Math.max(0, state.turn - m.turn), near: nearCity(m),
      power: t.cost * (m.hp / t.hp),
      reaches: ghostRange(state, m, viewer).cities.map((c) => c.name), // own cities it could walk into by then
    });
  }
  const far = (r) => (r.near ? r.near.dist : Infinity);
  rows.sort((a, b) => b.inSight - a.inSight || far(a) - far(b) || a.unitId - b.unitId);
  const byType = {};
  for (const r of rows) byType[r.type] = (byType[r.type] || 0) + 1;
  const known = Math.round(rows.reduce((sum, r) => sum + r.power, 0));
  for (const r of rows) r.power = Math.round(r.power * 10) / 10;
  const mine = armyPower(state, viewer);
  const complete = !state.fog || state.winner !== null;
  let verdict = 'none';
  if (rows.length) {
    const ratio = known ? mine / known : Infinity;
    verdict = ratio >= INTEL.strongRatio ? 'stronger' : ratio <= INTEL.weakRatio ? 'weaker' : 'even';
  }
  return { rows, byType, known, mine, complete, inSight: rows.filter((r) => r.inSight).length, verdict };
}

// Panel header: "3 known · power 42 vs your 60" / "none in sight".
export function intelText(intel) {
  if (!intel.rows.length) return intel.complete ? 'no enemy units' : 'none known';
  return `${intel.rows.length} known · power ${intel.known} vs your ${intel.mine}`;
}

// The panel's summary lines: { mix: "2 Warriors, 1 Archer", verdict: "You look stronger – by what you have seen." }.
export function intelSummary(intel) {
  const mix = Object.entries(intel.byType)
    .sort((a, b) => b[1] - a[1] || UNIT_TYPES[a[0]].name.localeCompare(UNIT_TYPES[b[0]].name))
    .map(([type, n]) => `${n} ${UNIT_TYPES[type].name}${n === 1 ? '' : 's'}`).join(', ');
  const scope = intel.complete ? '' : ' – by what you have seen';
  const verdict = {
    none: intel.complete ? 'The enemy has no units left.' : 'You know of no enemy units. Explore to find them.',
    stronger: `Your army looks stronger${scope}.`,
    even: `The armies look about even${scope}.`,
    weaker: `The enemy army looks stronger${scope}.`,
  }[intel.verdict];
  return { mix, verdict };
}

// A row's detail line: "in sight · 8/10 HP · 3 tiles from Oakford" / "last seen 2 turns ago · …".
export function intelRowText(row) {
  const when = row.inSight ? 'in sight' : row.ago === 0 ? 'last seen this turn' : row.ago === 1 ? 'last seen 1 turn ago' : `last seen ${row.ago} turns ago`;
  const parts = [when, `${row.hp}/${row.maxHp} HP`];
  if (row.near) parts.push(row.near.dist === 0 ? `in ${row.near.name}` : `${row.near.dist} tile${row.near.dist === 1 ? '' : 's'} from ${row.near.name}`);
  if (row.reaches && row.reaches.length) parts.push(`🕰 could reach ${row.reaches.join(' and ')}`);
  return parts.join(' · ');
}

// ---------- map key ----------
// The 🗺 map key: every kind of thing the viewer's map shows them right now – terrain, rivers, bridges, roads,
// resources, ruins, field works, last-seen markers – with what it means under the current rules (the viewer's
// faction and the season counted) and where it is. Only explored land, and only what the big map draws there
// (a ruin the viewer believes in, a pillaged mine as last known). origin = { q, r } to sort places by (the
// selected unit or city, else the own capital); null → map order.
// → [{ id, name, text, count, spots: [{ q, r }] }] in MAP_KEY.order, kinds not on the map left out; spots are
// nearest to origin first (ties by tile key), count = spots.length.
export function mapKey(state, viewer, origin = null) {
  const explored = exploredTiles(state, viewer);
  const spots = new Map(MAP_KEY.order.map((id) => [id, []]));
  const add = (id, t) => spots.get(id).push({ q: t.q, r: t.r });
  for (const t of Object.values(state.tiles)) {
    const k = key(t.q, t.r);
    const ns = (t.rivers || []).map((d) => ({ q: t.q + DIRS[d][0], r: t.r + DIRS[d][1] }));
    if (!explored.has(k)) continue;
    add(t.terrain, t);
    if (ns.length) add('river', t);
    if (t.road && ns.some((n) => { const nt = tileAt(state, n.q, n.r); return nt && nt.road; })) add('bridge', t);
    if (t.road) add('road', t);
    if (t.resource) add(t.resource, t);
    if (t.resource && isPillaged(state, t)) add('pillaged', t);
    if (ruinBelieved(state, t.q, t.r, viewer)) add('ruin', t);
    if (t.farm) add('farm', t);
    if (t.sapling !== undefined) add('sapling', t);
    if (t.felled && t.terrain !== 'forest') add('stumps', t);
    if (t.stockade) add('stockade', t);
    if (t.beacon) add('beacon', t);
  }
  for (const g of lastSeen(state, viewer)) if (explored.has(key(g.q, g.r))) add('sighting', g);
  const rows = [];
  for (const id of MAP_KEY.order) {
    const list = spots.get(id);
    if (!list.length) continue;
    if (origin) list.sort((a, b) => distance(a, origin) - distance(b, origin) || (key(a.q, a.r) < key(b.q, b.r) ? -1 : 1));
    rows.push({ id, name: MAP_KEY.kinds[id].name, text: mapKeyText(state, viewer, id), count: list.length, spots: list });
  }
  return rows;
}

const keyPct = (x) => `${Math.round(x * 100)} %`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// What a kind of map thing means, from the rules in force (viewer's faction, season).
export function mapKeyText(state, viewer, id) {
  const season = seasonKind(state);
  const fac = factionOf(state, viewer);
  if (TERRAIN[id]) {
    const t = TERRAIN[id];
    if (!t.passable) return id === 'water' ? 'impassable; rivers run into it' : 'impassable';
    const cost = id === 'forest' && fac.forestCost ? fac.forestCost : t.cost;
    const parts = [`costs ${plural(cost, 'move')} to enter`];
    const def = t.defBonus + (id === 'forest' && fac.forestDefense ? fac.forestDefense : 0);
    if (def) parts.push(`defense +${keyPct(def)}`);
    if (COVER.terrain.includes(id)) parts.push(`+${keyPct(COVER.defBonus)} more against archers and catapults`);
    if (CHARGE.blockedBy.includes(id)) parts.push('no cavalry charge into it');
    if (HIGH_GROUND.terrain.includes(id)) parts.push(`+${keyPct(HIGH_GROUND.atkBonus)} attack on units below`);
    if (HILLTOP.terrain.includes(id)) parts.push(`archers and catapults here shoot ${plural(HILLTOP.bonus, 'tile')} farther`);
    if (AMBUSH.from.includes(id)) parts.push(`warriors and spearmen ambush from it: +${keyPct(AMBUSH.atkBonus)} attack on units in the open`);
    if (TANGLE.terrain.includes(id)) parts.push('horsemen get no defense from it outside a city');
    return parts.join(' · ');
  }
  switch (id) {
    case 'river':
      return season.frozen
        ? 'frozen now (winter): free to cross and no defense bonus'
        : `crossing costs +${plural(riverCrossCost(state), 'move')}${season.riverExtra ? ' (spring thaw)' : ''} · defense +${keyPct(RIVER.defBonus)} against melee across it · frozen in winter`;
    case 'bridge': return 'a road on both banks: crossing costs no extra move';
    case 'road': return `a step from road to road costs ${ROAD_COST === 0.5 ? '½' : ROAD_COST} move; roads link cities into trade routes`;
    case 'gold': return RESOURCES.gold.desc;
    case 'horses': return `horsemen recruited in the city whose territory it lies in are ${RESOURCES.horses.discount.horseman} gold cheaper`;
    case 'pillaged': return `plundered: gives its owner nothing for ${plural(PILLAGE.turns, 'turn')} unless repaired`;
    case 'ruin': return 'the first unit to stop here finds treasure, experience, an old map or recruits';
    case 'farm': return `+1 growth a turn for the city next to it (up to ${FARMS.perCity} per city); an enemy on it tramples it`;
    case 'sapling': return `grows into a forest ${plural(PLANTING.rounds, 'round')} after planting`;
    case 'stumps': return 'a felled forest – now plains';
    case 'stockade': return `units of whoever holds the land defend +${keyPct(STOCKADE.defBonus)} and are safe from charges`;
    case 'beacon': return `whoever holds the land sees ${BEACON.sight} tiles around it (${BEACON.sight + VISION.hillsBonus} on hills)`;
    case 'sighting': return `an enemy unit last seen here; forgotten after ${plural(SIGHTINGS.maxAge, 'turn')} or when you see the tile`;
    default: return '';
  }
}

// "14 kinds on your map" – the panel summary.
export function mapKeySummary(rows) {
  return rows.length ? `${rows.length} kind${rows.length === 1 ? '' : 's'} on your map` : 'nothing known';
}

// ---------- minimap ----------
// What the viewer's minimap shows, tile by tile – only what the big map would show them:
// { cells: [{ q, r, terrain, fog, land, city, unit, ghost }], explored: share of the map explored (0–1) }.
// terrain is null on an unexplored tile (and nothing else is told there); fog = explored but not seen now;
// land = owner of the territory (player index, null neutral, undefined none); city = owner of a city on the
// tile (undefined when none); unit = owner of a unit the viewer can see there; ghost = a last-seen marker.
export function minimapInfo(state, viewer) {
  const visible = visibleTiles(state, viewer);
  const explored = exploredTiles(state, viewer);
  const land = territoryMap(state);
  const views = cityViews(state, viewer, visible);
  const cityOwner = new Map(views.map((c) => [c.id, c.owner]));
  const cityAtKey = new Map(views.map((c) => [key(c.q, c.r), c.owner]));
  const unitAtKey = new Map();
  for (const u of state.units) {
    const k = key(u.q, u.r);
    if (u.owner === viewer || visible.has(k)) unitAtKey.set(k, u.owner);
  }
  const ghosts = new Set(lastSeen(state, viewer).map((g) => key(g.q, g.r)));
  const pins = new Map(pinsOf(state, viewer).map((p) => [key(p.q, p.r), p.kind]));
  const cells = [];
  let known = 0;
  for (const t of Object.values(state.tiles)) {
    const k = key(t.q, t.r);
    if (!explored.has(k)) {
      cells.push({ q: t.q, r: t.r, terrain: null, fog: true });
      continue;
    }
    known++;
    const cell = { q: t.q, r: t.r, terrain: t.terrain, fog: !visible.has(k) };
    if (land.has(k)) cell.land = cityOwner.get(land.get(k));
    if (cityAtKey.has(k)) cell.city = cityAtKey.get(k);
    if (unitAtKey.has(k)) cell.unit = unitAtKey.get(k);
    else if (ghosts.has(k)) cell.ghost = true;
    if (pins.has(k)) cell.pin = pins.get(k);
    cells.push(cell);
  }
  return { cells, explored: cells.length ? known / cells.length : 0 };
}

// "Explored 64 % of the map" – the minimap caption.
export function minimapText(info) {
  const pct = Math.round(info.explored * 100);
  return pct >= 100 ? 'Whole map explored' : `Explored ${pct} % of the map`;
}

// The point of the big map (in its own pixels) to centre on after a tap at (x, y) on the minimap,
// both measured from their top-left corners; clamped into the map.
export function minimapTarget(x, y, mini, big) {
  const k = big.w / mini.w;
  return {
    x: Math.min(big.w, Math.max(0, x * k)),
    y: Math.min(big.h, Math.max(0, y * (big.h / mini.h))),
  };
}

// ---------- map pins ----------
// state.pins[player] = [{ q, r, kind }]: the player's own marks on the map – where to strike, what to hold,
// a note, a danger. They are notes only: no rule reads them and the AI never looks. A pin goes only on land
// the player has explored (so it tells nothing new), at most PINS.max of them, one per tile.

export function pinsOf(state, player) {
  return (state.pins && state.pins[player]) || [];
}

export function pinAt(state, player, q, r) {
  return pinsOf(state, player).find((p) => p.q === q && p.r === r) || null;
}

// Tapping a tile with a pin kind chosen: an empty tile gets the pin, a pin of another kind changes to it,
// a pin of the same kind is taken away. Returns { done: 'placed' | 'changed' | 'removed', pin } or { reason }.
export function placePin(state, player, q, r, kind) {
  if (!Object.hasOwn(PINS.kinds, kind)) return { reason: 'unknown pin' };
  const k = key(q, r);
  if (!state.tiles[k]) return { reason: 'off the map' };
  if (state.fog && !(state.explored && (state.explored[player] || []).includes(k))) {
    return { reason: 'pins go only on land you have explored' };
  }
  if (!state.pins) state.pins = PLAYERS.map(() => []);
  const list = state.pins[player];
  const i = list.findIndex((p) => p.q === q && p.r === r);
  if (i >= 0) {
    const pin = list[i];
    if (pin.kind === kind) { list.splice(i, 1); return { done: 'removed', pin }; }
    pin.kind = kind;
    return { done: 'changed', pin };
  }
  if (list.length >= PINS.max) return { reason: `all ${PINS.max} pins are placed – tap one to take it away first` };
  const pin = { q, r, kind };
  list.push(pin);
  return { done: 'placed', pin };
}

// Takes away all the player's pins; returns how many there were.
export function clearPins(state, player) {
  const n = pinsOf(state, player).length;
  if (n) state.pins[player] = [];
  return n;
}

// Pins are the player's notes, not moves: going back (undo, restart, an earlier turn) keeps the ones placed
// since. Copies the player's pins of `from` into `to` (only those on tiles of `to`'s map).
export function carryPins(from, to, player) {
  if (!to.pins) to.pins = PLAYERS.map(() => []);
  to.pins[player] = pinsOf(from, player).filter((p) => to.tiles[key(p.q, p.r)]).map((p) => ({ ...p }));
  return to;
}

// What the pin tap did: "⚔ Attack pin placed (2 of 6)." / "Pin taken away." / the reason.
export function pinText(result, state, player) {
  if (!result) return '';
  if (result.reason) return `Can't place a pin: ${result.reason}.`;
  const count = ` (${pinsOf(state, player).length} of ${PINS.max})`;
  const kind = PINS.kinds[result.pin.kind];
  if (result.done === 'removed') return `${kind.name} pin taken away${count}.`;
  return `${kind.icon} ${kind.name} pin ${result.done === 'changed' ? 'now marks the tile' : 'placed'} – ${kind.desc}${count}.`;
}

// A row of the pin list: "⚔ Attack · 2 tiles from Ravenhold" (the nearest city on explored land, so the
// list tells nothing new; "on Ravenhold" when the pin is on the city, just the kind when no city is known).
export function pinLabel(state, player, pin) {
  const kind = PINS.kinds[pin.kind];
  const explored = exploredTiles(state, player);
  let best = null;
  let bestD = Infinity;
  for (const c of state.cities) {
    if (!explored.has(key(c.q, c.r))) continue;
    const d = distance(c, pin);
    if (d < bestD || (d === bestD && c.id < best.id)) { best = c; bestD = d; }
  }
  const where = !best ? '' : bestD === 0 ? ` · on ${best.name}` : ` · ${bestD} tile${bestD === 1 ? '' : 's'} from ${best.name}`;
  return `${kind.icon} ${kind.name}${where}`;
}

// Hover line for a pinned tile: "📌 Your pin: Attack – strike here".
export function pinTipText(pin) {
  const kind = PINS.kinds[pin.kind];
  return `📌 Your pin: ${kind.name} – ${kind.desc}`;
}

// ---------- last-seen markers ----------
// state.sightings[viewer] = [{ unitId, type, owner, q, r, hp, turn, left? }]: enemy units the viewer has
// seen but can't see now. `turn` is when it was last seen; `left` means it was seen walking out of
// sight onto that tile. The UI calls updateSightings after every action and after the enemy turn.

// Updates the viewer's markers. events = what happened since the last update (enemy moves are used
// to place a marker on the tile where a unit walked into the fog). Returns the new list.
export function updateSightings(state, viewer, events = []) {
  if (!state.sightings) state.sightings = PLAYERS.map(() => []);
  if (!state.fog || state.winner !== null) {
    state.sightings[viewer] = [];
    return state.sightings[viewer];
  }
  const visible = visibleTiles(state, viewer);
  const byId = new Map((state.sightings[viewer] || []).map((s) => [s.unitId, s]));
  // units seen walking out of sight: the first fogged tile after the last visible one on their path
  for (const ev of events) {
    if (ev.type !== 'move') continue;
    const u = getUnit(state, ev.unitId);
    if (!u || u.owner === viewer) continue;
    let last = -1;
    ev.path.forEach((p, i) => { if (visible.has(key(p.q, p.r))) last = i; });
    if (last < 0 || last === ev.path.length - 1) continue;
    const at = ev.path[last + 1];
    byId.set(u.id, { unitId: u.id, type: u.type, owner: u.owner, q: at.q, r: at.r, hp: u.hp, turn: state.turn, left: true });
  }
  // units in sight now replace their old marker; markers on tiles in sight with nobody there are dropped
  for (const u of state.units) {
    if (u.owner !== viewer && visible.has(key(u.q, u.r))) byId.delete(u.id);
  }
  const list = [];
  for (const s of byId.values()) {
    if (visible.has(key(s.q, s.r))) continue;
    if (state.turn - s.turn > SIGHTINGS.maxAge) continue;
    list.push(s);
  }
  // remember the units in sight now, so a later update knows where they were
  for (const u of state.units) {
    if (u.owner !== viewer && visible.has(key(u.q, u.r))) {
      list.push({ unitId: u.id, type: u.type, owner: u.owner, q: u.q, r: u.r, hp: u.hp, turn: state.turn });
    }
  }
  state.sightings[viewer] = list;
  return list;
}

// Markers to draw: the viewer's sightings of units out of sight now (tiles in fog only).
export function lastSeen(state, viewer) {
  if (!state.fog || state.winner !== null || !state.sightings) return [];
  const visible = visibleTiles(state, viewer);
  return (state.sightings[viewer] || []).filter((s) => !visible.has(key(s.q, s.r)));
}

// Marker on a tile (for the tooltip), or null.
export function lastSeenAt(state, viewer, q, r) {
  return lastSeen(state, viewer).find((s) => s.q === q && s.r === r) || null;
}

// "Enemy Horseman, last seen this turn (HP 8/10)" – tooltip text for a marker.
export function lastSeenText(state, s) {
  const ago = state.turn - s.turn;
  const when = ago <= 0 ? 'this turn' : ago === 1 ? '1 turn ago' : `${ago} turns ago`;
  const what = `${PLAYERS[s.owner].name}: ${UNIT_TYPES[s.type].name}`;
  return `${what} – ${s.left ? 'seen heading here' : 'last seen here'} ${when} (HP ${s.hp}/${UNIT_TYPES[s.type].hp})`;
}

// ---------- ghost range ----------
// Where an enemy unit last seen in the fog could be by the end of the enemy's next turn: every known
// (explored) passable tile it could walk to with its full movement in the enemy turns it has had since it
// was seen plus the next one – one more when it was seen walking into the fog (it may have kept walking).
// The marker tile itself always counts. Units and zones of control are ignored (the viewer can't know where they are now); terrain, roads,
// rivers, the season and its type's movement are counted (a scout never enters a foreign city).
// → null without fog, after the game ends or for no marker; else { tiles: Map key → turn it gets there
// (1 = the first of those turns), turns, cities: [{ id, name, q, r, turn }] (the viewer's own cities it could
// walk into, soonest first) }. Changes nothing.
export function ghostRange(state, sighting, viewer) {
  if (!sighting || !state.fog || state.winner !== null) return null;
  const explored = exploredTiles(state, viewer);
  const ghost = { id: sighting.unitId, type: sighting.type, owner: sighting.owner, q: sighting.q, r: sighting.r };
  const full = unitMove(state, ghost);
  const turns = Math.max(0, state.turn - sighting.turn) + 1 + (sighting.left ? 1 : 0);
  // best = fewest turns, then most points left; a first step of a fresh turn may use up the last points
  const better = (a, b) => a.t < b.t || (a.t === b.t && a.left > b.left);
  const start = { q: ghost.q, r: ghost.r, t: 1, left: full };
  const best = new Map([[key(ghost.q, ghost.r), start]]);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.t - b.t || b.left - a.left);
    const cur = frontier.shift();
    if (best.get(key(cur.q, cur.r)) !== cur) continue; // a better way here was found meanwhile
    for (const n of neighbors(cur.q, cur.r)) {
      const k = key(n.q, n.r);
      if (!explored.has(k) || !isPassable(state, n.q, n.r) || cityForbidden(state, ghost, n.q, n.r)) continue;
      const c = stepCost(state, cur, n, ghost);
      const next = c <= cur.left ? { t: cur.t, left: cur.left - c }
        : cur.left === full ? { t: cur.t, left: 0 }
          : { t: cur.t + 1, left: Math.max(0, full - c) };
      if (next.t > turns) continue;
      const old = best.get(k);
      if (old && !better(next, old)) continue;
      const node = { q: n.q, r: n.r, ...next };
      best.set(k, node);
      frontier.push(node);
    }
  }
  const tiles = new Map([...best].map(([k, v]) => [k, v.t]));
  const cities = state.cities
    .filter((c) => c.owner === viewer && tiles.has(key(c.q, c.r)))
    .map((c) => ({ id: c.id, name: c.name, q: c.q, r: c.r, turn: tiles.get(key(c.q, c.r)) }))
    .sort((a, b) => a.turn - b.turn || a.id - b.id);
  return { tiles, turns, cities };
}

// "🕰 By the end of the enemy's next turn it could be on any of 23 known tiles – even in Oakford." –
// the range as one line (tooltip, tile panel).
export function ghostRangeText(range) {
  const n = range.tiles.size;
  let text = `🕰 By the end of the enemy's next turn it could be on any of ${n} known tile${n === 1 ? '' : 's'}`;
  if (range.cities.length) text += ` – it could reach ${range.cities.map((c) => c.name).join(' and ')}`;
  return `${text}.`;
}

// ---------- events for animations ----------
// Actions write what happened into state.events (JSON). The UI takes them via drainEvents()
// and replays them on a copy of the pre-action state using applyEvent().

function emit(state, ev) {
  (state.events ||= []).push(ev);
}

export function drainEvents(state) {
  const evs = state.events || [];
  state.events = [];
  return evs;
}

export function applyEvent(state, ev) {
  if (ev.type === 'move') {
    const u = getUnit(state, ev.unitId);
    const end = ev.path[ev.path.length - 1];
    if (u) { u.q = end.q; u.r = end.r; delete u.fortified; delete u.sentry; delete u.pursuit; delete u.skip; }
  } else if (ev.type === 'attack') {
    const a = getUnit(state, ev.attackerId);
    const d = getUnit(state, ev.defenderId);
    if (d) {
      d.hp = ev.defenderHp ?? d.hp - ev.damage;
      d.xp = ev.defenderXp ?? d.xp;
      if (ev.defenderName) d.name = ev.defenderName;
      if (ev.defenderKills) d.kills = ev.defenderKills;
      if (ev.defenderBattles) d.battles = ev.defenderBattles;
    }
    if (a) {
      delete a.fortified;
      delete a.sentry;
      a.hasAttacked = true;
      a.movesLeft = ev.movesLeft ?? 0;
      if (a.movesLeft > 0) a.raided = true;
      if (ev.pursuit) a.pursuit = { q: ev.pursuit.q, r: ev.pursuit.r };
      a.hp = ev.attackerHp ?? a.hp - ev.counter;
      a.xp = ev.attackerXp ?? a.xp;
      if (ev.attackerName) a.name = ev.attackerName;
      if (ev.attackerKills) a.kills = ev.attackerKills;
      if (ev.attackerBattles) a.battles = ev.attackerBattles;
    }
    if (ev.killed) removeUnit(state, ev.defenderId);
    if (ev.died) removeUnit(state, ev.attackerId);
    if (ev.wanted) {
      const w = getUnit(state, ev.wanted.unitId);
      if (w) w.wanted = { by: ev.wanted.by, left: ev.wanted.left, hero: ev.wanted.hero };
    }
    if (ev.bounty) state.gold[ev.bountyTo] += ev.bounty; // the bounty for a fallen hero
    if (ev.breach) {
      const c = state.cities.find((x) => x.id === ev.breach.cityId);
      if (c) c.breach = ev.breach.turns;
    }
  } else if (ev.type === 'march') {
    const u = getUnit(state, ev.unitId);
    if (u) { u.marched = true; u.moved = true; u.hp = ev.hp; u.movesLeft = ev.movesLeft; delete u.fortified; delete u.sentry; }
  } else if (ev.type === 'fortify') {
    const u = getUnit(state, ev.unitId);
    if (u) { u.fortified = true; delete u.sentry; }
  } else if (ev.type === 'mentor') {
    const u = getUnit(state, ev.unitId);
    if (u) { u.xp = ev.xp; u.hp = ev.hp; if (ev.name) u.name = ev.name; }
  } else if (ev.type === 'perk') {
    const u = getUnit(state, ev.unitId);
    if (u && !hasPerk(u, ev.perk)) u.perks = [...perksOf(u), ev.perk];
  } else if (ev.type === 'spawn') {
    state.units.push({ ...ev.unit });
  } else if (ev.type === 'capture') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) {
      c.owner = ev.owner;
      delete c.rally;
      delete c.focus;
      delete c.order;
      delete c.buildOrder;
      delete c.siege;
      if (ev.size) { c.size = ev.size; c.growth = 0; }
      if (ev.unrest) c.unrest = ev.unrest; else delete c.unrest;
    }
    const taker = ev.unitId !== undefined ? getUnit(state, ev.unitId) : null;
    if (taker && ev.taken) taker.taken = ev.taken; // service record of the conqueror
    if (ev.sack) { state.gold[ev.from] -= ev.sack; state.gold[ev.owner] += ev.sack; } // the sacked treasury moves
  } else if (ev.type === 'focus') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) { if (ev.focus === 'balanced') delete c.focus; else c.focus = ev.focus; }
  } else if (ev.type === 'order') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) delete c.order;
  } else if (ev.type === 'siege') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) {
      if (ev.siege) c.siege = ev.siege; else delete c.siege;
      if (ev.starved) { c.size = ev.size; c.growth = 0; }
    }
  } else if (ev.type === 'breach') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) { if (ev.breach > 0) c.breach = ev.breach; else delete c.breach; }
  } else if (ev.type === 'calm') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) delete c.unrest;
  } else if (ev.type === 'grow' || ev.type === 'levy') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c) { c.size = ev.size; c.growth = 0; }
  } else if (ev.type === 'happening') {
    if (ev.gold) state.gold[ev.player] += ev.gold;
    for (const h of ev.hits || []) {
      const u = getUnit(state, h.unitId);
      if (u) u.hp = h.hp;
    }
  } else if (ev.type === 'build') {
    const c = state.cities.find((x) => x.id === ev.cityId);
    if (c && !hasBuilding(c, ev.building)) c.buildings = [...(c.buildings || []), ev.building];
    if (c && c.buildOrder === ev.building) delete c.buildOrder; // the saved-for building is up
  } else if (ev.type === 'upgrade') {
    const u = getUnit(state, ev.unitId);
    if (u) { u.type = ev.to; u.hp = ev.hp; delete u.fortified; delete u.sentry; }
  } else if (ev.type === 'ruin') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) { delete t.ruin; t.ruinGone = [...ev.knownBy]; }
    if (ev.gold) state.gold[ev.player] += ev.gold;
    const u = getUnit(state, ev.unitId);
    if (u && ev.xp !== undefined) { u.xp = ev.xp; u.hp = ev.hp; if (ev.name) u.name = ev.name; }
  } else if (ev.type === 'pillage') {
    const t = tileAt(state, ev.q, ev.r);
    if (t && ev.stockade) delete t.stockade;
    else if (t && ev.beacon) delete t.beacon;
    else if (t && ev.farm) delete t.farm;
    else if (t) t.pillagedUntil = ev.until;
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] += ev.gold;
  } else if (ev.type === 'repair') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) delete t.pillagedUntil;
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] -= ev.gold;
  } else if (ev.type === 'road') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) { t.road = true; t.roadBuilt = true; }
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] -= ev.gold;
  } else if (ev.type === 'fell') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) { t.terrain = 'plains'; t.felled = true; }
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] += ev.gold;
  } else if (ev.type === 'plant') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) t.sapling = ev.until;
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] -= ev.gold;
  } else if (ev.type === 'farm') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) t.farm = true;
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] -= ev.gold;
  } else if (ev.type === 'stockade' || ev.type === 'beacon') {
    const t = tileAt(state, ev.q, ev.r);
    if (t) t[ev.type] = true;
    const u = getUnit(state, ev.unitId);
    if (u) { u.movesLeft = 0; u.hasAttacked = true; delete u.fortified; delete u.sentry; }
    if (ev.gold) state.gold[ev.player] -= ev.gold;
  } else if (ev.type === 'volley') {
    const u = getUnit(state, ev.unitId);
    if (u) u.hp = ev.hp;
  } else if (ev.type === 'aim') {
    const u = getUnit(state, ev.unitId);
    if (u) { u.overwatch = true; u.movesLeft = 0; u.hasAttacked = true; delete u.sentry; }
  } else if (ev.type === 'overwatch') {
    const u = getUnit(state, ev.unitId);
    if (u) u.hp = ev.hp;
    const a = getUnit(state, ev.archerId);
    if (a) delete a.overwatch;
  } else if (ev.type === 'disband') {
    removeUnit(state, ev.unitId); // gold is not replayed, as for recruiting and upgrades
  }
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

// ---------- queries ----------

export const tileAt = (state, q, r) => state.tiles[key(q, r)];
export const unitAt = (state, q, r) => state.units.find((u) => u.q === q && u.r === r);
export const cityAt = (state, q, r) => state.cities.find((c) => c.q === q && c.r === r);
export const getUnit = (state, id) => state.units.find((u) => u.id === id);

export function isPassable(state, q, r) {
  const t = tileAt(state, q, r);
  return !!t && TERRAIN[t.terrain].passable;
}

export function isFree(state, q, r) {
  return isPassable(state, q, r) && !unitAt(state, q, r);
}

// Units that can't capture (scouts) never step into a foreign city – neither to stop nor to pass through.
export function cityForbidden(state, unit, q, r) {
  // scouts never enter foreign cities; a skirmisher pulling back after its attack can't ride into one either
  if (!UNIT_TYPES[unit.type].noCapture && !unit.raided) return false;
  const city = cityAt(state, q, r);
  return !!city && city.owner !== unit.owner;
}

// ---------- hit and run ----------

export function isSkirmisher(unit) {
  return !!unit && SKIRMISH.types.includes(unit.type);
}

// Move points a unit keeps after attacking (0 for all but surviving skirmishers).
export function movesAfterAttack(state, unit) {
  if (!isSkirmisher(unit)) return 0;
  return Math.max(0, unit.movesLeft - SKIRMISH.moveCost);
}

// Can the unit still pull back after its attack this turn?
export function canWithdraw(state, unit) {
  return !!unit && !!unit.raided && unit.movesLeft > 0 && reachable(state, unit).size > 0;
}

// ---------- pursuit ----------

export function isPursuer(unit) {
  return !!unit && PURSUIT.types.includes(unit.type);
}

// The tile a pursuer may advance into after destroying the defender there, or null.
function pursuitFrom(state, attacker, defender) {
  if (!isPursuer(attacker) || distance(attacker, defender) !== 1) return null;
  if (!isPassable(state, defender.q, defender.r) || cityAt(state, defender.q, defender.r)) return null;
  return { q: defender.q, r: defender.r };
}

// Would destroying `defender` let `attacker` advance into its tile? (for the attack preview)
export function pursuesInto(state, attacker, defender) {
  return !!pursuitFrom(state, attacker, defender);
}

// The freed tile the unit can still advance into right now ({q, r}), or null.
export function pursuitTile(state, unit) {
  const p = unit && unit.pursuit;
  if (!p || unit.owner !== state.current || state.winner !== null) return null;
  if (distance(unit, p) !== 1 || !isFree(state, p.q, p.r) || cityAt(state, p.q, p.r)) return null;
  return p;
}

export const CITY_DEF_BONUS = 0.25;

export const hasBuilding = (city, b) => !!city.buildings && city.buildings.includes(b);

// ---------- factions ----------

export function factionOf(state, player) {
  const id = state && state.factions ? state.factions[player] : null;
  return FACTIONS[id] || NO_FACTION;
}

export function unitMove(state, unit) {
  const bonus = factionOf(state, unit.owner).moveBonus;
  return UNIT_TYPES[unit.type].move + ((bonus && bonus[unit.type]) || 0);
}

export function buildingCost(state, player, building) {
  const d = factionOf(state, player).buildingDiscount;
  return Math.max(1, BUILDINGS[building].cost - ((d && d[building]) || 0));
}

// Terrain defense bonus for a unit (Forest Folk get extra in forest).
export function terrainDefense(state, unit, tile) {
  if (tangledIn(state, unit, tile)) return 0;
  const f = factionOf(state, unit.owner);
  return TERRAIN[tile.terrain].defBonus + (tile.terrain === 'forest' ? f.forestDefense || 0 : 0);
}

// City income; with state, the owner's faction bonus is included too.
export function cityIncome(city, state = null) {
  return cityIncomeParts(city, state).reduce((sum, p) => sum + p.gold, 0);
}

// The sources of a city's income as [{ kind, gold, label? }] (kinds: LEDGER.sources); their sum is
// cityIncome. A restless or encircled city pays nothing (no parts) unless `calm` asks what it would pay without
// unrest and the ring.
// Zero parts are left out; a `floor` part lifts a negative sum to 0 (a city never pays less than 0).
export function cityIncomeParts(city, state = null, calm = false) {
  if (!calm && cityUnrest(city) > 0) return []; // a restless city pays nothing to its new owner
  if (!calm && state && cityEncircled(state, city)) return []; // … and an encircled one nothing to anyone
  const c = calm && cityUnrest(city) > 0 ? { ...city, unrest: 0 } : city;
  const parts = [];
  const add = (kind, gold, label) => { if (gold) parts.push(label ? { kind, gold, label } : { kind, gold }); };
  add(c.capital ? 'capital' : 'city', c.capital ? ECONOMY.capitalIncome : ECONOMY.cityIncome);
  if (state && c.owner !== null) add('faction', factionOf(state, c.owner).cityIncome || 0, factionOf(state, c.owner).name);
  add('market', hasBuilding(c, 'market') ? BUILDING_EFFECTS.marketIncome : 0);
  add('temple', hasBuilding(c, 'temple') ? BUILDING_EFFECTS.templeIncome : 0);
  if (state) add('mine', cityResources(state, c).filter((t) => t.resource === 'gold' && !isPillaged(state, t)).length * RESOURCES.gold.income);
  add('size', (citySize(c) - 1) * GROWTH.income, `size ${citySize(c)}`);
  if (state) add('trade', tradeRoute(state, c) === 'linked' ? TRADE.income : 0);
  if (state) add('harvest', harvestGold(state, c));
  add('focus', cityFocus(c).gold, `${cityFocus(c).name} focus`);
  const sum = parts.reduce((s, p) => s + p.gold, 0);
  if (sum < 0) parts.push({ kind: 'floor', gold: -sum });
  return parts;
}

// Gold a city of the player would pay but doesn't right now, as [{ kind, gold, turns? }] (kinds: LEDGER.lost):
// unrest (everything it would pay when calm), an enemy ring around it (everything), pillaged gold mines (turns
// until the first works again) and a trade route cut by enemy units on the road.
export function cityLostIncome(state, city) {
  if (city.owner === null) return [];
  const restless = cityUnrest(city);
  if (restless > 0) {
    const gold = cityIncomeParts(city, state, true).reduce((s, p) => s + p.gold, 0);
    return gold ? [{ kind: 'unrest', gold, turns: unrestTurnsLeft(state, city) }] : [];
  }
  if (cityEncircled(state, city)) {
    const gold = cityIncomeParts(city, state, true).reduce((s, p) => s + p.gold, 0);
    return gold ? [{ kind: 'siege', gold }] : [];
  }
  const out = [];
  const mines = cityResources(state, city).filter((t) => t.resource === 'gold' && isPillaged(state, t));
  if (mines.length) {
    out.push({ kind: 'pillaged', gold: mines.length * RESOURCES.gold.income, turns: Math.min(...mines.map((t) => pillageTurnsLeft(state, t))) });
  }
  if (tradeRoute(state, city) === 'cut') out.push({ kind: 'cut', gold: TRADE.income });
  return out;
}

// Treasury ledger of a player: where the income shown in the header comes from.
// Returns { total (= incomeOf), sources: [{ kind, icon, name, gold }] in LEDGER order (only non-zero ones,
// focus split by focus kind), cities: [{ id, name, q, r, capital, gold, parts, lost }] (capital first, then
// richest first), lost: total gold lost to unrest, pillage and cut routes }.
export function incomeLedger(state, player) {
  const own = state.cities.filter((c) => c.owner === player);
  const cities = own.map((c) => ({
    id: c.id, name: c.name, q: c.q, r: c.r, capital: !!c.capital,
    gold: cityIncome(c, state), parts: cityIncomeParts(c, state), lost: cityLostIncome(state, c),
  }));
  cities.sort((a, b) => (b.capital - a.capital) || (b.gold - a.gold) || (a.id - b.id));
  const sums = new Map();
  const addSource = (kind, gold, name) => {
    const k = `${kind}:${name}`;
    const cur = sums.get(k) || { kind, icon: LEDGER.sources[kind].icon, name, gold: 0 };
    cur.gold += gold;
    sums.set(k, cur);
  };
  for (const c of cities) {
    for (const p of c.parts) {
      const name = p.kind === 'focus' ? p.label : p.kind === 'faction' ? `${LEDGER.sources.faction.name} (${p.label})` : LEDGER.sources[p.kind].name;
      addSource(p.kind, p.gold, name);
    }
  }
  const base = cities.reduce((s, c) => s + c.gold, 0);
  const bonus = difficultyOf(state, player).incomeBonus;
  if (bonus) addSource('difficulty', bonus, `${LEDGER.sources.difficulty.name} (${DIFFICULTY[state.difficulty]?.name || 'Normal'})`);
  if (base + bonus < 0) addSource('floor', -(base + bonus), LEDGER.sources.floor.name);
  const order = Object.keys(LEDGER.sources);
  const sources = [...sums.values()].filter((x) => x.gold !== 0).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return {
    total: incomeOf(state, player),
    sources,
    cities,
    lost: cities.reduce((s, c) => s + c.lost.reduce((t, l) => t + l.gold, 0), 0),
  };
}

// One line for a city's lost income in the treasury panel, e.g. "🔥 unrest: −4 (2 turns)".
export function lostText(l) {
  const def = LEDGER.lost[l.kind];
  return `${def.icon} ${def.name}: −${l.gold}${l.turns ? ` (${l.turns} turn${l.turns === 1 ? '' : 's'})` : ''}`;
}

// ---------- city focus ----------

// Focus id of a city ('balanced' when missing, unknown or neutral).
export function focusOf(city) {
  return city.owner !== null && FOCUS.kinds[city.focus] ? city.focus : 'balanced';
}

// Focus settings of a city (see FOCUS in rules.js).
export function cityFocus(city) {
  return FOCUS.kinds[focusOf(city)];
}

// The current player sets the focus of an own city. Returns false when nothing changed.
export function setFocus(state, cityId, focus) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city || !FOCUS.kinds[focus] || city.owner !== state.current || state.winner !== null) return false;
  if (focusOf(city) === focus) return false;
  if (focus === 'balanced') delete city.focus; else city.focus = focus;
  emit(state, { type: 'focus', cityId, focus });
  return true;
}

// Focus line for panels and tooltips.
export function focusText(city) {
  const f = cityFocus(city);
  return `${f.icon} Focus: ${f.name} (${f.desc})`;
}

// ---------- trade routes ----------

// Breadth-first search from the city along road tiles to an own capital. Own cities are links, neutral and
// enemy cities are not; with `blockers` a tile with an enemy unit breaks the chain. `seen` (optional) collects
// the visited road tiles – only those can matter for this route.
function roadLinkedToCapital(state, city, blockers, seen = new Set()) {
  seen.add(key(city.q, city.r));
  const queue = [city];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of neighbors(cur.q, cur.r)) {
      const k = key(n.q, n.r);
      if (seen.has(k)) continue;
      const t = state.tiles[k];
      if (!t) continue;
      const c = t.road || cityAt(state, n.q, n.r) ? cityAt(state, n.q, n.r) : null;
      if (!t.road && !c) continue;
      seen.add(k);
      if (c && c.owner !== city.owner) continue;
      if (blockers && blockers.has(k)) continue;
      if (c && c.capital) return true;
      queue.push(n);
    }
  }
  return false;
}

// Trade route state of a city: null (neutral), 'hub' (an own capital), 'linked' (earns TRADE.income),
// 'cut' (the road exists but enemy units stand on it) or 'none' (no road chain to an own capital).
export function tradeRoute(state, city) {
  if (city.owner === null) return null;
  if (city.capital) return 'hub';
  if (roadLinkedToCapital(state, city, tradeBlockers(state, city.owner))) return 'linked';
  return roadLinkedToCapital(state, city, null) ? 'cut' : 'none';
}

// Tiles with units hostile to `player` (optionally leaving one unit out).
function tradeBlockers(state, player, skipId = null) {
  return new Set(state.units.filter((u) => u.owner !== player && u.id !== skipId).map((u) => key(u.q, u.r)));
}

// Foreign cities whose working trade route `unit` would cut by standing on tile q,r (the unit itself
// doesn't count where it stands now). Used by the AI to pick blockade tiles.
export function routesCutBy(state, unit, q, r) {
  return tradeTargets(state, unit).filter((x) => x.seen.has(key(q, r)) && cutsAt(state, x, q, r)).map((x) => x.city);
}

// Foreign cities with a working route (not counting `unit`) and the road tiles their search touched.
export function tradeTargets(state, unit) {
  const out = [];
  for (const c of state.cities) {
    if (c.owner === null || c.owner === unit.owner || c.capital) continue;
    const blockers = tradeBlockers(state, c.owner, unit.id);
    const seen = new Set();
    if (roadLinkedToCapital(state, c, blockers, seen)) out.push({ city: c, blockers, seen });
  }
  return out;
}

// Would a unit on q,r cut the route of target x (from tradeTargets)?
export function cutsAt(state, x, q, r) {
  const t = tileAt(state, q, r);
  if (!t || !t.road || cityAt(state, q, r)) return false;
  const blockers = new Set(x.blockers);
  blockers.add(key(q, r));
  return !roadLinkedToCapital(state, x.city, blockers);
}

// Trade route line for the city panel and tooltip (only for the viewer's own cities).
export function tradeText(state, city) {
  const r = tradeRoute(state, city);
  if (r === 'hub') return 'Trade hub: roads bring gold from linked cities';
  if (r === 'linked') {
    const when = cityUnrest(city) ? ' once the unrest ends' : cityEncircled(state, city) ? ' once the ring is broken' : '';
    return `Trade route to the capital: +${TRADE.income} gold${when}`;
  }
  if (r === 'cut') return 'Trade route cut: an enemy blocks the road';
  if (r === 'none') return 'No trade route: no road to the capital';
  return '';
}

// Own cities whose trade route is cut by enemy units (for the advisor and the turn report).
export function cutRoutes(state, player) {
  return state.cities.filter((c) => c.owner === player && tradeRoute(state, c) === 'cut');
}

// ---------- unrest ----------
// A city taken from another player resists its new owner: no income and no growth while `city.unrest` > 0.
// Neutral cities join willingly. The counter drops at the start of each of the owner's turns – faster
// with an own unit inside – so a conqueror who leaves a garrison gets the city working sooner.

// Owner's turns of unrest left (0 = calm; a missing field counts as calm).
export function cityUnrest(city) {
  return Number.isInteger(city.unrest) && city.unrest > 0 ? city.unrest : 0;
}

// How much the unrest drops at the start of the owner's next turn.
export function unrestCalm(state, city) {
  const g = unitAt(state, city.q, city.r);
  return g && g.owner === city.owner ? UNREST.garrisonCalm : 1;
}

// Owner's turns until the city is calm if the garrison situation stays as it is now (0 = calm).
export function unrestTurnsLeft(state, city) {
  return Math.ceil(cityUnrest(city) / unrestCalm(state, city));
}

// Unrest line for panels and tooltips ('' for a calm city).
export function unrestText(state, city) {
  if (!cityUnrest(city)) return '';
  const left = unrestTurnsLeft(state, city);
  const when = `calms in ${left} turn${left === 1 ? '' : 's'}`;
  const g = unitAt(state, city.q, city.r);
  const how = g && g.owner === city.owner ? 'the garrison keeps order' : 'a garrison would calm it faster';
  return `Unrest: no income, no growth · ${when} (${how})`;
}

// At the start of a player's turn their restless cities calm down (before growth and income, so a city
// that becomes calm pays the same turn). Returns the cities that became calm.
export function calmCities(state, player) {
  if (state.winner !== null) return [];
  const calmed = [];
  for (const city of state.cities.filter((c) => c.owner === player && cityUnrest(c) > 0)) {
    city.unrest = Math.max(0, cityUnrest(city) - unrestCalm(state, city));
    if (city.unrest > 0) continue;
    delete city.unrest;
    calmed.push(city);
    emit(state, { type: 'calm', cityId: city.id, player });
    addLog(state, `${PLAYERS[player].name}: ${city.name} accepted its new rulers`, { by: player, at: [city] });
  }
  return calmed;
}

// ---------- encirclement ----------
// Enemy units all around a city cut it off: no gold, no healing for the garrison, and in the end hunger
// (see SIEGE). Everything is worked out from where the units stand; `city.siege` only counts the owner's
// turns the ring has held so far (missing = 0).

// The enemy units right next to the city that encircle it (sorted by id), or [] when it isn't encircled.
export function encirclers(state, city) {
  if (city.owner === null) return [];
  const around = neighbors(city.q, city.r).filter((n) => isPassable(state, n.q, n.r));
  const units = around.map((n) => unitAt(state, n.q, n.r)).filter(Boolean);
  if (units.some((u) => u.owner === city.owner)) return []; // an own unit outside the walls keeps a gate open
  const ring = units.filter((u) => u.owner !== city.owner);
  if (ring.length < SIEGE.minUnits) return [];
  const held = around.every((n) => ring.some((u) => distance(u, n) <= 1));
  return held ? ring.sort((a, b) => a.id - b.id) : [];
}

export function cityEncircled(state, city) {
  return encirclers(state, city).length > 0;
}

// Sortie: attack bonus for a unit in its own encircled city striking one of the units of the ring (0 otherwise).
export function sortieBonus(state, attacker, defender) {
  const city = cityAt(state, attacker.q, attacker.r);
  if (!city || city.owner !== attacker.owner) return 0;
  return encirclers(state, city).some((u) => u.id === defender.id) ? SIEGE.sortie : 0;
}

// The tiles around the city that still keep it open: passable tiles next to it that no enemy unit stands on or
// next to (an own unit standing there counts as open too). [] for an encircled city or a neutral one.
// `need` = how many more enemy units must stand next to the city for the ring (with the gates closed).
export function siegeGaps(state, city) {
  if (city.owner === null) return { gaps: [], need: 0, encircled: false };
  const around = neighbors(city.q, city.r).filter((n) => isPassable(state, n.q, n.r));
  const ring = around.map((n) => unitAt(state, n.q, n.r)).filter((u) => u && u.owner !== city.owner);
  const gaps = around.filter((n) => {
    const u = unitAt(state, n.q, n.r);
    if (u) return u.owner === city.owner;
    return !ring.some((e) => distance(e, n) <= 1);
  });
  const encircled = cityEncircled(state, city);
  return { gaps: encircled ? [] : gaps, need: Math.max(0, SIEGE.minUnits - ring.length), encircled };
}

// The free tiles around a foreign city where one more unit of `me` would leave the fewest gaps in the ring (ties
// all count; a tile that closes the ring beats everything). Pure – tries each tile on a shallow copy of the units.
export function gateSpots(state, city, me) {
  const free = neighbors(city.q, city.r).filter((n) => isPassable(state, n.q, n.r) && !unitAt(state, n.q, n.r));
  let best = Infinity;
  let spots = [];
  for (const t of free) {
    const view = { ...state, units: [...state.units, { id: -1, type: 'warrior', owner: me, q: t.q, r: t.r, hp: 1 }] };
    const left = siegeGaps(view, city);
    const score = left.encircled ? 0 : left.gaps.length + left.need;
    if (score < best) { best = score; spots = [t]; } else if (score === best) spots.push(t);
  }
  return spots;
}

// Siege planner for `player` looking at an enemy city: { encircled, at, gaps, need, spots, closing } – own units
// standing next to it, open gate tiles, units still missing, the best tiles for the next unit (gateSpots) and
// whether one more unit there closes the ring. null for an own or neutral city, or when a tile around it is out
// of the player's sight (`visible` = Set of keys; null = sees all), so the fog keeps its secrets.
export function siegePlan(state, city, player, visible = null) {
  if (city.owner === null || city.owner === player) return null;
  const around = neighbors(city.q, city.r).filter((n) => state.tiles[key(n.q, n.r)]);
  if (visible && ![city, ...around].every((t) => visible.has(key(t.q, t.r)))) return null;
  const at = around.filter((n) => { const u = unitAt(state, n.q, n.r); return u && u.owner === player; }).length;
  const { gaps, need, encircled } = siegeGaps(state, city);
  if (encircled) return { encircled, at, gaps: [], need: 0, spots: [], closing: false };
  const spots = gateSpots(state, city, player);
  const closing = spots.length > 0 && cityEncircled({ ...state, units: [...state.units, { id: -1, type: 'warrior', owner: player, q: spots[0].q, r: spots[0].r, hp: 1 }] }, city);
  return { encircled, at, gaps, need, spots, closing };
}

// Siege planner line for the city panel ('' when there is nothing to plan – no plan, or already encircled).
export function siegePlanText(plan) {
  if (!plan || plan.encircled) return '';
  const at = `${plan.at} unit${plan.at === 1 ? '' : 's'} of yours at the gates`;
  if (plan.closing) return `Siege: ${at} – one more on a marked tile closes the ring`;
  if (!plan.spots.length) return `Siege: ${at} – no free gate tile left to close the ring`;
  const open = plan.gaps.length ? `, ${plan.gaps.length} gate tile${plan.gaps.length === 1 ? '' : 's'} still open` : '';
  return `Siege: ${at}${open} – ${SIEGE.minUnits}+ around it with every gate covered encircle it (no gold, no healing, hunger); marked tiles are the best next step`;
}

// Owner's turns the ring has held so far (0 = none counted yet).
export function siegeTurns(city) {
  return Number.isInteger(city.siege) && city.siege > 0 ? city.siege : 0;
}

// Owner's turns until the city starves (loses a size) if the ring holds; null when it can't shrink (size 1).
export function starveIn(city) {
  if (citySize(city) <= 1) return null;
  return SIEGE.starve - siegeTurns(city);
}

// Encirclement line for panels and tooltips ('' when the city isn't encircled).
export function siegeText(state, city) {
  if (!cityEncircled(state, city)) return '';
  const left = starveIn(city);
  const hunger = left === null ? 'nothing left to starve' : `starves in ${left} turn${left === 1 ? '' : 's'} (−1 size)`;
  const inside = unitAt(state, city.q, city.r);
  const sally = inside && inside.owner === city.owner ? ` · a sortie hits the ring with +${Math.round(SIEGE.sortie * 100)} % attack` : '';
  return `Encircled: no income, the garrison can't heal · ${hunger}${sally}`;
}

// At the start of a player's turn their encircled cities count another turn in the ring; at SIEGE.starve the city
// loses a size and the count starts anew. A city no longer encircled forgets the count. Returns the cities that
// starved. Emits a replayable 'siege' event whenever the count changes.
export function starveCities(state, player) {
  if (state.winner !== null) return [];
  const starved = [];
  for (const city of state.cities.filter((c) => c.owner === player)) {
    const before = siegeTurns(city);
    if (!cityEncircled(state, city)) {
      if (!before) continue;
      delete city.siege;
      emit(state, { type: 'siege', cityId: city.id, player, siege: 0, lifted: true });
      addLog(state, `${PLAYERS[player].name}: the ring around ${city.name} is broken`, { by: player, at: [city] });
      continue;
    }
    const count = before + 1;
    if (count < SIEGE.starve) {
      city.siege = count;
      emit(state, { type: 'siege', cityId: city.id, player, siege: count });
      if (count === 1) addLog(state, `${PLAYERS[player].name}: ${city.name} is encircled – no gold, no healing`, { by: player, at: [city] });
      continue;
    }
    delete city.siege;
    const ev = { type: 'siege', cityId: city.id, player, siege: 0 };
    if (citySize(city) > 1) {
      city.size = citySize(city) - 1;
      city.growth = 0;
      starved.push(city);
      Object.assign(ev, { starved: true, size: city.size });
      addLog(state, `${PLAYERS[player].name}: ${city.name} starves in the ring (size ${city.size})`, { by: player, at: [city] });
    }
    emit(state, ev);
  }
  return starved;
}

// ---------- city growth ----------

// City size 1..GROWTH.maxSize (a missing size counts as 1).
export function citySize(city) {
  return Number.isInteger(city.size) ? Math.min(GROWTH.maxSize, Math.max(1, city.size)) : 1;
}

// Owner's turns still needed to reach the next size (null at the largest size or for a neutral city).
// A commerce focus halts growth (null too); a granary halves the wait.
// With `state`, working farms next to the city speed it up (see FARMS).
export function growthLeft(city, state = null) {
  const size = citySize(city);
  const rate = state ? growthRate(state, city) : cityFocus(city).growth;
  if (city.owner === null || size >= GROWTH.maxSize || !rate) return null;
  return Math.max(1, Math.ceil((GROWTH.turns[size - 1] - (city.growth || 0)) / rate));
}

// An enemy unit next to the city halts its growth (a siege).
export function citySieged(state, city) {
  if (city.owner === null) return false;
  return neighbors(city.q, city.r).some((n) => {
    const u = unitAt(state, n.q, n.r);
    return u && u.owner !== city.owner;
  });
}

// Growth text for panels and tooltips.
export function growthText(state, city) {
  const size = citySize(city);
  const base = `Size ${size}/${GROWTH.maxSize}`;
  if (city.owner === null) return `${base} · neutral cities don't grow`;
  if (size >= GROWTH.maxSize) return `${base} · fully grown`;
  if (cityUnrest(city)) return `${base} · growth halted: unrest`;
  if (citySieged(state, city)) return `${base} · growth halted: enemy at the gates`;
  if (!cityFocus(city).growth) return `${base} · growth halted: ${cityFocus(city).name.toLowerCase()} focus`;
  const left = growthLeft(city, state);
  const farms = workingFarms(state, city).length;
  return `${base} · grows in ${left} turn${left === 1 ? '' : 's'}${farms ? ` (🌾 ${farms} farm${farms === 1 ? '' : 's'})` : ''}`;
}

// At the start of a player's turn their cities grow (before income, so a new size pays at once).
// Returns the cities that grew.
export function growCities(state, player) {
  if (state.winner !== null) return [];
  const grown = [];
  for (const city of state.cities.filter((c) => c.owner === player)) {
    const size = citySize(city);
    const rate = growthRate(state, city);
    if (size >= GROWTH.maxSize || !rate || citySieged(state, city) || cityUnrest(city)) continue;
    city.growth = (city.growth || 0) + rate;
    if (city.growth < GROWTH.turns[size - 1]) continue;
    city.size = size + 1;
    city.growth = 0;
    grown.push(city);
    emit(state, { type: 'grow', cityId: city.id, player, size: city.size });
    addLog(state, `${PLAYERS[player].name}: ${city.name} grew to size ${city.size}`, { by: player, at: [city] });
  }
  return grown;
}

// Resource tiles in the city's territory.
export function cityResources(state, city) {
  const terr = territoryMap(state);
  return Object.values(state.tiles).filter((t) => t.resource && terr.get(key(t.q, t.r)) === city.id);
}

// Healing per turn for a unit standing in its own city (an infirmary heals more).
export function cityHeal(city) {
  return ECONOMY.healInCity + (hasBuilding(city, 'infirmary') ? BUILDING_EFFECTS.infirmaryHeal : 0);
}

// How far a city sees (a watchtower sees farther).
export function citySight(city) {
  return VISION.city + (hasBuilding(city, 'watchtower') ? BUILDING_EFFECTS.watchtowerSight : 0);
}

// ---------- breach ----------
// `city.breach` = owner's turns until a hole a catapult knocked in the walls is mended (missing = the walls stand).

export function cityBreach(city) {
  return city.breach || 0;
}

// Do the city's walls work right now (built and not breached)?
export function wallsStand(city) {
  return hasBuilding(city, 'walls') && !cityBreach(city);
}

// Would this attack breach walls? A catapult striking a unit that stands in its own city with walls.
export function breachesWalls(state, attacker, defender) {
  if (!attacker || !defender || !UNIT_TYPES[attacker.type].siege) return false;
  const city = cityAt(state, defender.q, defender.r);
  return !!city && city.owner !== null && city.owner === defender.owner && hasBuilding(city, 'walls');
}

// Breach line for panels and tooltips ('' when the walls stand or there are none).
export function breachText(city) {
  if (!hasBuilding(city, 'walls') || !cityBreach(city)) return '';
  const n = cityBreach(city);
  return `Walls breached: no wall defense, no volley · mended in ${n} turn${n === 1 ? '' : 's'}`;
}

// At the start of a player's turn the breaches in their cities' walls shrink by one; a mended wall is
// announced. Emits a replayable 'breach' event for every change. Returns the cities whose walls were mended.
export function mendWalls(state, player) {
  if (state.winner !== null) return [];
  const mended = [];
  for (const city of state.cities.filter((c) => c.owner === player && cityBreach(c) > 0)) {
    city.breach = cityBreach(city) - 1;
    emit(state, { type: 'breach', cityId: city.id, player, breach: city.breach });
    if (city.breach > 0) continue;
    delete city.breach;
    mended.push(city);
    addLog(state, `${PLAYERS[player].name}: the walls of ${city.name} are mended`, { by: player, at: [city] });
  }
  return mended;
}

// Masons: what mending a breach in an own city's walls right now costs (gold per turn the hole would still stand).
export function wallRepairCost(city) {
  return city && hasBuilding(city, 'walls') ? cityBreach(city) * BREACH.repairGold : 0;
}

// Why the current player can't mend the walls of this city right now (null = they can).
export function wallRepairProblem(state, city) {
  if (state.winner !== null) return 'the game is over';
  if (!city || city.owner === null || city.owner !== state.current) return 'not your city';
  if (!hasBuilding(city, 'walls') || !cityBreach(city)) return 'the walls stand';
  if (cityEncircled(state, city)) return 'the city is encircled – no stone gets in';
  if (state.gold[state.current] < wallRepairCost(city)) return `${wallRepairCost(city)} gold needed`;
  return null;
}

// The current player's masons mend the breach at once: the walls defend and shoot again this very turn.
// Emits a replayable 'breach' event (breach 0). Returns true when done.
export function repairWalls(state, cityId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (wallRepairProblem(state, city) !== null) return false;
  const cost = wallRepairCost(city);
  state.gold[state.current] -= cost;
  delete city.breach;
  emit(state, { type: 'breach', cityId: city.id, player: state.current, breach: 0 });
  addLog(state, `${PLAYERS[state.current].name}: masons mended the walls of ${city.name} (${cost} gold)`, { by: state.current, at: [city] });
  return true;
}

// Garrison defense multiplier in an own city (city + walls, if any).
// A fortress focus adds its bonus (siege engines ignore both, see defenseValue).
export function cityDefenseMult(city) {
  return (1 + CITY_DEF_BONUS) * (wallsStand(city) ? 1 + BUILDING_EFFECTS.wallsDefense : 1) * (1 + cityFocus(city).defBonus);
}

// Unit cost when recruiting in the given city (barracks and the owner's faction make it cheaper).
export function unitCost(state, city, type) {
  let discount = hasBuilding(city, 'barracks') ? BUILDING_EFFECTS.barracksDiscount : 0;
  const fd = city.owner !== null ? factionOf(state, city.owner).unitDiscount : null;
  if (fd && fd[type]) discount += fd[type];
  for (const t of cityResources(state, city).filter((x) => !isPillaged(state, x))) discount += (RESOURCES[t.resource].discount || {})[type] || 0;
  return Math.max(1, UNIT_TYPES[type].cost - discount);
}

export function incomeOf(state, player) {
  const base = state.cities.filter((c) => c.owner === player).reduce((sum, c) => sum + cityIncome(c, state), 0);
  return Math.max(0, base + difficultyOf(state, player).incomeBonus);
}

// Difficulty settings for the given player (the human always has neutral values).
export function difficultyOf(state, player) {
  if (!PLAYERS[player].isAI) return DIFFICULTY.normal;
  return DIFFICULTY[state.difficulty] || DIFFICULTY.normal;
}

// City tooltip summary: income, garrison defense bonus (terrain + city) and healing.
export function cityInfo(state, city) {
  const tile = tileAt(state, city.q, city.r);
  const owner = city.owner === null ? null : { owner: city.owner };
  const defMult = (1 + (owner ? terrainDefense(state, owner, tile) : TERRAIN[tile.terrain].defBonus)) * cityDefenseMult(city);
  const garrison = city.remembered ? null : unitAt(state, city.q, city.r) || null; // remembered: see seenGarrison
  return {
    income: cityIncome(city, state),
    defensePct: Math.round((defMult - 1) * 100),
    heal: cityHeal(city),
    garrison: garrison && garrison.owner === city.owner ? garrison : null,
    size: citySize(city),
    unrest: cityUnrest(city),
    focus: focusOf(city),
  };
}

// Cost of a step from tile `from` to the neighboring tile `to` (roads are cheaper, otherwise the target tile's terrain).
// unit (optional) determines the faction – Forest Folk move through forest more cheaply.
export function stepCost(state, from, to, unit = null) {
  const a = tileAt(state, from.q, from.r);
  const b = tileAt(state, to.q, to.r);
  if (a && b && a.road && b.road) return ROAD_COST; // road across a river = bridge
  const river = riverBetween(state, from, to) ? riverCrossCost(state) : 0;
  let cost = TERRAIN[b.terrain].cost;
  if (unit && b.terrain === 'forest') {
    const fc = factionOf(state, unit.owner).forestCost;
    if (fc) cost = fc;
  }
  // a pathfinder crosses forest and hills like plains
  if (unit && hasPerk(unit, 'pathfinder') && (b.terrain === 'forest' || b.terrain === 'hills')) cost = Math.min(cost, PERKS.kinds.pathfinder.roughCost);
  return cost + river;
}

// Does a river flow between neighboring tiles a, b?
export function riverBetween(state, a, b) {
  return hasRiverEdge(state.tiles, a, b);
}

// Defense bonus for a unit attacked in melee across a river (0 if no river between them).
// A frozen river (winter) gives no defense.
export function riverDefense(state, attacker, defender) {
  if (seasonKind(state).frozen) return 0;
  return distance(attacker, defender) === 1 && riverBetween(state, attacker, defender) ? RIVER.defBonus : 0;
}

// Extra move points for crossing a river now: more in spring (thaw), nothing in winter (frozen).
export function riverCrossCost(state) {
  const k = seasonKind(state);
  return k.frozen ? 0 : RIVER.crossCost + (k.riverExtra || 0);
}

// ---------- seasons ----------
// The season follows from the round (state.turn), so nothing is stored apart from the `seasons` option.

// Season id for a round, or null when the game plays without seasons.
export function seasonAt(state, turn = state.turn) {
  if (!state.seasons) return null;
  return SEASONS.order[Math.floor((Math.max(1, turn) - 1) / SEASONS.length) % SEASONS.order.length];
}

// The current season's settings ({} without seasons, so callers can read effects safely).
export function seasonKind(state) {
  const id = seasonAt(state);
  return id ? SEASONS.kinds[id] : {};
}

// Season summary for the HUD: { id, name, icon, text, turnsLeft (rounds including this one), next } or null.
export function seasonInfo(state) {
  const id = seasonAt(state);
  if (!id) return null;
  const turnsLeft = SEASONS.length - ((state.turn - 1) % SEASONS.length);
  const next = seasonAt(state, state.turn + turnsLeft);
  return { id, ...SEASONS.kinds[id], turnsLeft, next };
}

// Did a new season start with this round? (Round 1 doesn't count – the game simply starts in spring.)
export function seasonStarted(state) {
  return state.turn > 1 && !!seasonAt(state) && seasonAt(state) !== seasonAt(state, state.turn - 1);
}

// Winter frost: does this unit freeze at the end of its owner's turn (outside own territory; a city of its own
// is territory)? Returns the HP it would lose (0 = none). A fortified unit sits in a winter camp and doesn't freeze.
export function frostLoss(state, unit) {
  const k = seasonKind(state);
  if (!k.frost || territoryOwner(state, unit.q, unit.r) === unit.owner || winterCamp(state, unit)) return 0;
  const city = cityAt(state, unit.q, unit.r);
  if (city && city.owner === unit.owner) return 0;
  return Math.max(0, Math.min(k.frost, unit.hp - SEASONS.frostMinHp));
}

// Is the unit outside its home – neither in its own territory nor in an own city?
export function outsideHome(state, unit) {
  const city = cityAt(state, unit.q, unit.r);
  return territoryOwner(state, unit.q, unit.r) !== unit.owner && !(city && city.owner === unit.owner);
}

// Is the unit in a winter camp – fortified outside its home in winter? (It doesn't freeze, but doesn't heal.)
export function winterCamp(state, unit) {
  return !!SEASONS.camp && !!unit.fortified && !!seasonKind(state).frost && outsideHome(state, unit);
}

// Would fortifying now spare the unit the frost at the end of this turn?
export function campSaves(state, unit) {
  return !!SEASONS.camp && !unit.fortified && canFortify(state, unit) && frostLoss(state, unit) > 0;
}

// Does winter keep the unit from healing (it stands outside its own territory)?
export function frostBound(state, unit) {
  return !!seasonKind(state).frost && outsideHome(state, unit);
}

// Is winter here or does it start next round? Returns 'now', 'soon' or null.
export function winterNear(state) {
  if (seasonKind(state).frost) return 'now';
  const next = seasonAt(state, state.turn + 1);
  return next && SEASONS.kinds[next].frost ? 'soon' : null;
}

// Gold an owned city gets from the autumn harvest (size 2+, calm).
export function harvestGold(state, city) {
  const k = seasonKind(state);
  if (!k.harvest || city.owner === null || citySize(city) < 2 || cityUnrest(city) > 0) return 0;
  return k.harvest;
}

// Flanking: other units of the attacker's owner next to the defender (the attacker itself never counts).
export function flankers(state, attacker, defender) {
  return state.units.filter((u) => u.owner === attacker.owner && u.id !== attacker.id && distance(u, defender) === 1);
}

// Attack bonus from flanking (0 … FLANK.perUnit × FLANK.max).
export function flankBonus(state, attacker, defender) {
  return FLANK.perUnit * Math.min(FLANK.max, flankers(state, attacker, defender).length);
}

// High ground: attack bonus for an attacker on hills against a defender below it (0 otherwise).
export function highGroundBonus(state, attacker, defender) {
  const high = (u) => { const t = tileAt(state, u.q, u.r); return !!t && HIGH_GROUND.terrain.includes(t.terrain); };
  return high(attacker) && !high(defender) ? HIGH_GROUND.atkBonus : 0;
}

// Attack range of `unit` standing at `at` (default: where it stands): its type's range, +HILLTOP.bonus for a
// shooter (base range >= HILLTOP.minRange) on hills. `unit` may be unit-like ({ type }).
export function rangeAt(state, unit, at = unit) {
  const base = UNIT_TYPES[unit.type].range;
  return base + (hilltopAt(state, unit, at) ? HILLTOP.bonus : 0);
}

// Does `unit` (by type) shoot farther from `at` (default: where it stands) thanks to the hilltop?
export function hilltopAt(state, unit, at = unit) {
  if (!unit || !UNIT_TYPES[unit.type] || UNIT_TYPES[unit.type].range < HILLTOP.minRange || !at) return false;
  const t = tileAt(state, at.q, at.r);
  return !!t && HILLTOP.terrain.includes(t.terrain);
}

// Tangled: is the unit (by type) on a tile whose terrain gives it no defense – a horseman in forest, not in a city?
// `tile` defaults to where the unit stands; a unit-like { type, owner } works for asking about another tile.
export function tangledIn(state, unit, tile) {
  if (unit && tile === undefined) tile = tileAt(state, unit.q, unit.r);
  if (!unit || !unit.type || !tile || !TANGLE.types.includes(unit.type) || !TANGLE.terrain.includes(tile.terrain)) return false;
  return !cityAt(state, tile.q, tile.r);
}

// Ambush: attack bonus for a foot soldier in forest striking an adjacent unit in the open, outside a city (0 otherwise).
export function ambushBonus(state, attacker, defender) {
  if (!AMBUSH.types.includes(attacker.type) || distance(attacker, defender) !== 1) return 0;
  const from = tileAt(state, attacker.q, attacker.r);
  const to = tileAt(state, defender.q, defender.r);
  if (!from || !to || !AMBUSH.from.includes(from.terrain) || !AMBUSH.open.includes(to.terrain)) return 0;
  return cityAt(state, defender.q, defender.r) ? 0 : AMBUSH.atkBonus;
}

// ---------- vantage points ----------
// Tiles the unit can reach this turn (not where it stands) from which it could strike a visible enemy with a
// terrain advantage: an ambush (from forest), high ground (from hills), or – for an archer or catapult – a hill
// from which it reaches an enemy beyond its usual range (hilltop reach; often out of reach of the shot back).
// `visible` is a Set of tile keys the owner sees (null = sees all). Returns
// [{ q, r, kind: 'ambush' | 'reach' | 'high', bonus, targets: [{ id, damage, kills, dies, bonus, reach, dist, counter }] }]
// with the targets hardest hit first, as the attack preview from that tile counts them (flanks included). The
// spot's kind: ambush when any target is ambushed, else reach when a target is only in range thanks to the
// hilltop (the news worth a badge: a shot from afar, often with no blow back), else high ground.
// Nothing for a unit that can't attack any more or after the game. Changes nothing.
export function vantagePoints(state, unit, visible = null) {
  if (!unit || unit.hasAttacked || unit.marched || state.winner !== null) return [];
  const enemies = state.units.filter((e) => e.owner !== unit.owner && (!visible || visible.has(key(e.q, e.r))));
  if (!enemies.length) return [];
  const spots = [];
  for (const k of reachable(state, unit).keys()) {
    const [q, r] = k.split(',').map(Number);
    if (q === unit.q && r === unit.r) continue;
    const range = rangeAt(state, unit, { q, r });
    const near = enemies.filter((e) => distance(e, { q, r }) <= range);
    if (!near.length) continue;
    const ghost = { ...unit, q, r, fortified: false };
    const view = { ...state, units: state.units.map((u) => (u.id === unit.id ? ghost : u)) };
    const up = hilltopAt(view, ghost);
    const kinds = new Set();
    let bonus = 0;
    const targets = [];
    for (const e of near) {
      const ambush = ambushBonus(view, ghost, e);
      const high = highGroundBonus(view, ghost, e);
      const dist = distance(e, ghost);
      const reach = up && dist > UNIT_TYPES[unit.type].range;
      if (!ambush && !high && !reach) continue;
      if (ambush) kinds.add('ambush');
      if (high) kinds.add('high');
      if (reach) kinds.add('reach');
      bonus = Math.max(bonus, ambush + high);
      const p = previewAttack(view, ghost, e);
      targets.push({ id: e.id, damage: p.damage, kills: p.kills, dies: p.dies, bonus: ambush + high, reach, dist, counter: p.counter });
    }
    if (!targets.length) continue;
    targets.sort((a, b) => b.damage - a.damage || a.id - b.id);
    const kind = ['ambush', 'reach', 'high'].find((x) => kinds.has(x));
    spots.push({ q, r, kind, bonus, targets });
  }
  return spots;
}

// The best vantage point for the advisor among `units` (own units, lowest id first on a tie): a spot whose strike
// on a target doesn't kill the striker and deals more than the unit could deal that target from where it stands
// (`here`, 0 when it can't strike it from there). Returns { unit, spot, target, here, gain } or null.
export function vantageTip(state, units, visible = null) {
  let best = null;
  for (const u of units) {
    if (u.movesLeft <= 0 || u.hasAttacked) continue;
    for (const spot of vantagePoints(state, u, visible)) {
      for (const t of spot.targets) {
        if (t.dies) continue;
        const e = getUnit(state, t.id);
        const here = attackTargets(state, u).includes(e) ? previewAttack(state, u, e).damage : 0;
        const gain = t.damage - here;
        if (gain > 0 && (!best || gain > best.gain)) best = { unit: u, spot, target: t, here, gain };
      }
    }
  }
  return best;
}

// The vantage point of the unit on a tile (from vantagePoints), or null.
export function vantageAt(spots, q, r) {
  return (spots || []).find((s) => s.q === q && s.r === r) || null;
}

// "🌳 Ambush from the woods: +20 % attack on the Horseman (−6 HP)" – a vantage point as one line
// ('' without one). Two or more targets: "… on 2 enemies (Horseman −6, Archer −4)". A hilltop reach spot:
// "🏹 Hilltop reach: shoots the Warrior 3 tiles away (+20 %, −3 HP, no blow back)" (the % only with high ground).
export function vantageText(state, spot) {
  if (!spot) return '';
  const info = VANTAGE.kinds[spot.kind];
  const name = (t) => { const u = state.units.find((o) => o.id === t.id); return u ? unitTitle(u) : 'enemy'; };
  const the = (t) => `${/\(/.test(name(t)) ? '' : 'the '}${name(t)}`;
  const [first] = spot.targets;
  if (spot.kind === 'reach') {
    const back = (t) => (t.counter ? `−${t.counter} back` : 'no blow back');
    const pct = (t) => (t.bonus ? `+${Math.round(t.bonus * 100)} %, ` : '');
    const what = spot.targets.length === 1
      ? `${the(first)} ${first.dist} tiles away (${pct(first)}−${first.damage} HP, ${back(first)})`
      : `${spot.targets.length} enemies (${spot.targets.map((t) => `${name(t)} −${t.damage}`).join(', ')})`;
    return `${info.icon} ${info.name}: shoots ${what}`;
  }
  const pct = `+${Math.round(spot.bonus * 100)} %`;
  const what = spot.targets.length === 1
    ? `${the(first)} (−${first.damage} HP)`
    : `${spot.targets.length} enemies (${spot.targets.map((t) => `${name(t)} −${t.damage}`).join(', ')})`;
  return `${info.icon} ${info.name}: ${pct} attack on ${what}`;
}

// Movement points the unit has spent so far this turn.
export function movesSpent(state, unit) {
  return Math.max(0, unitMove(state, unit) - unit.movesLeft);
}

// Can the unit charge (enough movement spent this turn)? Ignores the target's terrain.
export function chargeReady(state, unit) {
  return CHARGE.types.includes(unit.type) && !unit.hasAttacked && movesSpent(state, unit) >= CHARGE.minMoves;
}

// Cavalry charge: attack bonus for a horseman that moved far enough this turn (0 against a defender in forest).
export function chargeBonus(state, attacker, defender) {
  if (!chargeReady(state, attacker)) return 0;
  const t = tileAt(state, defender.q, defender.r);
  if (stockadeShelters(state, defender)) return 0; // the palisade breaks the charge
  return t && CHARGE.blockedBy.includes(t.terrain) ? 0 : CHARGE.atkBonus;
}

// Searches reachable tiles (Dijkstra). Returns costs and predecessors so a path can be built.
// Own units can be passed through but not stopped on.
function searchMoves(state, unit) {
  const result = new Map();
  const parent = new Map();
  if (unit.movesLeft <= 0) {
    // pursuit: one free step into the tile of the destroyed defender
    const p = pursuitTile(state, unit);
    if (p) { result.set(key(p.q, p.r), 0); parent.set(key(p.q, p.r), key(unit.q, unit.r)); }
    return { result, parent };
  }
  const zoc = zocTiles(state, unit.owner);
  const start = key(unit.q, unit.r);
  const best = new Map([[start, 0]]);
  const frontier = [{ q: unit.q, r: unit.r, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    // a unit that entered an enemy zone of control stops there
    if (key(cur.q, cur.r) !== start && zoc.has(key(cur.q, cur.r))) continue;
    for (const n of neighbors(cur.q, cur.r)) {
      const t = tileAt(state, n.q, n.r);
      if (!t || !TERRAIN[t.terrain].passable || cityForbidden(state, unit, n.q, n.r)) continue;
      const other = unitAt(state, n.q, n.r);
      if (other && other.owner !== unit.owner) continue;
      // entering cost-2 terrain is allowed with 1 point left if it's the first step
      let cost = cur.cost + stepCost(state, cur, n, unit);
      if (cost > unit.movesLeft) {
        if (cur.cost === 0 && unit.movesLeft > 0) cost = unit.movesLeft;
        else continue;
      }
      const k = key(n.q, n.r);
      if (best.has(k) && best.get(k) <= cost) continue;
      best.set(k, cost);
      parent.set(k, key(cur.q, cur.r));
      frontier.push({ q: n.q, r: n.r, cost });
      if (!other) result.set(k, cost);
    }
  }
  return { result, parent };
}

// Zone of control: tiles next to an enemy unit the mover can see. A unit that steps into such a tile
// must stop there (it may still attack); leaving a zone from the starting tile is free. Hidden enemies
// don't reveal themselves by stopping a unit. Returns a Set of keys (empty if the game has no ZoC).
export function zocTiles(state, player) {
  const zoc = new Set();
  if (!state.zoc) return zoc;
  const visible = state.fog ? visibleTiles(state, player) : null;
  for (const e of state.units) {
    if (e.owner === player || (visible && !visible.has(key(e.q, e.r)))) continue;
    for (const n of neighbors(e.q, e.r)) if (state.tiles[key(n.q, n.r)]) zoc.add(key(n.q, n.r));
  }
  return zoc;
}

// Tiles a unit could attack next turn: it walks with full movement, then strikes/shoots within range.
// Only tiles `know.knows` and passable ones count.
function strikeReach(state, e, know) {
  const ghost = { ...e, movesLeft: unitMove(state, e) };
  const spots = [key(e.q, e.r), ...searchMoves(state, ghost).result.keys()];
  const hit = new Set();
  for (const k of spots) {
    const [q, r] = k.split(',').map(Number);
    const range = rangeAt(state, e, { q, r });
    for (let dq = -range; dq <= range; dq++) {
      for (let dr = Math.max(-range, -dq - range); dr <= Math.min(range, -dq + range); dr++) {
        if (know.knows(q + dq, r + dr) && isPassable(state, q + dq, r + dr)) hit.add(key(q + dq, r + dr));
      }
    }
  }
  return hit;
}

// Enemy threat for the threat overlay: Map key -> number of enemy units (visible to the player) that
// could attack the tile next turn – walking with full movement, then shooting/striking within range –
// plus one for each known enemy city with walls next to it (wall volley).
// Only explored passable tiles are returned, so the overlay doesn't reveal unknown land.
// `know` ({ sees(q, r), knows(q, r) }) replaces the player's fog view – the AI passes its own knowledge.
export function threatTiles(state, player, know = null) {
  const out = new Map();
  if (!know) {
    const visible = visibleTiles(state, player);
    const explored = exploredTiles(state, player);
    know = { sees: (q, r) => visible.has(key(q, r)), knows: (q, r) => explored.has(key(q, r)) };
  }
  for (const e of state.units) {
    if (e.owner === player || !know.sees(e.q, e.r)) continue;
    for (const t of strikeReach(state, e, know)) out.set(t, (out.get(t) || 0) + 1);
  }
  // known enemy cities with walls shoot the tiles around them at the end of their owner's turn
  for (const c of state.cities) {
    if (c.owner === null || c.owner === player || !wallsStand(c) || !know.knows(c.q, c.r)) continue;
    for (const t of Object.values(state.tiles)) {
      if (distance(t, c) > VOLLEY.range || (t.q === c.q && t.r === c.r)) continue;
      if (know.knows(t.q, t.r) && isPassable(state, t.q, t.r)) out.set(key(t.q, t.r), (out.get(key(t.q, t.r)) || 0) + 1);
    }
  }
  return out;
}

// Reachable tiles: Map key -> movement cost.
export function reachable(state, unit) {
  return searchMoves(state, unit).result;
}

// Cheapest path to the target tile as an array of {q, r} from the start (inclusive) to the target.
// Returns null if the target isn't reachable this turn.
export function pathTo(state, unit, q, r) {
  const { result, parent } = searchMoves(state, unit);
  const target = key(q, r);
  if (!result.has(target)) return null;
  const path = [];
  for (let k = target; k !== undefined; k = parent.get(k)) {
    const [pq, pr] = k.split(',').map(Number);
    path.unshift({ q: pq, r: pr });
  }
  return path;
}

// ---------- multi-turn move orders ----------

// Route to a far tile for a player's unit, using only what the player knows: explored passable tiles,
// blocked by enemy units the player can see right now (own units can be walked through).
// Returns { path: [{q,r}…] from the unit to the target, turns } or null. turns = turns needed
// counting the current one (by the same rules as reachable(): a first step may use up the last points).
export function planRoute(state, unit, q, r) {
  const target = key(q, r);
  const explored = exploredTiles(state, unit.owner);
  const visible = visibleTiles(state, unit.owner);
  if (!explored.has(target) || !isPassable(state, q, r) || (unit.q === q && unit.r === r)) return null;
  if (cityForbidden(state, unit, q, r)) return null;
  const occupant = unitAt(state, q, r);
  if (occupant && (occupant.owner === unit.owner || visible.has(target))) return null;
  const path = routeSearch(state, unit, (k) => k === target, explored, visible);
  if (!path) return null;
  return { path, turns: routeTurns(state, unit, path) };
}

// Cheapest known route from the unit to the first tile for which isGoal(key) holds, by planRoute's rules
// (explored passable tiles, visible enemy units block, no foreign city a scout may not enter).
// Returns the path [{q,r}…] from the unit to that tile, or null.
function routeSearch(state, unit, isGoal, explored, visible) {
  const blocked = (tq, tr) => {
    const o = unitAt(state, tq, tr);
    return o && o.owner !== unit.owner && visible.has(key(tq, tr));
  };
  const best = new Map([[key(unit.q, unit.r), 0]]);
  const parent = new Map();
  const frontier = [{ q: unit.q, r: unit.r, cost: 0 }];
  let goal = null;
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (isGoal(key(cur.q, cur.r))) { goal = key(cur.q, cur.r); break; }
    for (const n of neighbors(cur.q, cur.r)) {
      const k = key(n.q, n.r);
      if (!explored.has(k) || !isPassable(state, n.q, n.r) || blocked(n.q, n.r) || cityForbidden(state, unit, n.q, n.r)) continue;
      const cost = cur.cost + stepCost(state, cur, n, unit);
      if (best.has(k) && best.get(k) <= cost) continue;
      best.set(k, cost);
      parent.set(k, key(cur.q, cur.r));
      frontier.push({ q: n.q, r: n.r, cost });
    }
  }
  if (goal === null) return null;
  const path = [];
  for (let k = goal; k !== undefined; k = parent.get(k)) {
    const [pq, pr] = k.split(',').map(Number);
    path.unshift({ q: pq, r: pr });
  }
  return path;
}

function routeTurns(state, unit, path) {
  const full = unitMove(state, unit);
  let left = unit.movesLeft;
  let fresh = left === full; // a first step this turn may use up the last points
  let turns = 1;
  for (let i = 1; i < path.length; i++) {
    const c = stepCost(state, path[i - 1], path[i], unit);
    if (c > left && !(fresh && left > 0)) {
      turns++;
      left = full;
    }
    left = Math.max(0, left - c);
    fresh = false;
  }
  return turns;
}

// Gives a unit a move order and starts walking right away. Returns the result of followOrder.
export function setOrder(state, unitId, q, r) {
  const unit = getUnit(state, unitId);
  if (!unit || unit.owner !== state.current || state.winner !== null || !planRoute(state, unit, q, r)) return null;
  delete unit.fortified;
  delete unit.sentry;
  unit.goto = { q, r };
  return followOrder(state, unit);
}

// ---------- dig in ----------
// A unit that already moved or attacked this turn can't fortify, but it can be told to dig in where it
// stands: unit.sentry = 'dig'. Like a watch it is skipped by Tab and any action cancels it; at the start of
// its owner's next turn it fortifies (checkSentries) – also with an enemy in sight, that is what it is for.
// A plain move order can carry the same wish for its end: unit.goto.hold = true ("dig in on arrival").

// Why the unit can't be told to dig in next turn, or '' when it can. A unit that can fortify now should.
export function digInProblem(state, unit) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return 'not now';
  if (unit.fortified) return 'already fortified';
  if (unit.sentry === 'dig') return 'already digging in';
  if (unit.overwatch) return 'it is taking aim';
  if (!unit.moved && !unit.hasAttacked) return 'it can fortify right now';
  return '';
}

export const canDigIn = (state, unit) => digInProblem(state, unit) === '';

// Tells the unit to fortify at the start of the next turn. Cancels move and explore orders. Returns true/false.
export function digIn(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canDigIn(state, unit)) return false;
  delete unit.goto;
  delete unit.explore;
  unit.sentry = 'dig';
  return true;
}

// Is the move order a plain march (not a patrol, follow or healing trip)? Only those can dig in on arrival.
export function plainMarch(unit) {
  const g = unit && unit.goto;
  return !!g && g.patrol === undefined && g.follow === undefined && g.heal === undefined;
}

// Turns "dig in on arrival" on or off for the unit's plain move order. Returns true when changed.
export function setHold(state, unitId, on) {
  const unit = getUnit(state, unitId);
  if (!unit || unit.owner !== state.current || state.winner !== null || !plainMarch(unit)) return false;
  if (!!unit.goto.hold === !!on) return false;
  if (on) unit.goto.hold = true;
  else delete unit.goto.hold;
  return true;
}

export function cancelOrder(state, unitId) {
  const unit = getUnit(state, unitId);
  if (unit) { delete unit.goto; delete unit.explore; delete unit.sentry; delete unit.skip; }
}

// Visible enemy units within `radius` of the unit (used to interrupt move orders).
function enemyInSight(state, unit, radius = EXPLORE.enemyRadius) {
  const visible = visibleTiles(state, unit.owner);
  return state.units.some((u) => u.owner !== unit.owner && distance(u, unit) <= radius && visible.has(key(u.q, u.r)));
}

// One turn of walking along a move order: goes to the farthest tile on the route reachable this turn.
// Result: 'arrived' | 'moved' | 'blocked' (no way – order cancelled) | 'interrupted' (enemy in sight –
// order cancelled so the player decides) | 'idle' (no moves left).
export function followOrder(state, unit) {
  let goal = unit.goto;
  if (!goal) return 'idle';
  if (goal.follow !== undefined) return followLeader(state, unit);
  if (goal.heal !== undefined && !healCityOk(state, unit, goal)) { delete unit.goto; return 'cityLost'; }
  if (unit.movesLeft <= 0) return 'idle';
  if (goal.patrol) {
    // a patrol whose end post is taken by another own unit turns round instead of giving up
    const there = unitAt(state, goal.q, goal.r);
    if (there && there.id !== unit.id && there.owner === unit.owner) goal = turnPatrol(unit);
  }
  const route = planRoute(state, unit, goal.q, goal.r);
  if (!route) { delete unit.goto; return 'blocked'; }
  const reach = reachable(state, unit);
  let stop = null;
  for (let i = route.path.length - 1; i > 0; i--) {
    const p = route.path[i];
    if (reach.has(key(p.q, p.r))) { stop = p; break; }
  }
  if (!stop) { delete unit.goto; return 'blocked'; }
  moveUnit(state, unit.id, stop.q, stop.r);
  const u = getUnit(state, unit.id);
  if (!u) return 'blocked';
  if (u.q === goal.q && u.r === goal.r && !goal.patrol) {
    // a healing trip ends in a rest until healed
    if (goal.heal !== undefined && u.hp < UNIT_TYPES[u.type].hp) { u.sentry = 'heal'; return 'resting'; }
    // a march with "dig in on arrival" fortifies there at the start of the next turn (it moved this one)
    if (goal.hold) { u.sentry = 'dig'; return 'holding'; }
    return 'arrived';
  }
  if (enemyInSight(state, u)) return 'interrupted';
  u.goto = goal;
  if (u.q === goal.q && u.r === goal.r) { turnPatrol(u); return 'turned'; }
  return 'moved';
}

// ---------- patrol ----------
// A patrol is a looping move order: unit.goto = { q, r, patrol: { q, r } } – the unit walks to (q, r)
// like on any move order, and at that end it turns round towards the other end (`patrol`), for ever.
// Like other orders it walks only over land the player knows, stops (and the patrol ends) when an enemy
// comes in sight, and any manual action cancels it. Tab and the end-turn reminder skip a patrolling unit.

// Swaps the ends of the unit's patrol; returns the new goal.
function turnPatrol(unit) {
  const g = unit.goto;
  unit.goto = { q: g.patrol.q, r: g.patrol.r, patrol: { q: g.q, r: g.r } };
  return unit.goto;
}

// Is the unit on patrol?
export function onPatrol(unit) {
  return !!(unit && unit.goto && unit.goto.patrol);
}

// Why the unit can't patrol between where it stands and (q, r), or '' when it can. The far end must be
// a known tile a move order could reach, not a foreign city (a patrol never captures) and at least
// PATROL.minDistance tiles away.
export function patrolProblem(state, unit, q, r) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return 'not now';
  if (!state.tiles[key(q, r)]) return 'off the map';
  if (distance(unit, { q, r }) < PATROL.minDistance) return `the other end must be at least ${PATROL.minDistance} tiles away`;
  const city = cityAt(state, q, r);
  if (city && city.owner !== unit.owner && exploredTiles(state, unit.owner).has(key(q, r))) return 'a patrol doesn\'t enter foreign cities';
  if (!planRoute(state, unit, q, r)) return 'no known way there';
  return '';
}

// Sends the unit patrolling between where it stands and (q, r) and starts walking right away.
// Returns the result of followOrder, or null when it can't.
export function setPatrol(state, unitId, q, r) {
  const unit = getUnit(state, unitId);
  if (patrolProblem(state, unit, q, r)) return null;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.explore;
  unit.goto = { q, r, patrol: { q: unit.q, r: unit.r } };
  return followOrder(state, unit);
}

// ---------- follow ----------
// A follow order is a move order that chases another own unit: unit.goto = { q, r, follow: leaderId },
// where (q, r) is where the leader stood when the follower last looked. Being a move order, every manual
// action that cancels one cancels this too. The follower walks (over known land, never into a foreign
// city) to the cheapest free tile next to its leader: right after the leader moves (moveFollowers) and at
// the start of each turn after the other orders. An enemy in sight at the start of a turn ends it, like
// any order; so does the leader's death.

// Id of the unit this one follows, or null.
export function followingId(unit) {
  return unit && unit.goto && unit.goto.follow !== undefined ? unit.goto.follow : null;
}

// Own units following the given one, by id.
export function followersOf(state, leader) {
  if (!leader) return [];
  return state.units.filter((u) => followingId(u) === leader.id).sort((a, b) => a.id - b.id);
}

// The tile next to the leader the follower should head for: { q, r, path } with the cheapest known route,
// its own tile ({ q, r, path: null }) when it already stands next to the leader, or null when none.
export function escortSpot(state, unit, leader) {
  if (distance(unit, leader) <= 1) return { q: unit.q, r: unit.r, path: null };
  let best = null;
  for (const n of neighbors(leader.q, leader.r)) {
    if (!state.tiles[key(n.q, n.r)] || unitAt(state, n.q, n.r)) continue;
    const city = cityAt(state, n.q, n.r);
    if (city && city.owner !== unit.owner) continue; // following never captures
    const route = planRoute(state, unit, n.q, n.r);
    if (!route) continue;
    const cost = route.path.slice(1).reduce((sum, p, i) => sum + stepCost(state, route.path[i], p, unit), 0);
    if (!best || cost < best.cost || (cost === best.cost && (n.q - best.q || n.r - best.r) < 0)) best = { q: n.q, r: n.r, path: route.path, cost };
  }
  return best && { q: best.q, r: best.r, path: best.path };
}

// Why the unit can't follow `leader`, or '' when it can.
export function followProblem(state, unit, leader) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return 'not now';
  if (!leader || leader.owner !== unit.owner) return 'pick a unit of yours to follow';
  if (leader.id === unit.id) return 'a unit can\'t follow itself';
  if (followingId(leader) !== null) return 'that unit follows another one itself';
  if (followersOf(state, unit).length) return 'other units follow this one – it leads its column';
  if (followersOf(state, leader).length >= FOLLOW.maxFollowers) return `a unit can lead at most ${FOLLOW.maxFollowers} followers`;
  if (!escortSpot(state, unit, leader)) return 'no known way to a free tile next to it';
  return '';
}

// Orders the unit to follow `leaderId` and catches up at once. Returns the result of followLeader,
// or null when it can't.
export function setFollow(state, unitId, leaderId) {
  const unit = getUnit(state, unitId);
  const leader = getUnit(state, leaderId);
  if (followProblem(state, unit, leader)) return null;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.explore;
  unit.goto = { q: leader.q, r: leader.r, follow: leader.id };
  return followLeader(state, unit);
}

// One catch-up of a follower. Result: 'with' (already next to the leader), 'moved' (walked towards it),
// 'idle' (no moves left), 'lost' (the leader is gone – order ended), 'blocked' (no way – order ended).
export function followLeader(state, unit) {
  const goal = unit.goto;
  const leader = getUnit(state, goal.follow);
  if (!leader || leader.owner !== unit.owner) { delete unit.goto; return 'lost'; }
  const order = { q: leader.q, r: leader.r, follow: leader.id };
  unit.goto = order;
  const spot = escortSpot(state, unit, leader);
  if (spot && !spot.path) return 'with';
  if (unit.movesLeft <= 0) return 'idle';
  if (!spot) { delete unit.goto; return 'blocked'; }
  const reach = reachable(state, unit);
  let stop = null;
  for (let i = spot.path.length - 1; i > 0; i--) {
    const p = spot.path[i];
    const city = cityAt(state, p.q, p.r);
    if (reach.has(key(p.q, p.r)) && !(city && city.owner !== unit.owner)) { stop = p; break; }
  }
  if (!stop) return 'idle'; // nothing in reach this turn (e.g. held by a zone of control) – try again later
  moveUnit(state, unit.id, stop.q, stop.r);
  const u = getUnit(state, unit.id);
  if (!u) return 'lost';
  const last = state.events[state.events.length - 1];
  if (last && last.type === 'move' && last.unitId === u.id) last.follow = leader.id; // undo knows it rode along
  u.goto = order; // moveUnit cancels orders
  return 'moved';
}

// After the leader moved during its owner's turn: its followers with moves left catch up.
// Returns [{ unitId, result }].
export function moveFollowers(state, leaderId) {
  const leader = getUnit(state, leaderId);
  if (!leader || leader.owner !== state.current || state.winner !== null) return [];
  return followersOf(state, leader).map((u) => ({ unitId: u.id, result: followLeader(state, u) }));
}

// ---------- go heal ----------
// A healing trip is a move order to an own city: unit.goto = { q, r, heal: cityId }. The unit marches like on
// any move order (stops when an enemy comes in sight, any manual action cancels it) and on arrival it rests
// until healed (sentry 'heal'). The trip ends when the city is no longer the unit's owner's.

// Id of the city the unit is marching to heal in, or null.
export function healTripOf(unit) {
  return unit && unit.goto && unit.goto.heal !== undefined ? unit.goto.heal : null;
}

// Is the trip's city still a place to heal for the unit (an own city on the goal tile)?
function healCityOk(state, unit, goal) {
  const city = cityAt(state, goal.q, goal.r);
  return !!city && city.id === goal.heal && city.owner === unit.owner;
}

// The best own city for a wounded unit to march to and rest in: the one where it gets back to full HP
// soonest, counting the turns of marching (no healing on the way – it moves) and then the turns of rest
// there (a city heals even on the turn of arrival; seasons and encirclement counted by the healing
// forecast). Only cities the unit can reach within HEAL_TRIP.maxTravel turns by a known route, and only
// when the trip beats resting where it stands. Ties: fewer turns of marching, then the lower city id.
// Returns { cityId, q, r, travel, rest, total, stay } (stay = turns to full HP if it stays, null = not soon)
// or null. Pure.
export function healTrip(state, unit) {
  if (!unit || state.winner !== null || unit.owner !== state.current || unit.overwatch) return null;
  const max = UNIT_TYPES[unit.type].hp;
  if (unit.hp >= max || healTripOf(unit) !== null) return null;
  const never = (t) => (t === null ? Infinity : t);
  const stay = healForecast(state, unit, HEAL_TRIP.limit).turns;
  let best = null;
  for (const city of state.cities) {
    if (city.owner !== unit.owner || (city.q === unit.q && city.r === unit.r)) continue;
    const route = planRoute(state, unit, city.q, city.r);
    if (!route || route.turns > HEAL_TRIP.maxTravel) continue;
    // the unit in the city on the turn it arrives (round counted), having moved
    const u = { ...unit, q: city.q, r: city.r, moved: true, fortified: false };
    const view = { ...state, turn: state.turn + route.turns - 1, units: state.units.map((x) => (x.id === unit.id ? u : x)) };
    const rest = healForecast(view, u, HEAL_TRIP.limit).turns;
    if (rest === null) continue;
    const total = route.turns - 1 + rest;
    if (!best || total < best.total || (total === best.total && route.turns < best.travel)) {
      best = { cityId: city.id, q: city.q, r: city.r, travel: route.turns, rest, total, stay };
    }
  }
  return best && best.total < never(stay) ? best : null;
}

// Sends the unit on its best healing trip (healTrip) and starts walking right away. Returns the result of
// followOrder ('resting' when it got there this turn), or null when there is no trip worth making.
export function goHeal(state, unitId) {
  const unit = getUnit(state, unitId);
  const trip = healTrip(state, unit);
  if (!trip) return null;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.explore;
  unit.goto = { q: trip.q, r: trip.r, heal: trip.cityId };
  return followOrder(state, unit);
}

// "whole in 4 turns in Brookby (9 turns if it rests here)" – the gain of a healing trip for the button ('' for none).
export function healTripText(state, trip) {
  if (!trip) return '';
  const city = state.cities.find((c) => c.id === trip.cityId);
  const turns = (t) => `${t} turn${t === 1 ? '' : 's'}`;
  const here = trip.stay === null ? 'not soon if it rests here' : `${turns(trip.stay)} if it rests here`;
  return `whole in ${turns(trip.total)} in ${city.name} (${here})`;
}

// At the start of a player's turn: units on watch wake up when needed ('alert' / 'healed', see
// checkSentries), then units with orders walk on. An enemy already in sight stops the order before
// moving. Returns [{ unitId, result }].
export function runOrders(state, player) {
  const out = checkSentries(state, player);
  // followers go last, so they catch up with where their leaders' own orders took them
  const ordered = state.units.filter((u) => u.owner === player && (u.goto || u.explore))
    .sort((a, b) => (followingId(a) !== null) - (followingId(b) !== null));
  for (const unit of ordered) {
    if (state.winner !== null) break;
    if (!getUnit(state, unit.id) || !(unit.goto || unit.explore)) continue;
    const patrol = onPatrol(unit) ? { patrol: true } : followingId(unit) !== null ? { follow: true } : healTripOf(unit) !== null ? { heal: true } : {};
    if (enemyInSight(state, unit)) {
      delete unit.goto;
      delete unit.explore;
      out.push({ unitId: unit.id, result: 'interrupted', ...patrol });
      continue;
    }
    out.push({ unitId: unit.id, result: unit.explore ? followExplore(state, unit) : followOrder(state, unit), ...patrol });
  }
  return out;
}

// ---------- auto-explore ----------
// unit.explore = true: at the start of each turn (and right when given) the unit walks towards the best
// tile to look from. Only what the player knows is used (explored tiles, visible enemies), foreign
// cities are never entered, so exploring can't capture anything or bump into a known enemy.

// Unexplored tiles the unit would see standing on (q, r).
function unexploredInSight(state, unit, q, r, explored) {
  const tile = tileAt(state, q, r);
  const radius = UNIT_TYPES[unit.type].sight + (tile.terrain === 'hills' ? VISION.hillsBonus : 0);
  let n = 0;
  for (let dq = -radius; dq <= radius; dq++) {
    for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
      const k = key(q + dq, r + dr);
      if (state.tiles[k] && !explored.has(k)) n++;
    }
  }
  return n;
}

// The best tile to explore from: { q, r, gain, cost, path } or null when there is nothing left the unit
// can reach. gain = unexplored tiles in sight from there (+ EXPLORE.ruinBonus for a believed ruin),
// cost = movement points; the score gain / (1 + cost / move) prefers near and rich tiles. Deterministic.
export function exploreTarget(state, unit) {
  if (!state.fog || state.winner !== null) return null;
  const explored = exploredTiles(state, unit.owner);
  const visible = visibleTiles(state, unit.owner);
  const move = Math.max(1, unitMove(state, unit));
  const start = key(unit.q, unit.r);
  const best = new Map([[start, 0]]);
  const parent = new Map();
  const frontier = [{ q: unit.q, r: unit.r, cost: 0 }];
  const done = new Set();
  let pick = null;
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const ck = key(cur.q, cur.r);
    if (done.has(ck)) continue;
    done.add(ck);
    const occupied = unitAt(state, cur.q, cur.r);
    if (ck !== start && !occupied) {
      let gain = unexploredInSight(state, unit, cur.q, cur.r, explored);
      if (ruinBelieved(state, cur.q, cur.r, unit.owner)) gain += EXPLORE.ruinBonus;
      if (gain > 0) {
        const score = gain / (1 + cur.cost / move);
        if (!pick || score > pick.score + 1e-9) pick = { q: cur.q, r: cur.r, gain, cost: cur.cost, score };
      }
    }
    for (const n of neighbors(cur.q, cur.r)) {
      const k = key(n.q, n.r);
      if (!explored.has(k) || !isPassable(state, n.q, n.r)) continue;
      const city = cityAt(state, n.q, n.r);
      if (city && city.owner !== unit.owner) continue;
      const other = unitAt(state, n.q, n.r);
      if (other && other.owner !== unit.owner && visible.has(k)) continue;
      const cost = cur.cost + stepCost(state, cur, n, unit);
      if (best.has(k) && best.get(k) <= cost) continue;
      best.set(k, cost);
      parent.set(k, ck);
      frontier.push({ q: n.q, r: n.r, cost });
    }
  }
  if (!pick) return null;
  const path = [];
  for (let k = key(pick.q, pick.r); k !== undefined; k = parent.get(k)) {
    const [pq, pr] = k.split(',').map(Number);
    path.unshift({ q: pq, r: pr });
  }
  return { q: pick.q, r: pick.r, gain: pick.gain, cost: pick.cost, path };
}

// Can the unit be sent exploring now? Own unit of the current player, with moves, and something to find.
export function canExplore(state, unit) {
  return !!unit && unit.owner === state.current && state.winner === null && state.fog
    && !unit.explore && unit.movesLeft > 0 && !!exploreTarget(state, unit);
}

// Sends the unit exploring and starts walking right away. Returns the result of followExplore or null.
export function setExplore(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canExplore(state, unit)) return null;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.goto;
  unit.explore = true;
  return followExplore(state, unit);
}

// One turn of exploring: up to EXPLORE.legsPerTurn legs, each walking as far as it can towards the
// current best tile (re-picked after every leg, because the view changes).
// Result: 'moved' | 'done' (nothing left to explore – order ends) | 'interrupted' (enemy in sight –
// order ends) | 'idle' (no moves left).
export function followExplore(state, unit) {
  if (!unit.explore) return 'idle';
  if (unit.movesLeft <= 0) return 'idle';
  let moved = false;
  for (let leg = 0; leg < EXPLORE.legsPerTurn && unit.movesLeft > 0; leg++) {
    const target = exploreTarget(state, unit);
    if (!target) { delete unit.explore; return 'done'; }
    const reach = reachable(state, unit);
    let stop = null;
    for (let i = target.path.length - 1; i > 0; i--) {
      const p = target.path[i];
      if (reach.has(key(p.q, p.r))) { stop = p; break; }
    }
    if (!stop) {
      // no tile of the route can be reached this turn (e.g. an own unit stands on the first step and
      // the next one is too expensive): get as close to the target as possible instead
      let bestD = distance(unit, target);
      for (const [k, cost] of reach) {
        const [q, r] = k.split(',').map(Number);
        const city = cityAt(state, q, r);
        if (city && city.owner !== unit.owner) continue;
        const d = distance({ q, r }, target);
        if (d < bestD || (stop && d === bestD && cost < stop.cost)) { bestD = d; stop = { q, r, cost }; }
      }
    }
    if (!stop) break; // the way is blocked this turn – try again next turn
    moveUnit(state, unit.id, stop.q, stop.r);
    unit.explore = true; // moveUnit cancels orders
    moved = true;
    if (enemyInSight(state, unit)) { delete unit.explore; return 'interrupted'; }
  }
  if (!exploreTarget(state, unit)) { delete unit.explore; return 'done'; }
  return moved ? 'moved' : 'idle';
}

// Own units that can still move or attack, sorted by id. Fortified units and units on watch are left
// alone (like sleeping units); they can still be selected by clicking. Used by Tab and by the end-turn reminder.
export function activeUnits(state, player) {
  const canAct = (u) => !u.fortified && !u.sentry && !u.skip && !onPatrol(u) && followingId(u) === null && (u.movesLeft > 0 || attackTargets(state, u).length > 0);
  return state.units.filter((u) => u.owner === player && canAct(u)).sort((a, b) => a.id - b.id);
}

// The next own unit that can still move or attack (Tab), or with dir -1 the previous one (Shift + Tab).
// Cycles by id after (before) unit afterId, wrapping around; with afterId null Tab starts at the lowest id
// and Shift + Tab at the highest. afterId need not be an active unit (a unit that just finished counts by
// its id, so Shift + Tab goes to the one before it). Returns null if no unit can act.
export function nextActiveUnit(state, player, afterId = null, dir = 1) {
  const mine = activeUnits(state, player);
  if (!mine.length) return null;
  if (dir < 0) {
    const before = mine.filter((u) => afterId === null || u.id < afterId);
    return before.length ? before[before.length - 1] : mine[mine.length - 1];
  }
  return mine.find((u) => afterId === null || u.id > afterId) || mine[0];
}

// ---------- army overview ----------
// Order of the statuses in the army list: units that still need orders come first.
export const ARMY_STATUS = {
  ready:     { order: 0, label: 'ready' },
  marching:  { order: 1, label: 'marching' },
  fortified: { order: 2, label: 'fortified' },
  patrol:    { order: 3, label: 'on patrol' },
  follow:    { order: 4, label: 'following' },
  sentry:    { order: 5, label: 'on watch' },
  skipped:   { order: 6, label: 'skipped' },
  done:      { order: 7, label: 'done' },
};

// What a unit is doing this turn: ready (can still move or attack), marching (has a move order and no
// moves left), fortified, on watch (sentry), or done.
export function unitStatus(state, unit) {
  if (unit.fortified) return 'fortified';
  if (unit.sentry) return 'sentry';
  if (onPatrol(unit)) return 'patrol';
  if (followingId(unit) !== null) return 'follow';
  if (unit.movesLeft > 0 || attackTargets(state, unit).length > 0) return unit.skip ? 'skipped' : 'ready'; // same rule as activeUnits / Tab
  return unit.goto || unit.explore ? 'marching' : 'done';
}

// Where a unit stands, in words for the army list: "in Oakford" or "2 tiles from Oakford". Only cities
// the player has explored are named (an own city is always explored), so nothing leaks through the fog.
export function unitWhere(state, unit, explored = exploredTiles(state, unit.owner)) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.cities) {
    if (!explored.has(key(c.q, c.r))) continue;
    const d = distance(unit, c);
    // ties: prefer an own city, then the lower id (stable)
    if (d < bestD || (d === bestD && c.owner === unit.owner && best.owner !== unit.owner)) { best = c; bestD = d; }
  }
  if (!best) return 'far from any city';
  if (bestD === 0) return `in ${best.name}`;
  return `${bestD} tile${bestD === 1 ? '' : 's'} from ${best.name}`;
}

// The player's units for the army list: [{ id, type, name, symbol, hp, maxHp, rank, status, where }],
// units that still need orders first, then marching, fortified and done; by id inside a group.
// counts = number of units per status.
export function armyOverview(state, player) {
  const explored = exploredTiles(state, player);
  const rows = state.units.filter((u) => u.owner === player).map((u) => {
    const t = UNIT_TYPES[u.type];
    return {
      id: u.id, type: u.type, name: t.name, hero: u.name || null, kills: u.kills || 0, symbol: t.symbol, hp: u.hp, maxHp: t.hp,
      rank: rankOf(u), status: unitStatus(state, u), where: unitWhere(state, u, explored),
      // own turns of rest where it stands until full HP (0 = healthy, null = not within the forecast's look-ahead)
      healIn: u.hp < t.hp ? healForecast(state, u).turns : 0,
    };
  });
  rows.sort((a, b) => ARMY_STATUS[a.status].order - ARMY_STATUS[b.status].order || a.id - b.id);
  const counts = Object.fromEntries(Object.keys(ARMY_STATUS).map((s) => [s, rows.filter((r) => r.status === s).length]));
  // wounded units and the turns of rest the slowest of them still needs (null when one of them won't heal soon)
  const hurt = rows.filter((r) => r.hp < r.maxHp);
  const recovery = { wounded: hurt.length, longest: hurt.some((r) => r.healIn === null) ? null : Math.max(0, ...hurt.map((r) => r.healIn)) };
  return { rows, counts, recovery };
}

// Can the move be undone? before/after = state before and after the action of player `viewer`, events = what it caused.
// Only a plain move that revealed nothing new can be undone: no capture or promotion,
// no newly explored tile, and no foreign unit or foreign city on newly visible tiles.
export function isUndoableMove(before, after, events, viewer) {
  if (after.winner !== null || before.current !== viewer || after.current !== viewer) return false;
  // a single move, or the two moves of a swap
  // (followers that rode along after the move don't stop an undo: it puts them back too)
  const own = events.filter((e) => !(e.type === 'move' && e.follow !== undefined));
  const isSwap = own.length === 2 && own.every((e) => e.type === 'move' && e.swap !== undefined);
  if (!isSwap && (own.length !== 1 || own[0].type !== 'move')) return false;
  if (exploredTiles(after, viewer).size !== exploredTiles(before, viewer).size) return false;
  const wasVisible = visibleTiles(before, viewer);
  for (const k of visibleTiles(after, viewer)) {
    if (wasVisible.has(k)) continue;
    const t = after.tiles[k];
    const u = unitAt(after, t.q, t.r);
    const c = cityAt(after, t.q, t.r);
    if ((u && u.owner !== viewer) || (c && c.owner !== viewer)) return false;
  }
  return true;
}

// ---------- skip for this turn ----------
// unit.skip = true: the player leaves the unit be for the rest of this turn – Tab, Shift + Tab, the end-turn
// reminder and the army's "ready" count pass it by, unlike sentry it wakes by itself when the turn ends
// (closeTurn clears it). It keeps its moves and can still be clicked and moved; moving it clears the skip.

// Can the unit be skipped? An own unit of the current player that could still act and isn't left alone already.
export function canSkip(state, unit) {
  return !!unit && unit.owner === state.current && state.winner === null && !unit.skip
    && activeUnits(state, unit.owner).some((u) => u.id === unit.id);
}

// Skips the unit for this turn, or – when it is skipped already – takes it back (a key toggles).
// Returns 'skipped' | 'unskipped' | null.
export function skipUnit(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!unit || unit.owner !== state.current || state.winner !== null) return null;
  if (unit.skip) { delete unit.skip; return 'unskipped'; }
  if (!canSkip(state, unit)) return null;
  unit.skip = true;
  return 'skipped';
}

// ---------- sentry ----------
// unit.sentry = 'watch' | 'heal': the unit stays where it is and is skipped by Tab, the end-turn reminder
// and the "ready" count, until an enemy shows up near it ('heal' also ends when it is fully healed). It
// keeps its moves, so it can still be clicked and given orders; any action wakes it.

// Panel line for a unit on watch, by mode.
export const SENTRY_TEXT = {
  watch: `👁 On watch – Tab skips it until an enemy comes within ${SENTRY.radius} tiles`,
  heal: `👁 Resting until healed – or until an enemy comes within ${SENTRY.radius} tiles`,
  dig: `⛨ Digging in – fortifies here at the start of your next turn (+${Math.round(FORTIFY.defBonus * 100)} % defense)`,
};

// Can the unit go on watch? An own unit of the current player that isn't fortified, aiming or on watch already.
export function canSentry(state, unit) {
  return !!unit && unit.owner === state.current && state.winner === null && !unit.fortified && !unit.sentry && !unit.overwatch;
}

// Puts the unit on watch. A wounded unit rests until healed ('heal'), a healthy one just keeps watch.
// Cancels a move or explore order. Returns the mode or null.
export function sentry(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canSentry(state, unit)) return null;
  delete unit.goto;
  delete unit.explore;
  unit.sentry = unit.hp < UNIT_TYPES[unit.type].hp ? 'heal' : 'watch';
  return unit.sentry;
}

// Start of the player's turn: wakes units on watch. An enemy in sight within SENTRY.radius → 'alert';
// an own beacon whose fire sees the unit spots an enemy (beaconAlarms) → 'beacon' (+ cityId of the beacon's land);
// a resting unit back at full HP → 'healed'. Returns [{ unitId, result }] for the banner.
export function checkSentries(state, player) {
  const out = [];
  let alarms = null; // computed only when someone is on watch
  for (const unit of state.units.filter((u) => u.owner === player && u.sentry)) {
    if (unit.sentry === 'dig') {
      // digging in: fortify now, whatever is in sight
      delete unit.sentry;
      if (fortify(state, unit.id)) out.push({ unitId: unit.id, result: 'dugIn' });
      continue;
    }
    alarms ??= beaconAlarms(state, player);
    const alarm = alarmNear(state, alarms, unit);
    if (enemyInSight(state, unit, SENTRY.radius)) {
      delete unit.sentry;
      out.push({ unitId: unit.id, result: 'alert' });
    } else if (alarm) {
      // a beacon whose fire sees the unit spotted an enemy: the watch is called to arms
      delete unit.sentry;
      out.push({ unitId: unit.id, result: 'beacon', cityId: alarm.cityId });
    } else if (unit.sentry === 'heal' && unit.hp >= UNIT_TYPES[unit.type].hp) {
      delete unit.sentry;
      out.push({ unitId: unit.id, result: 'healed' });
    }
  }
  return out;
}

// ---------- orders overview ----------
// Every standing order of a player's units at a glance (the orders overlay). Pure.
// Returns [{ unitId, kind, path, turns, hold, post, leaderId, cityId }] by unit id, where kind is
// 'march' | 'patrol' | 'heal' | 'follow' | 'explore' | 'dig' | 'watch' | 'rest'.
// path: the known route to the order's target ([{q,r}…] from the unit, or null when there is none right now);
// a follow order's path is the link from the follower to its leader. post: a patrol's other end.
export function standingOrders(state, player) {
  const out = [];
  for (const unit of [...state.units].sort((a, b) => a.id - b.id)) {
    if (unit.owner !== player) continue;
    const row = { unitId: unit.id, path: null, turns: null };
    if (unit.goto) {
      const leaderId = followingId(unit);
      if (leaderId !== null) {
        const leader = getUnit(state, leaderId);
        Object.assign(row, { kind: 'follow', leaderId });
        if (leader) row.path = [{ q: unit.q, r: unit.r }, { q: leader.q, r: leader.r }];
      } else {
        const route = planRoute(state, unit, unit.goto.q, unit.goto.r);
        if (route) Object.assign(row, { path: route.path, turns: route.turns });
        if (onPatrol(unit)) Object.assign(row, { kind: 'patrol', post: { q: unit.goto.patrol.q, r: unit.goto.patrol.r } });
        else if (healTripOf(unit) !== null) Object.assign(row, { kind: 'heal', cityId: healTripOf(unit) });
        else Object.assign(row, { kind: 'march', hold: !!unit.goto.hold });
      }
    } else if (unit.explore) row.kind = 'explore';
    else if (unit.sentry === 'dig') row.kind = 'dig';
    else if (unit.sentry === 'heal') row.kind = 'rest';
    else if (unit.sentry) row.kind = 'watch';
    else continue;
    out.push(row);
  }
  return out;
}

const ORDER_WORDS = {
  march: 'marching', patrol: 'on patrol', heal: 'going to heal', follow: 'following', explore: 'exploring',
  dig: 'digging in', watch: 'on watch', rest: 'resting',
};

// One line for the overlay button: "3 marching · 1 on patrol" (kinds in ORDER_WORDS order), or 'no standing orders'.
export function ordersText(orders) {
  const parts = Object.keys(ORDER_WORDS)
    .map((k) => [k, orders.filter((o) => o.kind === k).length])
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${ORDER_WORDS[k]}`);
  return parts.length ? parts.join(' · ') : 'no standing orders';
}

// ---------- forced march ----------

// Why the unit can't force-march now (a short reason), or null if it can.
export function forcedMarchProblem(state, unit) {
  if (!unit) return 'no unit';
  if (state.winner !== null) return 'the game is over';
  if (unit.owner !== state.current) return 'not your turn';
  if (unit.marched) return 'already on a forced march';
  if (unit.moved || unit.hasAttacked || unit.movesLeft < unitMove(state, unit)) return 'it has already acted this turn';
  if (unit.hp <= FORCED_MARCH.hpCost) return 'too weak to march';
  return null;
}

export const canForceMarch = (state, unit) => forcedMarchProblem(state, unit) === null;

// Forced march: +FORCED_MARCH.bonus move points now for FORCED_MARCH.hpCost HP; the unit can't attack this turn
// and won't heal at its end (it counts as moved). Leaves fortify, watch, move orders and exploring.
// Emits a replayable 'march' event.
export function forceMarch(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canForceMarch(state, unit)) return false;
  unit.marched = true;
  unit.moved = true;
  unit.hp -= FORCED_MARCH.hpCost;
  unit.movesLeft += FORCED_MARCH.bonus;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.goto;
  delete unit.explore;
  emit(state, { type: 'march', unitId: unit.id, q: unit.q, r: unit.r, hp: unit.hp, hpCost: FORCED_MARCH.hpCost, movesLeft: unit.movesLeft });
  return true;
}

// Tiles the unit could reach with a forced march (Map key -> cost), without changing anything.
// Empty if it can't march.
export function marchReach(state, unit) {
  if (!canForceMarch(state, unit)) return new Map();
  return searchMoves(state, { ...unit, movesLeft: unit.movesLeft + FORCED_MARCH.bonus }).result;
}

// Can the unit fortify now? Only an own unit of the current player that hasn't moved or attacked this turn.
export function canFortify(state, unit) {
  return !!unit && unit.owner === state.current && state.winner === null
    && !unit.fortified && !unit.moved && !unit.hasAttacked;
}

// Fortifies the unit: it ends its turn and gets +FORTIFY.defBonus defense until it moves or attacks.
export function fortify(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canFortify(state, unit)) return false;
  unit.fortified = true;
  delete unit.sentry;
  delete unit.goto;
  delete unit.explore;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  emit(state, { type: 'fortify', unitId: unit.id });
  return true;
}

export function attackTargets(state, unit) {
  if (unit.hasAttacked || unit.marched) return [];
  const range = rangeAt(state, unit);
  return state.units.filter((u) => u.owner !== unit.owner && distance(unit, u) <= range);
}

// ---------- experience ----------

export function rankOf(unit) {
  let rank = 0;
  RANKS.forEach((r, i) => { if ((unit.xp || 0) >= r.xp) rank = i; });
  return rank;
}

export const rankMult = (unit) => 1 + XP.rankBonus * rankOf(unit);

// Adds experience; heals the unit a bit on promotion. Returns true if a promotion happened.
function gainXp(state, unit, amount) {
  const before = rankOf(unit);
  unit.xp = (unit.xp || 0) + amount;
  if (rankOf(unit) <= before) return false;
  unit.hp = Math.min(UNIT_TYPES[unit.type].hp, unit.hp + XP.promotionHeal);
  const was = unitTitle(unit);
  const named = nameHero(state, unit);
  const where = { by: unit.owner, at: [unit] };
  addLog(state, `${PLAYERS[unit.owner].name}: ${was} promoted to ${RANKS[rankOf(unit)].name}${named ? ` – now known as ${unit.name}` : ''}`, where);
  // the war timeline notes only each side's first hero (veterans are common later on)
  const first = named && ![...state.units, ...(state.fallen || [])].some((u) => u !== unit && u.owner === unit.owner && u.name);
  if (first) addMilestone(state, 'hero', unit.owner, `${cap(whose(unit.owner))} first hero: ${was} earned the name ${unit.name}`, where);
  return true;
}

// ---------- perks ----------
// unit.perks = ['drill', …]: one perk per rank above Recruit, chosen by the owner (see PERKS in rules.js).
// The number still to choose is derived from the rank, so a promotion needs no extra field.
export const perksOf = (unit) => (Array.isArray(unit.perks) ? unit.perks : []);
export const hasPerk = (unit, perk) => perksOf(unit).includes(perk);
export const perkChoices = (unit) => Math.max(0, rankOf(unit) - perksOf(unit).length);
export const perkAttackMult = (unit) => 1 + (hasPerk(unit, 'drill') ? PERKS.kinds.drill.atk : 0);
export const perkSight = (unit) => (hasPerk(unit, 'lookout') ? PERKS.kinds.lookout.sight : 0);

// Perks the unit could learn now (none when it has no choice left).
export function perkOptions(unit) {
  if (!perkChoices(unit)) return [];
  return Object.keys(PERKS.kinds).filter((p) => !hasPerk(unit, p));
}

// Why the unit can't learn the perk (text), or null. Choosing is free and doesn't use the unit's turn.
export function perkProblem(state, unit, perk) {
  if (state.winner !== null) return 'The game is over.';
  if (!unit || unit.owner !== state.current) return 'Not your unit or not your turn.';
  if (!PERKS.kinds[perk]) return 'Unknown perk.';
  if (hasPerk(unit, perk)) return 'The unit already knows it.';
  if (!perkChoices(unit)) return 'The unit has no perk to choose – it gets one with each promotion.';
  return null;
}

export function learnPerk(state, unitId, perk) {
  const unit = getUnit(state, unitId);
  if (perkProblem(state, unit, perk)) return false;
  unit.perks = [...perksOf(unit), perk];
  emit(state, { type: 'perk', unitId: unit.id, perk, q: unit.q, r: unit.r });
  addLog(state, `${PLAYERS[unit.owner].name}: ${unitTitle(unit)} learned ${PERKS.kinds[perk].name}`, { by: unit.owner, at: [unit] });
  return true;
}

// Extra healing from a medic: the unit itself or an own unit next to it knows Medic (never adds up).
export function medicBonus(state, unit) {
  const medic = state.units.some((m) => m.owner === unit.owner && hasPerk(m, 'medic') && distance(m, unit) <= 1);
  return medic ? PERKS.kinds.medic.heal : 0;
}

// ---------- healing forecast ----------
// What the end of its owner's turn does to the unit's HP where it stands now (with its current `moved` flag):
// { heal, frost, hp } – `heal` already includes a medic, `hp` is the HP afterwards. endTurn uses exactly this.
export function turnHeal(state, u) {
  const city = cityAt(state, u.q, u.r);
  const restHeal = territoryOwner(state, u.q, u.r) === u.owner ? TERRITORY.healIdle : ECONOMY.healIdle;
  const frost = frostLoss(state, u);
  const starved = city && city.owner === u.owner && cityEncircled(state, city); // no supplies get through the ring
  const base = frostBound(state, u) || starved ? 0 : city && city.owner === u.owner ? cityHeal(city) : u.moved ? 0 : restHeal;
  const heal = base > 0 ? base + medicBonus(state, u) : 0;
  const max = UNIT_TYPES[u.type].hp;
  return { heal, frost, hp: Math.min(max, u.hp + heal) - frost };
}

// The same for the unit standing on (q, r) at the end of this turn – after moving there (moved, no longer
// fortified) unless it is the tile it stands on. Pure: works on a shallow view of the state.
export function healAt(state, unit, q, r) {
  const stays = unit.q === q && unit.r === r;
  const u = stays ? unit : { ...unit, q, r, moved: true, fortified: false };
  const view = stays ? state : { ...state, units: state.units.map((x) => (x.id === unit.id ? u : x)) };
  return turnHeal(view, u);
}

// Healing forecast for an own unit resting where it stands: { now, turns, hp, max, reason }.
// `now` is this turn's change (heal − frost), `turns` the own turns until full HP when it stays put from now on
// (null when it never gets there – no healing here, or the frost eats it), 0 when already at full HP.
// Seasons change with the rounds, so each turn is looked at in its own round. Enemies are ignored.
export function healForecast(state, unit, limit = HEAL_FORECAST.limit) {
  const max = UNIT_TYPES[unit.type].hp;
  let first = null;
  let u = { ...unit };
  let turns = null;
  let reason = null;
  if (u.hp >= max) turns = 0;
  // the unit's turn ends in this round if it is its turn now (or it is player 0, who moves first), else next round
  let round = state.turn + (state.current > unit.owner ? 1 : 0);
  for (let i = 1; turns === null && i <= limit; i++, round++) {
    const view = { ...state, turn: round, units: state.units.map((x) => (x.id === u.id ? u : x)) };
    const step = turnHeal(view, u);
    if (i === 1) { first = step; reason = step.heal === 0 ? healBlock(view, u) : null; }
    u = { ...u, hp: step.hp, moved: false };
    if (u.hp >= max) turns = i;
  }
  if (!first) first = turnHeal(state, unit);
  return { now: first.hp - unit.hp, turns, hp: first.hp, max, reason };
}

// Why a unit gets no healing where it stands this turn: 'frost' / 'siege' / 'moved' / null.
function healBlock(state, u) {
  if (frostBound(state, u)) return 'frost';
  const city = cityAt(state, u.q, u.r);
  if (city && city.owner === u.owner && cityEncircled(state, city)) return 'siege';
  if (u.moved) return 'moved';
  return null;
}

// "✚ +2 HP at the end of the turn · fully healed in 3 turns" for the unit panel ('' for a healthy unit).
export function healText(f) {
  if (!f || f.turns === 0) return '';
  const change = f.now > 0 ? `+${f.now} HP at the end of the turn` : f.now < 0 ? `−${-f.now} HP at the end of the turn`
    : f.reason === 'moved' ? 'no healing this turn (it moved; an own city heals even after a move)'
    : f.reason === 'frost' ? 'no healing in the winter outside your territory'
    : f.reason === 'siege' ? 'no healing: the city is encircled' : 'no healing this turn';
  const full = f.turns === null ? '' : f.turns === 1 ? ' · fully healed after this turn'
    : ` · fully healed in ${f.turns} turns if it rests here`;
  return `✚ ${change}${full}`;
}

// HP the unit would have after resting `turns` own turns on (q, r) – moving there first unless it is the tile
// it stands on (no healing this turn after a move except in an own city), seasons counted round by round.
// Enemies are ignored. Pure. Used by the AI to retreat where it heals.
export function restHp(state, unit, q, r, turns = 2) {
  const max = UNIT_TYPES[unit.type].hp;
  const moved = unit.q !== q || unit.r !== r;
  let u = moved ? { ...unit, q, r, moved: true, fortified: false } : { ...unit };
  let round = state.turn + (state.current > unit.owner ? 1 : 0);
  for (let i = 0; i < turns && u.hp < max; i++, round++) {
    const view = { ...state, turn: round, units: state.units.map((x) => (x.id === u.id ? u : x)) };
    u = { ...u, hp: turnHeal(view, u).hp, moved: false };
  }
  return u.hp;
}

// ---------- rest spot ----------
// Where in reach this turn a wounded own unit gets whole soonest: every tile it can move to (explored, free,
// not a foreign city) plus staying, judged by the healing forecast from that tile (moving there costs this
// turn's healing except in an own city). Tiles where the visible enemies could destroy it next turn – with the
// HP it has after this turn's healing – are left out.
// Ranked by own turns to full HP (never = last), then HP at the end of this turn, then the expected damage
// there, then the move cost. Returns { q, r, turns, now, stayTurns, stayNow, kind, damage, cityId } for the
// best spot only when it beats staying (fewer turns, or as many but more HP now or a safe tile instead
// of a deadly one), else null. `visible` / `explored` are the owner's view (null = sees all). Changes nothing.
export function restSpot(state, unit, visible = null, explored = null, limit = REST_SPOT.limit) {
  if (!unit || state.winner !== null || unit.owner !== state.current || unit.movesLeft <= 0) return null;
  const max = UNIT_TYPES[unit.type].hp;
  if (unit.hp >= max) return null;
  const judge = (q, r, cost) => {
    const moved = unit.q !== q || unit.r !== r;
    const u = moved ? { ...unit, q, r, moved: true, fortified: false } : unit;
    const view = moved ? { ...state, units: state.units.map((x) => (x.id === unit.id ? u : x)) } : state;
    const f = healForecast(view, u, limit);
    const exp = moveExposure(state, unit, q, r, visible, explored);
    // the enemy strikes after this turn's healing (or frost), so judge the danger with the HP it will have then
    const hits = exp.attackers.reduce((n, a) => n + a.damage, 0);
    const kind = hits >= f.hp ? 'deadly' : exp.kind === 'deadly' ? 'exposed' : exp.kind;
    return { q, r, cost, turns: f.turns, now: f.hp - unit.hp, kind, damage: exp.damage };
  };
  const never = (t) => (t === null ? Infinity : t);
  const better = (a, b) => never(a.turns) - never(b.turns) || b.now - a.now || a.damage - b.damage || a.cost - b.cost;
  const stay = judge(unit.q, unit.r, 0);
  let best = null;
  for (const [k, cost] of reachable(state, unit)) {
    const [q, r] = k.split(',').map(Number);
    if ((q === unit.q && r === unit.r) || (explored && !explored.has(k)) || unitAt(state, q, r)) continue;
    const city = cityAt(state, q, r);
    if (city && city.owner !== unit.owner) continue; // taking a city is not resting
    const spot = judge(q, r, cost);
    if (spot.kind === 'deadly') continue;
    if (!best || better(spot, best) < 0) best = spot;
  }
  if (!best) return null;
  const wins = never(best.turns) < never(stay.turns)
    || (never(best.turns) === never(stay.turns) && (best.now > stay.now || stay.kind === 'deadly'));
  if (!wins) return null;
  const city = cityAt(state, best.q, best.r);
  return { q: best.q, r: best.r, turns: best.turns, now: best.now, stayTurns: stay.turns, stayNow: stay.now,
    kind: best.kind, damage: best.damage, cityId: city ? city.id : null };
}

// "✚ Better rest in reach: Brookby – fully healed in 2 turns (6 if it stays here)" for the unit panel ('' for none).
export function restText(state, spot) {
  if (!spot) return '';
  const city = spot.cityId !== null ? state.cities.find((c) => c.id === spot.cityId) : null;
  const where = city ? city.name : 'the marked tile';
  const hp = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n)} HP`;
  const turns = (t) => `${t} turn${t === 1 ? '' : 's'}`;
  let gain;
  if (spot.turns === null) gain = `${hp(spot.now)} at the end of the turn (${hp(spot.stayNow)} if it stays here)`;
  else {
    const there = spot.turns === 1 ? 'fully healed after this turn' : `fully healed in ${turns(spot.turns)}`;
    const here = spot.stayTurns === null ? 'not soon if it stays here'
      : spot.stayTurns === spot.turns ? `${hp(spot.now)} this turn instead of ${hp(spot.stayNow)}` : `${turns(spot.stayTurns)} if it stays here`;
    gain = `${there} (${here})`;
  }
  const risk = spot.kind === 'exposed' ? `; enemies could strike there (up to −${spot.damage} HP)` : '';
  return `✚ Better rest in reach: ${where} – ${gain}${risk}`;
}

// "⚔ Drill, 🌲 Pathfinder" for panels and tooltips ('' without perks).
export const perkText = (unit) => perksOf(unit).map((p) => `${PERKS.kinds[p].icon} ${PERKS.kinds[p].name}`).join(', ');

// ---------- heroes ----------
// A unit reaching HEROES.minRank gets a name (unit.name) for life; unit.kills counts its kills.
// Named units that leave the game are remembered in state.fallen for the hall of fame.

// "Aldric (Warrior)" for a named unit, "Warrior" otherwise.
export function unitTitle(unit) {
  const type = UNIT_TYPES[unit.type].name;
  return unit.name ? `${unit.name} (${type})` : type;
}

// A free name for the unit, chosen from the seed and the unit id (reproducible). Names used by any
// living or remembered unit are skipped; when all are taken, a numeral is added ("Aldric II").
export function heroName(state, unit) {
  const names = HEROES.names;
  const used = new Set([...state.units, ...(state.fallen || [])].map((u) => u.name).filter(Boolean).map((n) => n.toLowerCase()));
  const start = Math.abs(state.seed * 31 + unit.id * 7) % names.length;
  for (let round = 1; ; round++) {
    const suffix = round === 1 ? '' : ` ${['', '', 'II', 'III', 'IV', 'V'][round] || round}`;
    for (let i = 0; i < names.length; i++) {
      const n = names[(start + i) % names.length] + suffix;
      if (!used.has(n.toLowerCase())) return n; // case ignored: a hero renamed "aldric" keeps "Aldric" free of a twin
    }
  }
}

// Names the unit if it has earned a rank worth a name and has none yet. Returns true when it did.
function nameHero(state, unit) {
  if (unit.name || rankOf(unit) < HEROES.minRank) return false;
  unit.name = heroName(state, unit);
  return true;
}

// ---------- renaming heroes ----------
// The player may give an own named unit a name of their choice. The name is tidied (trimmed, inner runs of
// spaces made one), must be 1–HEROES.renameMax characters of letters, digits, spaces, ' and - (starting and
// ending with a letter or digit) and must not be used by any other living or remembered unit (case ignored).

// The tidied form of a typed name.
export const tidyHeroName = (name) => String(name ?? '').trim().replace(/\s+/g, ' ');

const HERO_NAME_RE = /^[\p{L}\p{N}](?:[\p{L}\p{N} '-]*[\p{L}\p{N}])?$/u;

// Why the unit can't take this name ('' when it can).
export function heroNameProblem(state, unit, name) {
  if (!unit || !state.units.includes(unit)) return 'no such unit';
  if (!unit.name) return 'only heroes have names';
  if (!PLAYERS[unit.owner] || PLAYERS[unit.owner].isAI) return 'not your unit';
  const n = tidyHeroName(name);
  if (!n) return 'type a name';
  if (n.length > HEROES.renameMax) return `at most ${HEROES.renameMax} characters`;
  if (!HERO_NAME_RE.test(n)) return "letters, digits, spaces, ' and - only";
  if (n === unit.name) return 'that is already its name';
  const lower = n.toLowerCase();
  const taken = [...state.units.filter((u) => u !== unit), ...(state.fallen || [])].some((u) => u.name && u.name.toLowerCase() === lower);
  return taken ? 'another unit already bears that name' : '';
}

// Renames an own hero (see heroNameProblem). Writes a chronicle line seen by its owner. Returns true when done.
export function renameHero(state, unitId, name) {
  const unit = getUnit(state, unitId);
  if (heroNameProblem(state, unit, name)) return false;
  const old = unit.name;
  unit.name = tidyHeroName(name);
  addLog(state, `${old} the ${UNIT_TYPES[unit.type].name} is now called ${unit.name}`, { by: unit.owner, at: [unit], seen: [unit.owner] });
  return true;
}

// Remembers a named unit that leaves the game (fate: 'fell' | 'disbanded').
function rememberHero(state, unit, fate) {
  if (!unit.name) return;
  if (!state.fallen) state.fallen = [];
  const entry = { name: unit.name, type: unit.type, owner: unit.owner, xp: unit.xp || 0, kills: unit.kills || 0, fate, turn: state.turn };
  for (const k of ['born', 'battles', 'taken']) if (unit[k] !== undefined) entry[k] = unit[k];
  state.fallen.push(entry);
}

// ---------- service record ----------
// Every unit keeps a record of its service: `born` (the turn it joined, missing for units from games
// saved before version 51), `battles` (fights it took part in through `attack`, as attacker or defender)
// and `taken` (cities it captured), next to its kills. Shown in the unit panel and the hall of fame.

// { born, turns, battles, taken, kills } – `born` / `turns` null when unknown.
export function serviceRecord(state, unit) {
  const born = Number.isInteger(unit.born) ? unit.born : null;
  return {
    born,
    turns: born === null ? null : Math.max(0, state.turn - born),
    battles: unit.battles || 0,
    taken: unit.taken || 0,
    kills: unit.kills || 0,
  };
}

// "📜 Since turn 3 (4 turns) · 7 battles · 2 kills · 1 city taken" – a fresh recruit: "📜 Joined this turn · no battles yet".
export function serviceText(state, unit) {
  const r = serviceRecord(state, unit);
  const parts = [];
  if (r.born !== null) parts.push(r.turns === 0 ? 'Joined this turn' : `Since turn ${r.born} (${plural(r.turns, 'turn')})`);
  parts.push(r.battles ? plural(r.battles, 'battle') : 'no battles yet');
  if (r.kills) parts.push(plural(r.kills, 'kill'));
  if (r.taken) parts.push(`${r.taken} ${r.taken === 1 ? 'city' : 'cities'} taken`);
  return `${SERVICE.icon} ${parts.join(' · ')}`;
}

// ---------- epithets ----------
// A named hero earns a by-name for its deeds (see EPITHETS). Derived from its record (kills, taken,
// battles), so nothing new is stored and replays, renames and the fallen need no bookkeeping.

const epithetCount = (n, kind) => `${n} ${n === 1 ? kind.word : kind.words || `${kind.word}s`}`;

// The epithet kind a unit (or a fallen / hall of fame entry) has earned, or null (nameless units earn none).
export function epithetOf(unit) {
  if (!unit || !unit.name) return null;
  return EPITHETS.kinds.find((k) => (unit[k.stat] || 0) >= k.min) || null;
}

// "Ivo the Slayer" – the name with its epithet ("Ivo" without one, "" for a nameless unit).
export function heroFullName(unit) {
  if (!unit || !unit.name) return '';
  const e = epithetOf(unit);
  return e ? `${unit.name} ${e.title}` : unit.name;
}

// The epithet the hero is closest to earning: { kind, left } (fewest deeds missing, then the order in
// EPITHETS.kinds), or null for a nameless unit or one that has already earned one.
export function nextEpithet(unit) {
  if (!unit || !unit.name || epithetOf(unit)) return null;
  let best = null;
  for (const kind of EPITHETS.kinds) {
    const left = kind.min - (unit[kind.stat] || 0);
    if (!best || left < best.left) best = { kind, left };
  }
  return best;
}

// "🏷 Known as “the Slayer” – earned with 4 kills" for any hero that has one; for an own hero without one
// (viewer = its owner) the nearest goal: "🏷 2 more kills to be called “the Slayer”". '' otherwise.
export function epithetText(unit, viewer = 0) {
  const e = epithetOf(unit);
  if (e) return `${EPITHETS.icon} Known as “${e.title}” – earned with ${epithetCount(unit[e.stat], e)}`;
  const next = unit && unit.owner === viewer ? nextEpithet(unit) : null;
  return next ? `${EPITHETS.icon} ${epithetCount(next.left, next.kind).replace(/^(\d+) /, '$1 more ')} to be called “${next.kind.title}”` : '';
}

// After a deed: announces a newly earned (or changed) epithet in the chronicle. `before` = epithetOf the
// unit before the deed. Returns the new epithet's id (for the event), or undefined when nothing changed.
function noteEpithet(state, unit, before, where) {
  if (!unit || unit.hp <= 0) return undefined;
  const now = epithetOf(unit);
  if (!now || (before && before.id === now.id)) return undefined;
  addLog(state, `${EPITHETS.icon} ${cap(whose(unit.owner))} ${unitTitle(unit)} is now known as ${heroFullName(unit)} (${epithetCount(unit[now.stat], now)})`, where);
  return now.id;
}

// ---------- vengeance ----------
// unit.wanted = { by, left, hero }: the unit slew `hero`, a named hero of player `by`, whose units strike it
// with +VENGEANCE.atkBonus attack; `left` = how many more of `by`'s turn ends the mark lasts (see VENGEANCE).

// Attack bonus of `attacker` against `defender` for an avenged hero (0 otherwise).
export function vengeanceBonus(attacker, defender) {
  return defender && defender.wanted && attacker && defender.wanted.by === attacker.owner ? VENGEANCE.atkBonus : 0;
}

// After `hero` fell to `killer` in battle: mark the killer (a renewed mark keeps the longer time) and note it in
// the event (so replays are exact) and in the chronicle (seen like the fight). Nothing for a nameless unit
// or a hero with fewer than VENGEANCE.minKills kills.
function markWanted(state, killer, hero, ev, where) {
  if (!hero.name || (hero.kills || 0) < VENGEANCE.minKills || !killer || killer.owner === hero.owner || killer.hp <= 0) return;
  let left = VENGEANCE.turns + (state.current === hero.owner ? 1 : 0); // the rest of this turn counts too
  if (killer.wanted && killer.wanted.by === hero.owner) left = Math.max(left, killer.wanted.left);
  killer.wanted = { by: hero.owner, left, hero: hero.name };
  ev.wanted = { unitId: killer.id, ...killer.wanted };
  addLog(state, `${VENGEANCE.icon} The comrades of ${hero.name} swear vengeance on ${killer.name ? unitTitle(killer) : `the ${UNIT_TYPES[killer.type].name}`}`, where);
}

// At the end of `player`'s turn: their marks run down by one, spent ones are dropped.
function expireVengeance(state, player) {
  for (const u of state.units) {
    if (!u.wanted || u.wanted.by !== player) continue;
    u.wanted.left -= 1;
    if (u.wanted.left <= 0) delete u.wanted;
  }
}

// Units marked for vengeance by `player` (enemy units their side hunts).
export function wantedBy(state, player) {
  return state.units.filter((u) => u.wanted && u.wanted.by === player);
}

// For the viewer: "🎯 Wanted: it slew Aldric – your units strike it +20 % (this turn and next)" on an enemy unit
// the viewer hunts, "🎯 Hunted: it slew the AI's Brenna – their units strike it +20 % (2 more turns)" on the
// viewer's own unit; '' without a mark.
export function wantedText(state, unit, viewer = 0) {
  const w = unit && unit.wanted;
  if (!w) return '';
  const pct = Math.round(VENGEANCE.atkBonus * 100);
  const ours = w.by === viewer;
  // during the hunter's own turn the count includes the turn being played
  const when = state.current === w.by
    ? (w.left === 1 ? 'this turn only' : w.left === 2 ? 'this turn and next' : `this turn and ${w.left - 1} more`)
    : (w.left === 1 ? `${ours ? 'your' : 'their'} next turn` : `${ours ? 'your' : 'their'} next ${w.left} turns`);
  return ours
    ? `${VENGEANCE.icon} Wanted: it slew ${w.hero} – your units strike it +${pct} % (${when})`
    : `${VENGEANCE.icon} Hunted: it slew ${whose(w.by)} ${w.hero} – their units strike it +${pct} % (${when})`;
}

// ---------- mentoring ----------
// See MENTOR in rules.js. The pairs are worked out from where the units stand, so the UI can say before the
// turn ends who will learn from whom; nothing is stored.

const canMentor = (u) => rankOf(u) >= MENTOR.minRank;
const canLearn = (u) => rankOf(u) === 0; // only Recruits learn this way

// The mentor → student pairs of `player` as they stand now: [{ mentor, student }]. Mentors go by rank
// (highest first), then id; each picks the free own recruit within range with the most experience (then the lowest id).
export function mentorPairs(state, player) {
  const own = state.units.filter((u) => u.owner === player);
  const mentors = own.filter(canMentor).sort((a, b) => rankOf(b) - rankOf(a) || a.id - b.id);
  const taken = new Set();
  const pairs = [];
  for (const mentor of mentors) {
    const student = own
      .filter((u) => canLearn(u) && !taken.has(u.id) && distance(u, mentor) <= MENTOR.range)
      .sort((a, b) => (b.xp || 0) - (a.xp || 0) || a.id - b.id)[0];
    if (!student) continue;
    taken.add(student.id);
    pairs.push({ mentor, student });
  }
  return pairs;
}

// End of `player`'s turn: every pair trains – the student gains MENTOR.xp (a promotion heals and names it as usual).
// Emits a replayable 'mentor' event per pair. Returns the number of units taught.
function mentorUnits(state, player) {
  const pairs = mentorPairs(state, player);
  for (const { mentor, student } of pairs) {
    const promoted = gainXp(state, student, MENTOR.xp);
    const ev = { type: 'mentor', unitId: student.id, mentorId: mentor.id, player, q: student.q, r: student.r, xp: student.xp, hp: student.hp, promoted };
    if (student.name) ev.name = student.name;
    emit(state, ev);
  }
  return pairs.length;
}

// The pair the unit is part of now (as mentor or student), or null.
export function mentorPairOf(state, unit) {
  if (!unit || state.winner !== null) return null;
  return mentorPairs(state, unit.owner).find((p) => p.mentor.id === unit.id || p.student.id === unit.id) || null;
}

// "🎓 Learns from Edda at the end of your turn: +1 XP (2/3 to Veteran)" for a student,
// "🎓 Teaches the Warrior next to it at the end of your turn (+1 XP)" for a mentor; '' otherwise or for another side's unit.
export function mentorText(state, unit, viewer = 0) {
  if (!unit || unit.owner !== viewer) return '';
  const pair = mentorPairOf(state, unit);
  if (!pair) return '';
  if (pair.student.id === unit.id) {
    const next = RANKS[1];
    const after = Math.min((unit.xp || 0) + MENTOR.xp, next.xp);
    const promo = after >= next.xp ? ` – promoted to ${next.name}` : ` (${after}/${next.xp} to ${next.name})`;
    return `${MENTOR.icon} Learns from ${unitTitle(pair.mentor)} at the end of your turn: +${MENTOR.xp} XP${promo}`;
  }
  return `${MENTOR.icon} Teaches the ${UNIT_TYPES[pair.student.type].name} next to it at the end of your turn (+${MENTOR.xp} XP)`;
}

// The player's best units of the game: living and remembered named units plus any unit with kills,
// best first (kills, then experience, then the living). Each row: { name, type, kills, xp, rank, fate }.
export function hallOfFame(state, player, limit = HEROES.hallSize) {
  const living = state.units.filter((u) => u.owner === player && (u.name || u.kills))
    .map((u) => ({ name: u.name || null, type: u.type, kills: u.kills || 0, xp: u.xp || 0, battles: u.battles || 0, taken: u.taken || 0, fate: 'alive', id: u.id }));
  const gone = (state.fallen || []).filter((f) => f.owner === player)
    .map((f) => ({ name: f.name, type: f.type, kills: f.kills, xp: f.xp, battles: f.battles || 0, taken: f.taken || 0, fate: f.fate, turn: f.turn }));
  return [...living, ...gone]
    .sort((a, b) => b.kills - a.kills || b.xp - a.xp || (a.fate === 'alive' ? 0 : 1) - (b.fate === 'alive' ? 0 : 1))
    .slice(0, limit)
    .map((h) => ({ ...h, rank: rankOf(h), epithet: epithetOf(h) ? epithetOf(h).title : null }));
}

// ---------- war timeline ----------
// state.milestones: [{ turn, kind, player, text, seen? }] – the turning points of the game (see MILESTONES).
// `seen` works like in the chronicle: who witnessed it (stored only with fog). Strength leads aren't
// stored but derived from state.history (leadChanges), so they need no bookkeeping.

// "your" / "the AI's" – the owner as seen by the human player.
export function whose(player) {
  return PLAYERS[player].isAI ? `the ${PLAYERS[player].name}'s` : 'your';
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function addMilestone(state, kind, player, text, where = null) {
  if (!state.milestones) state.milestones = [];
  const m = { turn: state.turn, kind, player, text };
  if (where && state.fog) m.seen = where.seen || seenBy(state, where);
  state.milestones.push(m);
  if (state.milestones.length > MILESTONES.limit) {
    // full: forget the oldest ordinary entry, the unique turning points stay
    const i = state.milestones.findIndex((x) => !MILESTONES.keep.includes(x.kind));
    state.milestones.splice(i < 0 ? 0 : i, 1);
  }
}

// Milestones of a unit kill: the game's first kill and the fall of a named hero.
function killMilestones(state, killer, victim, where) {
  const st = state.stats || emptyStats();
  const kills = st.kills.reduce((a, b) => a + b, 0); // counted after this call
  const killerName = `${whose(killer.owner)} ${unitTitle(killer)}`;
  if (kills === 0) {
    addMilestone(state, 'firstBlood', killer.owner, `First blood: ${killerName} destroyed ${whose(victim.owner)} ${unitTitle(victim)}`, where);
  }
  const k = victim.kills || 0;
  if (victim.name && k >= MILESTONES.fallKills) {
    addMilestone(state, 'heroFell', victim.owner, `${cap(whose(victim.owner))} hero ${victim.name} (${k} kills) fell to ${killerName}`, where);
  }
}

// Turns where the strength lead changed hands: [{ turn, kind: 'lead', player, text }]. A side leads when
// its army power is at least MILESTONES.leadRatio times the other's (and not tiny); in between nobody does.
export function leadChanges(history) {
  const out = [];
  let leader = null;
  for (const e of history || []) {
    if (!Array.isArray(e.power) || e.power.length !== 2) continue;
    const [a, b] = e.power;
    let now = null;
    if (Math.max(a, b) >= MILESTONES.leadMin) {
      if (a >= b * MILESTONES.leadRatio) now = 0;
      else if (b >= a * MILESTONES.leadRatio) now = 1;
    }
    if (now === null || now === leader) continue;
    leader = now;
    const who = PLAYERS[now].isAI ? `The ${PLAYERS[now].name}'s` : 'Your';
    out.push({ turn: e.turn, kind: 'lead', player: now, text: `${who} army pulls ahead (${e.power[now]} : ${e.power[1 - now]})` });
  }
  return out;
}

// The war timeline from a player's view, oldest first: stored milestones the viewer witnessed (all of
// them once the game is over) merged with the strength leads. Same-turn entries keep their order.
export function timelineFor(state, viewer) {
  const over = state.winner !== null && state.winner !== undefined;
  const stored = (state.milestones || []).filter((m) => over || !m.seen || m.seen.includes(viewer))
    .map(({ turn, kind, player, text }) => ({ turn, kind, player, text }));
  const leads = leadChanges(state.history);
  const out = [];
  // merge by turn; a lead is measured at the start of its turn, so it comes before that turn's events
  let i = 0;
  for (const m of stored) {
    while (i < leads.length && leads[i].turn <= m.turn) out.push(leads[i++]);
    out.push(m);
  }
  while (i < leads.length) out.push(leads[i++]);
  return out;
}

// Unit strength multiplier against a specific opponent (spearman vs. horseman…).
export function vsMult(unit, other) {
  const bonus = other && UNIT_TYPES[unit.type].bonusVs ? UNIT_TYPES[unit.type].bonusVs[other.type] || 0 : 0;
  return 1 + bonus;
}

// Everything worth knowing about a unit, for the hover tooltip. Attack and defense are the effective
// values where it stands (rank, terrain, river-free, city, walls, fortify), without bonuses against
// a specific enemy type. `notes` lists the reasons for the defense bonus.
export function unitSummary(state, unit) {
  const t = UNIT_TYPES[unit.type];
  const def = defenseValue(state, unit);
  const notes = [];
  const tile = tileAt(state, unit.q, unit.r);
  const terr = terrainDefense(state, unit, tile);
  if (terr) notes.push(`${TERRAIN[tile.terrain].name.toLowerCase()} +${Math.round(terr * 100)} %`);
  if (tangledIn(state, unit, tile)) notes.push(`tangled in the ${TERRAIN[tile.terrain].name.toLowerCase()} (no terrain defense)`);
  const city = cityAt(state, unit.q, unit.r);
  if (city && city.owner === unit.owner) notes.push(wallsStand(city) ? 'city with walls' : hasBuilding(city, 'walls') ? 'city with breached walls' : 'city');
  if (unit.fortified) notes.push('fortified');
  if (stockadeShelters(state, unit)) notes.push(`stockade +${Math.round(STOCKADE.defBonus * 100)} %`);
  if (givesCover(tile)) notes.push(`cover from arrows +${Math.round(COVER.defBonus * 100)} %`);
  const muse = inspiredBy(state, unit);
  if (muse) notes.push(`inspired by ${muse.name} +${Math.round(INSPIRE.defBonus * 100)} %`);
  const guard = screenGuard(state, unit);
  if (guard) notes.push(`screened by ${guardName(guard)} +${Math.round(SCREEN.defBonus * 100)} % against melee`);
  return {
    name: t.name,
    hero: unit.name || null,
    kills: unit.kills || 0,
    owner: unit.owner,
    hp: unit.hp,
    maxHp: t.hp,
    attack: Math.round(t.atk * rankMult(unit) * perkAttackMult(unit) * 10) / 10,
    defense: Math.round(def * 10) / 10,
    baseDefense: t.def,
    range: rangeAt(state, unit),
    hilltop: hilltopAt(state, unit),
    move: unitMove(state, unit),
    rank: RANKS[rankOf(unit)].name,
    xp: unit.xp || 0,
    fortified: !!unit.fortified,
    forcedMarch: !!unit.marched,
    hitAndRun: !!unit.raided,
    pursuit: !!pursuitTile(state, unit),
    marching: !!unit.goto && !onPatrol(unit) && followingId(unit) === null,
    patrol: onPatrol(unit),
    following: followingId(unit),
    exploring: !!unit.explore,
    sentry: unit.sentry || null,
    skipped: !!unit.skip,
    aiming: !!unit.overwatch,
    perks: perksOf(unit),
    perkChoices: perkChoices(unit),
    bounty: bountyFor(unit),
    wanted: unit.wanted ? { ...unit.wanted } : null,
    epithet: epithetOf(unit) ? epithetOf(unit).title : null,
    notes,
  };
}

// The named own hero (other than the unit itself) that inspires the unit, or null. The highest-ranked
// one, then the lowest id, so the answer is stable.
export function inspiredBy(state, unit) {
  let best = null;
  for (const h of state.units) {
    if (!h.name || h.id === unit.id || h.owner !== unit.owner || h.hp <= 0) continue;
    if (distance(h, unit) > INSPIRE.range) continue;
    if (!best || rankOf(h) > rankOf(best) || (rankOf(h) === rankOf(best) && h.id < best.id)) best = h;
  }
  return best;
}

// Own units a hero inspires (empty for a unit without a name).
export function inspiredUnits(state, hero) {
  if (!hero.name) return [];
  return state.units.filter((u) => u.id !== hero.id && u.owner === hero.owner && distance(u, hero) <= INSPIRE.range);
}

// Defense bonus from a nearby hero (0 or INSPIRE.defBonus).
export function inspireBonus(state, unit) {
  return inspiredBy(state, unit) ? INSPIRE.defBonus : 0;
}

// Unit defense; attacker (optional) determines type bonuses and siege.
export function defenseValue(state, unit, attacker = null) {
  const t = tileAt(state, unit.q, unit.r);
  let d = UNIT_TYPES[unit.type].def * rankMult(unit) * (1 + terrainDefense(state, unit, t)) * vsMult(unit, attacker);
  if (unit.fortified) d *= 1 + FORTIFY.defBonus;
  d *= 1 + inspireBonus(state, unit) + stockadeBonus(state, unit, attacker) + coverBonus(state, unit, attacker)
    + screenBonus(state, unit, attacker);
  const city = cityAt(state, unit.q, unit.r);
  if (city && city.owner === unit.owner) {
    const siege = attacker && UNIT_TYPES[attacker.type].siege;
    d *= siege ? 1 + CITY_DEF_BONUS : cityDefenseMult(city); // siege engines ignore walls
  }
  return d;
}

// ---------- cover ----------
// Defense bonus a unit gets against a ranged attacker (see COVER in rules.js): COVER.defBonus when the unit
// stands on cover terrain (forest) and the attacker shoots (range > 1), else 0. Without an attacker: 0.
export function coverBonus(state, unit, attacker = null) {
  if (!attacker || UNIT_TYPES[attacker.type].range <= 1) return 0;
  const tile = tileAt(state, unit.q, unit.r);
  return tile && COVER.terrain.includes(tile.terrain) ? COVER.defBonus : 0;
}

// ---------- screen ----------
// Can this unit be screened (archers and catapults), and can that one screen it (melee, not a scout)?
export const screenable = (unit) => UNIT_TYPES[unit.type].range > 1;
const screens = (unit) => UNIT_TYPES[unit.type].range === 1 && !UNIT_TYPES[unit.type].noCapture;

// The own melee unit next to a ranged unit that screens it (the lowest id), or null (also for a melee unit).
export function screenGuard(state, unit) {
  if (!screenable(unit)) return null;
  let best = null;
  for (const n of neighbors(unit.q, unit.r)) {
    const o = unitAt(state, n.q, n.r);
    if (o && o.owner === unit.owner && screens(o) && (!best || o.id < best.id)) best = o;
  }
  return best;
}

// "Aldric" for a hero, "a Warrior" otherwise ('' without a guard).
export function guardName(guard) {
  if (!guard) return '';
  if (guard.name) return guard.name;
  const n = UNIT_TYPES[guard.type].name;
  return `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`;
}

// Defense bonus of a screened archer or catapult against a melee attacker (SCREEN.defBonus), else 0.
// Without an attacker: 0, like cover.
export function screenBonus(state, unit, attacker = null) {
  if (!attacker || UNIT_TYPES[attacker.type].range > 1) return 0;
  return screenGuard(state, unit) ? SCREEN.defBonus : 0;
}

// Does the tile give cover against ranged attacks?
export function givesCover(tile) {
  return !!tile && COVER.terrain.includes(tile.terrain);
}

// Attack strength including rank, type bonus and city siege.
function attackPower(state, unit, target) {
  let atk = UNIT_TYPES[unit.type].atk * rankMult(unit) * perkAttackMult(unit) * vsMult(unit, target);
  const siege = UNIT_TYPES[unit.type].siege;
  if (siege && target && cityAt(state, target.q, target.r)) atk *= 1 + siege;
  return atk;
}

// Combat estimate without randomness – used by both UI and AI.
export function previewAttack(state, attacker, defender) {
  const flank = flankBonus(state, attacker, defender);
  const high = highGroundBonus(state, attacker, defender);
  const charge = chargeBonus(state, attacker, defender);
  const sortie = sortieBonus(state, attacker, defender);
  const ambush = ambushBonus(state, attacker, defender);
  const vengeance = vengeanceBonus(attacker, defender);
  const tangled = tangledIn(state, defender); // the target gets no terrain defense
  const atk = attackPower(state, attacker, defender) * hpFactor(attacker) * (1 + flank + high + charge + sortie + ambush + vengeance);
  const def = defenseValue(state, defender, attacker) * (1 + riverDefense(state, attacker, defender));
  const damage = Math.max(1, Math.round((COMBAT.damage * atk) / def));
  const defenderHp = Math.max(0, defender.hp - damage);
  let counter = 0;
  let cAtk = 0;
  let cDef = 0;
  const dist = distance(attacker, defender);
  if (defenderHp > 0 && rangeAt(state, defender) >= dist) {
    cAtk = attackPower(state, defender, attacker) * (defenderHp / UNIT_TYPES[defender.type].hp);
    cDef = defenseValue(state, attacker, defender);
    counter = Math.max(1, Math.round((COMBAT.counter * cAtk) / cDef));
  }
  const inspired = inspireBonus(state, defender);
  const kills = defenderHp === 0;
  const dies = attacker.hp - counter <= 0;
  // bounty = gold the attacker's side earns for the kill; bountyLost = what the enemy earns if the attacker falls
  const bounty = kills ? bountyFor(defender) : 0;
  const bountyLost = dies && !kills ? bountyFor(attacker) : 0;
  const breach = breachesWalls(state, attacker, defender);
  const stockade = stockadeBonus(state, defender, attacker);
  // cover = the target's shelter from this ranged attack; counterCover = the attacker's shelter from a shot back
  const cover = coverBonus(state, defender, attacker);
  const counterCover = counter ? coverBonus(state, attacker, defender) : 0;
  // screen = the target's bodyguard against this melee attack; counterScreen = the attacker's against the blow back
  const screen = screenBonus(state, defender, attacker);
  const counterScreen = counter ? screenBonus(state, attacker, defender) : 0;
  // atk/def (and the counter's) are the raw strengths behind the damages, for combatBreakdown and its test
  // hilltop = the shot only reaches thanks to the attacker's hilltop; counterHilltop = the same for the shot back
  const hilltop = dist > UNIT_TYPES[attacker.type].range && hilltopAt(state, attacker);
  const counterHilltop = !!counter && dist > UNIT_TYPES[defender.type].range;
  return { damage, counter, kills, dies, flank, high, hilltop, counterHilltop, charge, sortie, ambush, vengeance, tangled, inspired, bounty, bountyLost, breach, stockade, cover, counterCover, screen, counterScreen, atk, def, counterAtk: cAtk, counterDef: cDef };
}

// ---------- combat breakdown ----------
// Why an attack preview says what it says: the base strength of each side and every factor that changes it,
// in the order the game multiplies them. The product of the factors is exactly the value previewAttack uses
// (a test guards this), so the breakdown can never disagree with the fight. Labels are short and plain.

const pctText = (mult) => `${mult >= 1 ? '+' : '−'}${Math.round(Math.abs(mult - 1) * 100)} %`;

// Additive bonuses that the game sums before multiplying: one factor with every part named.
function sumFactor(parts) {
  const on = parts.filter(([, b]) => b);
  if (!on.length) return null;
  return { text: on.map(([label, b]) => `${label} +${Math.round(b * 100)} %`).join(', '), mult: 1 + on.reduce((s, [, b]) => s + b, 0) };
}

// Attack side: unit, base attack and factors. `hpMult` = the strength share left by wounds (hpFactor for an
// attack, the remaining HP share for a counterattack); `bonuses` = the situational attack bonuses.
function attackSide(state, unit, target, hpMult, bonuses = [], hpLabel = 'wounded') {
  const t = UNIT_TYPES[unit.type];
  const factors = [];
  const add = (text, mult) => { if (mult !== 1) factors.push({ text: `${text} ${pctText(mult)}`, mult }); };
  add(RANKS[rankOf(unit)].name, rankMult(unit));
  add(PERKS.kinds.drill.name, perkAttackMult(unit));
  add(`vs ${UNIT_TYPES[target.type].name}`, vsMult(unit, target));
  if (t.siege && cityAt(state, target.q, target.r)) add('against a city', 1 + t.siege);
  add(`${hpLabel} ${unit.hp}/${t.hp} HP`, hpMult);
  const sum = sumFactor(bonuses);
  if (sum) factors.push({ text: sum.text, mult: sum.mult });
  return finishSide(unit, t.atk, factors);
}

// Defense side: base defense and factors, as in defenseValue (+ the river for a melee attack across it).
function defenseSide(state, unit, attacker, river = 0) {
  const t = UNIT_TYPES[unit.type];
  const tile = tileAt(state, unit.q, unit.r);
  const factors = [];
  const add = (text, mult) => { if (mult !== 1) factors.push({ text: `${text} ${pctText(mult)}`, mult }); };
  add(RANKS[rankOf(unit)].name, rankMult(unit));
  add(TERRAIN[tile.terrain].name.toLowerCase(), 1 + terrainDefense(state, unit, tile));
  if (tangledIn(state, unit, tile)) factors.push({ text: `${TERRAIN[tile.terrain].name.toLowerCase()}: no shelter for riders`, mult: 1 });
  add(`vs ${UNIT_TYPES[attacker.type].name}`, vsMult(unit, attacker));
  if (unit.fortified) add('fortified', 1 + FORTIFY.defBonus);
  const sum = sumFactor([
    [`inspired by ${(inspiredBy(state, unit) || {}).name}`, inspireBonus(state, unit)],
    ['stockade', stockadeBonus(state, unit, attacker)],
    ['cover', coverBonus(state, unit, attacker)],
    [`screened by ${guardName(screenGuard(state, unit))}`, screenBonus(state, unit, attacker)],
  ]);
  if (sum) factors.push({ text: sum.text, mult: sum.mult });
  const city = cityAt(state, unit.q, unit.r);
  if (city && city.owner === unit.owner) {
    if (UNIT_TYPES[attacker.type].siege) {
      const ignored = wallsStand(city) || cityFocus(city).defBonus;
      add(ignored ? 'city (walls ignored)' : 'city', 1 + CITY_DEF_BONUS);
    } else {
      add('city', 1 + CITY_DEF_BONUS);
      if (wallsStand(city)) add(BUILDINGS.walls.name.toLowerCase(), 1 + BUILDING_EFFECTS.wallsDefense);
      add(`${cityFocus(city).name.toLowerCase()} focus`, 1 + cityFocus(city).defBonus);
    }
  }
  add('river', 1 + river);
  return finishSide(unit, t.def, factors);
}

function finishSide(unit, base, factors) {
  const value = factors.reduce((v, f) => v * f.mult, base);
  return { unit: UNIT_TYPES[unit.type].name, base, factors, value };
}

// { attack, defense, damage, counter } – counter is null when the target falls or can't strike back,
// else { attack, defense, damage }. The damages are previewAttack's.
export function combatBreakdown(state, attacker, defender) {
  const attack = attackSide(state, attacker, defender, hpFactor(attacker), [
    ['flank', flankBonus(state, attacker, defender)],
    ['high ground', highGroundBonus(state, attacker, defender)],
    ['charge', chargeBonus(state, attacker, defender)],
    ['sortie', sortieBonus(state, attacker, defender)],
    ['ambush', ambushBonus(state, attacker, defender)],
    [defender.wanted ? `vengeance for ${defender.wanted.hero}` : 'vengeance', vengeanceBonus(attacker, defender)],
  ]);
  const defense = defenseSide(state, defender, attacker, riverDefense(state, attacker, defender));
  // the damages come from previewAttack itself, so a rounding edge can't make the two disagree
  const p = previewAttack(state, attacker, defender);
  const left = Math.max(0, defender.hp - p.damage);
  let counter = null;
  if (p.counter) {
    const cAttack = attackSide(state, { ...defender, hp: left }, attacker, left / UNIT_TYPES[defender.type].hp, [], 'left with');
    counter = { attack: cAttack, defense: defenseSide(state, attacker, defender), damage: p.counter };
  }
  const damage = p.damage;
  return { attack, defense, damage, kills: p.kills, counter };
}

// Text lines for a breakdown, e.g.
// "Attack: Warrior 4 · Veteran +15 % · flank +10 % = 5.5"
// "Defense: Archer 2 · hills +50 % · fortified +25 % = 3.8"
// "Counter: Archer 3 · left with 4/8 HP −50 % = 1.5"            (only when the target strikes back)
// "Defense vs counter: Warrior 4 · forest +25 % = 5"             (only when something changes it)
// "Damage 4 × 5.5 ÷ 3.8 ≈ 6 · counter 3 × 1.5 ÷ 5 ≈ 1"
export function combatLines(bd) {
  const side = (label, s) => `${label}: ${s.unit} ${s.base}${s.factors.map((f) => ` · ${f.text}`).join('')}${s.factors.length ? ` = ${round1(s.value)}` : ''}`;
  const lines = [side('Attack', bd.attack), side('Defense', bd.defense)];
  let sum = `Damage ${COMBAT.damage} × ${round1(bd.attack.value)} ÷ ${round1(bd.defense.value)} ≈ ${bd.damage}`;
  if (bd.counter) {
    lines.push(side('Counter', bd.counter.attack));
    if (bd.counter.defense.factors.length) lines.push(side('Defense vs counter', bd.counter.defense));
    sum += ` · counter ${COMBAT.counter} × ${round1(bd.counter.attack.value)} ÷ ${round1(bd.counter.defense.value)} ≈ ${bd.counter.damage}`;
  } else {
    sum += bd.kills ? ' · destroys it, no counter' : ' · it can\'t strike back';
  }
  lines.push(sum);
  return lines;
}

const round1 = (x) => Math.round(x * 10) / 10;

// ---------- attack outlook ----------
// What an attack would come to, as one word for the map badges (see OUTLOOK in rules.js):
// 'kill' destroys the defender, 'die' loses the attacker, otherwise the HP each side loses decide –
// 'win' (no counter, or `margin` more dealt than taken), 'lose' (`margin` more taken, or the attacker
// is left with `riskHp` HP or less) and 'even' in between.
export function attackOutlook(state, attacker, defender) {
  const p = previewAttack(state, attacker, defender);
  if (p.kills) return 'kill';
  if (p.dies) return 'die';
  const edge = p.damage - p.counter;
  if (edge <= -OUTLOOK.margin || attacker.hp - p.counter <= OUTLOOK.riskHp) return 'lose';
  if (p.counter === 0 || edge >= OUTLOOK.margin) return 'win';
  return 'even';
}

// Outlook of every enemy the unit can attack right now: [{ id, kind }], best first (ties by id).
// `visible` (a Set of tile keys) leaves out targets the viewer can't see.
export function attackOutlooks(state, unit, visible = null) {
  if (!unit) return [];
  const order = Object.keys(OUTLOOK.kinds);
  return attackTargets(state, unit)
    .filter((t) => !visible || visible.has(key(t.q, t.r)))
    .map((t) => ({ id: t.id, kind: attackOutlook(state, unit, t) }))
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.id - b.id);
}

// "2 sure kills, 1 costly" – counts of an outlook list in badge order ('' for none).
export function outlookText(list) {
  const counts = {};
  for (const o of list) counts[o.kind] = (counts[o.kind] || 0) + 1;
  return Object.keys(OUTLOOK.kinds).filter((k) => counts[k])
    .map((k) => `${counts[k]} ${OUTLOOK.kinds[k].name}${counts[k] > 1 && (k === 'kill' || k === 'even') ? 's' : ''}`)
    .join(', ');
}

// ---------- move exposure ----------
// What waits for a unit on a tile it could move to: the visible enemies that could strike it there next
// turn (by the threat overlay's reach, with the unit standing on the tile – no longer fortified if it
// moved) with the damage each would deal at full moves, plus the volley of known enemy walled cities
// next to the tile. `visible` / `explored` (Sets of tile keys) are the owner's view; null = sees all.
// Returns { attackers: [{ id, damage }] (hardest hit first), volleys, damage (sum), fatal, kind }
// with kind 'safe' / 'exposed' / 'deadly' (the sum would destroy the unit). Changes nothing.
export function moveExposure(state, unit, q, r, visible = null, explored = null) {
  const moved = unit.q !== q || unit.r !== r;
  const here = moved ? { ...unit, q, r, fortified: false } : unit;
  const view = { ...state, units: state.units.map((u) => (u.id === unit.id ? here : u)) };
  const know = {
    sees: (x, y) => !visible || visible.has(key(x, y)),
    knows: (x, y) => !explored || explored.has(key(x, y)),
  };
  const target = key(q, r);
  const attackers = [];
  for (const e of view.units) {
    if (e.owner === unit.owner || !know.sees(e.q, e.r)) continue;
    if (!strikeReach(view, e, { ...know, knows: () => true }).has(target)) continue;
    const ghost = { ...e, movesLeft: unitMove(view, e), hasAttacked: false };
    attackers.push({ id: e.id, damage: previewAttack(view, ghost, here).damage });
  }
  attackers.sort((a, b) => b.damage - a.damage || a.id - b.id);
  const volleys = state.cities.filter((c) => c.owner !== null && c.owner !== unit.owner && wallsStand(c)
    && know.knows(c.q, c.r) && distance(c, { q, r }) <= VOLLEY.range && distance(c, { q, r }) > 0).length;
  const hits = attackers.reduce((n, a) => n + a.damage, 0);
  // a volley never takes a unit below VOLLEY.minHp, so it alone can't be fatal
  const damage = hits + volleys * VOLLEY.damage;
  const fatal = hits >= unit.hp;
  const kind = fatal ? 'deadly' : attackers.length || volleys ? 'exposed' : 'safe';
  return { attackers, volleys, damage, fatal, kind };
}

// "⚠ 2 enemies can strike here next turn (up to −7 HP)" – the exposure as one line.
export function exposureText(exp) {
  if (exp.kind === 'safe') return 'No visible enemy can strike here next turn';
  const n = exp.attackers.length;
  const who = [n ? `${n} enem${n === 1 ? 'y' : 'ies'}` : '', exp.volleys ? `${exp.volleys} city wall${exp.volleys === 1 ? '' : 's'}` : '']
    .filter(Boolean).join(' and ');
  return `${EXPOSURE.kinds[exp.kind].icon} ${who} can strike here next turn (up to −${exp.damage} HP${exp.fatal ? ', could be destroyed' : ''})`;
}

// ---------- take cover ----------
// The best wood or hill (COVER_SPOT.terrain, not a city) the unit can still reach this turn for an own unit that
// visible enemy units could strike next turn where it stands: the tile where the blows that could come
// (moveExposure) are lightest – at least COVER_SPOT.minGain HP lighter than here and not deadly; nearer first on a
// tie. Nothing in an own city, without moves, out of its owner's turn or after the game. `visible` / `explored` are
// the owner's view (null = sees all). Returns { q, r, terrain, damage, attackers, here, hereFatal, gain } or null.
// Changes nothing. A quick estimate ranks the tiles first and only the best few (COVER_SPOT.checks) are checked
// exactly, since leaving the tile can open a way for an enemy.
export function coverSpot(state, unit, visible = null, explored = null, foes = null) {
  const rough = coverRough(state, unit, foes || coverFoes(state, unit.owner, visible));
  if (!rough) return null;
  const here = moveExposure(state, unit, unit.q, unit.r, visible, explored);
  let best = null;
  for (const c of rough.tiles.slice(0, COVER_SPOT.checks)) {
    const exp = moveExposure(state, unit, c.q, c.r, visible, explored);
    if (exp.fatal || here.damage - exp.damage < COVER_SPOT.minGain) continue;
    if (best && (exp.damage > best.damage || (exp.damage === best.damage && c.cost >= best.cost))) continue;
    best = { q: c.q, r: c.r, terrain: c.terrain, damage: exp.damage, attackers: exp.attackers.length, cost: c.cost };
  }
  if (!best) return null;
  const { cost, ...spot } = best;
  return { ...spot, here: here.damage, hereFatal: here.fatal, gain: here.damage - best.damage };
}

// The enemies of `player` it sees, each with the tiles it could strike next turn: [{ e, reach: Set }].
function coverFoes(state, player, visible) {
  const sees = (x, y) => !visible || visible.has(key(x, y));
  return state.units.filter((e) => e.owner !== player && sees(e.q, e.r))
    .map((e) => ({ e, reach: strikeReach(state, e, { sees, knows: () => true }) }));
}

// The quick estimate behind coverSpot, with every enemy's reach as it is now: { here, tiles: [{ q, r, terrain,
// cost, damage }] } (tiles lightest first, nearer first) or null when the unit can't move, is home, or no enemy
// unit can strike it where it stands. City volleys are left out here (moveExposure counts them).
function coverRough(state, unit, foes) {
  if (!unit || state.winner !== null || unit.owner !== state.current || unit.movesLeft <= 0) return null;
  const home = cityAt(state, unit.q, unit.r);
  if (home && home.owner === unit.owner) return null;
  const hit = (view, e, target) => previewAttack(view, { ...e, movesLeft: unitMove(view, e), hasAttacked: false }, target).damage;
  const at = key(unit.q, unit.r);
  const near = foes.filter((f) => f.reach.has(at));
  if (!near.length) return null;
  const here = near.reduce((n, f) => n + hit(state, f.e, unit), 0);
  const tiles = [];
  for (const [k, cost] of reachable(state, unit)) {
    const [q, r] = k.split(',').map(Number);
    if (q === unit.q && r === unit.r) continue;
    const tile = tileAt(state, q, r);
    if (!tile || !COVER_SPOT.terrain.includes(tile.terrain) || cityAt(state, q, r)) continue;
    const ghost = { ...unit, q, r, fortified: false };
    const view = { ...state, units: state.units.map((u) => (u.id === unit.id ? ghost : u)) };
    let damage = 0;
    for (const f of foes) if (f.reach.has(k)) damage += hit(view, f.e, ghost);
    if (here - damage >= COVER_SPOT.minGain) tiles.push({ q, r, terrain: tile.terrain, cost, damage });
  }
  tiles.sort((x, y) => x.damage - y.damage || x.cost - y.cost || x.q - y.q || x.r - y.r);
  return tiles.length ? { here, tiles } : null;
}

// The unit among `units` (own units of one player) whose cover spot cuts the most damage, skipping the ids in
// `skip`; lowest id first on a tie. The units are ranked by the quick estimate and only the best few
// (COVER_SPOT.checks) get the exact check. Returns { unit, spot } or null.
export function coverTip(state, units, visible = null, explored = null, skip = new Set()) {
  if (!units.length) return null;
  const foes = coverFoes(state, units[0].owner, visible);
  const ranked = units.filter((u) => !skip.has(u.id))
    .map((u) => ({ u, rough: coverRough(state, u, foes) }))
    .filter((x) => x.rough)
    .sort((a, b) => (b.rough.here - b.rough.tiles[0].damage) - (a.rough.here - a.rough.tiles[0].damage) || a.u.id - b.u.id);
  let best = null;
  for (const { u } of ranked.slice(0, COVER_SPOT.checks)) {
    const spot = coverSpot(state, u, visible, explored, foes);
    if (spot && (!best || spot.gain > best.spot.gain || (spot.gain === best.spot.gain && u.id < best.unit.id))) best = { unit: u, spot };
  }
  return best;
}

// "🌲 Take cover in the forest: up to −2 HP next turn instead of −6 here" – a cover spot as one line ('' without one).
export function coverText(spot) {
  if (!spot) return '';
  const where = spot.terrain === 'forest' ? 'in the forest' : 'on the hills';
  const risk = spot.hereFatal ? ', enough to destroy it' : '';
  const gain = spot.damage ? `up to −${spot.damage} HP next turn instead of −${spot.here} here${spot.hereFatal ? ' (enough to destroy it)' : ''}`
    : `out of reach of visible enemies next turn (up to −${spot.here} HP here${risk})`;
  return `${COVER_SPOT.icons[spot.terrain]} Take cover ${where}: ${gain}`;
}

// ---------- enemy reach ----------
// What a visible foreign unit could do next turn, as `viewer` sees it: the tiles it could move to with
// full movement (`moves`), the tiles it could strike from any of them (`strikes`, as the threat overlay
// counts them), the viewer's units it could attack there with the preview damage (hardest hit first,
// `fatal` when the hit alone would destroy the unit) and the viewer's cities it could walk into.
// Only explored tiles are listed, so it reveals no unknown land. `visible` / `explored` are Sets of
// tile keys (null = sees all). Returns null for the viewer's own units and units it can't see.
// Changes nothing.
export function enemyReach(state, unit, viewer, visible = null, explored = null) {
  if (!unit || unit.owner === viewer || (visible && !visible.has(key(unit.q, unit.r)))) return null;
  const knows = (q, r) => !explored || explored.has(key(q, r));
  const ghost = { ...unit, movesLeft: unitMove(state, unit), hasAttacked: false };
  const here = key(unit.q, unit.r);
  const moves = new Set([...searchMoves(state, ghost).result.keys()]
    .filter((k) => k !== here && knows(...k.split(',').map(Number))));
  const strikes = strikeReach(state, unit, { knows });
  const targets = state.units
    .filter((o) => o.owner === viewer && strikes.has(key(o.q, o.r)))
    .map((o) => {
      const damage = previewAttack(state, ghost, o).damage;
      return { id: o.id, damage, fatal: damage >= o.hp };
    })
    .sort((a, b) => b.fatal - a.fatal || b.damage - a.damage || a.id - b.id);
  const cities = state.cities
    .filter((c) => c.owner === viewer && moves.has(key(c.q, c.r)))
    .map((c) => c.id);
  return { moves, strikes, targets, cities };
}

// "Next turn it can move to 8 tiles and strike 2 of your units: Ivo −4 HP (could fall), Archer −3 HP;
// it could walk into Brno." – the reach as one line.
export function reachText(state, reach) {
  const parts = [`Next turn it can move to ${reach.moves.size} tile${reach.moves.size === 1 ? '' : 's'}`];
  if (reach.targets.length) {
    const n = reach.targets.length;
    const list = reach.targets.map((t) => {
      const o = getUnit(state, t.id);
      return `${o.name || UNIT_TYPES[o.type].name} −${t.damage} HP${t.fatal ? ' (could fall)' : ''}`;
    }).join(', ');
    parts[0] += ` and strike ${n} of your units: ${list}`;
  } else {
    parts[0] += ' – none of your units is within its reach';
  }
  let text = parts[0];
  if (reach.cities.length) {
    const names = reach.cities.map((id) => state.cities.find((c) => c.id === id).name).join(' and ');
    text += `; it could walk into ${names}`;
  }
  return `${text}.`;
}

// ---------- strike planner ----------
// Which of `player`'s units could still attack the enemy `target` this turn, and how hard. For each unit
// that hasn't attacked (and didn't force-march) every tile it could stand on – where it is, or any tile in
// this turn's reach that isn't a foreign city – within its range of the target is tried with previewAttack
// on a copy of the board where the unit stands there (a move drops fortification and counts towards a
// charge, flankers are the units standing now). Each unit keeps its best tile: a kill first, then the best
// trade (damage minus counter), then staying put, then the shorter move. Units are then given their tiles
// best strike first, and a tile taken by one unit is not offered to another, so the plan can be carried out
// as listed. Returns null for a target the player can't see, for own units and outside the player's turn,
// else { strikes: [{ id, q, r, moved, cost, damage, counter, kills, dies, kind }], total, hp, enough }
// – `total` sums the damages (each strike as if alone, so flanks gained on the way are not counted).
// `visible` = Set of tile keys the player sees (null = sees all). `exclude` = a Set of own unit ids that must
// not take part (the AI keeps its garrisons and retreating units out). Changes nothing.
export function strikePlan(state, target, player, visible = null, exclude = null) {
  if (!target || target.owner === player || state.winner !== null || state.current !== player) return null;
  if (visible && !visible.has(key(target.q, target.r))) return null;
  const options = [];
  for (const u of state.units) {
    if (u.owner !== player || u.hp <= 0 || u.hasAttacked || u.marched || (exclude && exclude.has(u.id))) continue;
    const spots = [[key(u.q, u.r), 0], ...searchMoves(state, u).result];
    const list = [];
    for (const [k, cost] of spots) {
      const [q, r] = k.split(',').map(Number);
      const dist = distance({ q, r }, target);
      if (dist < 1 || dist > rangeAt(state, u, { q, r })) continue;
      const moved = q !== u.q || r !== u.r;
      const city = moved && cityAt(state, q, r);
      if (city && city.owner !== player) continue; // walking in would take the city, not strike
      const ghost = moved ? { ...u, q, r, movesLeft: u.movesLeft - cost, fortified: false } : u;
      const view = moved ? { ...state, units: state.units.map((o) => (o.id === u.id ? ghost : o)) } : state;
      const p = previewAttack(view, ghost, target);
      list.push({ id: u.id, q, r, moved, cost, damage: p.damage, counter: p.counter, kills: p.kills, dies: p.dies, kind: attackOutlook(view, ghost, target) });
    }
    if (!list.length) continue;
    list.sort(strikeOrder);
    options.push(list);
  }
  // best units first; each takes its best tile nobody has taken yet
  options.sort((a, b) => strikeOrder(a[0], b[0]));
  const taken = new Set();
  const strikes = [];
  for (const list of options) {
    const pick = list.find((s) => !s.moved || !taken.has(key(s.q, s.r)));
    if (!pick) continue;
    taken.add(key(pick.q, pick.r));
    strikes.push(pick);
  }
  return strikeSequence(state, target, strikes);
}

// Strike order: plays the chosen strikes one after another on a copy of the board. Every unit that has to
// move steps onto its tile first (so it already flanks the target for the others), then at each step the
// best strike left is made against the target as it is by then (wounded, with the flankers still alive) –
// a killing blow first, then a safe one, then the best trade. Strikes after the target falls are `spare`;
// `total` counts no more than the target's HP. Each strike gets its `order` (1, 2, …) and the damage, counter and outlook it would have at that point.
// Not counted: the target's promotion mid-sequence and aimed shots on the way.
function strikeSequence(state, target, chosen) {
  const units = state.units.map((u) => ({ ...u }));
  const sim = { ...state, units };
  for (const st of chosen) {
    if (!st.moved) continue;
    const u = units.find((x) => x.id === st.id);
    u.q = st.q; u.r = st.r;
    u.movesLeft -= st.cost;
    u.moved = true;
    delete u.fortified;
  }
  const foe = units.find((x) => x.id === target.id);
  const left = [...chosen];
  const strikes = [];
  let total = 0;
  while (left.length) {
    const priced = left.map((st) => {
      const u = units.find((x) => x.id === st.id);
      const p = previewAttack(sim, u, foe);
      return { ...st, damage: p.damage, counter: p.counter, kills: p.kills, dies: p.dies, flank: p.flank, kind: attackOutlook(sim, u, foe) };
    });
    priced.sort(strikeOrder);
    const next = priced[0];
    left.splice(left.findIndex((x) => x.id === next.id), 1);
    if (foe.hp <= 0) { strikes.push({ ...chosen.find((x) => x.id === next.id), order: strikes.length + 1, spare: true }); continue; }
    total += next.damage;
    foe.hp = Math.max(0, foe.hp - next.damage);
    const u = units.find((x) => x.id === next.id);
    u.hp -= foe.hp > 0 ? next.counter : 0;
    if (u.hp <= 0) units.splice(units.indexOf(u), 1); // a fallen striker flanks no more
    strikes.push({ ...next, order: strikes.length + 1, spare: false });
  }
  return { strikes, total: Math.min(total, target.hp), hp: target.hp, enough: strikes.length > 0 && foe.hp <= 0 };
}

// Better strike first: a kill, then a safe attacker, then the best trade, more damage, staying put, a
// shorter move, then the lowest unit id and tile (so the answer is stable).
function strikeOrder(a, b) {
  return (b.kills - a.kills) || (a.dies - b.dies) || ((b.damage - b.counter) - (a.damage - a.counter))
    || (b.damage - a.damage) || (a.moved - b.moved) || (a.cost - b.cost) || (a.id - b.id) || (a.q - b.q) || (a.r - b.r);
}

// "Your strikes this turn, in this order: 1. Archer −4 HP after a move, 2. Ivo −6 HP (destroys it, flank
// +10 %) – together −10 of its 10 HP, enough to destroy it (move first, then strike)." – the plan as one line;
// a single strike is not numbered, strikes after the kill are only counted as not needed.
export function strikeText(state, plan) {
  if (!plan.strikes.length) return 'None of your units can strike it this turn.';
  const needed = plan.strikes.filter((s) => !s.spare);
  const numbered = needed.length > 1;
  const named = needed.slice(0, STRIKES.listMax).map((s) => {
    const u = getUnit(state, s.id);
    const notes = [];
    if (s.kills) notes.push('destroys it');
    else if (s.dies) notes.push(`takes −${s.counter}, would fall`);
    else if (s.counter) notes.push(`takes −${s.counter}`);
    if (numbered && s.flank) notes.push(`flank +${Math.round(s.flank * 100)} %`);
    return `${numbered ? `${s.order}. ` : ''}${u.name || UNIT_TYPES[u.type].name} −${s.damage} HP${s.moved ? ' after a move' : ''}${notes.length ? ` (${notes.join(', ')})` : ''}`;
  });
  const more = needed.length - named.length;
  let text = `Your strikes this turn${numbered ? ', in this order' : ''}: ${named.join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
  if (numbered) {
    text += ` – together −${plan.total} of its ${plan.hp} HP${plan.enough ? ', enough to destroy it' : ''}`;
    if (plan.strikes.some((s) => s.moved)) text += ' (move first, then strike)';
  }
  const spare = plan.strikes.length - needed.length;
  if (spare) text += `; ${spare} more ${spare === 1 ? 'unit isn\'t' : 'units aren\'t'} needed`;
  return `${text}.`;
}

// Carries out the strike plan against the enemy `targetId`: every unit of the plan that must move steps onto its
// tile first (spare ones too – the plan counts them as flankers), then the needed strikes are made in the plan's order (strikes not needed after the kill are not
// made). Each strike is checked again at its turn: a unit gone or no longer able to strike is skipped, the target
// gone ends it, and a strike that would now cost the striker its life when the plan didn't say so stops the rest
// (something changed on the way, e.g. an aimed shot). Only for a plan of 2+ strikes. Returns null when there is
// nothing to carry out, else { moved, struck, planned, destroyed, stopped } – `stopped` = the unit id that held back.
export function carryOutStrikes(state, targetId, player, visible = null, exclude = null) {
  const target = getUnit(state, targetId);
  const plan = strikePlan(state, target, player, visible, exclude);
  const needed = plan ? plan.strikes.filter((s) => !s.spare) : [];
  if (needed.length < 2) return null;
  const out = { moved: 0, struck: 0, planned: needed.length, destroyed: false, stopped: null };
  // every planned mover steps in, spare ones too: the plan's numbers count their flank
  for (const st of plan.strikes) {
    if (!st.moved) continue;
    const u = getUnit(state, st.id);
    if (u && moveUnit(state, u.id, st.q, st.r)) out.moved++;
  }
  for (const st of needed) {
    const foe = getUnit(state, targetId);
    if (!foe) break;
    const u = getUnit(state, st.id);
    if (!u || !attackTargets(state, u).includes(foe)) continue;
    if (previewAttack(state, u, foe).dies && !st.dies) { out.stopped = u.id; break; }
    if (attack(state, u.id, foe.id)) out.struck++;
  }
  out.destroyed = !getUnit(state, targetId);
  return out;
}

// "Strike plan carried out: 2 of 2 strikes – the enemy Warrior is destroyed." – the result as one line.
export function carryOutText(state, res, targetName) {
  const strikes = `${res.struck} of ${res.planned} strike${res.planned === 1 ? '' : 's'}`;
  const end = res.destroyed ? ` – the enemy ${targetName} is destroyed` : ` – the enemy ${targetName} still stands`;
  const held = res.stopped ? `; ${unitTitle(getUnit(state, res.stopped))} held back – the strike would now cost it its life` : '';
  return `Strike plan carried out: ${strikes}${end}${held}.`;
}

function hpFactor(unit) {
  return 0.5 + 0.5 * (unit.hp / UNIT_TYPES[unit.type].hp);
}

// ---------- actions (return true/false on success) ----------

// `extra` is merged into the new unit before the spawn event (e.g. a move order from a rally point).
export function spawnUnit(state, type, owner, q, r, xp = 0, extra = {}) {
  const t = UNIT_TYPES[type];
  const unit = {
    ...extra,
    id: state.nextUnitId++,
    type,
    owner,
    q,
    r,
    hp: t.hp,
    movesLeft: 0,
    hasAttacked: true,
    xp,
    born: state.turn, // service record: the turn it joined the army
  };
  nameHero(state, unit); // e.g. an academy recruit starts as a Veteran
  state.units.push(unit);
  emit(state, { type: 'spawn', unit: { ...unit } });
  updateExplored(state, owner);
  return unit;
}

export function moveUnit(state, unitId, q, r) {
  const unit = getUnit(state, unitId);
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  const path = pathTo(state, unit, q, r);
  if (!path) return false;
  const cost = reachable(state, unit).get(key(q, r));
  rememberCities(state, unit.owner); // what it saw from where it stood, before it walks off
  emit(state, { type: 'move', unitId: unit.id, path });
  unit.q = q;
  unit.r = r;
  unit.movesLeft = Math.max(0, unit.movesLeft - cost);
  unit.moved = true;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.skip; // moving a skipped unit means it is wanted after all
  delete unit.goto; // a manual move cancels a move order (followOrder puts it back)
  delete unit.explore; // … and an explore order (followExplore puts it back)
  delete unit.pursuit; // a pursuit is a single step (or lost once the unit moves otherwise)
  fireOverwatch(state, unit, path); // aiming enemy archers shoot as the unit walks into their range
  const city = cityAt(state, q, r);
  if (city && city.owner !== unit.owner) {
    const prev = city.owner;
    if (prev !== null) rememberCities(state, prev); // the old owner's last look from the city
    city.owner = unit.owner;
    delete city.rally; // the old owner's rally point means nothing to the new one
    delete city.focus; // … nor does their focus
    delete city.order; // … nor their recruit order
    delete city.buildOrder; // … nor what they were saving up for
    delete city.siege; // the ring is broken – the conquerors stand inside
    city.size = Math.max(1, citySize(city) - GROWTH.captureLoss); // a conquered city shrinks …
    city.growth = 0; // … and starts growing anew
    if (prev !== null) city.unrest = UNREST.turns; // the people of a conquered city resist (neutral ones join willingly)
    else delete city.unrest;
    const sack = prev === null ? 0 : sackGold(state, prev, city); // counted before the gold moves
    const epithetBefore = epithetOf(unit);
    unit.taken = (unit.taken || 0) + 1; // service record
    const ev = { type: 'capture', cityId: city.id, owner: unit.owner, size: city.size, unrest: cityUnrest(city), unitId: unit.id, taken: unit.taken };
    if (sack) Object.assign(ev, { sack, from: prev });
    emit(state, ev);
    if (sack) { state.gold[prev] -= sack; state.gold[unit.owner] += sack; }
    countStat(state, 'captures', unit.owner);
    const loot = factionOf(state, unit.owner).captureGold || 0;
    state.gold[unit.owner] += loot;
    const where = { by: unit.owner, at: [city], also: prev === null ? [] : [prev] };
    const extras = [loot ? `loot ${loot} gold` : '', sack ? `sacked ${sack} gold from the ${PLAYERS[prev].name} treasury` : ''].filter(Boolean);
    addLog(state, `${PLAYERS[unit.owner].name}: captured ${city.name}${extras.length ? ` (${extras.join(', ')})` : ''}`, where);
    const capital = city.capital && prev !== null;
    const what = prev === null ? `neutral ${city.name}` : capital ? `${whose(prev)} capital` : `${whose(prev)} ${city.name}`;
    addMilestone(state, capital ? 'capital' : 'capture', unit.owner, `${cap(whose(unit.owner))} ${unitTitle(unit)} took ${what}`, where);
    const epithet = noteEpithet(state, unit, epithetBefore, where);
    if (epithet) ev.epithet = epithet;
    if (prev !== null) checkWinner(state);
  }
  if (tileAt(state, q, r).ruin && state.winner === null) exploreRuin(state, unit);
  updateExplored(state, unit.owner);
  return true;
}

// ---------- swapping places ----------
// Two neighbouring own units trade tiles in one step, so a fresh unit can relieve a wounded one at the
// front line (normally the front tile is occupied and the back unit can only walk around it).
// Both need a move left; each pays the step cost into the other's tile (a single step is always allowed
// with any points left, as for the first step of a normal move).

// Can `unit` swap places with `other` right now?
export function canSwap(state, unit, other) {
  if (!unit || !other || unit.id === other.id || state.winner !== null) return false;
  if (unit.owner !== state.current || other.owner !== unit.owner) return false;
  if (distance(unit, other) !== 1 || unit.movesLeft <= 0 || other.movesLeft <= 0) return false;
  if (unit.hasAttacked || other.hasAttacked) return false;
  return !cityForbidden(state, unit, other.q, other.r) && !cityForbidden(state, other, unit.q, unit.r);
}

// Own units the unit could swap with now (for the panel and the map highlight).
export function swapPartners(state, unit) {
  if (!unit) return [];
  return state.units.filter((o) => canSwap(state, unit, o));
}

// Swaps the two units. Emits two one-step move events (replayable, animated, undoable like a move).
export function swapUnits(state, unitId, otherId) {
  const a = getUnit(state, unitId);
  const b = getUnit(state, otherId);
  if (!canSwap(state, a, b)) return false;
  const pa = { q: a.q, r: a.r };
  const pb = { q: b.q, r: b.r };
  const costA = stepCost(state, pa, pb, a);
  const costB = stepCost(state, pb, pa, b);
  emit(state, { type: 'move', unitId: a.id, path: [pa, pb], swap: b.id });
  emit(state, { type: 'move', unitId: b.id, path: [pb, pa], swap: a.id });
  for (const [u, to, cost] of [[a, pb, costA], [b, pa, costB]]) {
    u.q = to.q;
    u.r = to.r;
    u.movesLeft = Math.max(0, u.movesLeft - cost);
    u.moved = true;
    delete u.fortified;
    delete u.sentry;
    delete u.goto;
    delete u.explore;
  }
  addLog(state, `${PLAYERS[a.owner].name}: ${UNIT_TYPES[a.type].name} and ${UNIT_TYPES[b.type].name} swapped places`, {
    by: a.owner, at: [pa, pb],
  });
  updateExplored(state, a.owner);
  return true;
}

export function attack(state, attackerId, defenderId) {
  const a = getUnit(state, attackerId);
  const d = getUnit(state, defenderId);
  if (!a || !d || a.owner !== state.current || state.winner !== null) return false;
  if (!attackTargets(state, a).includes(d)) return false;
  delete a.fortified; // attacking leaves the fortification before the fight
  delete a.sentry;
  delete a.goto;
  const res = previewAttack(state, a, d);
  const keep = movesAfterAttack(state, a); // hit and run: skirmishers keep some moves to pull back
  d.hp -= res.damage;
  a.hasAttacked = true;
  a.movesLeft = keep;
  if (keep > 0) a.raided = true; // marks the hit-and-run until the end of the turn
  a.moved = true;
  const epithetsBefore = [epithetOf(a), epithetOf(d)];
  a.battles = (a.battles || 0) + 1; // service record: both sides fought one more battle
  d.battles = (d.battles || 0) + 1;
  const aName = unitTitle(a);
  const dName = unitTitle(d);
  // the fight is seen by both participants and anyone who sees at least one of the tiles (computed before units are lost)
  const fight = { by: a.owner, at: [{ q: a.q, r: a.r }, { q: d.q, r: d.r }], also: [d.owner] };
  fight.seen = seenBy(state, fight);
  const ev = { type: 'attack', attackerId: a.id, defenderId: d.id, damage: res.damage, counter: 0, killed: d.hp <= 0, died: false, movesLeft: keep };
  if (res.breach) {
    // the stone hits the walls before anything else happens, whoever survives
    const city = cityAt(state, d.q, d.r);
    const fresh = !cityBreach(city);
    city.breach = BREACH.turns;
    ev.breach = { cityId: city.id, turns: BREACH.turns };
    if (fresh) ev.breach.fresh = true;
  }
  emit(state, ev);
  if (d.hp <= 0) {
    const chase = pursuitFrom(state, a, d); // computed while the defender still stands there
    removeUnit(state, d.id);
    if (chase) { a.pursuit = chase; ev.pursuit = { ...chase }; }
    const bounty = payBounty(state, a.owner, d, ev); // counted before the kill: the hero's own kills
    a.kills = (a.kills || 0) + 1;
    rememberHero(state, d, 'fell');
    addLog(state, `${PLAYERS[a.owner].name}: ${aName} destroyed ${dName}${bountyNote(bounty)}`, fight);
    killMilestones(state, a, d, fight);
    markWanted(state, a, d, ev, fight);
    countStat(state, 'kills', a.owner);
    countStat(state, 'losses', d.owner);
    ev.promoted = gainXp(state, a, XP.attack + XP.kill);
  } else {
    a.hp -= res.counter;
    ev.counter = res.counter;
    ev.died = a.hp <= 0;
    addLog(state, `${PLAYERS[a.owner].name}: ${aName} attacks ${dName} (−${res.damage}, counter −${res.counter})`, fight);
    if (a.hp <= 0) {
      removeUnit(state, a.id);
      const bounty = payBounty(state, d.owner, a, ev);
      d.kills = (d.kills || 0) + 1;
      rememberHero(state, a, 'fell');
      addLog(state, `${aName} fell in battle${bountyNote(bounty)}`, fight);
      killMilestones(state, d, a, fight);
      markWanted(state, d, a, ev, fight);
      countStat(state, 'kills', d.owner);
      countStat(state, 'losses', a.owner);
    } else {
      ev.promoted = gainXp(state, a, XP.attack);
    }
    ev.defenderPromoted = gainXp(state, d, XP.defend);
  }
  // resulting values, so replaying the event is exact even with a promotion
  ev.attackerHp = a.hp;
  ev.attackerXp = a.xp;
  ev.defenderHp = d.hp;
  ev.defenderXp = d.xp;
  if (a.name) ev.attackerName = a.name;
  if (d.name) ev.defenderName = d.name;
  if (a.kills) ev.attackerKills = a.kills;
  if (d.kills) ev.defenderKills = d.kills;
  ev.attackerBattles = a.battles;
  ev.defenderBattles = d.battles;
  // a by-name earned in this fight (counted after the kill, the promotion and its name)
  const aEpithet = noteEpithet(state, a, epithetsBefore[0], fight);
  const dEpithet = noteEpithet(state, d, epithetsBefore[1], fight);
  if (aEpithet) ev.attackerEpithet = aEpithet;
  if (dEpithet) ev.defenderEpithet = dEpithet;
  if (ev.breach && ev.breach.fresh) {
    const city = state.cities.find((c) => c.id === ev.breach.cityId);
    addLog(state, `${PLAYERS[a.owner].name}: ${aName} breached the walls of ${city.name}`, fight);
  }
  checkWinner(state);
  return true;
}

export function buyUnit(state, cityId, type) {
  const city = state.cities.find((c) => c.id === cityId);
  const t = UNIT_TYPES[type];
  if (!city || !t || city.owner !== state.current || state.winner !== null) return false;
  const cost = unitCost(state, city, type);
  if (state.gold[state.current] < cost || unitAt(state, city.q, city.r)) return false;
  state.gold[state.current] -= cost;
  const xp = hasBuilding(city, 'academy') ? BUILDING_EFFECTS.academyXp : 0; // academy: starts as a Veteran
  // rally point: the recruit gets a move order there and sets off at the start of the next turn
  const goal = rallyTarget(state, city);
  const extra = goal ? { goto: goal } : {};
  delete city.order; // recruiting here fulfils a waiting order
  spawnUnit(state, type, state.current, city.q, city.r, xp, extra);
  addLog(state, `${PLAYERS[state.current].name}: recruited ${t.name} (${city.name})`, { by: state.current, at: [city] });
  return true;
}

// ---------- levy ----------
// A grown city can trade a size for a free warrior on its tile – an emergency defence when gold runs out.

// Why the city can't levy right now (a short text for the panel), or null when it can.
export function levyProblem(state, city) {
  if (state.winner !== null) return 'the game is over';
  if (!city || city.owner === null || city.owner !== state.current) return 'not your city';
  if (cityUnrest(city)) return 'the city is in unrest';
  if (citySize(city) < LEVY.minSize) return `the city must be size ${LEVY.minSize} or more`;
  if (unitAt(state, city.q, city.r)) return 'the city is occupied';
  return null;
}

export function canLevy(state, city) {
  return levyProblem(state, city) === null;
}

// The current player levies a unit in an own city: the city shrinks, the unit appears like a recruit.
export function levy(state, cityId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!canLevy(state, city)) return false;
  city.size = Math.max(1, citySize(city) - LEVY.sizeCost);
  city.growth = 0;
  emit(state, { type: 'levy', cityId, size: city.size, player: city.owner });
  const goal = rallyTarget(state, city);
  spawnUnit(state, LEVY.type, city.owner, city.q, city.r, 0, goal ? { goto: goal } : {});
  addLog(state, `${PLAYERS[city.owner].name}: levied a ${UNIT_TYPES[LEVY.type].name} in ${city.name} (size ${city.size})`, { by: city.owner, at: [city] });
  return true;
}

// ---------- recruit orders ----------
// city.order = a unit type the player ordered in a city that couldn't recruit it right away (not enough gold,
// or the city tile is taken). At the start of the owner's turn, after income and random events, the order is
// bought like a normal recruit as soon as there is gold and room; until then it waits. Recruiting anything in
// the city fulfils the order. A captured city loses it. Player comfort – the AI recruits directly.

// Why the current player can't order `type` in the city (a short text), or null when they can.
export function recruitOrderProblem(state, city, type) {
  if (state.winner !== null) return 'the game is over';
  if (!city || city.owner === null || city.owner !== state.current) return 'not your city';
  if (!Object.hasOwn(UNIT_TYPES, type)) return 'unknown unit';
  return null;
}

// Places (or replaces) the order of an own city. Returns false when nothing changed.
export function setRecruitOrder(state, cityId, type) {
  const city = state.cities.find((c) => c.id === cityId);
  if (recruitOrderProblem(state, city, type) !== null || city.order === type) return false;
  city.order = type;
  return true;
}

export function clearRecruitOrder(state, cityId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city || city.owner !== state.current || !city.order) return false;
  delete city.order;
  return true;
}

// What stops the city's order from being bought now: 'occupied', 'gold' or null (it would be bought).
export function recruitOrderBlocker(state, city) {
  if (!city || !city.order || city.owner === null) return null;
  if (unitAt(state, city.q, city.r)) return 'occupied';
  if (state.gold[city.owner] < unitCost(state, city, city.order)) return 'gold';
  return null;
}

// Order line for the panel and the tooltip, or '' without an order.
export function recruitOrderText(state, city) {
  if (!city || !city.order || city.owner === null) return '';
  const name = UNIT_TYPES[city.order].name;
  const cost = unitCost(state, city, city.order);
  const why = recruitOrderBlocker(state, city);
  const wait = why === 'occupied' ? ' – waits until the city tile is free'
    : why === 'gold' ? ` – waits for gold (${state.gold[city.owner]}/${cost})` : '';
  return `Ordered: ${name} (${cost} gold), bought at the start of your turn${wait}`;
}

// Start of the player's turn: every order that has gold and room is bought, cities in id order.
// Emits an 'order' event before the recruit's 'spawn'. Returns the fulfilled orders.
export function fillRecruitOrders(state, player) {
  const done = [];
  if (state.winner !== null || state.current !== player) return done;
  for (const city of [...state.cities].sort((a, b) => a.id - b.id)) {
    if (city.owner !== player || !city.order || recruitOrderBlocker(state, city)) continue;
    const type = city.order;
    const cost = unitCost(state, city, type);
    emit(state, { type: 'order', cityId: city.id, player, unitType: type, cost });
    if (buyUnit(state, city.id, type)) done.push({ cityId: city.id, type, cost });
  }
  return done;
}

// ---------- build orders ----------
// city.buildOrder = a building the player is saving up for in an own city that can't afford it yet. At the start
// of the owner's turn, after income, events and recruit orders, it goes up as soon as the treasury holds its cost;
// until then it waits. Building it by hand fulfils the order, a captured city loses it. One per city; another
// building replaces it. Player comfort – the AI builds directly.

// Why the current player can't save up for `building` in the city (a short text), or null when they can.
export function buildOrderProblem(state, city, building) {
  if (state.winner !== null) return 'the game is over';
  if (!city || city.owner === null || city.owner !== state.current) return 'not your city';
  if (!Object.hasOwn(BUILDINGS, building)) return 'unknown building';
  if (hasBuilding(city, building)) return 'already built';
  return null;
}

// Places (or replaces) the build order of an own city. Returns false when nothing changed.
export function setBuildOrder(state, cityId, building) {
  const city = state.cities.find((c) => c.id === cityId);
  if (buildOrderProblem(state, city, building) !== null || city.buildOrder === building) return false;
  city.buildOrder = building;
  return true;
}

export function clearBuildOrder(state, cityId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city || city.owner !== state.current || !city.buildOrder) return false;
  delete city.buildOrder;
  return true;
}

// Gold still missing for the city's build order (0 = it goes up at the start of the next turn), or null without one.
export function buildOrderShortfall(state, city) {
  if (!city || !city.buildOrder || city.owner === null) return null;
  return Math.max(0, buildingCost(state, city.owner, city.buildOrder) - state.gold[city.owner]);
}

// Build order line for the panel and the tooltip, or '' without one.
export function buildOrderText(state, city) {
  const short = buildOrderShortfall(state, city);
  if (short === null) return '';
  const cost = buildingCost(state, city.owner, city.buildOrder);
  const wait = short ? ` – waits for gold (${state.gold[city.owner]}/${cost}, ${short} more)` : '';
  return `Saving up for: ${BUILDINGS[city.buildOrder].name} (${cost} gold), built at the start of your turn${wait}`;
}

// Start of the player's turn: every build order the treasury can pay for goes up, cities in id order (so when
// gold runs short, the lower id gets it first). Emits a 'buildOrder' event before the 'build'. Returns the fulfilled orders [{ cityId, building, cost }].
export function fillBuildOrders(state, player) {
  const done = [];
  if (state.winner !== null || state.current !== player) return done;
  for (const city of [...state.cities].sort((a, b) => a.id - b.id)) {
    if (city.owner !== player || !city.buildOrder || buildOrderShortfall(state, city)) continue;
    const building = city.buildOrder;
    const cost = buildingCost(state, player, building);
    emit(state, { type: 'buildOrder', cityId: city.id, player, building, cost }); // for the turn banner
    if (build(state, city.id, building)) done.push({ cityId: city.id, building, cost });
  }
  return done;
}

// ---------- rally points ----------
// city.rally = { q, r }: units recruited in the city get a move order to that tile (see buyUnit),
// so a stream of recruits walks to the front without a click each. Player-only comfort – the AI moves
// its own recruits. A captured city loses its rally point.

// Cheapest path from the city to (q, r) over tiles its owner has explored and that are passable;
// units are ignored (they move). Returns [{q,r}…] including both ends, or null.
export function rallyPath(state, city, q, r) {
  if (!city || city.owner === null) return null;
  const explored = exploredTiles(state, city.owner);
  const target = key(q, r);
  if (!explored.has(target) || !isPassable(state, q, r) || (city.q === q && city.r === r)) return null;
  const best = new Map([[key(city.q, city.r), 0]]);
  const parent = new Map();
  const frontier = [{ q: city.q, r: city.r, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (key(cur.q, cur.r) === target) break;
    for (const n of neighbors(cur.q, cur.r)) {
      const k = key(n.q, n.r);
      if (!explored.has(k) || !isPassable(state, n.q, n.r)) continue;
      const cost = cur.cost + stepCost(state, cur, n);
      if (best.has(k) && best.get(k) <= cost) continue;
      best.set(k, cost);
      parent.set(k, key(cur.q, cur.r));
      frontier.push({ q: n.q, r: n.r, cost });
    }
  }
  if (!best.has(target)) return null;
  const path = [];
  for (let k = target; k !== undefined; k = parent.get(k)) {
    const [pq, pr] = k.split(',').map(Number);
    path.unshift({ q: pq, r: pr });
  }
  return path;
}

// Can the current player set the rally point of this city to (q, r)? An own city, an explored
// passable tile other than the city itself, reachable over known land.
export function canRally(state, city, q, r) {
  return !!city && city.owner === state.current && state.winner === null && !!rallyPath(state, city, q, r);
}

// Where a recruit of the city should march: the rally point, or – when an own unit already stands
// there – the nearest tile around it that is free of own units and reachable (rings 1 and 2, in a
// fixed order). null = no rally point or no room.
export function rallyTarget(state, city) {
  if (!city || !city.rally) return null;
  const { q, r } = city.rally;
  const free = (t) => {
    const o = unitAt(state, t.q, t.r);
    return !(o && o.owner === city.owner) && !!rallyPath(state, city, t.q, t.r);
  };
  if (free({ q, r })) return { q, r };
  const seen = new Set([key(q, r)]);
  let ring = [{ q, r }];
  for (let d = 1; d <= 2; d++) {
    const next = [];
    for (const t of ring) {
      for (const n of neighbors(t.q, t.r)) {
        const k = key(n.q, n.r);
        if (seen.has(k) || !tileAt(state, n.q, n.r)) continue;
        seen.add(k);
        next.push(n);
      }
    }
    const spot = next.find(free);
    if (spot) return { q: spot.q, r: spot.r };
    ring = next;
  }
  return null;
}

export function setRally(state, cityId, q, r) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!canRally(state, city, q, r)) return false;
  city.rally = { q, r };
  return true;
}

export function clearRally(state, cityId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city || city.owner !== state.current || !city.rally) return false;
  delete city.rally;
  return true;
}

// ---------- unit upgrades ----------

// Price of upgrading the unit to type `to` in the city it stands in (see UPGRADE in rules.js).
export function upgradeCost(state, unit, to) {
  const city = cityAt(state, unit.q, unit.r);
  if (!city) return null;
  return Math.max(UPGRADE.min, unitCost(state, city, to) - UNIT_TYPES[unit.type].cost + UPGRADE.fee);
}

// Upgrade options of a unit right now: [{ type, cost, affordable }]. Empty unless the unit is the current
// player's, stands in an own city and hasn't moved or attacked this turn (a fortified unit may still upgrade).
export function upgradeOptions(state, unit) {
  if (!unit || unit.owner !== state.current || state.winner !== null || unit.moved || unit.hasAttacked) return [];
  const city = cityAt(state, unit.q, unit.r);
  if (!city || city.owner !== unit.owner) return [];
  return (UPGRADES[unit.type] || []).map((type) => {
    const cost = upgradeCost(state, unit, type);
    return { type, cost, affordable: state.gold[unit.owner] >= cost };
  });
}

// Retrains the unit into type `to`: keeps XP and the HP share (rounded up), ends its turn. Returns true/false.
export function upgradeUnit(state, unitId, to) {
  const unit = getUnit(state, unitId);
  const opt = upgradeOptions(state, unit).find((o) => o.type === to);
  if (!opt || !opt.affordable) return false;
  const from = unit.type;
  state.gold[unit.owner] -= opt.cost;
  unit.hp = Math.max(1, Math.ceil((unit.hp / UNIT_TYPES[from].hp) * UNIT_TYPES[to].hp));
  unit.type = to;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.sentry;
  delete unit.goto;
  emit(state, { type: 'upgrade', unitId: unit.id, from, to, hp: unit.hp });
  const city = cityAt(state, unit.q, unit.r);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[from].name} retrained as ${UNIT_TYPES[to].name} (${city.name})`,
    { by: unit.owner, at: [city] });
  return true;
}

// ---------- disbanding ----------

// Gold returned for disbanding the unit where it stands now: a share of the base price in an own city, else 0.
export function disbandRefund(state, unit) {
  const city = cityAt(state, unit.q, unit.r);
  if (!city || city.owner !== unit.owner) return 0;
  return Math.floor(UNIT_TYPES[unit.type].cost * DISBAND.refundShare);
}

// Whether the unit can be disbanded right now: an own unit of the current player while the game runs.
export function canDisband(state, unit) {
  return !!unit && unit.owner === state.current && state.winner === null;
}

// Dismisses the unit (see DISBAND in rules.js). Returns the refunded gold, or false if not allowed.
export function disbandUnit(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canDisband(state, unit)) return false;
  const refund = disbandRefund(state, unit);
  state.gold[unit.owner] += refund;
  removeUnit(state, unit.id);
  rememberHero(state, unit, 'disbanded');
  emit(state, { type: 'disband', unitId: unit.id, owner: unit.owner, refund, q: unit.q, r: unit.r });
  const city = cityAt(state, unit.q, unit.r);
  addLog(state, `${PLAYERS[unit.owner].name}: disbanded ${unitTitle(unit)}${refund ? ` (${city.name}, +${refund} gold)` : ''}`,
    { by: unit.owner, at: [unit] });
  return refund;
}

// Builds a building in an own city. Returns true/false on success.
export function build(state, cityId, building) {
  const city = state.cities.find((c) => c.id === cityId);
  const b = BUILDINGS[building];
  if (!city || !b || city.owner !== state.current || state.winner !== null) return false;
  const cost = buildingCost(state, state.current, building);
  if (hasBuilding(city, building) || state.gold[state.current] < cost) return false;
  state.gold[state.current] -= cost;
  city.buildings = [...(city.buildings || []), building];
  if (city.buildOrder === building) delete city.buildOrder; // building it fulfils the build order
  emit(state, { type: 'build', cityId, building });
  addLog(state, `${PLAYERS[state.current].name}: built ${b.name} (${city.name})`, { by: state.current, at: [city] });
  return true;
}

// The end-of-turn steps for the player whose turn it is, before play passes on: walls shoot, Elites teach,
// units heal (or freeze), one-turn states lapse, vengeance runs down. Also used by turnWrapUp on a copy.
function closeTurn(state) {
  rememberAll(state);
  cityVolleys(state, state.current);
  mentorUnits(state, state.current);
  const frozen = [];
  // heal units of the player ending the turn (winter frost instead outside own territory)
  for (const u of state.units.filter((x) => x.owner === state.current)) {
    const { hp, frost } = turnHeal(state, u);
    u.hp = hp;
    if (frost) frozen.push(u);
    delete u.marched; // a forced march lasts only for the turn it was made in
    delete u.raided; // … and so does a hit and run
    delete u.pursuit; // … and a pursuit
    delete u.skip; // … and skipping it
  }
  expireVengeance(state, state.current);
  if (frozen.length) {
    addLog(state, `${PLAYERS[state.current].name}: winter frost – ${frozen.length} ${frozen.length === 1 ? 'unit' : 'units'} outside home lost HP`, {
      by: state.current, at: frozen,
    });
  }
}

export function endTurn(state) {
  if (state.winner !== null) return false;
  closeTurn(state);
  state.current = (state.current + 1) % PLAYERS.length;
  if (state.current === 0) {
    state.turn++;
    recoverPillaged(state);
    growSaplings(state);
    recordHistory(state);
    if (seasonStarted(state)) {
      const k = seasonKind(state);
      addLog(state, `${k.icon} ${k.name} has come: ${k.text}`);
    }
  }
  calmCities(state, state.current);
  mendWalls(state, state.current);
  starveCities(state, state.current);
  growCities(state, state.current);
  state.gold[state.current] += incomeOf(state, state.current);
  for (const u of state.units.filter((x) => x.owner === state.current)) {
    u.movesLeft = unitMove(state, u);
    u.hasAttacked = false;
    u.moved = false;
    delete u.overwatch; // an aim lasts until its owner's next turn
  }
  if (state.happenings) rollHappening(state, state.current);
  fillRecruitOrders(state, state.current); // after income and events, so a harvest can pay for it
  fillBuildOrders(state, state.current); // … and after the recruits: a defender first, then the saved-for building
  rememberAll(state);
  return true;
}

// ---------- end-of-turn forecast ----------

// What ending the turn will do at once for `player` – only on their own turn while the game goes on, else null.
// The end-of-turn steps (closeTurn) are played on a copy and compared: own units healed or bitten by the
// frost, lessons from Elites, the walls' shots at enemies in sight (shots into the fog stay hidden), hunts
// whose time runs out. Nothing in `state` changes.
export function turnWrapUp(state, player = 0) {
  if (state.winner !== null || state.current !== player) return null;
  const copy = cloneState(state);
  copy.events = [];
  closeTurn(copy);
  const seen = visibleTiles(state, player);
  const heal = [], frost = [], hunts = [];
  for (const u of state.units) {
    const after = copy.units.find((x) => x.id === u.id);
    if (!after) continue;
    if (u.owner === player && after.hp > u.hp) heal.push({ unitId: u.id, from: u.hp, to: after.hp });
    if (u.owner === player && after.hp < u.hp) frost.push({ unitId: u.id, from: u.hp, to: after.hp });
    if (u.wanted && u.wanted.by === player && !after.wanted) hunts.push({ unitId: u.id, hero: u.wanted.hero });
  }
  const lessons = copy.events.filter((e) => e.type === 'mentor')
    .map((e) => ({ unitId: e.unitId, mentorId: e.mentorId, promoted: !!e.promoted }));
  const volleys = copy.events.filter((e) => e.type === 'volley' && seen.has(key(e.q, e.r)))
    .map((e) => ({ cityId: e.cityId, unitId: e.unitId, damage: e.damage, hp: e.hp }));
  const explored = exploredTiles(state, player);
  const open = openGatesAfterTurn(copy, player, seen, explored);
  return { heal, frost, lessons, volleys, hunts, danger: dangerAfterTurn(copy, player, seen, explored), open, spare: spareRecruits(state, player, open), kills: killsLeft(state, player, seen) };
}

// Sure kills left: the own units that could still destroy a visible enemy this turn and survive the blow back –
// from where they stand, or after a move this turn (shots of aiming archers in sight on the way, the charge and
// the terrain of the new tile counted; never onto a foreign city, which the move would take). One entry per unit,
// its best strike: from where it stands before a move, a bounty first, then the weakest target, then the fewest
// HP lost. Bounties first, then strikes from where the unit stands, then the lowest id:
// [{ unitId, targetId, q, r, moved, damage, counter }] – (q, r) is where it strikes from. `seen` = tile keys
// the player sees (default: computed). Changes nothing.
export function killsLeft(state, player, seen = null) {
  if (state.winner !== null || state.current !== player) return [];
  seen = seen || visibleTiles(state, player);
  const foes = state.units.filter((e) => e.owner !== player && seen.has(key(e.q, e.r)));
  if (!foes.length) return [];
  const aiming = foes.some((e) => e.overwatch);
  const out = [];
  for (const u of state.units) {
    if (u.owner !== player || u.hasAttacked || u.marched || u.overwatch) continue;
    let best = null;
    const consider = (view, striker, moved) => {
      const range = rangeAt(view, striker);
      for (const t of foes) {
        if (distance(t, striker) > range) continue;
        const p = previewAttack(view, striker, t);
        if (!p.kills || p.dies) continue;
        const c = { unitId: u.id, targetId: t.id, q: striker.q, r: striker.r, moved, damage: p.damage, counter: p.counter, bounty: p.bounty, hp: t.hp };
        if (!best || better(c, best)) best = c;
      }
    };
    const better = (a, b) => (a.moved !== b.moved ? !a.moved : a.bounty !== b.bounty ? a.bounty > b.bounty
      : a.hp !== b.hp ? a.hp < b.hp : a.counter !== b.counter ? a.counter < b.counter : a.targetId < b.targetId);
    consider(state, u, false);
    if (!best && u.movesLeft > 0) {
      for (const [k, cost] of reachable(state, u)) {
        const [q, r] = k.split(',').map(Number);
        if (q === u.q && r === u.r) continue;
        const city = cityAt(state, q, r);
        if (city && city.owner !== player) continue;
        if (!foes.some((t) => distance(t, { q, r }) <= rangeAt(state, u, { q, r }))) continue;
        let hp = u.hp;
        if (aiming) hp -= aimShots(state, u, pathTo(state, u, q, r), seen).reduce((n, s) => n + s.damage, 0);
        const ghost = { ...u, q, r, hp, movesLeft: Math.max(0, u.movesLeft - cost), moved: true };
        delete ghost.fortified;
        delete ghost.sentry;
        consider({ ...state, units: state.units.map((x) => (x.id === u.id ? ghost : x)) }, ghost, true);
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.bounty - a.bounty || a.moved - b.moved || a.unitId - b.unitId)
    .map(({ bounty, hp, ...k }) => k);
}

// "🗡 an enemy Warrior could still be destroyed" / "🗡 2 enemies could still be destroyed", or '' when none.
export function killsLeftText(state, kills) {
  if (!kills?.length) return '';
  const targets = [...new Set(kills.map((k) => k.targetId))];
  if (targets.length > 1) return `${WRAP_UP.killIcon} ${targets.length} enemies could still be destroyed`;
  const t = getUnit(state, targets[0]);
  return `${WRAP_UP.killIcon} an enemy ${t ? UNIT_TYPES[t.type].name : 'unit'} could still be destroyed`;
}

// The unit panel line of a unit with a sure kill left: "🗡 Sure kill: it can destroy the enemy Warrior (3 HP)
// from where it stands (−1 HP back)." / "… after a move to the marked tile …", or '' when it has none.
export function killLeftText(state, kills, unitId) {
  const k = kills?.find((x) => x.unitId === unitId);
  if (!k) return '';
  const t = getUnit(state, k.targetId);
  if (!t) return '';
  const what = t.name ? `hero ${t.name} the ${UNIT_TYPES[t.type].name}` : `enemy ${UNIT_TYPES[t.type].name}`;
  const where = k.moved ? 'after a move to the marked tile' : 'from where it stands';
  const back = k.counter ? ` (−${k.counter} HP back)` : ' (no blow back)';
  return `${WRAP_UP.killIcon} Sure kill: it can destroy the ${what} (${t.hp} HP) ${where}${back}.`;
}

// Keyboard city cycling (] / [): the id of the own city after (dir > 0) or before (dir < 0) `fromId` in the
// cities panel order – capitals first, then by id – wrapping around. When `fromId` is no own city (nothing
// selected, an enemy city), ] starts at the first and [ at the last. null when the player holds no city.
export function cycleCity(state, player, fromId, dir = 1) {
  const own = state.cities.filter((c) => c.owner === player)
    .sort((a, b) => (!!b.capital - !!a.capital) || a.id - b.id);
  if (!own.length) return null;
  const step = dir < 0 ? -1 : 1;
  const at = own.findIndex((c) => c.id === fromId);
  const i = at < 0 ? (step > 0 ? 0 : own.length - 1) : (at + step + own.length) % own.length;
  return own[i].id;
}

// Recruit-ready cycling (} / {): the own cities that could still recruit a unit right now – the spare-gold check
// (free city tile, no waiting recruit order, gold for the cheapest unit there), capitals first, then by id. Empty
// once the game is over. `ids` lets the caller pass the end-of-turn forecast's order (open gates first), so the
// keys and the ⚑ button walk the same list. Returns the id after (or before) `fromId`, wrapping around; anything
// not in the list starts at the first (or the last). null when no city can recruit. Pure.
export function readyCities(state, player) {
  if (state.winner !== null) return [];
  return spareRecruits(state, player).map((s) => s.cityId);
}

export function cycleReadyCity(state, player, fromId, dir = 1, ids = readyCities(state, player)) {
  if (!ids.length) return null;
  const step = dir < 0 ? -1 : 1;
  const at = ids.indexOf(fromId);
  const i = at < 0 ? (step > 0 ? 0 : ids.length - 1) : (at + step + ids.length) % ids.length;
  return ids[i];
}

// Suggested recruit (=): buys the ★ pick of the advisor (suggestRecruit) in the city `cityId` when it can recruit,
// otherwise in the first city of `ids` (the recruit-ready order, open gates first) that has a pick. Only for the side
// whose turn it is. Returns { cityId, type } of the purchase, or null when nothing could be bought (state untouched).
export function recruitSuggested(state, player, cityId, ids = readyCities(state, player)) {
  if (state.winner !== null || state.current !== player) return null;
  const own = (id) => state.cities.find((c) => c.id === id && c.owner === player);
  for (const id of [cityId, ...ids.filter((i) => i !== cityId)]) {
    const city = own(id);
    if (!city || city.order) continue; // a waiting order is bought at the start of the next turn
    const pick = suggestRecruit(state, player, city);
    if (pick && buyUnit(state, city.id, pick.type)) return { cityId: city.id, type: pick.type };
  }
  return null;
}

// Suggested building (*): the first building of ADVISOR.buildOrder the own city `city` lacks whose cost still leaves
// ADVISOR.buildReserve gold for a recruit. Returns { building, cost } or null (not own, game over, nothing fits). Pure.
export function suggestBuilding(state, player, city) {
  if (state.winner !== null || !city || city.owner !== player) return null;
  const gold = state.gold[player];
  for (const b of ADVISOR.buildOrder) {
    const cost = buildingCost(state, player, b);
    if (!hasBuilding(city, b) && cost + ADVISOR.buildReserve <= gold) return { building: b, cost };
  }
  return null;
}

// The advisor's build pick across all own cities: buildings in ADVISOR.buildOrder first, then cities (capitals first,
// then by id) – so the most useful building goes up where it is still missing. { cityId, building, cost } or null. Pure.
export function buildPlan(state, player) {
  if (state.winner !== null) return null;
  const cities = state.cities.filter((c) => c.owner === player).sort((a, b) => (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || a.id - b.id);
  const gold = state.gold[player];
  for (const b of ADVISOR.buildOrder) {
    const cost = buildingCost(state, player, b);
    const c = cities.find((x) => !hasBuilding(x, b) && cost + ADVISOR.buildReserve <= gold);
    if (c) return { cityId: c.id, building: b, cost };
  }
  return null;
}

// Build the suggested building (*): suggestBuilding in the city `cityId` when it is own and has one, otherwise the
// advisor's pick (buildPlan). Only for the side whose turn it is. Returns { cityId, building } or null (state untouched).
export function buildSuggested(state, player, cityId) {
  if (state.winner !== null || state.current !== player) return null;
  const city = state.cities.find((c) => c.id === cityId && c.owner === player);
  const here = suggestBuilding(state, player, city);
  const pick = here ? { cityId: city.id, building: here.building } : buildPlan(state, player);
  if (!pick || !build(state, pick.cityId, pick.building)) return null;
  return { cityId: pick.cityId, building: pick.building };
}

// Enemy cycling (/ forward, \ back): the enemy units the player sees right now, nearest to
// any own unit first (to the own capital when the army is gone), then by id – so a walk starts with the closest
// danger. Returns the id after (or before) `fromId`, wrapping around; anything not in the list starts at the
// first (or the last). Null when no enemy is in sight. Pure.
export function visibleEnemies(state, player) {
  const seen = visibleTiles(state, player);
  const own = state.units.filter((u) => u.owner === player);
  const anchors = own.length ? own : state.cities.filter((c) => c.owner === player && c.capital);
  const near = (e) => (anchors.length ? Math.min(...anchors.map((a) => distance(a, e))) : 0);
  return state.units
    .filter((e) => e.owner !== player && seen.has(key(e.q, e.r)))
    .map((e) => ({ e, d: near(e) }))
    .sort((a, b) => a.d - b.d || a.e.id - b.e.id)
    .map(({ e }) => e);
}

export function cycleEnemy(state, player, fromId, dir = 1) {
  const list = visibleEnemies(state, player);
  if (!list.length) return null;
  const step = dir < 0 ? -1 : 1;
  const at = list.findIndex((e) => e.id === fromId);
  const i = at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length;
  return list[i].id;
}

// Spare gold: the own cities that could still recruit a unit this turn – the city tile is free, there is no
// waiting recruit order (that one is bought at the start of the next turn anyway) and the gold pays for at least
// the cheapest unit there. Cities an enemy could walk into (`open`) first, then capitals, then the lowest id:
// [{ cityId, cost, guards }] – cost = the cheapest recruit there, guards = recruiting would close an open gate.
function spareRecruits(state, player, open = []) {
  const gold = state.gold[player];
  const gates = new Set(open.map((o) => o.cityId));
  const out = [];
  for (const c of state.cities) {
    if (c.owner !== player || c.order || unitAt(state, c.q, c.r)) continue;
    const cost = Math.min(...Object.keys(UNIT_TYPES).map((t) => unitCost(state, c, t)));
    if (gold >= cost) out.push({ cityId: c.id, cost, guards: gates.has(c.id), capital: !!c.capital });
  }
  return out.sort((a, b) => b.guards - a.guards || b.capital - a.capital || a.cityId - b.cityId).map(({ capital, ...o }) => o);
}

// "⚑ 31 gold unspent – Oakford can still recruit" (names up to two cities, then a count; "… could guard Oakford"
// when every such city is an open gate), or '' when no city can recruit.
export function spareGoldText(state, spare) {
  if (!spare?.length) return '';
  const names = spare.map((s) => state.cities.find((c) => c.id === s.cityId).name);
  const what = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.length} cities`;
  const gold = state.gold[state.cities.find((c) => c.id === spare[0].cityId).owner];
  const verb = spare.every((s) => s.guards) ? `could recruit a guard in ${what}` : `${what} can still recruit`;
  return `${WRAP_UP.spareIcon} ${gold} gold unspent – ${verb}`;
}

// Open gates: the own cities with nobody inside once the turn is over (`after` = the board after closeTurn) that a
// visible enemy able to capture could walk into next turn – terrain, roads, zones of control and the units in the
// way counted, as enemyReach sees it (scouts never take cities). Capitals first, then the lowest id:
// [{ cityId, attackers, nearestId }] – nearestId is the closest such enemy (then the lowest id).
function openGatesAfterTurn(after, player, seen, explored) {
  const empty = after.cities.filter((c) => c.owner === player && !unitAt(after, c.q, c.r));
  if (!empty.length) return [];
  const foes = after.units.filter((e) => e.owner !== player && seen.has(key(e.q, e.r)) && empty.some((c) => distance(c, e) <= unitMove(after, e) / ROAD_COST));
  const known = new Set([...explored, ...seen]); // what is in sight now counts as known even before it is remembered
  const reach = foes.map((e) => ({ e, cities: new Set(enemyReach(after, e, player, seen, known)?.cities || []) }));
  const out = [];
  for (const c of empty) {
    const by = reach.filter((x) => x.cities.has(c.id)).map((x) => x.e)
      .sort((a, b) => distance(a, c) - distance(b, c) || a.id - b.id);
    if (by.length) out.push({ cityId: c.id, attackers: by.length, nearestId: by[0].id, capital: !!c.capital });
  }
  return out.sort((a, b) => b.capital - a.capital || a.cityId - b.cityId).map(({ capital, ...o }) => o);
}

// The city panel line of an open city: "🚪 Nobody guards Oakford once your turn ends – an enemy Horseman 2 tiles
// away (and 1 more) could walk in next turn.", or '' when it isn't open.
export function openGateText(state, open, cityId, spare = null) {
  const o = open?.find((x) => x.cityId === cityId);
  if (!o) return '';
  const guard = spare?.some((s) => s.cityId === cityId) ? ' Recruiting a unit here would close the gate.' : '';
  const city = state.cities.find((c) => c.id === cityId);
  const e = getUnit(state, o.nearestId);
  const d = distance(e, city);
  const more = o.attackers > 1 ? ` (and ${o.attackers - 1} more)` : '';
  return `${WRAP_UP.openIcon} Nobody guards ${city.name} once your turn ends – an enemy ${UNIT_TYPES[e.type].name} ${d} tile${d === 1 ? '' : 's'} away${more} could walk in next turn.${guard}`;
}

// "🚪 Oakford could be taken next turn" (names up to two cities, then a count), or '' when none is open.
export function openGatesText(state, open) {
  if (!open?.length) return '';
  const names = open.map((o) => state.cities.find((c) => c.id === o.cityId).name);
  const what = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.length} cities`;
  return `${WRAP_UP.openIcon} ${what} could be taken next turn`;
}

// Last look: the own units that visible enemies could destroy next turn where they will stand once the turn is
// over (`after` = the board after closeTurn, so healing, frost and wall shots count). A quick sum of every
// reaching enemy's blow first, the exact exposure (moveExposure) only for a unit that could fall. The priciest
// unit first, then the lowest id: [{ unitId, damage, attackers }].
function dangerAfterTurn(after, player, seen, explored) {
  const know = { sees: (x, y) => seen.has(key(x, y)), knows: () => true };
  const foes = after.units.filter((e) => e.owner !== player && seen.has(key(e.q, e.r)))
    .map((e) => ({ e, reach: strikeReach(after, e, know) }));
  if (!foes.length) return [];
  const out = [];
  for (const u of after.units) {
    if (u.owner !== player) continue;
    const k = key(u.q, u.r);
    const hits = foes.filter((f) => f.reach.has(k));
    if (!hits.length) continue;
    const rough = hits.reduce((n, { e }) => n + previewAttack(after, { ...e, movesLeft: unitMove(after, e), hasAttacked: false }, u).damage, 0);
    if (rough < u.hp) continue;
    const exp = moveExposure(after, u, u.q, u.r, seen, explored);
    if (exp.fatal) out.push({ unitId: u.id, damage: exp.damage, attackers: exp.attackers.length, cost: UNIT_TYPES[u.type].cost });
  }
  return out.sort((a, b) => b.cost - a.cost || a.unitId - b.unitId).map(({ cost, ...d }) => d);
}

// Short parts for the end-turn line: "☠ 1 unit could fall next turn", "🚪 Oakford could be taken next turn",
// "⚑ 31 gold unspent – Oakford can still recruit", "🗡 2 enemies could still be destroyed", "✚ 3 units heal (+5 HP)", "❄ 1 unit loses 1 HP to the frost", …; [] when
// ending the turn changes nothing worth saying.
export function wrapUpParts(w, state = null) {
  if (!w) return [];
  const units = (n) => `${n} ${n === 1 ? 'unit' : 'units'}`;
  const sum = (list) => list.reduce((t, x) => t + Math.abs(x.to - x.from), 0);
  const parts = [];
  if (w.danger?.length) parts.push(`${WRAP_UP.dangerIcon} ${units(w.danger.length)} could fall next turn`);
  if (w.open?.length) parts.push(state ? openGatesText(state, w.open) : `${WRAP_UP.openIcon} ${w.open.length} ${w.open.length === 1 ? 'city' : 'cities'} could be taken next turn`);
  if (w.spare?.length) parts.push(state ? spareGoldText(state, w.spare) : `${WRAP_UP.spareIcon} ${w.spare.length} ${w.spare.length === 1 ? 'city' : 'cities'} can still recruit`);
  if (w.kills?.length) {
    const n = new Set(w.kills.map((k) => k.targetId)).size;
    parts.push(state ? killsLeftText(state, w.kills) : `${WRAP_UP.killIcon} ${n} ${n === 1 ? 'enemy' : 'enemies'} could still be destroyed`);
  }
  if (w.heal.length) parts.push(`✚ ${units(w.heal.length)} ${w.heal.length === 1 ? 'heals' : 'heal'} (+${sum(w.heal)} HP)`);
  if (w.frost.length) parts.push(`❄ ${units(w.frost.length)} ${w.frost.length === 1 ? 'loses' : 'lose'} ${sum(w.frost)} HP to the frost`);
  if (w.lessons.length) {
    const up = w.lessons.filter((l) => l.promoted).length;
    parts.push(`${MENTOR.icon} ${w.lessons.length} ${w.lessons.length === 1 ? 'lesson' : 'lessons'}${up ? ` (${up} ${up === 1 ? 'promotion' : 'promotions'})` : ''}`);
  }
  if (w.volleys.length) {
    const dmg = w.volleys.reduce((t, v) => t + v.damage, 0);
    parts.push(`${WRAP_UP.volleyIcon} walls hit ${w.volleys.length} ${w.volleys.length === 1 ? 'enemy' : 'enemies'} (−${dmg} HP)`);
  }
  if (w.hunts.length) parts.push(`${VENGEANCE.icon} ${w.hunts.length === 1 ? 'the hunt for 1 unit ends' : `the hunts for ${w.hunts.length} units end`}`);
  return parts;
}

// ---------- animation speed (viewer preference) ----------

// The speed entry for a saved preference id. Without a valid saved choice the system "reduce motion"
// setting picks 'off', otherwise 'normal'.
export function animSpeedOf(id, reducedMotion = false) {
  return ANIM_SPEEDS.find((s) => s.id === id) || ANIM_SPEEDS.find((s) => s.id === (reducedMotion ? 'off' : 'normal'));
}

// The next speed after `id` (normal → fast → off → normal).
export function nextAnimSpeed(id) {
  const i = ANIM_SPEEDS.findIndex((s) => s.id === id);
  return ANIM_SPEEDS[(i + 1) % ANIM_SPEEDS.length];
}

// ---------- wall volley ----------

// The enemy unit a city's walls would shoot now, or null: an owned city with walls, an enemy unit within
// VOLLEY.range that still has more than VOLLEY.minHp; the weakest first, then the lowest id.
export function volleyTarget(state, city) {
  if (city.owner === null || !wallsStand(city)) return null;
  const targets = state.units.filter((u) => u.owner !== city.owner && distance(u, city) <= VOLLEY.range && u.hp > VOLLEY.minHp);
  targets.sort((a, b) => a.hp - b.hp || a.id - b.id);
  return targets[0] || null;
}

// End of the player's turn: each of their walled cities shoots once. Emits 'volley' events.
export function cityVolleys(state, player) {
  for (const city of state.cities.filter((c) => c.owner === player)) {
    const u = volleyTarget(state, city);
    if (!u) continue;
    const damage = Math.min(VOLLEY.damage, u.hp - VOLLEY.minHp);
    u.hp -= damage;
    emit(state, { type: 'volley', cityId: city.id, player, unitId: u.id, victim: u.owner, damage, hp: u.hp, q: u.q, r: u.r });
    addLog(state, `${PLAYERS[player].name}: the walls of ${city.name} hit ${UNIT_TYPES[u.type].name} (−${damage})`, {
      by: player, also: [u.owner], at: [city],
    });
  }
}

// ---------- taking aim (overwatch) ----------
// unit.overwatch = true: the unit gave up its turn to aim (see OVERWATCH in rules.js). Cleared when it shoots
// or at the start of its owner's next turn.

// Why the unit can't take aim now (a short reason), or null when it can.
export function aimProblem(state, unit) {
  if (!unit) return 'no unit';
  if (state.winner !== null) return 'the game is over';
  if (!OVERWATCH.types.includes(unit.type)) return 'only archers can take aim';
  if (unit.owner !== state.current) return 'not your turn';
  if (unit.overwatch) return 'already aiming';
  if (unit.moved || unit.hasAttacked) return 'it has already acted this turn';
  return null;
}

export const canAim = (state, unit) => aimProblem(state, unit) === null;

// Takes aim: the unit's turn ends (a fortified unit stays fortified), it wakes from watch and drops its orders.
// Emits a replayable 'aim' event.
export function takeAim(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canAim(state, unit)) return false;
  unit.overwatch = true;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.sentry;
  delete unit.goto;
  delete unit.explore;
  emit(state, { type: 'aim', unitId: unit.id });
  return true;
}

// Tiles an aiming unit covers: passable tiles within its attack range (not its own).
export function aimTiles(state, archer) {
  const out = new Set();
  if (!archer || !archer.overwatch) return out;
  const range = rangeAt(state, archer);
  for (const t of Object.values(state.tiles)) {
    const d = distance(t, archer);
    if (d > 0 && d <= range && TERRAIN[t.terrain].passable) out.add(key(t.q, t.r));
  }
  return out;
}

// The shots aiming enemies would fire at `unit` walking `path` (path[0] = where it starts, never shot at).
// Each aiming enemy fires once, at the first tile of the path within its range, with the damage of a normal
// attack on the unit standing there unfortified; the shots never take it below OVERWATCH.minHp (an archer
// that would do nothing keeps its aim). `visible` (a Set of tile keys) limits it to archers the viewer sees.
// Returns [{ archerId, q, r, damage, hp }] in the order they are fired; changes nothing.
export function aimShots(state, unit, path, visible = null) {
  const shots = [];
  if (!unit || !path || path.length < 2 || state.winner !== null) return shots;
  const archers = state.units
    .filter((a) => a.overwatch && a.owner !== unit.owner && (!visible || visible.has(key(a.q, a.r))))
    .sort((a, b) => a.id - b.id);
  if (!archers.length) return shots;
  const fired = new Set();
  let hp = unit.hp;
  for (const step of path.slice(1)) {
    for (const a of archers) {
      if (fired.has(a.id) || distance(a, step) > rangeAt(state, a)) continue;
      if (hp <= OVERWATCH.minHp) return shots;
      const target = { ...unit, q: step.q, r: step.r, hp };
      delete target.fortified;
      const damage = Math.min(previewAttack(state, a, target).damage, hp - OVERWATCH.minHp);
      fired.add(a.id);
      hp -= damage;
      shots.push({ archerId: a.id, q: step.q, r: step.r, damage, hp });
    }
  }
  return shots;
}

// Warning for the move tooltip / touch confirmation: what aiming enemies the viewer sees would shoot on the way
// to (q, r) – '' when nobody would.
export function aimWarning(state, unit, q, r, visible = null) {
  const shots = aimShots(state, unit, pathTo(state, unit, q, r), visible);
  if (!shots.length) return '';
  const hp = shots.reduce((n, s) => n + s.damage, 0);
  return `🎯 ${shots.length === 1 ? 'An aiming archer shoots' : `${shots.length} aiming archers shoot`} on the way: −${hp} HP`;
}

// Carries out the shots at a unit that has just walked `path` (called by moveUnit). Emits 'overwatch' events.
function fireOverwatch(state, unit, path) {
  for (const s of aimShots(state, unit, path)) {
    const a = getUnit(state, s.archerId);
    delete a.overwatch;
    unit.hp = s.hp;
    emit(state, { type: 'overwatch', archerId: a.id, player: a.owner, unitId: unit.id, victim: unit.owner, damage: s.damage, hp: s.hp, q: s.q, r: s.r });
    addLog(state, `${PLAYERS[a.owner].name}: aiming ${unitTitle(a)} shot ${unitTitle(unit)} on the move (−${s.damage})`, {
      by: a.owner, also: [unit.owner], at: [a, { q: s.q, r: s.r }],
    });
  }
}

// ---------- road building ----------
// A built road works like a road from the map (tile.road) – both sides can use it; `tile.roadBuilt` only
// remembers that it was built during the game.

// Can the unit lay a road on the tile it stands on? An own unit of the current player (any kind) that hasn't
// attacked and has moves left, on a roadless tile of its own territory that is not a city.
// `affordable` = also checks the gold.
export function canBuildRoad(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.road || cityAt(state, unit.q, unit.r)) return false;
  if (territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  return !affordable || state.gold[unit.owner] >= ROADWORK.gold;
}

// Own road tiles and own cities next to the tile: a new road there joins the network (used by the AI and the panel).
export function roadLinks(state, q, r) {
  return neighbors(q, r).filter((n) => {
    const t = tileAt(state, n.q, n.r);
    return t && (t.road || cityAt(state, n.q, n.r));
  }).length;
}

// Lays a road under the unit. Returns the 'road' event or null when not allowed.
export function buildRoad(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canBuildRoad(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  tile.road = true;
  tile.roadBuilt = true;
  state.gold[unit.owner] -= ROADWORK.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'road', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: ROADWORK.gold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} built a road (−${ROADWORK.gold} gold)`, { by: unit.owner, at: [tile] });
  return ev;
}

// ---------- woodcutting ----------
// A felled forest turns into plains (until saplings are planted there); `tile.felled` remembers the trees that
// stood there (the stumps are drawn; "Same map again" restores the forest unless `tile.planted`, see planting).

// Can the unit fell the forest it stands on? An own unit of the current player (any kind) that hasn't
// attacked and has moves left, on a forest tile of its own territory that is not a city, a resource or a ruin.
export function canFell(state, unit) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.terrain !== 'forest' || tile.resource || tile.ruin || cityAt(state, unit.q, unit.r)) return false;
  return territoryOwner(state, unit.q, unit.r) === unit.owner;
}

// Fells the forest under the unit for timber gold. Returns the 'fell' event or null when not allowed.
export function fellForest(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canFell(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  tile.terrain = 'plains';
  tile.felled = true;
  state.gold[unit.owner] += TIMBER.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'fell', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: TIMBER.gold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} felled a forest (+${TIMBER.gold} gold)`, { by: unit.owner, at: [tile] });
  return ev;
}

// ---------- planting ----------
// tile.sapling = the round at whose start the saplings on these plains become a forest. A forest growing on a
// felled tile loses `felled` (the stumps are gone); one growing on plains of the map gets `tile.planted`, which
// stays even if it is felled again later – so `planted` means "plains on the map" and "Same map again" can
// restore every tile.

// Can the unit plant saplings on the tile it stands on? An own unit of the current player (any kind) that
// hasn't attacked and has moves left, on plains of its own territory without saplings, not a city, a resource
// or a ruin. `affordable` = also checks the gold.
export function canPlant(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.terrain !== 'plains' || tile.sapling !== undefined || tile.farm || tile.resource || tile.ruin) return false;
  if (cityAt(state, unit.q, unit.r) || territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  return !affordable || state.gold[unit.owner] >= PLANTING.gold;
}

// Rounds until the saplings on a tile have grown (0 = no saplings).
export function saplingRoundsLeft(state, tile) {
  return tile && tile.sapling !== undefined ? Math.max(1, tile.sapling - state.turn) : 0;
}

// Plants saplings under the unit. Returns the 'plant' event or null when not allowed.
export function plantForest(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canPlant(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  tile.sapling = state.turn + PLANTING.rounds;
  state.gold[unit.owner] -= PLANTING.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'plant', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: PLANTING.gold, until: tile.sapling };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} planted saplings (−${PLANTING.gold} gold, a forest in ${PLANTING.rounds} rounds)`, {
    by: unit.owner, at: [tile],
  });
  return ev;
}

// At the start of a round, saplings whose time has come grow into a forest (one chronicle line per owner,
// seen by the owner of the land and whoever sees the tiles).
function growSaplings(state) {
  const grown = new Map(); // territory owner (or null) -> tiles
  for (const t of Object.values(state.tiles)) {
    if (t.sapling === undefined || state.turn < t.sapling) continue;
    delete t.sapling;
    t.terrain = 'forest';
    if (t.felled) delete t.felled;
    else t.planted = true;
    const owner = territoryOwner(state, t.q, t.r);
    if (!grown.has(owner)) grown.set(owner, []);
    grown.get(owner).push(t);
  }
  for (const [owner, tiles] of grown) {
    const whose = owner === null ? 'Saplings' : `${PLAYERS[owner].name}: saplings`;
    addLog(state, `🌲 ${whose} grew into ${tiles.length === 1 ? 'a forest' : `${tiles.length} forests`}`, { by: owner, at: tiles });
  }
}

// ---------- farms ----------
// tile.farm = true: fields on plains next to a city (see FARMS in rules.js). A farm is kept when the city
// changes hands – it feeds whoever holds the city.

// Farm tiles next to the city that work right now: no unit of another player stands on them.
export function cityFarms(state, city) {
  return neighbors(city.q, city.r).map((n) => tileAt(state, n.q, n.r)).filter((t) => t && t.farm);
}
export function workingFarms(state, city) {
  if (city.owner === null) return [];
  return cityFarms(state, city).filter((t) => {
    const u = unitAt(state, t.q, t.r);
    return !u || u.owner === city.owner;
  }).slice(0, FARMS.perCity);
}

// Growth points the city gains per turn of its owner: its focus rate, plus one per working farm (up to
// FARMS.perCity) – but farms can't restart growth a focus halts.
export function growthRate(state, city) {
  const rate = cityFocus(city).growth;
  return rate ? rate + workingFarms(state, city).length : 0;
}

// Can the unit lay out a farm on the tile it stands on? An own unit of the current player (any kind) that
// hasn't attacked and has moves left, on plains of its own territory right next to an own city with room for
// another farm, without a farm or saplings, not a city, a resource or a ruin. `affordable` = also checks the gold.
export function canFarm(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.terrain !== 'plains' || tile.farm || tile.sapling !== undefined || tile.resource || tile.ruin) return false;
  if (cityAt(state, unit.q, unit.r) || territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  if (!farmCities(state, tile, unit.owner).length) return false;
  return !affordable || state.gold[unit.owner] >= FARMS.gold;
}

// Own cities next to the tile that still have room for a farm.
export function farmCities(state, tile, player) {
  return neighbors(tile.q, tile.r).map((n) => cityAt(state, n.q, n.r))
    .filter((c) => c && c.owner === player && cityFarms(state, c).length < FARMS.perCity);
}

// Lays out a farm under the unit. Returns the 'farm' event or null when not allowed.
export function buildFarm(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canFarm(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  const city = farmCities(state, tile, unit.owner)[0];
  tile.farm = true;
  state.gold[unit.owner] -= FARMS.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'farm', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: FARMS.gold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} laid out a farm by ${city.name} (−${FARMS.gold} gold)`, {
    by: unit.owner, at: [tile],
  });
  return ev;
}

// ---------- stockades ----------
// tile.stockade = true: a palisade (see STOCKADE in rules.js). It belongs to the land, not to a player: it
// shelters the units of whoever holds the territory it stands on.

// Does a stockade shelter the unit where it stands? Its tile has one, lies in the unit owner's territory and
// isn't a city (a city has its own walls).
export function stockadeShelters(state, unit) {
  const tile = unit && tileAt(state, unit.q, unit.r);
  if (!tile || !tile.stockade || cityAt(state, unit.q, unit.r)) return false;
  return territoryOwner(state, unit.q, unit.r) === unit.owner;
}

// Defense bonus of a stockade for the unit (0 when it isn't sheltered, or against a siege engine).
export function stockadeBonus(state, unit, attacker = null) {
  if (attacker && UNIT_TYPES[attacker.type].siege) return 0;
  return stockadeShelters(state, unit) ? STOCKADE.defBonus : 0;
}

// Can the unit raise a stockade on the tile it stands on? An own unit of the current player (any kind) that
// hasn't attacked and has moves left, on a tile of its own territory without a stockade, not a city or a ruin.
// `affordable` = also checks the gold.
export function canStockade(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.stockade || tile.beacon || tile.ruin || cityAt(state, unit.q, unit.r)) return false;
  if (territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  return !affordable || state.gold[unit.owner] >= STOCKADE.gold;
}

// Raises a stockade under the unit. Returns the 'stockade' event or null when not allowed.
export function buildStockade(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canStockade(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  const city = state.cities.find((c) => c.id === territoryMap(state).get(key(tile.q, tile.r)));
  tile.stockade = true;
  state.gold[unit.owner] -= STOCKADE.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'stockade', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: STOCKADE.gold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} raised a stockade near ${city.name} (−${STOCKADE.gold} gold)`, {
    by: unit.owner, at: [tile],
  });
  return ev;
}

// Burns the enemy stockade under the unit (part of pillage): the palisade is gone, the raider takes a little loot.
function razeStockade(state, unit, tile, victim, city) {
  delete tile.stockade;
  state.gold[unit.owner] += STOCKADE.razeGold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'pillage', stockade: true, unitId: unit.id, player: unit.owner, victim, q: tile.q, r: tile.r, gold: STOCKADE.razeGold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} burnt down a stockade near ${city.name} (+${STOCKADE.razeGold} gold)`,
    { by: unit.owner, also: [victim], at: [tile] });
  return ev;
}

// ---------- beacons ----------
// tile.beacon = true: a watch fire (see BEACON in rules.js). Like a stockade it belongs to the land: whoever holds
// the territory it stands on sees around it.

// Owner of the land on a tile (player index, null for a neutral city, undefined outside any territory) – the
// same answer as territoryOwner, but without building the whole territory map (visibleTiles runs often).
export function landHolder(state, q, r) {
  const city = landCity(state, q, r);
  return city ? city.owner : undefined;
}

// The city whose territory the tile belongs to (null outside any territory) – territoryMap's answer for one tile.
function landCity(state, q, r) {
  if (tileAt(state, q, r)?.terrain === 'water') return null;
  let best = null;
  let bestD = Infinity;
  for (const c of state.cities) {
    const d = distance({ q, r }, c);
    if (d <= TERRITORY.radius && (d < bestD || (d === bestD && c.id < best.id))) { best = c; bestD = d; }
  }
  return best;
}

// How far a beacon on the tile lets its holder see (hills raise it like they raise a unit's sight).
export function beaconSight(tile) {
  return BEACON.sight + (tile.terrain === 'hills' ? VISION.hillsBonus : 0);
}

// Can the unit light a beacon on the tile it stands on? Same conditions as a stockade: an own unit of the current
// player that hasn't attacked and has moves left, on a tile of its own territory, not a city or a ruin, with no
// stockade or beacon yet. `affordable` = also checks the gold.
export function canBeacon(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || tile.beacon || tile.stockade || tile.ruin || cityAt(state, unit.q, unit.r)) return false;
  if (territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  return !affordable || state.gold[unit.owner] >= BEACON.gold;
}

// Tiles a beacon on the unit's tile would add to its owner's lasting watch (in sight of the fire, not watched by
// any own city or beacon – units march on, so they don't count) – a Set of keys; empty without fog.
export function beaconReveals(state, unit) {
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || !state.fog) return new Set();
  const seen = watchTiles(state, unit.owner);
  const out = new Set();
  const radius = beaconSight(tile);
  for (const t of Object.values(state.tiles)) {
    const k = key(t.q, t.r);
    if (distance(t, tile) <= radius && !seen.has(k)) out.add(k);
  }
  return out;
}

// Beacon alarm: the player's beacons (by who holds the land) with enemy units within the fire's sight. The fire
// watches its whole radius, so these enemies are in sight anyway – nothing hidden leaks. Computed, nothing stored:
// the map marks alarmed beacons while the enemy is there, the start-of-turn banner names them and units on watch
// within the fire's sight wake up (checkSentries). Returns [{ q, r, cityId, enemies: [unit ids, nearest first] }]
// in tile order.
export function beaconAlarms(state, player) {
  const out = [];
  if (state.winner !== null) return out;
  for (const t of Object.values(state.tiles)) {
    if (!t.beacon) continue;
    const city = landCity(state, t.q, t.r);
    if (!city || city.owner !== player) continue;
    const radius = beaconSight(t);
    const enemies = state.units
      .filter((u) => u.owner !== player && distance(u, t) <= radius)
      .sort((a, b) => distance(a, t) - distance(b, t) || a.id - b.id);
    if (enemies.length) out.push({ q: t.q, r: t.r, cityId: city.id, enemies: enemies.map((u) => u.id) });
  }
  return out;
}

// Banner line for an alarm: "🏮 The beacon near Oakford sees 2 enemies: Horseman, Warrior."
export function alarmText(state, alarm) {
  const city = state.cities.find((c) => c.id === alarm.cityId);
  const types = alarm.enemies.map((id) => UNIT_TYPES[getUnit(state, id).type].name);
  const n = types.length;
  return `🏮 The beacon near ${city.name} sees ${n === 1 ? 'an enemy' : `${n} enemies`}: ${joinList(countList(types))}.`;
}

// ['Warrior', 'Archer', 'Warrior'] → ['Warrior ×2', 'Archer'] (first appearance order).
function countList(names) {
  const counts = new Map();
  for (const n of names) counts.set(n, (counts.get(n) || 0) + 1);
  return [...counts].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n));
}

// The alarmed beacon whose fire sees the unit (nearest first), or null.
function alarmNear(state, alarms, unit) {
  let best = null;
  for (const a of alarms) {
    const d = distance(unit, a);
    if (d <= beaconSight(tileAt(state, a.q, a.r)) && (!best || d < distance(unit, best))) best = a;
  }
  return best;
}

// Lights a beacon under the unit. Returns the 'beacon' event or null when not allowed.
export function lightBeacon(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canBeacon(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  const city = state.cities.find((c) => c.id === territoryMap(state).get(key(tile.q, tile.r)));
  tile.beacon = true;
  state.gold[unit.owner] -= BEACON.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'beacon', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, gold: BEACON.gold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} lit a beacon near ${city.name} (−${BEACON.gold} gold)`, {
    by: unit.owner, at: [tile],
  });
  updateExplored(state, unit.owner);
  return ev;
}

// Burns the enemy beacon under the unit (part of pillage): the fire is out, the raider takes a little loot.
function razeBeacon(state, unit, tile, victim, city) {
  delete tile.beacon;
  state.gold[unit.owner] += BEACON.razeGold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'pillage', beacon: true, unitId: unit.id, player: unit.owner, victim, q: tile.q, r: tile.r, gold: BEACON.razeGold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} burnt down a beacon near ${city.name} (+${BEACON.razeGold} gold)`,
    { by: unit.owner, also: [victim], at: [tile] });
  return ev;
}

// ---------- pillage ----------
// tile.pillagedUntil = the round in which a pillaged resource works again (see PILLAGE in rules.js).

// Is the resource on this tile pillaged (out of use) right now?
export function isPillaged(state, tile) {
  return !!tile && tile.pillagedUntil !== undefined && state.turn < tile.pillagedUntil;
}

// Rounds until a pillaged resource works again (0 = it works).
export function pillageTurnsLeft(state, tile) {
  return isPillaged(state, tile) ? tile.pillagedUntil - state.turn : 0;
}

// At the start of a round, resources whose time is up recover (the field is removed to keep the state small).
function recoverPillaged(state) {
  for (const t of Object.values(state.tiles)) {
    if (t.pillagedUntil !== undefined && state.turn >= t.pillagedUntil) delete t.pillagedUntil;
  }
}

// Can the unit pillage the tile it stands on? An own unit of the current player that can still capture
// (not a scout), hasn't attacked and has moves left, on a working resource or a farm in another player's territory.
export function canPillage(state, unit) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (UNIT_TYPES[unit.type].noCapture || unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || cityAt(state, unit.q, unit.r)) return false;
  if (!tile.stockade && !tile.beacon && !tile.farm && (!tile.resource || isPillaged(state, tile))) return false;
  const realm = territoryOwner(state, unit.q, unit.r);
  return realm !== undefined && realm !== null && realm !== unit.owner;
}

// What pillaging the tile under the unit would do: 'stockade' (burn an enemy palisade – it goes first, it
// shelters the defenders), 'beacon' (put out an enemy watch fire), 'farm' (burn an enemy farm), 'resource' or null.
export function pillageKind(state, unit) {
  if (!canPillage(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  return tile.stockade ? 'stockade' : tile.beacon ? 'beacon' : tile.farm ? 'farm' : 'resource';
}

// Pillages the resource under the unit. Returns the 'pillage' event or null when not allowed.
export function pillage(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canPillage(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  const victim = territoryOwner(state, unit.q, unit.r);
  const city = state.cities.find((c) => c.id === territoryMap(state).get(key(tile.q, tile.r)));
  if (tile.stockade) return razeStockade(state, unit, tile, victim, city);
  if (tile.beacon) return razeBeacon(state, unit, tile, victim, city);
  if (tile.farm) return burnFarm(state, unit, tile, victim);
  // the owner misses exactly PILLAGE.turns of its own turns: if it moves before the pillager in a round, its
  // next turn is in the next round
  tile.pillagedUntil = state.turn + PILLAGE.turns + (victim < unit.owner ? 1 : 0);
  state.gold[unit.owner] += PILLAGE.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'pillage', unitId: unit.id, player: unit.owner, victim, q: tile.q, r: tile.r,
    resource: tile.resource, gold: PILLAGE.gold, until: tile.pillagedUntil };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} pillaged ${RESOURCES[tile.resource].name.toLowerCase()} near ${city.name} (+${PILLAGE.gold} gold, out of use for ${PILLAGE.turns} turns)`,
    { by: unit.owner, also: [victim], at: [tile] });
  return ev;
}

// Burns the enemy farm under the unit (part of pillage): the fields are gone for good, the raider takes a little
// loot. The chronicle names the city the farm fed (the nearest neighbouring city of the victim, else the realm's).
function burnFarm(state, unit, tile, victim) {
  const fed = neighbors(tile.q, tile.r).map((n) => cityAt(state, n.q, n.r)).find((c) => c && c.owner === victim)
    || state.cities.find((c) => c.id === territoryMap(state).get(key(tile.q, tile.r)));
  delete tile.farm;
  state.gold[unit.owner] += PILLAGE.farmGold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'pillage', farm: true, unitId: unit.id, player: unit.owner, victim, q: tile.q, r: tile.r, gold: PILLAGE.farmGold };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} burnt a farm by ${fed.name} (+${PILLAGE.farmGold} gold)`,
    { by: unit.owner, also: [victim], at: [tile] });
  return ev;
}

// Can the unit repair the tile it stands on? An own unit of the current player (any kind) that hasn't attacked
// and has moves left, on a pillaged resource in its own territory. `affordable` = also checks the gold.
export function canRepair(state, unit, { affordable = true } = {}) {
  if (!unit || unit.owner !== state.current || state.winner !== null) return false;
  if (unit.hasAttacked || unit.movesLeft <= 0) return false;
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || !tile.resource || !isPillaged(state, tile)) return false;
  if (territoryOwner(state, unit.q, unit.r) !== unit.owner) return false;
  return !affordable || state.gold[unit.owner] >= REPAIR.gold;
}

// Repairs the pillaged resource under the unit. Returns the 'repair' event or null when not allowed.
export function repair(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!canRepair(state, unit)) return null;
  const tile = tileAt(state, unit.q, unit.r);
  const city = state.cities.find((c) => c.id === territoryMap(state).get(key(tile.q, tile.r)));
  const left = pillageTurnsLeft(state, tile);
  delete tile.pillagedUntil;
  state.gold[unit.owner] -= REPAIR.gold;
  unit.movesLeft = 0;
  unit.hasAttacked = true;
  delete unit.fortified;
  delete unit.goto;
  delete unit.explore;
  delete unit.sentry;
  const ev = { type: 'repair', unitId: unit.id, player: unit.owner, q: tile.q, r: tile.r, resource: tile.resource, gold: REPAIR.gold, saved: left };
  emit(state, ev);
  addLog(state, `${PLAYERS[unit.owner].name}: ${UNIT_TYPES[unit.type].name} repaired ${RESOURCES[tile.resource].name.toLowerCase()} near ${city.name} (−${REPAIR.gold} gold)`,
    { by: unit.owner, at: [tile] });
  return ev;
}

// ---------- ancient ruins ----------
// tile.ruin = an unexplored ruin. Once explored it is gone, and tile.ruinGone lists the players who know
// that (the explorer and whoever saw it happen; others learn it when they next see the tile). Until
// then a player still believes the ruin is there, so a ruin looted in the fog doesn't give anything away.

function learnRuinGone(tile, player) {
  if (tile && tile.ruinGone && !tile.ruinGone.includes(player)) {
    tile.ruinGone = [...tile.ruinGone, player].sort();
  }
}

// Does the viewer believe there is an unexplored ruin on the tile? (They must also have explored it to know.)
export function ruinBelieved(state, q, r, viewer) {
  const t = tileAt(state, q, r);
  return !!t && (!!t.ruin || (!!t.ruinGone && !t.ruinGone.includes(viewer)));
}

// The reward of a ruin depends only on the seed and the tile, so the same game gives the same rewards.
export function ruinKind(state, q, r) {
  const rng = createRng((state.seed * 7349 + q * 911 + r * 397 + 4242) >>> 0);
  const kinds = Object.entries(RUINS.kinds);
  let roll = rng.next() * kinds.reduce((sum, [, k]) => sum + k.weight, 0);
  for (const [id, k] of kinds) {
    if ((roll -= k.weight) < 0) return id;
  }
  return kinds[kinds.length - 1][0];
}

// Tile next to the unit where ruin recruits can appear (free land, no city, no other ruin), or null.
function recruitSpot(state, unit) {
  return neighbors(unit.q, unit.r).find((n) => isFree(state, n.q, n.r) && !cityAt(state, n.q, n.r)
    && !tileAt(state, n.q, n.r).ruin) || null;
}

// The unit standing on a ruin explores it. Returns the 'ruin' event or null when there is no ruin.
export function exploreRuin(state, unit) {
  const tile = tileAt(state, unit.q, unit.r);
  if (!tile || !tile.ruin) return null;
  let kind = ruinKind(state, tile.q, tile.r);
  if (kind === 'map' && !state.fog) kind = 'treasure'; // nothing to reveal without fog
  const spot = kind === 'recruits' ? recruitSpot(state, unit) : null;
  if (kind === 'recruits' && !spot) kind = 'treasure';
  const info = RUINS.kinds[kind];
  const player = unit.owner;
  const knownBy = seenBy(state, { by: player, at: [tile] });
  const ev = { type: 'ruin', unitId: unit.id, player, q: tile.q, r: tile.r, kind, gold: 0, knownBy };
  delete tile.ruin;
  tile.ruinGone = state.fog ? knownBy : PLAYERS.map((_, p) => p);
  ev.knownBy = tile.ruinGone;
  let detail = '';
  if (kind === 'treasure') {
    ev.gold = info.gold;
    state.gold[player] += info.gold;
    detail = ` (+${info.gold} gold)`;
  } else if (kind === 'map') {
    const all = new Set(state.explored[player]);
    const before = all.size;
    for (const t of Object.values(state.tiles)) if (distance(t, tile) <= info.radius) all.add(key(t.q, t.r));
    state.explored[player] = [...all].sort();
    ev.revealed = all.size - before;
    detail = ` (${ev.revealed} tiles mapped)`;
  }
  const who = PLAYERS[player].name;
  addLog(state, `${who}: ${UNIT_TYPES[unit.type].name} explored ancient ruins – ${info.name}${detail}`, { seen: knownBy, place: tile });
  if (kind === 'training') {
    gainXp(state, unit, info.xp);
    ev.xp = unit.xp;
    ev.hp = unit.hp;
    if (unit.name) ev.name = unit.name;
  }
  emit(state, ev);
  if (kind === 'recruits') spawnUnit(state, info.unit, player, spot.q, spot.r);
  return ev;
}

// ---------- random events ----------

// The event RNG is derived from the seed, turn and player – the state need not carry generator state
// and the same game yields the same events.
function happeningRng(state, player) {
  return createRng((state.seed * 7919 + state.turn * 131 + player * 17 + 12345) >>> 0);
}

// Rolls for a random event for the player at the start of their turn. Returns the event or null.
export function rollHappening(state, player) {
  if (state.winner !== null || state.turn < HAPPENINGS.fromTurn) return null;
  const rng = happeningRng(state, player);
  if (rng.next() >= HAPPENINGS.chance) return null;
  const cities = state.cities.filter((c) => c.owner === player);
  if (!cities.length) return null;
  const kinds = Object.entries(HAPPENINGS.kinds);
  let roll = rng.next() * kinds.reduce((sum, [, k]) => sum + k.weight, 0);
  let kind = kinds[kinds.length - 1][0];
  for (const [id, k] of kinds) {
    if ((roll -= k.weight) < 0) { kind = id; break; }
  }
  // revolt only in an ordinary city; if the player has none, nothing happens
  const pool = kind === 'revolt' ? cities.filter((c) => !c.capital) : cities;
  if (!pool.length) return null;
  return applyHappening(state, player, kind, rng.pick(pool));
}

// Applies an event of the given kind in the given city (exported for tests).
export function applyHappening(state, player, kind, city) {
  const info = HAPPENINGS.kinds[kind];
  const ev = { type: 'happening', kind, player, cityId: city.id, gold: 0, hits: [], suppressed: false };
  const who = PLAYERS[player].name;
  const where = { by: player, at: [city] };
  if (kind === 'harvest') {
    ev.gold = info.gold;
    state.gold[player] += info.gold;
    addLog(state, `${who}: ${info.name} in ${city.name} (+${info.gold} gold)`, where);
  } else if (kind === 'plague' && hasBuilding(city, 'infirmary')) {
    ev.suppressed = true;
    ev.reason = 'infirmary';
    addLog(state, `${who}: ${info.name} in ${city.name} – the infirmary contained it`, where);
  } else if (kind === 'plague') {
    for (const u of state.units) {
      if (distance(u, city) > 1 || u.hp <= 1) continue;
      u.hp = Math.max(1, u.hp - info.damage);
      ev.hits.push({ unitId: u.id, hp: u.hp });
      if (!where.also) where.also = [];
      where.also.push(u.owner); // the owner of an infected unit also learns about it
    }
    addLog(state, `${who}: ${info.name} in ${city.name}${ev.hits.length ? ` – units infected: ${ev.hits.length}` : ''}`, where);
  } else if (kind === 'revolt') {
    const g = unitAt(state, city.q, city.r);
    if (hasBuilding(city, 'temple')) {
      ev.suppressed = true;
      ev.reason = 'temple';
      addLog(state, `${who}: ${info.name} in ${city.name} – the temple kept the peace`, where);
    } else if (g && g.owner === player) {
      ev.suppressed = true;
      ev.reason = 'garrison';
      addLog(state, `${who}: ${info.name} in ${city.name} – the garrison kept order`, where);
    } else {
      ev.gold = -Math.min(state.gold[player], cityIncome(city, state));
      state.gold[player] += ev.gold;
      addLog(state, `${who}: ${info.name} in ${city.name} – the city paid no taxes this turn (${ev.gold} gold)`, where);
    }
  }
  emit(state, ev);
  return ev;
}

// ---------- bounty ----------
// Is a famous hero standing where `attackers` visible enemies can strike in real danger? Several attackers,
// or one against a hero already worn down (see ADVISOR.championThreats / championHp).
export function championAtRisk(unit, attackers) {
  if (!attackers) return false;
  return attackers >= ADVISOR.championThreats || unit.hp <= UNIT_TYPES[unit.type].hp * ADVISOR.championHp;
}

// Gold paid for destroying `unit`: only named heroes with a few kills carry a bounty, the more kills the higher (see BOUNTY).
export function bountyFor(unit) {
  const kills = (unit && unit.kills) || 0;
  if (!unit || !unit.name || kills < BOUNTY.minKills) return 0;
  return Math.min(BOUNTY.max, BOUNTY.perKill * kills);
}

// Pays the bounty for `victim` to `player` and notes it on the attack event (replayed by applyEvent).
function payBounty(state, player, victim, ev) {
  const gold = bountyFor(victim);
  if (gold) {
    state.gold[player] += gold;
    Object.assign(ev, { bounty: gold, bountyTo: player });
  }
  return gold;
}

function bountyNote(gold) {
  return gold ? ` (bounty ${gold} gold)` : '';
}

function removeUnit(state, id) {
  const u = getUnit(state, id);
  if (u) rememberCities(state, u.owner); // its last look before its sight goes
  state.units = state.units.filter((u) => u.id !== id);
}

// Gold a captor carries off from `victim`'s treasury when it takes `city` from them (see SACK in rules.js).
// Also tells the player what a lost city would cost them right now.
export function sackGold(state, victim, city) {
  if (victim === null || victim === undefined) return 0;
  const share = city && city.capital ? SACK.capitalShare : SACK.share;
  return Math.min(SACK.max, Math.floor(Math.max(0, state.gold[victim]) * share));
}

// What losing a city would cost `player` now: { city, capital } in gold (capital = null without an own capital).
export function sackRisk(state, player) {
  const own = state.cities.filter((c) => c.owner === player);
  return {
    city: own.some((c) => !c.capital) ? sackGold(state, player, { capital: false }) : null,
    capital: own.some((c) => c.capital) ? sackGold(state, player, { capital: true }) : null,
  };
}

function checkWinner(state) {
  for (let p = 0; p < PLAYERS.length; p++) {
    const hasCity = state.cities.some((c) => c.owner === p);
    if (!hasCity) {
      state.winner = (p + 1) % PLAYERS.length;
      addLog(state, `Game over – winner: ${PLAYERS[state.winner].name}`);
      addMilestone(state, 'victory', state.winner, `${PLAYERS[state.winner].isAI ? `The ${PLAYERS[state.winner].name}` : 'You'} won the war`);
      recordHistory(state);
      return;
    }
  }
}

// Chronicle entry. Without `where` the entry is public (game over…). With `where` = { by, at, also, seen, place }
// `seen` is stored: players who saw the action – its author, players in `also` and those who currently see
// any of the `at` tiles. Without fog everyone sees, so `seen` isn't stored. The entry also keeps the tile it
// happened on (q, r) – `place`, else the last of `at` (the defender of a fight) – so the chronicle can point at it.
function addLog(state, msg, where = null) {
  const entry = { turn: state.turn, msg };
  const place = where && (where.place || (where.at && where.at[where.at.length - 1]));
  if (place) { entry.q = place.q; entry.r = place.r; }
  if (where && state.fog) entry.seen = where.seen || seenBy(state, where);
  state.log.push(entry);
  if (state.log.length > LOG_LIMIT) state.log.shift();
}

const LOG_LIMIT = 50;

function seenBy(state, { by = null, at = [], also = [] }) {
  const seen = new Set(also);
  if (by !== null) seen.add(by);
  PLAYERS.forEach((_, p) => {
    if (seen.has(p)) return;
    const vis = visibleTiles(state, p);
    if (at.some((h) => vis.has(key(h.q, h.r)))) seen.add(p);
  });
  return [...seen].sort();
}

// Chronicle from a player's view (oldest first). Entries the player didn't see are merged into one
// line "Enemy actions in the fog of war (N)" with a count; after game over everything is visible.
// A seen entry with a place carries its tile (q, r); a hidden one never does, so nothing leaks.
export function logFor(state, viewer) {
  const out = [];
  for (const e of state.log) {
    if (!e.seen || e.seen.includes(viewer) || state.winner !== null) {
      out.push(e.q === undefined ? { turn: e.turn, msg: e.msg } : { turn: e.turn, msg: e.msg, q: e.q, r: e.r });
      continue;
    }
    const last = out[out.length - 1];
    if (last && last.hidden && last.turn === e.turn) last.count++;
    else out.push({ turn: e.turn, hidden: true, count: 1 });
  }
  for (const e of out) if (e.hidden) e.msg = `Enemy actions in the fog of war (${e.count})`;
  return out;
}

// ---------- enemy turn report ----------
// What the enemy did to the viewer during its turn, for the banner at the start of the viewer's turn.
// before = state before the enemy turn, events = what happened in it. The events are replayed on a copy,
// so units recruited during the turn are known too. Only things the viewer always knows about are
// counted (attacks on own units, lost cities), so nothing hidden in the fog leaks out.
// Returns { lost: { type: count }, wounded, fell, citiesLost: [phrases like 'the city Oakford'], pillaged, burnt (farms), sacked (gold),
// bountyLost: [names of own heroes the enemy was paid for], bountyGold (what the enemy got), bountyWon (gold for fallen attackers), spots: [{ q, r, kind }],
// sighted: enemy units that came into the viewer's sight during the turn (see newSightings) }.
export function turnReport(before, events, viewer) {
  const st = cloneState(before);
  const rep = { lost: {}, wounded: 0, fell: 0, citiesLost: [], pillaged: 0, burnt: 0, sacked: 0, bountyLost: [], bountyGold: 0, bountyWon: 0, spots: [] };
  const wounded = new Set();
  for (const ev of events) {
    if (ev.type === 'attack') {
      const a = getUnit(st, ev.attackerId);
      const d = getUnit(st, ev.defenderId);
      if (a && d && d.owner === viewer && a.owner !== viewer) {
        if (ev.killed) {
          rep.lost[d.type] = (rep.lost[d.type] || 0) + 1;
          rep.spots.push({ q: d.q, r: d.r, kind: 'lost' });
          wounded.delete(d.id);
        } else {
          wounded.add(d.id);
        }
        if (ev.died) rep.fell++;
        if (ev.bounty && ev.bountyTo === a.owner) { rep.bountyLost.push(d.name); rep.bountyGold += ev.bounty; }
        if (ev.bounty && ev.bountyTo === viewer) rep.bountyWon += ev.bounty;
      }
    } else if (ev.type === 'capture') {
      const c = st.cities.find((x) => x.id === ev.cityId);
      if (c && c.owner === viewer && ev.owner !== viewer) {
        rep.citiesLost.push(c.name === 'Your Capital' ? 'your capital' : `the city ${c.name}`);
        if (ev.sack && ev.from === viewer) rep.sacked = (rep.sacked || 0) + ev.sack;
        rep.spots.push({ q: c.q, r: c.r, kind: 'city' });
      }
    } else if (ev.type === 'volley' && ev.victim === viewer && ev.player !== viewer) {
      wounded.add(ev.unitId);
    } else if (ev.type === 'overwatch' && ev.victim === viewer && ev.player !== viewer) {
      wounded.add(ev.unitId);
    } else if (ev.type === 'overwatch' && ev.player === viewer) {
      rep.aimHits = (rep.aimHits || 0) + 1; // the viewer's aiming archers hit an enemy on the move
    } else if (ev.type === 'disband') {
      wounded.delete(ev.unitId);
    } else if (ev.type === 'pillage' && ev.victim === viewer && ev.player !== viewer) {
      if (ev.stockade) rep.razed = (rep.razed || 0) + 1; // the owner always notices: the palisade is gone
      else if (ev.beacon) rep.doused = (rep.doused || 0) + 1; // the owner always notices: the fire is out
      else if (ev.farm) rep.burnt = (rep.burnt || 0) + 1; // the owner always notices: the farm is gone
      else rep.pillaged++; // the owner always notices: the resource stops paying
      rep.spots.push({ q: ev.q, r: ev.r, kind: 'pillage' });
    }
    applyEvent(st, ev);
  }
  rep.wounded = wounded.size;
  rep.sighted = newSightings(before, st, viewer);
  rep.tracks = enemyTracks(before, events, viewer);
  rep.headings = enemyHeadings(st, rep.tracks, viewer); // which own cities those trails close in on
  return rep;
}

// Where the viewer saw enemy units walk during the enemy turn, for faint trails on the map:
// [{ unitId, type, steps, segments: [[{ q, r }, …], …] }] – one entry per unit, lowest id first.
// Each move is judged on a replayed copy at the moment it happens (like the replay), so only the
// stretches of a path on tiles the viewer saw are kept. A stretch that starts or ends at the edge of
// sight keeps the one tile beyond it: the viewer saw the unit come in from (or leave towards) that side.
// `steps` counts the seen steps. Empty after the game ends.
export function enemyTracks(before, events, viewer) {
  const st = cloneState(before);
  const byUnit = new Map();
  for (const ev of events) {
    if (ev.type === 'spawn' || ev.type === 'capture') { applyEvent(st, ev); continue; }
    const u = ev.type === 'move' ? getUnit(st, ev.unitId) : null;
    if (u && u.owner !== viewer && ev.path.length > 1) {
      const vis = visibleTiles(st, viewer);
      const seen = ev.path.map((p) => vis.has(key(p.q, p.r)));
      for (const seg of seenStretches(ev.path, seen)) addTrack(byUnit, u, seg);
    }
    applyEvent(st, ev);
  }
  if (st.winner !== null) return [];
  return [...byUnit.values()].sort((a, b) => a.unitId - b.unitId);
}

// Runs of seen tiles of a path, each widened by one tile on either side (the step in or out of sight);
// runs that end up a single tile (nothing moved in sight) are dropped.
function seenStretches(path, seen) {
  const out = [];
  let i = 0;
  while (i < path.length) {
    if (!seen[i]) { i++; continue; }
    let j = i;
    while (j + 1 < path.length && seen[j + 1]) j++;
    const from = Math.max(0, i - 1);
    const to = Math.min(path.length - 1, j + 1);
    if (to > from) out.push(path.slice(from, to + 1).map((p) => ({ q: p.q, r: p.r })));
    i = j + 1;
  }
  return out;
}

function addTrack(byUnit, u, seg) {
  let t = byUnit.get(u.id);
  if (!t) { t = { unitId: u.id, type: u.type, steps: 0, segments: [] }; byUnit.set(u.id, t); }
  const last = t.segments[t.segments.length - 1];
  const tail = last && last[last.length - 1];
  if (tail && tail.q === seg[0].q && tail.r === seg[0].r) last.push(...seg.slice(1)); // walked on from where it stopped
  else t.segments.push(seg);
  t.steps += seg.length - 1;
}

// Tooltip line for an enemy unit with a trail: "↝ Seen moving 3 tiles in the enemy's last turn." ('' without one).
export function trackText(track) {
  if (!track || !track.steps) return '';
  return `↝ Seen moving ${track.steps} tile${track.steps === 1 ? '' : 's'} in the enemy's last turn.`;
}

// Which own city each enemy trail is closing in on (➹): for a track, the own city it got the most tiles closer to
// between the first and the last tile the viewer saw of it – at least HEADING.minGain tiles and half of its seen
// steps, ending within HEADING.range tiles (ties: the nearer city, then the city list order). Units that wander
// past, walk away or stay far off give nothing. state = the board after the enemy turn (its own cities).
// → [{ unitId, type, cityId, city, dist, gain }], nearest to its city first.
export function enemyHeadings(state, tracks, viewer) {
  const out = [];
  for (const t of tracks || []) {
    if (!t.segments.length) continue;
    const from = t.segments[0][0];
    const lastSeg = t.segments[t.segments.length - 1];
    const to = lastSeg[lastSeg.length - 1];
    let best = null;
    for (const c of state.cities) {
      if (c.owner !== viewer) continue;
      const gain = distance(from, c) - distance(to, c);
      const dist = distance(to, c);
      if (gain < HEADING.minGain || gain * 2 < t.steps || dist > HEADING.range) continue;
      if (!best || gain > best.gain || (gain === best.gain && dist < best.dist)) best = { unitId: t.unitId, type: t.type, cityId: c.id, city: c.name, dist, gain };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.dist - b.dist || a.unitId - b.unitId);
}

// Banner line for the headings ('' when none): "➹ An enemy Warrior is closing in on Oakford (3 tiles away)." /
// "➹ 3 enemy units are closing in on Oakford (nearest 2 tiles away), 1 on Ashby." – cities with the most first.
const cityCalled = (name) => (name === 'Your Capital' ? 'your capital' : name);
export function headingText(rep) {
  const list = (rep && rep.headings) || [];
  if (!list.length) return '';
  const groups = new Map();
  for (const h of list) {
    const g = groups.get(h.cityId) || { city: cityCalled(h.city), type: h.type, n: 0, dist: Infinity };
    g.n++; g.dist = Math.min(g.dist, h.dist);
    groups.set(h.cityId, g);
  }
  const order = [...groups.values()].sort((a, b) => b.n - a.n || a.dist - b.dist);
  const away = (d) => (d === 0 ? 'already inside' : `${d} tile${d === 1 ? '' : 's'} away`);
  const first = order[0];
  let head;
  if (first.n === 1) {
    head = `➹ An enemy ${UNIT_TYPES[first.type].name} is closing in on ${first.city} (${away(first.dist)})`;
  } else head = `➹ ${first.n} enemy units are closing in on ${first.city} (nearest ${away(first.dist)})`;
  const rest = order.slice(1).map((g) => `${g.n} on ${g.city}`);
  return `${head}${rest.length ? `, ${rest.join(', ')}` : ''}.`;
}

// Tooltip / enemy panel line for one unit's heading: "➹ Closing in on Oakford (3 tiles away)." ('' without one).
export function headingUnitText(h) {
  if (!h) return '';
  return `➹ Closing in on ${cityCalled(h.city)} (${h.dist === 0 ? 'already inside' : `${h.dist} tile${h.dist === 1 ? '' : 's'} away`}).`;
}

// Enemy units in the viewer's sight on `after` that weren't in sight on `before` (they walked out of the fog
// or were recruited in sight), nearest to an own city first: [{ unitId, type, q, r, near: { name, dist } | null }].
// Only with fog – without it every unit is always in sight, so nothing "comes into sight".
export function newSightings(before, after, viewer) {
  if (!after.fog || !before.fog || after.winner !== null) return [];
  const visBefore = visibleTiles(before, viewer);
  const seenBefore = new Set(before.units.filter((u) => u.owner !== viewer && visBefore.has(key(u.q, u.r))).map((u) => u.id));
  const visAfter = visibleTiles(after, viewer);
  const far = (r) => (r.near ? r.near.dist : Infinity);
  return after.units
    .filter((u) => u.owner !== viewer && visAfter.has(key(u.q, u.r)) && !seenBefore.has(u.id))
    .map((u) => ({ unitId: u.id, type: u.type, q: u.q, r: u.r, near: nearestOwnCity(after, viewer, u) }))
    .sort((a, b) => far(a) - far(b) || a.unitId - b.unitId);
}

// The banner line for new sightings ('' when none): "👁 An enemy Horseman came into sight 2 tiles from Oakford." /
// "👁 3 enemy units came into sight – nearest a Warrior 2 tiles from Oakford."
export function sightingText(rep) {
  const list = (rep && rep.sighted) || [];
  if (!list.length) return '';
  const first = list[0];
  const name = UNIT_TYPES[first.type].name;
  const where = !first.near ? '' : first.near.dist === 0 ? ` in ${first.near.name}`
    : ` ${first.near.dist} tile${first.near.dist === 1 ? '' : 's'} from ${first.near.name}`;
  if (list.length === 1) return `👁 An enemy ${name} came into sight${where}.`;
  return `👁 ${list.length} enemy units came into sight – nearest a${/^[AEIOU]/.test(name) ? 'n' : ''} ${name}${where}.`;
}

// "Warrior ×2, Archer and the city Oakford" style list.
function joinList(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

// One sentence for the banner; '' when the enemy didn't touch the viewer.
export function reportText(rep) {
  const losses = Object.entries(rep.lost).map(([t, n]) => `${UNIT_TYPES[t].name}${n > 1 ? ` ×${n}` : ''}`);
  losses.push(...rep.citiesLost);
  const parts = [];
  if (losses.length) parts.push(`you lost ${joinList(losses)}.`);
  if (rep.sacked) parts.push(`The enemy carried off ${rep.sacked} gold from your treasury.`);
  if (rep.bountyGold) parts.push(`The enemy claimed ${rep.bountyGold} gold of bounty for ${joinList(rep.bountyLost || [])}.`);
  if (rep.pillaged) parts.push(`${rep.pillaged === 1 ? 'A resource' : `${rep.pillaged} resources`} of yours ${rep.pillaged === 1 ? 'was' : 'were'} pillaged.`);
  if (rep.burnt) parts.push(`${rep.burnt === 1 ? 'A farm' : `${rep.burnt} farms`} of yours ${rep.burnt === 1 ? 'was' : 'were'} burnt.`);
  if (rep.razed) parts.push(`${rep.razed === 1 ? 'A stockade' : `${rep.razed} stockades`} of yours ${rep.razed === 1 ? 'was' : 'were'} burnt down.`);
  if (rep.doused) parts.push(`${rep.doused === 1 ? 'A beacon' : `${rep.doused} beacons`} of yours ${rep.doused === 1 ? 'was' : 'were'} burnt down.`);
  if (rep.wounded) parts.push(`${rep.wounded} unit${rep.wounded === 1 ? ' was' : 's were'} wounded.`);
  if (rep.aimHits) parts.push(`Your aiming archers hit ${rep.aimHits} enem${rep.aimHits === 1 ? 'y' : 'ies'} on the move.`);
  if (rep.fell) parts.push(`${rep.fell} attacker${rep.fell === 1 ? '' : 's'} fell to your counterattacks${rep.bountyWon ? ` (bounty +${rep.bountyWon} gold)` : ''}.`);
  if (!parts.length) return '';
  return `Enemy turn: ${parts.join(' ')}`;
}

// Whether the report contains a loss (the banner turns red).
export function reportIsBad(rep) {
  return Object.keys(rep.lost).length > 0 || rep.citiesLost.length > 0 || rep.wounded > 0 || (rep.pillaged || 0) > 0 || (rep.burnt || 0) > 0 || (rep.razed || 0) > 0 || (rep.doused || 0) > 0;
}

// ---------- enemy turn replay ----------
// Where an event happens, to decide whether a viewer saw it (the animation and the replay use the same
// rule). st = the state right before the event (after it for a spawn or capture, as the animation shows
// those first). Returns the tiles, [] for something never shown (a city's focus is the owner's secret)
// or null for turn bookkeeping without a place (income, growth, random events – nothing to watch).
export function eventTiles(st, ev) {
  const at = (p) => (p ? [{ q: p.q, r: p.r }] : []);
  const city = () => at(st.cities.find((c) => c.id === ev.cityId));
  if (ev.type === 'move') return ev.path.map((p) => ({ q: p.q, r: p.r }));
  if (ev.type === 'attack') return [...at(getUnit(st, ev.attackerId)), ...at(getUnit(st, ev.defenderId))];
  if (ev.type === 'capture' || ev.type === 'levy') return city();
  if (ev.type === 'siege') return ev.starved ? city() : []; // only the hunger shows on the map
  if (ev.type === 'spawn') return at(ev.unit);
  if (ev.type === 'fortify' || ev.type === 'upgrade') return at(getUnit(st, ev.unitId));
  if (ev.type === 'mentor') return [...at(ev), ...at(getUnit(st, ev.mentorId))];
  if (ev.type === 'volley') return [...at(ev), ...city()];
  if (ev.type === 'aim') return at(getUnit(st, ev.unitId));
  if (ev.type === 'overwatch') return [...at(getUnit(st, ev.archerId)), ...at(ev)];
  if (ev.type === 'focus' || ev.type === 'perk') return []; // the owner's choice – nothing to watch
  if (['march', 'disband', 'ruin', 'pillage', 'repair', 'road', 'fell', 'plant', 'farm', 'stockade', 'beacon'].includes(ev.type)) return at(ev);
  return null;
}

// Whether the viewer sees an event with a place (see eventTiles) on the state st.
export function eventSeen(st, ev, viewer) {
  const tiles = eventTiles(st, ev);
  if (!tiles || !tiles.length) return false;
  const vis = visibleTiles(st, viewer);
  return tiles.some((t) => vis.has(key(t.q, t.r)));
}

// The enemy's turn as the viewer can watch it again: { before, events, seen } with a private copy of
// the state before the turn, or null when the viewer saw nothing happen (then there is nothing to replay).
// The events are replayed on a copy exactly like the animation does, so visibility is judged at the
// moment of each event – a unit walking out of sight counts, one that stayed in the fog doesn't.
export function enemyTurnReplay(before, events, viewer) {
  const st = cloneState(before);
  let seen = 0;
  for (const ev of events) {
    const early = ev.type === 'spawn' || ev.type === 'capture';
    if (early) applyEvent(st, ev);
    if (eventSeen(st, ev, viewer)) seen++;
    if (!early) applyEvent(st, ev);
  }
  return seen ? { before: cloneState(before), events: events.map((e) => ({ ...e })), seen } : null;
}

// ---------- advisor ----------
// A short list of hints for the player's turn – one per kind, most urgent first (ADVISOR in rules.js).
// Uses only what the player knows: visible enemy units, explored cities and ruins. Each hint is
// { kind, icon, text, q, r, unitId?, cityId? } – (q, r) is the tile to look at, unitId / cityId what to select.
// Nothing for the other player's turn or after the game ends.

export function adviseTurn(state, player) {
  if (state.winner !== null || state.current !== player) return [];
  const visible = visibleTiles(state, player);
  const explored = exploredTiles(state, player);
  const enemies = state.units.filter((u) => u.owner !== player && visible.has(key(u.q, u.r)));
  const mine = state.units.filter((u) => u.owner === player).sort((a, b) => a.id - b.id);
  const cities = state.cities.filter((c) => c.owner === player).sort((a, b) => (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || a.id - b.id);
  const gold = state.gold[player];
  const moves = new Map(mine.filter((u) => u.movesLeft > 0).map((u) => [u.id, reachable(state, u)]));
  const tips = [];
  const add = (kind, text, at, extra = {}) => tips.push({ kind, icon: ADVISOR.kinds[kind].icon, text, q: at.q, r: at.r, ...extra });

  // an own city with nobody in it and a visible enemy close by
  let worst = null;
  for (const c of cities) {
    const guard = unitAt(state, c.q, c.r);
    if (guard && guard.owner === player) continue;
    for (const e of enemies) {
      const d = distance(c, e);
      if (d <= ADVISOR.dangerRange && (!worst || d < worst.d)) worst = { c, e, d };
    }
  }
  if (worst) {
    // no gold for any recruit there? a grown city can still levy a warrior
    const broke = Object.keys(UNIT_TYPES).every((t) => gold < unitCost(state, worst.c, t));
    const levyTip = broke && canLevy(state, worst.c) ? ` No gold to recruit – levy a ${UNIT_TYPES[LEVY.type].name} there (costs a size).` : '';
    // nobody reaches the city this turn, but a forced march would get a unit there
    const cityKey = key(worst.c.q, worst.c.r);
    const marcher = [...moves.values()].some((m) => m.has(cityKey)) ? null
      : mine.find((u) => marchReach(state, u).has(cityKey));
    const marchTip = marcher ? ` A forced march (🥾) gets ${marcher.name ? '' : 'your '}${unitTitle(marcher)} there in time (−${FORCED_MARCH.hpCost} HP).` : '';
    add('undefended', `${worst.c.name} is unguarded – an enemy ${UNIT_TYPES[worst.e.type].name} is ${worst.d} tile${worst.d === 1 ? '' : 's'} away.${marchTip}${levyTip}`,
      worst.c, { cityId: worst.c.id, ...(levyTip ? { levy: true } : {}), ...(marcher ? { marchUnitId: marcher.id } : {}) });
  }

  // a breached own city with a visible enemy close by: the masons can mend the walls at once
  const mend = cities.map((c) => ({ c, d: Math.min(Infinity, ...enemies.map((e) => distance(c, e))) }))
    .filter((x) => x.d <= ADVISOR.dangerRange && wallRepairCost(x.c) > 0 && wallRepairProblem(state, x.c) === null)
    .sort((a, b) => a.d - b.d)[0];
  if (mend) {
    add('masons', `The walls of ${mend.c.name} are breached and an enemy is ${mend.d} tile${mend.d === 1 ? '' : 's'} away – mend them now for ${wallRepairCost(mend.c)} gold (they'd stand again in ${cityBreach(mend.c)} turn${cityBreach(mend.c) === 1 ? '' : 's'}).`,
      mend.c, { cityId: mend.c.id });
  }

  // an own city in an enemy ring: strike one of the besiegers (a unit that survives, a kill first) or step a unit
  // onto a free tile next to the city – either breaks the ring
  const ringed = cities.find((c) => cityEncircled(state, c));
  if (ringed) {
    const ring = encirclers(state, ringed);
    const striker = mine.flatMap((u) => attackTargets(state, u).filter((t) => ring.includes(t))
      .map((t) => ({ u, t, p: previewAttack(state, u, t) })))
      .filter((x) => !x.p.dies)
      .sort((a, b) => (b.p.kills ? 1 : 0) - (a.p.kills ? 1 : 0) || b.p.damage - a.p.damage || a.u.id - b.u.id)[0];
    const free = neighbors(ringed.q, ringed.r).filter((n) => isPassable(state, n.q, n.r) && !unitAt(state, n.q, n.r));
    const runner = striker ? null : mine.filter((u) => free.some((n) => moves.get(u.id)?.has(key(n.q, n.r))))
      .sort((a, b) => distance(a, ringed) - distance(b, ringed) || a.id - b.id)[0];
    const hunger = starveIn(ringed);
    const why = `${ringed.name} is encircled – no gold, no healing${hunger === null ? '' : `, it starves in ${hunger} turn${hunger === 1 ? '' : 's'}`}`;
    const sally = striker && striker.p.sortie ? ` in a sortie (+${Math.round(striker.p.sortie * 100)} %)` : '';
    const how = striker ? ` Break the ring: ${unitTitle(striker.u)} can ${striker.p.kills ? 'destroy' : 'strike'} the ${UNIT_TYPES[striker.t.type].name}${sally}.`
      : runner ? ` Break the ring: move ${unitTitle(runner)} onto a free tile next to the city.` : '';
    const helper = striker ? striker.u : runner;
    add('siege', `${why}.${how}`, helper || ringed, helper ? { unitId: helper.id } : { cityId: ringed.id });
  }

  // a sure kill without losing the attacker (weakest target first)
  let kill = null;
  for (const u of mine) {
    for (const t of attackTargets(state, u)) {
      if (!visible.has(key(t.q, t.r))) continue;
      const p = previewAttack(state, u, t);
      // a hero with a bounty first, then the weakest target
      const better = !kill || p.bounty > kill.p.bounty || (p.bounty === kill.p.bounty && t.hp < kill.t.hp);
      if (p.kills && !p.dies && better) kill = { u, t, p };
    }
  }
  if (kill) {
    const what = kill.t.name ? `hero ${kill.t.name} the ${UNIT_TYPES[kill.t.type].name}` : UNIT_TYPES[kill.t.type].name;
    const prize = kill.p.bounty ? ` – a bounty of ${kill.p.bounty} gold` : '';
    add('finish', `${unitTitle(kill.u)} can finish off the enemy ${what} (${kill.t.hp} HP)${prize}.`, kill.u, { unitId: kill.u.id });
  }

  // focus fire: a visible enemy no single unit can finish, but several can together this turn (move first, then
  // strike in the planner's order) without losing a striker; the hint selects the target so the plan shows
  const singles = new Set(mine.flatMap((u) => attackTargets(state, u)
    .filter((t) => { const p = previewAttack(state, u, t); return p.kills && !p.dies; }).map((t) => t.id)));
  const focus = focusTarget(state, player, enemies, visible, singles);
  if (focus) {
    const t = focus.target;
    const what = t.name ? `hero ${t.name} the ${UNIT_TYPES[t.type].name}` : UNIT_TYPES[t.type].name;
    const who = focus.needed.map((s) => unitTitle(getUnit(state, s.id))).join(', then ');
    const prize = bountyFor(t) ? ` – a bounty of ${bountyFor(t)} gold` : '';
    const moving = focus.needed.some((s) => s.moved) ? ' (move first, then strike)' : '';
    add('together', `Strike together: ${who} can destroy the enemy ${what} (${t.hp} HP) this turn${moving}${prize} – select it to see the plan.`,
      t, { targetId: t.id });
  }

  // a vantage point: a unit that can walk onto a wood or hill and strike a visible enemy from there harder than it
  // can from where it stands (or at all), without dying to the blow back – the biggest gain first
  const lookout = vantageTip(state, mine, visible);
  if (lookout) {
    const t = getUnit(state, lookout.target.id);
    const reach = lookout.spot.kind !== 'ambush' && lookout.target.reach;
    const how = lookout.spot.kind === 'ambush' ? 'from the woods in an ambush'
      : reach ? `from the hilltop, ${lookout.target.dist} tiles away` : 'from the high ground';
    const was = lookout.here ? ` instead of −${lookout.here}` : '';
    const pct = lookout.target.bonus ? `+${Math.round(lookout.target.bonus * 100)} %` : '';
    const edge = reach ? [pct, lookout.target.counter ? `−${lookout.target.counter} back` : 'no blow back'].filter(Boolean).join(', ')
      : `+${Math.round(lookout.spot.bonus * 100)} %`;
    add('vantage', `${unitTitle(lookout.unit)} can strike the enemy ${UNIT_TYPES[t.type].name} ${how} (${edge}, −${lookout.target.damage} HP${was}${lookout.target.kills ? ', destroys it' : ''}) – select it to see the marked tile.`,
      lookout.unit, { unitId: lookout.unit.id, icon: VANTAGE.kinds[lookout.spot.kind].icon, spot: { q: lookout.spot.q, r: lookout.spot.r } });
  }

  // a badly wounded unit that enemies can reach next turn (in an own city it heals anyway)
  const threats = enemies.length ? threatTiles(state, player) : new Map();
  const hurt = mine.find((u) => {
    const city = cityAt(state, u.q, u.r);
    return u.movesLeft > 0 && !u.hasAttacked && u.hp <= UNIT_TYPES[u.type].hp * ADVISOR.woundedShare
      && threats.has(key(u.q, u.r)) && !(city && city.owner === player);
  });
  if (hurt) {
    // name an own city in reach when resting there heals it sooner (the panel and map show other spots)
    const spot = restSpot(state, hurt, visible, explored);
    const haven = spot && spot.cityId !== null && spot.turns !== null ? state.cities.find((c) => c.id === spot.cityId) : null;
    const rest = haven ? ` in ${haven.name} (fully healed ${spot.turns === 1 ? 'after this turn' : `in ${spot.turns} turns`})` : '';
    add('wounded', `${unitTitle(hurt)} is badly wounded (${hurt.hp}/${UNIT_TYPES[hurt.type].hp} HP) and within enemy reach – pull it back to rest${rest}.`,
      hurt, { unitId: hurt.id });
  }

  // a famous hero of ours (with a bounty on its head) in danger: losing it would pay the enemy
  const champ = mine.filter((u) => u !== hurt && bountyFor(u) > 0 && u.movesLeft > 0 && !u.hasAttacked
    && !(cityAt(state, u.q, u.r)?.owner === player) && championAtRisk(u, threats.get(key(u.q, u.r)) || 0))
    .sort((a, b) => bountyFor(b) - bountyFor(a) || a.hp - b.hp || a.id - b.id)[0];
  if (champ) {
    const n = threats.get(key(champ.q, champ.r));
    add('champion', `${unitTitle(champ)} (${champ.kills} kills, ${champ.hp}/${UNIT_TYPES[champ.type].hp} HP) is within reach of ${n} enem${n === 1 ? 'y' : 'ies'}`
      + ` – if it falls, the enemy collects a bounty of ${bountyFor(champ)} gold; pull it back or cover it.`, champ, { unitId: champ.id });
  }

  // gang-up: an own unit several visible enemies could destroy together next turn where it stands
  const gang = gangUpRisk(state, player, visible, explored, new Set([hurt, champ].filter(Boolean).map((u) => u.id)));
  if (gang) add('gangup', gangUpText(state, gang), gang.unit, { unitId: gang.unit.id });

  // take cover: an exposed unit (not one flagged above) that a wood or hill in reach would shield best
  const shelter = enemies.length ? coverTip(state, mine, visible, explored, new Set([hurt, champ, gang?.unit].filter(Boolean).map((u) => u.id))) : null;
  if (shelter) {
    const { unit: u, spot } = shelter;
    const where = spot.terrain === 'forest' ? 'in the forest' : 'on the hills';
    const risk = spot.hereFatal ? ', enough to destroy it' : '';
    const gain = spot.damage ? `: up to −${spot.damage} HP next turn instead of −${spot.here} where it stands${spot.hereFatal ? ' (enough to destroy it)' : ''}`
      : ` out of reach of visible enemies (up to −${spot.here} HP next turn where it stands${risk})`;
    add('cover', `${unitTitle(u)} can take cover ${where}${gain} – select it to see the marked tile.`,
      u, { unitId: u.id, icon: COVER_SPOT.icons[spot.terrain], spot: { q: spot.q, r: spot.r } });
  }

  // winter (or winter next round): the most wounded unit out in the cold that can still move heads home
  const winter = winterNear(state);
  if (winter) {
    const cold = mine.filter((u) => u !== hurt && u.movesLeft > 0 && !u.hasAttacked && !u.fortified && outsideHome(state, u)
      && u.hp <= UNIT_TYPES[u.type].hp * SEASONS.adviseHp && u.hp > SEASONS.frostMinHp)
      .sort((a, b) => a.hp / UNIT_TYPES[a.type].hp - b.hp / UNIT_TYPES[b.type].hp || a.id - b.id)[0];
    if (cold) {
      const hp = `${cold.hp}/${UNIT_TYPES[cold.type].hp} HP`;
      add('frost', winter === 'now'
        ? `${unitTitle(cold)} (${hp}) is out in the winter cold – it loses 1 HP a turn outside your land; bring it home${campSaves(state, cold) ? ' or fortify it in a winter camp' : ''}.`
        : `Winter comes next turn – ${unitTitle(cold)} (${hp}) is outside your land and would freeze there; start bringing it home.`,
      cold, { unitId: cold.id });
    }
  }

  // a known foreign city a unit can walk into this turn (enemy capitals, then enemy cities, then neutral ones)
  const targets = state.cities.filter((c) => c.owner !== player && explored.has(key(c.q, c.r)))
    .sort((a, b) => (a.owner === null) - (b.owner === null) || (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || a.id - b.id);
  capture: for (const c of targets) {
    for (const u of mine) {
      if (moves.has(u.id) && moves.get(u.id).has(key(c.q, c.r))) {
        add('capture', `${unitTitle(u)} can capture ${c.name} this turn.`, u, { unitId: u.id });
        break capture;
      }
    }
  }

  // an enemy city one unit short of a ring that a unit of the player (not already at its gates) can complete now
  ring: for (const c of state.cities.filter((x) => x.owner !== null && x.owner !== player).sort((a, b) => a.id - b.id)) {
    const plan = siegePlan(state, c, player, visible);
    if (!plan || !plan.closing) continue;
    for (const u of mine.filter((x) => distance(x, c) > 1)) {
      const spot = plan.spots.find((t) => moves.get(u.id)?.has(key(t.q, t.r)));
      if (!spot) continue;
      add('ring', `${unitTitle(u)} can close the ring around ${c.name} – no gold and no healing for it, hunger in ${SIEGE.starve} turns.`,
        u, { unitId: u.id, cityId: c.id });
      break ring;
    }
  }

  // a known ruin within reach
  ruin: for (const u of mine) {
    for (const k of moves.get(u.id)?.keys() || []) {
      const [q, r] = k.split(',').map(Number);
      if (explored.has(k) && ruinBelieved(state, q, r, player)) {
        add('ruin', `${unitTitle(u)} can explore the ruins this turn.`, u, { unitId: u.id });
        break ruin;
      }
    }
  }

  // hold the line: a unit in own land facing a pile-on can raise a stockade where it stands (most threatened
  // first, then the lowest id); the wounded and famous heroes are told to pull back instead
  const holder = stockadeHolder(state, mine.filter((u) => u !== hurt && u !== champ), threats);
  if (holder) {
    const n = threats.get(key(holder.q, holder.r));
    add('stockade', `${unitTitle(holder)} holds the line within reach of ${n} enem${n === 1 ? 'y' : 'ies'} – raise a stockade there`
      + ` (${STOCKADE.gold} gold) for +${Math.round(STOCKADE.defBonus * 100)} % defense.`, holder, { unitId: holder.id });
  }

  // an idle archer with nothing to shoot but enemies coming: take aim at whoever steps into range
  const aimer = aimPost(state, mine.filter((u) => u !== hurt && u !== champ), enemies);
  if (aimer) {
    const n = aimer.foes.length;
    const range = rangeAt(state, aimer.unit);
    add('aim', `${unitTitle(aimer.unit)} has nothing to shoot, but ${n === 1 ? `an enemy ${UNIT_TYPES[aimer.foes[0].type].name}` : `${n} enemies`}`
      + ` could walk within ${range} tiles of it next turn – take aim, and the first to come takes a shot without striking back.`,
    aimer.unit, { unitId: aimer.unit.id });
  }

  // an own pillaged resource that can be repaired
  if (gold >= REPAIR.gold) {
    const terr = territoryMap(state);
    const tile = Object.values(state.tiles).find((t) => t.resource && isPillaged(state, t)
      && territoryOwner(state, t.q, t.r) === player);
    if (tile) {
      const city = state.cities.find((c) => c.id === terr.get(key(tile.q, tile.r)));
      const on = unitAt(state, tile.q, tile.r);
      const now = on && canRepair(state, on);
      add('repair', now
        ? `${unitTitle(on)} can repair the ${RESOURCES[tile.resource].name.toLowerCase()} near ${city.name} (${REPAIR.gold} gold).`
        : `The ${RESOURCES[tile.resource].name.toLowerCase()} near ${city.name} is pillaged – a unit standing on it can repair it (${REPAIR.gold} gold).`,
      tile, now ? { unitId: on.id } : {});
    }
  }

  // a raid in the making: a visible raider (not a scout) stands on or right next to an own farm or working
  // resource – on its next turn it can burn or pillage it. The nearest raider counts (on the tile first); the hint
  // names a unit that can strike it and survive, else one that can walk onto a free tile to guard it.
  const raid = raidThreat(state, player, enemies);
  if (raid) {
    const { tile, e, d } = raid;
    const terr = territoryMap(state);
    const city = state.cities.find((c) => c.id === terr.get(key(tile.q, tile.r)));
    // a stockade burns first (see pillageKind), then a beacon, then a farm, then a resource
    const what = tile.stockade ? `your stockade near ${city.name}` : tile.beacon ? `your beacon near ${city.name}` : tile.farm ? `your farm by ${city.name}`
      : `your ${RESOURCES[tile.resource].name.toLowerCase()} near ${city.name}`;
    const striker = mine.filter((u) => attackTargets(state, u).includes(e))
      .map((u) => ({ u, p: previewAttack(state, u, e) })).filter((x) => !x.p.dies)
      .sort((a, b) => (b.p.kills ? 1 : 0) - (a.p.kills ? 1 : 0) || b.p.damage - a.p.damage || a.u.id - b.u.id)[0]?.u;
    const guard = striker || d === 0 ? null
      : mine.filter((u) => moves.get(u.id)?.has(key(tile.q, tile.r))).sort((a, b) => distance(a, tile) - distance(b, tile) || a.id - b.id)[0];
    const deed = tile.stockade || tile.beacon ? 'burn it down' : tile.farm ? 'burn it' : 'pillage it';
    const how = striker ? ` – strike it with ${unitTitle(striker)}.`
      : guard ? ` – move ${unitTitle(guard)} onto it to guard it.`
      : '.';
    const helper = striker || guard;
    add('raid', `An enemy ${UNIT_TYPES[e.type].name} ${d === 0 ? 'stands on' : 'is next to'} ${what} and can ${deed} next turn${how}`,
      helper || tile, helper ? { unitId: helper.id } : {});
  }

  // a restless city without a garrison that a unit can walk into this turn (nearest unit first)
  unrest: for (const c of cities.filter((x) => cityUnrest(x) && !unitAt(state, x.q, x.r))) {
    const near = mine.filter((u) => moves.get(u.id)?.has(key(c.q, c.r))).sort((a, b) => distance(a, c) - distance(b, c) || a.id - b.id);
    if (!near.length) continue;
    add('unrest', `${c.name} is in unrest – move ${unitTitle(near[0])} in as a garrison to calm it faster.`,
      near[0], { unitId: near[0].id, cityId: c.id });
    break unrest;
  }

  // a trade route cut by an enemy the player can see on the road (hidden blockers stay hidden)
  const enemyKeys = new Set(enemies.map((e) => key(e.q, e.r)));
  for (const c of cities) {
    if (tradeRoute(state, c) !== 'cut' || roadLinkedToCapital(state, c, enemyKeys)) continue;
    const onRoad = enemies.filter((e) => tileAt(state, e.q, e.r).road).sort((a, b) => distance(a, c) - distance(b, c) || a.id - b.id);
    if (!onRoad.length) continue;
    const e = onRoad[0];
    add('trade', `The trade route from ${c.name} is cut – drive the enemy ${UNIT_TYPES[e.type].name} off the road (+${TRADE.income} gold).`,
      e, { cityId: c.id });
    break;
  }

  // a watch post: a unit on a quiet edge of own land can light a beacon that keeps watch over unwatched land
  const post = beaconPost(state, mine, enemies);
  if (post) {
    const city = landCity(state, post.unit.q, post.unit.r);
    add('beacon', `${unitTitle(post.unit)} can light a beacon near ${city.name} (${BEACON.gold} gold) – the fire would keep watch over`
      + ` ${post.reveals} tiles your cities and beacons don't see.`, post.unit, { unitId: post.unit.id });
  }

  // a promoted unit with a perk still to choose (the lowest id, so the hint is stable)
  const learner = state.units.find((u) => u.owner === player && perkChoices(u));
  if (learner) {
    add('perk', `${unitTitle(learner)} was promoted – choose a perk for it (${Object.values(PERKS.kinds).map((k) => k.name).join(', ')}).`,
      learner, { unitId: learner.id });
  }

  // a city focus that only costs gold: a fully grown city that isn't on commerce, a fortress with no
  // visible enemy near (one hint at most)
  const grown = cities.find((c) => citySize(c) >= GROWTH.maxSize && !cityUnrest(c) && focusOf(c) !== 'commerce' && focusOf(c) !== 'fortress');
  const idleFort = cities.find((c) => focusOf(c) === 'fortress' && !enemies.some((e) => distance(c, e) <= ADVISOR.dangerRange));
  if (grown) {
    add('focus', `${grown.name} is fully grown – switch its focus from ${cityFocus(grown).name} to Commerce (+${FOCUS.kinds.commerce.gold} gold a turn).`,
      grown, { cityId: grown.id, focus: 'commerce' });
  } else if (idleFort) {
    add('focus', `No enemy in sight near ${idleFort.name} – its Fortress focus costs ${-FOCUS.kinds.fortress.gold} gold a turn.`,
      idleFort, { cityId: idleFort.id, focus: 'balanced' });
  }

  // gold to spend: recruit in a free city (naming the suggested type), otherwise build
  // (keeping enough for a recruit later)
  const free = cities.find((c) => !unitAt(state, c.q, c.r)
    && Object.keys(UNIT_TYPES).some((type) => unitCost(state, c, type) <= gold));
  if (free) {
    const pick = suggestRecruit(state, player, free);
    add('recruit', `You have ${gold} gold – recruit ${withArticle(UNIT_TYPES[pick.type].name)} in ${free.name} (${pick.reason}).`,
      free, { cityId: free.id, unitType: pick.type });
  } else {
    const plan = buildPlan(state, player);
    if (plan) {
      const c = state.cities.find((x) => x.id === plan.cityId);
      const name = BUILDINGS[plan.building].name.toLowerCase();
      const what = name.endsWith('s') ? name : `a ${name}`; // "walls", "barracks" take no article
      add('build', `You have ${gold} gold – build ${what} in ${c.name} (${plan.cost} gold).`, c, { cityId: c.id, building: plan.building });
    }
  }

  return tips.sort((a, b) => ADVISOR.kinds[a.kind].order - ADVISOR.kinds[b.kind].order).slice(0, ADVISOR.limit);
}

// The own unit that should raise a stockade to hold the line, or null: it can raise one right now (own land,
// not a city or a ruin, gold enough) and at least ADVISOR.stockadeThreats visible enemies (or known walls)
// could strike its tile next turn (`threats` from threatTiles). Most threatened first, then the lowest id.
export function stockadeHolder(state, units, threats) {
  return units.filter((u) => (threats.get(key(u.q, u.r)) || 0) >= ADVISOR.stockadeThreats && canStockade(state, u))
    .sort((a, b) => threats.get(key(b.q, b.r)) - threats.get(key(a.q, a.r)) || a.id - b.id)[0] || null;
}

// Where a beacon would watch the most: { unit, reveals } for the own unit that can light one right now (own land,
// not a city, ruin or field work, not fortified) with no visible enemy within ADVISOR.beaconQuiet tiles (a unit
// facing the enemy has better things to do) and whose fire would add at least ADVISOR.beaconNew tiles to the
// lasting watch (beaconReveals); the gold for it must leave ADVISOR.buildReserve. Most new tiles first, then the
// lowest id. Null without fog.
export function beaconPost(state, units, enemies) {
  if (!state.fog || !units.length) return null;
  if (state.gold[units[0].owner] < BEACON.gold + ADVISOR.buildReserve) return null;
  let best = null;
  for (const u of units) {
    if (u.fortified || !canBeacon(state, u) || enemies.some((e) => distance(e, u) <= ADVISOR.beaconQuiet)) continue;
    const reveals = beaconReveals(state, u).size;
    if (reveals < ADVISOR.beaconNew) continue;
    if (!best || reveals > best.reveals || (reveals === best.reveals && u.id < best.unit.id)) best = { unit: u, reveals };
  }
  return best;
}

// Gang-up warning: the own unit that ADVISOR.gangMin or more visible enemies could destroy together next turn where
// it stands (moveExposure is 'deadly' with 2+ attackers), or null. Only units that can still move and haven't
// attacked, outside an own city, not in `skip` (ids other hints already name). The priciest unit first, then the
// lowest id. Returns { unit, exposure, refuge, fortify }: `refuge` = the tile in this turn's reach (not a foreign
// city) where they could do the least – a safe one first, then the least damage, then the shortest move – among
// the ADVISOR.gangTries tiles the threat overlay rates best, as { q, r, cost, exposure }, null when all of those
// are deadly too; `fortify` = digging in where
// it stands would be enough. Changes nothing.
export function gangUpRisk(state, player, visible = null, explored = null, skip = new Set()) {
  if (state.winner !== null || state.current !== player) return null;
  const threats = threatTiles(state, player);
  const foes = state.units.filter((e) => e.owner !== player && (!visible || visible.has(key(e.q, e.r))));
  const reach = new Map();
  const reachOf = (e) => {
    if (!reach.has(e.id)) reach.set(e.id, strikeReach(state, e, { sees: () => true, knows: () => true }));
    return reach.get(e.id);
  };
  let best = null;
  for (const u of state.units) {
    if (u.owner !== player || skip.has(u.id) || u.movesLeft <= 0 || u.hasAttacked) continue;
    if ((threats.get(key(u.q, u.r)) || 0) < ADVISOR.gangMin || cityAt(state, u.q, u.r)?.owner === player) continue;
    const cost = UNIT_TYPES[u.type].cost;
    if (best && (cost < best.cost || (cost === best.cost && u.id > best.unit.id))) continue;
    // quick check first with each enemy's reach on the board as it is (the same reach moveExposure finds for a
    // unit that stays), the exact exposure only for a unit that could fall
    const k = key(u.q, u.r);
    const hits = foes.filter((e) => reachOf(e).has(k));
    if (hits.length < ADVISOR.gangMin) continue;
    const sum = hits.reduce((n, e) => n + previewAttack(state, { ...e, movesLeft: unitMove(state, e), hasAttacked: false }, u).damage, 0);
    if (sum < u.hp) continue;
    const exposure = moveExposure(state, u, u.q, u.r, visible, explored);
    if (!exposure.fatal || exposure.attackers.length < ADVISOR.gangMin) continue;
    best = { unit: u, exposure, cost };
  }
  if (!best) return null;
  const u = best.unit;
  // tiles fewer enemies reach are tried first (threat overlay count, then the shorter move); a safe one ends the
  // search, and at most ADVISOR.gangTries tiles are priced exactly – the warning has to stay quick
  const tiles = [...reachable(state, u)].map(([k, cost]) => {
    const [q, r] = k.split(',').map(Number);
    return { k, q, r, cost, n: threats.get(k) || 0 };
  }).filter((t) => (!explored || explored.has(t.k)) && !(cityAt(state, t.q, t.r) && cityAt(state, t.q, t.r).owner !== player))
    .sort((a, b) => a.n - b.n || a.cost - b.cost || a.q - b.q || a.r - b.r)
    .slice(0, ADVISOR.gangTries);
  let refuge = null;
  const order = (a) => [a.exposure.kind === 'safe' ? 0 : 1, a.exposure.damage, a.cost, a.q, a.r];
  for (const t of tiles) {
    const exp = moveExposure(state, u, t.q, t.r, visible, explored);
    if (exp.fatal) continue;
    const cand = { q: t.q, r: t.r, cost: t.cost, exposure: exp };
    if (!refuge || order(cand).map((x, i) => x - order(refuge)[i]).find((d) => d !== 0) < 0) refuge = cand;
    if (exp.kind === 'safe') break;
  }
  const fortify = canFortify(state, u) && !moveExposure(state, { ...u, fortified: true }, u.q, u.r, visible, explored).fatal;
  return { unit: u, exposure: best.exposure, refuge, fortify };
}

// "Warrior (10/10 HP) could be destroyed next turn – 3 visible enemies together can deal −12 HP where it stands;
// pull it back (a safe tile in reach is marked) or fortify it." – the gang-up warning as one line.
export function gangUpText(state, risk) {
  const u = risk.unit;
  const n = risk.exposure.attackers.length;
  const head = `${unitTitle(u)} (${u.hp}/${UNIT_TYPES[u.type].hp} HP) could be destroyed next turn – ${n} visible enemies together can deal −${risk.exposure.damage} HP where it stands`;
  const ways = [];
  if (risk.refuge) {
    const r = risk.refuge.exposure;
    ways.push(r.kind === 'safe' ? 'pull it back out of their reach (✓ tiles when selected)'
      : `pull it back to where they could deal at most −${r.damage} HP`);
  }
  if (risk.fortify) ways.push(`fortify it where it stands (+${Math.round(FORTIFY.defBonus * 100)} % defense is enough)`);
  return `${head}; ${ways.length ? ways.join(' or ') : 'no tile in reach is safer – cover it with other units or strike first'}.`;
}

// Focus fire: the visible enemy unit the player can destroy this turn only by striking it with several units
// together, or null. Uses the strike planner (move first, then strike in its order); a target counts when the
// plan is `enough`, needs 2 to ADVISOR.focusMax strikes and no needed striker would fall to a counterattack.
// Targets a single unit could finish alone are left to the sure-kill hint (`skip`, a Set of unit ids). Best: a
// bounty first, then fewer strikes, a pricier unit, fewer HP, the lowest id. Only enemies some own unit could
// reach (its moves on roads plus range) are planned. Returns { target, plan, needed } – `needed` are the strikes
// before the kill, in order. Changes nothing.
export function focusTarget(state, player, enemies, visible = null, skip = new Set(), exclude = null) {
  if (state.winner !== null || state.current !== player) return null;
  const ready = state.units.filter((u) => u.owner === player && !u.hasAttacked && !u.marched && !(exclude && exclude.has(u.id)));
  if (ready.length < 2) return null;
  let best = null;
  for (const e of enemies) {
    if (skip.has(e.id)) continue;
    // a road step costs ROAD_COST, so no unit gets farther than movesLeft / ROAD_COST tiles
    const near = ready.filter((u) => distance(u, e) <= Math.ceil(u.movesLeft / ROAD_COST) + UNIT_TYPES[u.type].range + HILLTOP.bonus);
    if (near.length < 2) continue;
    const plan = strikePlan(state, e, player, visible, exclude);
    if (!plan || !plan.enough) continue;
    const needed = plan.strikes.filter((s) => !s.spare);
    if (needed.length < 2 || needed.length > ADVISOR.focusMax || needed.some((s) => s.dies)) continue;
    const cand = { target: e, plan, needed, bounty: bountyFor(e), cost: UNIT_TYPES[e.type].cost };
    const better = !best || (cand.bounty - best.bounty || best.needed.length - cand.needed.length
      || cand.cost - best.cost || best.target.hp - cand.target.hp || best.target.id - cand.target.id) > 0;
    if (better) best = cand;
  }
  return best && { target: best.target, plan: best.plan, needed: best.needed };
}

// The own archer that should take aim, or null: { unit, foes } for an archer that can aim right now (it hasn't
// moved or attacked), isn't marching or exploring, has no visible enemy within its range (it should shoot
// instead) and sees enemies within ADVISOR.aimRadius tiles that could move onto a tile within its range next turn
// (with full movement – `foes`, lowest id first). Most foes first, then the lowest id. Changes nothing.
export function aimPost(state, units, enemies) {
  let best = null;
  const moveCache = new Map();
  const movesOf = (e) => {
    if (!moveCache.has(e.id)) {
      const ghost = { ...e, movesLeft: unitMove(state, e), hasAttacked: false };
      moveCache.set(e.id, [...searchMoves(state, ghost).result.keys()].map((k) => k.split(',').map(Number)));
    }
    return moveCache.get(e.id);
  };
  for (const u of units) {
    if (!canAim(state, u) || u.goto || u.explore) continue;
    const range = rangeAt(state, u);
    const near = enemies.filter((e) => distance(e, u) <= ADVISOR.aimRadius);
    if (!near.length || near.some((e) => distance(e, u) <= range)) continue;
    const foes = near.filter((e) => movesOf(e).some(([q, r]) => distance({ q, r }, u) <= range)).sort((a, b) => a.id - b.id);
    if (!foes.length) continue;
    if (!best || foes.length > best.foes.length || (foes.length === best.foes.length && u.id < best.unit.id)) best = { unit: u, foes };
  }
  return best;
}

// The raid the player should worry about most: { tile, e, d } for a visible enemy raider (not a scout) standing
// on (d 0) or next to (d 1) an own stockade, beacon, farm or unpillaged resource outside a city, or null. On-tile raiders
// come first, then the lowest unit id, so the hint stays stable.
export function raidThreat(state, player, enemies) {
  const raiders = enemies.filter((e) => !UNIT_TYPES[e.type].noCapture).sort((a, b) => a.id - b.id);
  if (!raiders.length) return null;
  let best = null;
  for (const tile of Object.values(state.tiles)) {
    if (!tile.stockade && !tile.beacon && !tile.farm && !(tile.resource && !isPillaged(state, tile))) continue;
    if (cityAt(state, tile.q, tile.r) || territoryOwner(state, tile.q, tile.r) !== player) continue;
    for (const e of raiders) {
      const d = distance(tile, e);
      if (d > 1) continue;
      if (!best || d < best.d || (d === best.d && e.id < best.e.id)) best = { tile, e, d };
    }
  }
  return best;
}

// "an Archer", "a Spearman"
function withArticle(word) {
  return `${/^[AEIOU]/i.test(word) ? 'an' : 'a'} ${word}`;
}

// "1 enemy horseman", "3 enemy horsemen"
function enemyCount(n, type) {
  const name = UNIT_TYPES[type].name.toLowerCase();
  return `${n} enemy ${n === 1 ? name : (/man$/.test(name) ? name.replace(/man$/, 'men') : `${name}s`)}`;
}

// Recruit suggestion for an own free city: { type, reason } or null (not own, occupied, no gold).
// Pure and fog-safe – it only looks at visible enemies and explored cities. In order:
// spearmen against enemy horsemen nearby, a catapult for a near known enemy city (when the army has
// none and few enemies are around), archers behind a melee line / warriors when enemies are near,
// a scout when much of the fog is unexplored, a horseman to grab a known neutral city, else a warrior.
// A type the player can't afford is skipped; the fallback is the cheapest affordable type.
export function suggestRecruit(state, player, city) {
  if (!city || state.winner !== null || city.owner !== player || unitAt(state, city.q, city.r)) return null;
  const gold = state.gold[player];
  const can = (type) => unitCost(state, city, type) <= gold;
  const affordable = Object.keys(UNIT_TYPES).filter(can);
  if (!affordable.length) return null;
  const cfg = ADVISOR.recruit;
  const visible = visibleTiles(state, player);
  const explored = exploredTiles(state, player);
  const near = state.units.filter((u) => u.owner !== player && visible.has(key(u.q, u.r)) && distance(u, city) <= cfg.range);
  const mine = state.units.filter((u) => u.owner === player);
  const picks = [];

  const horses = near.filter((u) => u.type === 'horseman').length;
  if (horses && horses * 2 >= near.length) picks.push(['spearman', `counters the ${enemyCount(horses, 'horseman')} nearby`]);

  const siege = state.cities
    .filter((c) => c.owner !== null && c.owner !== player && explored.has(key(c.q, c.r)) && distance(c, city) <= cfg.siegeRange)
    .sort((a, b) => distance(a, city) - distance(b, city) || a.id - b.id)[0];
  if (siege && near.length < 2 && !mine.some((u) => UNIT_TYPES[u.type].siege)) {
    picks.push(['catapult', hasBuilding(siege, 'walls') ? `ignores the walls of ${siege.name}` : `strong against the garrison of ${siege.name}`]);
  }

  if (near.length) {
    const ranged = mine.filter((u) => UNIT_TYPES[u.type].range > 1).length;
    const melee = mine.length - ranged;
    if (melee >= 2 && ranged * 2 < melee) picks.push(['archer', 'supports your front line from 2 tiles away']);
    picks.push(['warrior', `a solid defender against the ${near.length} enem${near.length === 1 ? 'y' : 'ies'} nearby`]);
  } else {
    const unknown = 1 - explored.size / Object.keys(state.tiles).length;
    if (state.fog !== false && unknown >= cfg.unknownShare && !mine.some((u) => u.type === 'scout')) {
      picks.push(['scout', `${Math.round(unknown * 100)} % of the map is still unexplored`]);
    }
    const neutral = state.cities
      .filter((c) => c.owner === null && explored.has(key(c.q, c.r)))
      .sort((a, b) => distance(a, city) - distance(b, city) || a.id - b.id)[0];
    if (neutral) picks.push(['horseman', `fast enough to take ${neutral.name}`]);
  }
  picks.push(['warrior', 'the cheapest all-round unit']);

  const hit = picks.find(([type]) => can(type));
  if (hit) return { type: hit[0], reason: hit[1] };
  const cheapest = affordable.sort((a, b) => unitCost(state, city, a) - unitCost(state, city, b) || a.localeCompare(b))[0];
  return { type: cheapest, reason: 'the best you can afford now' };
}

// ---------- save files ----------
// A save file is JSON: { format, gameVersion, saved, state }. importGame also accepts a bare state
// (the shape kept in localStorage). Imported states are migrated and checked before use.

export const SAVE_FORMAT = 'hex-realm-save';

export function exportGame(state, gameVersion = '', saved = new Date().toISOString()) {
  const clean = cloneState(state);
  clean.events = []; // pending animations don't belong in a file
  return JSON.stringify({ format: SAVE_FORMAT, gameVersion, saved, state: clean });
}

// File name for a save: hex-realm-turn-7-2026-11-09.json
export function saveFileName(state, date = new Date()) {
  return `hex-realm-turn-${state.turn}-${date.toISOString().slice(0, 10)}.json`;
}

// ---------- save slots ----------

// What a save slot shows about a game, from the player's side only (nothing hidden by the fog of war).
export function saveSummary(state) {
  const size = Object.keys(MAP_SIZES).find((k) => MAP_SIZES[k].cols === state.cols && MAP_SIZES[k].rows === state.rows);
  return {
    turn: state.turn,
    winner: state.winner,
    difficulty: DIFFICULTY[state.difficulty] ? state.difficulty : 'normal',
    size: size || `${state.cols}x${state.rows}`,
    faction: Array.isArray(state.factions) && FACTIONS[state.factions[0]] ? state.factions[0] : null,
    cities: state.cities.filter((c) => c.owner === 0).length,
    units: state.units.filter((u) => u.owner === 0).length,
    gold: Math.floor(state.gold[0]),
  };
}

// Text kept in a save slot: a save file (exportGame) with the summary added, so the slot list can be shown
// without validating every game. Loading goes through importGame like a file.
export function slotRecord(state, gameVersion = '', saved = new Date().toISOString()) {
  const data = JSON.parse(exportGame(state, gameVersion, saved));
  data.summary = saveSummary(state);
  return JSON.stringify(data);
}

// Reads a slot's text: null when the slot is empty, { error } when it can't be a game,
// else { saved, gameVersion, summary }. Never throws; a missing or odd summary is worked out from the game.
export function readSlot(text) {
  if (text === null || text === undefined || text === '') return null;
  let data;
  try { data = JSON.parse(text); } catch { return { error: 'damaged save' }; }
  if (!data || typeof data !== 'object' || data.format !== SAVE_FORMAT || !data.state || typeof data.state !== 'object') {
    return { error: 'damaged save' };
  }
  let summary = data.summary;
  const ok = summary && typeof summary === 'object' && Number.isInteger(summary.turn) && summary.turn >= 1
    && Number.isInteger(summary.cities) && Number.isInteger(summary.units) && Number.isFinite(summary.gold);
  if (!ok) {
    try { summary = saveSummary(data.state); } catch { return { error: 'damaged save' }; }
    if (!Number.isInteger(summary.turn)) return { error: 'damaged save' };
  }
  return {
    saved: typeof data.saved === 'string' ? data.saved : '',
    gameVersion: typeof data.gameVersion === 'string' ? data.gameVersion : '',
    summary,
  };
}

// Slot label: { title: 'Turn 12 · Hard · Large map', detail: 'Kingdom · 4 cities, 7 units, 23 gold' }.
// A finished game says 'won' / 'lost' instead of its army.
export function slotText(info) {
  if (!info) return { title: 'Empty', detail: '' };
  if (info.error) return { title: 'Unreadable', detail: 'this slot holds a damaged save' };
  const s = info.summary;
  const map = MAP_SIZES[s.size] ? `${MAP_SIZES[s.size].name} map` : `${s.size} map`;
  const title = `Turn ${s.turn} · ${(DIFFICULTY[s.difficulty] || DIFFICULTY.normal).name} · ${map}`;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const parts = [];
  if (FACTIONS[s.faction]) parts.push(FACTIONS[s.faction].name);
  if (s.winner === 0) parts.push('🏆 won');
  else if (s.winner !== null && s.winner !== undefined) parts.push('lost');
  else parts.push(`${count(s.cities, 'city', 'cities')}, ${count(s.units, 'unit', 'units')}, ${s.gold} gold`);
  return { title, detail: parts.join(' · ') };
}

// Storage key of a save slot (1-based); null for a slot that doesn't exist.
export function slotKey(slot) {
  return Number.isInteger(slot) && slot >= 1 && slot <= SAVE_SLOTS.count ? `game123-slot-${slot}` : null;
}

// Parses a save file. Returns { state } or { error: 'reason in English' }; never throws.
export function importGame(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: 'The file is not valid JSON.' }; }
  if (!data || typeof data !== 'object') return { error: 'The file does not contain a saved game.' };
  if (data.format !== undefined && data.format !== SAVE_FORMAT) return { error: 'This is not a Hex Realm save file.' };
  const raw = data.format === SAVE_FORMAT ? data.state : data;
  if (!raw || typeof raw !== 'object' || typeof raw.version !== 'number') {
    return { error: 'The file does not contain a saved game.' };
  }
  if (raw.version > STATE_VERSION) return { error: 'The save comes from a newer version of the game.' };
  let state;
  let problem = null;
  try {
    state = migrateState(raw);
    if (state) problem = stateProblem(state);
  } catch {
    problem = 'it cannot be read';
  }
  if (problem) return { error: `The saved game is damaged (${problem}).` };
  if (!state) return { error: 'The saved game has an unknown format.' };
  state.events = [];
  return { state };
}

// ---------- turn checkpoint ----------
// When the player's turn begins (or a game is started or loaded) the UI keeps a copy of the state; "Restart
// turn" puts the board back to it, so the player can rethink the whole turn. The game has no dice – the
// enemy's turn already happened – so a restart only takes back the player's own decisions.

// The checkpoint text for the state (a save file), or null when it isn't the player's turn.
export function turnCheckpoint(state, gameVersion = '') {
  if (!state || state.current !== 0 || state.winner !== null) return null;
  return exportGame(state, gameVersion, '');
}

// Checks a kept checkpoint against the game in progress. Returns { state } (a fresh copy to continue
// from) or { reason } – why the turn can't be restarted now; never throws.
export function restartCheck(text, state) {
  if (!state || state.winner !== null) return { reason: 'the game is over' };
  if (state.current !== 0) return { reason: 'wait for your turn' };
  if (!text) return { reason: 'nothing kept for this turn' };
  const { state: kept, error } = importGame(text);
  if (error) return { reason: 'the kept turn is damaged' };
  // the same game (map, difficulty, factions) at the same turn – a checkpoint of another game or turn is stale
  if (!sameGame(kept, state) || kept.turn !== state.turn || kept.current !== 0 || kept.winner !== null) {
    return { reason: 'nothing kept for this turn' };
  }
  // pins are notes, not moves: a turn where only pins changed has nothing to take back
  if (exportGame({ ...kept, pins: undefined }, '', '') === exportGame({ ...state, pins: undefined }, '', '')) return { reason: 'nothing to take back yet' };
  return { state: kept };
}

// Two states of the same game: the same map (seed and size), difficulty and factions.
function sameGame(a, b) {
  return !!a && !!b && a.seed === b.seed && a.difficulty === b.difficulty
    && !!a.tiles && !!b.tiles && Object.keys(a.tiles).length === Object.keys(b.tiles).length
    && JSON.stringify(a.factions) === JSON.stringify(b.factions);
}

// ---------- final score and records ----------

// Map size id of a state ('small' / 'medium' / 'large'), or null for a custom size.
function sizeId(state) {
  return Object.keys(MAP_SIZES).find((k) => MAP_SIZES[k].cols === state.cols && MAP_SIZES[k].rows === state.rows) || null;
}

// The round a victory should come by on this map to earn a speed bonus.
export function scorePar(state) {
  const id = sizeId(state);
  return id && SCORE.par[id] ? SCORE.par[id] : Math.ceil((state.cols * state.rows) / SCORE.parTiles);
}

// The final score of a finished game for `player` (null while the game goes on). Pure.
// → { total, base, won, turn, par, parts: [{ id, name, count, points }], factors: [{ id, name, mult }] }
// parts are the points before the factors (zero ones left out); total = round(max(0, base) × factors).
export function gameScore(state, player = 0) {
  if (state.winner === null || state.winner === undefined) return null;
  const st = state.stats || emptyStats();
  const won = state.winner === player;
  const par = scorePar(state);
  const cities = state.cities.filter((c) => c.owner === player).length;
  const n = (arr) => (Array.isArray(arr) && Number.isInteger(arr[player]) ? arr[player] : 0);
  const parts = [
    { id: 'victory', name: 'Victory', count: won ? 1 : 0, points: won ? SCORE.victory : 0 },
    { id: 'speed', name: `Rounds under par ${par}`, count: won ? Math.max(0, par - state.turn) : 0, each: SCORE.speedBonus },
    { id: 'cities', name: 'Cities held', count: cities, each: SCORE.city },
    { id: 'captures', name: 'Cities taken', count: n(st.captures), each: SCORE.capture },
    { id: 'kills', name: 'Enemy units destroyed', count: n(st.kills), each: SCORE.kill },
    { id: 'losses', name: 'Own units lost', count: n(st.losses), each: SCORE.loss },
  ].map(({ each, ...p }) => (each === undefined ? p : { ...p, points: p.count * each }))
    .filter((p) => p.points !== 0);
  const base = parts.reduce((a, p) => a + p.points, 0);
  const difficulty = DIFFICULTY[state.difficulty] ? state.difficulty : 'normal';
  const factors = [{ id: 'difficulty', name: DIFFICULTY[difficulty].name, mult: SCORE.difficulty[difficulty] ?? 1 }];
  if (state.fog === false) factors.push({ id: 'fog', name: 'No fog of war', mult: SCORE.noFog });
  const total = Math.round(factors.reduce((a, f) => a * f.mult, Math.max(0, base)));
  return { total, base, won, turn: state.turn, par, parts, factors };
}

// Lines of the score breakdown for the statistics: ["Victory +1000", "Rounds under par 20 (6 × 15) +90", …,
// "× 1.5 Hard"]. Pure.
export function scoreLines(score) {
  if (!score) return [];
  const sign = (x) => (x >= 0 ? `+${x}` : `−${-x}`);
  const lines = score.parts.map((p) => (p.id === 'victory' ? `${p.name} ${sign(p.points)}`
    : `${p.name} (${p.count} × ${Math.abs(p.points / p.count)}) ${sign(p.points)}`));
  if (score.base < 0) lines.push('Never below 0');
  for (const f of score.factors) if (f.mult !== 1) lines.push(`× ${f.mult} ${f.name}`);
  return lines;
}

// Identity of a game for the records: the same map, sides and settings played again count as one game.
export function gameKey(state) {
  return [state.seed, DIFFICULTY[state.difficulty] ? state.difficulty : 'normal', `${state.cols}x${state.rows}`,
    Array.isArray(state.factions) ? state.factions.join('/') : '', state.fog === false ? 'open' : 'fog',
    state.happenings ? 'events' : 'calm', state.seasons ? 'seasons' : 'summer'].join('|');
}

// A records entry for a finished game (null while it goes on). Pure.
export function recordEntry(state, gameVersion = '', when = new Date().toISOString()) {
  const score = gameScore(state, 0);
  if (!score) return null;
  return {
    game: gameKey(state),
    score: score.total,
    won: score.won,
    turn: state.turn,
    seed: state.seed,
    difficulty: DIFFICULTY[state.difficulty] ? state.difficulty : 'normal',
    size: sizeId(state) || `${state.cols}x${state.rows}`,
    faction: Array.isArray(state.factions) && FACTIONS[state.factions[0]] ? state.factions[0] : null,
    fog: state.fog !== false,
    when,
    gameVersion,
  };
}

// Whether a stored value looks like a records entry (junk from storage is dropped).
function validRecord(r) {
  return !!r && typeof r === 'object' && typeof r.game === 'string' && Number.isInteger(r.score) && r.score >= 0
    && typeof r.won === 'boolean' && Number.isInteger(r.turn) && r.turn >= 1 && typeof r.when === 'string';
}

// Best first; an equal score keeps the one set earlier first.
const recordOrder = (a, b) => b.score - a.score || (a.when < b.when ? -1 : a.when > b.when ? 1 : 0);

// The records list cleaned of junk and duplicates (one entry per game, its best), best first, at most
// RECORDS.count. Pure.
export function cleanRecords(list) {
  const best = new Map();
  for (const r of Array.isArray(list) ? list : []) {
    if (!validRecord(r)) continue;
    const old = best.get(r.game);
    if (!old || recordOrder(r, old) < 0) best.set(r.game, r);
  }
  return [...best.values()].sort(recordOrder).slice(0, RECORDS.count);
}

// Adds a finished game to the records. Pure. → { list, place, previous }
// place: the entry's 1-based place in the new list, or null when it didn't make it (or the same game already
// has an equal or better score there); previous: that game's earlier best score, or null.
export function addRecord(list, entry) {
  const clean = cleanRecords(list);
  if (!validRecord(entry)) return { list: clean, place: null, previous: null };
  const old = clean.find((r) => r.game === entry.game);
  const previous = old ? old.score : null;
  if (old && old.score >= entry.score) return { list: clean, place: null, previous };
  const next = [...clean.filter((r) => r !== old), entry].sort(recordOrder).slice(0, RECORDS.count);
  const i = next.indexOf(entry);
  return { list: next, place: i < 0 ? null : i + 1, previous };
}

// One line of the records list: { title: "1 290 points", detail: "🏆 Victory in round 14 · Hard · Small map · Horde · map 7" }.
export function recordText(r) {
  const map = MAP_SIZES[r.size] ? `${MAP_SIZES[r.size].name} map` : `${r.size} map`;
  const parts = [`${r.won ? '🏆 Victory' : 'Defeat'} in round ${r.turn}`, (DIFFICULTY[r.difficulty] || DIFFICULTY.normal).name, map];
  if (FACTIONS[r.faction]) parts.push(FACTIONS[r.faction].name);
  if (r.fog === false) parts.push('no fog');
  if (Number.isInteger(r.seed)) parts.push(`map ${r.seed}`);
  return { title: `${r.score} point${r.score === 1 ? '' : 's'}`, detail: parts.join(' · ') };
}

// What the game-over banner adds: "Score 1290 – a new best!" / "Score 410 – 3rd in your records." /
// "Score 410 (your best on this map is 520)." / "Score 0." Pure.
export function recordBannerText(score, result) {
  if (!score) return '';
  const head = `Score ${score.total}`;
  if (result && result.place === 1) return `${head} – a new best!`;
  if (result && result.place) {
    const p = result.place;
    const nth = p === 2 ? '2nd' : p === 3 ? '3rd' : `${p}th`;
    return `${head} – ${nth} in your records.`;
  }
  if (result && result.previous !== null && result.previous !== undefined) return `${head} (your best on this map is ${result.previous}).`;
  return `${head}.`;
}

// ---------- medals ----------
// Feats of a finished game (MEDALS.kinds), collected in the browser across games:
// { [id]: { count, first, keys: [gameKey…] } } – count is the number of different games that earned it.

// The medal ids a finished game earns for `player`, in MEDALS.kinds order ([] while the game goes on). Pure.
export function earnedMedals(state, player = 0) {
  if (state.winner === null || state.winner === undefined) return [];
  const st = state.stats || emptyStats();
  const n = (arr) => (Array.isArray(arr) && Number.isInteger(arr[player]) ? arr[player] : 0);
  const won = state.winner === player;
  const best = hallOfFame(state, player, 1)[0];
  const has = {
    victory: won,
    swift: won && state.turn <= scorePar(state),
    flawless: won && n(st.losses) === 0,
    conqueror: n(st.captures) >= MEDALS.conqueror,
    warlord: n(st.kills) >= MEDALS.warlord,
    legend: !!best && best.kills >= MEDALS.legend,
    vast: won && sizeId(state) === 'large',
    iron: won && state.difficulty === 'hard' && state.fog !== false,
  };
  return Object.keys(MEDALS.kinds).filter((id) => has[id]);
}

// The medal collection cleaned of junk (unknown medals, bad entries). Pure.
export function cleanMedals(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of Object.keys(MEDALS.kinds)) {
    const m = raw[id];
    if (!m || typeof m !== 'object' || typeof m.first !== 'string' || !Array.isArray(m.keys)) continue;
    const keys = [...new Set(m.keys.filter((k) => typeof k === 'string'))].slice(-MEDALS.keep);
    const count = Number.isInteger(m.count) && m.count >= keys.length ? m.count : keys.length;
    if (count < 1) continue;
    out[id] = { count, first: m.first, keys };
  }
  return out;
}

// Adds the medals of a finished game to the collection. Pure. → { collection, fresh, again }
// fresh: medals earned for the first time ever; again: ones already held, earned by a new game.
// The same game (gameKey) finished again adds nothing.
export function addMedals(collection, state, when = new Date().toISOString()) {
  const next = cleanMedals(collection);
  const game = gameKey(state);
  const fresh = [];
  const again = [];
  for (const id of earnedMedals(state, 0)) {
    const old = next[id];
    if (!old) {
      next[id] = { count: 1, first: when, keys: [game] };
      fresh.push(id);
    } else if (!old.keys.includes(game)) {
      next[id] = { ...old, count: old.count + 1, keys: [...old.keys, game].slice(-MEDALS.keep) };
      again.push(id);
    }
  }
  return { collection: next, fresh, again };
}

// Every medal for the statistics panel, held ones first (in kinds order), then the ones still to earn.
// Each row: { id, icon, name, text, held, count, first }. Pure.
export function medalRows(collection) {
  const c = cleanMedals(collection);
  const rows = Object.entries(MEDALS.kinds).map(([id, k]) => ({
    id, icon: k.icon, name: k.name, text: k.text, held: !!c[id], count: c[id] ? c[id].count : 0, first: c[id] ? c[id].first : null,
  }));
  return [...rows.filter((r) => r.held), ...rows.filter((r) => !r.held)];
}

// "3 of 8" for the panel heading. Pure.
export function medalSummary(collection) {
  return `${Object.keys(cleanMedals(collection)).length} of ${Object.keys(MEDALS.kinds).length}`;
}

// What the game-over banner adds for new medals: "🎖 New medal: Swift campaign!" /
// "🎖 New medals: Not one lost, Warlord!" ('' without any). Pure.
export function medalBannerText(fresh) {
  const names = (fresh || []).filter((id) => MEDALS.kinds[id]).map((id) => MEDALS.kinds[id].name);
  if (!names.length) return '';
  return `🎖 New medal${names.length > 1 ? 's' : ''}: ${names.join(', ')}!`;
}

// ---------- career ----------
// A list of finished games (oldest first), kept in the browser: [{ game, won, difficulty, size, turn, kills,
// losses, when }]. The summary counts games, wins, streaks and the fastest victory per map size.

// The career entry of a finished game (null while it goes on). Pure.
export function careerEntry(state, when = new Date().toISOString()) {
  if (state.winner === null || state.winner === undefined) return null;
  const st = state.stats || emptyStats();
  const n = (arr) => (Array.isArray(arr) && Number.isInteger(arr[0]) ? arr[0] : 0);
  return {
    game: gameKey(state),
    won: state.winner === 0,
    difficulty: DIFFICULTY[state.difficulty] ? state.difficulty : 'normal',
    size: sizeId(state) || `${state.cols}x${state.rows}`,
    turn: state.turn,
    kills: n(st.kills),
    losses: n(st.losses),
    when,
  };
}

function validCareer(e) {
  return !!e && typeof e === 'object' && typeof e.game === 'string' && typeof e.won === 'boolean'
    && Number.isInteger(e.turn) && e.turn >= 1 && typeof e.when === 'string'
    && Number.isInteger(e.kills) && e.kills >= 0 && Number.isInteger(e.losses) && e.losses >= 0;
}

// The career list cleaned of junk; one entry per game (the later result wins, at the place the game was
// first finished), oldest first, at most CAREER.keep of the newest. Pure.
export function cleanCareer(list) {
  const out = [];
  const at = new Map();
  for (const e of Array.isArray(list) ? list : []) {
    if (!validCareer(e)) continue;
    const entry = { ...e, difficulty: DIFFICULTY[e.difficulty] ? e.difficulty : 'normal', size: typeof e.size === 'string' ? e.size : '?' };
    if (at.has(e.game)) out[at.get(e.game)] = { ...entry, when: out[at.get(e.game)].when };
    else { at.set(e.game, out.length); out.push(entry); }
  }
  return out.slice(-CAREER.keep);
}

// Adds a finished game to the career. Pure. → { list, change: 'new' | 'updated' | 'same' | null }
// The same game finished again replaces its result in place (so streaks follow the order games were first
// finished); null when the entry is not valid.
export function addCareer(list, entry) {
  const clean = cleanCareer(list);
  if (!validCareer(entry)) return { list: clean, change: null };
  const i = clean.findIndex((e) => e.game === entry.game);
  if (i < 0) return { list: cleanCareer([...clean, entry]), change: 'new' };
  const old = clean[i];
  const same = old.won === entry.won && old.turn === entry.turn && old.kills === entry.kills && old.losses === entry.losses;
  if (same) return { list: clean, change: 'same' };
  const next = clean.slice();
  next[i] = { ...entry, when: old.when };
  return { list: next, change: 'updated' };
}

// Totals of the career. Pure. → { games, wins, losses, rate (0–100), streak, best, kills, lost,
// byDifficulty: { easy|normal|hard: { wins, losses } }, fastest: { [size]: turn } }
// streak: wins in a row at the end of the list (0 after a defeat); best: the longest such run.
export function careerSummary(list) {
  const games = cleanCareer(list);
  const byDifficulty = Object.fromEntries(Object.keys(DIFFICULTY).map((d) => [d, { wins: 0, losses: 0 }]));
  const fastest = {};
  let wins = 0; let run = 0; let best = 0; let kills = 0; let lost = 0;
  for (const e of games) {
    kills += e.kills;
    lost += e.losses;
    const d = byDifficulty[e.difficulty];
    if (e.won) {
      wins++; run++; best = Math.max(best, run);
      if (d) d.wins++;
      if (fastest[e.size] === undefined || e.turn < fastest[e.size]) fastest[e.size] = e.turn;
    } else {
      run = 0;
      if (d) d.losses++;
    }
  }
  return {
    games: games.length, wins, losses: games.length - wins,
    rate: games.length ? Math.round((wins / games.length) * 100) : 0,
    streak: run, best, kills, lost, byDifficulty, fastest,
  };
}

// Lines for the statistics panel ([] without any finished game). Pure.
export function careerLines(summary) {
  if (!summary || !summary.games) return [];
  const s = summary;
  const plural = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
  const lines = [`${plural(s.games, 'game')} finished: ${s.wins} ${s.wins === 1 ? 'victory' : 'victories'}, ${plural(s.losses, 'defeat')} (${s.rate} % won)`];
  lines.push(s.streak > 0 ? `Win streak: ${s.streak} in a row (best ${s.best})` : `Win streak: none now (best ${s.best})`);
  const diff = Object.keys(DIFFICULTY).filter((d) => s.byDifficulty[d] && s.byDifficulty[d].wins + s.byDifficulty[d].losses > 0)
    .map((d) => `${DIFFICULTY[d].name} ${s.byDifficulty[d].wins}–${s.byDifficulty[d].losses}`);
  if (diff.length) lines.push(`By difficulty (won–lost): ${diff.join(' · ')}`);
  const sizes = Object.keys(s.fastest).sort((a, b) => {
    const ia = Object.keys(MAP_SIZES).indexOf(a); const ib = Object.keys(MAP_SIZES).indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a < b ? -1 : 1);
  }).map((k) => `${MAP_SIZES[k] ? MAP_SIZES[k].name : k} round ${s.fastest[k]}`);
  if (sizes.length) lines.push(`Fastest victory: ${sizes.join(' · ')}`);
  lines.push(`Enemy units destroyed: ${s.kills} · own units lost: ${s.lost}`);
  return lines;
}

// What the game-over banner adds for a win streak: "🔥 3 wins in a row!" ('' after a defeat or a shorter run). Pure.
export function careerBannerText(summary, won) {
  if (!won || !summary || summary.streak < CAREER.streakBanner) return '';
  return `🔥 ${summary.streak} wins in a row!`;
}

// ---------- turn history ----------
// A rolling list of how the player's last turns began (slot records, oldest first), kept in the browser.
// turnHistory is called whenever a turn checkpoint is taken; entries of another game, damaged ones and
// ones from this or a later turn (a branch the player went back from) are dropped. Pure.
function historyState(text) {
  if (typeof text !== 'string') return null;
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || data.format !== SAVE_FORMAT || !data.state || typeof data.state !== 'object' || !Number.isInteger(data.state.turn)) return null;
  return data.state;
}

export function turnHistory(list, state, gameVersion = '', saved = new Date().toISOString()) {
  const texts = Array.isArray(list) ? list.filter((t) => typeof t === 'string') : [];
  if (!state || state.current !== 0 || state.winner !== null) return texts;
  const kept = texts.filter((t) => {
    const s = historyState(t);
    return s && sameGame(s, state) && s.turn < state.turn;
  });
  kept.push(slotRecord(state, gameVersion, saved));
  return kept.slice(-TURN_HISTORY.count);
}

// Entries the player can go back to, newest first: { index, turn, info } (info = readSlot). While the game
// runs only earlier turns are offered (the turn in progress is the restart button's job); after the game
// every kept turn is.
export function historyEntries(list, state) {
  if (!state || !Array.isArray(list)) return [];
  const over = state.winner !== null;
  const out = [];
  list.forEach((text, index) => {
    const s = historyState(text);
    if (!s || !sameGame(s, state) || !(over ? s.turn <= state.turn : s.turn < state.turn)) return;
    const info = readSlot(text);
    if (info && !info.error) out.push({ index, turn: s.turn, info });
  });
  return out.sort((a, b) => b.turn - a.turn || b.index - a.index);
}

// Checks a history entry against the game in progress: { state } (a fresh copy) or { reason }; never throws.
export function rewindCheck(text, state) {
  if (!state) return { reason: 'no game' };
  if (state.winner === null && state.current !== 0) return { reason: 'wait for your turn' };
  const kept = historyState(text);
  if (!kept) return { reason: 'the kept turn is damaged' };
  if (!sameGame(kept, state)) return { reason: 'this turn belongs to another game' };
  if (state.winner === null ? kept.turn >= state.turn : kept.turn > state.turn) return { reason: 'not an earlier turn' };
  const { state: back, error } = importGame(text);
  if (error) return { reason: 'the kept turn is damaged' };
  return { state: back };
}

// Row label of a history entry: { title: 'Turn 5 · 3 turns ago', detail: '4 cities, 7 units, 23 gold' }.
export function historyText(entry, currentTurn) {
  const ago = currentTurn - entry.turn;
  const when = ago <= 0 ? 'the final turn' : ago === 1 ? '1 turn ago' : `${ago} turns ago`;
  const s = entry.info.summary;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return {
    title: `Turn ${entry.turn} · ${when}`,
    detail: `${count(s.cities, 'city', 'cities')}, ${count(s.units, 'unit', 'units')}, ${s.gold} gold`,
  };
}

// Button label and tooltip for the restart (check = restartCheck result, armed = waiting for the second press).
export function restartText(check, turn, armed = false) {
  if (check.state) {
    return armed
      ? { label: '⟲ Restart? Press again', title: `Everything you did in turn ${turn} is taken back – press again to confirm (U)` }
      : { label: `⟲ Restart turn ${turn}`, title: `Put the board back to how turn ${turn} began and play it again (U)` };
  }
  return { label: `⟲ Restart turn ${turn}`, title: `Can't restart: ${check.reason}` };
}

// Basic sanity check of a state's shape; returns a short description of the first problem or null.
export function stateProblem(s) {
  const isInt = (x) => Number.isInteger(x);
  if (!s.tiles || typeof s.tiles !== 'object' || Array.isArray(s.tiles)) return 'no map';
  for (const [k, t] of Object.entries(s.tiles)) {
    if (!t || k !== key(t.q, t.r) || !TERRAIN[t.terrain]) return `bad tile ${k}`;
    if (t.sapling !== undefined && !(isInt(t.sapling) && t.sapling >= 1 && t.terrain === 'plains')) return `bad saplings on ${k}`;
    if (t.farm !== undefined && !(t.farm === true && t.terrain === 'plains')) return `bad farm on ${k}`;
    if (t.stockade !== undefined && !(t.stockade === true && TERRAIN[t.terrain].passable)) return `bad stockade on ${k}`;
    if (t.beacon !== undefined && !(t.beacon === true && TERRAIN[t.terrain].passable && !t.stockade)) return `bad beacon on ${k}`;
  }
  if (!Array.isArray(s.cities) || !s.cities.length) return 'no cities';
  if (!Array.isArray(s.units)) return 'no units';
  if (!Array.isArray(s.gold) || s.gold.length !== PLAYERS.length || !s.gold.every(Number.isFinite)) return 'bad gold';
  if (!isInt(s.turn) || s.turn < 1) return 'bad turn';
  if (!isInt(s.current) || s.current < 0 || s.current >= PLAYERS.length) return 'bad current player';
  const validOwner = (o) => o === null || (isInt(o) && o >= 0 && o < PLAYERS.length);
  for (const c of s.cities) {
    if (!c || !s.tiles[key(c.q, c.r)] || !validOwner(c.owner)) return `bad city ${c && c.name}`;
    if (c.rally !== undefined && !(c.rally && s.tiles[key(c.rally.q, c.rally.r)])) return `bad rally point of ${c.name}`;
    if (c.size !== undefined && !(isInt(c.size) && c.size >= 1 && c.size <= GROWTH.maxSize)) return `bad size of ${c.name}`;
    if (c.growth !== undefined && !(isInt(c.growth) && c.growth >= 0 && c.growth < 100)) return `bad growth of ${c.name}`;
    if (c.focus !== undefined && !(Object.hasOwn(FOCUS.kinds, c.focus) && c.focus !== 'balanced' && c.owner !== null)) return `bad focus of ${c.name}`;
    if (c.order !== undefined && !(Object.hasOwn(UNIT_TYPES, c.order) && c.owner !== null)) return `bad order of ${c.name}`;
    if (c.buildOrder !== undefined && !(Object.hasOwn(BUILDINGS, c.buildOrder) && c.owner !== null && !hasBuilding(c, c.buildOrder))) return `bad build order of ${c.name}`;
    if (c.unrest !== undefined && !(isInt(c.unrest) && c.unrest >= 0 && c.unrest <= UNREST.turns)) return `bad unrest of ${c.name}`;
    if (c.breach !== undefined && !(isInt(c.breach) && c.breach >= 1 && c.breach <= BREACH.turns && c.owner !== null)) return `bad breach of ${c.name}`;
    if (c.siege !== undefined && !(isInt(c.siege) && c.siege >= 1 && c.siege < SIEGE.starve && c.owner !== null)) return `bad siege of ${c.name}`;
  }
  if (s.cityMemory !== undefined) {
    if (!Array.isArray(s.cityMemory) || s.cityMemory.length !== PLAYERS.length) return 'bad city memory';
    const ids = new Set(s.cities.map((c) => String(c.id)));
    for (const mem of s.cityMemory) {
      if (!mem || typeof mem !== 'object' || Array.isArray(mem)) return 'bad city memory';
      for (const [id, m] of Object.entries(mem)) {
        const ok = ids.has(id) && m && validOwner(m.owner) && isInt(m.size) && m.size >= 1 && m.size <= GROWTH.maxSize
          && Array.isArray(m.buildings) && m.buildings.every((b) => Object.hasOwn(BUILDINGS, b))
          && (m.garrison === null || Object.hasOwn(UNIT_TYPES, m.garrison)) && isInt(m.turn) && m.turn >= 1 && m.turn <= s.turn
          && (m.unrest === undefined || (isInt(m.unrest) && m.unrest >= 1 && m.unrest <= UNREST.turns))
          && (m.breach === undefined || (isInt(m.breach) && m.breach >= 1 && m.breach <= BREACH.turns));
        if (!ok) return `bad city memory of city ${id}`;
      }
    }
  }
  const taken = new Set();
  for (const u of s.units) {
    if (!u || !UNIT_TYPES[u.type] || !isInt(u.owner) || u.owner < 0 || u.owner >= PLAYERS.length) return 'bad unit';
    const k = key(u.q, u.r);
    if (!s.tiles[k] || !TERRAIN[s.tiles[k].terrain].passable) return `unit ${u.id} off the map`;
    if (taken.has(k)) return `two units on ${k}`;
    taken.add(k);
    if (!Number.isFinite(u.hp) || u.hp <= 0) return `unit ${u.id} has no HP`;
    if (u.marched !== undefined && u.marched !== true) return `unit ${u.id} has a bad forced march`;
    if (u.raided !== undefined && u.raided !== true) return `unit ${u.id} has a bad hit and run`;
    if (u.pursuit !== undefined && !(u.pursuit && isInt(u.pursuit.q) && isInt(u.pursuit.r) && distance(u, u.pursuit) === 1)) return `unit ${u.id} has a bad pursuit`;
    if (u.goto !== undefined && !(u.goto && isInt(u.goto.q) && isInt(u.goto.r) && s.tiles[key(u.goto.q, u.goto.r)]
      && (u.goto.patrol === undefined || (u.goto.patrol && isInt(u.goto.patrol.q) && isInt(u.goto.patrol.r) && s.tiles[key(u.goto.patrol.q, u.goto.patrol.r)]))
      && (u.goto.follow === undefined || (isInt(u.goto.follow) && u.goto.follow !== u.id && u.goto.patrol === undefined))
      && (u.goto.heal === undefined || (isInt(u.goto.heal) && u.goto.patrol === undefined && u.goto.follow === undefined))
      && (u.goto.hold === undefined || (u.goto.hold === true && u.goto.patrol === undefined && u.goto.follow === undefined && u.goto.heal === undefined)))) return `unit ${u.id} has a bad move order`;
    if (u.sentry !== undefined && !Object.hasOwn(SENTRY_TEXT, u.sentry)) return `unit ${u.id} has a bad watch order`;
    if (u.skip !== undefined && !(u.skip === true && u.owner === s.current)) return `unit ${u.id} has a bad skip`;
    if (u.overwatch !== undefined && !(u.overwatch === true && OVERWATCH.types.includes(u.type))) return `unit ${u.id} has a bad aim`;
    if (u.perks !== undefined && !(Array.isArray(u.perks) && u.perks.length < RANKS.length && new Set(u.perks).size === u.perks.length
      && u.perks.every((p) => Object.hasOwn(PERKS.kinds, p)))) return `unit ${u.id} has bad perks`;
    if (u.name !== undefined && !(typeof u.name === 'string' && u.name.length > 0 && u.name.length <= 40)) return `unit ${u.id} has a bad name`;
    if (u.kills !== undefined && !(isInt(u.kills) && u.kills >= 0)) return `unit ${u.id} has bad kills`;
    if (u.born !== undefined && !(isInt(u.born) && u.born >= 1 && u.born <= s.turn)) return `unit ${u.id} has a bad service start`;
    if (u.battles !== undefined && !(isInt(u.battles) && u.battles >= 0)) return `unit ${u.id} has bad battles`;
    if (u.taken !== undefined && !(isInt(u.taken) && u.taken >= 0)) return `unit ${u.id} has bad cities taken`;
    if (u.wanted !== undefined && !(u.wanted && isInt(u.wanted.by) && u.wanted.by >= 0 && u.wanted.by < PLAYERS.length && u.wanted.by !== u.owner
      && isInt(u.wanted.left) && u.wanted.left >= 1 && u.wanted.left <= VENGEANCE.turns + 1
      && typeof u.wanted.hero === 'string' && u.wanted.hero.length > 0 && u.wanted.hero.length <= 40)) return `unit ${u.id} has a bad vengeance mark`;
  }
  if (s.fallen !== undefined) {
    if (!Array.isArray(s.fallen)) return 'bad hall of fame';
    for (const f of s.fallen) {
      if (!f || typeof f.name !== 'string' || f.name.length > 40 || !UNIT_TYPES[f.type] || !validOwner(f.owner)
        || !isInt(f.kills) || f.kills < 0 || !isInt(f.xp) || f.xp < 0) return 'bad hall of fame';
    }
  }
  if (s.milestones !== undefined) {
    if (!Array.isArray(s.milestones) || s.milestones.length > MILESTONES.limit) return 'bad war timeline';
    for (const m of s.milestones) {
      if (!m || !isInt(m.turn) || m.turn < 1 || !MILESTONES.kinds[m.kind] || m.kind === 'lead' || !validOwner(m.player) || m.player === null
        || typeof m.text !== 'string' || m.text.length > 200) return 'bad war timeline';
      if (m.seen !== undefined && !(Array.isArray(m.seen) && m.seen.every((p) => validOwner(p) && p !== null))) return 'bad war timeline';
    }
  }
  if (s.log !== undefined) {
    if (!Array.isArray(s.log)) return 'bad chronicle';
    for (const e of s.log) {
      if (!e || !isInt(e.turn) || typeof e.msg !== 'string') return 'bad chronicle';
      if ((e.q !== undefined || e.r !== undefined) && !s.tiles[key(e.q, e.r)]) return 'bad chronicle place';
    }
  }
  if (s.pins !== undefined) {
    if (!Array.isArray(s.pins) || s.pins.length !== PLAYERS.length) return 'bad map pins';
    for (const list of s.pins) {
      if (!Array.isArray(list) || list.length > PINS.max) return 'bad map pins';
      const at = new Set();
      for (const p of list) {
        if (!p || !s.tiles[key(p.q, p.r)] || !Object.hasOwn(PINS.kinds, p.kind) || at.has(key(p.q, p.r))) return 'bad map pins';
        at.add(key(p.q, p.r));
      }
    }
  }
  if (s.seasons !== undefined && typeof s.seasons !== 'boolean') return 'bad seasons';
  if (s.rival !== undefined && s.rival !== null && !cleanRival(s.rival)) return 'bad friend\'s result';
  if (s.winner !== null && s.winner !== undefined && !validOwner(s.winner)) return 'bad winner';
  return null;
}

// ---------- daily challenge ----------
// One map and settings per calendar day, made from the date alone, so everyone gets the same game that day.
// Nothing is stored in the game: a game is recognised as a day's challenge by its game key.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// The local calendar day of a date as "YYYY-MM-DD".
export function dailyDay(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

// The day `back` days before `day` ("YYYY-MM-DD"; computed in UTC so summer time can't skip a day).
function dayBefore(day, back) {
  const m = DAY_RE.exec(day);
  const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - back));
  return t.toISOString().slice(0, 10);
}

// A 32-bit FNV-1a hash of a string.
function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// The createGame options of a day's challenge (null for a malformed day). Pure.
// → { day, seed, size, faction, aiFaction, difficulty, fog, happenings, seasons }
export function dailyChallenge(day) {
  if (typeof day !== 'string' || !DAY_RE.test(day) || dayBefore(day, 0) !== day) return null;
  const h = hashText(`hex-realm-daily|${day}`);
  const seed = (h % 999999999) + 1; // 1–999 999 999: fits the dialog's 9-digit map number
  const factions = Object.keys(FACTIONS);
  const pick = (list, salt) => list[hashText(`${salt}|${day}`) % list.length];
  const faction = pick(factions, 'faction');
  return {
    day,
    seed,
    size: pick(DAILY.sizes, 'size'),
    faction,
    aiFaction: defaultAiFaction(seed, faction),
    difficulty: pick(DAILY.difficulties, 'difficulty'),
    fog: true,
    happenings: true,
    seasons: true,
  };
}

// The records / career game key of a day's challenge (the same as gameKey of the game it starts).
export function dailyKey(day) {
  const o = dailyChallenge(day);
  if (!o) return null;
  const { cols, rows } = MAP_SIZES[o.size];
  return gameKey({ seed: o.seed, difficulty: o.difficulty, cols, rows, factions: [o.faction, o.aiFaction],
    fog: o.fog, happenings: o.happenings, seasons: o.seasons });
}

// Which day's challenge a game is: `today` or one of the DAILY.days − 1 days before it, else null. Pure.
export function dailyOf(state, today) {
  if (!state || typeof today !== 'string' || !DAY_RE.test(today)) return null;
  const k = gameKey(state);
  for (let back = 0; back < DAILY.days; back++) {
    const day = dayBefore(today, back);
    if (dailyKey(day) === k) return day;
  }
  return null;
}

// "13 Dec" for "2026-12-13".
export function dailyDate(day) {
  const m = DAY_RE.exec(String(day));
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}` : '';
}

// "Medium map · Forest Folk · Normal" – what a day's challenge is.
export function dailyText(day) {
  const o = dailyChallenge(day);
  if (!o) return '';
  return `${MAP_SIZES[o.size].name} map · ${FACTIONS[o.faction].name} · ${DIFFICULTY[o.difficulty].name}`;
}

// How the player did in a day's challenge so far, from the records and career kept in the browser. Pure.
// → { played (finished games), won, best (best score or null), bestTurn (round of the best victory or null) }
export function dailyResult(day, records, career) {
  const k = dailyKey(day);
  const games = cleanCareer(career).filter((e) => e.game === k);
  const rec = cleanRecords(records).find((r) => r.game === k) || null;
  const wins = games.filter((e) => e.won);
  return {
    played: games.length,
    won: wins.length > 0,
    best: rec ? rec.score : null,
    bestTurn: wins.length ? Math.min(...wins.map((e) => e.turn)) : null,
  };
}

// The line under the dialog's daily button: what you did today, or that it's still waiting. Pure.
export function dailyResultText(result) {
  if (!result || !result.played) return 'Not played yet – the same map for everyone today.';
  const parts = [result.won ? `🏆 Won in round ${result.bestTurn}` : 'Not won yet'];
  if (result.best !== null) parts.push(`best score ${result.best}`);
  return `${parts.join(' · ')}.`;
}

// ---------- challenge week and daily streak ----------
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Sun" for "2026-12-13" ('' for a malformed day).
export function dailyWeekday(day) {
  if (!dailyChallenge(day)) return '';
  const m = DAY_RE.exec(day);
  return WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()];
}

// 'won' | 'lost' (finished but never won) | 'open' (not finished yet) – how a day's result is marked.
export function dailyStatus(result) {
  if (!result || !result.played) return 'open';
  return result.won ? 'won' : 'lost';
}

// The last DAILY.days challenges up to `today`, oldest first (today last), with how the player did in each. Pure.
// → [{ day, date, weekday, text, result, status, today }]; [] for a malformed day.
export function dailyWeek(today, records, career) {
  if (!dailyChallenge(today)) return [];
  const rows = [];
  for (let back = DAILY.days - 1; back >= 0; back--) {
    const day = dayBefore(today, back);
    const result = dailyResult(day, records, career);
    rows.push({ day, date: dailyDate(day), weekday: dailyWeekday(day), text: dailyText(day), result,
      status: dailyStatus(result), today: back === 0 });
  }
  return rows;
}

// The tooltip / label of one day of the challenge week.
export function dailyWeekTip(row) {
  if (!row) return '';
  const res = row.result && row.result.played ? dailyResultText(row.result) : 'Not played yet.';
  return `${row.today ? 'Today' : `${row.weekday} ${row.date}`}: ${row.text}. ${res}`;
}

// Days in a row whose challenge the player has won (whenever it was played), counted back from today –
// or from yesterday while today's is still open – and the longest such run in the last DAILY.streakDays days. Pure.
// → { current, best }
export function dailyStreak(today, career) {
  if (!dailyChallenge(today)) return { current: 0, best: 0 };
  const won = new Set(cleanCareer(career).filter((e) => e.won).map((e) => e.game));
  if (!won.size) return { current: 0, best: 0 };
  const wins = [];
  for (let back = 0; back < DAILY.streakDays; back++) wins.push(won.has(dailyKey(dayBefore(today, back))));
  let current = 0;
  for (let i = wins[0] ? 0 : 1; i < wins.length && wins[i]; i++) current++;
  let best = 0;
  let run = 0;
  for (const w of wins) { run = w ? run + 1 : 0; best = Math.max(best, run); }
  return { current, best };
}

// "🔥 3 days in a row won (best 5)." – '' while no daily challenge has been won.
export function dailyStreakText(streak) {
  if (!streak || !streak.best) return '';
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  if (!streak.current) return `Best daily streak: ${days(streak.best)}. Win today's to start a new one.`;
  const tail = streak.best > streak.current ? ` (best ${streak.best})` : '';
  return `🔥 Daily streak: ${days(streak.current)} won in a row${tail}.`;
}

// ---------- sharing a result ----------
// A finished game as a few lines of plain text the player can paste to a friend: which game it was (the
// day's challenge or the map number, so they can play the same one), the result, score and a strip of
// coloured squares telling how the strength of the armies went. Nothing leaves the browser by itself.

// One square per stretch of the game: 🟩 ahead, 🟨 even, 🟥 behind (army power of `player` vs the other side).
// At most SHARE.strip squares, evenly picked from the history with the last turn always included. Pure.
export function strengthStrip(history, player = 0) {
  const h = Array.isArray(history) ? history.filter((e) => e && Array.isArray(e.power)) : [];
  if (h.length < 2) return '';
  const n = Math.min(SHARE.strip, h.length);
  let out = '';
  for (let i = 0; i < n; i++) {
    const e = h[Math.round((i * (h.length - 1)) / (n - 1))];
    const own = Math.max(0, Number(e.power[player]) || 0);
    const foe = Math.max(0, Number(e.power[1 - player]) || 0);
    if (own > 0 && own >= foe * SHARE.ahead) out += '🟩';
    else if (foe > 0 && foe >= own * SHARE.ahead) out += '🟥';
    else out += '🟨';
  }
  return out;
}

// The share text of a finished game for the player (null while it goes on). `today` ("YYYY-MM-DD") lets a
// day's challenge be named as such; `version` is the game version. Pure.
export function shareText(state, { today = null, version = '', url = null } = {}) {
  const score = gameScore(state, 0);
  if (!score) return null;
  const st = state.stats || emptyStats();
  const n = (arr) => (Array.isArray(arr) && Number.isInteger(arr[0]) ? arr[0] : 0);
  const day = today ? dailyOf(state, today) : null;
  const title = `Hex Realm${version ? ` v${version}` : ''} – ${day ? `📅 Daily challenge ${dailyDate(day)}` : `map ${state.seed}`}`;
  const id = sizeId(state);
  const faction = (f) => (FACTIONS[f] ? FACTIONS[f].name : null);
  const sides = Array.isArray(state.factions) && faction(state.factions[0])
    ? `${faction(state.factions[0])}${faction(state.factions[1]) ? ` vs ${faction(state.factions[1])}` : ''}` : null;
  const settings = [
    id ? `${MAP_SIZES[id].name} map` : `${state.cols}×${state.rows} map`,
    sides,
    DIFFICULTY[state.difficulty] ? DIFFICULTY[state.difficulty].name : DIFFICULTY.normal.name,
    state.fog === false ? 'no fog' : null,
  ].filter(Boolean).join(' · ');
  const result = score.won ? `🏆 Victory in round ${state.turn} (par ${score.par})` : `☠ Defeat in round ${state.turn}`;
  const tally = [`🏅 ${score.total} point${score.total === 1 ? '' : 's'}`, `⚔ ${n(st.kills)} destroyed`,
    `🏰 ${n(st.captures)} taken`, `✝ ${n(st.losses)} lost`].join(' · ');
  const code = challengeCode(challengeOf(state));
  const play = code ? `🎯 Play the same game: ${challengeLink(code, url) || code}` : null;
  return [title, result, settings, tally, rivalShareLine(rivalOutcome(state)), play, strengthStrip(state.history, 0)]
    .filter(Boolean).join('\n');
}

// ---------- challenge codes ----------

const codeLetter = (table, id) => (Object.hasOwn(table, id) ? table[id] : null);
const codeId = (table, letter) => Object.keys(table).find((id) => table[id] === letter) || null;
const codeCheck = (body) => String.fromCharCode(97 + (hashText(`hex-realm-code|${body}`) % 26));

// The createGame options that start this very game again from a challenge code, or null when the game can't be
// told in one (a custom map size, an old game without factions, an odd seed). Pure.
export function challengeOf(state) {
  if (!state || !Number.isInteger(state.seed) || state.seed < 0 || state.seed > CHALLENGE.maxSeed) return null;
  const size = sizeId(state);
  if (!size || !Array.isArray(state.cities) || state.cities.length !== MAP_SIZES[size].neutralCities + PLAYERS.length) return null;
  const [faction, aiFaction] = Array.isArray(state.factions) ? state.factions : [];
  if (!codeLetter(CHALLENGE.factions, faction) || !codeLetter(CHALLENGE.factions, aiFaction)) return null;
  return {
    seed: state.seed,
    size,
    faction,
    aiFaction,
    difficulty: DIFFICULTY[state.difficulty] ? state.difficulty : 'normal',
    fog: state.fog !== false,
    happenings: !!state.happenings,
    seasons: !!state.seasons,
  };
}

// "HEX-4242-smhfh7q" for createGame options (null when something can't be coded). Pure.
export function challengeCode(o) {
  if (!o || !Number.isInteger(o.seed) || o.seed < 0 || o.seed > CHALLENGE.maxSeed) return null;
  const letters = [codeLetter(CHALLENGE.sizes, o.size), codeLetter(CHALLENGE.factions, o.faction),
    codeLetter(CHALLENGE.factions, o.aiFaction), codeLetter(CHALLENGE.difficulties, o.difficulty)];
  if (letters.includes(null)) return null;
  const rules = (o.fog !== false ? 1 : 0) + (o.happenings ? 2 : 0) + (o.seasons ? 4 : 0);
  const body = `${CHALLENGE.prefix}-${o.seed}-${letters.join('')}${rules}`;
  return `${body}${codeCheck(body)}`;
}

// The first valid challenge code anywhere in a text (a bare code, a link or a whole pasted share message;
// any letter case) as createGame options, else null. A code with a wrong check letter is no code. Pure.
export function parseChallenge(text) {
  const re = new RegExp(`${CHALLENGE.prefix}-(\\d{1,9})-([a-z]{4}[0-7])([a-z])`, 'gi');
  for (const m of String(text ?? '').matchAll(re)) {
    const seed = Number(m[1]);
    const letters = m[2].toLowerCase();
    const body = `${CHALLENGE.prefix}-${seed}-${letters}`;
    if (m[1] !== String(seed) || codeCheck(body) !== m[3].toLowerCase()) continue;
    const o = {
      seed,
      size: codeId(CHALLENGE.sizes, letters[0]),
      faction: codeId(CHALLENGE.factions, letters[1]),
      aiFaction: codeId(CHALLENGE.factions, letters[2]),
      difficulty: codeId(CHALLENGE.difficulties, letters[3]),
      fog: (Number(letters[4]) & 1) !== 0,
      happenings: (Number(letters[4]) & 2) !== 0,
      seasons: (Number(letters[4]) & 4) !== 0,
    };
    if (o.size && o.faction && o.aiFaction && o.difficulty && MAP_SIZES[o.size] && FACTIONS[o.faction]
      && FACTIONS[o.aiFaction] && DIFFICULTY[o.difficulty]) return o;
  }
  return null;
}

// A link to the game page that opens the challenge ("https://…/game123/#play=HEX-…"); null for a page that isn't
// on the web (a file) or a missing code. Pure.
export function challengeLink(code, pageUrl) {
  if (!code || typeof pageUrl !== 'string' || !/^https?:\/\/[^\s#]+/i.test(pageUrl)) return null;
  return `${pageUrl.split('#')[0]}#${CHALLENGE.hashKey}=${code}`;
}

// "map 4242 · Small map · Horde vs Forest Folk · Hard · no fog · no events · no seasons" for challenge options.
export function challengeText(o) {
  if (!o || !MAP_SIZES[o.size]) return '';
  return [`map ${o.seed}`, `${MAP_SIZES[o.size].name} map`,
    `${(FACTIONS[o.faction] || NO_FACTION).name} vs ${(FACTIONS[o.aiFaction] || NO_FACTION).name}`,
    (DIFFICULTY[o.difficulty] || DIFFICULTY.normal).name,
    o.fog === false ? 'no fog' : null, o.happenings ? null : 'no events', o.seasons ? null : 'no seasons',
  ].filter(Boolean).join(' · ');
}

// ---------- a friend's result to beat ----------
// A friend's whole shared text carries their result next to the challenge code. Pasted into the new game dialog,
// the result becomes the score to beat in that game (state.rival); the end of the game says whether it was beaten.

// A valid rival result { won, turn, score } (numbers in range, booleans), else null. Pure.
export function cleanRival(r) {
  if (!r || typeof r !== 'object' || typeof r.won !== 'boolean') return null;
  if (!Number.isInteger(r.turn) || r.turn < 1 || r.turn > RIVAL.maxTurn) return null;
  if (!Number.isInteger(r.score) || r.score < 0 || r.score > RIVAL.maxScore) return null;
  return { won: r.won, turn: r.turn, score: r.score };
}

// The friend's result in a pasted share text – only when the text also holds a valid challenge code (so it is
// a result of that very game) and both the result line and the points can be read; else null. Pure.
export function parseRival(text) {
  const t = String(text ?? '');
  if (!parseChallenge(t)) return null;
  const result = t.match(/(🏆|☠)\s*(Victory|Defeat) in round (\d{1,4})\b/);
  const points = t.match(/🏅\s*(\d{1,7}) points?\b/);
  if (!result || !points || (result[1] === '🏆') !== (result[2] === 'Victory')) return null;
  return cleanRival({ won: result[2] === 'Victory', turn: Number(result[3]), score: Number(points[1]) });
}

// "1180 points (victory in round 14)" for a rival result ('' for none).
export function rivalText(r) {
  const v = cleanRival(r);
  if (!v) return '';
  return `${v.score} point${v.score === 1 ? '' : 's'} (${v.won ? 'victory' : 'defeat'} in round ${v.turn})`;
}

// How a finished game went against the friend's result: { score, rival, diff, beaten, level } – diff is own
// score minus theirs; on equal points an earlier victory still beats them. null while the game goes on or
// without a rival. Pure.
export function rivalOutcome(state) {
  const rival = cleanRival(state && state.rival);
  const score = rival ? gameScore(state, 0) : null;
  if (!score) return null;
  const diff = score.total - rival.score;
  const sooner = score.won && (!rival.won || state.turn < rival.turn);
  const later = rival.won && (!score.won || state.turn > rival.turn);
  const beaten = diff > 0 || (diff === 0 && sooner);
  const level = diff === 0 && !sooner && !later;
  return { score: score.total, rival, diff, beaten, level };
}

// One line for the banner, statistics and share text ('' without an outcome).
export function rivalLine(o) {
  if (!o) return '';
  const theirs = `${o.rival.score} point${o.rival.score === 1 ? '' : 's'}`;
  if (o.beaten) return o.diff > 0 ? `🥊 You beat your friend's ${theirs} by ${o.diff}!` : `🥊 Same points as your friend, but a faster victory – you win!`;
  if (o.level) return `🥊 Level with your friend: ${theirs} each.`;
  return o.diff < 0 ? `🥊 Your friend's ${theirs} stand – ${-o.diff} short.` : `🥊 Same points, but your friend won sooner.`;
}

// The line of the share text that answers the friend whose result was the one to beat ('' without one).
export function rivalShareLine(o) {
  if (!o) return '';
  if (o.beaten) return o.diff > 0 ? `🥊 Beat your ${o.rival.score} by ${o.diff}!` : `🥊 Matched your ${o.rival.score} and won sooner!`;
  if (o.level) return `🥊 Level with your ${o.rival.score}.`;
  return `🥊 Your ${o.rival.score} still stands${o.diff < 0 ? ` (${-o.diff} short)` : ''}.`;
}
