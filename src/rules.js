// Game data: terrain, units, factions. Balance is tuned here.

export const TERRAIN = {
  plains:   { name: 'Plains', cost: 1, defBonus: 0,    passable: true,  color: '#a8c66c' },
  forest:   { name: 'Forest', cost: 2, defBonus: 0.25, passable: true,  color: '#4f7f3a' },
  hills:    { name: 'Hills',  cost: 2, defBonus: 0.5,  passable: true,  color: '#b39b62' },
  mountain: { name: 'Mountains', cost: Infinity, defBonus: 0, passable: false, color: '#7d7a78' },
  water:    { name: 'Water',  cost: Infinity, defBonus: 0, passable: false, color: '#4a86c5' },
};

export const UNIT_TYPES = {
  warrior:  { name: 'Warrior',   symbol: 'W', hp: 10, atk: 4, def: 3, move: 2, range: 1, cost: 10, sight: 2,
    desc: 'pursuit: can advance into the tile of a unit it destroyed' },
  archer:   { name: 'Archer',    symbol: 'A', hp: 8,  atk: 3, def: 2, move: 2, range: 2, cost: 12, sight: 2 },
  horseman: { name: 'Horseman',  symbol: 'H', hp: 10, atk: 5, def: 2, move: 4, range: 1, cost: 15, sight: 3,
    desc: 'hit and run: can pull back after attacking' },
  // bonusVs: extra strength multiplier against the given type (attack and defense)
  spearman: { name: 'Spearman',  symbol: 'S', hp: 10, atk: 3, def: 4, move: 2, range: 1, cost: 12, sight: 2,
    bonusVs: { horseman: 1 }, desc: 'double strength against horsemen, pursuit' },
  // siege: bonus against units in cities, ignores walls
  catapult: { name: 'Catapult',  symbol: 'C', hp: 7,  atk: 6, def: 1, move: 1, range: 2, cost: 20, sight: 2,
    siege: 0.5, desc: '+50 % against city garrisons, ignores walls' },
  // noCapture: cannot enter foreign (enemy or neutral) cities, so it can't capture them
  scout:    { name: 'Scout',     symbol: 'Sc', hp: 6, atk: 1, def: 1, move: 3, range: 1, cost: 8,  sight: 4,
    noCapture: true, desc: 'sees 4 tiles far, cannot capture cities, hit and run' },
};

// Unit upgrades: a unit standing in an own city that hasn't acted this turn can be retrained
// into a stronger type. It keeps its experience and its share of HP; upgrading ends its turn.
// Price = recruit price of the new type in that city − base price of the old type + fee (at least `min`).
export const UPGRADES = {
  warrior: ['spearman', 'horseman'],
  archer: ['catapult'],
  scout: ['horseman'],
};
export const UPGRADE = { fee: 2, min: 3 };

// Disbanding: the current player can dismiss an own unit at any time during their turn. A unit
// dismissed in an own city returns `refundShare` of its type's base price (rounded down) as gold.
export const DISBAND = { refundShare: 0.4 };

export const PLAYERS = [
  { name: 'You', color: '#2f6fd6', light: '#9cc0ff', isAI: false },
  { name: 'AI',  color: '#d23c3c', light: '#ffa3a3', isAI: true },
];

// City buildings. Each can be built once per city; they remain when the city is captured.
export const BUILDINGS = {
  walls:    { name: 'Walls',   cost: 20, symbol: '▣', desc: 'garrison +50 % defense, shoots a besieger for 2 HP each turn' },
  market:   { name: 'Market',  cost: 25, symbol: '¤', desc: '+2 gold per turn' },
  barracks: { name: 'Barracks', cost: 20, symbol: '⚑', desc: 'recruiting 3 gold cheaper' },
  watchtower: { name: 'Watchtower', cost: 15, symbol: '♜', desc: 'the city sees 2 tiles farther' },
  infirmary: { name: 'Infirmary', cost: 20, symbol: '✚', desc: 'units here heal +3 more, plague is contained' },
  temple:   { name: 'Temple',  cost: 25, symbol: '☼', desc: '+1 gold per turn, the city never revolts' },
  academy:  { name: 'Academy', cost: 35, symbol: '✪', desc: 'units recruited here start as Veterans' },
};
export const BUILDING_EFFECTS = {
  wallsDefense: 0.5, marketIncome: 2, barracksDiscount: 3,
  watchtowerSight: 2, infirmaryHeal: 3, templeIncome: 1, academyXp: 3,
};

// Experience: XP for attacking (+ for a kill) and for surviving an attack. Rank raises attack and defense.
export const RANKS = [
  { name: 'Recruit', xp: 0, symbol: '' },
  { name: 'Veteran', xp: 3, symbol: '★' },
  { name: 'Elite',   xp: 7, symbol: '★★' },
];
export const XP = { attack: 1, kill: 1, defend: 1, rankBonus: 0.15, promotionHeal: 3 };

// Perks: each promotion (Veteran, Elite) lets the unit learn one perk of its owner's choice; a perk is
// learned once and kept for life. `aiOrder` = what the AI picks first for a unit type (falls back to `kinds` order).
export const PERKS = {
  kinds: {
    drill:      { name: 'Drill',      icon: '⚔', desc: '+10 % attack', atk: 0.1 },
    pathfinder: { name: 'Pathfinder', icon: '🌲', desc: 'forest and hills cost only 1 move', roughCost: 1 },
    medic:      { name: 'Medic',      icon: '✚', desc: 'it and own units next to it heal +1 HP when they heal', heal: 1 },
    lookout:    { name: 'Lookout',    icon: '🔭', desc: 'sees 1 tile farther', sight: 1 },
  },
  aiOrder: {
    warrior: ['drill', 'medic'], spearman: ['drill', 'medic'], horseman: ['drill', 'pathfinder'],
    archer: ['drill', 'lookout'], catapult: ['drill', 'pathfinder'], scout: ['lookout', 'pathfinder'],
  },
};

// Factions: each side has one. A missing entry = no bonus.
// cityIncome: extra gold per city; unitDiscount / buildingDiscount: discount by type;
// moveBonus: extra movement by unit type; forestCost / forestDefense: movement and defense in forest;
// captureGold: loot for capturing a city.
export const FACTIONS = {
  kingdom: { name: 'Kingdom', desc: '+1 gold per city, walls 10 cheaper',
    cityIncome: 1, buildingDiscount: { walls: 10 } },
  horde:   { name: 'Horde', desc: 'horsemen 4 cheaper with +1 move, 5 gold loot per captured city',
    unitDiscount: { horseman: 4 }, moveBonus: { horseman: 1 }, captureGold: 5 },
  forest:  { name: 'Forest Folk', desc: 'forest costs only 1 move and gives +25 % extra defense, archers 3 cheaper',
    unitDiscount: { archer: 3 }, forestCost: 1, forestDefense: 0.25 },
};
export const NO_FACTION = { name: '—', desc: '' };

// Difficulty affects only the AI player.
// seesAll: AI ignores the fog of war; incomeBonus: extra gold per turn; startGold: extra gold at the start;
// caution: how much the AI hesitates to attack (higher = more cautious, plays worse).
export const DIFFICULTY = {
  easy:   { name: 'Easy',      seesAll: false, incomeBonus: -2, startGold: -10, caution: 1.6, focusFire: false, evade: false, escort: false, mopUp: false, gates: false },
  normal: { name: 'Normal',    seesAll: false, incomeBonus: 0,  startGold: 0,   caution: 1,   focusFire: true,  evade: true,  escort: true,  mopUp: true, gates: true },
  hard:   { name: 'Hard',      seesAll: true,  incomeBonus: 3,  startGold: 10,  caution: 0.8, focusFire: true,  evade: true,  escort: true,  mopUp: true, gates: true },
};
// AI focus fire (difficulty `focusFire`): before its units act one by one, the AI looks for visible enemy units
// that 2 to ADVISOR.focusMax of its units can destroy together this turn without losing one (the player's strike
// planner and focus-fire hint) and carries out up to `maxKills` such plans. Garrisons and wounded units falling
// back stay out of it.
// AI evasion (difficulty `evade`): a unit heading for its goal passes over a tile where 2+ visible enemy units
// could destroy it together next turn for the next best of its `evadeTries` best tiles; after the moves and
// strikes, up to `maxEvades` AI units outside own cities that still have moves left and stand where the enemy
// could destroy them together (the player's gang-up warning) step back to its refuge tile, or fortify when that
// alone keeps them alive.
// AI mop-up (difficulty `mopUp`): after its planned strikes the AI asks the player's "sure kills left" check
// (killsLeft) from its own side and carries out up to `maxMopUps` of them – a unit that hasn't struck yet destroys a
// visible enemy and survives the blow back, from where it stands or after a move. Garrisons and wounded units only
// strike from where they stand.
// AI open gates (difficulty `gates`): before its units act one by one, the AI asks the player's open-gate question
// from the other side – which foreign cities in sight stand empty with one of its units able to walk in this turn –
// and walks in, up to `maxGates` cities: capitals first, then enemy cities, then neutral ones; the unit with the
// cheapest way in (then the cheaper unit) goes. Garrisons stay home, scouts can't capture. The new holder then acts
// as usual with the moves it has left.
export const AI_FOCUS = { maxKills: 3, maxEvades: 3, evadeTries: 4, maxMopUps: 4, maxGates: 3 };
// AI escorts (difficulty `escort`): before its units act, the AI pairs each of its catapults and archers that
// stands outside its own cities with a visible enemy within `danger` tiles with its nearest fit melee unit (not a
// scout, a garrison or a wounded unit) within `reach` tiles – catapults first, at most `max` pairs a turn. The
// ranged units move first; an escort with no strike to make then steps to the free tile next to its charge that
// is closest to the enemy (it screens the charge, see SCREEN) instead of chasing its own goal.
export const AI_ESCORT = { danger: 4, reach: 3, max: 2 };

// Roads: a step from a road tile to another road tile costs only this many movement points.
export const ROAD_COST = 0.5;

// Fortify: a unit that hasn't moved or attacked this turn digs in. It gets extra defense until
// it moves or attacks again (the bonus also applies to its counterattack defense).
export const FORTIFY = { defBonus: 0.25 };
// Forced march: a unit that hasn't moved or attacked this turn pushes on for `bonus` extra move points,
// pays `hpCost` HP (never below 1 – it needs more than hpCost HP) and can't attack this turn; it doesn't heal
// at the end of the turn. The AI marches a unit to an unguarded threatened city it couldn't reach otherwise,
// only with at least `aiHpShare` of its HP.
export const FORCED_MARCH = { bonus: 1, hpCost: 2, aiHpShare: 0.6 };

// Rivers flow along hex edges. Crossing a river costs extra movement (a bridge = road on both sides
// is free) and a unit attacked in melee across a river gets a defense bonus.
// perTiles: one river per this many map tiles (small 1, medium 2, large 4); length in edges.
export const RIVER = { crossCost: 1, defBonus: 0.25, minLength: 3, maxLength: 14, perTiles: 70 };

// Attack outlook: when an own unit is selected, every enemy it can attack right now gets a badge with the
// expected result of the exchange (from previewAttack, no randomness). `margin` = how many HP more one
// side must lose for the trade to count as favourable / costly; an attacker left with `riskHp` HP or
// less after the counter counts as costly even when it deals more. Kinds in badge order (best first).
export const OUTLOOK = {
  margin: 2,
  riskHp: 2,
  kinds: {
    kill: { name: 'sure kill', color: '#f2c94c' },
    win:  { name: 'favourable', color: '#4caf50' },
    even: { name: 'even trade', color: '#9e9e9e' },
    lose: { name: 'costly', color: '#ef8a2a' },
    die:  { name: 'fatal', color: '#c62828' },
  },
};

// Strike planner: clicking a visible enemy unit on your turn lists the own units that could still attack it
// this turn (from where they stand or after a move) with the damage each would deal; `listMax` = how many
// are named in the panel line before "+N more".
export const STRIKES = {
  listMax: 4,
};

// Move exposure: the hint on a tile a selected unit could move to – how many visible enemies could
// strike it there next turn. The map marks the end of the path with a coloured disc and the count.
export const EXPOSURE = {
  kinds: {
    safe:    { icon: '✓', color: '#4caf50' },
    exposed: { icon: '⚠', color: '#ef8a2a' },
    deadly:  { icon: '☠', color: '#c62828' },
  },
};

// Flanking: an attack gets +perUnit attack for every other unit of the attacker standing next to the
// defender (up to `max` such units). It doesn't help the defender's counterattack.
export const FLANK = { perUnit: 0.1, max: 3 };

// High ground: a unit standing on one of `terrain` that attacks a defender standing lower (not on such a
// terrain) gets +atkBonus attack. Like flanking it adds to the attack only, not to the counterattack.
export const HIGH_GROUND = { atkBonus: 0.2, terrain: ['hills'] };

// Hilltop range: a unit whose base range is at least `minRange` (archers, catapults) standing on one of `terrain`
// shoots `bonus` tile(s) farther – when it attacks, strikes back, takes aim and in every threat count.
export const HILLTOP = { terrain: ['hills'], bonus: 1, minRange: 2 };

// Ambush from the woods: a foot soldier of one of `types` standing on one of `from` that attacks an adjacent
// defender standing in the open (one of `open`, not in a city) gets +atkBonus attack – infantry bursting out
// of the trees. Like flanking it adds to the attack only, not to the counterattack.
export const AMBUSH = { types: ['warrior', 'spearman'], from: ['forest'], open: ['plains'], atkBonus: 0.2 };

// Tangled in the woods: a unit of one of `types` standing on one of `terrain` (outside a city) gets none of that
// terrain's defense bonus (nor a faction's extra for it) – a rider can't turn among the trees. Cover from arrows stays.
export const TANGLE = { types: ['horseman'], terrain: ['forest'] };

// Vantage points: with an own unit selected, the tiles it can reach this turn from which it could strike a
// visible enemy with a terrain advantage – an ambush from forest, high ground from hills, or for a shooter a hill
// from which it reaches an enemy beyond its usual range (hilltop reach) – get a badge.
// (A tile is never both ambush and hill: ambush needs forest, high ground and reach need hills.)
export const VANTAGE = {
  kinds: {
    ambush: { icon: '🌳', name: 'Ambush from the woods', color: '#2e7d32' },
    high:   { icon: '⛰', name: 'High ground', color: '#b07d24' },
    // a hill from which a shooter reaches a visible enemy only thanks to the hilltop range (HILLTOP)
    reach:  { icon: '🏹', name: 'Hilltop reach', color: '#5b6fb5' },
  },
};

// Take cover: an own unit that visible enemies could strike next turn where it stands is pointed at a wood or hill
// (`terrain`, not a city) it can still reach this turn where the blows that could come would be at least `minGain`
// HP lighter and not deadly. `icons` per terrain for the map badge, the unit panel and the advisor.
export const COVER_SPOT = {
  terrain: ['forest', 'hills'],
  minGain: 2,
  // how many of the most promising tiles (by a quick estimate) are checked exactly
  checks: 4,
  icons: { forest: '🌲', hills: '⛰' },
  color: '#4a90c2',
};

// Cavalry charge: a unit of one of `types` that has spent at least `minMoves` movement points this turn
// gets +atkBonus attack – unless the defender stands on one of `blockedBy` (no charging into woods).
// Like flanking it adds to the attack only, not to the counterattack.
export const CHARGE = { types: ['horseman'], minMoves: 2, atkBonus: 0.25, blockedBy: ['forest'] };

// Hit and run: a unit of one of `types` that survives its attack keeps its remaining move points minus `moveCost`,
// so it can pull back after striking. It can't attack again this turn and can't enter a foreign city after the
// attack (no killing a garrison and riding in on the same turn). The AI withdraws its skirmishers out of reach.
export const SKIRMISH = { types: ['horseman', 'scout'], moveCost: 1 };

// Pursuit: a foot soldier of one of `types` that destroys an adjacent defender may advance into the freed
// tile this turn for free, even with no move points left – but never into a city (a garrison killed still
// has to be followed up next turn). Optional: the unit can just stay. The AI advances when the freed tile
// is no more exposed than where it stands, or when it closes in on an enemy city and the unit is healthy.
export const PURSUIT = { types: ['warrior', 'spearman'], aiHpShare: 0.6 };

// Random events at the start of a player's turn (from turn fromTurn, with probability chance).
// Seasons (a game option, like random events): the year turns every `length` rounds, starting in spring.
// spring: thaw – crossing a river costs `riverExtra` more (bridges stay free);
// summer: campaign season – no effect;
// autumn: harvest – every owned city of size 2+ that isn't restless pays `harvest` more gold;
// winter: rivers freeze – crossing is free and gives no defense; a unit ending its owner's turn outside
//   its own territory doesn't heal and loses `frost` HP (never below `frostMinHp`) – unless it is fortified
//   (`camp`: a winter camp keeps the cold out, but still no healing). The AI makes camp with units that stay put.
// The AI's wounded units head home a little earlier in winter (`aiFrostHp` share of HP); the advisor warns about
// units out in the cold with at most `adviseHp` of their HP, already in the last round before winter.
export const SEASONS = {
  length: 3,
  order: ['spring', 'summer', 'autumn', 'winter'],
  kinds: {
    spring: { name: 'Spring', icon: '🌱', riverExtra: 1, text: 'thaw – swollen rivers cost +1 more move to cross (bridges stay free)' },
    summer: { name: 'Summer', icon: '☀', text: 'campaign season – no penalties' },
    autumn: { name: 'Autumn', icon: '🍂', harvest: 1, text: 'harvest – cities of size 2+ pay +1 gold' },
    winter: { name: 'Winter', icon: '❄', frozen: true, frost: 1, text: 'rivers freeze (free to cross, no river defense); units outside your territory don\'t heal and lose 1 HP each turn unless fortified (winter camp)' },
  },
  frostMinHp: 1,
  camp: true, // a fortified unit doesn't lose HP to frost
  aiFrostHp: 0.6,
  adviseHp: 0.6, // the advisor warns about units out in the cold with at most this share of HP
};

// They hit a random city of the player; weight = relative frequency.
// harvest: extra gold; plague: units in and around the city lose HP (they don't die);
// revolt: a city without its own garrison yields no income this turn (the capital never revolts).
export const HAPPENINGS = {
  chance: 0.15,
  fromTurn: 3,
  kinds: {
    harvest: { name: 'Bountiful Harvest', weight: 3, gold: 8, good: true },
    plague:  { name: 'Plague',       weight: 2, damage: 3 },
    revolt:  { name: 'Revolt',       weight: 2 },
  },
};

// Save slots: besides the automatic save of the game in progress, the player can keep this many named games in
// the browser (each a full save, like a file) and go back to any of them later.
export const SAVE_SLOTS = { count: 3 };

// Turn history: the browser also keeps how this many of the player's last turns began (rolling), so the player can
// go back further than the turn in progress – before a battle that went wrong, or after a defeat.
export const TURN_HISTORY = { count: 5 };

// Final score (🏅): worked out from a finished game for the human player. Points for the outcome, for winning
// before the map's par round (`speedBonus` per round under par; a map size without a par uses
// tiles ÷ `parTiles`), for cities held at the end, cities taken and enemy units destroyed, minus own units lost
// (never below 0); then multiplied by the difficulty and, without fog of war, by `noFog`.
export const SCORE = {
  victory: 1000,
  speedBonus: 15,
  par: { small: 20, medium: 30, large: 45 },
  parTiles: 4.5,
  city: 40,
  capture: 25,
  kill: 10,
  loss: -5,
  difficulty: { easy: 0.6, normal: 1, hard: 1.5 },
  noFog: 0.8,
};

// Records: the browser keeps the best scores of this many finished games (one entry per game – the same map,
// sides and settings played again keeps only its best result).
export const RECORDS = { count: 8 };

// Medals (🎖): feats a finished game can earn, kept in the browser as a collection across games. Each kind is
// checked on the final state for the human player (see earnedMedals); `keep` is how many game keys a medal
// remembers so a game finished again (after going back to an earlier turn) doesn't count twice.
export const MEDALS = {
  keep: 30,
  conqueror: 5, // cities taken in one game
  warlord: 15, // enemy units destroyed in one game
  legend: 5, // kills of one own unit
  kinds: {
    victory: { icon: '🏆', name: 'First victory', text: 'Win a game.' },
    swift: { icon: '⚡', name: 'Swift campaign', text: 'Win by the map\'s par round.' },
    flawless: { icon: '🛡', name: 'Not one lost', text: 'Win without losing a unit.' },
    conqueror: { icon: '🏰', name: 'Conqueror', text: 'Take 5 cities in one game.' },
    warlord: { icon: '⚔', name: 'Warlord', text: 'Destroy 15 enemy units in one game.' },
    legend: { icon: '⭐', name: 'Living legend', text: 'Have one unit destroy 5 enemies.' },
    vast: { icon: '🗺', name: 'Vast realm', text: 'Win on a large map.' },
    iron: { icon: '👑', name: 'Iron crown', text: 'Win on Hard with fog of war.' },
  },
};

// Career (📜): every finished game is remembered in the browser (one entry per game – the same game finished
// again after going back replaces its result), at most `keep` of the newest; the statistics sum them up.
// A win streak of `streakBanner`+ games is named on the game-over banner.
export const CAREER = { keep: 200, streakBanner: 2 };

// Daily challenge: one map and settings per calendar day, the same for everyone (made from the date alone).
// sizes / difficulties: picked by the day's hash; days: how many days back a game in progress is still
// recognised as that day's challenge (a game started before midnight goes on after it).
// The challenge week in the new game dialog shows the last `days` challenges (each can still be played);
// streakDays: how far back the daily win streak is counted.
export const DAILY = { sizes: ['small', 'medium', 'medium', 'large'], difficulties: ['normal', 'normal', 'hard'], days: 7, streakDays: 366 };

// Sharing a finished game as text: the army strength over the game as a strip of at most `strip` squares –
// green when the player's army was at least `ahead` times the enemy's, red when the enemy's was, else yellow.
export const SHARE = { strip: 10, ahead: 1.25 };

// Challenge code: a whole game's settings in one short, typo-checked code a friend can paste ("HEX-4242-smhfh7q"):
// prefix, map number, then one letter each for map size, the player's faction, the AI's faction and difficulty,
// a digit for the rules (fog 1 + events 2 + seasons 4) and a check letter. A page link carries it after `#play=`.
export const CHALLENGE = {
  prefix: 'HEX',
  hashKey: 'play',
  maxSeed: 999999999,
  sizes: { small: 's', medium: 'm', large: 'l' },
  factions: { kingdom: 'k', horde: 'h', forest: 'f' },
  difficulties: { easy: 'e', normal: 'n', hard: 'h' },
};

// A friend's result to beat (🥊): read from their pasted share text, kept in the game as state.rival. Results
// beyond these bounds are refused as junk.
export const RIVAL = { maxTurn: 9999, maxScore: 9999999 };

// Minimap (phone, zoomed map): width in CSS pixels and how much a tile in the fog is darkened (0–1).
export const MINIMAP = { width: 150, fogDim: 0.45 };

// Cities panel (🏰): every city the player knows. For a foreign city the routes of the `reachTries` own units
// nearest to it (by tiles) are worked out to find which one gets to its gates soonest; an own city is
// threatened when a visible enemy stands within `dangerRange` tiles (the advisor's distance).
export const CITY_LIST = { reachTries: 3, dangerRange: 3 };

// Enemy intel (🔍): what the player knows of the enemy army – units in sight now and last-seen markers. The known
// power is compared with the player's own army: `strongRatio` or more = you look stronger, `weakRatio` or less = weaker.
export const INTEL = { strongRatio: 1.25, weakRatio: 0.8 };
// Enemy headings (➹): an enemy trail that brought a unit at least `minGain` tiles closer to an own city
// (and at least half of its seen steps) and ended within `range` tiles of it counts as closing in on that city.
export const HEADING = { minGain: 2, range: 8 };

// Map key (🗺): the kinds of things the map can show, in the order the panel lists them. Each row's meaning is
// worked out from the rules (mapKeyText in game.js), its picture is drawn by render.js (drawKeySample).
export const MAP_KEY = {
  order: ['plains', 'forest', 'hills', 'mountain', 'water', 'river', 'bridge', 'road', 'gold', 'horses', 'pillaged',
    'ruin', 'farm', 'sapling', 'stumps', 'stockade', 'beacon', 'sighting'],
  kinds: {
    plains: { name: 'Plains' }, forest: { name: 'Forest' }, hills: { name: 'Hills' }, mountain: { name: 'Mountains' },
    water: { name: 'Water' }, river: { name: 'River' }, bridge: { name: 'Bridge' }, road: { name: 'Road' },
    gold: { name: 'Gold mine' }, horses: { name: 'Horses' }, pillaged: { name: 'Pillaged resource' },
    ruin: { name: 'Ancient ruin' }, farm: { name: 'Farm' }, sapling: { name: 'Saplings' }, stumps: { name: 'Stumps' },
    stockade: { name: 'Stockade' }, beacon: { name: 'Beacon' }, sighting: { name: 'Last seen' },
  },
};

// Map pins: the player's own marks on known land (notes only – no rule or AI reads them).
// glyph = what the canvas draws on the pin (drawn shapes, no font needed); icon = the button label.
export const PINS = {
  max: 6,
  kinds: {
    attack: { name: 'Attack', icon: '⚔', glyph: 'cross', color: '#d9483b', desc: 'strike here' },
    hold: { name: 'Hold', icon: '🛡', glyph: 'shield', color: '#3f86d9', desc: 'hold this place' },
    note: { name: 'Note', icon: '★', glyph: 'star', color: '#d9a62e', desc: 'remember this place' },
    danger: { name: 'Danger', icon: '⚠', glyph: 'bang', color: '#e07a1f', desc: 'keep away' },
  },
};

// Map sizes for the new game dialog.
export const MAP_SIZES = {
  small:  { name: 'Small',  cols: 10, rows: 8,  neutralCities: 2, desc: 'quick game' },
  medium: { name: 'Medium', cols: 14, rows: 10, neutralCities: 4, desc: 'classic' },
  large:  { name: 'Large',  cols: 20, rows: 14, neutralCities: 8, desc: 'long game with more cities' },
};

// City territory: tiles up to `radius` from a city (the nearest city wins, ties go to the lower id).
// Water is never territory. A unit resting in its own territory (not in a city) heals `healIdle`.
export const TERRITORY = { radius: 2, healIdle: 2 };

// Healing forecast in the unit panel: how many own turns of rest ahead are looked at (longer = "not soon").
export const HEAL_FORECAST = { limit: 12 };

// Rest spot: for a wounded own unit the tile in reach this turn where it heals fully soonest (if better than
// staying). `limit` = turns of look-ahead per tile (shorter than the forecast – it runs for every tile in reach).
export const REST_SPOT = { limit: 10 };

// Map resources on tiles near cities. They only count inside a city's territory, for that city.
// gold: extra income; horses: cheaper horsemen recruited in that city.
export const RESOURCES = {
  gold:   { name: 'Gold mine', income: 2, desc: '+2 gold per turn for the city whose territory it is in' },
  horses: { name: 'Horses', discount: { horseman: 4 }, desc: 'horsemen recruited in the city 4 gold cheaper' },
};

// Pillage: a unit (not a scout) that hasn't attacked and still has moves left, standing on a resource tile in
// enemy territory, can plunder it: its side gains `gold`, the unit's turn ends and the resource gives its owner
// nothing (no income, no discount) during its owner's next `turns` turns, then it recovers by itself.
// The same unit can burn an enemy farm it stands on (see FARMS): its side gains `farmGold`, the farm is gone for
// good (the owner has to lay it out anew) and the unit's turn ends.
export const PILLAGE = { gold: 6, turns: 4, farmGold: 3 };

// Sack: a side that takes a city from another player (not a neutral one) carries off a part of the loser's
// treasury – `share` of it (`capitalShare` for a capital), rounded down, at most `max` gold. Hoarding gold behind
// a weak garrison is a risk; neutral cities have no treasury to sack.
export const SACK = { share: 0.25, capitalShare: 0.5, max: 20 };

// Bounty: whoever destroys a named enemy hero with at least `minKills` kills (in an attack or with a
// counterattack) is paid `perKill` gold for each of the hero's kills, at most `max`. Famous heroes are prized targets.
export const BOUNTY = { minKills: 3, perKill: 1, max: 8 };

// Repair: a unit of any kind that hasn't attacked and still has moves left, standing on a pillaged resource in its
// own territory, can rebuild it for `gold`: the resource works again right away and the unit's turn ends.
export const REPAIR = { gold: 3 };

// Road building: a unit of any kind that hasn't attacked and still has moves left, standing on a tile of its
// own territory without a road (not a city), can lay a road there for `gold`; the unit's turn ends.
// The AI extends its road network only with gold above `aiReserve` and at most once per turn.
export const ROADWORK = { gold: 4, aiReserve: 16 };

// Woodcutting: a unit of any kind that hasn't attacked and still has moves left, standing on a forest tile of
// its own territory (not a city, a resource or a ruin), can fell the forest for `gold`: the tile becomes plains
// (no forest cover, cost or charge protection any more – until saplings are planted there, see PLANTING) and the
// unit's turn ends. The AI fells only with less than `aiBelow` gold and no visible enemy within `aiSafe` tiles,
// one unit at a time.
export const TIMBER = { gold: 6, aiBelow: 12, aiSafe: 3 };

// Planting: a unit of any kind that hasn't attacked and still has moves left, standing on plains of its own
// territory (not a city, a resource or a ruin, no saplings yet), can plant saplings for `gold`; the unit's turn
// ends. At the start of round `rounds` later the saplings have grown into a forest – a felled forest grows back,
// fresh plains become new forest. The AI replants its felled forests (or plains next to its forests) with gold
// above `aiReserve`, never with a visible enemy within TIMBER.aiSafe tiles, at most once per turn.
export const PLANTING = { gold: 3, rounds: 4, aiReserve: 20 };

// Farms: a unit of any kind that hasn't attacked and still has moves left, standing on plains of its own
// territory right next to an own city (not a city, a resource, a ruin or saplings, no farm yet), can lay out a
// farm for `gold`; the unit's turn ends. Every working farm next to a city adds +1 to the city's growth each
// turn – up to `perCity` farms count – but only while the city grows at all (a commerce focus, unrest or a siege
// still halt it, and a fully grown city gains nothing). A farm feeds whoever holds the city next to it; an
// enemy unit standing on it tramples the crop (it doesn't count while the unit stays). The AI lays out farms
// next to its growing cities with gold above `aiReserve`, never with a visible enemy within TIMBER.aiSafe tiles,
// at most once per turn.
export const FARMS = { gold: 5, perCity: 2, aiReserve: 18 };

// Stockades: a unit of any kind that hasn't attacked and still has moves left, standing on a tile of its own
// territory (not a city or a ruin, no stockade yet), can raise a palisade there for `gold`; the unit's turn ends.
// A stockade shelters the units of whoever holds the land it stands on (the territory's owner – so it changes
// sides with the city): `defBonus` more defense and no cavalry charge against them; siege engines ignore it.
// An enemy raider (not a scout) standing on it can burn it down like a farm (pillage) for `razeGold`.
// The AI raises one per turn with gold above `aiReserve` for a unit that stays put in its own land with a
// visible enemy within `aiThreat` tiles; an empty enemy stockade in sight within the raid detour is a goal of
// weight `aiRaid` for its raiders (above resources and farms – it burns first).
// Cover: trees catch arrows and stones. A unit standing on one of `terrain` defends `defBonus` better against
// ranged units (range > 1: archers and catapults) – their attacks, their counterattacks and an aiming archer's
// shot; melee attackers get no such penalty. It adds to the terrain's own defense bonus.
// Combat: damage = `damage` × attack ÷ defense (at least 1); a counterattack deals `counter` × its attack ÷ the
// attacker's defense. See previewAttack and combatBreakdown in game.js.
export const COMBAT = { damage: 4, counter: 3 };

export const COVER = { terrain: ['forest'], defBonus: 0.25 };

// Screen: an archer or catapult with an own melee unit (range 1, not a scout) next to it defends `defBonus`
// better against melee units (range 1) – their attacks and their counterattacks; the bodyguard catches the rush.
// Shots from other archers and catapults are unaffected. It adds to the other situational defense bonuses.
export const SCREEN = { defBonus: 0.25 };

export const STOCKADE = { gold: 6, defBonus: 0.25, razeGold: 2, aiReserve: 14, aiThreat: 3, aiRaid: 0.97 };

// Beacons: a unit of any kind that hasn't attacked and still has moves left, standing on a tile of its own
// territory (not a city or a ruin, no stockade or beacon yet – one field work per tile), can light a beacon there
// for `gold`; the unit's turn ends. A beacon is a watch fire on a pole: whoever holds the land it stands on (the
// territory's owner – it changes sides with the city) sees `sight` tiles around it (+1 on hills), with nobody
// standing there. An enemy raider (not a scout) standing on it can burn it down (pillage) for `razeGold` – after
// a stockade, before a farm. The AI lights one per turn with gold above `aiReserve`: a unit that stays put on the
// edge of its land (TERRITORY.radius from its cities) and at least `aiSpacing` tiles from its beacons, where the fire would show at least `aiMinNew` tiles it
// doesn't see now (never with a visible enemy within TIMBER.aiSafe tiles; the all-seeing Hard AI doesn't bother).
// An empty enemy beacon in sight within the raid detour is a goal of weight `aiRaid` for its raiders.
export const BEACON = { gold: 5, sight: 3, razeGold: 2, aiReserve: 16, aiSpacing: 3, aiMinNew: 8, aiRaid: 0.96 };

// Ancient ruins: scattered over the map in pairs (one nearer each capital, about equally far, so neither
// side is favoured). The first unit of any kind to end its move on a ruin explores it and gets one reward.
// perPair: one pair per this many map tiles (small 1, medium 2, large 4 pairs).
// treasure: gold; training: experience for the unit; map: reveals the land around (with fog only);
// recruits: a free unit next to the explorer (treasure instead when there is no free tile).
export const RUINS = {
  perPair: 70,
  minCapitalDist: 3,
  minCityDist: 2,
  minRuinDist: 3,
  kinds: {
    treasure: { name: 'Treasure', weight: 3, gold: 15 },
    training: { name: 'Forgotten drill yard', weight: 2, xp: 3 },
    map:      { name: 'Old map', weight: 2, radius: 4 },
    recruits: { name: 'Wandering warriors', weight: 2, unit: 'warrior' },
  },
  desc: 'the first unit to stop here finds gold, experience, an old map or new recruits',
};

// Fog of war: city sight range and the hills bonus.
export const VISION = { city: 2, hillsBonus: 1 };

// Last-seen markers: an enemy unit that disappears into the fog leaves a faded marker where it was
// last seen; the marker is forgotten after `maxAge` turns or when the tile is seen again.
export const SIGHTINGS = { maxAge: 3 };

// Auto-explore: a unit walks on its own each turn towards the known tile from which it would see the
// most unexplored land (score = new tiles / (1 + cost in turns)). A ruin the player believes in counts
// as `ruinBonus` extra tiles. The order stops when an enemy comes within `enemyRadius` or nothing is left.
export const EXPLORE = { ruinBonus: 6, enemyRadius: 2, legsPerTurn: 3 };

// Patrol: a looping move order between the unit's tile and a known tile at least `minDistance` away.
export const PATROL = { minDistance: 2 };

// Follow: a standing order to keep next to another own unit (an escort for a catapult, a column on the
// march). The follower catches up when its leader moves and at the start of each turn. A column has one
// leader – a follower can't lead, a leader can't follow. `maxFollowers` keeps columns small.
export const FOLLOW = { maxFollowers: 3 };

// Go heal: a wounded unit marches to the own city where it gets back to full HP soonest (march + rest) and
// rests there until healed. Only offered when it beats resting where it stands; `maxTravel` = most turns
// of marching looked at, `limit` = turns of rest looked at in the city.
export const HEAL_TRIP = { maxTravel: 5, limit: 12 };

// Wall volley: at the end of its owner's turn a city with walls shoots the weakest enemy unit within
// `range` for `damage` HP (no counterattack). It never takes a unit below `minHp` – walls harass
// besiegers, they don't finish them off.
export const VOLLEY = { damage: 2, range: 1, minHp: 1 };

// End-of-turn forecast: a line under the end-turn button sums up what ending the turn does at once
// (healing, frost, lessons, wall volleys at enemies in sight, hunts running out – see turnWrapUp), and warns
// first about own units that could fall (☠) and own cities left empty that an enemy could walk into (🚪).
// killIcon: sure kills left – own units that could still destroy a visible enemy this turn without falling
// (from where they stand or after a move); killColor marks the tile to strike from on the map.
export const WRAP_UP = { icon: '⏭', volleyIcon: '🏹', dangerIcon: '☠', openIcon: '🚪', spareIcon: '⚑', killIcon: '🗡', killColor: '#e8c872' };

// Take aim (overwatch): a unit of `types` that hasn't moved or attacked gives up its turn to aim. Until the
// start of its owner's next turn, every enemy unit whose move steps onto a tile within its attack range is
// shot once – the damage of a normal attack from where it stands, without a counterattack – at the first
// such tile of the path; the shot uses up the aim. A shot never takes a unit below `minHp`, so a move is
// never cut short. The AI aims with archers that have nothing to hit and a visible enemy within `aiRadius`.
export const OVERWATCH = { types: ['archer'], minHp: 1, aiRadius: 4 };

// Animation speed (a viewer preference, not part of the game state): mult scales animation durations,
// 0 = no animations. The header button / key A cycle through them in this order.
export const ANIM_SPEEDS = [
  { id: 'normal', mult: 1, icon: '▶', label: 'normal' },
  { id: 'fast', mult: 0.4, icon: '⏩', label: 'fast' },
  { id: 'off', mult: 0, icon: '⏸', label: 'off' },
];

// Sentry: a unit on watch is skipped by Tab and the end-turn reminder until, at the start of its owner's
// turn, a visible enemy is within `radius` (it wakes up) – or, when it was put on watch wounded, until it
// is fully healed ("rest until healed").
export const SENTRY = { radius: 2 };

// Heroes: a unit that reaches rank `minRank` (Veteran) gets a name of its own and keeps it for life
// (also when retrained). Kills are counted per unit; named units that fall or are disbanded are kept
// in `state.fallen`, so the end-of-game hall of fame remembers them. `hallSize` heroes per side are shown.
// The player can rename an own hero (`renameMax` characters at most; letters, digits, spaces, ' and -).
export const HEROES = {
  minRank: 1,
  hallSize: 3,
  renameMax: 16,
  names: [
    'Aldric', 'Brenna', 'Corwin', 'Dagny', 'Edric', 'Freya', 'Gareth', 'Hilda', 'Ivo', 'Jorunn',
    'Kestrel', 'Leofric', 'Maren', 'Nolan', 'Osric', 'Petra', 'Quill', 'Rowan', 'Sigrun', 'Tamsin',
    'Ulric', 'Vesna', 'Wulfric', 'Yara', 'Bram', 'Cordelia', 'Dunstan', 'Elowen', 'Fenwick', 'Gwen',
  ],
};

// Service record: every unit counts the turn it joined, its battles and the cities it took (see serviceText).
export const SERVICE = { icon: '📜' };

// Epithets: a named hero earns a by-name for its deeds – the first kind in `kinds` whose record it meets
// (kills, cities taken or battles fought, see serviceRecord). Purely an honour: shown next to the name in
// panels, tooltips and the hall of fame, announced in the chronicle. Thresholds from 20 AI-vs-AI games:
// ~35 heroes a game, of them ~1.7 with 4 kills, ~0.3 with 2 cities, ~2 with 12 battles.
export const EPITHETS = {
  icon: '🏷',
  kinds: [
    { id: 'slayer', title: 'the Slayer', stat: 'kills', min: 4, word: 'kill' },
    { id: 'citytaker', title: 'the Citytaker', stat: 'taken', min: 2, word: 'city taken', words: 'cities taken' },
    { id: 'steadfast', title: 'the Steadfast', stat: 'battles', min: 12, word: 'battle' },
  ],
};

// Vengeance: when a named hero with at least `minKills` kills falls in battle (an attack or a counterattack), its side marks the enemy unit
// that killed it – that side's units strike the marked unit with +atkBonus attack (not on counterattacks) for
// `turns` of their own turns, plus the rest of the current one when the hero fell on its own side's turn.
// Destroying the unit ends the hunt; another hero's fall renews it.
export const VENGEANCE = { icon: '🎯', atkBonus: 0.2, turns: 2, minKills: 2 };

// Mentoring: at the end of its owner's turn each unit of at least `minRank` (an Elite) teaches one own Recruit
// within `range` – it gains `xp` experience (so it can reach Veteran, never beyond). A recruit learns from one
// mentor a turn; higher-ranked mentors pick first, each the student nearest promotion. (With Veterans as mentors
// too, ~36 recruits a game were promoted this way – it drowned out battle experience.)
export const MENTOR = { icon: '🎓', minRank: 2, range: 1, xp: 1 };

// Inspiration: a named hero steadies the own units standing next to it – they get +defBonus defense
// (also when counterattacking). The hero itself doesn't profit and several heroes don't stack.
export const INSPIRE = { defBonus: 0.1, range: 1 };

// War timeline: the turning points of a game, kept in state.milestones and shown in the statistics
// (list + markers on the strength chart). `lead` entries aren't stored – they are derived from history
// when one side's army becomes at least `leadRatio` times stronger than the other's.
export const MILESTONES = {
  limit: 60,
  keep: ['firstBlood', 'hero', 'capital', 'victory'], // never dropped when the list is full
  fallKills: 2, // a fallen hero is a milestone only with at least this many kills
  leadRatio: 1.5,
  leadMin: 10, // ignore "leads" while both armies are tiny
  kinds: {
    firstBlood: { icon: '🩸', name: 'First blood' },
    capture: { icon: '🏰', name: 'City captured' },
    capital: { icon: '👑', name: 'Capital captured' },
    hero: { icon: '⭐', name: 'First hero' },
    heroFell: { icon: '✝', name: 'Famous hero fell' },
    lead: { icon: '⚖', name: 'Lead in strength' },
    victory: { icon: '🏆', name: 'Victory' },
  },
};

// Advisor: a few hints for the player's turn, most urgent first (see adviseTurn in game.js).
// Only what the player can see is used. `dangerRange` = how close a visible enemy must be to an
// unguarded own city, `woundedShare` = HP share counted as badly wounded, `buildOrder` = which
// building to suggest first when there is gold to spare and no free city to recruit in;
// `buildReserve` = gold that should stay after building.
export const ADVISOR = {
  limit: 3,
  dangerRange: 3,
  woundedShare: 0.4,
  // a famous own hero (one with a bounty) is flagged when this many visible enemies can reach it,
  // or a single one when it is down to this share of HP
  championThreats: 2,
  championHp: 0.6,
  // hold the line: a unit in own land (not in a city) that this many visible enemies can strike next turn
  // is told to raise a stockade where it stands (when it can afford one)
  stockadeThreats: 2,
  // watch post: with fog, a unit in own land with no visible enemy within `beaconQuiet` tiles that can light a
  // beacon where the fire would watch at least `beaconNew` tiles no own city or beacon watches yet (gold for the
  // beacon plus buildReserve left over)
  beaconNew: 8,
  beaconQuiet: 3,
  // take aim: an own archer that can aim, has no visible enemy in range now, and sees an enemy within `aimRadius`
  // tiles that could walk into its range next turn
  aimRadius: 4,
  // focus fire: an enemy several own units can destroy together this turn (at most this many strikes needed)
  focusMax: 3,
  // gang-up warning: an own unit outside an own city that at least `gangMin` visible enemies could destroy together
  // next turn where it stands
  gangMin: 2,
  gangTries: 5,
  buildReserve: 10,
  buildOrder: ['market', 'walls', 'barracks', 'temple', 'infirmary', 'watchtower', 'academy'],
  kinds: {
    undefended: { icon: '🛡', order: 0 },
    siege:      { icon: '⛓', order: 0.5 },
    masons:     { icon: '🔨', order: 0.6 },
    finish:     { icon: '⚔', order: 1 },
    together:   { icon: '⚔', order: 1.1 },
    vantage:    { icon: '🌳', order: 1.2 },
    cover:      { icon: '🌲', order: 2.05 },
    wounded:    { icon: '✚', order: 2 },
    gangup:     { icon: '☠', order: 2.1 },
    champion:   { icon: '🎖', order: 2.2 },
    frost:      { icon: '❄', order: 2.5 },
    capture:    { icon: '🏰', order: 3 },
    ring:       { icon: '⛓', order: 3.5 },
    ruin:       { icon: '🏛', order: 4 },
    stockade:   { icon: '🪵', order: 4.5 },
    aim:        { icon: '🎯', order: 4.6 },
    repair:     { icon: '🔧', order: 5 },
    raid:       { icon: '🔥', order: 5.1 },
    unrest:     { icon: '✊', order: 5.2 },
    trade:      { icon: '🛤', order: 5.5 },
    beacon:     { icon: '🏮', order: 5.7 },
    perk:       { icon: '★', order: 5.8 },
    focus:      { icon: '⚖', order: 8 },
    recruit:    { icon: '⚑', order: 6 },
    build:      { icon: '🔨', order: 7 },
  },
  // recruit suggestion: which unit type fits the situation around a city
  // range: visible enemies this close to the city count; siegeRange: a known enemy city this close
  // asks for a catapult; unknownShare: with this much of the map unexplored and no scout, a scout helps
  recruit: { range: 6, siegeRange: 5, unknownShare: 0.4 },
};

export const NEUTRAL_COLOR = '#e8e2d0';

// City growth: a city held by a player grows a size every few of its owner's turns (neutral cities don't).
// `turns[i]` = owner's turns needed to grow from size i+1 to i+2; each size above 1 adds `income` gold.
// An enemy unit standing next to the city at the start of its owner's turn halts growth that turn
// (a siege), and a captured city drops `captureLoss` sizes and starts growing anew.
export const GROWTH = {
  maxSize: 3,
  turns: [5, 7],
  income: 1,
  captureLoss: 1,
  aiGoalBonus: 0.1, // the AI values a grown foreign city a bit more per size above 1
};

// Trade routes: an own city linked to an own capital by an unbroken chain of road tiles (own cities count
// as links; neutral and enemy cities and tiles with an enemy unit break the chain) earns `income` extra gold.
// The capital itself is the hub and earns nothing extra. Built roads join the network.
export const TRADE = {
  income: 1,
};

// Unrest: a city taken from another player (not a neutral one) resists its new owner for a while –
// no income and no growth. Each of the owner's turns calms it by 1, by `garrisonCalm` with an own unit inside.
export const UNREST = {
  turns: 4,
  garrisonCalm: 2,
};

// Encirclement: a player's city is encircled when at least `minUnits` enemy units stand right next to it and every
// other passable tile around it is next to one of them – an own unit on any tile around the city breaks the ring.
// An encircled city pays no gold and its garrison doesn't heal. At the start of each of the owner's turns the
// city counts its turns in the ring; after `starve` in a row it loses a size (not below 1) and the count starts anew.
// Sortie: a unit standing in its own encircled city that attacks one of the besiegers strikes with `sortie` more
// attack (the garrison has nothing to lose); `aiSortie` is how much the AI's attack score values breaking the ring.
export const SIEGE = {
  minUnits: 3,
  starve: 3,
  sortie: 0.25,
  aiSortie: 3,
};

// Breach: a catapult that strikes the garrison of an enemy city with walls knocks a hole in them. For `turns` of the
// city owner's turns (counted down at the start of each) the walls give no defense and don't shoot; striking again
// starts the count anew. A captured city keeps the hole – the new owner mends it the same way. `aiBreach` is how much
// the AI's attack score values opening walls that still stand.
export const BREACH = {
  turns: 3,
  aiBreach: 2,
  // Masons (🔨): the owner of a breached city that isn't encircled can mend the walls at once for
  // `repairGold` gold per turn the hole would still stand; the AI does it when an enemy is within
  // `aiRepairRange` tiles and the gold leaves `aiRepairReserve` to spare.
  repairGold: 4,
  aiRepairRange: 3,
  aiRepairReserve: 5,
};

// City focus: every own city works towards one goal, chosen by its owner at any time on their turn.
// `gold` is added to the city's income (a city never pays less than 0; a restless one pays nothing anyway),
// `growth` = growth progress per owner's turn (0 = growth halted), `defBonus` = extra garrison defense
// (siege engines ignore it, as they ignore walls). Income and growth are worked out at the start of the
// owner's turn, so the focus left at the end of a turn is the one that counts. A captured city goes back
// to `balanced`. The AI fortifies a city with a visible enemy within `aiThreat` tiles.
export const FOCUS = {
  kinds: {
    balanced: { name: 'Balanced', icon: '⚖', gold: 0, growth: 1, defBonus: 0, desc: 'no bonus, no cost' },
    commerce: { name: 'Commerce', icon: '💰', gold: 1, growth: 0, defBonus: 0, desc: '+1 gold, but the city stops growing' },
    granary: { name: 'Granary', icon: '🌾', gold: -1, growth: 2, defBonus: 0, desc: 'grows twice as fast, −1 gold' },
    fortress: { name: 'Fortress', icon: '🏯', gold: -1, growth: 1, defBonus: 0.2, desc: 'garrison defense +20 %, −1 gold' },
  },
  aiThreat: 3,
};

// Levy: an own city of at least `minSize` calls up a free unit of `type` on its tile at the price of
// `sizeCost` sizes (its growth progress starts anew). Not while the city is restless. The levied unit is a
// raw recruit (no academy experience) but follows the city's rally point. The AI levies only in a city with
// a visible enemy within `aiThreat` tiles when it can't afford any recruit there.
export const LEVY = { type: 'warrior', minSize: 2, sizeCost: 1, aiThreat: 3 };

// Treasury ledger: income sources in the order the treasury panel lists them (see incomeLedger in game.js).
// Lost income (`lost`) is gold the player's cities would pay but don't right now.
export const LEDGER = {
  sources: {
    capital: { icon: '🏰', name: 'Capital' },
    city: { icon: '🏘', name: 'City taxes' },
    faction: { icon: '👑', name: 'Faction bonus' },
    market: { icon: '⚖', name: 'Markets' },
    temple: { icon: '⛪', name: 'Temples' },
    mine: { icon: '⛏', name: 'Gold mines' },
    size: { icon: '●', name: 'Grown cities' },
    trade: { icon: '🛤', name: 'Trade routes' },
    harvest: { icon: '🍂', name: 'Autumn harvest' },
    focus: { icon: '◎', name: 'City focus' },
    difficulty: { icon: '⚙', name: 'Difficulty' },
    floor: { icon: '·', name: 'Never below 0' },
  },
  lost: {
    unrest: { icon: '🔥', name: 'unrest' },
    pillaged: { icon: '⛏', name: 'pillaged mine' },
    cut: { icon: '🛤', name: 'trade route cut' },
    siege: { icon: '⛓', name: 'encircled' },
  },
};

export const ECONOMY = {
  startGold: 20,
  capitalIncome: 5,
  cityIncome: 3,
  healInCity: 3,
  healIdle: 1,
};

export const CITY_NAMES = [
  'Brookby', 'Lindenhall', 'Stonecliff', 'Willowmere', 'Hillfort', 'Aldergrove',
  'Ashford', 'Riverton', 'Poplar Vale', 'Millbrook', 'Gardenside', 'Mapleton',
];
